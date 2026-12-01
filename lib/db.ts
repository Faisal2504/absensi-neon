import { createClient, InValue } from '@libsql/client/web';

let client: ReturnType<typeof createClient> | null = null;

export function getDb() {
  if (client) return client;

  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url || !authToken) {
    throw new Error('TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum terpasang.');
  }

  client = createClient({
    url,
    authToken,
  });

  return client;
}

export async function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  const db = getDb();
  let query = strings[0];
  for (let i = 0; i < values.length; i++) {
    query += '?' + strings[i + 1];
  }
  const result = await db.execute({
    sql: query,
    args: values as InValue[],
  });
  return result.rows;
}

export async function ensureTable() {
  const db = getDb();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS absensi_store (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
  return db;
}
