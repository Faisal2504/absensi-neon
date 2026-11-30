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
      data TEXT NOT NULL DEFAULT '{}',
      version INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT ''
    )
  `);

  // Cek kolom yang ada pada tabel lama agar tidak muncul error "no such column"
  const tableInfo = await client.execute("PRAGMA table_info(absensi_app_state)");
  const existingCols = new Set(
    tableInfo.rows.map((r) => String(r.name || "").toLowerCase())
  );

  if (!existingCols.has("data")) {
    await client.execute(
      "ALTER TABLE absensi_app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'"
    );

    // Salin otomatis jika tabel lama memakai nama kolom JSON lain
    const legacyCols = ["state", "state_json", "payload", "value", "content", "json"];
    for (const col of legacyCols) {
      if (existingCols.has(col)) {
        await client.execute(
          `UPDATE absensi_app_state SET data = ${col} WHERE (data = '{}' OR data = '') AND ${col} IS NOT NULL`
        );
        break;
      }
    }
  }

  if (!existingCols.has("version")) {
    await client.execute(
      "ALTER TABLE absensi_app_state ADD COLUMN version INTEGER NOT NULL DEFAULT 1"
    );
  }

  if (!existingCols.has("updated_at")) {
    await client.execute(
      "ALTER TABLE absensi_app_state ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''"
    );
  }

  initialized = true;
}
