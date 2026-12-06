import { createClient, type Client } from "@libsql/client/web";

let _client: Client | null = null;

export function getTursoEnv() {
  const url =
    (process.env.TURSO_DATABASE_URL ||
      process.env.LIBSQL_URL ||
      process.env.DATABASE_URL ||
      "").trim();
  const authToken =
    (process.env.TURSO_AUTH_TOKEN ||
      process.env.LIBSQL_AUTH_TOKEN ||
      process.env.DATABASE_AUTH_TOKEN ||
      "").trim();
  return { url, authToken };
}

export function getDb(): Client {
  if (_client) return _client;
  const { url, authToken } = getTursoEnv();
  if (!url) {
    throw new Error(
      "TURSO_DATABASE_URL / LIBSQL_URL belum di-set di environment Cloudflare Pages."
    );
  }
  _client = createClient({
    url,
    authToken: authToken || undefined,
  });
  return _client;
}

/** Pastikan tabel & kolom `data` ada (auto-heal schema). */
export async function ensureAppStateSchema(db: Client) {
  // Buat tabel jika belum ada
  await db.execute(`
    CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL DEFAULT 0
    )
  `);

  // Cek kolom existing
  const cols = await db.execute(`PRAGMA table_info(app_state)`);
  const names = new Set(
    (cols.rows || []).map((r: any) => String(r.name || r[1] || "").toLowerCase())
  );

  // Jika tabel kosong-struktur aneh / tanpa kolom data → rebuild aman
  if (!names.has("data")) {
    // Coba rename kolom alternatif umum
    if (names.has("payload")) {
      try {
        await db.execute(`ALTER TABLE app_state RENAME COLUMN payload TO data`);
        names.add("data");
      } catch (_) {}
    }
    if (!names.has("data") && names.has("json")) {
      try {
        await db.execute(`ALTER TABLE app_state RENAME COLUMN json TO data`);
        names.add("data");
      } catch (_) {}
    }
    if (!names.has("data") && names.has("state")) {
      try {
        await db.execute(`ALTER TABLE app_state RENAME COLUMN state TO data`);
        names.add("data");
      } catch (_) {}
    }
  }

  if (!names.has("data")) {
    // Rebuild: pindahkan data lama jika ada kolom value/content
    await db.execute(`ALTER TABLE app_state RENAME TO app_state_legacy_tmp`);
    await db.execute(`
      CREATE TABLE app_state (
        id TEXT PRIMARY KEY NOT NULL,
        data TEXT NOT NULL DEFAULT '{}',
        updated_at INTEGER NOT NULL DEFAULT 0
      )
    `);
    // Coba salin dari legacy
    try {
      const legacyCols = await db.execute(`PRAGMA table_info(app_state_legacy_tmp)`);
      const legacyNames = (legacyCols.rows || []).map((r: any) =>
        String(r.name || r[1] || "").toLowerCase()
      );
      const valueCol =
        ["data", "payload", "json", "state", "value", "content", "body"].find((c) =>
          legacyNames.includes(c)
        ) || null;
      const idCol = legacyNames.includes("id") ? "id" : null;
      const tsCol = legacyNames.includes("updated_at")
        ? "updated_at"
        : legacyNames.includes("updatedAt")
          ? "updatedAt"
          : null;
      if (idCol && valueCol) {
        await db.execute(
          `INSERT OR REPLACE INTO app_state (id, data, updated_at)
           SELECT ${idCol}, CAST(${valueCol} AS TEXT), COALESCE(${tsCol || "0"}, 0)
           FROM app_state_legacy_tmp`
        );
      }
    } catch (_) {}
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

  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_app_state_updated ON app_state(updated_at)`
  );
}

export const STATE_ROW_ID = "primary";
