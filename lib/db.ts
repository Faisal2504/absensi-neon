import { createClient, type Client } from "@libsql/client";

let clientInstance: Client | null = null;
let initialized = false;

export function getDb(): Client {
  if (clientInstance) return clientInstance;

  const rawUrl = (process.env.TURSO_DATABASE_URL || "").trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || "").trim();

  // Fallback aman agar tahap 'next build' di Vercel tidak crash jika env belum dimuat saat static check
  const safeUrl = rawUrl.length > 0 ? rawUrl : "file:./local-build.db";

  clientInstance = createClient({
    url: safeUrl,
    ...(authToken ? { authToken } : {}),
    intMode: "number",
  });

  return clientInstance;
}

// Lazy proxy agar tetap kompatibel dengan pemanggilan `db.execute(...)` tanpa inisialisasi prematur
export const db: Client = new Proxy({} as Client, {
  get(_target, prop) {
    const client = getDb();
    const value = Reflect.get(client, prop);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

export async function ensureDbInitialized(): Promise<void> {
  if (initialized) return;
  const client = getDb();
  await client.execute(`
    CREATE TABLE IF NOT EXISTS absensi_app_state (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    )
  `);
  initialized = true;
}
