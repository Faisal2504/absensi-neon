import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL || "";
const authToken = process.env.TURSO_AUTH_TOKEN || "";

export const db = createClient({
  url,
  authToken,
});

let initialized = false;

export async function ensureDbInitialized() {
  if (initialized) return;
  await db.execute(`
    CREATE TABLE IF NOT EXISTS absensi_app_state (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    )
  `);
  initialized = true;
}
