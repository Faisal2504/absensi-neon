import { getRequestContext } from "@cloudflare/next-on-pages";
import { BUILD_VERSION, DEFAULT_SERVER_CODE } from "./build-info";

export const DEFAULT_CANONICAL_URL = "https://absensi-neon.pages.dev";

let schemaEnsured = false;

function cleanEnv(val?: string): string {
  return String(val || "").replace(/^["'\s]+|["'\s]+$/g, "");
}

function getRuntimeEnv(): Record<string, string | undefined> {
  let cf: Record<string, string | undefined> = {};
  try {
    cf = getRequestContext().env as Record<string, string | undefined>;
  } catch {
    cf = {};
  }
  return { ...process.env, ...cf };
}

function getTursoConfig() {
  const env = getRuntimeEnv();
  const url = cleanEnv(env.TURSO_DATABASE_URL || env.LIBSQL_DATABASE_URL)
    .replace(/^libsql:\/\//i, "https://")
    .replace(/\/+$/, "");
  const token = cleanEnv(env.TURSO_AUTH_TOKEN || env.LIBSQL_AUTH_TOKEN);

  if (!url || !token) {
    throw new Error("TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum dikonfigurasi.");
  }
  return { url, token };
}

function normalizeCanonicalOrigin(value: unknown, fallback = DEFAULT_CANONICAL_URL): string {
  try {
    const u = new URL(String(value || fallback));
    const h = u.hostname.toLowerCase();
    if (
      u.protocol !== "https:" ||
      h === "localhost" ||
      h === "127.0.0.1" ||
      h.endsWith(".app.github.dev") ||
      h === "trycloudflare.com" ||
      h.endsWith(".trycloudflare.com")
    ) {
      return fallback;
    }
    return u.origin;
  } catch {
    return fallback;
  }
}

function parseUpdatedAt(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const s = String(raw || "").trim();
  if (!s) return 0;
  if (/^\d+$/.test(s)) return Number(s);
  const parsed = Date.parse(s);
  return Number.isFinite(parsed) ? parsed : 0;
}

function encodeArg(val: unknown) {
  if (val === null || val === undefined) return { type: "null" };
  if (typeof val === "number") {
    return Number.isInteger(val)
      ? { type: "integer", value: String(Math.trunc(val)) }
      : { type: "float", value: val };
  }
  if (typeof val === "boolean") return { type: "integer", value: val ? "1" : "0" };
  return { type: "text", value: String(val) };
}

function decodeCell(cell: any) {
  if (!cell || cell.type === "null") return null;
  if (cell.type === "integer" || cell.type === "float") return Number(cell.value);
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
        { type: "execute", stmt: { sql, args: args.map(encodeArg) } },
        { type: "close" },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Turso HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  const first = json?.results?.[0];
  if (!first || first.type === "error") {
    throw new Error(first?.error?.message || "Turso SQL error");
  }

  const result = first.response?.result || {};
  const cols: string[] = (result.cols || []).map((c: any) => String(c.name || ""));
  const rows = (result.rows || []).map((r: any[]) => {
    const obj: Record<string, any> = {};
    cols.forEach((col, i) => {
      obj[col] = decodeCell(r[i]);
    });
    return obj;
  });

  return { rows, rowsAffected: Number(result.affected_row_count || 0) };
}

export async function ensureUnifiedSchema(): Promise<void> {
  if (schemaEnsured) return;
  try {
    await executeTursoSql(
      "SELECT id, rev, server_code, canonical_url, updated_at FROM app_state WHERE id = 'primary' LIMIT 1"
    );
    schemaEnsured = true;
    return;
  } catch {
    // Buat tabel jika belum ada
  }

  await executeTursoSql(`
    CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      rev INTEGER NOT NULL DEFAULT 1,
      server_code TEXT NOT NULL DEFAULT '${DEFAULT_SERVER_CODE}',
      canonical_url TEXT NOT NULL DEFAULT '${DEFAULT_CANONICAL_URL}',
      updated_at INTEGER NOT NULL DEFAULT 0
    )
  `);

  for (const [col, def] of [
    ["data", "TEXT NOT NULL DEFAULT '{}'"],
    ["rev", "INTEGER NOT NULL DEFAULT 1"],
    ["server_code", `TEXT NOT NULL DEFAULT '${DEFAULT_SERVER_CODE}'`],
    ["canonical_url", `TEXT NOT NULL DEFAULT '${DEFAULT_CANONICAL_URL}'`],
    ["updated_at", "INTEGER NOT NULL DEFAULT 0"],
  ] as const) {
    try {
      await executeTursoSql(`ALTER TABLE app_state ADD COLUMN ${col} ${def}`);
    } catch {
      // Kolom sudah tersedia
    }
  }

  await executeTursoSql(
    `INSERT OR IGNORE INTO app_state (id, data, rev, server_code, canonical_url, updated_at)
     VALUES ('primary', ?, 1, ?, ?, ?)`,
    [
      JSON.stringify({
        employees: [],
        records: [],
        lateAlerts: [],
        departureBoards: [],
        departureBoardsUpdatedAt: 0,
        bugLogs: [],
        deletedRecordIds: [],
        deletedLateAlertIds: [],
        deletedEmployeeIds: [],
        deletedPhotoKeys: [],
        purgedPhotoUrls: [],
        settings: { cooldownHours: 0 },
      }),
      DEFAULT_SERVER_CODE,
      DEFAULT_CANONICAL_URL,
      Date.now(),
    ]
  );

  schemaEnsured = true;
}

export function normalizeState(raw: unknown): Record<string, any> {
  const s = raw && typeof raw === "object" && !Array.isArray(raw)
    ? { ...(raw as Record<string, any>) }
    : {};

  // Satukan legacy state.absensi ke state.records tanpa menghilangkan data lama
  const recs = Array.isArray(s.records) ? s.records : [];
  const legacyAbsensi = Array.isArray(s.absensi) ? s.absensi : [];
  if (legacyAbsensi.length > 0) {
    s.records = mergeById(recs, legacyAbsensi, s.deletedRecordIds || []);
    delete s.absensi;
  } else {
    s.records = recs;
  }

  s.employees = Array.isArray(s.employees) ? s.employees : [];
  s.lateAlerts = Array.isArray(s.lateAlerts) ? s.lateAlerts : [];
  s.departureBoards = Array.isArray(s.departureBoards) ? s.departureBoards : [];
  s.bugLogs = Array.isArray(s.bugLogs) ? s.bugLogs : [];
  s.deletedRecordIds = Array.isArray(s.deletedRecordIds) ? s.deletedRecordIds : [];
  s.deletedLateAlertIds = Array.isArray(s.deletedLateAlertIds) ? s.deletedLateAlertIds : [];
  s.deletedEmployeeIds = Array.isArray(s.deletedEmployeeIds) ? s.deletedEmployeeIds : [];
  s.deletedPhotoKeys = Array.isArray(s.deletedPhotoKeys) ? s.deletedPhotoKeys : [];
  s.purgedPhotoUrls = Array.isArray(s.purgedPhotoUrls) ? s.purgedPhotoUrls : [];
  s.settings = s.settings && typeof s.settings === "object" ? { ...s.settings } : {};
  return s;
}

export function ensureRecordIdentity<T extends Record<string, any>>(record: T) {
  const safe = record && typeof record === "object" ? { ...record } : ({} as Record<string, any>);
  const empKey = String(safe.empId || safe.id_karyawan || safe.nik || "EMP").trim();
  const dateKey = String(safe.dateKey || safe.tanggal || safe.date || new Date().toISOString().slice(0, 10)).trim();
  return {
    ...safe,
    id: String(safe.id || `${empKey}_${dateKey}_${Date.now()}`).trim(),
    empId: String(safe.empId || safe.id_karyawan || empKey).trim(),
    dateKey,
    updatedAt: Number(safe.updatedAt || safe.timestamp || Date.now()),
  };
}

export function mergeById(existing: any[] = [], incoming: any[] = [], deletedIds: string[] = []): any[] {
  const deleted = new Set((deletedIds || []).map(String));
  const map = new Map<string, any>();

  for (const item of existing) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id || "").trim();
    if (!id || deleted.has(id)) continue;
    map.set(id, item);
  }

  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id || "").trim();
    if (!id || deleted.has(id)) continue;
    const prev = map.get(id);
    if (!prev) {
      map.set(id, item);
      continue;
    }
    const prevTs = parseUpdatedAt(prev.updatedAt || prev.timestamp);
    const nextTs = parseUpdatedAt(item.updatedAt || item.timestamp);
    const merged = nextTs >= prevTs ? { ...prev, ...item } : { ...item, ...prev };
    for (const field of ["photoIn", "photoOut", "izinPhoto"] as const) {
      if (prev[`_${field}Deleted`] || item[`_${field}Deleted`]) {
        merged[field] = "";
        merged[`${field}FileId`] = "";
        merged[`_${field}Deleted`] = true;
      }
    }
    map.set(id, merged);
  }

  return Array.from(map.values()).filter((x) => !x._deleted);
}

