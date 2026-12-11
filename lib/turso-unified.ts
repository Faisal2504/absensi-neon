export const DEFAULT_SERVER_CODE =
  process.env.NEXT_PUBLIC_SERVER_CODE ||
  process.env.NEXT_PUBLIC_BUILD_VERSION ||
  "MFR-BUILD-DEFAULT";
export const DEFAULT_CANONICAL_URL =
  process.env.NEXT_PUBLIC_CANONICAL_URL || "https://absensi-neon.pages.dev";
export const BUILD_VERSION =
  process.env.NEXT_PUBLIC_BUILD_VERSION ||
  process.env.NEXT_PUBLIC_SERVER_CODE ||
  `MFR-BUILD-${Date.now()}-LOCAL`;
let schemaReady = false;

function cleanEnv(val?: string): string {
  return String(val || "").replace(/^["'\s]+|["'\s]+$/g, "");
}

function getTursoConfig() {
  const rawUrl =
    process.env.TURSO_DATABASE_URL ||
    process.env.NEXT_PUBLIC_TURSO_DATABASE_URL ||
    "";
  const rawToken =
    process.env.TURSO_AUTH_TOKEN ||
    process.env.NEXT_PUBLIC_TURSO_AUTH_TOKEN ||
    "";

  const url = cleanEnv(rawUrl)
    .replace(/^libsql:\/\//i, "https://")
    .replace(/\/+$/, "");
  const token = cleanEnv(rawToken);

  if (!url || !token) {
    throw new Error(
      `Env Turso belum lengkap di server (URL: ${url ? "ADA" : "KOSONG"}, TOKEN: ${token ? "ADA" : "KOSONG"})`
    );
  }
  return { url, token };
}

function encodeArg(val: unknown) {
  if (val === null || val === undefined) {
    return { type: "null" };
  }
  if (typeof val === "number") {
    if (Number.isInteger(val)) {
      return { type: "integer", value: String(val) };
    }
    return { type: "float", value: val };
  }
  if (typeof val === "boolean") {
    return { type: "integer", value: val ? "1" : "0" };
  }
  return { type: "text", value: String(val) };
}

function decodeCell(cell: any) {
  if (!cell || cell.type === "null") return null;
  if (cell.type === "integer" || cell.type === "float") {
    return Number(cell.value);
  }
  return cell.value ?? null;
}

export async function executeTursoSql(sql: string, args: unknown[] = []) {
  const { url, token } = getTursoConfig();

  const res = await fetch(`${url}/v2/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      requests: [
        {
          type: "execute",
          stmt: {
            sql,
            args: args.map(encodeArg),
          },
        },
        { type: "close" },
      ],
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Turso HTTP ${res.status}: ${errText.slice(0, 220)}`);
  }

  const json = await res.json();
  const first = json?.results?.[0];
  if (!first || first.type === "error") {
    throw new Error(first?.error?.message || "Turso pipeline SQL error");
  }

  const result = first.response?.result || {};
  const cols: string[] = (result.cols || []).map((c: any) => String(c.name || ""));
  const rawRows: any[][] = result.rows || [];

  const rows = rawRows.map((r) => {
    const obj: Record<string, any> = {};
    cols.forEach((colName, idx) => {
      obj[colName] = decodeCell(r[idx]);
    });
    return obj;
  });

  return {
    rows,
    rowsAffected: Number(result.affected_row_count || 0),
  };
}

export async function ensureUnifiedSchema(): Promise<void> {
  if (schemaReady) return;

  try {
    const fastCheck = await executeTursoSql(
      "SELECT id, data, rev, server_code, canonical_url, updated_at FROM app_state WHERE id = ? LIMIT 1",
      ["primary"]
    );
    if (fastCheck.rows.length > 0) {
      schemaReady = true;
      return;
    }
  } catch {
    // Buat tabel & kolom jika belum tersedia
  }

  await executeTursoSql(`
    CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL DEFAULT '{}',
      rev INTEGER NOT NULL DEFAULT 1,
      server_code TEXT NOT NULL DEFAULT '${DEFAULT_SERVER_CODE}',
      canonical_url TEXT NOT NULL DEFAULT '${DEFAULT_CANONICAL_URL}',
      updated_at TEXT NOT NULL DEFAULT ''
    )
  `);

  const requiredCols: Array<[string, string]> = [
    ["data", "TEXT NOT NULL DEFAULT '{}'"],
    ["rev", "INTEGER NOT NULL DEFAULT 1"],
    ["server_code", `TEXT NOT NULL DEFAULT '${DEFAULT_SERVER_CODE}'`],
    ["canonical_url", `TEXT NOT NULL DEFAULT '${DEFAULT_CANONICAL_URL}'`],
    ["updated_at", "TEXT NOT NULL DEFAULT ''"],
  ];

  for (const [col, def] of requiredCols) {
    try {
      await executeTursoSql(`ALTER TABLE app_state ADD COLUMN ${col} ${def}`);
    } catch {
      // Abaikan jika kolom sudah ada
    }
  }

  const check = await executeTursoSql(
    "SELECT id FROM app_state WHERE id = ? LIMIT 1",
    ["primary"]
  );

  if (check.rows.length === 0) {
    await executeTursoSql(
      "INSERT INTO app_state (id, data, rev, server_code, canonical_url, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      [
        "primary",
        JSON.stringify({
          employees: [],
          records: [],
          lateAlerts: [],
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
      ]
    );
  }

  schemaReady = true;
}

export function ensureRecordIdentity<T extends Record<string, any>>(
  record: T
): T & { id: string; updatedAt: string } {
  const safe = (record && typeof record === "object" ? { ...record } : {}) as Record<string, any>;
  const nikOrName = String(safe.nik || safe.empId || safe.nama || "EMP").trim();
  const datePart = String(safe.tanggal || safe.date || new Date().toISOString().slice(0, 10)).trim();
  const existingId = String(safe.id || "").trim();

  return {
    ...(safe as T),
    id: existingId || `${nikOrName}_${datePart}_${Date.now()}`,
    updatedAt: String(safe.updatedAt || new Date().toISOString()),
  };
}

function mergeById(existing: any[] = [], incoming: any[] = [], deletedIds: string[] = []): any[] {
  const deleted = new Set((deletedIds || []).map(String));
  const map = new Map<string, any>();

  for (const item of existing) {
    if (!item || typeof item !== "object") continue;
    const key = String(item.id || `${item.nik || item.nama || ""}_${item.tanggal || item.date || ""}`);
    if (key && !deleted.has(key) && !deleted.has(String(item.id || ""))) map.set(key, item);
  }

  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const key = String(item.id || `${item.nik || item.nama || ""}_${item.tanggal || item.date || ""}`);
    if (!key || deleted.has(key) || deleted.has(String(item.id || ""))) continue;

    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
      continue;
    }

    if (prev._deleted || item._deleted) {
      map.delete(key);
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

  return Array.from(map.values()).filter((item) => !item._deleted && !deleted.has(String(item.id || "")));
}

export async function getUnifiedMeta() {
  await ensureUnifiedSchema();
  const res = await executeTursoSql(
    "SELECT rev, server_code, canonical_url, updated_at FROM app_state WHERE id = ? LIMIT 1",
    ["primary"]
  );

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
  const res = await executeTursoSql(
    "SELECT data, rev, server_code, canonical_url, updated_at FROM app_state WHERE id = ? LIMIT 1",
    ["primary"]
  );

  const row = res.rows[0];
  let parsed: Record<string, any> = {};
  try {
    parsed = row?.data ? JSON.parse(String(row.data)) : {};
  } catch {
    parsed = {};
  }

  const state: Record<string, any> = parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? { ...parsed }
    : {};
  // records is the app's active attendance key; absensi remains a legacy fallback.
  if (!Array.isArray(state.records)) state.records = Array.isArray(state.absensi) ? state.absensi : [];
  if (!Array.isArray(state.employees)) state.employees = Array.isArray(state.karyawan) ? state.karyawan : [];
  if (!Array.isArray(state.lateAlerts)) state.lateAlerts = [];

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
    state,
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
  const currentState = current.state || {};
  const incoming = payload.state || {};
  const isAdmin = payload.role === "admin";

  const deletedRecordIds = Array.from(new Set([
    ...(Array.isArray(currentState.deletedRecordIds) ? currentState.deletedRecordIds : []),
    ...(Array.isArray(incoming.deletedRecordIds) ? incoming.deletedRecordIds : []),
  ].map(String)));
  const deletedLateAlertIds = Array.from(new Set([
    ...(Array.isArray(currentState.deletedLateAlertIds) ? currentState.deletedLateAlertIds : []),
    ...(Array.isArray(incoming.deletedLateAlertIds) ? incoming.deletedLateAlertIds : []),
  ].map(String)));

  let nextState: Record<string, any>;
  if (isAdmin && payload.replaceAll) {
    nextState = { ...incoming };
  } else {
    const existingRecords = Array.isArray(currentState.records)
      ? currentState.records
      : (Array.isArray(currentState.absensi) ? currentState.absensi : []);
    nextState = {
      ...currentState,
      ...(isAdmin ? incoming : {}),
      records: mergeById(existingRecords, Array.isArray(incoming.records) ? incoming.records : [], deletedRecordIds),
      lateAlerts: mergeById(
        Array.isArray(currentState.lateAlerts) ? currentState.lateAlerts : [],
        Array.isArray(incoming.lateAlerts) ? incoming.lateAlerts : [],
        deletedLateAlertIds
      ),
      employees: isAdmin && Array.isArray(incoming.employees)
        ? incoming.employees
        : (Array.isArray(currentState.employees) ? currentState.employees : (currentState.karyawan || [])),
      absensi: Array.isArray(incoming.absensi)
        ? mergeById(currentState.absensi || [], incoming.absensi)
        : (currentState.absensi || []),
      karyawan: isAdmin
        ? incoming.karyawan ?? currentState.karyawan ?? []
        : mergeById(currentState.karyawan || [], incoming.karyawan || []),
      hukumanList: mergeById(currentState.hukumanList || [], incoming.hukumanList || []),
      patroliTerlambatList: mergeById(
        currentState.patroliTerlambatList || [],
        incoming.patroliTerlambatList || []
      ),
      deletedRecordIds: deletedRecordIds.slice(-2000),
      deletedLateAlertIds: deletedLateAlertIds.slice(-1000),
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

  await executeTursoSql(
    "UPDATE app_state SET data = ?, rev = ?, server_code = ?, canonical_url = ?, updated_at = ? WHERE id = ?",
    [
      JSON.stringify(nextState),
      nextRev,
      nextServerCode,
      nextCanonicalUrl,
      nowIso,
      "primary",
    ]
  );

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

export async function checkTursoHealth() {
  const start = Date.now();
  let debugHost = "";
  let tokenLen = 0;
  try {
    const cfg = getTursoConfig();
    debugHost = cfg.url.replace(/^https?:\/\//, "").slice(0, 32);
    tokenLen = cfg.token.length;
    await ensureUnifiedSchema();
    await executeTursoSql("SELECT 1 AS ok");
    return {
      ok: true,
      healthy: true,
      connected: true,
      driver: "turso-http-pipeline-1pintu",
      host: debugHost,
      tokenLen,
      latencyMs: Date.now() - start,
      timestamp: new Date().toISOString(),
    };
  } catch (err: any) {
    return {
      ok: false,
      healthy: false,
      connected: false,
      driver: "turso-http-pipeline-1pintu",
      host: debugHost,
      tokenLen,
      latencyMs: Date.now() - start,
      error: err?.message || "Koneksi Turso gagal",
      timestamp: new Date().toISOString(),
    };
  }
}

export async function purgePhotoEverywhereInTurso(params: {
  id?: string;
  recordId?: string;
  nik?: string;
  tanggal?: string;
  date?: string;
  side?: "in" | "out" | "both" | "all";
  photoUrl?: string;
  url?: string;
  purgeAll?: boolean;
  deleteWholeRecord?: boolean;
} = {}) {
  const current = await readUnifiedState();
  const records = Array.isArray(current.state.records)
    ? current.state.records
    : (Array.isArray(current.state.absensi) ? current.state.absensi : []);
  const lateAlerts = Array.isArray(current.state.lateAlerts) ? current.state.lateAlerts : [];
  const targetId = String(params.recordId || params.id || "").trim();
  const targetNik = String(params.nik || "").trim();
  const targetDate = String(params.tanggal || params.date || "").trim();
  const targetUrl = String(params.photoUrl || params.url || "").trim();
  const side = params.side || "both";
  let purgedCount = 0;

  let updatedRecords: any[];
  let updatedLateAlerts = lateAlerts;
  let deletedRecordIds = Array.isArray(current.state.deletedRecordIds)
    ? current.state.deletedRecordIds.map(String)
    : [];

  if (params.deleteWholeRecord && targetId) {
    updatedRecords = records.filter((record: any) => String(record?.id || "") !== targetId);
    updatedLateAlerts = lateAlerts.filter((record: any) => String(record?.id || "") !== targetId);
    if (updatedRecords.length !== records.length || updatedLateAlerts.length !== lateAlerts.length) {
      purgedCount = records.length - updatedRecords.length + lateAlerts.length - updatedLateAlerts.length;
      deletedRecordIds = Array.from(new Set([...deletedRecordIds, targetId])).slice(-2000);
    }
  } else {
    updatedRecords = records.map((record: any) => {
      if (!record || typeof record !== "object") return record;
      const matchById = !!targetId && String(record.id || "") === targetId;
      const matchByNikDate = !!targetNik && !!targetDate &&
        String(record.nik || "") === targetNik &&
        String(record.tanggal || record.date || "") === targetDate;
      const matchByUrl = !!targetUrl &&
        (record.photoIn === targetUrl || record.photoOut === targetUrl);
      if (!(params.purgeAll || matchById || matchByNikDate || matchByUrl)) return record;

      const next = { ...record };
      const clearIn = targetUrl
        ? record.photoIn === targetUrl
        : (params.purgeAll || side === "in" || side === "both" || side === "all");
      const clearOut = targetUrl
        ? record.photoOut === targetUrl
        : (params.purgeAll || side === "out" || side === "both" || side === "all");

      let changed = false;
      if (clearIn && record.photoIn) {
        next.photoIn = "";
        next._photoInDeleted = true;
        changed = true;
      }
      if (clearOut && record.photoOut) {
        next.photoOut = "";
        next._photoOutDeleted = true;
        changed = true;
      }
      if (changed) purgedCount += 1;
      return next;
    });
  }

  const saved = await writeUnifiedState({
    state: {
      ...current.state,
      records: updatedRecords,
      lateAlerts: updatedLateAlerts,
      deletedRecordIds,
    },
    role: "admin",
    replaceAll: true,
  });

  return { ok: true, purgedCount, state: saved.state, updatedAt: saved.updatedAt };
}

export async function tursoPipeline(
  statements: Array<string | { sql: string; args?: unknown[] }> | { sql: string; args?: unknown[] }
) {
  await ensureUnifiedSchema();
  const list = Array.isArray(statements) ? statements : [statements];
  const results = [];

  for (const stmt of list) {
    if (typeof stmt === "string") {
      const res = await executeTursoSql(stmt);
      results.push({ ok: true, rows: res.rows, rowsAffected: res.rowsAffected });
    } else if (stmt && typeof stmt.sql === "string") {
      const res = await executeTursoSql(stmt.sql, stmt.args || []);
      results.push({ ok: true, rows: res.rows, rowsAffected: res.rowsAffected });
    }
  }

  return { ok: true, results };
}

export const getUnifiedState = readUnifiedState;
export const saveUnifiedState = writeUnifiedState;
export const initTursoSchema = ensureUnifiedSchema;
export const ensureTursoSchema = ensureUnifiedSchema;
