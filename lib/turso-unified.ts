export type RoleType = "ADMIN" | "MANAGER" | "STAFF";
export type ShiftCode = "P" | "S" | "M" | "P/M" | "OFF";
export type DayKey =
  | "Senin"
  | "Selasa"
  | "Rabu"
  | "Kamis"
  | "Jumat"
  | "Sabtu"
  | "Minggu";

export type WeeklyScheduleMap = Record<DayKey, ShiftCode>;

export interface DeviceInfo {
  summary: string;
  screen_size: string;
  user_agent?: string;
}

export interface Employee {
  id: number;
  emp_code: string;
  full_name: string;
  role: RoleType;
  department: string;
  pin_code: string;
  shift_start_time: string;
  weekly_schedule: WeeklyScheduleMap;
  qr_enabled: boolean;
  last_device?: DeviceInfo | null;
  updated_at?: string;
}

export interface AttendanceEntry {
  client_uuid: string;
  employee_id: number;
  emp_code: string;
  full_name: string;
  entry_type: "CLOCK_IN" | "CLOCK_OUT";
  punched_at: string;
  date_str: string;
  latitude: number | null;
  longitude: number | null;
  distance_meters: number | null;
  mode: string;
  notes: string;
  selfie_data: string | null;
  device_info: string;
  shift_code: ShiftCode;
  late_minutes: number;
  auth_seal: string;
}

export interface LateRecord {
  id: string;
  month_key: string;
  date_str: string;
  emp_code: string;
  full_name: string;
  scan_time_wib: string;
  shift_code: ShiftCode;
  late_minutes: number;
  edited_by_admin: boolean;
  updated_at: string;
}

export interface LocationSetting {
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
}

export interface RulesSetting {
  cooldown_hours: number;
  late_tolerance_minutes: number;
}

export interface BugLog {
  id: string;
  source: string;
  message: string;
  detail: string;
  created_at: string;
}

export interface VaultSnapshot {
  ok: boolean;
  db_connected: boolean;
  server_time: string;
  month_key: string;
  today_str: string;
  is_admin: boolean;
  employees: Employee[];
  entries: AttendanceEntry[];
  late_records: LateRecord[];
  location: LocationSetting;
  rules: RulesSetting;
  office_qr_code: string;
  bug_logs: BugLog[];
  error?: string;
}

export const DAYS_OF_WEEK: DayKey[] = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

export const DEFAULT_DEPARTMENT = "Security Dormitory Batang";
export const DEFAULT_LOCATION: LocationSetting = {
  name: "Pos Utama Security Dormitory Batang",
  latitude: -6.914744,
  longitude: 109.71289,
  radius_meters: 150,
};
export const DEFAULT_RULES: RulesSetting = {
  cooldown_hours: 6,
  late_tolerance_minutes: 15,
};
export const DEFAULT_OFFICE_QR = "QR-POS-UTAMA";
export const MIN_LOCKED_RADIUS = 150;
export const DEFAULT_BUG_EMAIL = "muhammadfaisal250497@gmail.com";

export function makeDefaultWeeklySchedule(code: ShiftCode = "P"): WeeklyScheduleMap {
  return {
    Senin: code,
    Selasa: code,
    Rabu: code,
    Kamis: code,
    Jumat: code,
    Sabtu: code,
    Minggu: code === "OFF" ? "OFF" : "P",
  };
}

export function normalizeShiftCode(raw: unknown): ShiftCode {
  const s = String(raw ?? "").trim().toUpperCase();
  if (s === "S") return "S";
  if (s === "M") return "M";
  if (s === "P/M" || s === "PM") return "P/M";
  if (s === "OFF" || s === "LIBUR") return "OFF";
  return "P";
}

export function shiftCodeToStartTime(code: ShiftCode): string {
  switch (code) {
    case "S":
      return "15.00";
    case "M":
      return "23.00";
    case "P/M":
      return "07.00";
    case "OFF":
      return "OFF";
    default:
      return "07.00";
  }
}

