import type { PagesFunction } from "@cloudflare/workers-types";
import { createClient, type Client } from "@libsql/client/web";

/**
 * Fast Absensi Pro MFR — /api/sync
 * GET  → ambil state
 * POST → simpan state { state, forceReplace? }
 * Auto-heal skema Turso jika kolom `data` hilang.
 */

type Env = {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  LIBSQL_URL?: string;
  LIBSQL_AUTH_TOKEN?: string;
  DATABASE_URL?: string;
  DATABASE_AUTH_TOKEN?: string;
};

const STATE_ROW_ID = "primary";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
  };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders() });
}

function getEnv(env: Env) {
  const url = (
    env.TURSO_DATABASE_URL ||
    env.LIBSQL_URL ||
    env.DATABASE_URL ||
    ""
  ).trim();
  const authToken = (
    env.TURSO_AUTH_TOKEN ||
    env.LIBSQL_AUTH_TOKEN ||
    env.DATABASE_AUTH_TOKEN ||
    ""
  ).trim();
  return { url, authToken };
}

function getDb(env: Env): Client {
  const { url, authToken } = getEnv(env);
  if (!url) {
    throw new Error(
      "Environment TURSO_DATABASE_URL (atau LIBSQL_URL) belum di-set di Cloudflare Pages → Settings → Environment variables."
    );
  }
  return createClient({ url, authToken: authToken || undefined });
}

async function ensureSchema(db: Client) {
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
    // Rebuild total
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
      const valueCol = ["data", "payload", "json", "state", "value", "content", "body"].find(
        (c) => legacyNames.includes(c)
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

  // Pastikan updated_at ada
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

async function readState(db: Client): Promise<{ state: any | null; updatedAt: number }> {
  await ensureSchema(db);
  const res = await db.execute({
    sql: `SELECT data, updated_at FROM app_state WHERE id = ? LIMIT 1`,
    args: [STATE_ROW_ID],
  });
  if (!res.rows || res.rows.length === 0) {
    return { state: null, updatedAt: 0 };
  }
  const row: any = res.rows[0];
  const raw = row.data ?? row[0] ?? null;
  const updatedAt = Number(row.updated_at ?? row[1] ?? 0) || 0;
  if (raw == null || raw === "") return { state: null, updatedAt };
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return { state: parsed && typeof parsed === "object" ? parsed : null, updatedAt };
  } catch {
    return { state: null, updatedAt };
  }
}

async function writeState(db: Client, state: any) {
  await ensureSchema(db);
  const now = Date.now();
  const payload = JSON.stringify(state ?? {});
  await db.execute({
    sql: `
      INSERT INTO app_state (id, data, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        data = excluded.data,
        updated_at = excluded.updated_at
    `,
    args: [STATE_ROW_ID, payload, now],
  });
  return now;
}

export const onRequestOptions: PagesFunction<Env> = async () => {
  return new Response(null, { status: 204, headers: corsHeaders() });
};

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const db = getDb(context.env);
    const { state, updatedAt } = await readState(db);
    return json({
      ok: true,
      state,
      updatedAt,
      serverTime: Date.now(),
    });
  } catch (err: any) {
    return json(
      {
        ok: false,
        error: String(err?.message || err || "Gagal membaca state dari Turso"),
      },
      500
    );
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    let body: any = null;
    try {
      body = await context.request.json();
    } catch {
      return json({ ok: false, error: "Body JSON tidak valid." }, 400);
    }

    if (!body || typeof body.state !== "object" || body.state === null) {
      return json(
        { ok: false, error: "body.state wajib berupa object state aplikasi." },
        400
      );
    }

    const db = getDb(context.env);
    const forceReplace = !!body.forceReplace;

    if (!forceReplace) {
      // Optional: light merge could live here; client sudah merge. Simpan apa adanya.
    }

    const updatedAt = await writeState(db, body.state);
    const { state } = await readState(db);

    return json({
      ok: true,
      state,
      updatedAt,
      serverTime: Date.now(),
    });
  } catch (err: any) {
    return json(
      {
        ok: false,
        error: String(err?.message || err || "Gagal menulis state ke Turso"),
      },
      500
    );
  }
};
