/**
 * Fast Absensi Pro MFR — Turso / libSQL helper
 * Export yang dipakai seluruh API:
 *   getDb, ensureTable, ensureAppStateSchema, sql
 */
import { createClient, type Client, type InValue } from "@libsql/client/web";

export type DbClient = Client;

let _client: Client | null = null;
let _clientKey = "";

function readEnv(env?: Record<string, any>) {
  const src = env || (typeof process !== "undefined" ? process.env : {}) || {};
  const url = String(
    src.TURSO_DATABASE_URL ||
      src.LIBSQL_URL ||
      src.DATABASE_URL ||
      ""
  ).trim();
  const authToken = String(
    src.TURSO_AUTH_TOKEN ||
      src.LIBSQL_AUTH_TOKEN ||
      src.DATABASE_AUTH_TOKEN ||
      ""
  ).trim();
  return { url, authToken };
}

/** Ambil client Turso. Boleh pass env dari getRequestContext().env */
export function getDb(env?: Record<string, any>): Client {
  const { url, authToken } = readEnv(env);
  if (!url) {
    throw new Error(
      "TURSO_DATABASE_URL / LIBSQL_URL belum di-set di Cloudflare Pages → Settings → Environment variables."
    );
  }
  const key = `${url}::${authToken ? "tok" : "notok"}`;
  if (_client && _clientKey === key) return _client;
  _client = createClient({
    url,
    authToken: authToken || undefined,
  });
  _clientKey = key;
  return _client;
}

/**
 * Pastikan tabel ada dengan DDL sederhana.
 * Contoh: await ensureTable(db, `CREATE TABLE IF NOT EXISTS absensi (...)`)
 */
export async function ensureTable(db: Client, createSql: string): Promise<void> {
  const sqlText = String(createSql || "").trim();
  if (!sqlText) return;
  await db.execute(sqlText);
}

/** Alias kompatibilitas nama lama */
export const ensureTables = ensureTable;

/**
 * Tagged-template helper mirip postgres.js / drizzle sql``
 * Penggunaan:
 *   await sql`SELECT * FROM karyawan WHERE id = ${id}`
 *   await sql(db)`SELECT 1`
 * Atau:
 *   await sql(db, "SELECT * FROM t WHERE id = ?", [id])
 */
export async function sql(
  first: any,
  ...rest: any[]
): Promise<any> {
  // Bentuk: sql(db, "SELECT ... ?", [args])
  if (first && typeof first.execute === "function" && typeof rest[0] === "string") {
    const db = first as Client;
    const query = rest[0] as string;
    const args = (rest[1] as InValue[]) || [];
    return db.execute({ sql: query, args });
  }

  // Bentuk: sql(db)`SELECT ... ${val}`
  if (first && typeof first.execute === "function" && Array.isArray(rest[0])) {
    // actually won't happen this way
  }

  // Bentuk tagged: sql`SELECT ... ${val}`  OR  sql(db)`...`
  // Jika dipanggil sebagai sql(db)`query ${x}` → first=db, rest[0]=strings, rest[1..]=values
  if (first && typeof first.execute === "function" && rest.length >= 1 && Array.isArray(rest[0]) && "raw" in (rest[0] as any)) {
    const db = first as Client;
    const strings = rest[0] as TemplateStringsArray;
    const values = rest.slice(1) as InValue[];
    return execTagged(db, strings, values);
  }

  // Tagged tanpa db eksplisit: sql`SELECT ... ${val}` → pakai getDb()
  if (Array.isArray(first) && "raw" in (first as any)) {
    const strings = first as TemplateStringsArray;
    const values = rest as InValue[];
    const db = getDb();
    return execTagged(db, strings, values);
  }

  // Bentuk: sql("SELECT ...", [args])
  if (typeof first === "string") {
    const db = getDb();
    const args = (rest[0] as InValue[]) || [];
    return db.execute({ sql: first, args });
  }

  throw new Error("sql(): format pemanggilan tidak dikenali");
}

function execTagged(db: Client, strings: TemplateStringsArray, values: InValue[]) {
  let query = "";
  const args: InValue[] = [];
  for (let i = 0; i < strings.length; i++) {
    query += strings[i];
    if (i < values.length) {
      query += "?";
      args.push(values[i]);
    }
  }
  return db.execute({ sql: query, args });
}

