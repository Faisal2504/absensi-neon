import { createClient, type Client } from "@libsql/client";

let clientInstance: Client | null = null;
let initialized = false;

export function getDb(): Client {
  if (clientInstance) return clientInstance;

  const rawUrl = (process.env.TURSO_DATABASE_URL || "").trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || "").trim();

  if (!rawUrl) {
    throw new Error(
      "TURSO_DATABASE_URL belum diatur di Environment Variables Vercel!"
    );
  }

  clientInstance = createClient({
    url: rawUrl,
    ...(authToken ? { authToken } : {}),
    intMode: "number",
  });

  return clientInstance;
}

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
