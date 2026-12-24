import { getRequestContext } from "@cloudflare/next-on-pages";
import { BUILD_VERSION, DEFAULT_SERVER_CODE } from "./build-info";

export const DEFAULT_CANONICAL_URL = "https://absensi-neon.pages.dev";

export type TursoSqlResult = {
  cols: string[];
  rows: Array<Record<string, any>>;
  rowsAffected: number;
};

type RuntimeBindings = {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  LIBSQL_DATABASE_URL?: string;
  LIBSQL_AUTH_TOKEN?: string;
  NEXT_PUBLIC_CANONICAL_URL?: string;
  NEXT_PUBLIC_SERVER_CODE?: string;
  CF_PAGES_COMMIT_SHA?: string;
};

function cleanEnvValue(value: unknown): string {
  return String(value ?? "")
    .trim()
    .replace(/^["']+|["']+$/g, "");
}

function getRuntimeEnv(): RuntimeBindings {
  let cf: Record<string, unknown> = {};
  try {
    cf = (getRequestContext()?.env ?? {}) as Record<string, unknown>;
  } catch {
    cf = {};
  }
  return { ...process.env, ...cf } as RuntimeBindings;
}

function getTursoConfig(): { httpUrl: string; authToken: string; env: RuntimeBindings } {
  const env = getRuntimeEnv();
  const rawUrl = cleanEnvValue(env.TURSO_DATABASE_URL || env.LIBSQL_DATABASE_URL);
  const authToken = cleanEnvValue(env.TURSO_AUTH_TOKEN || env.LIBSQL_AUTH_TOKEN);

  if (!rawUrl || !authToken) {
    throw new Error("TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum tersedia di environment server.");
  }

  const httpUrl = rawUrl
    .replace(/^libsql:\/\//i, "https://")
    .replace(/^wss:\/\//i, "https://")
    .replace(/\/+$/, "");

  return { httpUrl, authToken, env };
}

function toHranaArg(value: unknown): Record<string, unknown> {
  if (value === null || value === undefined) return { type: "null" };
  if (typeof value === "boolean") return { type: "integer", value: value ? "1" : "0" };
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return { type: "null" };
    return Number.isInteger(value)
      ? { type: "integer", value: String(value) }
      : { type: "float", value };
  }
  if (typeof value === "object") {
    return { type: "text", value: JSON.stringify(value) };
  }
  return { type: "text", value: String(value) };
}

function fromHranaCell(cell: any): string | number | null {
  if (!cell || cell.type === "null") return null;
  if (cell.type === "integer" || cell.type === "float") {
    const n = Number(cell.value);
    return Number.isNaN(n) ? 0 : n;
  }
  if (cell.type === "blob") return String(cell.base64 ?? "");
  return String(cell.value ?? "");
}

export async function tursoPipeline(
  statements: Array<{ sql: string; args?: unknown[] }>
): Promise<TursoSqlResult[]> {
  if (!statements.length) return [];
  const { httpUrl, authToken } = getTursoConfig();

  const requests = [
    ...statements.map((stmt) => ({
      type: "execute",
      stmt: {
        sql: stmt.sql,
        args: (stmt.args ?? []).map(toHranaArg),
      },
    })),
    { type: "close" },
  ];

  const response = await fetch(`${httpUrl}/v2/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${authToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ requests }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Turso HTTP ${response.status}: ${errText.slice(0, 240)}`);
  }

  const data: any = await response.json().catch(() => null);
  if (!data || !Array.isArray(data.results)) {
    throw new Error("Respons pipeline Turso tidak valid.");
  }

  const out: TursoSqlResult[] = [];
  for (let i = 0; i < statements.length; i++) {
    const item = data.results[i];
    if (!item || item.type === "error") {
      throw new Error(item?.error?.message || `Query Turso #${i + 1} gagal.`);
    }
    const res = item.response?.result;
    const cols: string[] = Array.isArray(res?.cols)
      ? res.cols.map((c: any) => String(c?.name ?? ""))
      : [];
    const rows: Array<Record<string, any>> = Array.isArray(res?.rows)
      ? res.rows.map((cells: any[]) => {
          const obj: Record<string, any> = {};
          cols.forEach((colName, idx) => {
            obj[colName] = fromHranaCell(cells[idx]);
          });
          return obj;
        })
      : [];
    const rowsAffected = Number(res?.affected_row_count ?? 0);
    out.push({ cols, rows, rowsAffected });
  }
  return out;
}

export async function executeTursoSql(
  sql: string,
  args: unknown[] = []
): Promise<TursoSqlResult> {
  const [res] = await tursoPipeline([{ sql, args }]);
  return res || { cols: [], rows: [], rowsAffected: 0 };
}

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureUnifiedSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      try {
        await tursoPipeline([
          {
            sql: `CREATE TABLE IF NOT EXISTS app_state (
              id TEXT PRIMARY KEY NOT NULL,
              data TEXT NOT NULL DEFAULT '{}',
              rev INTEGER NOT NULL DEFAULT 1,
              server_code TEXT NOT NULL DEFAULT 'MFR-BUILD-01',
              canonical_url TEXT NOT NULL DEFAULT 'https://absensi-neon.pages.dev',
              updated_at INTEGER NOT NULL DEFAULT 0
            )`,
          },
          {
            sql: `CREATE TABLE IF NOT EXISTS photo_registry (
              id TEXT PRIMARY KEY NOT NULL,
              record_id TEXT NOT NULL DEFAULT '',
              side TEXT NOT NULL DEFAULT '',
              photo_url TEXT NOT NULL DEFAULT '',
              file_id TEXT NOT NULL DEFAULT '',
              created_at INTEGER NOT NULL DEFAULT 0
            )`,
          },
        ]);

        const info = await executeTursoSql("PRAGMA table_info(app_state)");
        const cols = new Set(
          info.rows.map((row) => String(row.name ?? "").toLowerCase())
        );

        const additions: Array<[string, string]> = [
          ["data", "ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'"],
          ["rev", "ALTER TABLE app_state ADD COLUMN rev INTEGER NOT NULL DEFAULT 1"],
          ["server_code", `ALTER TABLE app_state ADD COLUMN server_code TEXT NOT NULL DEFAULT '${DEFAULT_SERVER_CODE}'`],
          ["canonical_url", `ALTER TABLE app_state ADD COLUMN canonical_url TEXT NOT NULL DEFAULT '${DEFAULT_CANONICAL_URL}'`],
          ["updated_at", "ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0"],
        ];

        for (const [col, alterSql] of additions) {
          if (!cols.has(col)) {
            await executeTursoSql(alterSql).catch((err) => {
              const msg = String(err?.message || "").toLowerCase();
              if (!msg.includes("duplicate column")) throw err;
            });
          }
        }

        await executeTursoSql(
          "CREATE INDEX IF NOT EXISTS idx_app_state_updated ON app_state(updated_at)"
        ).catch(() => {});
      } catch (err) {
        schemaReadyPromise = null;
        throw err;
      }
    })();
  }
  return schemaReadyPromise;
}