function applyDeletedPhotos(records: any[], deletedPhotoKeys: string[], purgedUrls: string[]) {
  const delSet = new Set(deletedPhotoKeys);
  const urlSet = new Set(purgedUrls);
  return records.map((rec: any) => {
    if (!rec?.id) return rec;
    const next = { ...rec };
    for (const [side, field] of [["in", "photoIn"], ["out", "photoOut"], ["izin", "izinPhoto"]] as const) {
      const val = String(next[field] || "");
      if (delSet.has(`${rec.id}:${side}`) || (val && urlSet.has(val))) {
        next[field] = "";
        next[`${field}FileId`] = "";
        next[`_${field}Deleted`] = true;
      }
    }
    return next;
  });
}

export function sanitizeForAdmin(state: Record<string, any>) {
  const s = { ...state };
  if (s.settings && typeof s.settings === "object") {
    s.settings = { ...s.settings };
    delete s.settings.adminPinVerifier;
  }
  return s;
}

export function sanitizeForEmployee(state: Record<string, any>, empId: string) {
  const isOwn = (r: any) =>
    String(r?.empId ?? r?.id_karyawan ?? r?.employeeId ?? "") === empId;

  const settings = { ...(state.settings || {}) };
  delete settings.adminPin;
  delete settings.adminPassword;
  delete settings.adminPinVerifier;
  delete settings.mpiQrToken;

  return {
    employees: (state.employees || [])
      .filter((e: any) => String(e?.id || e?.empId || "") === empId)
      .map((e: any) => {
        const copy = { ...e };
        delete copy.pin;
        delete copy.pinCode;
        delete copy.password;
        delete copy.passcode;
        return copy;
      }),
    records: (state.records || []).filter(isOwn),
    lateAlerts: (state.lateAlerts || []).filter(isOwn),
    departureBoards: (state.departureBoards || []).filter(isOwn),
    departureBoardsUpdatedAt: Number(state.departureBoardsUpdatedAt || 0),
    deletedRecordIds: state.deletedRecordIds || [],
    deletedPhotoKeys: state.deletedPhotoKeys || [],
    purgedPhotoUrls: state.purgedPhotoUrls || [],
    settings,
  };
}

