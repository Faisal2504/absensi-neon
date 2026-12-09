import { connect } from "@tidbcloud/serverless";
import { getRequestContext } from "@cloudflare/next-on-pages";

type RuntimeEnv = {
  TIDB_DATABASE_URL?: string;
};

export type BackupSnapshot = {
  state: Record<string, unknown> | null;
  updatedAt: number;
};

function getTidbUrl(): string {
  let cf: any = {};
  try { cf = getRequestContext()?.env || {}; } catch {}
  const env = { ...process.env, ...cf } as any;
  let raw = String(env.TIDB_DATABASE_URL || "").trim().replace(/^["']+|["']+$/g, "");
  if (!raw && env.TIDB_HOST && env.TIDB_USER && env.TIDB_PASSWORD) {
    raw = `mysql://${encodeURIComponent(String(env.TIDB_USER).trim())}:${encodeURIComponent(String(env.TIDB_PASSWORD).trim())}@${String(env.TIDB_HOST).trim()}:${String(env.TIDB_PORT || "4000").trim()}/${String(env.TIDB_DATABASE || "test").trim()}`;
  }
  const url = raw.replace(/^mysqls?:\/\//i, "mysql://").replace(/^mysql2:\/\//i, "mysql://");
  if (!url) throw new Error("TIDB_DATABASE_URL belum diatur pada environment server.");
  if (!url.startsWith("mysql://")) throw new Error("TIDB_DATABASE_URL harus memakai format mysql://username:password@host:4000/database.");
  return url;
}
export function getTidbSafeInfo() {
  try { const u = new URL(getTidbUrl()); return { host: u.hostname, port: u.port || "4000", database: u.pathname.replace(/^\/+/, "") || "(kosong)" }; }
  catch { return { host: null, port: null, database: null }; }
}

export function getTidb() {
  return connect({ url: getTidbUrl() });
}

export async function ensureTidbBackupTable(): Promise<void> {
  const db = getTidb();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS fast_absensi_state_backup (
      id VARCHAR(64) NOT NULL PRIMARY KEY,
      state_json LONGTEXT NOT NULL,
      updated_at BIGINT NOT NULL,
      source VARCHAR(24) NOT NULL DEFAULT 'turso'
    )
  `);
}

export async function readTidbBackup(): Promise<BackupSnapshot> {
  const db = getTidb();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS fast_absensi_state_backup (
      id VARCHAR(64) NOT NULL PRIMARY KEY,
      state_json LONGTEXT NOT NULL,
      updated_at BIGINT NOT NULL,
      source VARCHAR(24) NOT NULL DEFAULT 'turso'
    )
  `);
  const rows = await db.execute(
    "SELECT state_json, updated_at FROM fast_absensi_state_backup WHERE id = ? LIMIT 1",
    ["default"]
  );
  if (!rows.length) return { state: null, updatedAt: 0 };

  const row = rows[0] as Record<string, unknown>;
  const raw = row.state_json;
  let state: Record<string, unknown> | null = null;
  if (typeof raw === "string") {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      state = parsed as Record<string, unknown>;
    } else {
      throw new Error("Snapshot TiDB bukan object state yang valid; pemulihan dihentikan.");
    }
  } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    state = raw as Record<string, unknown>;
  } else {
    throw new Error("Snapshot TiDB kosong atau rusak; pemulihan dihentikan.");
  }
  return { state, updatedAt: Number(row.updated_at || 0) };
}

export async function writeTidbBackup(
  state: Record<string, unknown>,
  updatedAt: number,
  source: "turso" | "tidb-failover"
): Promise<void> {
  const db = getTidb();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS fast_absensi_state_backup (
      id VARCHAR(64) NOT NULL PRIMARY KEY,
      state_json LONGTEXT NOT NULL,
      updated_at BIGINT NOT NULL,
      source VARCHAR(24) NOT NULL DEFAULT 'turso'
    )
  `);
  await db.execute(
    `INSERT INTO fast_absensi_state_backup (id, state_json, updated_at, source)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       state_json = IF(VALUES(updated_at) >= updated_at, VALUES(state_json), state_json),
       source = IF(VALUES(updated_at) >= updated_at, VALUES(source), source),
       updated_at = GREATEST(updated_at, VALUES(updated_at))`,
    ["default", JSON.stringify(state), updatedAt, source]
  );
}