export function shiftCodeLabel(code: ShiftCode): string {
  switch (code) {
    case "S":
      return "Siang 15.00-23.00";
    case "M":
      return "Malam 23.00-07.00";
    case "P/M":
      return "Pagi & Malam";
    case "OFF":
      return "Libur";
    default:
      return "Pagi 07.00-15.00";
  }
}

export function jakartaParts(isoInput?: string) {
  const parsed = isoInput ? Date.parse(isoInput) : Date.now();
  const baseMs = Number.isNaN(parsed) ? Date.now() : parsed;
  const wib = new Date(baseMs + 7 * 60 * 60 * 1000);
  const year = wib.getUTCFullYear();
  const month = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const day = String(wib.getUTCDate()).padStart(2, "0");
  const hour = String(wib.getUTCHours()).padStart(2, "0");
  const minute = String(wib.getUTCMinutes()).padStart(2, "0");
  const second = String(wib.getUTCSeconds()).padStart(2, "0");
  const dayMap: DayKey[] = [
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
  ];
  return {
    dateStr: `${year}-${month}-${day}`,
    monthKey: `${year}-${month}`,
    timeWib: `${hour}:${minute}:${second}`,
    minutesOfDay: wib.getUTCHours() * 60 + wib.getUTCMinutes(),
    dayKey: dayMap[wib.getUTCDay()],
  };
}

export function calcDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function calcLateMinutes(
  punchedIso: string,
  shiftCode: ShiftCode,
  toleranceMinutes: number
): number {
  if (shiftCode === "OFF") return 0;
  const { minutesOfDay } = jakartaParts(punchedIso);
  let startMinutes = 7 * 60;
  if (shiftCode === "S") startMinutes = 15 * 60;
  if (shiftCode === "M") startMinutes = 23 * 60;
  if (shiftCode === "P/M") {
    const diffP = minutesOfDay - 7 * 60;
    const diffM = minutesOfDay - 23 * 60;
    const chosen = Math.abs(diffM) < Math.abs(diffP) ? diffM : diffP;
    return chosen > toleranceMinutes ? chosen : 0;
  }
  const diff = minutesOfDay - startMinutes;
  return diff > toleranceMinutes ? diff : 0;
}

export function sanitizeWeeklySchedule(raw: unknown): WeeklyScheduleMap {
  const out = makeDefaultWeeklySchedule("P");
  if (!raw || typeof raw !== "object") return out;
  const rec = raw as Record<string, unknown>;
  for (const d of DAYS_OF_WEEK) {
    if (rec[d] !== undefined) out[d] = normalizeShiftCode(rec[d]);
  }
  return out;
}

type SqlParam = string | number | boolean | null;

interface HranaArg {
  type: "null" | "integer" | "float" | "text";
  value?: string | number;
}

interface HranaCell {
  type: "null" | "integer" | "float" | "text" | "blob";
  value?: string | number | null;
  base64?: string;
}

interface HranaStatementResult {
  cols: Array<{ name: string }>;
  rows: HranaCell[][];
}

interface HranaPipelineResponse {
  results: Array<{
    type: "ok" | "error";
    response?: {
      type: string;
      result?: HranaStatementResult;
    };
    error?: { message: string };
  }>;
}

export interface TursoQuery {
  sql: string;
  args?: SqlParam[];
}