export function mergeEmployeeState(currentState: Record<string, any> = {}, incomingState: Record<string, any> = {}) {
  const currentEmployees = Array.isArray(currentState.employees) ? currentState.employees : [];
  const incomingEmployees = Array.isArray(incomingState.employees) ? incomingState.employees : [];
  const deletedIds = new Set<string>([
    ...(Array.isArray(currentState.deletedEmployeeIds) ? currentState.deletedEmployeeIds : []),
    ...(Array.isArray(incomingState.deletedEmployeeIds) ? incomingState.deletedEmployeeIds : []),
  ].map(String));

  for (const id of Array.isArray(incomingState.restoredEmployeeIds) ? incomingState.restoredEmployeeIds : []) {
    deletedIds.delete(String(id));
  }

  const incomingById = new Map<string, any>();
  for (const e of incomingEmployees) {
    const id = String(e?.id || "");
    if (id && !deletedIds.has(id)) incomingById.set(id, e);
  }

  const employees: any[] = [];
  const seen = new Set<string>();
  for (const cur of currentEmployees) {
    const id = String(cur?.id || "");
    if (!id || deletedIds.has(id) || seen.has(id)) continue;
    const inc = incomingById.get(id);
    if (!inc) {
      employees.push({ ...cur, profileLocked: cur.profileLocked !== false });
    } else {
      incomingById.delete(id);
      const locked = cur.profileLocked !== false;
      employees.push(
        locked
          ? { ...cur, ...inc, id: cur.id, name: cur.name, pin: cur.pin, profileLocked: inc.profileLocked !== false }
          : { ...cur, ...inc, profileLocked: inc.profileLocked !== false }
      );
    }
    seen.add(id);
  }

  for (const [id, emp] of incomingById) {
    if (!deletedIds.has(id) && !seen.has(id)) {
      employees.push({ ...emp, profileLocked: emp.profileLocked !== false });
    }
  }

  return {
    employees,
    deletedEmployeeIds: Array.from(deletedIds).slice(-5000),
  };
}

