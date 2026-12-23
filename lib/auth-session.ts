import { createClient } from "@libsql/client/web";

function createAutoMigrateClient(cfg: any) {
  const cleanCfg = {
    ...cfg,
    url: String(cfg?.url || "").trim().replace(/^["']|["']$/g, ""),
    authToken: String(cfg?.authToken || "").trim().replace(/^["']|["']$/g, ""),
  };
  const raw = createClient(cleanCfg);
  const origExec = raw.execute.bind(raw);
  let schemaPromise: Promise<void> | null = null;

  const ensureSchema = () => {
    if (!schemaPromise) {
      schemaPromise = (async () => {
        try {
          await origExec(`CREATE TABLE IF NOT EXISTS app_state (
            id TEXT PRIMARY KEY,
            data TEXT NOT NULL DEFAULT '{}',
            updated_at INTEGER NOT NULL DEFAULT 0
          )`);
          const info = await origExec(`PRAGMA table_info(app_state)`);
          const cols = (info.rows || []).map((r: any) =>
            String(r.name ?? r[1] ?? "").toLowerCase()
          );
          if (!cols.includes("data")) {
            await origExec(`ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'`);
            const oldCol = ["state_json", "payload", "state", "json", "value", "content"].find(
              (c) => cols.includes(c)
            );
            if (oldCol) {
              await origExec(
                `UPDATE app_state SET data = ${oldCol} WHERE ${oldCol} IS NOT NULL AND ${oldCol} != ''`
              );
            }
          }
          if (!cols.includes("updated_at")) {
            await origExec(`ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0`);
          }
        } catch {
          schemaPromise = null;
        }
      })();
    }
    return schemaPromise;
  };

  (raw as any).execute = async (...args: any[]) => {
    await ensureSchema();
    return (origExec as any)(...args);
  };
  if (typeof (raw as any).batch === "function") {
    const origBatch = (raw as any).batch.bind(raw);
    (raw as any).batch = async (...args: any[]) => {
      await ensureSchema();
      return origBatch(...args);
    };
  }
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

export type AdminPinVerifier = {
  version: 1;
  salt: string;
  hash: string;
};

export type EmployeePinVerifier = {
  version: 1;
  algorithm: "PBKDF2-SHA-256";
  iterations: number;
  salt: string;
  hash: string;
};

const EMPLOYEE_PIN_ITERATIONS = 210000;

export async function createEmployeePinVerifier(pin: string): Promise<EmployeePinVerifier> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = toBase64Url(saltBytes);
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: EMPLOYEE_PIN_ITERATIONS },
    material,
    256
  );
  return {
    version: 1,
    algorithm: "PBKDF2-SHA-256",
    iterations: EMPLOYEE_PIN_ITERATIONS,
    salt,
    hash: toBase64Url(new Uint8Array(bits)),
  };
}

export async function verifyEmployeePin(
  pin: string,
  verifier: EmployeePinVerifier | null | undefined
): Promise<boolean> {
  if (
    !verifier ||
    verifier.version !== 1 ||
    verifier.algorithm !== "PBKDF2-SHA-256" ||
    !Number.isInteger(verifier.iterations) ||
    verifier.iterations < 100000 ||
    verifier.iterations > 1000000 ||
    !verifier.salt ||
    !verifier.hash
  ) return false;
  try {
    const decodedSalt = fromBase64Url(verifier.salt);
    const salt = new ArrayBuffer(decodedSalt.byteLength);
    new Uint8Array(salt).set(decodedSalt);
    const material = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(pin),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations: verifier.iterations },
      material,
      256
    );
    const actual = new Uint8Array(bits);
    const expected = fromBase64Url(verifier.hash);
    if (actual.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
    return diff === 0;
  } catch {
    return false;
  }
}

export type AuthEnv = {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  LIBSQL_DATABASE_URL?: string;
  LIBSQL_AUTH_TOKEN?: string;
  AUTH_SESSION_SECRET?: string;
  FAST_ABSENSI_ADMIN_PIN?: string;
};

const COOKIE_NAME = "fast_absensi_session";
export const SESSION_SECONDS = 60 * 60 * 12;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function signingKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function createAdminPinVerifier(pin: string, secret: string): Promise<AdminPinVerifier> {
  const salt = toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
  const input = new TextEncoder().encode(`${salt}.${pin}`);
  const hash = await crypto.subtle.sign("HMAC", await signingKey(secret), input);
  return { version: 1, salt, hash: toBase64Url(new Uint8Array(hash)) };
}

export async function verifyAdminPin(
  pin: string,
  verifier: AdminPinVerifier | null | undefined,
  secret: string
): Promise<boolean> {
  if (!verifier || verifier.version !== 1 || !verifier.salt || !verifier.hash) return false;
  try {
    return await crypto.subtle.verify(
      "HMAC",
      await signingKey(secret),
      fromBase64Url(verifier.hash).buffer as ArrayBuffer,
      new TextEncoder().encode(`${verifier.salt}.${pin}`)
    );
  } catch {
    return false;
  }
}

export async function createSessionToken(session: AuthSession, secret: string): Promise<string> {
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(session)));
  const signature = await crypto.subtle.sign(
    "HMAC",
    await signingKey(secret),
    new TextEncoder().encode(payload)
  );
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
      new TextEncoder().encode(payload)
    );
    if (!valid) return null;
    const session = JSON.parse(
      new TextDecoder().decode(fromBase64Url(payload).buffer as ArrayBuffer)
    ) as AuthSession;
    if (
      !session ||
      !["admin", "employee"].includes(session.role) ||
      !Number.isFinite(session.exp) ||
      session.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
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
  const token = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(COOKIE_NAME + "="))
    ?.slice(COOKIE_NAME.length + 1);
  return token ? readSessionToken(token, secret) : Promise.resolve(null);
}

export async function readPrimaryState(env: AuthEnv): Promise<Record<string, any>> {
  const url = (env.TURSO_DATABASE_URL || env.LIBSQL_DATABASE_URL || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  const authToken = (env.TURSO_AUTH_TOKEN || env.LIBSQL_AUTH_TOKEN || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  if (!url || !authToken) {
    throw new Error("Konfigurasi koneksi database belum tersedia.");
  }

  const client = createAutoMigrateClient({ url, authToken });
  try {
    const result = await client.execute({
      sql: "SELECT data FROM app_state WHERE id = ? LIMIT 1",
      args: ["primary"],
    });

    if (!result.rows.length) {
      throw new Error(
        "Data sinkronisasi utama belum tersedia. Buka aplikasi dan pastikan sinkronisasi server selesai sebelum login."
      );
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
  return String(value ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
}