export const initTursoSchema = ensureUnifiedSchema;
export const ensureTursoSchema = ensureUnifiedSchema;

export function normalizeState(raw: unknown): Record<string, any> {
  const src =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? ({ ...(raw as Record<string, any>) } as Record<string, any>)
      : {};

  const records = Array.isArray(src.records)
    ? src.records
    : Array.isArray(src.absensi)
      ? src.absensi
      : [];

  return {
    ...src,
    employees: Array.isArray(src.employees)
      ? src.employees
      : Array.isArray(src.karyawan)
        ? src.karyawan
        : [],
    records,
    lateAlerts: Array.isArray(src.lateAlerts) ? src.lateAlerts : [],
    departureBoards: Array.isArray(src.departureBoards) ? src.departureBoards : [],
    schedules: Array.isArray(src.schedules) ? src.schedules : [],
    shifts: Array.isArray(src.shifts) ? src.shifts : [],
    deletedEmployeeIds: Array.isArray(src.deletedEmployeeIds)
      ? Array.from(new Set(src.deletedEmployeeIds.map(String))).slice(-5000)
      : [],
    restoredEmployeeIds: Array.isArray(src.restoredEmployeeIds)
      ? Array.from(new Set(src.restoredEmployeeIds.map(String))).slice(-5000)
      : [],
    deletedRecordIds: Array.isArray(src.deletedRecordIds)
      ? Array.from(new Set(src.deletedRecordIds.map(String))).slice(-5000)
      : [],
    settings:
      src.settings && typeof src.settings === "object" && !Array.isArray(src.settings)
        ? { ...src.settings }
        : {},
  };
}