export async function getUnifiedMeta() {
  await ensureUnifiedSchema();
  const res = await executeTursoSql(
    "SELECT rev, server_code, canonical_url, updated_at FROM app_state WHERE id = 'primary' LIMIT 1"
  );
  const row = res.rows[0] || {};
  const rev = Number(row.rev || 1);
  const updatedAt = parseUpdatedAt(row.updated_at);
  return {
    ok: true,
    rev,
    buildId: BUILD_VERSION,
    buildVersion: BUILD_VERSION,
    serverCode: String(row.server_code || DEFAULT_SERVER_CODE),
    canonicalUrl: normalizeCanonicalOrigin(row.canonical_url),
    updatedAt,
    updatedAtIso: updatedAt > 0 ? new Date(updatedAt).toISOString() : new Date().toISOString(),
    serverTime: Date.now(),
  };
}

// 1 query atomik: kolom data hanya diambil jika rev server > clientRev
export async function readUnifiedStateIfChanged(clientRev = 0) {
  await ensureUnifiedSchema();
  const res = await executeTursoSql(
    `SELECT rev, server_code, canonical_url, updated_at,
            CASE WHEN rev > ? THEN data ELSE NULL END AS data
     FROM app_state WHERE id = 'primary' LIMIT 1`,
    [Math.max(0, Math.trunc(clientRev))]
  );
  const row = res.rows[0];
  if (!row) {
    return {
      ok: true,
      unchanged: false,
      rev: 0,
      buildId: BUILD_VERSION,
      buildVersion: BUILD_VERSION,
      serverCode: DEFAULT_SERVER_CODE,
      canonicalUrl: DEFAULT_CANONICAL_URL,
      updatedAt: 0,
      updatedAtIso: new Date().toISOString(),
      serverTime: Date.now(),
      state: normalizeState({}),
    };
  }

  const rev = Number(row.rev || 1);
  const updatedAt = parseUpdatedAt(row.updated_at);
  const base = {
    ok: true,
    rev,
    buildId: BUILD_VERSION,
    buildVersion: BUILD_VERSION,
    serverCode: String(row.server_code || DEFAULT_SERVER_CODE),
    canonicalUrl: normalizeCanonicalOrigin(row.canonical_url),
    updatedAt,
    updatedAtIso: updatedAt > 0 ? new Date(updatedAt).toISOString() : new Date().toISOString(),
    serverTime: Date.now(),
  };

  if (clientRev > 0 && row.data === null) {
    return { ...base, unchanged: true, state: null };
  }

  let parsed: Record<string, any> = {};
  try {
    parsed = row.data ? JSON.parse(String(row.data)) : {};
  } catch {
    throw new Error("Format JSON app_state di Turso rusak; pembacaan dihentikan.");
  }

  return { ...base, unchanged: false, state: normalizeState(parsed) };
}

export async function readUnifiedState() {
  return readUnifiedStateIfChanged(0);
}

