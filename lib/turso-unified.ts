import { getRequestContext } from "@cloudflare/next-on-pages";
import { BUILD_VERSION, DEFAULT_SERVER_CODE } from "./build-info";

export const DEFAULT_CANONICAL_URL =
  process.env.NEXT_PUBLIC_CANONICAL_URL || "https://absensi-neon.pages.dev";
let schemaReady = false;

function cleanEnv(val?: string): string {
  return String(val || "").replace(/^["'\s]+|["'\s]+$/g, "");
}

function getTursoConfig() {
  let bindingEnv: Record<string, string | undefined> = {};
  try {
    bindingEnv = getRequestContext().env as Record<string, string | undefined>;
  } catch {
    bindingEnv = {};
  }

  const rawUrl =
    bindingEnv.TURSO_DATABASE_URL ||
    process.env.TURSO_DATABASE_URL ||
    process.env.NEXT_PUBLIC_TURSO_DATABASE_URL ||
    "";
  const rawToken =
    bindingEnv.TURSO_AUTH_TOKEN ||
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

export function mergeEmployeeState(
  currentState: Record<string, any> = {},
  incomingState: Record<string, any> = {}
) {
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
  for (const employee of incomingEmployees) {
    const id = String(employee?.id || "");
    if (id && !deletedIds.has(id)) incomingById.set(id, employee);
  }

  const employees: any[] = [];
  const seenIds = new Set<string>();
  for (const currentEmployee of currentEmployees) {
    const id = String(currentEmployee?.id || "");
    if (!id || deletedIds.has(id) || seenIds.has(id)) continue;
    const incomingEmployee = incomingById.get(id);
    if (!incomingEmployee) {
      employees.push({
        ...currentEmployee,
        profileLocked: currentEmployee.profileLocked !== false,
      });
      seenIds.add(id);
      continue;
    }

    incomingById.delete(id);
    const wasLocked = currentEmployee.profileLocked !== false;
    const profileLocked = incomingEmployee.profileLocked === undefined
      ? currentEmployee.profileLocked !== false
      : incomingEmployee.profileLocked !== false;
    employees.push(wasLocked
      ? {
          ...currentEmployee,
          ...incomingEmployee,
          id: currentEmployee.id,
          name: currentEmployee.name,
          pin: currentEmployee.pin,
          profileLocked,
        }
      : { ...currentEmployee, ...incomingEmployee, profileLocked });
    seenIds.add(id);
  }

  for (const [id, employee] of incomingById) {
    if (!deletedIds.has(id) && !seenIds.has(id)) {
      employees.push({ ...employee, profileLocked: employee.profileLocked !== false });
    }
  }

  return {
    employees,
    deletedEmployeeIds: Array.from(deletedIds).slice(-5000),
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

  if (isAdmin) {
    const employeeState = mergeEmployeeState(current.state, incoming);
    nextState.employees = employeeState.employees;
    nextState.deletedEmployeeIds = employeeState.deletedEmployeeIds;
    delete nextState.restoredEmployeeIds;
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
  side?: "in" | "out" | "izin" | "both" | "all";
  photoUrl?: string;
  url?: string;
  fileId?: string;
  photos?: Array<{
    recordId?: string;
    side?: "in" | "out" | "izin" | "both" | "all";
    photoUrl?: string;
    fileId?: string;
  }>;
  purgeAll?: boolean;
} = {}) {
  const current = await readUnifiedState();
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
  const deletedPhotoKeys = new Set(
    Array.isArray(current.state.deletedPhotoKeys)
      ? current.state.deletedPhotoKeys.map(String)
      : [],
  );
  const purgedPhotoUrls = new Set(
    Array.isArray(current.state.purgedPhotoUrls)
      ? current.state.purgedPhotoUrls.map(String)
      : [],
  );
  let purgedCount = 0;
  let changed = false;
  const nextState = { ...current.state };

  for (const listKey of ["records", "absensi"]) {
    const records = Array.isArray(nextState[listKey]) ? nextState[listKey] : [];
    nextState[listKey] = records.map((record: any) => {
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
          (targetNik && targetDate &&
            String(record.nik || record.empId || "") === targetNik &&
            String(record.tanggal || record.date || record.dateKey || "") === targetDate),
        );

        for (const photo of photoFields) {
          const field = photo.field;
          const fileIdField = `${field}FileId`;
          const matchesPhoto =
            (targetUrl && String(record[field] || "") === targetUrl) ||
            (targetFileId && String(record[fileIdField] || "") === targetFileId);
          const matchesSide = !target.side || target.side === "both" || target.side === "all" || target.side === photo.side;
          if (!matchesSide || (!params.purgeAll && !matchesRecord && !matchesPhoto)) continue;
          if (!record[field] && !record[fileIdField] && !record[`_${field}Deleted`]) continue;

          updated = { ...updated, [field]: "", [fileIdField]: "", [`_${field}Deleted`]: true };
          if (record.id) deletedPhotoKeys.add(`${record.id}:${photo.side}`);
          if (record[field]) purgedPhotoUrls.add(String(record[field]));
          if (targetUrl) purgedPhotoUrls.add(targetUrl);
          purgedCount += 1;
          changed = true;
        }
      }

      return updated;
    });
  }

  if (changed) {
    nextState.deletedPhotoKeys = Array.from(deletedPhotoKeys).slice(-5000);
    nextState.purgedPhotoUrls = Array.from(purgedPhotoUrls).slice(-5000);
    await writeUnifiedState({ state: nextState, role: "admin" });
  }

  return { ok: true, purgedCount };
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
