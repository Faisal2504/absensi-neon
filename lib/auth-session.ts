import { createClient } from "@libsql/client/web";

function createAutoMigrateClient(cfg: any) {
  const raw = createClient(cfg);
  let ready: Promise<void> | null = null;
  const ensure = () => {
    if (!ready) {
      ready = (async () => {
        try {
          await raw.execute(`CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, data TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL DEFAULT 0)`);
          const info = await raw.execute(`PRAGMA table_info(app_state)`);
          const cols = (info.rows || []).map((r: any) => String(r.name ?? r[1] ?? "").toLowerCase());
          if (!cols.includes("data")) {
            await raw.execute(`ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'`);
            const oldCol = ["state_json", "payload", "state", "json", "value", "content"].find((c) => cols.includes(c));
            if (oldCol) {
              await raw.execute(`UPDATE app_state SET data = ${oldCol} WHERE ${oldCol} IS NOT NULL AND ${oldCol} != ''`);
            }
          }
          if (!cols.includes("updated_at")) {
            await raw.execute(`ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0`);
          }
        } catch (_) {}
      })();
    }
    return ready;
  };
  const origExec = raw.execute.bind(raw);
  (raw as any).execute = async (...args: any[]) => {
    await ensure();
    return (origExec as any)(...args);
  };
  return raw;
}


export type AuthRole = "admin" | "employee";
export type AuthSession = {
  role: AuthRole;
  empId?: string;
  empName?: string;
  adminId?: string;
  iat: number;
  exp: number;
};

export type AuthEnv = {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  AUTH_SESSION_SECRET?: string;
};

const COOKIE_NAME = "fast_absensi_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function signingKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function createSessionToken(session: AuthSession, secret: string): Promise<string> {
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(session)));
  const signature = await crypto.subtle.sign("HMAC", await signingKey(secret), new TextEncoder().encode(payload));
  return payload + "." + toBase64Url(new Uint8Array(signature));
}

export async function readSessionToken(token: string, secret: string): Promise<AuthSession | null> {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  try {
    const valid = await crypto.subtle.verify(
      "HMAC",
      await signingKey(secret),
      fromBase64Url(signature).buffer as ArrayBuffer,
      new TextEncoder().encode(payload),
    );
    if (!valid) return null;
    const session = JSON.parse(new TextDecoder().decode(fromBase64Url(payload).buffer as ArrayBuffer)) as AuthSession;
    if (!session || !["admin", "employee"].includes(session.role) ||
        !Number.isFinite(session.exp) || session.exp <= Math.floor(Date.now() / 1000)) return null;
    if (session.role === "employee" && (!session.empId || !session.empName)) return null;
    if (session.role === "admin" && !session.adminId) return null;
    return session;
  } catch {
    return null;
  }
}

export function sessionCookie(token: string, maxAge = SESSION_SECONDS): string {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearSessionCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function getSessionFromRequest(request: Request, secret: string): Promise<AuthSession | null> {
  const cookie = request.headers.get("Cookie") || "";
  const token = cookie.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(COOKIE_NAME + "="))?.slice(COOKIE_NAME.length + 1);
  return token ? readSessionToken(token, secret) : Promise.resolve(null);
}

export async function readPrimaryState(env: AuthEnv): Promise<Record<string, any>> {
  const url = env.TURSO_DATABASE_URL?.trim();
  const authToken = env.TURSO_AUTH_TOKEN?.trim();
  if (!url || !authToken) throw new Error("Konfigurasi koneksi database belum tersedia.");
  const client = createAutoMigrateClient({ url, authToken });
  try {
    const result = await client.execute({
      sql: "SELECT data FROM fast_absensi_vault WHERE id = ? LIMIT 1",
      args: ["primary"],
    });
    if (!result.rows.length) throw new Error("Data utama aplikasi belum tersedia di database.");
    const state = JSON.parse(String(result.rows[0].data || "{}"));
    if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("Format data utama tidak valid.");
    return state;
  } finally {
    client.close();
  }
}

export function cleanCredential(value: unknown): string {
  return String(value ?? "").trim().replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}