/** Pastikan tabel app_state untuk /api/sync punya kolom `data` */
export async function ensureAppStateSchema(db: Client) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL DEFAULT 0
    )
  `);

  const cols = await db.execute(`PRAGMA table_info(app_state)`);
  const names = new Set(
    (cols.rows || []).map((r: any) => String(r.name || r[1] || "").toLowerCase())
  );

  if (!names.has("data")) {
    for (const alt of ["payload", "json", "state", "value", "content", "body"]) {
      if (names.has(alt)) {
        try {
          await db.execute(`ALTER TABLE app_state RENAME COLUMN ${alt} TO data`);
          names.add("data");
          break;
        } catch (_) {}
      }
    }
  }

  if (!names.has("data")) {
    try {
      await db.execute(`ALTER TABLE app_state RENAME TO app_state_legacy_tmp`);
    } catch (_) {
      await db.execute(`DROP TABLE IF EXISTS app_state`);
    }
    await db.execute(`
      CREATE TABLE app_state (
        id TEXT PRIMARY KEY NOT NULL,
        data TEXT NOT NULL DEFAULT '{}',
        updated_at INTEGER NOT NULL DEFAULT 0
      )
    `);
    try {
      const legacyCols = await db.execute(`PRAGMA table_info(app_state_legacy_tmp)`);
      const legacyNames = (legacyCols.rows || []).map((r: any) =>
        String(r.name || r[1] || "").toLowerCase()
      );
      const valueCol = ["data", "payload", "json", "state", "value", "content", "body"].find((c) =>
        legacyNames.includes(c)
      );
      if (legacyNames.includes("id") && valueCol) {
        const ts = legacyNames.includes("updated_at")
          ? "updated_at"
          : legacyNames.includes("updatedat")
            ? "updatedAt"
            : "0";
        await db.execute(
          `INSERT OR REPLACE INTO app_state (id, data, updated_at)
           SELECT id, CAST(${valueCol} AS TEXT), COALESCE(${ts}, 0) FROM app_state_legacy_tmp`
        );
      }
      await db.execute(`DROP TABLE IF EXISTS app_state_legacy_tmp`);
    } catch (_) {
      try {
        await db.execute(`DROP TABLE IF EXISTS app_state_legacy_tmp`);
      } catch (__) {}
    }
  }

  const cols2 = await db.execute(`PRAGMA table_info(app_state)`);
  const names2 = new Set(
    (cols2.rows || []).map((r: any) => String(r.name || r[1] || "").toLowerCase())
  );
  if (!names2.has("updated_at")) {
    try {
      await db.execute(
        `ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0`
      );
    } catch (_) {}
  }

  try {
    await db.execute(
      `CREATE INDEX IF NOT EXISTS idx_app_state_updated ON app_state(updated_at)`
    );
  } catch (_) {}
}

export const STATE_ROW_ID = "primary";

/** Helper inisialisasi tabel absensi umum (jika route memanggil ensureTable tanpa SQL) */
export async function ensureAbsensiTables(db: Client) {
  await ensureTable(
    db,
    `CREATE TABLE IF NOT EXISTS absensi (
      id TEXT PRIMARY KEY NOT NULL,
      emp_id TEXT,
      emp_name TEXT,
      type TEXT,
      status TEXT,
      date_key TEXT,
      time_in TEXT,
      time_out TEXT,
      late_minutes INTEGER DEFAULT 0,
      photo_in TEXT,
      photo_out TEXT,
      lat REAL,
      lng REAL,
      meta TEXT,
      created_at INTEGER DEFAULT 0
    )`
  );
  await ensureTable(
    db,
    `CREATE TABLE IF NOT EXISTS karyawan (
      id TEXT PRIMARY KEY NOT NULL,
      pin TEXT,
      name TEXT,
      wa TEXT,
      schedule TEXT,
      qr_enabled INTEGER DEFAULT 0,
      is_locked INTEGER DEFAULT 0,
      meta TEXT,
      updated_at INTEGER DEFAULT 0
    )`
  );
  await ensureAppStateSchema(db);
}
