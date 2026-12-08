/**
 * Fast Absensi Pro MFR — Turso / libSQL helper
 * Kompatibel dengan pemanggilan existing:
 *   const db = await ensureTable();
 *   import { getDb, ensureTable, sql } from '@/lib/db'
 */
import { createClient, type Client, type InValue } from "@libsql/client/web";

function createAutoMigrateClient(cfg: any) {
  const raw = createClient(cfg);
  let ready: Promise<void> | null = null;
  const ensure = () => {
    if (!ready) {
      ready = (async () => {
        try {
          await raw.execute(`CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, data TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL DEFAULT 0)`);
          const info = await raw.execute(`PRAGMA table_info(app_state)`);
          const cols = (info.rows || []).map((r: any) => String(r.name ?? r[1] ?? "").toLowerCase());
          if (!cols.includes("data")) {
            await raw.execute(`ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'`);
            const oldCol = ["state_json", "payload", "state", "json", "value", "content"].find((c) => cols.includes(c));
            if (oldCol) {
              await raw.execute(`UPDATE app_state SET data = ${oldCol} WHERE ${oldCol} IS NOT NULL AND ${oldCol} != ''`);
            }
          }
          if (!cols.includes("updated_at")) {
            await raw.execute(`ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0`);
          }
        } catch (_) {}
      })();
    }
    return ready;
  };
  const origExec = raw.execute.bind(raw);
  (raw as any).execute = async (...args: any[]) => {
    await ensure();
    return (origExec as any)(...args);
  };
  return raw;
}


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

function resolveCloudflareEnv(): Record<string, any> | undefined {
  try {
    // @ts-ignore
    const { getRequestContext } = require("@cloudflare/next-on-pages");
    const ctx = getRequestContext?.();
    if (ctx?.env) return ctx.env as Record<string, any>;
  } catch (_) {}
  return undefined;
}

/** Ambil client Turso. Optional: pass env dari getRequestContext().env */
export function getDb(env?: Record<string, any>): Client {
  const merged = env || resolveCloudflareEnv();
  const { url, authToken } = readEnv(merged);
  if (!url) {
    throw new Error(
      "TURSO_DATABASE_URL / LIBSQL_URL belum di-set di Cloudflare Pages → Settings → Environment variables."
    );
  }
  const key = `${url}::${authToken ? "tok" : "notok"}`;
  if (_client && _clientKey === key) return _client;
  _client = createAutoMigrateClient({
    url,
    authToken: authToken || undefined,
  });
  _clientKey = key;
  return _client;
}

async function runCreate(db: Client, ddl: string) {
  try {
    await db.execute(ddl);
  } catch (_) {
    // ignore if already exists / unsupported
  }
}

/** Buat semua tabel inti aplikasi */
export async function ensureAppStateSchema(db: Client) {
  await runCreate(
    db,
    `CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL DEFAULT 0
    )`
  );

  // Heal kolom data jika tabel lama beda skema
  try {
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
        await runCreate(db, `DROP TABLE IF EXISTS app_state`);
      }
      await runCreate(
        db,
        `CREATE TABLE IF NOT EXISTS app_state (
          id TEXT PRIMARY KEY NOT NULL,
          data TEXT NOT NULL DEFAULT '{}',
          updated_at INTEGER NOT NULL DEFAULT 0
        )`
      );
      try {
        await db.execute(`DROP TABLE IF EXISTS app_state_legacy_tmp`);
      } catch (_) {}
    }
    if (!names.has("updated_at")) {
      try {
        await db.execute(
          `ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0`
        );
      } catch (_) {}
    }
  } catch (_) {}
}

async function ensureCoreTables(db: Client) {
  await ensureAppStateSchema(db);

  await runCreate(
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

  await runCreate(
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

  await runCreate(
    db,
    `CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT,
      updated_at INTEGER DEFAULT 0
    )`
  );

  await runCreate(
    db,
    `CREATE TABLE IF NOT EXISTS late_alerts (
      id TEXT PRIMARY KEY NOT NULL,
      emp_id TEXT,
      emp_name TEXT,
      date_key TEXT,
      minutes INTEGER DEFAULT 0,
      meta TEXT,
      created_at INTEGER DEFAULT 0
    )`
  );

  await runCreate(
    db,
    `CREATE TABLE IF NOT EXISTS departure_boards (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT,
      note TEXT,
      data_url TEXT,
      file_name TEXT,
      is_pdf INTEGER DEFAULT 0,
      created_at TEXT,
      meta TEXT
    )`
  );
}

/**
 * API LAMA yang dipakai route:
 *   const db = await ensureTable();
 * Tanpa argumen → return Client setelah pastikan tabel siap.
 *
 * Overload kompatibel:
 *   await ensureTable(db, "CREATE TABLE IF NOT EXISTS ...")
 */
export async function ensureTable(
  a?: Client | string | Record<string, any>,
  b?: string
): Promise<Client> {
  // ensureTable(db, ddl)
  if (a && typeof (a as any).execute === "function" && typeof b === "string") {
    await runCreate(a as Client, b);
    return a as Client;
  }
  // ensureTable(ddl) — jarang
  if (typeof a === "string") {
    const db = getDb();
    await runCreate(db, a);
    await ensureCoreTables(db);
    return db;
  }
  // ensureTable(env?) atau ensureTable()
  const env =
    a && typeof a === "object" && !(a as any).execute
      ? (a as Record<string, any>)
      : undefined;
  const db = getDb(env);
  await ensureCoreTables(db);
  return db;
}

/** Alias */
export const ensureTables = ensureTable;

/**
 * sql helper — mendukung beberapa gaya:
 *   await sql`SELECT * FROM karyawan WHERE id = ${id}`
 *   await sql("SELECT * FROM karyawan WHERE id = ?", [id])
 *   await sql(db, "SELECT ...", [args])
 */
export async function sql(first: any, ...rest: any[]): Promise<any> {
  // sql(db, "query", [args])
  if (first && typeof first.execute === "function" && typeof rest[0] === "string") {
    const db = first as Client;
    const query = rest[0] as string;
    const args = (rest[1] as InValue[]) || [];
    return db.execute({ sql: query, args });
  }

  // sql(db)`query ${v}`  — tagged after db
  if (
    first &&
    typeof first.execute === "function" &&
    rest.length >= 1 &&
    Array.isArray(rest[0]) &&
    (rest[0] as any).raw
  ) {
    return execTagged(first as Client, rest[0] as unknown as TemplateStringsArray, rest.slice(1));
  }

  // sql`query ${v}`
  if (Array.isArray(first) && (first as any).raw) {
    const db = getDb();
    return execTagged(db, first as unknown as TemplateStringsArray, rest as InValue[]);
  }

  // sql("query", [args])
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

export const STATE_ROW_ID = "primary";