export function ensureRecordIdentity(raw: any): Record<string, any> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      empId: "",
      dateKey: new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10),
      updatedAt: Date.now(),
    };
  }

  const empId = String(raw.empId ?? raw.id_karyawan ?? raw.employeeId ?? "").trim();
  const dateKey = String(
    raw.dateKey ??
      raw.date ??
      raw.tanggal ??
      new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)
  ).trim();
  const existingId = String(raw.id ?? raw.recordId ?? raw.client_uuid ?? "").trim();
  const id = existingId || (empId ? `rec_${empId}_${dateKey}` : `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const updatedAt = Number(raw.updatedAt ?? raw.timestamp ?? Date.now());

  return {
    ...raw,
    id,
    empId,
    dateKey,
    updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : Date.now(),
  };
}

export function mergeById(
  existing: any[],
  incoming: any[],
  deletedIds?: string[]
): any[] {
  const deleted = new Set((deletedIds ?? []).map(String).filter(Boolean));
  const map = new Map<string, any>();

  for (const item of Array.isArray(existing) ? existing : []) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id ?? item.empId ?? item.client_uuid ?? "").trim();
    if (!id || deleted.has(id)) continue;
    map.set(id, item);
  }

  for (const item of Array.isArray(incoming) ? incoming : []) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id ?? item.empId ?? item.client_uuid ?? "").trim();
    if (!id || deleted.has(id)) continue;
    const prev = map.get(id);
    if (!prev) {
      map.set(id, item);
      continue;
    }
    const prevTs = Number(prev.updatedAt ?? prev.timestamp ?? 0);
    const nextTs = Number(item.updatedAt ?? item.timestamp ?? 0);
    if (nextTs >= prevTs) {
      map.set(id, { ...prev, ...item });
    } else {
      map.set(id, { ...item, ...prev });
    }
  }

  return Array.from(map.values());
}

export function sanitizeForAdmin(state: Record<string, any>): Record<string, any> {
  const safe = normalizeState(state);
  safe.employees = safe.employees.map((employee: any) => {
    const copy = { ...employee };
    delete copy.pin;
    delete copy.pinCode;
    delete copy.password;
    delete copy.passcode;
    delete copy.pinVerifier;
    return copy;
  });
  if (safe.settings && typeof safe.settings === "object") {
    safe.settings = { ...safe.settings };
    delete safe.settings.adminPinVerifier;
  }
  return safe;
}

export function sanitizeForEmployee(
  state: Record<string, any>,
  empId: string
): Record<string, any> {
  const safe = normalizeState(state);
  const target = String(empId || "").trim();

  delete safe.deletedEmployeeIds;
  delete safe.restoredEmployeeIds;
  delete safe.deletedRecordIds;

  for (const key of ["employees", "karyawan"]) {
    if (!Array.isArray(safe[key])) continue;
    safe[key] = safe[key]
      .filter((e: any) => String(e?.id ?? e?.empId ?? "") === target)
      .map((e: any) => {
        const copy = { ...e };
        delete copy.pin;
        delete copy.pinCode;
        delete copy.password;
        delete copy.passcode;
        delete copy.pinVerifier;
        return copy;
      });
  }

  const isOwnRecord = (r: any) =>
    String(r?.empId ?? r?.id_karyawan ?? r?.employeeId ?? "") === target;

  safe.records = safe.records.filter(isOwnRecord);
  safe.lateAlerts = safe.lateAlerts.filter(isOwnRecord);
  if (Array.isArray(safe.absensi)) {
    safe.absensi = safe.absensi.filter(isOwnRecord);
  }
  safe.departureBoards = safe.departureBoards.filter(
    (b: any) => String(b?.empId ?? "") === target
  );

  if (safe.settings && typeof safe.settings === "object") {
    safe.settings = { ...safe.settings };
    delete safe.settings.adminPin;
    delete safe.settings.adminPassword;
    delete safe.settings.adminPinVerifier;
  }

  return safe;
}

export function mergeEmployeeState(
  current: Record<string, any>,
  incoming: Record<string, any>,
  empId?: string
): Record<string, any> {
  const base = normalizeState(current);
  const inc = incoming && typeof incoming === "object" ? incoming : {};
  const targetEmp = String(empId || "").trim();

  const rawIncomingRecords = [
    ...(Array.isArray(inc.records) ? inc.records : []),
    ...(Array.isArray(inc.absensi) ? inc.absensi : []),
  ]
    .map(ensureRecordIdentity)
    .filter((rec) => !targetEmp || String(rec.empId) === targetEmp);

  const rawIncomingAlerts = (Array.isArray(inc.lateAlerts) ? inc.lateAlerts : []).filter(
    (a: any) => !targetEmp || String(a?.empId ?? a?.employeeId ?? "") === targetEmp
  );

  return {
    ...base,
    records: rawIncomingRecords.length
      ? mergeById(base.records, rawIncomingRecords, base.deletedRecordIds)
      : base.records,
    lateAlerts: rawIncomingAlerts.length
      ? mergeById(base.lateAlerts, rawIncomingAlerts)
      : base.lateAlerts,
  };
}

function buildMetaFromRow(row: Record<string, any> | undefined, env: RuntimeBindings) {
  const rev = Number(row?.rev ?? 0) || 0;
  const updatedAt = Number(row?.updated_at ?? 0) || 0;
  const serverCode = cleanEnvValue(row?.server_code) || cleanEnvValue(env.NEXT_PUBLIC_SERVER_CODE) || DEFAULT_SERVER_CODE;
  const canonicalUrl = cleanEnvValue(row?.canonical_url) || cleanEnvValue(env.NEXT_PUBLIC_CANONICAL_URL) || DEFAULT_CANONICAL_URL;
  const buildId = BUILD_VERSION;

  return {
    ok: true as const,
    rev,
    buildId,
    buildVersion: buildId,
    serverCode,
    canonicalUrl,
    updatedAt,
    updatedAtIso: updatedAt > 0 ? new Date(updatedAt).toISOString() : new Date().toISOString(),
    serverTime: Date.now(),
  };
}

export async function getUnifiedMeta() {
  await ensureUnifiedSchema();
  const env = getRuntimeEnv();
  const res = await executeTursoSql(
    "SELECT rev, server_code, canonical_url, updated_at FROM app_state WHERE id = ? LIMIT 1",
    ["primary"]
  );
  return buildMetaFromRow(res.rows[0], env);
}

export async function readUnifiedState() {
  await ensureUnifiedSchema();
  const env = getRuntimeEnv();
  const res = await executeTursoSql(
    "SELECT data, rev, server_code, canonical_url, updated_at FROM app_state WHERE id = ? LIMIT 1",
    ["primary"]
  );
  const row = res.rows[0];
  let parsed: Record<string, any> = {};
  if (row?.data) {
    try {
      parsed = JSON.parse(String(row.data));
    } catch {
      parsed = {};
    }
  }
  const meta = buildMetaFromRow(row, env);
  return {
    ...meta,
    state: normalizeState(parsed),
  };
}

export const getUnifiedState = readUnifiedState;

export async function readUnifiedStateIfChanged(clientRev = 0) {
  await ensureUnifiedSchema();
  const env = getRuntimeEnv();
  const metaRes = await executeTursoSql(
    "SELECT rev, server_code, canonical_url, updated_at FROM app_state WHERE id = ? LIMIT 1",
    ["primary"]
  );
  const metaRow = metaRes.rows[0];
  const meta = buildMetaFromRow(metaRow, env);

  if (clientRev > 0 && meta.rev > 0 && clientRev === meta.rev) {
    return {
      ...meta,
      unchanged: true,
      state: null as Record<string, any> | null,
    };
  }

  const dataRes = await executeTursoSql(
    "SELECT data, rev, server_code, canonical_url, updated_at FROM app_state WHERE id = ? LIMIT 1",
    ["primary"]
  );
  const row = dataRes.rows[0];
  let parsed: Record<string, any> = {};
  if (row?.data) {
    try {
      parsed = JSON.parse(String(row.data));
    } catch {
      parsed = {};
    }
  }

  return {
    ...buildMetaFromRow(row, env),
    unchanged: false,
    state: normalizeState(parsed),
  };
}

export async function writeUnifiedStateAtomic(
  updater: (current: Record<string, any>) => Record<string, any> | Promise<Record<string, any>>,
  options?: { serverCode?: string; canonicalUrl?: string }
) {
  await ensureUnifiedSchema();
  const env = getRuntimeEnv();
  const maxAttempts = 4;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const curRes = await executeTursoSql(
      "SELECT data, rev, server_code, canonical_url, updated_at FROM app_state WHERE id = ? LIMIT 1",
      ["primary"]
    );
    const row = curRes.rows[0];
    const hasRow = Boolean(row);
    const curRev = Number(row?.rev ?? 0) || 0;
    let curData: Record<string, any> = {};
    if (row?.data) {
      try {
        curData = JSON.parse(String(row.data));
      } catch {
        curData = {};
      }
    }

    const currentState = normalizeState(curData);
    const nextRaw = await updater(currentState);
    const nextState = normalizeState(nextRaw);

    // Lindungi verifier PIN Admin agar tidak terhapus tidak sengaja
    if (
      currentState.settings?.adminPinVerifier &&
      nextState.settings &&
      !nextState.settings.adminPinVerifier
    ) {
      nextState.settings.adminPinVerifier = currentState.settings.adminPinVerifier;
    }

    const nextRev = curRev + 1;
    const now = Date.now();
    const serverCode =
      cleanEnvValue(options?.serverCode) ||
      cleanEnvValue(row?.server_code) ||
      cleanEnvValue(env.NEXT_PUBLIC_SERVER_CODE) ||
      DEFAULT_SERVER_CODE;
    const canonicalUrl =
      cleanEnvValue(options?.canonicalUrl) ||
      cleanEnvValue(row?.canonical_url) ||
      cleanEnvValue(env.NEXT_PUBLIC_CANONICAL_URL) ||
      DEFAULT_CANONICAL_URL;
    const payload = JSON.stringify(nextState);

    if (!hasRow) {
      await executeTursoSql(
        `INSERT INTO app_state (id, data, rev, server_code, canonical_url, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           data = excluded.data,
           rev = app_state.rev + 1,
           server_code = excluded.server_code,
           canonical_url = excluded.canonical_url,
           updated_at = excluded.updated_at`,
        ["primary", payload, 1, serverCode, canonicalUrl, now]
      );
      return {
        ok: true as const,
        rev: 1,
        buildId: BUILD_VERSION,
        buildVersion: BUILD_VERSION,
        serverCode,
        canonicalUrl,
        updatedAt: now,
        updatedAtIso: new Date(now).toISOString(),
        serverTime: now,
        state: nextState,
      };
    }

    const upd = await executeTursoSql(
      `UPDATE app_state
       SET data = ?, rev = ?, server_code = ?, canonical_url = ?, updated_at = ?
       WHERE id = ? AND rev = ?`,
      [payload, nextRev, serverCode, canonicalUrl, now, "primary", curRev]
    );

    if (upd.rowsAffected > 0 || attempt === maxAttempts) {
      return {
        ok: true as const,
        rev: nextRev,
        buildId: BUILD_VERSION,
        buildVersion: BUILD_VERSION,
        serverCode,
        canonicalUrl,
        updatedAt: now,
        updatedAtIso: new Date(now).toISOString(),
        serverTime: now,
        state: nextState,
      };
    }
  }

  throw new Error("Gagal menyimpan state secara atomik setelah beberapa percobaan.");
}

export async function writeUnifiedState(opts: {
  state: Record<string, any>;
  role?: "admin" | "karyawan" | "employee";
  empId?: string;
  replaceAll?: boolean;
  serverCode?: string;
  canonicalUrl?: string;
}) {
  const role = opts.role === "admin" ? "admin" : "karyawan";
  const incoming =
    opts.state && typeof opts.state === "object" && !Array.isArray(opts.state)
      ? opts.state
      : {};

  return writeUnifiedStateAtomic(
    (current) => {
      if (role !== "admin") {
        return mergeEmployeeState(current, incoming, opts.empId);
      }

      const deletedEmpIds = Array.from(
        new Set([
          ...(Array.isArray(current.deletedEmployeeIds) ? current.deletedEmployeeIds : []),
          ...(Array.isArray(incoming.deletedEmployeeIds) ? incoming.deletedEmployeeIds : []),
        ].map(String))
      ).slice(-5000);

      const restoredEmpIds = Array.isArray(incoming.restoredEmployeeIds)
        ? Array.from(new Set(incoming.restoredEmployeeIds.map(String))).slice(-5000)
        : current.restoredEmployeeIds;

      const restoredSet = new Set(restoredEmpIds);
      const effectiveDeletedEmpIds = deletedEmpIds.filter((id) => !restoredSet.has(id));

      const deletedRecIds = Array.from(
        new Set([
          ...(Array.isArray(current.deletedRecordIds) ? current.deletedRecordIds : []),
          ...(Array.isArray(incoming.deletedRecordIds) ? incoming.deletedRecordIds : []),
        ].map(String))
      ).slice(-5000);

      const incomingRecordsRaw = Array.isArray(incoming.records)
        ? incoming.records
        : Array.isArray(incoming.absensi)
          ? incoming.absensi
          : null;

      const nextRecords = incomingRecordsRaw
        ? opts.replaceAll
          ? incomingRecordsRaw.map(ensureRecordIdentity)
          : mergeById(
              current.records,
              incomingRecordsRaw.map(ensureRecordIdentity),
              deletedRecIds
            )
        : current.records;

      const incomingEmployees = Array.isArray(incoming.employees)
        ? incoming.employees
        : null;

      const nextEmployees = incomingEmployees
        ? opts.replaceAll
          ? incomingEmployees
          : mergeById(current.employees, incomingEmployees, effectiveDeletedEmpIds)
        : current.employees;

      const nextSettings =
        incoming.settings && typeof incoming.settings === "object"
          ? {
              ...(current.settings || {}),
              ...incoming.settings,
            }
          : current.settings;

      if (current.settings?.adminPinVerifier && nextSettings && !nextSettings.adminPinVerifier) {
        nextSettings.adminPinVerifier = current.settings.adminPinVerifier;
      }

      return {
        ...current,
        ...incoming,
        employees: nextEmployees,
        records: nextRecords,
        departureBoards: Array.isArray(incoming.departureBoards)
          ? incoming.departureBoards
          : current.departureBoards,
        schedules: Array.isArray(incoming.schedules)
          ? incoming.schedules
          : current.schedules,
        shifts: Array.isArray(incoming.shifts)
          ? incoming.shifts
          : current.shifts,
        lateAlerts: Array.isArray(incoming.lateAlerts)
          ? opts.replaceAll
            ? incoming.lateAlerts
            : mergeById(current.lateAlerts, incoming.lateAlerts)
          : current.lateAlerts,
        deletedEmployeeIds: opts.replaceAll && Array.isArray(incoming.deletedEmployeeIds)
          ? Array.from(new Set(incoming.deletedEmployeeIds.map(String))).slice(-5000)
          : effectiveDeletedEmpIds,
        restoredEmployeeIds: restoredEmpIds,
        deletedRecordIds: deletedRecIds,
        settings: nextSettings,
      };
    },
    { serverCode: opts.serverCode, canonicalUrl: opts.canonicalUrl }
  );
}

export const saveUnifiedState = writeUnifiedState;

export async function checkTursoHealth(): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const started = Date.now();
  try {
    await ensureUnifiedSchema();
    await executeTursoSql("SELECT 1 AS ok");
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message.slice(0, 240) : "Koneksi Turso gagal.",
    };
  }
}

export async function purgePhotoEverywhereInTurso(opts: {
  photos: Array<{
    recordId?: string;
    side?: string;
    photoUrl?: string;
    fileId?: string;
  }>;
}): Promise<{ purgedCount: number }> {
  const photos = Array.isArray(opts?.photos) ? opts.photos : [];
  if (!photos.length) return { purgedCount: 0 };

  let purgedCount = 0;

  const stripFields = (rec: Record<string, any>, side: string): boolean => {
    let changed = false;
    const clearIn = side === "" || side === "in" || side === "both" || side === "all";
    const clearOut = side === "" || side === "out" || side === "both" || side === "all";
    const clearIzin = side === "" || side === "izin" || side === "both" || side === "all";

    const groups: Array<[boolean, string[]]> = [
      [clearIn, ["photoIn", "photoInUrl", "photoInFileId", "selfieIn", "imageIn"]],
      [clearOut, ["photoOut", "photoOutUrl", "photoOutFileId", "selfieOut", "imageOut"]],
      [clearIzin, ["photoIzin", "photoIzinUrl", "photoIzinFileId", "izinPhoto", "lampiranUrl"]],
      [side === "" || side === "both" || side === "all", ["photo", "photoUrl", "photoFileId", "fileId", "selfie_data"]],
    ];

    for (const [shouldClear, fields] of groups) {
      if (!shouldClear) continue;
      for (const f of fields) {
        if (rec[f]) {
          rec[f] = "";
          changed = true;
        }
      }
    }
    return changed;
  };

  await writeUnifiedStateAtomic((current) => {
    const cleanRecords = (Array.isArray(current.records) ? current.records : []).map((rec: any) => {
      if (!rec || typeof rec !== "object") return rec;
      const copy = { ...rec };
      let touched = false;

      for (const target of photos) {
        const recId = String(copy.id ?? copy.recordId ?? copy.client_uuid ?? "");
        const matchById = Boolean(target.recordId && recId === target.recordId);
        const recJson = JSON.stringify(copy);
        const matchByUrl = Boolean(target.photoUrl && recJson.includes(target.photoUrl));
        const matchByFileId = Boolean(target.fileId && recJson.includes(target.fileId));

        if (matchById || matchByUrl || matchByFileId) {
          if (stripFields(copy, String(target.side || ""))) {
            touched = true;
          }
        }
      }

      if (touched) {
        purgedCount += 1;
        copy.updatedAt = Date.now();
      }
      return copy;
    });

    return {
      ...current,
      records: cleanRecords,
    };
  });

  for (const target of photos) {
    if (target.fileId) {
      await executeTursoSql("DELETE FROM photo_registry WHERE file_id = ?", [target.fileId]).catch(() => {});
    }
    if (target.photoUrl) {
      await executeTursoSql("DELETE FROM photo_registry WHERE photo_url = ?", [target.photoUrl]).catch(() => {});
    }
  }

  return { purgedCount };
}
