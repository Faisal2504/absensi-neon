import { createClient } from "@libsql/client/web";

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

/**
 * Read the same canonical state row used by /api/sync.
 * The previous implementation queried fast_absensi_vault.data, a table/column
 * that is not part of this application's current Turso sync schema.
 * This is read-only: it does not create, alter, delete, or overwrite data.
 */
export async function readPrimaryState(env: AuthEnv): Promise<Record<string, any>> {
  const url = env.TURSO_DATABASE_URL?.trim();
  const authToken = env.TURSO_AUTH_TOKEN?.trim();
  if (!url || !authToken) throw new Error("Konfigurasi koneksi database belum tersedia.");

  const client = createClient({ url, authToken });
  try {
    const result = await client.execute({
      sql: "SELECT data FROM app_state WHERE id = ? LIMIT 1",
      args: ["default"],
    });

    if (!result.rows.length) {
      throw new Error("Data sinkronisasi utama belum tersedia. Buka aplikasi dan pastikan sinkronisasi server selesai sebelum login.");
    }

    const raw = result.rows[0].data;
    const state = JSON.parse(String(raw ?? "{}"));
    if (!state || typeof state !== "object" || Array.isArray(state)) {
      throw new Error("Format data sinkronisasi utama tidak valid.");
    }
    return state;
  } finally {
    client.close();
  }
}

export function cleanCredential(value: unknown): string {
  return String(value ?? "").trim().replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}
