import { createClient, type Client } from "@libsql/client/web";

export const DEFAULT_SERVER_CODE = "MFR-V2-2026";
export const DEFAULT_CANONICAL_URL =
  process.env.NEXT_PUBLIC_CANONICAL_URL || "https://absensi-neon.pages.dev";
export const BUILD_VERSION =
  process.env.NEXT_PUBLIC_BUILD_VERSION ||
  process.env.CF_PAGES_COMMIT_SHA ||
  "MFR-2026.12.10-1PINTU";

let cachedClient: Client | null = null;
let schemaReady = false;

function normalizeTursoUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/^libsql:\/\//i, "https://");
}

export function getTursoClient(): Client {
  if (cachedClient) return cachedClient;
  const rawUrl =
    process.env.TURSO_DATABASE_URL ||
    process.env.NEXT_PUBLIC_TURSO_DATABASE_URL ||
    "";
  const authToken =
    process.env.TURSO_AUTH_TOKEN ||
    process.env.NEXT_PUBLIC_TURSO_AUTH_TOKEN ||
    "";

  if (!rawUrl) {
    throw new Error("TURSO_DATABASE_URL belum diatur di environment variables.");
  }

  cachedClient = createClient({
    url: normalizeTursoUrl(rawUrl),
    authToken: authToken.trim(),
  });
  return cachedClient;
}

