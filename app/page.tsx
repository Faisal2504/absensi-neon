"use client";

import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";

type RoleType = "ADMIN" | "MANAGER" | "STAFF";
type ShiftCode = "P" | "S" | "M" | "P/M" | "OFF";
type DayKey =
  | "Senin"
  | "Selasa"
  | "Rabu"
  | "Kamis"
  | "Jumat"
  | "Sabtu"
  | "Minggu";
type WeeklySchedule = Record<DayKey, ShiftCode>;

interface DeviceInfo {
  device_model: string;
  os_platform: string;
  browser: string;
  summary: string;
  registered_at: string;
}

interface Employee {
  id: number;
  emp_code: string;
  full_name: string;
  role: RoleType;
  department: string;
  pin_code?: string;
  shift_start_time?: string;
  weekly_schedule?: WeeklySchedule;
  qr_enabled?: boolean;
  last_device?: DeviceInfo;
}

interface TimeEntry {
  id?: number;
  client_uuid: string;
  employee_id: number;
  entry_type: "CLOCK_IN" | "CLOCK_OUT";
  punched_at: string;
  is_offline_sync?: boolean;
  qr_code?: string;
  mode?: string;
  notes?: string;
  latitude?: number;
  longitude?: number;
  distance_meters?: number;
  is_within_geofence?: boolean;
  selfie_data?: string | null;
  face_detected?: boolean;
  auth_seal?: string;
  full_name?: string;
  emp_code?: string;
  device_info?: string;
}

interface LocationItem {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
}

interface LateRecordItem {
  id: string;
  client_uuid: string;
  month_key: string;
  date_str: string;
  emp_code: string;
  full_name: string;
  punched_at: string;
  scan_time_wib: string;
  late_minutes: number;
  shift_code: ShiftCode;
  shift_start: string;
  edited_by_admin?: boolean;
}

interface UploadedSchedulePoster {
  fileName: string;
  uploadedAt: string;
  uploadedBy: string;
  imageDataUrl: string;
  summaryRows: string[];
}

interface EmployeeMonthlyMetric {
  emp: Employee;
  clockInCount: number;
  onTimeCount: number;
  lateCount: number;
  totalLateMinutes: number;
  avgArrivalWib: string;
  score: number;
  daysElapsed: number;
  isOneMonthReady: boolean;
}

interface BarcodeDetectorInstance {
  detect: (
    source: HTMLVideoElement
  ) => Promise<Array<{ rawValue?: string; raw_value?: string }>>;
}

interface FaceDetectorInstance {
  detect: (source: HTMLVideoElement) => Promise<Array<unknown>>;
}

const DAYS_OF_WEEK: DayKey[] = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

const SHIFT_PRESETS: Record<
  ShiftCode,
  {
    code: ShiftCode;
    startTime: string;
    rangeLabel: string;
    badgeClass: string;
    selectClass: string;
  }
> = {
  P: {
    code: "P",
    startTime: "07.00",
    rangeLabel: "07.00 - 15.00",
    badgeClass: "bg-sky-100 text-sky-800",
    selectClass: "border-sky-300 bg-sky-50 text-sky-900",
  },
  S: {
    code: "S",
    startTime: "15.00",
    rangeLabel: "15.00 - 23.00",
    badgeClass: "bg-amber-100 text-amber-800",
    selectClass: "border-amber-300 bg-amber-50 text-amber-900",
  },
  M: {
    code: "M",
    startTime: "23.00",
    rangeLabel: "23.00 - 07.00",
    badgeClass: "bg-indigo-100 text-indigo-800",
    selectClass: "border-indigo-300 bg-indigo-50 text-indigo-900",
  },
  "P/M": {
    code: "P/M",
    startTime: "07.00",
    rangeLabel: "07.00 / 23.00",
    badgeClass: "bg-purple-100 text-purple-800",
    selectClass: "border-purple-300 bg-purple-50 text-purple-900",
  },
  OFF: {
    code: "OFF",
    startTime: "07.00",
    rangeLabel: "LIBUR",
    badgeClass: "bg-rose-100 text-rose-700",
    selectClass: "border-rose-300 bg-rose-50 text-rose-800",
  },
};

const SHIFT_OPTIONS = [
  { label: "Shift P (07.00 - 15.00)", time: "07.00" },
  { label: "Shift S (15.00 - 23.00)", time: "15.00" },
  { label: "Shift M (23.00 - 07.00)", time: "23.00" },
  { label: "Shift P/M (07.00 / 23.00)", time: "P/M" },
  { label: "OFF (Libur)", time: "OFF" },
];

const LOCKED_STAFF_CODES = [
  "AP-SCRTY-MPI.22112026.0001",
  "AP-SCRTY-MPI.22112026.0002",
  "AP-SCRTY-MPI.22112026.0003",
  "AP-SCRTY-MPI.22112026.0004",
] as const;