// Optimistic lock: bebas race condition saat banyak perangkat menulis bersamaan
export async function writeUnifiedStateAtomic(
  mutator: (current: Record<string, any>) => Record<string, any>,
  opts: { serverCode?: string; canonicalUrl?: string; maxRetries?: number } = {}
) {
  const maxRetries = opts.maxRetries ?? 3;
  await ensureUnifiedSchema();

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const res = await executeTursoSql(
      "SELECT data, rev, server_code, canonical_url FROM app_state WHERE id = 'primary' LIMIT 1"
    );
    const row = res.rows[0];
    if (!row) throw new Error("Baris app_state 'primary' tidak ditemukan.");

    const currentRev = Number(row.rev || 1);
    const currentState = normalizeState(row.data ? JSON.parse(String(row.data)) : {});
    const rawNext = normalizeState(mutator(currentState));

    const delP = Array.from(new Set([
      ...currentState.deletedPhotoKeys,
      ...rawNext.deletedPhotoKeys,
    ].map(String))).slice(-5000);
    const purgedUrls = Array.from(new Set([
      ...currentState.purgedPhotoUrls,
      ...rawNext.purgedPhotoUrls,
    ].map(String))).slice(-5000);

    rawNext.deletedPhotoKeys = delP;
    rawNext.purgedPhotoUrls = purgedUrls;
    rawNext.records = applyDeletedPhotos(rawNext.records, delP, purgedUrls);

    const nextRev = currentRev + 1;
    const now = Date.now();
    const nextServerCode = String(opts.serverCode || row.server_code || DEFAULT_SERVER_CODE);
    const nextCanonical = normalizeCanonicalOrigin(opts.canonicalUrl || row.canonical_url);

    const upd = await executeTursoSql(
      `UPDATE app_state
       SET data = ?, rev = ?, server_code = ?, canonical_url = ?, updated_at = ?
       WHERE id = 'primary' AND rev = ?`,
      [JSON.stringify(rawNext), nextRev, nextServerCode, nextCanonical, now, currentRev]
    );

    if (upd.rowsAffected > 0) {
      return {
        ok: true,
        rev: nextRev,
        buildId: BUILD_VERSION,
        buildVersion: BUILD_VERSION,
        serverCode: nextServerCode,
        canonicalUrl: nextCanonical,
        updatedAt: now,
        updatedAtIso: new Date(now).toISOString(),
        serverTime: now,
        state: rawNext,
      };
    }
  }

  throw new Error("Konflik sinkronisasi bersamaan; silakan coba ulang.");
}

export async function writeUnifiedState(payload: {
  state?: Record<string, any>;
  role?: "admin" | "karyawan";
  replaceAll?: boolean;
  serverCode?: string;
  canonicalUrl?: string;
  empId?: string;
}) {
  const incoming = normalizeState(payload.state || {});
  const isAdmin = payload.role === "admin";

  return writeUnifiedStateAtomic(
    (cur) => {
      if (!isAdmin) {
        const own = (item: any) =>
          !payload.empId || String(item?.empId ?? item?.id_karyawan ?? "") === payload.empId;
        return {
          ...cur,
          records: mergeById(cur.records, incoming.records.filter(own), cur.deletedRecordIds),
          lateAlerts: mergeById(cur.lateAlerts, incoming.lateAlerts.filter(own), cur.deletedLateAlertIds),
        };
      }

      if (payload.replaceAll) {
        const empState = mergeEmployeeState(cur, incoming);
        return { ...incoming, ...empState };
      }

      const delR = Array.from(new Set([...cur.deletedRecordIds, ...incoming.deletedRecordIds].map(String))).slice(-2000);
      const delL = Array.from(new Set([...cur.deletedLateAlertIds, ...incoming.deletedLateAlertIds].map(String))).slice(-1000);
      const useIncBoards = Number(incoming.departureBoardsUpdatedAt || 0) >= Number(cur.departureBoardsUpdatedAt || 0);
      const empState = mergeEmployeeState(cur, incoming);

      const next: Record<string, any> = {
        ...cur,
        ...incoming,
        employees: empState.employees,
        deletedEmployeeIds: empState.deletedEmployeeIds,
        settings: { ...cur.settings, ...incoming.settings, cooldownHours: 0 },
        records: mergeById(cur.records, incoming.records, delR),
        lateAlerts: mergeById(cur.lateAlerts, incoming.lateAlerts, delL),
        departureBoards: useIncBoards ? incoming.departureBoards : cur.departureBoards,
        departureBoardsUpdatedAt: Math.max(
          Number(cur.departureBoardsUpdatedAt || 0),
          Number(incoming.departureBoardsUpdatedAt || 0)
        ),
        bugLogs: mergeById(cur.bugLogs, incoming.bugLogs, []),
        deletedRecordIds: delR,
        deletedLateAlertIds: delL,
      };
      delete next.restoredEmployeeIds;
      delete next.absensi;
      return next;
    },
    { serverCode: payload.serverCode, canonicalUrl: payload.canonicalUrl }
  );
}

