import { createClient, type Client } from "@libsql/client/web";

function createAutoMigrateClient(cfg: any) {
  const cleanCfg = {
    ...cfg,
    url: String(cfg?.url || "").trim().replace(/^["']|["']$/g, ""),
    authToken: String(cfg?.authToken || "").trim().replace(/^["']|["']$/g, ""),
  };
  const raw = createClient(cleanCfg);
  let schemaPromise: Promise<void> | null = null;

  const ensureSchema = () => {
    if (!schemaPromise) {
      schemaPromise = (async () => {
        try {
          await raw.execute(`CREATE TABLE IF NOT EXISTS app_state (
            id TEXT PRIMARY KEY,
            data TEXT NOT NULL DEFAULT '{}',
            updated_at INTEGER NOT NULL DEFAULT 0
          )`);
          const info = await raw.execute(`PRAGMA table_info(app_state)`);
          const cols = (info.rows || []).map((r: any) =>
            String(r.name ?? r[1] ?? "").toLowerCase()
          );
          if (!cols.includes("data")) {
            await raw.execute(`ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'`);
            const oldCol = ["state_json", "payload", "state", "json", "value", "content"].find(
              (c) => cols.includes(c)
            );
            if (oldCol) {
              await raw.execute(
                `UPDATE app_state SET data = ${oldCol} WHERE ${oldCol} IS NOT NULL AND ${oldCol} != ''`
              );
            }
          }
          if (!cols.includes("updated_at")) {
            await raw.execute(`ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0`);
          }
        } catch (err) {
          schemaPromise = null;
        }
      })();
    }
    return schemaPromise;
  };

  const origExec = raw.execute.bind(raw);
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

import { getRequestContext } from "@cloudflare/next-on-pages";

type TursoBindings = {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  LIBSQL_DATABASE_URL?: string;
  LIBSQL_AUTH_TOKEN?: string;
};

export function getDb(): Client {
  let env: TursoBindings = {};
  try {
    env = getRequestContext().env as unknown as TursoBindings;
  } catch {
    // Local development fallback.
  }

  const url = (
    env.TURSO_DATABASE_URL ||
    env.LIBSQL_DATABASE_URL ||
    (process.env.TURSO_DATABASE_URL || "").trim().replace(/^["']|["']$/g, "") ||
    process.env.LIBSQL_DATABASE_URL ||
    ""
  ).trim();
  const authToken = (
    env.TURSO_AUTH_TOKEN ||
    env.LIBSQL_AUTH_TOKEN ||
    (process.env.TURSO_AUTH_TOKEN || "").trim().replace(/^["']|["']$/g, "") ||
    process.env.LIBSQL_AUTH_TOKEN ||
    ""
  ).trim();

  if (!url || !authToken) {
    throw new Error("TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum tersedia.");
  }

  return createAutoMigrateClient({ url, authToken });
}

/**
 * Compatibility helper for routes that use the legacy absensi_store table.
 * It does not drop, truncate, rename, or overwrite existing tables or rows.
 */
export async function ensureTable(): Promise<Client> {
  const db = getDb();
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS absensi_store (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export async function ensureAppStateSchema(db: Client): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL DEFAULT 0
    )
  `);

  const cols = await db.execute("PRAGMA table_info(app_state)");
  const rows = Array.isArray(cols?.rows) ? cols.rows : [];
  const names = new Set(
    rows.map((row: any) => String(row?.name ?? row?.[1] ?? "").toLowerCase())
  );

  if (!names.has("data")) {
    let renamed = false;
    for (const alt of ["payload", "json", "state", "value", "content", "body"]) {
      if (names.has(alt)) {
        await db.execute(`ALTER TABLE app_state RENAME COLUMN "${alt}" TO "data"`);
        names.add("data");
        renamed = true;
        break;
      }
    }
    if (!renamed) {
      await db.execute(
        "ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'"
      );
      names.add("data");
    }
  }

  if (!names.has("updated_at")) {
    await db.execute(
      "ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0"
    );
  }
}