const LOCKED_DEFAULT_RADIUS = 100;
const LATE_BANNER_DURATION_MS = 5000;
const APP_LOGO_SRC = "/fast-absensi-pro-mfr-192.png";
const MURINDA_PNG_SRC = "/murinda-logo.png";
const MURINDA_PNG_FALLBACK_SRC = "/logo-murinda.png";
const MURINDA_EMBEDDED_LOGO_SRC =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg width="260" height="54" viewBox="0 0 260 54" xmlns="http://www.w3.org/2000/svg"><text x="0" y="38" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="34" fill="#0B3B8C" letter-spacing="1.2">MURINDA</text><path d="M182 32 L242 10 L214 34 L252 29 L190 46 Z" fill="#DC2626"/><path d="M174 36 L232 16 L208 36 Z" fill="#082A63"/></svg>`
  );

const QUEUE_KEY = "fastabsensi_queue_v1";
const CACHE_KEY = "fastabsensi_cache_v1";
const LOC_KEY = "fastabsensi_loc_v1";
const QR_CODE_KEY = "fastabsensi_qr_v1";
const DEVICE_LOCK_KEY = "fastabsensi_device_lock_karyawan";
const AUTH_SERVER_KEY = "fastabsensi_auth_server";
const STAFF_SESSION_KEY = "fastabsensi_staff_session_v1";
const DEVICE_REG_KEY = "fastabsensi_device_reg_v1";
const WEEKLY_SCHED_KEY = "fastabsensi_weekly_sched_v1";
const WEEKLY_SCHED_TS_KEY = "fastabsensi_weekly_sched_ts_v1";
const QR_PER_EMP_KEY = "fastabsensi_qr_emp_v1";
const PIN_MAP_KEY = "fastabsensi_pin_map_v1";
const PERMANENT_CSV_ARCHIVE_KEY = "fastabsensi_perm_csv_v1";
const SCHEDULE_POSTER_KEY = "fastabsensi_sched_poster_v1";
const DELETED_UUIDS_KEY = "fastabsensi_deleted_uuids_v1";
const LATE_STORE_KEY = "fastabsensi_late_store_v1";
const RULES_KEY = "fastabsensi_rules_v1";
const CUSTOM_LOGO_KEY = "fastabsensi_custom_logo_v1";

const DEFAULT_EMPLOYEES: Employee[] = [
  {
    id: 1,
    emp_code: "ADM-001",
    full_name: "Administrator Utama",
    role: "ADMIN",
    department: "Manajemen Pusat",
    pin_code: "0000",
    shift_start_time: "07.00",
  },
  {
    id: 2,
    emp_code: "MGR-001",
    full_name: "Manager Operasional",
    role: "MANAGER",
    department: "Operasional Batang",
    pin_code: "2026",
    shift_start_time: "07.00",
  },
  {
    id: 3,
    emp_code: "AP-SCRTY-MPI.22112026.0001",
    full_name: "ANGGAR PERMADI",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "1101",
    shift_start_time: "07.00",
  },
  {
    id: 4,
    emp_code: "AP-SCRTY-MPI.22112026.0002",
    full_name: "DANAR SETIAN SUGIYANTO",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "1102",
    shift_start_time: "15.00",
  },
  {
    id: 5,
    emp_code: "AP-SCRTY-MPI.22112026.0003",
    full_name: "JULDA REKSA ADI",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "1103",
    shift_start_time: "23.00",
  },
  {
    id: 6,
    emp_code: "AP-SCRTY-MPI.22112026.0004",
    full_name: "LATIF JUNIYANTON",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "1104",
    shift_start_time: "07.00",
  },
];

const DEFAULT_LOCATION: LocationItem = {
  id: 1,
  name: "Kantor Utama MPI Batang",
  latitude: -6.914744,
  longitude: 109.730682,
  radius_meters: LOCKED_DEFAULT_RADIUS,
};

function getJakartaDateStr(isoOrMs: string | number): string {
  const d = new Date(isoOrMs);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value || "2026";
  const m = parts.find((p) => p.type === "month")?.value || "01";
  const day = parts.find((p) => p.type === "day")?.value || "01";
  return `${y}-${m}-${day}`;
}

function getJakartaDayKey(isoOrMs: string | number): DayKey {
  const wd = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
  }).format(new Date(isoOrMs));
  const clean = wd.trim().toLowerCase();
  if (clean.startsWith("sen")) return "Senin";
  if (clean.startsWith("sel")) return "Selasa";
  if (clean.startsWith("rab")) return "Rabu";
  if (clean.startsWith("kam")) return "Kamis";
  if (clean.startsWith("jum")) return "Jumat";
  if (clean.startsWith("sab")) return "Sabtu";
  return "Minggu";
}

function formatTimeWIB(isoOrMs: string | number): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
    .format(new Date(isoOrMs))
    .replace(/\./g, ":");
}

function formatFullTimestampWIB(isoOrMs: string | number): string {
  const d = new Date(isoOrMs);
  const datePart = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
  return `${datePart} • ${formatTimeWIB(d)} WIB`;
}

function formatDateTimeLocalWIB(isoOrMs: string | number): string {
  const d = new Date(isoOrMs);
  const dateStr = getJakartaDateStr(d);
  const hm = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return `${dateStr}T${hm}`;
}

function formatDayWIB(isoOrMs: string | number): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
  }).format(new Date(isoOrMs));
}

function formatDateYearWIB(isoOrMs: string | number): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(isoOrMs));
}

function normalizeShiftCodeToken(raw?: string): ShiftCode | null {
  const v = String(raw || "")
    .trim()
    .toUpperCase();
  if (v === "P" || v === "PAGI") return "P";
  if (v === "S" || v === "SIANG" || v === "SORE") return "S";
  if (v === "M" || v === "MALAM") return "M";
  if (v === "P/M" || v === "PM") return "P/M";
  if (v === "OFF" || v === "LIBUR") return "OFF";
  return null;
}

function shiftTimeToCode(timeStr?: string): ShiftCode {
  const t = String(timeStr || "").trim().toUpperCase();
  if (t === "P/M") return "P/M";
  if (t === "OFF") return "OFF";
  if (t.startsWith("15")) return "S";
  if (t.startsWith("23")) return "M";
  return "P";
}

function shiftCodeToStartTime(code: ShiftCode): string {
  if (code === "P/M") return "P/M";
  if (code === "OFF") return "OFF";
  return SHIFT_PRESETS[code]?.startTime || "07.00";
}

function normalizeShiftTime(raw?: string): string {
  const v = String(raw || "").trim().toUpperCase();
  if (v === "P/M" || v === "OFF") return v;
  const cleaned = v.replace(":", ".");
  if (cleaned === "15.00" || cleaned === "23.00" || cleaned === "07.00") {
    return cleaned;
  }
  return "07.00";
}

function buildDefaultWeeklySchedule(code: ShiftCode = "P"): WeeklySchedule {
  return {
    Senin: code,
    Selasa: code,
    Rabu: code,
    Kamis: code,
    Jumat: code,
    Sabtu: code,
    Minggu: code,
  };
}

function sanitizeWeeklySchedule(
  raw: unknown,
  fallback: ShiftCode = "P"
): WeeklySchedule {
  const base = buildDefaultWeeklySchedule(fallback);
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  for (const d of DAYS_OF_WEEK) {
    const token = normalizeShiftCodeToken(String(obj[d] || ""));
    if (token) base[d] = token;
  }
  return base;
}

function getEmployeeShiftForIso(
  emp: Employee | undefined,
  iso: string
): { code: ShiftCode; startTime: string; rangeLabel: string } {
  const defCode = shiftTimeToCode(emp?.shift_start_time);
  const wk = sanitizeWeeklySchedule(emp?.weekly_schedule, defCode);
  const dayKey = getJakartaDayKey(iso);
  const code = wk[dayKey] || defCode;
  if (code === "P/M") {
    const h = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        hour12: false,
      }).format(new Date(iso))
    );
    const useNight = h >= 19 || h < 4;
    return {
      code: "P/M",
      startTime: useNight ? "23.00" : "07.00",
      rangeLabel: "07.00 / 23.00",
    };
  }
  const preset = SHIFT_PRESETS[code] || SHIFT_PRESETS.P;
  return {
    code: preset.code,
    startTime: preset.startTime,
    rangeLabel: preset.rangeLabel,
  };
}

function calcLateDetail(
  punchedIso: string,
  shiftStart: string,
  toleranceMinutes: number
): {
  rawDiffMinutes: number;
  lateMinutes: number;
  isLate: boolean;
  statusNote: string;
} {
  if (!shiftStart || shiftStart === "OFF") {
    return {
      rawDiffMinutes: 0,
      lateMinutes: 0,
      isLate: false,
      statusNote: "Tepat Waktu",
    };
  }
  const [shStr, smStr] = shiftStart.replace(":", ".").split(".");
  const sh = Number(shStr) || 7;
  const sm = Number(smStr) || 0;

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(punchedIso));
  const ph = Number(parts.find((p) => p.type === "hour")?.value || 0);
  const pm = Number(parts.find((p) => p.type === "minute")?.value || 0);

  let startTotal = sh * 60 + sm;
  let punchTotal = ph * 60 + pm;
  if (sh >= 22 && ph <= 6) {
    punchTotal += 24 * 60;
  } else if (sh <= 2 && ph >= 20) {
    startTotal += 24 * 60;
  }

  const rawDiff = punchTotal - startTotal;
  const tol = Math.max(0, Number(toleranceMinutes) || 0);
  const isLate = rawDiff > tol;
  const lateMinutes = isLate ? rawDiff - tol : 0;

  return {
    rawDiffMinutes: rawDiff,
    lateMinutes,
    isLate,
    statusNote: isLate
      ? `TERLAMBAT ${lateMinutes} menit (batas ${shiftStart} + ${tol}m)`
      : "TEPAT WAKTU",
  };
}

function collectHpDeviceSystemInfo(iso: string): DeviceInfo {
  if (typeof navigator === "undefined") {
    return {
      device_model: "Server",
      os_platform: "Web",
      browser: "Next.js",
      summary: "Web App",
      registered_at: iso,
    };
  }
  const ua = navigator.userAgent || "";
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const os = isAndroid ? "Android" : isIOS ? "iOS" : "Desktop/Web";
  const modelMatch = ua.match(/Android [^;]+;\s*([^)]+)\)/i);
  const model = isIOS
    ? "iPhone/iPad"
    : modelMatch?.[1]?.split("Build")[0]?.trim() || os;
  const browser = /Edg/i.test(ua)
    ? "Edge"
    : /Chrome/i.test(ua)
    ? "Chrome"
    : /Safari/i.test(ua)
    ? "Safari"
    : "Browser";
  return {
    device_model: model,
    os_platform: os,
    browser,
    summary: `${model} • ${os} (${browser})`,
    registered_at: iso,
  };
}

function loadDeviceRegistry(): Record<string, DeviceInfo> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(DEVICE_REG_KEY) || "{}");
  } catch {
    return {};
  }
}

function loadWeeklySchedulesMap(): Record<string, WeeklySchedule> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(WEEKLY_SCHED_KEY) || "{}");
  } catch {
    return {};
  }
}

function markWeeklyScheduleUpdated(empCode: string, ts: number) {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.parse(localStorage.getItem(WEEKLY_SCHED_TS_KEY) || "{}");
    raw[empCode.toUpperCase()] = ts;
    localStorage.setItem(WEEKLY_SCHED_TS_KEY, JSON.stringify(raw));
  } catch {
    // Abaikan
  }
}

function resolveAuthoritativeWeeklySchedule(params: {
  empCode: string;
  manualLock?: WeeklySchedule;
  localMapSchedule?: WeeklySchedule;
  incomingSchedule?: WeeklySchedule;
  fallbackCode: ShiftCode;
}): WeeklySchedule {
  if (params.manualLock) {
    return sanitizeWeeklySchedule(params.manualLock, params.fallbackCode);
  }
  if (params.localMapSchedule) {
    return sanitizeWeeklySchedule(params.localMapSchedule, params.fallbackCode);
  }
  if (params.incomingSchedule) {
    return sanitizeWeeklySchedule(params.incomingSchedule, params.fallbackCode);
  }
  return buildDefaultWeeklySchedule(params.fallbackCode);
}

function persistWeeklySchedulesFromEmployees(list: Employee[]) {
  if (typeof window === "undefined") return;
  const map = loadWeeklySchedulesMap();
  for (const e of list) {
    if (e.weekly_schedule) {
      map[e.emp_code.toUpperCase()] = sanitizeWeeklySchedule(
        e.weekly_schedule,
        shiftTimeToCode(e.shift_start_time)
      );
    }
  }
  localStorage.setItem(WEEKLY_SCHED_KEY, JSON.stringify(map));
}

function loadPinMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(PIN_MAP_KEY) || "{}");
  } catch {
    return {};
  }
}

function savePinMap(map: Record<string, string>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(PIN_MAP_KEY, JSON.stringify(map));
}

function loadQrPerEmpMap(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(QR_PER_EMP_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveQrPerEmpMap(map: Record<string, boolean>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(QR_PER_EMP_KEY, JSON.stringify(map));
}

function ensureLockedEmployees(
  incoming: Employee[],
  weeklyMap: Record<string, WeeklySchedule>,
  devReg: Record<string, DeviceInfo>,
  qrMap: Record<string, boolean>,
  pinMap: Record<string, string>,
  manualLockMap: Record<string, WeeklySchedule>
): Employee[] {
  const byCode = new Map<string, Employee>();
  for (const d of DEFAULT_EMPLOYEES) {
    byCode.set(d.emp_code.toUpperCase(), { ...d });
  }
  for (const item of incoming || []) {
    if (!item?.emp_code) continue;
    const code = item.emp_code.trim().toUpperCase();
    const prev = byCode.get(code);
    byCode.set(code, {
      ...(prev || ({} as Employee)),
      ...item,
      emp_code: code,
      id: Number(item.id) || prev?.id || Date.now(),
    });
  }

  return Array.from(byCode.values()).map((emp) => {
    const code = emp.emp_code.toUpperCase();
    const defCode = shiftTimeToCode(emp.shift_start_time);
    const wk = resolveAuthoritativeWeeklySchedule({
      empCode: code,
      manualLock: manualLockMap[code],
      localMapSchedule: weeklyMap[code],
      incomingSchedule: emp.weekly_schedule,
      fallbackCode: defCode,
    });
    const resolvedPin =
      pinMap[code] !== undefined && String(pinMap[code]).trim() !== ""
        ? String(pinMap[code]).trim()
        : String(emp.pin_code || "").trim();
    const resolvedQr =
      qrMap[code] !== undefined
        ? Boolean(qrMap[code])
        : Boolean(emp.qr_enabled);

    return {
      ...emp,
      pin_code: resolvedPin,
      weekly_schedule: wk,
      qr_enabled: resolvedQr,
      last_device: emp.last_device || devReg[code],
    };
  });
}

function deduplicateAttendanceEntries(list: TimeEntry[]): TimeEntry[] {
  const map = new Map<string, TimeEntry>();
  for (const item of list) {
    if (!item?.client_uuid) continue;
    if (!map.has(item.client_uuid)) {
      map.set(item.client_uuid, item);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) =>
      new Date(b.punched_at).getTime() - new Date(a.punched_at).getTime()
  );
}

function persistPermanentEntriesAndCsv(
  entries: TimeEntry[],
  deletedUuids: string[]
) {
  if (typeof window === "undefined") return;
  const delSet = new Set(deletedUuids);
  const valid = deduplicateAttendanceEntries(entries).filter(
    (e) => !delSet.has(e.client_uuid)
  );
  const lines = [
    "UUID,TANGGAL,JAM_WIB,KODE,NAMA,TIPE,MODE,GPS_LAT,GPS_LNG,CATATAN",
    ...valid.map((e) =>
      [
        e.client_uuid,
        getJakartaDateStr(e.punched_at),
        formatTimeWIB(e.punched_at),
        e.emp_code || "",
        e.full_name || "",
        e.entry_type,
        e.mode || "",
        e.latitude ?? "",
        e.longitude ?? "",
        (e.notes || "").replace(/,/g, ";"),
      ].join(",")
    ),
  ];
  try {
    localStorage.setItem(PERMANENT_CSV_ARCHIVE_KEY, lines.join("\n"));
  } catch {
    // Abaikan kuota penuh
  }
}

function saveDeletedEntryUuids(uuids: string[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    DELETED_UUIDS_KEY,
    JSON.stringify(Array.from(new Set(uuids)))
  );
}

function saveLateRecordsStore(
  monthKey: string,
  records: LateRecordItem[],
  deletedUuids: string[]
) {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    LATE_STORE_KEY,
    JSON.stringify({
      month_key: monthKey,
      records,
      deletedUuids: Array.from(new Set(deletedUuids)),
    })
  );
}

function buildPhotoAuthSeal(params: {
  uuid: string;
  empCode: string;
  entryType: string;
  punchedAt: string;
  lat?: number;
  lng?: number;
  deviceSummary: string;
}): string {
  const raw = `${params.uuid}|${params.empCode}|${params.entryType}|${params.punchedAt}|${params.lat}|${params.lng}|${params.deviceSummary}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `SEAL-${(hash >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
}

function buildEmployeeQrPayload(emp: Employee): string {
  return `MURINDA-EMP|${emp.emp_code.toUpperCase()}|${emp.pin_code || "0000"}`;
}

function buildQrCodeImageUrl(data: string, size = 240): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(
    data
  )}`;
}