function getTursoConfig(): { httpBase: string; token: string } {
  const rawUrl = (process.env.TURSO_DATABASE_URL ?? "").trim();
  const token = (process.env.TURSO_AUTH_TOKEN ?? "").trim();
  if (!rawUrl || !token) {
    throw new Error(
      "Env TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum diisi pada server."
    );
  }
  const httpBase = rawUrl
    .replace(/^libsql:\/\//i, "https://")
    .replace(/^wss:\/\//i, "https://")
    .replace(/\/+$/, "");
  return { httpBase, token };
}

function toHranaArg(v: SqlParam): HranaArg {
  if (v === null || v === undefined) return { type: "null" };
  if (typeof v === "boolean") return { type: "integer", value: v ? "1" : "0" };
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return { type: "null" };
    return Number.isInteger(v)
      ? { type: "integer", value: String(v) }
      : { type: "float", value: v };
  }
  return { type: "text", value: String(v) };
}

function fromHranaCell(cell: HranaCell): string | number | null {
  if (!cell || cell.type === "null") return null;
  if (cell.type === "integer" || cell.type === "float") {
    const n = Number(cell.value);
    return Number.isNaN(n) ? 0 : n;
  }
  if (cell.type === "blob") return String(cell.base64 ?? "");
  return String(cell.value ?? "");
}

export async function tursoBatch(
  queries: TursoQuery[]
): Promise<Array<Array<Record<string, string | number | null>>>> {
  const { httpBase, token } = getTursoConfig();
  const requests = [
    ...queries.map((q) => ({
      type: "execute",
      stmt: {
        sql: q.sql,
        args: (q.args ?? []).map(toHranaArg),
      },
    })),
    { type: "close" },
  ];

  const res = await fetch(`${httpBase}/v2/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ requests }),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Turso HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as HranaPipelineResponse;
  const output: Array<Array<Record<string, string | number | null>>> = [];

  for (let i = 0; i < queries.length; i++) {
    const item = data.results[i];
    if (!item || item.type !== "ok") {
      throw new Error(item?.error?.message || `Query Turso #${i + 1} gagal.`);
    }
    const result = item.response?.result;
    if (!result) {
      output.push([]);
      continue;
    }
    const rows = result.rows.map((row) => {
      const obj: Record<string, string | number | null> = {};
      result.cols.forEach((col, cIdx) => {
        obj[col.name] = fromHranaCell(row[cIdx]);
      });
      return obj;
    });
    output.push(rows);
  }
  return output;
}

let schemaInitialized = false;

export function getAdminPin(): string {
  return (process.env.ADMIN_PIN ?? "0000").trim();
}

export function getManagerPin(): string {
  return (process.env.MANAGER_PIN ?? "2026").trim();
}

