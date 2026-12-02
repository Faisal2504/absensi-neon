import { getDb } from "@/lib/db";

export const SESSION_COOKIE_NAME = "__Host-fast_absensi_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;
const PIN_HASH_ITERATIONS = 210_000;
const SESSION_TOKEN_BYTES = 32;

export type AppRole = "ADMIN" | "MANAGER" | "STAFF";

export interface AuthSession {
  userId: string;
  role: AppRole;
  expiresAt: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toBase64Url(new Uint8Array(digest));
}

async function ensureSessionTable(): Promise<void> {
  const db = getDb();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS auth_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'MANAGER', 'STAFF')),
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      revoked_at INTEGER
    )
  `);
  await db.execute(
    "CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id ON auth_sessions(user_id)"
  );
}

export async function hashPin(pin: string): Promise<string> {
  if (!/^\d{4,12}$/.test(pin)) {
    throw new Error("PIN harus terdiri dari 4 sampai 12 angka.");
  }

  const salt = randomBytes(16);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: toArrayBuffer(salt),
      iterations: PIN_HASH_ITERATIONS,
    },
    key,
    256
  );

  return [
    "pbkdf2-sha256",
    String(PIN_HASH_ITERATIONS),
    toBase64Url(salt),
    toBase64Url(new Uint8Array(bits)),
  ].join("$");
}

export async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  if (!/^\d{4,12}$/.test(pin)) return false;

  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return false;

  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 100_000 || iterations > 1_000_000) {
    return false;
  }

  try {
    const salt = fromBase64Url(parts[2]);
    const expected = fromBase64Url(parts[3]);
    if (salt.length !== 16 || expected.length !== 32) return false;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(pin),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const actualBuffer = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: toArrayBuffer(salt), iterations },
      key,
      256
    );
    const actual = new Uint8Array(actualBuffer);

    let difference = 0;
    for (let index = 0; index < expected.length; index += 1) {
      difference |= expected[index] ^ actual[index];
    }
    return difference === 0;
  } catch {
    return false;
  }
}

export async function createSession(input: {
  userId: string;
  role: AppRole;
}): Promise<{ token: string; expiresAt: number }> {
  if (!input.userId.trim()) throw new Error("ID pengguna wajib diisi.");

  await ensureSessionTable();

  const token = toBase64Url(randomBytes(SESSION_TOKEN_BYTES));
  const tokenHash = await sha256(token);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + SESSION_TTL_SECONDS;

  await getDb().execute({
    sql: `
      INSERT INTO auth_sessions (token_hash, user_id, role, created_at, expires_at, revoked_at)
      VALUES (?, ?, ?, ?, ?, NULL)
    `,
    args: [tokenHash, input.userId, input.role, now, expiresAt],
  });

  return { token, expiresAt };
}

function readCookie(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim() || null;
    }
  }
  return null;
}

export async function getSession(request: Request): Promise<AuthSession | null> {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (!token || token.length > 128) return null;

  await ensureSessionTable();
  const tokenHash = await sha256(token);
  const now = Math.floor(Date.now() / 1000);
  const result = await getDb().execute({
    sql: `
      SELECT user_id, role, expires_at
      FROM auth_sessions
      WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ?
      LIMIT 1
    `,
    args: [tokenHash, now],
  });

  const row = result.rows[0];
  if (!row) return null;

  const role = String(row.role);
  if (role !== "ADMIN" && role !== "MANAGER" && role !== "STAFF") return null;

  return {
    userId: String(row.user_id),
    role,
    expiresAt: Number(row.expires_at),
  };
}

export async function revokeSession(request: Request): Promise<void> {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (!token || token.length > 128) return;

  await ensureSessionTable();
  await getDb().execute({
    sql: "UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL",
    args: [Math.floor(Date.now() / 1000), await sha256(token)],
  });
}

export function setSessionCookie(response: Response, token: string): Response {
  response.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`
  );
  return response;
}

export function clearSessionCookie(response: Response): Response {
  response.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`
  );
  return response;
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function requireSameOrigin(request: Request): Response | null {
  if (isSameOriginRequest(request)) return null;
  return Response.json(
    { ok: false, error: { code: "CSRF_ORIGIN_REJECTED", message: "Asal permintaan tidak diizinkan." } },
    { status: 403 }
  );
}