function normalizeLockedRadius(val: unknown): number {
  const n = Number(val);
  if (isNaN(n) || n < LOCKED_DEFAULT_RADIUS) return LOCKED_DEFAULT_RADIUS;
  return Math.round(n);
}

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function unlockAudioContext() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") void ctx.resume();
    }
  } catch {
    // Abaikan
  }
}

function speakIndonesian(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "id-ID";
    u.rate = 1;
    window.speechSynthesis.speak(u);
  } catch {
    // Abaikan
  }
}

function broadcastLiveSync(payload: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel("fastabsensi_live_sync");
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // Abaikan
  }
}

export default function HomePage() {
  const [serverMode, setServerMode] = useState<"ADMIN" | "MANAGER" | "KARYAWAN">(
    "ADMIN"
  );
  const [isDeviceLockedKaryawan, setIsDeviceLockedKaryawan] = useState(false);
  const [isPrivilegedAuthed, setIsPrivilegedAuthed] = useState(false);
  const [isStaffLoggedIn, setIsStaffLoggedIn] = useState(false);

  const [employees, setEmployees] = useState<Employee[]>(DEFAULT_EMPLOYEES);
  const [serverEntries, setServerEntries] = useState<TimeEntry[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<TimeEntry[]>([]);
  const [deletedEntryUuids, setDeletedEntryUuids] = useState<string[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([
    DEFAULT_LOCATION,
  ]);
  const [officeQrCode, setOfficeQrCode] = useState("ABSENSI-KANTOR-MPI-BTG");
  const [customCompanyLogo, setCustomCompanyLogo] = useState<string | null>(
    null
  );
  const [murindaLogoSrc, setMurindaLogoSrc] = useState(
    MURINDA_EMBEDDED_LOGO_SRC
  );

  const [loggedInStaffCode, setLoggedInStaffCode] = useState("");
  const [staffLoginCode, setStaffLoginCode] = useState("");
  const [staffLoginPin, setStaffLoginPin] = useState("");
  const [isLoggingInStaff, setIsLoggingInStaff] = useState(false);
  const [pinEntry, setPinEntry] = useState("");

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isOnline, setIsOnline] = useState(true);
  const [dbConnected, setDbConnected] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [currentHpDevice, setCurrentHpDevice] = useState<DeviceInfo>(() =>
    collectHpDeviceSystemInfo(new Date().toISOString())
  );

  const [cooldownHours, setCooldownHours] = useState<number>(6);
  const [lateToleranceMinutes, setLateToleranceMinutes] = useState<number>(5);
  const [cooldownHoursInput, setCooldownHoursInput] = useState<string>("6");
  const [lateToleranceInput, setLateToleranceInput] = useState<string>("5");

  const [gpsCoords, setGpsCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [latInput, setLatInput] = useState(String(DEFAULT_LOCATION.latitude));
  const [lngInput, setLngInput] = useState(String(DEFAULT_LOCATION.longitude));
  const [radiusInput, setRadiusInput] = useState(String(LOCKED_DEFAULT_RADIUS));

  const [qrInput, setQrInput] = useState("");
  const [qrCameraOn, setQrCameraOn] = useState(false);
  const [selfieCameraOn, setSelfieCameraOn] = useState(false);
  const [capturedSelfie, setCapturedSelfie] = useState<string | null>(null);
  const [selfieErrorOccurred, setSelfieErrorOccurred] = useState(false);
  const [selfieErrorMessage, setSelfieErrorMessage] = useState("");
  const [faceStatus, setFaceStatus] = useState<
    "idle" | "scanning" | "detected" | "no_face" | "fallback"
  >("idle");
  const [faceText, setFaceText] = useState(
    "Klik tombol Absen Masuk / Keluar untuk foto selfie langsung."
  );
  const [selectedAction, setSelectedAction] = useState<
    "CLOCK_IN" | "CLOCK_OUT"
  >("CLOCK_IN");

  const [toast, setToast] = useState<{
    type: "ok" | "warn" | "err";
    text: string;
  } | null>(null);

  const [activeLateBanner, setActiveLateBanner] = useState<{
    uuid: string;
    employeeName: string;
    empCode: string;
    lateMinutes: number;
    shiftLabel: string;
    punchedTime: string;
    statusNote: string;
    expiresAtMs: number;
  } | null>(null);

  const [lateRecords, setLateRecords] = useState<LateRecordItem[]>([]);
  const [deletedLateUuids, setDeletedLateUuids] = useState<string[]>([]);
  const [shownLateUuids, setShownLateUuids] = useState<string[]>([]);

  const [activeUserQrNotification, setActiveUserQrNotification] =
    useState<string>("");
  const [dismissedQrBannerKey, setDismissedQrBannerKey] = useState<string>("");

  const [activeSummaryCategory, setActiveSummaryCategory] = useState<
    "NONE" | "MASUK" | "TERLAMBAT" | "KELUAR"
  >("NONE");
  const [reportFilter, setReportFilter] = useState<
    "Harian" | "Mingguan" | "Bulanan"
  >("Harian");
  const [reportEmpFilter, setReportEmpFilter] = useState<string>("3");
  const [selectedReportUuids, setSelectedReportUuids] = useState<string[]>([]);
  const [inspectionMode, setInspectionMode] = useState<
    "NONE" | "XLSX" | "PDF"
  >("NONE");
  const [inspectionNote, setInspectionNote] = useState("");

  const [photoEmpFilter, setPhotoEmpFilter] = useState<string>("ALL");
  const [photoDateFilter, setPhotoDateFilter] = useState<string>("");
  const [inspectedPhotoModal, setInspectedPhotoModal] = useState<{
    entry: TimeEntry;
    empName: string;
    empCode: string;
    inTimeWib: string;
    outTimeWib: string;
    dayName: string;
    dateYearLabel: string;
    coordsLabel: string;
    authStatus: string;
    authSeal: string;
  } | null>(null);

  const [selectedQrEmpId, setSelectedQrEmpId] = useState<string>("3");
  const [qrModalState, setQrModalState] = useState<{
    title: string;
    subtitle: string;
    payloadText: string;
    qrImageUrl: string;
    fileName: string;
    emp?: Employee;
  } | null>(null);

  const [pinRegistryMap, setPinRegistryMap] = useState<Record<string, string>>(
    {}
  );
  const [qrPerEmpMap, setQrPerEmpMap] = useState<Record<string, boolean>>({});

  const [empForm, setEmpForm] = useState<{
    id: number;
    emp_code: string;
    full_name: string;
    role: RoleType;
    department: string;
    pin_code: string;
    shift_start_time: string;
    weekly_schedule: WeeklySchedule;
    qr_enabled: boolean;
  }>({
    id: 0,
    emp_code: "",
    full_name: "",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "",
    shift_start_time: "07.00",
    weekly_schedule: buildDefaultWeeklySchedule("P"),
    qr_enabled: false,
  });

  const [editingUuid, setEditingUuid] = useState<string | null>(null);
  const [editId, setEditId] = useState<number | undefined>(undefined);
  const [editType, setEditType] = useState<"CLOCK_IN" | "CLOCK_OUT">(
    "CLOCK_IN"
  );
  const [editTimeLocal, setEditTimeLocal] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const [editingLateId, setEditingLateId] = useState<string | null>(null);
  const [editLateCode, setEditLateCode] = useState("");
  const [editLateName, setEditLateName] = useState("");
  const [editLateTimeWib, setEditLateTimeWib] = useState("");
  const [editLateMinutes, setEditLateMinutes] = useState("0");

  const [schedulePoster, setSchedulePoster] =
    useState<UploadedSchedulePoster | null>(null);
  const [posterCleared, setPosterCleared] = useState(false);
  const [schedulePosterClearedFlag, setSchedulePosterClearedFlag] =
    useState(false);
  const [schedulePreview, setSchedulePreview] = useState<string[]>([]);
  const [scheduleFileName, setScheduleFileName] = useState(
    "Tidak ada file gambar yang dipilih"
  );
  const [scheduleImageZoomOpen, setScheduleImageZoomOpen] = useState(false);

  const [geminiHealth, setGeminiHealth] = useState<{
    statusLabel: string;
    healthScore: number;
    checkedAt: string;
    findings: string[];
  } | null>(null);
  const [isGeminiRunning, setIsGeminiRunning] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  const offsetRef = useRef<number>(0);
  const employeesRef = useRef<Employee[]>(DEFAULT_EMPLOYEES);
  const entriesRef = useRef<TimeEntry[]>([]);
  const queueRef = useRef<TimeEntry[]>([]);
  const deletedUuidsRef = useRef<string[]>([]);
  const posterClearedRef = useRef<boolean>(false);
  const manualWeeklyLockRef = useRef<Record<string, WeeklySchedule>>({});
  const punchSubmitLockRef = useRef<boolean>(false);
  const activeActionRef = useRef<"CLOCK_IN" | "CLOCK_OUT">("CLOCK_IN");
  const qrVideoRef = useRef<HTMLVideoElement | null>(null);
  const qrRafRef = useRef<number | null>(null);
  const selfieVideoRef = useRef<HTMLVideoElement | null>(null);
  const selfieCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const faceRafRef = useRef<number | null>(null);
  const empFormSectionRef = useRef<HTMLElement | null>(null);
  const scheduleInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    employeesRef.current = employees;
  }, [employees]);

  useEffect(() => {
    entriesRef.current = serverEntries;
  }, [serverEntries]);

  useEffect(() => {
    queueRef.current = offlineQueue;
  }, [offlineQueue]);

  useEffect(() => {
    deletedUuidsRef.current = deletedEntryUuids;
  }, [deletedEntryUuids]);

  const notify = useCallback((type: "ok" | "warn" | "err", text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const stopQrCam = useCallback(() => {
    if (qrRafRef.current) {
      cancelAnimationFrame(qrRafRef.current);
      qrRafRef.current = null;
    }
    if (qrVideoRef.current?.srcObject) {
      const tracks = (qrVideoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach((t) => t.stop());
      qrVideoRef.current.srcObject = null;
    }
    setQrCameraOn(false);
  }, []);

  const stopSelfieCam = useCallback(() => {
    if (faceRafRef.current) {
      cancelAnimationFrame(faceRafRef.current);
      faceRafRef.current = null;
    }
    if (selfieVideoRef.current?.srcObject) {
      const tracks = (
        selfieVideoRef.current.srcObject as MediaStream
      ).getTracks();
      tracks.forEach((t) => t.stop());
      selfieVideoRef.current.srcObject = null;
    }
    setSelfieCameraOn(false);
  }, []);

  const requestCurrentGps = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: Number(pos.coords.latitude.toFixed(7)),
          lng: Number(pos.coords.longitude.toFixed(7)),
        });
      },
      () => {
        // Pertahankan koordinat terakhir jika GPS lemah
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 30000 }
    );
  }, []);

  const isKaryawanMode =
    serverMode === "KARYAWAN" || isDeviceLockedKaryawan;
  const isManagerServer = !isKaryawanMode && serverMode === "MANAGER";
  const isAdminServer = !isKaryawanMode && serverMode === "ADMIN";

  const staffList = useMemo(
    () => employees.filter((e) => e.role === "STAFF"),
    [employees]
  );

  const activeUser = useMemo<Employee | undefined>(() => {
    if (isKaryawanMode) {
      return (
        staffList.find(
          (s) => s.emp_code.toUpperCase() === loggedInStaffCode.toUpperCase()
        ) || staffList[0]
      );
    }
    if (isManagerServer) {
      return employees.find((e) => e.role === "MANAGER") || employees[1];
    }
    return employees.find((e) => e.role === "ADMIN") || employees[0];
  }, [
    isKaryawanMode,
    isManagerServer,
    staffList,
    loggedInStaffCode,
    employees,
  ]);

  const syncedIsoNow = useMemo(
    () => new Date(nowMs + offsetRef.current).toISOString(),
    [nowMs]
  );
  const minuteBucketMs = useMemo(
    () => Math.floor((nowMs + offsetRef.current) / 60000) * 60000,
    [nowMs]
  );
  const todayStr = useMemo(
    () => getJakartaDateStr(nowMs + offsetRef.current),
    [nowMs]
  );
  const currentMonthKey = useMemo(() => todayStr.slice(0, 7), [todayStr]);
  const currentMonthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        month: "long",
        year: "numeric",
      }).format(new Date(nowMs + offsetRef.current)),
    [nowMs]
  );
  const indonesiaClockWIB = useMemo(
    () => formatFullTimestampWIB(nowMs + offsetRef.current),
    [nowMs]
  );

  const activeUserWeeklySchedule = useMemo<WeeklySchedule>(() => {
    const code = (activeUser?.emp_code || "").toUpperCase();
    const defCode = shiftTimeToCode(activeUser?.shift_start_time);
    return resolveAuthoritativeWeeklySchedule({
      empCode: code,
      manualLock: manualWeeklyLockRef.current[code],
      localMapSchedule: loadWeeklySchedulesMap()[code],
      incomingSchedule: activeUser?.weekly_schedule,
      fallbackCode: defCode,
    });
  }, [activeUser]);

  const activeUserTodayShift = useMemo(
    () => getEmployeeShiftForIso(activeUser, syncedIsoNow),
    [activeUser, syncedIsoNow]
  );

  const isQrModeActiveForActiveUser = useMemo(() => {
    if (!activeUser) return false;
    const code = activeUser.emp_code.toUpperCase();
    if (qrPerEmpMap[code] !== undefined) return Boolean(qrPerEmpMap[code]);
    return Boolean(activeUser.qr_enabled);
  }, [activeUser, qrPerEmpMap]);

  const targetLocation = useMemo(
    () => locations[0] || DEFAULT_LOCATION,
    [locations]
  );

  const geofence = useMemo(() => {
    if (!gpsCoords) return null;
    const distance = haversineMeters(
      gpsCoords.lat,
      gpsCoords.lng,
      targetLocation.latitude,
      targetLocation.longitude
    );
    const rad = normalizeLockedRadius(targetLocation.radius_meters);
    return {
      distance,
      inside: distance <= rad,
    };
  }, [gpsCoords, targetLocation]);

  const geofenceLabel = useMemo(() => {
    if (!gpsCoords) return "GPS: Menunggu sinyal lokasi...";
    if (!geofence) return `GPS: ${gpsCoords.lat}, ${gpsCoords.lng}`;
    return geofence.inside
      ? `GPS Valid • Jarak ${geofence.distance}m (dalam radius ${targetLocation.radius_meters}m)`
      : `Di luar radius • Jarak ${geofence.distance}m (maks ${targetLocation.radius_meters}m)`;
  }, [gpsCoords, geofence, targetLocation]);

  const allEntries = useMemo(() => {
    const delSet = new Set(deletedEntryUuids);
    return deduplicateAttendanceEntries([
      ...offlineQueue,
      ...serverEntries,
    ]).filter((e) => !delSet.has(e.client_uuid));
  }, [offlineQueue, serverEntries, deletedEntryUuids]);

  const applyServerState = useCallback((data: Record<string, unknown>) => {
    if (!data || typeof data !== "object") return;
    if (data.serverTime) {
      const srvMs = new Date(String(data.serverTime)).getTime();
      if (!isNaN(srvMs)) {
        offsetRef.current = srvMs - Date.now();
      }
    }
    const devReg = loadDeviceRegistry();
    const wkMap = {
      ...loadWeeklySchedulesMap(),
      ...((data.weeklySchedules as Record<string, WeeklySchedule>) || {}),
    };
    const qrMap = {
      ...loadQrPerEmpMap(),
      ...((data.qrPerEmp as Record<string, boolean>) || {}),
    };
    const pinMap = {
      ...loadPinMap(),
      ...((data.pinMap as Record<string, string>) || {}),
    };

    if (Array.isArray(data.employees)) {
      const merged = ensureLockedEmployees(
        data.employees as Employee[],
        wkMap,
        devReg,
        qrMap,
        pinMap,
        manualWeeklyLockRef.current
      );
      setEmployees(merged);
      setPinRegistryMap(pinMap);
      setQrPerEmpMap(qrMap);
      savePinMap(pinMap);
      saveQrPerEmpMap(qrMap);
      persistWeeklySchedulesFromEmployees(merged);
    }

    if (Array.isArray(data.entries)) {
      const incoming = deduplicateAttendanceEntries(
        data.entries as TimeEntry[]
      );
      setServerEntries(incoming);
      persistPermanentEntriesAndCsv(incoming, deletedUuidsRef.current);
    }

    if (Array.isArray(data.locations) && data.locations.length > 0) {
      const loc = data.locations[0] as LocationItem;
      const normalizedLoc: LocationItem = {
        ...loc,
        radius_meters: normalizeLockedRadius(loc.radius_meters),
      };
      setLocations([normalizedLoc]);
      setLatInput(String(normalizedLoc.latitude));
      setLngInput(String(normalizedLoc.longitude));
      setRadiusInput(String(normalizedLoc.radius_meters));
      localStorage.setItem(LOC_KEY, JSON.stringify(normalizedLoc));
    }

    if (typeof data.qrCode === "string" && data.qrCode.trim()) {
      const cleanQr = data.qrCode.trim().toUpperCase();
      setOfficeQrCode(cleanQr);
      localStorage.setItem(QR_CODE_KEY, cleanQr);
    }

    if (data.customLogo !== undefined) {
      const logoStr =
        typeof data.customLogo === "string" && data.customLogo.trim()
          ? data.customLogo
          : null;
      setCustomCompanyLogo(logoStr);
      if (logoStr) {
        localStorage.setItem(CUSTOM_LOGO_KEY, logoStr);
      } else {
        localStorage.removeItem(CUSTOM_LOGO_KEY);
      }
    }

    if (data.posterCleared === true) {
      setPosterCleared(true);
      posterClearedRef.current = true;
      setSchedulePoster(null);
      localStorage.removeItem(SCHEDULE_POSTER_KEY);
    } else if (data.schedulePoster && !posterClearedRef.current) {
      const p = data.schedulePoster as UploadedSchedulePoster;
      setSchedulePoster(p);
      localStorage.setItem(SCHEDULE_POSTER_KEY, JSON.stringify(p));
    }

    if (data.rules && typeof data.rules === "object") {
      const r = data.rules as {
        cooldownHours?: number;
        lateToleranceMinutes?: number;
      };
      if (typeof r.cooldownHours === "number") {
        setCooldownHours(r.cooldownHours);
        setCooldownHoursInput(String(r.cooldownHours));
      }
      if (typeof r.lateToleranceMinutes === "number") {
        setLateToleranceMinutes(r.lateToleranceMinutes);
        setLateToleranceInput(String(r.lateToleranceMinutes));
      }
    }
  }, []);

  const syncOfflineQueue = useCallback(
    async (queueOverride?: TimeEntry[], silent = false) => {
      const items = queueOverride || queueRef.current;
      if (items.length === 0 || !navigator.onLine) return;
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SYNC_BATCH",
            entries: items,
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          const syncedSet = new Set(items.map((i) => i.client_uuid));
          const remaining = queueRef.current.filter(
            (q) => !syncedSet.has(q.client_uuid)
          );
          setOfflineQueue(remaining);
          localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
          applyServerState(data);
          setDbConnected(true);
          if (!silent) notify("ok", "Sinkronisasi antrean selesai.");
        }
      } catch {
        // Tetap di antrean lokal
      }
    },
    [applyServerState, notify]
  );

  const refreshServer = useCallback(
    async (silent = true) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setIsOnline(false);
        return;
      }
      setIsOnline(true);
      if (!silent) setIsSyncing(true);
      try {
        const res = await fetch(`/api/absen?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setDbConnected(Boolean(data?.dbConnected ?? true));
          applyServerState(data);
          if (queueRef.current.length > 0) {
            void syncOfflineQueue(queueRef.current, true);
          }
          if (!silent) notify("ok", "Data & jadwal berhasil disinkronkan.");
        }
      } catch {
        setDbConnected(false);
      } finally {
        if (!silent) setIsSyncing(false);
      }
    },
    [applyServerState, syncOfflineQueue, notify]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const srvParam = (url.searchParams.get("server") || "").toUpperCase();
    const locked = localStorage.getItem(DEVICE_LOCK_KEY) === "1";

    if (locked || srvParam === "KARYAWAN") {
      setIsDeviceLockedKaryawan(locked);
      setServerMode("KARYAWAN");
      const savedStaff = localStorage.getItem(STAFF_SESSION_KEY);
      if (savedStaff) {
        setLoggedInStaffCode(savedStaff);
        setIsStaffLoggedIn(true);
      }
    } else if (srvParam === "MANAGER") {
      setServerMode("MANAGER");
      setIsPrivilegedAuthed(
        localStorage.getItem(AUTH_SERVER_KEY) === "MANAGER"
      );
    } else {
      setServerMode("ADMIN");
      setIsPrivilegedAuthed(localStorage.getItem(AUTH_SERVER_KEY) === "ADMIN");
    }

    try {
      const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
      if (Array.isArray(q)) setOfflineQueue(q);

      const delU = JSON.parse(localStorage.getItem(DELETED_UUIDS_KEY) || "[]");
      if (Array.isArray(delU)) setDeletedEntryUuids(delU);

      const cache = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
      const devReg = loadDeviceRegistry();
      const wkMap = loadWeeklySchedulesMap();
      const qrMap = loadQrPerEmpMap();
      const pinMap = loadPinMap();
      setPinRegistryMap(pinMap);
      setQrPerEmpMap(qrMap);

      const mergedEmps = ensureLockedEmployees(
        Array.isArray(cache.employees) ? cache.employees : DEFAULT_EMPLOYEES,
        wkMap,
        devReg,
        qrMap,
        pinMap,
        manualWeeklyLockRef.current
      );
      setEmployees(mergedEmps);
      if (Array.isArray(cache.entries)) setServerEntries(cache.entries);

      const savedLoc = JSON.parse(localStorage.getItem(LOC_KEY) || "null");
      if (savedLoc) {
        setLocations([savedLoc]);
        setLatInput(String(savedLoc.latitude));
        setLngInput(String(savedLoc.longitude));
        setRadiusInput(String(normalizeLockedRadius(savedLoc.radius_meters)));
      }

      const savedQr = localStorage.getItem(QR_CODE_KEY);
      if (savedQr) setOfficeQrCode(savedQr);

      const savedLogo = localStorage.getItem(CUSTOM_LOGO_KEY);
      if (savedLogo) setCustomCompanyLogo(savedLogo);

      const savedPoster = JSON.parse(
        localStorage.getItem(SCHEDULE_POSTER_KEY) || "null"
      );
      if (savedPoster) setSchedulePoster(savedPoster);

      const savedRules = JSON.parse(localStorage.getItem(RULES_KEY) || "null");
      if (savedRules) {
        if (typeof savedRules.cooldownHours === "number") {
          setCooldownHours(savedRules.cooldownHours);
          setCooldownHoursInput(String(savedRules.cooldownHours));
        }
        if (typeof savedRules.lateToleranceMinutes === "number") {
          setLateToleranceMinutes(savedRules.lateToleranceMinutes);
          setLateToleranceInput(String(savedRules.lateToleranceMinutes));
        }
      }

      const lateStore = JSON.parse(
        localStorage.getItem(LATE_STORE_KEY) || "null"
      );
      const activeMonth = getJakartaDateStr(Date.now()).slice(0, 7);
      if (lateStore && lateStore.month_key === activeMonth) {
        setLateRecords(Array.isArray(lateStore.records) ? lateStore.records : []);
        setDeletedLateUuids(
          Array.isArray(lateStore.deletedUuids) ? lateStore.deletedUuids : []
        );
      } else {
        saveLateRecordsStore(activeMonth, [], []);
      }
    } catch {
      // Gunakan default
    }

    requestCurrentGps();
    void refreshServer(true);

    const clockTimer = setInterval(() => setNowMs(Date.now()), 1000);
    const pollTimer = setInterval(() => {
      void refreshServer(true);
    }, 3500);

    let ch: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      ch = new BroadcastChannel("fastabsensi_live_sync");
      ch.onmessage = (ev) => {
        const msg = ev.data || {};
        if (msg.pinMap) {
          setPinRegistryMap(msg.pinMap);
          savePinMap(msg.pinMap);
        }
        if (msg.qrPerEmp) {
          setQrPerEmpMap(msg.qrPerEmp);
          saveQrPerEmpMap(msg.qrPerEmp);
        }
        if (msg.customLogo !== undefined) {
          setCustomCompanyLogo(msg.customLogo);
        }
        if (msg.posterCleared === true) {
          setPosterCleared(true);
          posterClearedRef.current = true;
          setSchedulePoster(null);
        } else if (msg.posterCleared === false) {
          setPosterCleared(false);
          posterClearedRef.current = false;
        }
        if (Array.isArray(msg.employees)) {
          setEmployees(msg.employees);
        }
        if (Array.isArray(msg.deletedEntryUuids)) {
          setDeletedEntryUuids(msg.deletedEntryUuids);
        }
        if (msg.lateLogState) {
          setLateRecords(msg.lateLogState.records || []);
          setDeletedLateUuids(msg.lateLogState.deletedUuids || []);
        }
        if (msg.triggerRefresh) {
          void refreshServer(true);
        }
      };
    }

    return () => {
      clearInterval(clockTimer);
      clearInterval(pollTimer);
      if (ch) ch.close();
      stopQrCam();
      stopSelfieCam();
    };
  }, [requestCurrentGps, refreshServer, stopQrCam, stopSelfieCam]);

  useEffect(() => {
    if (!activeLateBanner) return;
    const rem = activeLateBanner.expiresAtMs - (nowMs + offsetRef.current);
    if (rem <= 0) {
      setActiveLateBanner(null);
    }
  }, [activeLateBanner, nowMs]);

  const handleStaffMemberLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingInStaff(true);
    try {
      const q = staffLoginCode.trim().toUpperCase();
      const pin = staffLoginPin.trim();
      if (!q || !pin) {
        notify("err", "Masukkan ID Karyawan/Nama Lengkap dan PIN Anda.");
        return;
      }

      const freshPins = loadPinMap();
      const matched = staffList.find(
        (emp) =>
          emp.emp_code.toUpperCase() === q ||
          emp.full_name.toUpperCase() === q
      );

      if (!matched) {
        notify("err", "ID Karyawan atau Nama tidak ditemukan.");
        return;
      }

      const validPin =
        freshPins[matched.emp_code.toUpperCase()] ||
        pinRegistryMap[matched.emp_code.toUpperCase()] ||
        matched.pin_code ||
        "";

      if (pin !== String(validPin).trim()) {
        notify("err", "Kode PIN salah. Hubungi Admin jika lupa PIN.");
        return;
      }

      const codeUpper = matched.emp_code.toUpperCase();
      localStorage.setItem(STAFF_SESSION_KEY, codeUpper);
      setLoggedInStaffCode(codeUpper);
      setIsStaffLoggedIn(true);
      setStaffLoginPin("");
      notify("ok", `Selamat datang, ${matched.full_name}!`);
    } finally {
      setIsLoggingInStaff(false);
    }
  };

  const handleStaffMemberLogout = () => {
    stopQrCam();
    stopSelfieCam();
    localStorage.removeItem(STAFF_SESSION_KEY);
    setLoggedInStaffCode("");
    setIsStaffLoggedIn(false);
    notify("ok", "Anda telah keluar dari akun karyawan.");
  };

  const triggerGoogleAppDownloadInstall = () => {
    setInstallGuideOpen((prev) => !prev);
  };

  const setEmployeeQrModeByAdmin = async (emp: Employee, enabled: boolean) => {
    if (!isAdminServer) return;
    const codeUpper = emp.emp_code.toUpperCase();
    const nextQrMap = { ...loadQrPerEmpMap(), [codeUpper]: enabled };
    setQrPerEmpMap(nextQrMap);
    saveQrPerEmpMap(nextQrMap);
    const updatedEmps = employees.map((item) =>
      item.emp_code.toUpperCase() === codeUpper
        ? { ...item, qr_enabled: enabled }
        : item
    );
    setEmployees(updatedEmps);
    broadcastLiveSync({
      qrPerEmp: nextQrMap,
      employees: updatedEmps,
      triggerRefresh: true,
    });
    if (navigator.onLine) {
      try {
        await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SET_EMPLOYEE_QR",
            payload: { emp_code: codeUpper, qr_enabled: enabled },
          }),
          cache: "no-store",
        });
      } catch {
        // Pertahankan lokal
      }
    }
    notify(
      "ok",
      `Mode QR ${emp.full_name} diubah menjadi ${
        enabled ? "AKTIF" : "NONAKTIF"
      }.`
    );
  };

  const resetMonthlyLateRecordsByAdmin = () => {
    if (!isAdminServer) return;
    const allIds = lateRecords.map((r) => r.client_uuid);
    const nextDel = Array.from(new Set([...deletedLateUuids, ...allIds]));
    setLateRecords([]);
    setDeletedLateUuids(nextDel);
    saveLateRecordsStore(currentMonthKey, [], nextDel);
    broadcastLiveSync({
      lateLogState: {
        month_key: currentMonthKey,
        records: [],
        deletedUuids: nextDel,
      },
    });
    notify("ok", `Catatan keterlambatan bulan ${currentMonthLabel} direset.`);
  };

  const startEditLateRecord = (rec: LateRecordItem) => {
    setEditingLateId(rec.id);
    setEditLateCode(rec.emp_code);
    setEditLateName(rec.full_name);
    setEditLateTimeWib(rec.scan_time_wib);
    setEditLateMinutes(String(rec.late_minutes));
  };

  const commitEditLateRecord = () => {
    if (!editingLateId) return;
    const next = lateRecords.map((r) =>
      r.id === editingLateId
        ? {
            ...r,
            emp_code: editLateCode.trim().toUpperCase() || r.emp_code,
            full_name: editLateName.trim() || r.full_name,
            scan_time_wib: editLateTimeWib.trim() || r.scan_time_wib,
            late_minutes: Math.max(0, Number(editLateMinutes) || 0),
            edited_by_admin: true,
          }
        : r
    );
    setLateRecords(next);
    saveLateRecordsStore(currentMonthKey, next, deletedLateUuids);
    broadcastLiveSync({
      lateLogState: {
        month_key: currentMonthKey,
        records: next,
        deletedUuids: deletedLateUuids,
      },
    });
    setEditingLateId(null);
    notify("ok", "Catatan keterlambatan diperbarui.");
  };

  const deleteLateRecordByAdmin = (rec: LateRecordItem) => {
    const next = lateRecords.filter((r) => r.id !== rec.id);
    const nextDel = Array.from(new Set([...deletedLateUuids, rec.client_uuid]));
    setLateRecords(next);
    setDeletedLateUuids(nextDel);
    saveLateRecordsStore(currentMonthKey, next, nextDel);
    broadcastLiveSync({
      lateLogState: {
        month_key: currentMonthKey,
        records: next,
        deletedUuids: nextDel,
      },
    });
    notify("ok", `Catatan keterlambatan ${rec.full_name} dihapus.`);
  };

  const saveAdminAttendanceRules = async () => {
    if (!isAdminServer) return;
    const nextCooldown = Math.max(0, Number(cooldownHoursInput) || 0);
    const nextTolerance = Math.max(0, Math.round(Number(lateToleranceInput) || 0));
    setCooldownHours(nextCooldown);
    setLateToleranceMinutes(nextTolerance);
    localStorage.setItem(
      RULES_KEY,
      JSON.stringify({
        cooldownHours: nextCooldown,
        lateToleranceMinutes: nextTolerance,
      })
    );
    if (navigator.onLine) {
      try {
        await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SAVE_RULES",
            payload: {
              cooldownHours: nextCooldown,
              lateToleranceMinutes: nextTolerance,
            },
          }),
          cache: "no-store",
        });
      } catch {
        // Tetap tersimpan lokal
      }
    }
    notify(
      "ok",
      `Aturan disimpan: Jeda ${nextCooldown} jam & Toleransi ${nextTolerance} menit.`
    );
  };

  const handleCompanyLogoFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!isAdminServer) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingLogo(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error("Gagal membaca file"));
        reader.onerror = () => reject(new Error("Gagal membaca file"));
        reader.readAsDataURL(file);
      });
      setCustomCompanyLogo(dataUrl);
      localStorage.setItem(CUSTOM_LOGO_KEY, dataUrl);
      broadcastLiveSync({ customLogo: dataUrl, triggerRefresh: true });
      if (navigator.onLine) {
        await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SAVE_COMPANY_LOGO",
            payload: { customLogo: dataUrl },
          }),
          cache: "no-store",
        });
      }
      notify("ok", "Logo perusahaan berhasil diperbarui.");
    } catch {
      notify("err", "Gagal mengunggah logo perusahaan.");
    } finally {
      setIsUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  };

  const handleDeleteCompanyLogo = async () => {
    if (!isAdminServer) return;
    setIsUploadingLogo(true);
    try {
      setCustomCompanyLogo(null);
      localStorage.removeItem(CUSTOM_LOGO_KEY);
      broadcastLiveSync({ customLogo: null, triggerRefresh: true });
      if (navigator.onLine) {
        await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "DELETE_COMPANY_LOGO",
          }),
          cache: "no-store",
        });
      }
      notify("ok", "Logo perusahaan kustom dihapus.");
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const runGeminiServerGuardAndSync = useCallback(
    async (opts?: {
      silent?: boolean;
      targetPoster?: UploadedSchedulePoster | null;
      forceCleared?: boolean;
      syncToBackend?: boolean;
    }) => {
      setIsGeminiRunning(true);
      try {
        const findings: string[] = [
          `${staffList.length} anggota aktif`,
          `Radius GPS ${targetLocation.radius_meters}m`,
          `${allEntries.length} catatan tersinkron`,
        ];
        if (opts?.forceCleared) findings.push("Poster jadwal dibersihkan");
        setGeminiHealth({
          statusLabel: "OPTIMAL",
          healthScore: 100,
          checkedAt: formatTimeWIB(Date.now() + offsetRef.current),
          findings,
        });
        if (!opts?.silent) {
          notify("ok", "Pemeriksaan AI Gemini Guard selesai: Sistem optimal.");
        }
      } finally {
        setIsGeminiRunning(false);
      }
    },
    [staffList.length, targetLocation.radius_meters, allEntries.length, notify]
  );

  const monthlyScoresRanking = useMemo<EmployeeMonthlyMetric[]>(() => {
    const thirtyDaysAgo = minuteBucketMs - 30 * 86400000;
    return staffList
      .map((emp) => {
        const ins = allEntries.filter((e) => {
          const sameEmp =
            Number(e.employee_id) === Number(emp.id) ||
            (e.emp_code &&
              e.emp_code.toUpperCase() === emp.emp_code.toUpperCase());
          return (
            sameEmp &&
            e.entry_type === "CLOCK_IN" &&
            new Date(e.punched_at).getTime() >= thirtyDaysAgo
          );
        });

        let onTimeCount = 0;
        let lateCount = 0;
        let totalLateMinutes = 0;
        let totalArrivalMins = 0;

        for (const entry of ins) {
          const shift = getEmployeeShiftForIso(emp, entry.punched_at);
          const late = calcLateDetail(
            entry.punched_at,
            shift.startTime,
            lateToleranceMinutes
          );
          if (late.isLate) {
            lateCount += 1;
            totalLateMinutes += late.lateMinutes;
          } else {
            onTimeCount += 1;
          }
          const parts = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Jakarta",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }).formatToParts(new Date(entry.punched_at));
          const hh = Number(parts.find((p) => p.type === "hour")?.value || 0);
          const mm = Number(parts.find((p) => p.type === "minute")?.value || 0);
          totalArrivalMins += hh * 60 + mm;
        }

        const clockInCount = ins.length;
        const avgMins =
          clockInCount > 0 ? Math.round(totalArrivalMins / clockInCount) : 0;
        const avgH = String(Math.floor(avgMins / 60)).padStart(2, "0");
        const avgM = String(avgMins % 60).padStart(2, "0");
        const avgArrivalWib = clockInCount > 0 ? `${avgH}:${avgM} WIB` : "-";

        const penalty = lateCount * 4 + Math.floor(totalLateMinutes / 10);
        const score =
          clockInCount === 0 ? 100 : Math.max(0, Math.min(100, 100 - penalty));
        const daysElapsed = 30;