export async function checkTursoHealth() {
  const start = Date.now();
  try {
    await ensureUnifiedSchema();
    await executeTursoSql("SELECT 1 AS ok");
    return {
      ok: true,
      healthy: true,
      connected: true,
      driver: "turso-unified-1jalur",
      latencyMs: Date.now() - start,
      timestamp: new Date().toISOString(),
    };
  } catch (err: any) {
    return {
      ok: false,
      healthy: false,
      connected: false,
      driver: "turso-unified-1jalur",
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
  side?: "in" | "out" | "izin" | "both" | "all" | string;
  photoUrl?: string;
  url?: string;
  fileId?: string;
  photos?: Array<{
    recordId?: string;
    side?: "in" | "out" | "izin" | "both" | "all" | string;
    photoUrl?: string;
    fileId?: string;
  }>;
  purgeAll?: boolean;
} = {}) {
  const targets = params.photos?.length
    ? params.photos
    : [{
        recordId: params.recordId || params.id,
        side: params.side,
        photoUrl: params.photoUrl || params.url,
        fileId: params.fileId,
      }];

  const photoFields = [
    { side: "in", field: "photoIn" },
    { side: "out", field: "photoOut" },
    { side: "izin", field: "izinPhoto" },
  ] as const;

  const applyPurgeToState = (state: Record<string, any>) => {
    const deletedPhotoKeys = new Set(
      Array.isArray(state.deletedPhotoKeys) ? state.deletedPhotoKeys.map(String) : []
    );
    const purgedPhotoUrls = new Set(
      Array.isArray(state.purgedPhotoUrls) ? state.purgedPhotoUrls.map(String) : []
    );
    let purgedCount = 0;
    let changed = false;

    const records = Array.isArray(state.records) ? state.records : [];
    const nextRecords = records.map((record: any) => {
      if (!record || typeof record !== "object") return record;
      let updated = record;

      for (const target of targets) {
        const targetId = String(target.recordId || (target === targets[0] ? params.id : "") || "").trim();
        const targetUrl = String(target.photoUrl || "").trim();
        const targetFileId = String(target.fileId || "").trim();
        const targetNik = String(target === targets[0] ? params.nik || "" : "").trim();
        const targetDate = String(target === targets[0] ? params.tanggal || params.date || "" : "").trim();
        const matchesRecord = Boolean(
          params.purgeAll ||
          (targetId && String(record.id || "") === targetId) ||
          (targetNik &&
            targetDate &&
            String(record.nik || record.empId || "") === targetNik &&
            String(record.tanggal || record.date || record.dateKey || "") === targetDate)
        );

        for (const photo of photoFields) {
          const field = photo.field;
          const fileIdField = `${field}FileId`;
          const matchesPhoto =
            (targetUrl && String(record[field] || "") === targetUrl) ||
            (targetFileId && String(record[fileIdField] || "") === targetFileId);
          const matchesSide =
            !target.side ||
            target.side === "both" ||
            target.side === "all" ||
            target.side === photo.side;

          if (!matchesSide || (!params.purgeAll && !matchesRecord && !matchesPhoto)) continue;

          if (targetUrl && matchesRecord && !purgedPhotoUrls.has(targetUrl)) {
            purgedPhotoUrls.add(targetUrl);
            changed = true;
          }

          if (!updated[field] && !updated[fileIdField]) continue;

          const oldPhotoVal = String(updated[field] || "");
          updated = {
            ...updated,
            [field]: "",
            [fileIdField]: "",
            [`_${field}Deleted`]: true,
          };
          if (record.id) deletedPhotoKeys.add(`${record.id}:${photo.side}`);
          if (oldPhotoVal) purgedPhotoUrls.add(oldPhotoVal);
          purgedCount += 1;
          changed = true;
        }
      }

      return updated;
    });

    return {
      changed,
      purgedCount,
      nextState: {
        ...state,
        records: nextRecords,
        deletedPhotoKeys: Array.from(deletedPhotoKeys).slice(-5000),
        purgedPhotoUrls: Array.from(purgedPhotoUrls).slice(-5000),
      },
    };
  };

  const current = await readUnifiedState();
  const preview = applyPurgeToState(current.state);
  if (!preview.changed) {
    return { ok: true, purgedCount: 0 };
  }

  let finalPurgedCount = 0;
  await writeUnifiedStateAtomic((cur) => {
    const result = applyPurgeToState(cur);
    finalPurgedCount = result.purgedCount;
    return result.nextState;
  });

  return { ok: true, purgedCount: finalPurgedCount };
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
