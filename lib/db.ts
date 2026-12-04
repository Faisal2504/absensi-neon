import { createClient, InValue } from '@libsql/client/web';
import { getRequestContext } from '@cloudflare/next-on-pages';

let client: ReturnType<typeof createClient> | null = null;

function readRuntimeEnv(name: string): string | undefined {
  // Cloudflare Pages runtime bindings must be read from the active request context.
  try {
    const env = getRequestContext().env as Record<string, unknown>;
    const value = env[name];
    if (typeof value === 'string' && value.trim()) return value.trim();
  } catch {
    // Outside a Cloudflare request context, fall back to process.env.
  }

  const fallback = process.env[name];
  return typeof fallback === 'string' && fallback.trim()
    ? fallback.trim()
    : undefined;
}

export function getDb() {
  if (client) return client;

  const url = readRuntimeEnv('TURSO_DATABASE_URL');
  const authToken = readRuntimeEnv('TURSO_AUTH_TOKEN');

  if (!url || !authToken) {
    throw new Error('TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum tersedia pada runtime Cloudflare.');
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