export async function ensureUnifiedSchema(): Promise<void> {
  if (schemaReady) return;
  const db = getTursoClient();

  await db.execute(`
    CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL DEFAULT '{}',
      rev INTEGER NOT NULL DEFAULT 1,
      server_code TEXT NOT NULL DEFAULT '${DEFAULT_SERVER_CODE}',
      canonical_url TEXT NOT NULL DEFAULT '${DEFAULT_CANONICAL_URL}',
      updated_at TEXT NOT NULL DEFAULT ''
    )
  `);

  const info = await db.execute(`PRAGMA table_info(app_state)`);
  const existingCols = new Set(
    info.rows.map((r) => String(r.name || "").toLowerCase())
  );

  const requiredCols: Array<[string, string]> = [
    ["data", "TEXT NOT NULL DEFAULT '{}'"],
    ["rev", "INTEGER NOT NULL DEFAULT 1"],
    ["server_code", `TEXT NOT NULL DEFAULT '${DEFAULT_SERVER_CODE}'`],
    ["canonical_url", `TEXT NOT NULL DEFAULT '${DEFAULT_CANONICAL_URL}'`],
    ["updated_at", "TEXT NOT NULL DEFAULT ''"],
  ];

  for (const [col, def] of requiredCols) {
    if (!existingCols.has(col)) {
      await db.execute(`ALTER TABLE app_state ADD COLUMN ${col} ${def}`);
    }
  }

  const check = await db.execute({
    sql: `SELECT id FROM app_state WHERE id = ? LIMIT 1`,
    args: ["primary"],
  });

  if (check.rows.length === 0) {
    await db.execute({
      sql: `INSERT INTO app_state (id, data, rev, server_code, canonical_url, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        "primary",
        JSON.stringify({
          karyawan: [],
          absensi: [],
          schedules: {},
          shifts: [],
          qrConfig: {},
          hukumanList: [],
          patroliTerlambatList: [],
          settings: {},
        }),
        1,
        DEFAULT_SERVER_CODE,
        DEFAULT_CANONICAL_URL,
        new Date().toISOString(),
      ],
    });
  }

  schemaReady = true;
}

function mergeById(existing: any[] = [], incoming: any[] = []): any[] {
  const map = new Map<string, any>();

  for (const item of existing) {
    if (!item || typeof item !== "object") continue;
    const key = String(item.id || `${item.nik || item.nama || ""}_${item.tanggal || item.date || ""}`);
    if (key) map.set(key, item);
  }

  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const key = String(item.id || `${item.nik || item.nama || ""}_${item.tanggal || item.date || ""}`);
    if (!key) continue;

    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
      continue;
    }

    if (prev._deleted || item._deleted) {
      map.set(key, { ...prev, ...item, _deleted: true });
      continue;
    }

    const merged = { ...prev, ...item };
    if (prev._photoInDeleted || item._photoInDeleted) {
      merged.photoIn = "";
      merged._photoInDeleted = true;
    }
    if (prev._photoOutDeleted || item._photoOutDeleted) {
      merged.photoOut = "";
      merged._photoOutDeleted = true;
    }

    map.set(key, merged);
  }

  return Array.from(map.values()).filter((x) => !x._deleted);
}

export async function getUnifiedMeta() {
  await ensureUnifiedSchema();
  const db = getTursoClient();
  const res = await db.execute({
    sql: `SELECT rev, server_code, canonical_url, updated_at FROM app_state WHERE id = ? LIMIT 1`,
    args: ["primary"],
  });

  const row = res.rows[0] || {};
  const rev = Number(row.rev || 1);
  const updatedAtIso = String(row.updated_at || new Date().toISOString());
  const updatedAtMs = Date.parse(updatedAtIso) || rev;

  return {
    ok: true,
    rev,
    buildId: BUILD_VERSION,
    buildVersion: BUILD_VERSION,
    serverCode: String(row.server_code || DEFAULT_SERVER_CODE),
    canonicalUrl: String(row.canonical_url || DEFAULT_CANONICAL_URL),
    updatedAt: updatedAtMs,
    updatedAtIso,
    serverTime: Date.now(),
  };
}

export async function readUnifiedState() {
  await ensureUnifiedSchema();
  const db = getTursoClient();
  const res = await db.execute({
    sql: `SELECT data, rev, server_code, canonical_url, updated_at FROM app_state WHERE id = ? LIMIT 1`,
    args: ["primary"],
  });

  const row = res.rows[0];
  let parsed: Record<string, any> = {};
  try {
    parsed = row?.data ? JSON.parse(String(row.data)) : {};
  } catch {
    parsed = {};
  }

  const rev = Number(row?.rev || 1);
  const updatedAtIso = String(row?.updated_at || new Date().toISOString());

  return {
    ok: true,
    rev,
    buildId: BUILD_VERSION,
    buildVersion: BUILD_VERSION,
    serverCode: String(row?.server_code || DEFAULT_SERVER_CODE),
    canonicalUrl: String(row?.canonical_url || DEFAULT_CANONICAL_URL),
    updatedAt: Date.parse(updatedAtIso) || rev,
    updatedAtIso,
    serverTime: Date.now(),
    state: parsed,
  };
}

export async function writeUnifiedState(payload: {
  state?: Record<string, any>;
  role?: "admin" | "karyawan";
  replaceAll?: boolean;
  serverCode?: string;
  canonicalUrl?: string;
}) {
  const current = await readUnifiedState();
  const db = getTursoClient();
  const incoming = payload.state || {};
  const isAdmin = payload.role === "admin";

  let nextState: Record<string, any>;

  if (isAdmin && payload.replaceAll) {
    nextState = { ...incoming };
  } else {
    nextState = {
      ...current.state,
      ...(isAdmin ? incoming : {}),
      absensi: mergeById(current.state.absensi || [], incoming.absensi || []),
      karyawan: isAdmin
        ? incoming.karyawan ?? current.state.karyawan ?? []
        : mergeById(current.state.karyawan || [], incoming.karyawan || []),
      hukumanList: mergeById(
        current.state.hukumanList || [],
        incoming.hukumanList || []
      ),
      patroliTerlambatList: mergeById(
        current.state.patroliTerlambatList || [],
        incoming.patroliTerlambatList || []
      ),
    };
  }

  const nextRev = current.rev + 1;
  const nextServerCode =
    (isAdmin && payload.serverCode) || current.serverCode || DEFAULT_SERVER_CODE;
  const nextCanonicalUrl =
    (isAdmin && payload.canonicalUrl) ||
    current.canonicalUrl ||
    DEFAULT_CANONICAL_URL;
  const nowIso = new Date().toISOString();

  await db.execute({
    sql: `UPDATE app_state
          SET data = ?, rev = ?, server_code = ?, canonical_url = ?, updated_at = ?
          WHERE id = ?`,
    args: [
      JSON.stringify(nextState),
      nextRev,
      nextServerCode,
      nextCanonicalUrl,
      nowIso,
      "primary",
    ],
  });

  return {
    ok: true,
    rev: nextRev,
    buildId: BUILD_VERSION,
    buildVersion: BUILD_VERSION,
    serverCode: nextServerCode,
    canonicalUrl: nextCanonicalUrl,
    updatedAt: Date.parse(nowIso) || nextRev,
    updatedAtIso: nowIso,
    serverTime: Date.now(),
    state: nextState,
  };
}

export const getUnifiedState = readUnifiedState;
export const saveUnifiedState = writeUnifiedState;
export const initTursoSchema = ensureUnifiedSchema;
export const ensureTursoSchema = ensureUnifiedSchema;