export async function ensureUnifiedSchema(): Promise<void> {
  if (schemaInitialized) return;
  try {
    await tursoBatch([
      {
        sql: `CREATE TABLE IF NOT EXISTS employees (
          id INTEGER PRIMARY KEY,
          emp_code TEXT UNIQUE NOT NULL,
          full_name TEXT NOT NULL,
          role TEXT NOT NULL,
          department TEXT NOT NULL,
          pin_code TEXT NOT NULL,
          shift_start_time TEXT NOT NULL,
          weekly_schedule_json TEXT NOT NULL,
          qr_enabled INTEGER NOT NULL DEFAULT 0,
          last_device_json TEXT,
          updated_at TEXT NOT NULL
        )`,
      },
      {
        sql: `CREATE TABLE IF NOT EXISTS attendance_entries (
          client_uuid TEXT PRIMARY KEY,
          employee_id INTEGER NOT NULL,
          emp_code TEXT NOT NULL,
          full_name TEXT NOT NULL,
          entry_type TEXT NOT NULL,
          punched_at TEXT NOT NULL,
          date_str TEXT NOT NULL,
          latitude REAL,
          longitude REAL,
          distance_meters REAL,
          mode TEXT NOT NULL,
          notes TEXT,
          selfie_data TEXT,
          device_info TEXT,
          shift_code TEXT,
          late_minutes INTEGER NOT NULL DEFAULT 0,
          auth_seal TEXT
        )`,
      },
      {
        sql: `CREATE TABLE IF NOT EXISTS late_records (
          id TEXT PRIMARY KEY,
          month_key TEXT NOT NULL,
          date_str TEXT NOT NULL,
          emp_code TEXT NOT NULL,
          full_name TEXT NOT NULL,
          scan_time_wib TEXT NOT NULL,
          shift_code TEXT NOT NULL,
          late_minutes INTEGER NOT NULL,
          edited_by_admin INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        )`,
      },
      {
        sql: `CREATE TABLE IF NOT EXISTS app_kv (
          k TEXT PRIMARY KEY,
          v TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
      },
      {
        sql: `CREATE TABLE IF NOT EXISTS bug_logs (
          id TEXT PRIMARY KEY,
          source TEXT NOT NULL,
          message TEXT NOT NULL,
          detail TEXT,
          created_at TEXT NOT NULL
        )`,
      },
      {
        sql: `CREATE INDEX IF NOT EXISTS idx_entries_date ON attendance_entries(date_str DESC)`,
      },
      {
        sql: `CREATE INDEX IF NOT EXISTS idx_late_month ON late_records(month_key DESC)`,
      },
    ]);

    const [countRows] = await tursoBatch([
      { sql: `SELECT COUNT(*) AS cnt FROM employees` },
    ]);
    const cnt = Number(countRows?.[0]?.cnt ?? 0);
    if (cnt === 0) {
      const now = new Date().toISOString();
      const wkP = JSON.stringify(makeDefaultWeeklySchedule("P"));
      const wkS = JSON.stringify(makeDefaultWeeklySchedule("S"));
      await tursoBatch([
        {
          sql: `INSERT OR IGNORE INTO employees (id, emp_code, full_name, role, department, pin_code, shift_start_time, weekly_schedule_json, qr_enabled, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            1,
            "ADM-001",
            "Muhammad Faisal Rohman",
            "ADMIN",
            DEFAULT_DEPARTMENT,
            getAdminPin(),
            "07.00",
            wkP,
            1,
            now,
          ],
        },
        {
          sql: `INSERT OR IGNORE INTO employees (id, emp_code, full_name, role, department, pin_code, shift_start_time, weekly_schedule_json, qr_enabled, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            2,
            "MGR-001",
            "Manager Operasional",
            "MANAGER",
            DEFAULT_DEPARTMENT,
            getManagerPin(),
            "07.00",
            wkP,
            1,
            now,
          ],
        },
        {
          sql: `INSERT OR IGNORE INTO employees (id, emp_code, full_name, role, department, pin_code, shift_start_time, weekly_schedule_json, qr_enabled, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            3,
            "AP-SCRTY-MPI.22112026.0001",
            "Ahmad Fauzi",
            "STAFF",
            DEFAULT_DEPARTMENT,
            "1234",
            "07.00",
            wkP,
            0,
            now,
          ],
        },
        {
          sql: `INSERT OR IGNORE INTO employees (id, emp_code, full_name, role, department, pin_code, shift_start_time, weekly_schedule_json, qr_enabled, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            4,
            "AP-SCRTY-MPI.22112026.0002",
            "Budi Santoso",
            "STAFF",
            DEFAULT_DEPARTMENT,
            "1234",
            "15.00",
            wkS,
            0,
            now,
          ],
        },
        {
          sql: `INSERT OR IGNORE INTO app_kv (k, v, updated_at) VALUES (?, ?, ?)`,
          args: ["location", JSON.stringify(DEFAULT_LOCATION), now],
        },
        {
          sql: `INSERT OR IGNORE INTO app_kv (k, v, updated_at) VALUES (?, ?, ?)`,
          args: ["rules", JSON.stringify(DEFAULT_RULES), now],
        },
        {
          sql: `INSERT OR IGNORE INTO app_kv (k, v, updated_at) VALUES (?, ?, ?)`,
          args: ["office_qr_code", JSON.stringify(DEFAULT_OFFICE_QR), now],
        },
      ]);
    }
    schemaInitialized = true;
  } catch (err) {
    schemaInitialized = false;
    throw err;
  }
}

export async function loadVaultSnapshot(isAdmin: boolean): Promise<VaultSnapshot> {
  await ensureUnifiedSchema();
  const nowIso = new Date().toISOString();
  const { dateStr, monthKey } = jakartaParts(nowIso);

  const [empRows, entryRows, lateRows, kvRows, bugRows] = await tursoBatch([
    {
      sql: `SELECT id, emp_code, full_name, role, department, pin_code, shift_start_time, weekly_schedule_json, qr_enabled, last_device_json, updated_at
            FROM employees ORDER BY id ASC`,
    },
    {
      sql: `SELECT client_uuid, employee_id, emp_code, full_name, entry_type, punched_at, date_str, latitude, longitude, distance_meters, mode, notes, selfie_data, device_info, shift_code, late_minutes, auth_seal
            FROM attendance_entries ORDER BY punched_at DESC LIMIT 300`,
    },
    {
      sql: `SELECT id, month_key, date_str, emp_code, full_name, scan_time_wib, shift_code, late_minutes, edited_by_admin, updated_at
            FROM late_records WHERE month_key = ? ORDER BY date_str DESC, updated_at DESC LIMIT 200`,
      args: [monthKey],
    },
    { sql: `SELECT k, v FROM app_kv` },
    {
      sql: `SELECT id, source, message, detail, created_at FROM bug_logs ORDER BY created_at DESC LIMIT 50`,
    },
  ]);

  const kv: Record<string, string> = {};
  for (const r of kvRows) {
    kv[String(r.k ?? "")] = String(r.v ?? "");
  }

  let location: LocationSetting = DEFAULT_LOCATION;
  try {
    if (kv.location) {
      const parsed = JSON.parse(kv.location) as Partial<LocationSetting>;
      location = {
        name: String(parsed.name || DEFAULT_LOCATION.name),
        latitude: Number(parsed.latitude ?? DEFAULT_LOCATION.latitude),
        longitude: Number(parsed.longitude ?? DEFAULT_LOCATION.longitude),
        radius_meters: Math.max(
          MIN_LOCKED_RADIUS,
          Number(parsed.radius_meters ?? MIN_LOCKED_RADIUS)
        ),
      };
    }
  } catch {
    location = DEFAULT_LOCATION;
  }

  let rules: RulesSetting = DEFAULT_RULES;
  try {
    if (kv.rules) {
      const parsed = JSON.parse(kv.rules) as Partial<RulesSetting>;
      rules = {
        cooldown_hours: Math.max(0, Number(parsed.cooldown_hours ?? 6)),
        late_tolerance_minutes: Math.max(
          0,
          Number(parsed.late_tolerance_minutes ?? 15)
        ),
      };
    }
  } catch {
    rules = DEFAULT_RULES;
  }

  let officeQr = DEFAULT_OFFICE_QR;
  try {
    if (kv.office_qr_code) officeQr = String(JSON.parse(kv.office_qr_code));
  } catch {
    officeQr = DEFAULT_OFFICE_QR;
  }

  const employees: Employee[] = empRows.map((r) => {
    let wk = makeDefaultWeeklySchedule("P");
    try {
      wk = sanitizeWeeklySchedule(JSON.parse(String(r.weekly_schedule_json ?? "{}")));
    } catch {
      wk = makeDefaultWeeklySchedule("P");
    }
    let lastDev: DeviceInfo | null = null;
    try {
      if (r.last_device_json) lastDev = JSON.parse(String(r.last_device_json));
    } catch {
      lastDev = null;
    }
    const roleRaw = String(r.role ?? "STAFF").toUpperCase();
    const role: RoleType =
      roleRaw === "ADMIN" ? "ADMIN" : roleRaw === "MANAGER" ? "MANAGER" : "STAFF";
    return {
      id: Number(r.id ?? 0),
      emp_code: String(r.emp_code ?? "").toUpperCase(),
      full_name: String(r.full_name ?? ""),
      role,
      department: String(r.department ?? DEFAULT_DEPARTMENT),
      pin_code: isAdmin ? String(r.pin_code ?? "") : "",
      shift_start_time: String(r.shift_start_time ?? "07.00"),
      weekly_schedule: wk,
      qr_enabled: Number(r.qr_enabled ?? 0) === 1,
      last_device: lastDev,
      updated_at: String(r.updated_at ?? nowIso),
    };
  });

  const entries: AttendanceEntry[] = entryRows.map((r) => ({
    client_uuid: String(r.client_uuid ?? ""),
    employee_id: Number(r.employee_id ?? 0),
    emp_code: String(r.emp_code ?? "").toUpperCase(),
    full_name: String(r.full_name ?? ""),
    entry_type: String(r.entry_type) === "CLOCK_OUT" ? "CLOCK_OUT" : "CLOCK_IN",
    punched_at: String(r.punched_at ?? nowIso),
    date_str: String(r.date_str ?? dateStr),
    latitude: r.latitude === null ? null : Number(r.latitude),
    longitude: r.longitude === null ? null : Number(r.longitude),
    distance_meters: r.distance_meters === null ? null : Number(r.distance_meters),
    mode: String(r.mode ?? "SELFIE 1-KLIK + GPS"),
    notes: String(r.notes ?? ""),
    selfie_data: r.selfie_data ? String(r.selfie_data) : null,
    device_info: String(r.device_info ?? ""),
    shift_code: normalizeShiftCode(r.shift_code),
    late_minutes: Number(r.late_minutes ?? 0),
    auth_seal: String(r.auth_seal ?? ""),
  }));

  const late_records: LateRecord[] = lateRows.map((r) => ({
    id: String(r.id ?? ""),
    month_key: String(r.month_key ?? monthKey),
    date_str: String(r.date_str ?? dateStr),
    emp_code: String(r.emp_code ?? "").toUpperCase(),
    full_name: String(r.full_name ?? ""),
    scan_time_wib: String(r.scan_time_wib ?? ""),
    shift_code: normalizeShiftCode(r.shift_code),
    late_minutes: Number(r.late_minutes ?? 0),
    edited_by_admin: Number(r.edited_by_admin ?? 0) === 1,
    updated_at: String(r.updated_at ?? nowIso),
  }));

  const bug_logs: BugLog[] = isAdmin
    ? bugRows.map((r) => ({
        id: String(r.id ?? ""),
        source: String(r.source ?? "APP"),
        message: String(r.message ?? ""),
        detail: String(r.detail ?? ""),
        created_at: String(r.created_at ?? nowIso),
      }))
    : [];

  return {
    ok: true,
    db_connected: true,
    server_time: nowIso,
    month_key: monthKey,
    today_str: dateStr,
    is_admin: isAdmin,
    employees,
    entries,
    late_records,
    location,
    rules,
    office_qr_code: officeQr,
    bug_logs,
  };
}

export async function recordAndNotifyBug(
  source: string,
  message: string,
  detail: string
): Promise<void> {
  const id = `bug_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  try {
    await tursoBatch([
      {
        sql: `INSERT INTO bug_logs (id, source, message, detail, created_at) VALUES (?, ?, ?, ?, ?)`,
        args: [id, source.slice(0, 40), message.slice(0, 300), detail.slice(0, 1000), now],
      },
    ]);
  } catch {
    // Abaikan kegagalan logging sekunder agar API tidak loop error
  }

  const resendKey = (process.env.RESEND_API_KEY ?? "").trim();
  const toEmail = (process.env.BUG_NOTIFY_EMAIL ?? DEFAULT_BUG_EMAIL).trim();
  const fromEmail = (
    process.env.RESEND_FROM ?? "Fast Absensi Pro <onboarding@resend.dev>"
  ).trim();
  if (!resendKey || !toEmail) return;

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject: `[Bug Alert - ${source}] Fast Absensi Pro`,
        text: `Waktu (UTC): ${now}\nSumber: ${source}\nPesan: ${message}\nDetail:\n${detail}`,
      }),
    });
  } catch {
    // Abaikan error email agar tidak mengganggu aplikasi utama
  }
}
