"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";

type RoleType = "ADMIN" | "MANAGER" | "STAFF";
type ServerMode = "ADMIN" | "MANAGER" | "KARYAWAN";
type ShiftCode = "P" | "S" | "M" | "P/M" | "OFF";
type DayKey = "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat" | "Sabtu" | "Minggu";

type WeeklyScheduleMap = Record<DayKey, ShiftCode>;

interface DeviceSystemInfo {
  device_id: string;
  os_platform: string;
  device_model: string;
  browser: string;
  screen_size: string;
  timezone: string;
  summary: string;
  logged_in_at?: string;
}

interface Employee {
  id: number;
  emp_code: string;
  full_name: string;
  role: RoleType;
  department: string;
  pin_code: string;
  shift_start_time?: string;
  weekly_schedule?: WeeklyScheduleMap;
  last_device?: DeviceSystemInfo | null;
}

interface LocationItem {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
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
  latitude?: number | null;
  longitude?: number | null;
  distance_meters?: number | null;
  is_within_geofence?: boolean;
  selfie_data?: string | null;
  face_detected?: boolean;
  auth_seal?: string;
  full_name?: string;
  emp_code?: string;
  device_info?: string;
}

interface ParsedScheduleItem {
  emp_code: string;
  full_name: string;
  shift_code: ShiftCode;
  shift_label: string;
  shift_time: string;
  weekly?: Partial<WeeklyScheduleMap>;
}

interface UploadedSchedulePoster {
  fileName: string;
  uploadedAt: string;
  uploadedBy: string;
  imageDataUrl: string;
  pdfDataUrl?: string;
  summaryRows: ParsedScheduleItem[];
}

interface GeminiServerHealthReport {
  checkedAt: string;
  healthScore: number;
  statusLabel: "PRIMA" | "DIPERBAIKI";
  matchedCount: number;
  syncedEmployeesCount: number;
  cleanedAnomaliesCount: number;
  findings: string[];
  sourceMode: "GEMINI_API" | "GEMINI_GUARD_LOCAL";
}

interface FaceDetectorInstance {
  detect: (
    image: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement
  ) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
}

interface BarcodeDetectorInstance {
  detect: (
    video: HTMLVideoElement
  ) => Promise<Array<{ rawValue?: string; raw_value?: string }>>;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const APP_LOGO_SRC = "/fast-absensi-pro-mfr.png";

const DEFAULT_LAT = -6.9148609;
const DEFAULT_LNG = 109.744683;
const DEFAULT_RADIUS = 2000;
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const LATE_GRACE_MINUTES = 5;

const LOCKED_STAFF_CODES = [
  "AP-SCRTY-MPI.22112026.0001",
  "DDS-SCRTY-MPI.22112026.0002",
  "JRA-SCRTY-MPI.22112026.0003",
  "LJ-SCRTY-MPI.22112026.0004",
] as const;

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
    name: string;
    start: string;
    end: string;
    rangeLabel: string;
    badgeClass: string;
    selectClass: string;
    posterBg: string;
    posterText: string;
    shortLabel: string;
  }
> = {
  P: {
    code: "P",
    name: "Pagi",
    start: "07.00",
    end: "15.00",
    rangeLabel: "07.00 - 15.00",
    badgeClass: "bg-emerald-100 text-emerald-800 border border-emerald-300",
    selectClass: "bg-emerald-50 text-emerald-800 border-emerald-400",
    posterBg: "#DCFCE7",
    posterText: "#15803D",
    shortLabel: "P (07.00)",
  },
  S: {
    code: "S",
    name: "Siang",
    start: "15.00",
    end: "23.00",
    rangeLabel: "15.00 - 23.00",
    badgeClass: "bg-amber-100 text-amber-800 border border-amber-300",
    selectClass: "bg-amber-50 text-amber-800 border-amber-400",
    posterBg: "#FEF3C7",
    posterText: "#B45309",
    shortLabel: "S (15.00)",
  },
  M: {
    code: "M",
    name: "Malam",
    start: "23.00",
    end: "07.00",
    rangeLabel: "23.00 - 07.00",
    badgeClass: "bg-blue-100 text-blue-800 border border-blue-300",
    selectClass: "bg-blue-50 text-blue-800 border-blue-400",
    posterBg: "#DBEAFE",
    posterText: "#1D4ED8",
    shortLabel: "M (23.00)",
  },
  "P/M": {
    code: "P/M",
    name: "Pagi & Malam",
    start: "07.00",
    end: "07.00",
    rangeLabel: "Pagi 07.00-15.00 & Malam 23.00-07.00",
    badgeClass: "bg-purple-100 text-purple-800 border border-purple-300",
    selectClass: "bg-purple-50 text-purple-800 border-purple-400",
    posterBg: "#F3E8FF",
    posterText: "#7E22CE",
    shortLabel: "P/M",
  },
  OFF: {
    code: "OFF",
    name: "Libur",
    start: "OFF",
    end: "OFF",
    rangeLabel: "LIBUR (OFF)",
    badgeClass: "bg-rose-100 text-rose-700 border border-rose-300 font-extrabold",
    selectClass: "bg-rose-50 text-rose-700 border-rose-400 font-extrabold",
    posterBg: "#FEE2E2",
    posterText: "#DC2626",
    shortLabel: "OFF",
  },
};

const SHIFT_OPTIONS = [
  { label: "( P ) Pagi • 07.00 - 15.00", time: "07.00", code: "P" as ShiftCode },
  { label: "( S ) Siang • 15.00 - 23.00", time: "15.00", code: "S" as ShiftCode },
  { label: "( M ) Malam • 23.00 - 07.00", time: "23.00", code: "M" as ShiftCode },
  {
    label: "( P/M ) Pagi 07.00-15.00 & Malam 23.00-07.00",
    time: "P/M",
    code: "P/M" as ShiftCode,
  },
  { label: "( OFF ) Libur", time: "OFF", code: "OFF" as ShiftCode },
];

const CACHE_KEY = "absensi_v12_cache";
const QUEUE_KEY = "absensi_v12_queue";
const QR_CODE_KEY = "absensi_v12_qr";
const LOC_KEY = "absensi_v12_custom_loc";
const WEEKLY_SCHED_KEY = "absensi_v12_weekly_sched";
const SCHEDULE_POSTER_KEY = "absensi_v12_schedule_poster";
const SCHEDULE_CLEARED_KEY = "absensi_v12_poster_cleared";
const DEVICE_LOCK_KEY = "absensi_v12_device_locked_karyawan";
const STAFF_EMP_KEY = "absensi_v12_staff_emp_id";
const STAFF_EMP_CODE_KEY = "absensi_v12_staff_emp_code";
const STAFF_SESSION_KEY = "absensi_v12_staff_logged_in";
const DEVICE_REG_KEY = "absensi_v12_device_registry";
const AUTH_SERVER_KEY = "absensi_v12_auth_server";
const GEMINI_HEALTH_KEY = "absensi_v12_gemini_health";
const LIVE_SYNC_EVENT = "absensi_v12_live_sync_event";

function normalizeShiftCodeToken(raw: unknown): ShiftCode | null {
  const s = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (
    s === "P/M" ||
    s === "PM" ||
    s === "PAGIMALAM" ||
    s === "PAGI&MALAM" ||
    s === "PAGI/MALAM"
  ) {
    return "P/M";
  }
  if (s === "OFF" || s === "LIBUR") return "OFF";
  if (s === "P" || s === "PAGI") return "P";
  if (s === "S" || s === "SIANG") return "S";
  if (s === "M" || s === "MALAM") return "M";
  return null;
}

function buildPhotoAuthSeal(params: {
  uuid: string;
  empCode: string;
  entryType: "CLOCK_IN" | "CLOCK_OUT";
  punchedAt: string;
  lat: number | null | undefined;
  lng: number | null | undefined;
  deviceSummary: string;
}): string {
  const raw = `${params.uuid}|${params.empCode}|${params.entryType}|${params.punchedAt}|${params.lat ?? 0},${params.lng ?? 0}|${params.deviceSummary}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).padStart(8, "0").toUpperCase();
  const partB = (h2 >>> 0).toString(16).padStart(8, "0").toUpperCase();
  return `AUTH-${partA}${partB}`;
}

function formatDayWIB(iso?: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
  });
}

function formatDateYearWIB(iso?: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function collectHpDeviceSystemInfo(loggedInAt?: string): DeviceSystemInfo {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      device_id: "SRV-DEFAULT",
      os_platform: "Unknown",
      device_model: "Perangkat HP",
      browser: "Browser",
      screen_size: "0x0",
      timezone: "Asia/Jakarta",
      summary: "Perangkat HP • Asia/Jakarta",
      logged_in_at: loggedInAt,
    };
  }

  let deviceId = "";
  try {
    deviceId = localStorage.getItem("absensi_v12_hw_id") || "";
    if (!deviceId) {
      deviceId = `HP-${Math.random().toString(36).slice(2, 7).toUpperCase()}-${Date.now()
        .toString(36)
        .slice(-4)
        .toUpperCase()}`;
      localStorage.setItem("absensi_v12_hw_id", deviceId);
    }
  } catch {
    deviceId = "HP-LOCAL";
  }

  const ua = navigator.userAgent || "";
  let osPlatform = navigator.platform || "Mobile";
  if (/android/i.test(ua)) {
    const ver = ua.match(/Android\s+([\d.]+)/i)?.[1];
    osPlatform = ver ? `Android ${ver}` : "Android";
  } else if (/iphone|ipad|ipod/i.test(ua)) {
    const ver = ua.match(/OS\s+([\d_]+)/i)?.[1]?.replace(/_/g, ".");
    osPlatform = ver ? `iOS ${ver}` : "iOS";
  } else if (/windows/i.test(ua)) {
    osPlatform = "Windows";
  } else if (/mac os/i.test(ua)) {
    osPlatform = "macOS";
  }

  let deviceModel = "Smartphone";
  if (/iphone/i.test(ua)) deviceModel = "iPhone";
  else if (/ipad/i.test(ua)) deviceModel = "iPad";
  else if (/android/i.test(ua)) {
    const modelMatch = ua.match(/;\s*([^;)]+)\s+Build\//i);
    deviceModel = modelMatch?.[1]?.trim() || "Android HP";
  }

  let browser = "Browser";
  if (/edg/i.test(ua)) browser = "Edge";
  else if (/opr|opera/i.test(ua)) browser = "Opera";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua)) browser = "Safari";

  const screenSize = `${window.screen?.width || 0}x${window.screen?.height || 0}`;
  const timezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta";

  return {
    device_id: deviceId,
    os_platform: osPlatform,
    device_model: deviceModel,
    browser,
    screen_size: screenSize,
    timezone,
    summary: `${deviceModel} (${osPlatform} • ${browser} • ${deviceId})`,
    logged_in_at: loggedInAt,
  };
}

function loadDeviceRegistry(): Record<string, DeviceSystemInfo> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(DEVICE_REG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function isSchedulePosterCleared(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(SCHEDULE_CLEARED_KEY) === "1";
  } catch {
    return false;
  }
}

function setSchedulePosterClearedFlag(cleared: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (cleared) {
      localStorage.setItem(SCHEDULE_CLEARED_KEY, "1");
      localStorage.removeItem(SCHEDULE_POSTER_KEY);
    } else {
      localStorage.removeItem(SCHEDULE_CLEARED_KEY);
    }
  } catch {
    // Abaikan error storage
  }
}

function broadcastLiveSync(detail: {
  posterCleared?: boolean;
  weeklySchedules?: Record<string, WeeklyScheduleMap>;
}) {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(LIVE_SYNC_EVENT, { detail }));
  } catch {
    // Abaikan
  }
}

function loadSchedulePoster(): UploadedSchedulePoster | null {
  if (typeof window === "undefined") return null;
  if (isSchedulePosterCleared()) return null;
  try {
    const raw = localStorage.getItem(SCHEDULE_POSTER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.imageDataUrl) {
      return parsed as UploadedSchedulePoster;
    }
  } catch {
    // Abaikan
  }
  return null;
}

function loadGeminiHealthReport(): GeminiServerHealthReport | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(GEMINI_HEALTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && typeof parsed.healthScore === "number") {
      return parsed as GeminiServerHealthReport;
    }
  } catch {
    // Abaikan
  }
  return null;
}

function buildDefaultWeeklySchedule(defaultCode: ShiftCode = "P"): WeeklyScheduleMap {
  return {
    Senin: defaultCode,
    Selasa: defaultCode,
    Rabu: defaultCode,
    Kamis: defaultCode,
    Jumat: defaultCode,
    Sabtu: defaultCode,
    Minggu: "OFF",
  };
}

function sanitizeWeeklySchedule(
  raw: unknown,
  fallbackCode: ShiftCode = "P"
): WeeklyScheduleMap {
  const base = buildDefaultWeeklySchedule(fallbackCode);
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  DAYS_OF_WEEK.forEach((day) => {
    const norm = normalizeShiftCodeToken(obj[day]);
    if (norm) {
      base[day] = norm;
    }
  });
  return base;
}

function mergeWeeklyPreservingPM(
  primary: unknown,
  secondary: unknown,
  fallbackCode: ShiftCode = "P"
): WeeklyScheduleMap {
  const pMap = sanitizeWeeklySchedule(primary, fallbackCode);
  const sMap = sanitizeWeeklySchedule(secondary, fallbackCode);
  const merged = buildDefaultWeeklySchedule(fallbackCode);
  DAYS_OF_WEEK.forEach((day) => {
    if (pMap[day] === "P/M" || sMap[day] === "P/M") {
      merged[day] = "P/M";
    } else if (primary && typeof primary === "object" && (primary as Record<string, unknown>)[day] !== undefined) {
      merged[day] = pMap[day];
    } else if (secondary && typeof secondary === "object" && (secondary as Record<string, unknown>)[day] !== undefined) {
      merged[day] = sMap[day];
    } else {
      merged[day] = pMap[day];
    }
  });
  return merged;
}

function shiftTimeToCode(raw?: string | null): ShiftCode {
  const token = normalizeShiftCodeToken(raw);
  if (token) return token;

  const s = String(raw || "").trim().toUpperCase();
  const lower = s.toLowerCase();
  if (s === "OFF" || lower.includes("libur")) return "OFF";
  if (
    s === "P/M" ||
    s.includes("P/M") ||
    (lower.includes("pagi") && lower.includes("malam"))
  ) {
    return "P/M";
  }
  if (s === "S" || s.includes("15.00") || s.includes("15:00") || lower.includes("siang")) {
    return "S";
  }
  if (s === "M" || s.includes("23.00") || s.includes("23:00") || lower.includes("malam")) {
    return "M";
  }
  return "P";
}

function shiftCodeToStartTime(code: ShiftCode): string {
  if (code === "P/M") return "P/M";
  return SHIFT_PRESETS[code]?.start || "07.00";
}

function shiftCodeToLabel(code: ShiftCode): string {
  if (code === "OFF") return "OFF (Libur)";
  const p = SHIFT_PRESETS[code];
  return `( ${code} ) ${p.name} • ${p.rangeLabel}`;
}

function normalizeShiftTime(raw?: string | null): string {
  const s = String(raw || "").trim();
  if (!s) return "07.00";
  const upper = s.toUpperCase();
  const lower = s.toLowerCase();
  if (
    upper === "OFF" ||
    lower.includes("libur") ||
    lower.includes("off") ||
    lower.includes("flex") ||
    lower.includes("fleks")
  ) {
    return "OFF";
  }
  if (
    upper === "P/M" ||
    upper === "PM" ||
    (lower.includes("pagi") && lower.includes("malam"))
  ) {
    return "P/M";
  }
  if (s.includes("15:00") || s.includes("15.00") || lower.includes("siang") || upper === "S") {
    return "15.00";
  }
  if (s.includes("23:00") || s.includes("23.00") || lower.includes("malam") || upper === "M") {
    return "23.00";
  }
  if (s.includes("07:00") || s.includes("07.00") || lower.includes("pagi") || upper === "P") {
    return "07.00";
  }
  return s.replace(":", ".");
}

function normalizeRole(raw?: string | null): RoleType {
  const r = String(raw || "STAFF").toUpperCase();
  if (r === "ADMIN") return "ADMIN";
  if (r === "MANAGER") return "MANAGER";
  return "STAFF";
}

function normalizeEntryType(raw?: string | null): "CLOCK_IN" | "CLOCK_OUT" {
  const t = String(raw || "CLOCK_IN").toUpperCase();
  return t === "CLOCK_OUT" || t === "OUT" ? "CLOCK_OUT" : "CLOCK_IN";
}

function getJakartaDayKey(iso?: string): DayKey {
  const dayStr = new Date(iso || new Date().toISOString()).toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
  });
  const lower = dayStr.toLowerCase();
  if (lower.includes("senin")) return "Senin";
  if (lower.includes("selasa")) return "Selasa";
  if (lower.includes("rabu")) return "Rabu";
  if (lower.includes("kamis")) return "Kamis";
  if (lower.includes("jumat") || lower.includes("jum'at")) return "Jumat";
  if (lower.includes("sabtu")) return "Sabtu";
  return "Minggu";
}

function getEmployeeShiftForIso(emp: Employee | undefined, iso: string): {
  code: ShiftCode;
  startTime: string;
  rangeLabel: string;
} {
  const dayKey = getJakartaDayKey(iso);
  const code: ShiftCode =
    emp?.weekly_schedule?.[dayKey] || shiftTimeToCode(emp?.shift_start_time);
  const preset = SHIFT_PRESETS[code];
  return {
    code,
    startTime: preset.start,
    rangeLabel: preset.rangeLabel,
  };
}

const DEFAULT_EMPLOYEES: Employee[] = [
  {
    id: 1,
    emp_code: "ADM-001",
    full_name: "Admin Operasional",
    role: "ADMIN",
    department: "Administrator",
    pin_code: "0000",
    shift_start_time: "07.00",
    weekly_schedule: buildDefaultWeeklySchedule("P"),
  },
  {
    id: 2,
    emp_code: "MGR-001",
    full_name: "Manager Operasional",
    role: "MANAGER",
    department: "Manajemen",
    pin_code: "2026",
    shift_start_time: "07.00",
    weekly_schedule: buildDefaultWeeklySchedule("P"),
  },
  {
    id: 3,
    emp_code: "AP-SCRTY-MPI.22112026.0001",
    full_name: "ANGGAR PERMADI",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "1001",
    shift_start_time: "07.00",
    weekly_schedule: buildDefaultWeeklySchedule("P"),
  },
  {
    id: 4,
    emp_code: "DDS-SCRTY-MPI.22112026.0002",
    full_name: "DANAR SETIAN SUGIYANTO",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0002",
    shift_start_time: "15.00",
    weekly_schedule: buildDefaultWeeklySchedule("S"),
  },
  {
    id: 5,
    emp_code: "JRA-SCRTY-MPI.22112026.0003",
    full_name: "JULDA REKSA ADI",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0003",
    shift_start_time: "23.00",
    weekly_schedule: buildDefaultWeeklySchedule("M"),
  },
  {
    id: 6,
    emp_code: "LJ-SCRTY-MPI.22112026.0004",
    full_name: "LATIF JUNIYANTON",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0004",
    shift_start_time: "07.00",
    weekly_schedule: buildDefaultWeeklySchedule("P"),
  },
];

function ensureLockedEmployees(
  list: Employee[],
  weeklyMap: Record<string, WeeklyScheduleMap>,
  devReg: Record<string, DeviceSystemInfo>
): Employee[] {
  const normalized: Employee[] = list.map((e) => {
    const empCodeClean = String(e.emp_code || "").trim().toUpperCase();
    const defCode = shiftTimeToCode(e.shift_start_time);
    const resolvedSchedule = mergeWeeklyPreservingPM(
      e.weekly_schedule,
      weeklyMap[empCodeClean],
      defCode
    );
    return {
      ...e,
      emp_code: empCodeClean,
      role: normalizeRole(e.role),
      shift_start_time: normalizeShiftTime(e.shift_start_time),
      weekly_schedule: resolvedSchedule,
      last_device: e.last_device || devReg[empCodeClean] || null,
    };
  });

  LOCKED_STAFF_CODES.forEach((lockedCode, idx) => {
    const exists = normalized.some(
      (emp) => emp.emp_code.toUpperCase() === lockedCode
    );
    if (!exists) {
      const seed = DEFAULT_EMPLOYEES[idx + 2];
      const defCode = shiftTimeToCode(seed?.shift_start_time);
      normalized.push({
        ...seed,
        id: seed?.id || 100 + idx,
        emp_code: lockedCode,
        weekly_schedule: mergeWeeklyPreservingPM(
          seed?.weekly_schedule,
          weeklyMap[lockedCode],
          defCode
        ),
        last_device: devReg[lockedCode] || null,
      });
    }
  });

  return normalized;
}

const DEFAULT_LOCATIONS: LocationItem[] = [
  {
    id: 1,
    name: "Kantor Utama",
    latitude: DEFAULT_LAT,
    longitude: DEFAULT_LNG,
    radius_meters: DEFAULT_RADIUS,
  },
];

const getJakartaDateStr = (iso?: string) =>
  new Date(iso || new Date().toISOString()).toLocaleDateString("en-CA", {
    timeZone: "Asia/Jakarta",
  });

const formatTimeWIB = (iso?: string | null) =>
  !iso
    ? "-"
    : new Date(iso).toLocaleTimeString("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

const formatFullTimestampWIB = (ms: number) =>
  new Date(ms).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }) + " WIB";

const formatDateTimeLocalWIB = (iso?: string | null) => {
  if (!iso) return "";
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(iso))
    .replace(" ", "T");
};

function getWibMinutesOfDay(iso: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(new Date(iso))
    .split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function getEffectiveShiftStartMinutes(
  punchedIso: string,
  shiftStart = "07.00"
): number | null {
  const norm = normalizeShiftTime(shiftStart);
  if (norm === "OFF") return null;

  if (norm === "07.00" || norm === "15.00" || norm === "23.00" || norm === "P/M") {
    const fixedShifts = [
      { label: "07.00", min: 7 * 60 },
      { label: "15.00", min: 15 * 60 },
      { label: "23.00", min: 23 * 60 },
    ];
    if (norm === "P/M") {
      const actual = getWibMinutesOfDay(punchedIso);
      return actual >= 18 * 60 ? 23 * 60 : 7 * 60;
    }
    const matched = fixedShifts.find((s) => s.label === norm) || fixedShifts[0];
    return matched.min;
  }

  const [sh, sm] = norm.replace(".", ":").split(":").map(Number);
  if (isNaN(sh)) return getWibMinutesOfDay(punchedIso);
  return sh * 60 + (isNaN(sm) ? 0 : sm);
}

function calcLateDetail(
  punchedIso: string,
  shiftStart = "07.00"
): {
  rawDiffMinutes: number;
  lateMinutes: number;
  isLate: boolean;
  statusNote: string;
} {
  const shiftMin = getEffectiveShiftStartMinutes(punchedIso, shiftStart);
  if (shiftMin === null) {
    return {
      rawDiffMinutes: 0,
      lateMinutes: 0,
      isLate: false,
      statusNote: "Jadwal Libur (OFF)",
    };
  }
  const actualMin = getWibMinutesOfDay(punchedIso);
  const diff = Math.max(0, actualMin - shiftMin);
  if (diff > LATE_GRACE_MINUTES) {
    return {
      rawDiffMinutes: diff,
      lateMinutes: diff,
      isLate: true,
      statusNote: `Terlambat ${diff} menit dari jam masuk ${shiftStart} (batas toleransi 5 menit terlewati)`,
    };
  }
  if (diff > 0) {
    return {
      rawDiffMinutes: diff,
      lateMinutes: 0,
      isLate: false,
      statusNote: `Tepat waktu (selisih ${diff} menit, masih dalam toleransi 5 menit)`,
    };
  }
  return {
    rawDiffMinutes: 0,
    lateMinutes: 0,
    isLate: false,
    statusNote: "Tepat waktu",
  };
}

function unlockAudioContext() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
  } catch {
    // Abaikan
  }
}

function speakIndonesian(text: string) {
  if (typeof window === "undefined") return;
  try {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();

    const runSpeak = () => {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "id-ID";
      utter.volume = 1;
      utter.rate = 0.96;
      utter.pitch = 1.15;

      const voices = synth.getVoices();
      const femaleIdVoice =
        voices.find(
          (v) =>
            v.lang.toLowerCase().startsWith("id") &&
            /female|wanita|gadis|siti|damayanti|ayu|nina|amelia/i.test(v.name)
        ) ||
        voices.find((v) => v.lang.toLowerCase().startsWith("id")) ||
        voices.find((v) =>
          /female|wanita|google bahasa indonesia/i.test(v.name)
        );

      if (femaleIdVoice) {
        utter.voice = femaleIdVoice;
      }
      synth.speak(utter);
    };

    if (synth.getVoices().length === 0) {
      synth.onvoiceschanged = () => {
        synth.onvoiceschanged = null;
        runSpeak();
      };
      window.setTimeout(runSpeak, 180);
    } else {
      runSpeak();
    }
  } catch {
    // Abaikan
  }
}

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) ** 2 +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function extractLinesFromPdfBytes(bytes: Uint8Array): string[] {
  const raw = new TextDecoder("latin1").decode(bytes);
  const lines: string[] = [];

  const parenMatches = raw.match(/\(([^()\\]{1,180})\)/g) || [];
  for (const m of parenMatches) {
    const cleaned = m
      .slice(1, -1)
      .replace(/\\([()\\])/g, "$1")
      .replace(/[^\x20-\x7E]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length >= 2 && /[a-zA-Z]{2,}/.test(cleaned)) {
      lines.push(cleaned);
    }
  }

  return lines;
}

function detectShiftCodeFromText(text: string): ShiftCode {
  const upper = text.toUpperCase();
  const lower = text.toLowerCase();

  if (/\bOFF\b/.test(upper) || lower.includes("libur") || lower.includes("off")) {
    return "OFF";
  }
  if (
    /\bP\/M\b/.test(upper) ||
    (lower.includes("pagi") && lower.includes("malam"))
  ) {
    return "P/M";
  }
  if (
    /\bM\b/.test(upper) ||
    lower.includes("malam") ||
    text.includes("23.00") ||
    text.includes("23:00")
  ) {
    return "M";
  }
  if (
    /\bS\b/.test(upper) ||
    lower.includes("siang") ||
    text.includes("15.00") ||
    text.includes("15:00")
  ) {
    return "S";
  }
  return "P";
}

function parseScheduleLines(
  lines: string[],
  knownEmployees: Employee[]
): ParsedScheduleItem[] {
  const parsed: ParsedScheduleItem[] = [];
  const staffCandidates = knownEmployees.filter((e) => e.role === "STAFF");
  const joinedText = lines.join(" \n ");

  for (const emp of staffCandidates) {
    const codeUpper = emp.emp_code.toUpperCase();
    const nameUpper = emp.full_name.toUpperCase();
    const matchedLine = lines.find((l) => {
      const u = l.toUpperCase();
      return u.includes(codeUpper) || u.includes(nameUpper);
    });

    const hasMention =
      joinedText.toUpperCase().includes(codeUpper) ||
      joinedText.toUpperCase().includes(nameUpper);

    if (!matchedLine && !hasMention) continue;

    const contextText = matchedLine || joinedText;
    const shiftCode = detectShiftCodeFromText(contextText);
    const dayTokens = contextText.match(/\b(P\/M|OFF|P|S|M)\b/gi);
    const weekly: Partial<WeeklyScheduleMap> = {};
    if (dayTokens && dayTokens.length >= 7) {
      DAYS_OF_WEEK.forEach((d, idx) => {
        const tok = normalizeShiftCodeToken(dayTokens[idx]);
        weekly[d] = tok || "P";
      });
    }

    parsed.push({
      emp_code: emp.emp_code,
      full_name: emp.full_name,
      shift_code: shiftCode,
      shift_label: shiftCodeToLabel(shiftCode),
      shift_time: shiftCodeToStartTime(shiftCode),
      weekly: Object.keys(weekly).length > 0 ? weekly : undefined,
    });
  }

  return parsed;
}

function renderDepartureBoardPosterDataUrl(
  fileName: string,
  uploadedAtLabel: string,
  staffEmployees: Employee[],
  parsedItems: ParsedScheduleItem[]
): string {
  if (typeof document === "undefined") return "";
  const width = 960;
  const rowH = 44;
  const headerH = 142;
  const footerH = 46;
  const rowsToDraw =
    staffEmployees.length > 0
      ? staffEmployees
      : DEFAULT_EMPLOYEES.filter((e) => e.role === "STAFF");
  const height = headerH + rowsToDraw.length * rowH + footerH;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#082A63";
  ctx.fillRect(0, 0, width, 86);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 22px sans-serif";
  ctx.fillText("JADWAL KEBERANGKATAN MINGGUAN KARYAWAN", 22, 34);

  ctx.fillStyle = "#BAE6FD";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText(
    `SECURITY DORMITORY BATANG • Sumber PDF Admin: ${fileName}`,
    22,
    58
  );

  ctx.fillStyle = "#93C5FD";
  ctx.font = "11px monospace";
  ctx.fillText(`Diunggah Admin: ${uploadedAtLabel}`, 22, 76);

  ctx.fillStyle = "#F1F5F9";
  ctx.fillRect(0, 86, width, 24);
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 10.5px sans-serif";
  ctx.fillText(
    "SHIFT: [ P ] Pagi 07.00-15.00 • [ S ] Siang 15.00-23.00 • [ M ] Malam 23.00-07.00 • [ P/M ] Pagi & Malam • [ OFF ] Libur",
    22,
    102
  );

  const colNameW = 290;
  const dayColW = (width - colNameW) / 7;
  const tblHeaderY = 110;
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, tblHeaderY, width, 32);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("NAMA & ID ANGGOTA", 18, tblHeaderY + 20);

  DAYS_OF_WEEK.forEach((day, idx) => {
    const x = colNameW + idx * dayColW;
    ctx.fillText(day.toUpperCase(), x + 16, tblHeaderY + 20);
  });

  rowsToDraw.forEach((emp, rIdx) => {
    const y = headerH + rIdx * rowH;
    ctx.fillStyle = rIdx % 2 === 0 ? "#FFFFFF" : "#F8FAFC";
    ctx.fillRect(0, y, width, rowH);

    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1;
    ctx.strokeRect(0, y, width, rowH);

    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(emp.full_name, 16, y + 19);

    ctx.fillStyle = "#475569";
    ctx.font = "10px monospace";
    ctx.fillText(emp.emp_code, 16, y + 34);

    const matchedParsed = parsedItems.find(
      (p) =>
        p.emp_code.toUpperCase() === emp.emp_code.toUpperCase() ||
        p.full_name.toLowerCase() === emp.full_name.toLowerCase()
    );
    const wk: WeeklyScheduleMap = mergeWeeklyPreservingPM(
      emp.weekly_schedule,
      matchedParsed?.weekly,
      shiftTimeToCode(emp.shift_start_time)
    );

    DAYS_OF_WEEK.forEach((day, dIdx) => {
      const code: ShiftCode = wk[day] || "P";
      const preset = SHIFT_PRESETS[code] || SHIFT_PRESETS.P;
      const cellX = colNameW + dIdx * dayColW;
      ctx.strokeRect(cellX, y, dayColW, rowH);

      const badgeX = cellX + 10;
      const badgeY = y + 8;
      const badgeW = dayColW - 20;
      const badgeH = rowH - 16;

      ctx.fillStyle = preset.posterBg;
      ctx.fillRect(badgeX, badgeY, badgeW, badgeH);

      ctx.fillStyle = preset.posterText;
      ctx.font = "900 11.5px sans-serif";
      ctx.fillText(preset.shortLabel, badgeX + 8, badgeY + 18);
    });
  });

  const footerY = headerH + rowsToDraw.length * rowH;
  ctx.fillStyle = "#082A63";
  ctx.fillRect(0, footerY, width, footerH);
  ctx.fillStyle = "#E2E8F0";
  ctx.font = "bold 11px sans-serif";
  ctx.fillText(
    "Tampil Otomatis di Board Aplikasi Admin & Aplikasi Karyawan • Wajib Hadir Maksimal +5 Menit Toleransi",
    22,
    footerY + 27
  );

  return canvas.toDataURL("image/png");
}

function parseSavedLocation(raw: string | null): LocationItem | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    const lat = Number(p.latitude);
    const lng = Number(p.longitude);
    const rad = Math.max(10, Number(p.radius_meters) || DEFAULT_RADIUS);
    if (
      !isNaN(lat) &&
      !isNaN(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return {
        id: Number(p.id) || 1,
        name: String(p.name || "Kantor Utama"),
        latitude: lat,
        longitude: lng,
        radius_meters: rad,
      };
    }
  } catch {
    // Abaikan
  }
  return null;
}

function loadWeeklySchedulesMap(): Record<string, WeeklyScheduleMap> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(WEEKLY_SCHED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function persistWeeklySchedulesFromEmployees(list: Employee[]) {
  if (typeof window === "undefined") return;
  try {
    const currentMap = loadWeeklySchedulesMap();
    list.forEach((emp) => {
      const code = String(emp.emp_code || "").trim().toUpperCase();
      if (!code) return;
      const defCode = shiftTimeToCode(emp.shift_start_time);
      currentMap[code] = mergeWeeklyPreservingPM(
        emp.weekly_schedule,
        currentMap[code],
        defCode
      );
    });
    localStorage.setItem(WEEKLY_SCHED_KEY, JSON.stringify(currentMap));
  } catch {
    // Abaikan
  }
}

function reconcileScheduleAndAttendanceWithGeminiGuard(params: {
  employees: Employee[];
  entries: TimeEntry[];
  poster: UploadedSchedulePoster | null;
  posterCleared: boolean;
  checkedAtLabel: string;
}): {
  employees: Employee[];
  entries: TimeEntry[];
  weeklyMap: Record<string, WeeklyScheduleMap>;
  report: GeminiServerHealthReport;
} {
  const findings: string[] = [];
  let cleanedAnomalies = 0;
  let matchedCount = 0;

  const weeklyMap = loadWeeklySchedulesMap();
  const seenUuids = new Set<string>();
  const cleanEntries: TimeEntry[] = [];

  for (const rawItem of params.entries) {
    const uuid =
      String(rawItem.client_uuid || "").trim() ||
      `guard-${rawItem.id || Math.random().toString(36).slice(2, 9)}`;
    if (seenUuids.has(uuid)) {
      cleanedAnomalies++;
      continue;
    }
    seenUuids.add(uuid);

    const parsedMs = new Date(rawItem.punched_at).getTime();
    const validIso = isNaN(parsedMs)
      ? new Date().toISOString()
      : new Date(parsedMs).toISOString();
    if (isNaN(parsedMs)) {
      cleanedAnomalies++;
    }

    cleanEntries.push({
      ...rawItem,
      client_uuid: uuid,
      punched_at: validIso,
      entry_type: normalizeEntryType(rawItem.entry_type),
    });
  }

  if (cleanedAnomalies > 0) {
    findings.push(
      `Membersihkan ${cleanedAnomalies} anomali/duplikasi data absensi agar rekap tidak bentrok.`
    );
  }

  const activePoster = params.posterCleared ? null : params.poster;

  const normalizedEmployees = ensureLockedEmployees(
    params.employees,
    weeklyMap,
    loadDeviceRegistry()
  ).map((emp) => {
    const codeUpper = emp.emp_code.toUpperCase();
    const defCode = shiftTimeToCode(emp.shift_start_time);
    let wk = mergeWeeklyPreservingPM(
      emp.weekly_schedule,
      weeklyMap[codeUpper],
      defCode
    );

    const posterMatch = activePoster?.summaryRows?.find(
      (r) =>
        r.emp_code.toUpperCase() === codeUpper ||
        r.full_name.toLowerCase() === emp.full_name.toLowerCase()
    );

    if (posterMatch) {
      matchedCount++;
      if (posterMatch.weekly && Object.keys(posterMatch.weekly).length > 0) {
        wk = mergeWeeklyPreservingPM(
          posterMatch.weekly,
          wk,
          posterMatch.shift_code
        );
      }
    }

    const empEntries = cleanEntries.filter(
      (e) =>
        Number(e.employee_id) === Number(emp.id) ||
        (e.emp_code && e.emp_code.toUpperCase() === codeUpper)
    );
    if (empEntries.length > 0) {
      matchedCount++;
    }

    weeklyMap[codeUpper] = wk;

    return {
      ...emp,
      emp_code: codeUpper,
      pin_code: String(emp.pin_code || "1001").trim(),
      shift_start_time: normalizeShiftTime(emp.shift_start_time),
      weekly_schedule: wk,
    };
  });

  const staffOnly = normalizedEmployees.filter((e) => e.role === "STAFF");
  if (findings.length === 0) {
    findings.push(
      "Seluruh data absensi, PIN anggota, dan jadwal mingguan sinkron tanpa error."
    );
  }
  findings.push(
    params.posterCleared
      ? `File/gambar jadwal PDF telah dibersihkan; jadwal manual ${staffOnly.length} karyawan tetap sinkron.`
      : `Jadwal keberangkatan otomatis tersinkron ke ${staffOnly.length} akun karyawan & papan Admin.`
  );

  const healthScore = Math.max(85, Math.min(100, 100 - cleanedAnomalies * 2));
  const report: GeminiServerHealthReport = {
    checkedAt: params.checkedAtLabel,
    healthScore,
    statusLabel: cleanedAnomalies > 0 ? "DIPERBAIKI" : "PRIMA",
    matchedCount,
    syncedEmployeesCount: staffOnly.length,
    cleanedAnomaliesCount: cleanedAnomalies,
    findings,
    sourceMode: "GEMINI_GUARD_LOCAL",
  };

  return {
    employees: normalizedEmployees,
    entries: cleanEntries,
    weeklyMap,
    report,
  };
}

function getInitialBoot() {
  if (typeof window === "undefined") {
    return {
      serverMode: "ADMIN" as ServerMode,
      isDeviceLockedKaryawan: false,
      isStaffLoggedIn: false,
      isAuthenticatedPrivileged: false,
      qrCode: "ABSENSI-KANTOR-MPI-BTG",
      staffEmpId: 3,
      staffEmpCode: "AP-SCRTY-MPI.22112026.0001",
      queue: [] as TimeEntry[],
      employees: DEFAULT_EMPLOYEES,
      locations: DEFAULT_LOCATIONS,
      entries: [] as TimeEntry[],
      schedulePoster: null as UploadedSchedulePoster | null,
      posterCleared: false,
      geminiHealth: null as GeminiServerHealthReport | null,
    };
  }

  let qrCode = "ABSENSI-KANTOR-MPI-BTG";
  let staffEmpId = 3;
  let staffEmpCode = "AP-SCRTY-MPI.22112026.0001";
  let isStaffLoggedIn = false;
  let queue: TimeEntry[] = [];
  const weeklyMap = loadWeeklySchedulesMap();
  const devReg = loadDeviceRegistry();
  let employees = ensureLockedEmployees(DEFAULT_EMPLOYEES, weeklyMap, devReg);
  let locations = DEFAULT_LOCATIONS;
  let entries: TimeEntry[] = [];
  let isDeviceLockedKaryawan = false;
  let serverMode: ServerMode = "ADMIN";
  let isAuthenticatedPrivileged = false;
  const posterCleared = isSchedulePosterCleared();
  const schedulePoster = posterCleared ? null : loadSchedulePoster();
  const geminiHealth = loadGeminiHealthReport();

  try {
    const params = new URLSearchParams(window.location.search);
    const qServer = (params.get("server") || "").toLowerCase();
    const savedAuthServer = localStorage.getItem(AUTH_SERVER_KEY);

    if (
      qServer === "karyawan" ||
      qServer === "staff" ||
      localStorage.getItem(DEVICE_LOCK_KEY) === "1"
    ) {
      localStorage.setItem(DEVICE_LOCK_KEY, "1");
      localStorage.removeItem(AUTH_SERVER_KEY);
      isDeviceLockedKaryawan = true;
      serverMode = "KARYAWAN";
      isAuthenticatedPrivileged = false;
    } else if (qServer === "manager") {
      serverMode = "MANAGER";
      isAuthenticatedPrivileged = savedAuthServer === "MANAGER";
    } else {
      serverMode = "ADMIN";
      isAuthenticatedPrivileged = savedAuthServer === "ADMIN";
    }

    const savedQr = localStorage.getItem(QR_CODE_KEY);
    if (savedQr) qrCode = savedQr;

    const savedStaff = localStorage.getItem(STAFF_EMP_KEY);
    if (savedStaff && Number(savedStaff) > 0) staffEmpId = Number(savedStaff);

    const savedStaffCode = localStorage.getItem(STAFF_EMP_CODE_KEY);
    if (savedStaffCode) staffEmpCode = savedStaffCode.toUpperCase();

    if (
      localStorage.getItem(STAFF_SESSION_KEY) === "1" &&
      (savedStaff || savedStaffCode)
    ) {
      isStaffLoggedIn = true;
    }

    const rawQ = localStorage.getItem(QUEUE_KEY);
    if (rawQ) {
      const parsedQ = JSON.parse(rawQ);
      if (Array.isArray(parsedQ)) queue = parsedQ;
    }

    const rawC = localStorage.getItem(CACHE_KEY);
    if (rawC) {
      const c = JSON.parse(rawC);
      if (Array.isArray(c.employees) && c.employees.length > 0) {
        employees = ensureLockedEmployees(c.employees, weeklyMap, devReg);
      }
      if (Array.isArray(c.locations) && c.locations.length > 0) {
        locations = c.locations.map((l: LocationItem) => ({
          id: Number(l.id) || 1,
          name: String(l.name || "Kantor Utama"),
          latitude: Number(l.latitude) || DEFAULT_LAT,
          longitude: Number(l.longitude) || DEFAULT_LNG,
          radius_meters: Math.max(10, Number(l.radius_meters) || DEFAULT_RADIUS),
        }));
      }
      if (Array.isArray(c.entries)) {
        entries = c.entries.map((item: TimeEntry) => ({
          ...item,
          entry_type: normalizeEntryType(item.entry_type),
          client_uuid:
            item.client_uuid ||
            `srv-${item.id || Math.random().toString(36).slice(2)}`,
        }));
      }
    }

    const customLoc = parseSavedLocation(localStorage.getItem(LOC_KEY));
    if (customLoc) {
      locations = [customLoc];
    }
  } catch {
    // Abaikan error storage
  }

  return {
    serverMode,
    isDeviceLockedKaryawan,
    isStaffLoggedIn,
    isAuthenticatedPrivileged,
    qrCode,
    staffEmpId,
    staffEmpCode,
    queue,
    employees,
    locations,
    entries,
    schedulePoster,
    posterCleared,
    geminiHealth,
  };
}

export default function AbsensiMultiServerPage() {
  const boot = useMemo(() => getInitialBoot(), []);

  const [serverMode, setServerMode] = useState<ServerMode>(boot.serverMode);
  const [isDeviceLockedKaryawan, setIsDeviceLockedKaryawan] = useState<boolean>(
    boot.isDeviceLockedKaryawan
  );
  const [isStaffLoggedIn, setIsStaffLoggedIn] = useState<boolean>(
    boot.isStaffLoggedIn
  );
  const [staffLoginCode, setStaffLoginCode] = useState<string>("");
  const [staffLoginPin, setStaffLoginPin] = useState<string>("");
  const [isLoggingInStaff, setIsLoggingInStaff] = useState<boolean>(false);
  const [currentHpDevice, setCurrentHpDevice] = useState<DeviceSystemInfo>(() =>
    collectHpDeviceSystemInfo()
  );

  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installGuideOpen, setInstallGuideOpen] = useState<boolean>(false);

  const [isPrivilegedAuthed, setIsPrivilegedAuthed] = useState<boolean>(
    boot.isAuthenticatedPrivileged
  );
  const [pinEntry, setPinEntry] = useState("");

  const [employees, setEmployees] = useState<Employee[]>(boot.employees);
  const [locations, setLocations] = useState<LocationItem[]>(boot.locations);
  const [serverEntries, setServerEntries] = useState<TimeEntry[]>(boot.entries);
  const [offlineQueue, setOfflineQueue] = useState<TimeEntry[]>(boot.queue);
  const [staffEmpId, setStaffEmpId] = useState<number>(boot.staffEmpId);
  const [staffEmpCode, setStaffEmpCode] = useState<string>(boot.staffEmpCode);
  const [dbConnected, setDbConnected] = useState<boolean>(true);

  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [isGeminiRunning, setIsGeminiRunning] = useState(false);
  const [geminiHealth, setGeminiHealth] =
    useState<GeminiServerHealthReport | null>(boot.geminiHealth);

  const [selectedAction, setSelectedAction] = useState<"CLOCK_IN" | "CLOCK_OUT">(
    "CLOCK_IN"
  );
  const [officeQrCode, setOfficeQrCode] = useState<string>(boot.qrCode);
  const [qrInput, setQrInput] = useState("");
  const [qrCameraOn, setQrCameraOn] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [gpsStatusText, setGpsStatusText] = useState<string>(
    "Menunggu pembacaan GPS perangkat..."
  );

  const [selfieCameraOn, setSelfieCameraOn] = useState(false);
  const [capturedSelfie, setCapturedSelfie] = useState<string | null>(null);
  const [faceStatus, setFaceStatus] = useState<
    "idle" | "scanning" | "detected" | "no_face" | "fallback"
  >("idle");
  const [faceText, setFaceText] = useState(
    "Arahkan wajah ke kamera depan lalu klik Ambil Foto Selfie."
  );

  const [dismissedLateUuid, setDismissedLateUuid] = useState<string | null>(null);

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

  const [posterCleared, setPosterCleared] = useState<boolean>(
    boot.posterCleared
  );
  const [scheduleFileName, setScheduleFileName] = useState(
    boot.schedulePoster?.fileName || "Tidak ada file yang dipilih"
  );
  const [schedulePreview, setSchedulePreview] = useState<ParsedScheduleItem[]>(
    boot.schedulePoster?.summaryRows || []
  );
  const [schedulePoster, setSchedulePoster] =
    useState<UploadedSchedulePoster | null>(boot.schedulePoster);
  const [scheduleImageZoomOpen, setScheduleImageZoomOpen] =
    useState<boolean>(false);

  const [reportFilter, setReportFilter] = useState<
    "Harian" | "Mingguan" | "Bulanan"
  >("Harian");
  const [reportEmpFilter, setReportEmpFilter] = useState<string>(() => {
    const firstStaff = boot.employees.find((e) => e.role === "STAFF");
    return firstStaff ? String(firstStaff.id) : "3";
  });
  const [selectedReportUuids, setSelectedReportUuids] = useState<string[]>([]);

  const [editingUuid, setEditingUuid] = useState<string | null>(null);
  const [editId, setEditId] = useState<number | undefined>(undefined);
  const [editType, setEditType] = useState<"CLOCK_IN" | "CLOCK_OUT">(
    "CLOCK_IN"
  );
  const [editTimeLocal, setEditTimeLocal] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const [empForm, setEmpForm] = useState({
    id: 0,
    emp_code: "",
    full_name: "",
    role: "STAFF" as RoleType,
    department: "Security Dormitory Batang",
    pin_code: "1001",
    shift_start_time: "07.00",
    weekly_schedule: buildDefaultWeeklySchedule("P"),
  });
  const [latInput, setLatInput] = useState<string>(
    String(boot.locations[0]?.latitude ?? DEFAULT_LAT)
  );
  const [lngInput, setLngInput] = useState<string>(
    String(boot.locations[0]?.longitude ?? DEFAULT_LNG)
  );
  const [radiusInput, setRadiusInput] = useState<string>(
    String(boot.locations[0]?.radius_meters ?? DEFAULT_RADIUS)
  );

  const [toast, setToast] = useState<{
    type: "ok" | "warn" | "err";
    text: string;
  } | null>(null);

  const qrVideoRef = useRef<HTMLVideoElement | null>(null);
  const qrRafRef = useRef<number | null>(null);
  const selfieVideoRef = useRef<HTMLVideoElement | null>(null);
  const selfieCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const faceRafRef = useRef<number | null>(null);
  const scheduleInputRef = useRef<HTMLInputElement | null>(null);
  const empFormSectionRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef<number>(0);
  const syncInFlightRef = useRef<boolean>(false);
  const posterClearedRef = useRef<boolean>(boot.posterCleared);
  const employeesRef = useRef<Employee[]>(boot.employees);
  const entriesRef = useRef<TimeEntry[]>(boot.entries);
  const posterRef = useRef<UploadedSchedulePoster | null>(boot.schedulePoster);
  const manualWeeklyLockRef = useRef<Record<string, WeeklyScheduleMap>>({});

  useEffect(() => {
    posterClearedRef.current = posterCleared;
  }, [posterCleared]);

  useEffect(() => {
    employeesRef.current = employees;
  }, [employees]);

  useEffect(() => {
    entriesRef.current = serverEntries;
  }, [serverEntries]);

  useEffect(() => {
    posterRef.current = schedulePoster;
  }, [schedulePoster]);

  const notify = useCallback((type: "ok" | "warn" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }, []);

  useEffect(() => {
    setCurrentHpDevice(collectHpDeviceSystemInfo());
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const triggerGoogleAppDownloadInstall = async () => {
    if (installPromptEvent) {
      await installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      if (choice.outcome === "accepted") {
        notify("ok", "Aplikasi Login & Absensi sedang diunduh/diinstal ke HP.");
        setInstallPromptEvent(null);
      }
      return;
    }
    setInstallGuideOpen((prev) => !prev);
  };

  useEffect(() => {
    offsetRef.current = serverOffsetMs;
  }, [serverOffsetMs]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now() + offsetRef.current);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const syncedIsoNow = useMemo(() => new Date(nowMs).toISOString(), [nowMs]);

  const indonesiaClockWIB = useMemo(
    () =>
      new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        weekday: "long",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(new Date(nowMs)) + " WIB",
    [nowMs]
  );

  const staffList = useMemo(
    () => employees.filter((e) => e.role === "STAFF"),
    [employees]
  );

  useEffect(() => {
    if (staffList.length === 0) return;
    const stillExists = staffList.some(
      (s) =>
        String(s.id) === reportEmpFilter ||
        s.emp_code.toUpperCase() === reportEmpFilter.toUpperCase()
    );
    if (!stillExists) {
      setReportEmpFilter(String(staffList[0].id));
    }
  }, [staffList, reportEmpFilter]);

  const activeUser = useMemo(() => {
    if (isDeviceLockedKaryawan || serverMode === "KARYAWAN") {
      return (
        staffList.find(
          (e) =>
            e.emp_code.toUpperCase() === staffEmpCode.toUpperCase() ||
            Number(e.id) === Number(staffEmpId)
        ) ||
        staffList[0] ||
        DEFAULT_EMPLOYEES[2]
      );
    }
    if (serverMode === "MANAGER") {
      return (
        employees.find((e) => e.role === "MANAGER") || DEFAULT_EMPLOYEES[1]
      );
    }
    return employees.find((e) => e.role === "ADMIN") || DEFAULT_EMPLOYEES[0];
  }, [isDeviceLockedKaryawan, serverMode, staffList, staffEmpCode, staffEmpId, employees]);

  const activeUserTodayShift = useMemo(
    () => getEmployeeShiftForIso(activeUser, syncedIsoNow),
    [activeUser, syncedIsoNow]
  );

  const activeUserWeeklySchedule = useMemo<WeeklyScheduleMap>(() => {
    return sanitizeWeeklySchedule(
      activeUser?.weekly_schedule,
      shiftTimeToCode(activeUser?.shift_start_time)
    );
  }, [activeUser]);

  const isKaryawanMode = isDeviceLockedKaryawan || serverMode === "KARYAWAN";
  const isManagerServer = !isKaryawanMode && serverMode === "MANAGER";
  const isAdminServer = !isKaryawanMode && serverMode === "ADMIN";

  const stopQrCam = useCallback(() => {
    if (qrRafRef.current !== null) {
      cancelAnimationFrame(qrRafRef.current);
      qrRafRef.current = null;
    }
    if (qrVideoRef.current?.srcObject) {
      (qrVideoRef.current.srcObject as MediaStream)
        .getTracks()
        .forEach((t) => t.stop());
      qrVideoRef.current.srcObject = null;
    }
    setQrCameraOn(false);
  }, []);

  const stopSelfieCam = useCallback(() => {
    if (faceRafRef.current !== null) {
      cancelAnimationFrame(faceRafRef.current);
      faceRafRef.current = null;
    }
    if (selfieVideoRef.current?.srcObject) {
      (selfieVideoRef.current.srcObject as MediaStream)
        .getTracks()
        .forEach((t) => t.stop());
      selfieVideoRef.current.srcObject = null;
    }
    setSelfieCameraOn(false);
  }, []);

  const runGeminiServerGuardAndSync = useCallback(
    async (opts?: {
      silent?: boolean;
      targetEmployees?: Employee[];
      targetEntries?: TimeEntry[];
      targetPoster?: UploadedSchedulePoster | null;
      forceCleared?: boolean;
      syncToBackend?: boolean;
    }) => {
      try {
        setIsGeminiRunning(true);
        const checkedAtLabel = formatFullTimestampWIB(
          Date.now() + offsetRef.current
        );
        const baseEmps = opts?.targetEmployees ?? employeesRef.current;
        const baseEntries = opts?.targetEntries ?? entriesRef.current;
        const isCleared =
          opts?.forceCleared !== undefined
            ? opts.forceCleared
            : posterClearedRef.current;
        const activePoster = isCleared
          ? null
          : opts?.targetPoster !== undefined
          ? opts.targetPoster
          : posterRef.current;

        const guarded = reconcileScheduleAndAttendanceWithGeminiGuard({
          employees: baseEmps,
          entries: baseEntries,
          poster: activePoster,
          posterCleared: isCleared,
          checkedAtLabel,
        });

        let finalReport = guarded.report;

        if (navigator.onLine && opts?.syncToBackend) {
          try {
            const res = await fetch("/api/absen", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "AI_GEMINI_SYNC_SCHEDULE",
                payload: {
                  employees: guarded.employees,
                  weeklySchedules: guarded.weeklyMap,
                  poster: activePoster,
                  posterCleared: isCleared,
                  healthReport: guarded.report,
                },
              }),
              cache: "no-store",
            });
            if (res.ok) {
              const data = await res.json();
              if (data?.aiReport && typeof data.aiReport === "object") {
                finalReport = {
                  ...guarded.report,
                  ...data.aiReport,
                  sourceMode: "GEMINI_API",
                };
              }
            }
          } catch {
            // Aman: tidak melempar error ke server/APK absen
          }
        }

        setEmployees(guarded.employees);
        setServerEntries(guarded.entries);
        setGeminiHealth(finalReport);
        localStorage.setItem(
          WEEKLY_SCHED_KEY,
          JSON.stringify(guarded.weeklyMap)
        );
        localStorage.setItem(GEMINI_HEALTH_KEY, JSON.stringify(finalReport));

        try {
          const rawCache = localStorage.getItem(CACHE_KEY);
          const parsedCache = rawCache ? JSON.parse(rawCache) : {};
          localStorage.setItem(
            CACHE_KEY,
            JSON.stringify({
              ...parsedCache,
              employees: guarded.employees,
              entries: guarded.entries,
            })
          );
        } catch {
          // Abaikan error cache
        }

        if (!opts?.silent) {
          notify(
            "ok",
            `AI Gemini Kontrol (${finalReport.healthScore}/100 • ${finalReport.statusLabel}): data absen & jadwal sinkron otomatis ke Admin & Karyawan.`
          );
        }
      } catch {
        // Isolasi error AI agar tidak mengganggu server/APK absen
      } finally {
        setIsGeminiRunning(false);
      }
    },
    [notify]
  );

  const applyServerState = useCallback(
    (data: Record<string, unknown>) => {
      if (!data?.ok) return;
      setDbConnected(Boolean(data.dbConnected));

      if (data.officeQr) {
        setOfficeQrCode(String(data.officeQr));
        localStorage.setItem(QR_CODE_KEY, String(data.officeQr));
      }

      const clearedFlag =
        Boolean(data.clearSchedulePoster) ||
        Boolean(data.posterCleared) ||
        posterClearedRef.current;

      if (clearedFlag) {
        setPosterCleared(true);
        posterClearedRef.current = true;
        setSchedulePoster(null);
        setSchedulePreview([]);
        setScheduleFileName("Tidak ada file yang dipilih");
        setScheduleImageZoomOpen(false);
        setSchedulePosterClearedFlag(true);
      } else if (
        data.schedulePoster &&
        typeof data.schedulePoster === "object" &&
        (data.schedulePoster as UploadedSchedulePoster).imageDataUrl
      ) {
        const poster = data.schedulePoster as UploadedSchedulePoster;
        setPosterCleared(false);
        posterClearedRef.current = false;
        setSchedulePoster(poster);
        setScheduleFileName(poster.fileName || "Jadwal PDF");
        setSchedulePosterClearedFlag(false);
        localStorage.setItem(SCHEDULE_POSTER_KEY, JSON.stringify(poster));
      }

      const weeklyMap = loadWeeklySchedulesMap();
      if (data.weeklySchedules && typeof data.weeklySchedules === "object") {
        Object.entries(data.weeklySchedules as Record<string, unknown>).forEach(
          ([code, sched]) => {
            const cleanCode = String(code).trim().toUpperCase();
            weeklyMap[cleanCode] = mergeWeeklyPreservingPM(
              manualWeeklyLockRef.current[cleanCode],
              mergeWeeklyPreservingPM(sched, weeklyMap[cleanCode], "P"),
              "P"
            );
          }
        );
      }

      const devReg = loadDeviceRegistry();
      const rawEmps = Array.isArray(data.employees)
        ? (data.employees as Employee[])
        : [];
      const rawLocs = Array.isArray(data.locations)
        ? (data.locations as LocationItem[])
        : [];
      const rawEntries = Array.isArray(data.entries)
        ? (data.entries as TimeEntry[])
        : [];

      setEmployees((prevEmps) => {
        const baseList =
          rawEmps.length > 0
            ? rawEmps.map((e) => {
                const codeUpper = String(e.emp_code || "").trim().toUpperCase();
                const prevMatch = prevEmps.find(
                  (pe) =>
                    pe.emp_code.toUpperCase() === codeUpper ||
                    Number(pe.id) === Number(e.id)
                );
                const defCode = shiftTimeToCode(
                  e.shift_start_time || prevMatch?.shift_start_time
                );
                const serverSchedule = mergeWeeklyPreservingPM(
                  manualWeeklyLockRef.current[codeUpper],
                  mergeWeeklyPreservingPM(
                    e.weekly_schedule,
                    mergeWeeklyPreservingPM(
                      weeklyMap[codeUpper],
                      prevMatch?.weekly_schedule,
                      defCode
                    ),
                    defCode
                  ),
                  defCode
                );

                weeklyMap[codeUpper] = serverSchedule;
                return {
                  ...e,
                  emp_code: codeUpper,
                  pin_code: String(
                    e.pin_code || prevMatch?.pin_code || "1001"
                  ).trim(),
                  shift_start_time: normalizeShiftTime(
                    e.shift_start_time ||
                      prevMatch?.shift_start_time ||
                      shiftCodeToStartTime(serverSchedule.Senin || "P")
                  ),
                  weekly_schedule: serverSchedule,
                  last_device: e.last_device || prevMatch?.last_device,
                };
              })
            : prevEmps.map((pe) => {
                const codeUpper = pe.emp_code.toUpperCase();
                const defCode = shiftTimeToCode(pe.shift_start_time);
                const mergedWk = mergeWeeklyPreservingPM(
                  manualWeeklyLockRef.current[codeUpper],
                  mergeWeeklyPreservingPM(
                    pe.weekly_schedule,
                    weeklyMap[codeUpper],
                    defCode
                  ),
                  defCode
                );
                weeklyMap[codeUpper] = mergedWk;
                return {
                  ...pe,
                  weekly_schedule: mergedWk,
                };
              });

        localStorage.setItem(WEEKLY_SCHED_KEY, JSON.stringify(weeklyMap));
        const nextEmps = ensureLockedEmployees(baseList, weeklyMap, devReg);

        const nextLocs: LocationItem[] =
          rawLocs.length > 0
            ? rawLocs.map((l) => ({
                id: Number(l.id) || 1,
                name: String(l.name || "Kantor Utama"),
                latitude: Number(l.latitude) || DEFAULT_LAT,
                longitude: Number(l.longitude) || DEFAULT_LNG,
                radius_meters: Math.max(
                  10,
                  Number(l.radius_meters) || DEFAULT_RADIUS
                ),
              }))
            : DEFAULT_LOCATIONS;

        setLocations(nextLocs);
        if (nextLocs[0]) {
          localStorage.setItem(LOC_KEY, JSON.stringify(nextLocs[0]));
        }
        setLatInput(String(nextLocs[0]?.latitude ?? DEFAULT_LAT));
        setLngInput(String(nextLocs[0]?.longitude ?? DEFAULT_LNG));
        setRadiusInput(String(nextLocs[0]?.radius_meters ?? DEFAULT_RADIUS));

        setServerEntries((prevEntries) => {
          const nextEntries: TimeEntry[] =
            rawEntries.length > 0
              ? rawEntries.map((item) => {
                  const prevE = prevEntries.find(
                    (pe) => pe.client_uuid === item.client_uuid
                  );
                  const entryType = normalizeEntryType(item.entry_type);
                  const uuid =
                    item.client_uuid ||
                    `srv-${item.id || Math.random().toString(36).slice(2)}`;
                  const devInfo = item.device_info || prevE?.device_info || "";
                  return {
                    ...item,
                    entry_type: entryType,
                    selfie_data: item.selfie_data || prevE?.selfie_data || null,
                    device_info: devInfo,
                    auth_seal:
                      item.auth_seal ||
                      prevE?.auth_seal ||
                      buildPhotoAuthSeal({
                        uuid,
                        empCode: item.emp_code || prevE?.emp_code || "EMP",
                        entryType,
                        punchedAt: item.punched_at,
                        lat: item.latitude ?? prevE?.latitude,
                        lng: item.longitude ?? prevE?.longitude,
                        deviceSummary: devInfo,
                      }),
                    client_uuid: uuid,
                  };
                })
              : rawEntries;

          localStorage.setItem(
            CACHE_KEY,
            JSON.stringify({
              employees: nextEmps,
              locations: nextLocs,
              entries: nextEntries,
            })
          );
          return nextEntries;
        });

        return nextEmps;
      });
    },
    []
  );

  const syncOfflineQueue = useCallback(
    async (queue: TimeEntry[], silent = false) => {
      if (!navigator.onLine || queue.length === 0 || syncInFlightRef.current) {
        return;
      }
      syncInFlightRef.current = true;
      setIsSyncing(true);
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "SUBMIT_PUNCH", punches: queue }),
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.ok) {
          const syncedSet = new Set<string>(
            Array.isArray(data.syncedUuids)
              ? data.syncedUuids.map(String)
              : queue.map((q) => q.client_uuid)
          );
          setOfflineQueue((prev) => {
            const remaining = prev.filter((q) => !syncedSet.has(q.client_uuid));
            localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
            return remaining;
          });
          applyServerState(data);
          if (!silent) {
            notify("ok", `${data.syncedCount || queue.length} data tersinkron.`);
          }
        }
      } catch {
        // Tetap di antrean lokal
      } finally {
        syncInFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [notify, applyServerState]
  );

  const refreshServer = useCallback(
    async (silent = false) => {
      if (!navigator.onLine) {
        setNowMs(Date.now() + offsetRef.current);
        if (!silent) notify("warn", "Offline: jam WIB tersinkronisasi lokal.");
        return;
      }
      setIsSyncing(true);
      try {
        const rawQ = localStorage.getItem(QUEUE_KEY);
        const pending: TimeEntry[] = rawQ ? JSON.parse(rawQ) : [];
        if (pending.length > 0) await syncOfflineQueue(pending, true);

        const res = await fetch(`/api/absen?t=${Date.now()}`, { cache: "no-store" });
        const headerDate = res.headers.get("date");
        let nextOffset = offsetRef.current;
        if (headerDate) {
          const srvMs = new Date(headerDate).getTime();
          if (!isNaN(srvMs)) {
            nextOffset = srvMs - Date.now();
            setServerOffsetMs(nextOffset);
          }
        }
        setNowMs(Date.now() + nextOffset);

        if (res.ok) {
          const data = await res.json();
          if (data?.ok) {
            applyServerState(data);
            if (!silent) {
              notify(
                data.dbConnected ? "ok" : "warn",
                data.dbConnected
                  ? "Terhubung ke Database Neon & Data Admin Realtime Sinkron."
                  : `Peringatan DB: ${data.dbError || "DATABASE_URL belum aktif"}`
              );
            }
          }
        }
      } catch {
        setNowMs(Date.now() + offsetRef.current);
        if (!silent) {
          notify("warn", "Mode lokal/cache aktif; jam WIB tetap berjalan.");
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [notify, syncOfflineQueue, applyServerState]
  );

  useEffect(() => {
    if (!isOnline) return;
    const poller = window.setInterval(() => {
      void refreshServer(true);
    }, 2500);
    return () => clearInterval(poller);
  }, [isOnline, refreshServer]);

  useEffect(() => {
    if (!isOnline || offlineQueue.length === 0) return;
    const timer = window.setInterval(() => {
      void syncOfflineQueue(offlineQueue, true);
    }, 1500);
    return () => clearInterval(timer);
  }, [isOnline, offlineQueue, syncOfflineQueue]);

  const requestCurrentGps = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setGpsStatusText("GPS browser tidak tersedia.");
      return;
    }
    setGpsStatusText("Mengambil posisi GPS...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(7));
        const lng = Number(pos.coords.longitude.toFixed(7));
        setGpsCoords({ lat, lng });
        setGpsStatusText(`GPS aktif: ${lat}, ${lng}`);
      },
      (err) => {
        setGpsStatusText(
          err.code === 1
            ? "Izin lokasi ditolak. Aktifkan izin GPS di browser."
            : "Sinyal GPS lemah. Coba ambil ulang GPS."
        );
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 30000 }
    );
  }, []);

  useEffect(() => {
    const flushNow = () => {
      const onlineNow = navigator.onLine;
      setIsOnline(onlineNow);
      if (onlineNow) {
        void refreshServer(true);
      }
    };

    const onOnline = () => {
      setIsOnline(true);
      void refreshServer(true);
      notify("ok", "Online — menyinkronkan data absen ke database...");
    };
    const onOffline = () => {
      setIsOnline(false);
      notify("warn", "Offline: absensi masuk antrean lokal.");
    };
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        flushNow();
      }
    };
    const onLiveSyncEvent = (ev: Event) => {
      const custom = ev as CustomEvent<{
        posterCleared?: boolean;
        weeklySchedules?: Record<string, WeeklyScheduleMap>;
      }>;
      if (custom.detail?.posterCleared) {
        setPosterCleared(true);
        posterClearedRef.current = true;
        setSchedulePoster(null);
        setSchedulePreview([]);
        setScheduleFileName("Tidak ada file yang dipilih");
        setScheduleImageZoomOpen(false);
      }
      if (custom.detail?.weeklySchedules) {
        const wm = custom.detail.weeklySchedules;
        setEmployees((prev) =>
          ensureLockedEmployees(prev, wm, loadDeviceRegistry())
        );
      }
    };
    const onStorageSync = (ev: StorageEvent) => {
      if (ev.key === SCHEDULE_CLEARED_KEY) {
        if (ev.newValue === "1") {
          setPosterCleared(true);
          posterClearedRef.current = true;
          setSchedulePoster(null);
          setSchedulePreview([]);
          setScheduleFileName("Tidak ada file yang dipilih");
          setScheduleImageZoomOpen(false);
        } else {
          setPosterCleared(false);
          posterClearedRef.current = false;
        }
      }
      if (ev.key === SCHEDULE_POSTER_KEY) {
        if (ev.newValue && !posterClearedRef.current) {
          try {
            const parsed = JSON.parse(ev.newValue) as UploadedSchedulePoster;
            setSchedulePoster(parsed);
            setScheduleFileName(parsed.fileName || "Jadwal PDF");
          } catch {
            // Abaikan
          }
        } else if (!ev.newValue) {
          setSchedulePoster(null);
          setSchedulePreview([]);
          setScheduleFileName("Tidak ada file yang dipilih");
          setScheduleImageZoomOpen(false);
        }
      }
      if (ev.key === WEEKLY_SCHED_KEY) {
        const wm = loadWeeklySchedulesMap();
        setEmployees((prev) =>
          ensureLockedEmployees(prev, wm, loadDeviceRegistry())
        );
      }
      if (ev.key === GEMINI_HEALTH_KEY && ev.newValue) {
        try {
          setGeminiHealth(JSON.parse(ev.newValue) as GeminiServerHealthReport);
        } catch {
          // Abaikan
        }
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("focus", flushNow);
    window.addEventListener("pageshow", flushNow);
    window.addEventListener("storage", onStorageSync);
    window.addEventListener(LIVE_SYNC_EVENT, onLiveSyncEvent);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    const t = window.setTimeout(() => {
      void refreshServer(true);
      void runGeminiServerGuardAndSync({ silent: true, syncToBackend: false });
      requestCurrentGps();
    }, 0);

    return () => {
      clearTimeout(t);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("focus", flushNow);
      window.removeEventListener("pageshow", flushNow);
      window.removeEventListener("storage", onStorageSync);
      window.removeEventListener(LIVE_SYNC_EVENT, onLiveSyncEvent);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      stopQrCam();
      stopSelfieCam();
    };
  }, [
    refreshServer,
    runGeminiServerGuardAndSync,
    requestCurrentGps,
    notify,
    stopQrCam,
    stopSelfieCam,
  ]);

  const handleStaffMemberLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const codeClean = staffLoginCode.trim().toUpperCase();
    const pinClean = staffLoginPin.trim();

    if (!codeClean || !pinClean) {
      notify("err", "Masukkan ID Karyawan dan PIN yang dibuat Admin.");
      return;
    }

    setIsLoggingInStaff(true);
    const devInfo = collectHpDeviceSystemInfo(new Date(nowMs).toISOString());
    setCurrentHpDevice(devInfo);

    let matched: Employee | undefined;

    if (navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "VERIFY_LOGIN",
            payload: {
              emp_code: codeClean,
              pin_code: pinClean,
              device_detail: devInfo,
            },
          }),
          cache: "no-store",
        });
        const data = await res.json();
        if (res.ok && data?.ok && data.matchedEmployee) {
          applyServerState(data);
          matched = data.matchedEmployee as Employee;
        } else if (res.status === 401) {
          setIsLoggingInStaff(false);
          notify(
            "err",
            data?.error ||
              "ID Karyawan atau PIN salah / belum sinkron di server Admin."
          );
          return;
        }
      } catch {
        // Fallback ke daftar karyawan lokal jika jaringan terputus
      }
    }

    if (!matched) {
      matched = employees.find(
        (emp) =>
          emp.role === "STAFF" &&
          emp.emp_code.trim().toUpperCase() === codeClean &&
          String(emp.pin_code || "").trim() === pinClean
      );
    }

    setIsLoggingInStaff(false);

    if (!matched) {
      notify(
        "err",
        "ID Karyawan atau PIN salah / belum terdaftar di server Admin."
      );
      return;
    }

    const devReg = loadDeviceRegistry();
    devReg[matched.emp_code] = devInfo;
    localStorage.setItem(DEVICE_REG_KEY, JSON.stringify(devReg));

    setEmployees((prev) =>
      prev.map((emp) =>
        emp.emp_code.toUpperCase() === matched!.emp_code.toUpperCase()
          ? { ...emp, last_device: devInfo }
          : emp
      )
    );

    setStaffEmpId(Number(matched.id));
    setStaffEmpCode(matched.emp_code.toUpperCase());
    localStorage.setItem(STAFF_EMP_KEY, String(matched.id));
    localStorage.setItem(STAFF_EMP_CODE_KEY, matched.emp_code.toUpperCase());
    localStorage.setItem(STAFF_SESSION_KEY, "1");
    setIsStaffLoggedIn(true);
    setStaffLoginPin("");

    notify(
      "ok",
      `Login berhasil: ${matched.full_name} (${matched.emp_code}) • Data & jadwal sinkron dari Admin!`
    );
  };

  const handleStaffMemberLogout = () => {
    stopQrCam();
    stopSelfieCam();
    localStorage.removeItem(STAFF_SESSION_KEY);
    setIsStaffLoggedIn(false);
    setStaffLoginCode("");
    setStaffLoginPin("");
    notify("ok", "Sesi akun anggota ditutup. Masukkan ID & PIN untuk login.");
  };

  const targetLocation = useMemo(() => {
    const loc = locations[0] || DEFAULT_LOCATIONS[0];
    return {
      latitude: Number(loc.latitude),
      longitude: Number(loc.longitude),
      radius_meters: Math.max(10, Number(loc.radius_meters) || DEFAULT_RADIUS),
    };
  }, [locations]);

  const geofence = useMemo(() => {
    if (!gpsCoords) return null;
    const dist = haversineMeters(
      gpsCoords.lat,
      gpsCoords.lng,
      targetLocation.latitude,
      targetLocation.longitude
    );
    return {
      distance: dist,
      inside: dist <= targetLocation.radius_meters,
    };
  }, [gpsCoords, targetLocation]);

  const geofenceLabel = useMemo(() => {
    if (!geofence) {
      return `${gpsStatusText} • Target (${targetLocation.latitude}, ${targetLocation.longitude}) • Radius ${targetLocation.radius_meters}m`;
    }
    return `GPS: Jarak ${geofence.distance}m / ${targetLocation.radius_meters}m (${
      geofence.inside ? "Aman • Di Dalam Radius" : "Di Luar Radius Kantor"
    })`;
  }, [geofence, gpsStatusText, targetLocation]);

  const allEntries = useMemo(() => {
    const seen = new Set(serverEntries.map((e) => e.client_uuid));
    const pending = offlineQueue.filter((q) => !seen.has(q.client_uuid));
    return [...pending, ...serverEntries].sort(
      (a, b) =>
        new Date(b.punched_at).getTime() - new Date(a.punched_at).getTime()
    );
  }, [serverEntries, offlineQueue]);

  const todayStr = getJakartaDateStr(syncedIsoNow);

  const attendanceGuard = useMemo(() => {
    if (!activeUser) {
      return {
        hasClockInToday: false,
        hasClockOutToday: false,
        inCooldown: false,
        remainingText: "",
        lastEntry: null as TimeEntry | null,
      };
    }

    const mineAll = allEntries
      .filter(
        (e) =>
          Number(e.employee_id) === Number(activeUser.id) ||
          (e.emp_code &&
            e.emp_code.toUpperCase() === activeUser.emp_code.toUpperCase())
      )
      .sort(
        (a, b) =>
          new Date(b.punched_at).getTime() - new Date(a.punched_at).getTime()
      );

    const mineToday = mineAll.filter(
      (e) => getJakartaDateStr(e.punched_at) === todayStr
    );

    const hasClockInToday = mineToday.some((e) => e.entry_type === "CLOCK_IN");
    const hasClockOutToday = mineToday.some((e) => e.entry_type === "CLOCK_OUT");

    const last = mineAll[0] || null;
    if (!last) {
      return {
        hasClockInToday,
        hasClockOutToday,
        inCooldown: false,
        remainingText: "",
        lastEntry: null,
      };
    }

    const diff = nowMs - new Date(last.punched_at).getTime();
    if (diff >= 0 && diff < SIX_HOURS_MS) {
      const remMins = Math.ceil((SIX_HOURS_MS - diff) / 60000);
      const h = Math.floor(remMins / 60);
      const m = remMins % 60;
      return {
        hasClockInToday,
        hasClockOutToday,
        inCooldown: true,
        remainingText: h > 0 ? `${h} jam ${m} menit` : `${m} menit`,
        lastEntry: last,
      };
    }

    return {
      hasClockInToday,
      hasClockOutToday,
      inCooldown: false,
      remainingText: "",
      lastEntry: last,
    };
  }, [activeUser, allEntries, todayStr, nowMs]);

  const isActionLocked = (actionType: "CLOCK_IN" | "CLOCK_OUT") => {
    if (actionType === "CLOCK_IN" && attendanceGuard.hasClockInToday) {
      return true;
    }
    if (actionType === "CLOCK_OUT" && attendanceGuard.hasClockOutToday) {
      return true;
    }
    return attendanceGuard.inCooldown;
  };

  const startScannerCamera = async () => {
    try {
      stopSelfieCam();
      setQrCameraOn(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      if (qrVideoRef.current) {
        qrVideoRef.current.srcObject = stream;
        await qrVideoRef.current.play();
      }
      const BD = (
        window as unknown as {
          BarcodeDetector?: new (opts: {
            formats: string[];
          }) => BarcodeDetectorInstance;
        }
      ).BarcodeDetector;

      if (BD) {
        const detector = new BD({
          formats: ["qr_code", "code_128", "code_39", "ean_13"],
        });
        const step = async () => {
          if (!qrVideoRef.current || !qrVideoRef.current.srcObject) return;
          try {
            const codes = await detector.detect(qrVideoRef.current);
            const raw = (codes[0]?.rawValue || codes[0]?.raw_value || "")
              .trim()
              .toUpperCase();
            if (raw) {
              setQrInput(raw);
              stopQrCam();
              notify("ok", `Barcode/QR terbaca: ${raw}`);
              return;
            }
          } catch {
            // Lanjutkan scan
          }
          qrRafRef.current = requestAnimationFrame(step);
        };
        qrRafRef.current = requestAnimationFrame(step);
      } else {
        notify(
          "warn",
          "Kamera scanner aktif. Ketik kode manual jika tidak terbaca otomatis."
        );
      }
    } catch {
      setQrCameraOn(false);
      notify("warn", "Kamera terkendala. Masukkan kode barcode/QR manual.");
    }
  };

  const runFaceLoop = useCallback(() => {
    const FD = (
      window as unknown as {
        FaceDetector?: new (opts?: {
          fastMode?: boolean;
          maxDetectedFaces?: number;
        }) => FaceDetectorInstance;
      }
    ).FaceDetector;

    if (!FD) {
      setFaceStatus("fallback");
      setFaceText(
        "Kamera depan aktif; klik Ambil Foto Selfie untuk cap waktu & lokasi."
      );
      return;
    }

    const detector = new FD({ fastMode: true, maxDetectedFaces: 1 });
    setFaceStatus("scanning");
    setFaceText("Mendeteksi wajah di kamera depan...");

    const loop = async () => {
      if (!selfieVideoRef.current || !selfieVideoRef.current.srcObject) return;
      try {
        const faces = await detector.detect(selfieVideoRef.current);
        if (faces.length > 0) {
          setFaceStatus("detected");
          setFaceText("Wajah terdeteksi! Klik Ambil Foto Selfie.");
        } else {
          setFaceStatus("no_face");
          setFaceText("Wajah belum terlihat di kamera depan.");
        }
      } catch {
        setFaceStatus("fallback");
        setFaceText("Klik Ambil Foto Selfie untuk menyimpan foto.");
        return;
      }
      faceRafRef.current = requestAnimationFrame(loop);
    };
    faceRafRef.current = requestAnimationFrame(loop);
  }, []);

  const openSelfieCamera = async (forAction?: "CLOCK_IN" | "CLOCK_OUT") => {
    try {
      if (forAction) setSelectedAction(forAction);
      stopQrCam();
      stopSelfieCam();
      setCapturedSelfie(null);
      setSelfieCameraOn(true);

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "user" },
            width: { ideal: 480 },
            height: { ideal: 480 },
          },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        });
      }

      if (selfieVideoRef.current) {
        selfieVideoRef.current.srcObject = stream;
        await selfieVideoRef.current.play();
      }
      runFaceLoop();
    } catch {
      setSelfieCameraOn(false);
      notify("err", "Izinkan kamera depan untuk selfie absen masuk/keluar.");
    }
  };

  const takeSelfiePhoto = async () => {
    if (!selfieVideoRef.current || !selfieCanvasRef.current) return;
    const FD = (
      window as unknown as {
        FaceDetector?: new (opts?: {
          fastMode?: boolean;
          maxDetectedFaces?: number;
        }) => FaceDetectorInstance;
      }
    ).FaceDetector;

    let detected = faceStatus === "detected";
    if (!detected && FD) {
      try {
        const detector = new FD({ fastMode: true, maxDetectedFaces: 1 });
        const faces = await detector.detect(selfieVideoRef.current);
        detected = faces.length > 0;
      } catch {
        detected = false;
      }
    }

    if (FD && !detected) {
      setFaceStatus("no_face");
      setFaceText("Wajah tidak terdeteksi. Arahkan wajah ke kamera depan.");
      notify("err", "Wajah belum terdeteksi!");
      return;
    }

    const c = selfieCanvasRef.current;
    const width = 480;
    const height = 480;
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(selfieVideoRef.current, 0, 0, width, height);
    ctx.restore();

    const stampMs = Date.now() + offsetRef.current;
    const wibStamp = formatFullTimestampWIB(stampMs);
    const latVal = gpsCoords?.lat ?? targetLocation.latitude;
    const lngVal = gpsCoords?.lng ?? targetLocation.longitude;
    const distVal = geofence ? `${geofence.distance}m` : "GPS";
    const radiusStatus = geofence
      ? geofence.inside
        ? "IN RADIUS"
        : "OUT RADIUS"
      : "CAM VERIFIED";
    const faceTag = FD
      ? detected
        ? "FACE VERIFIED"
        : "CAM LIVE"
      : "CAM LIVE";
    const actionLabel = selectedAction === "CLOCK_OUT" ? "KELUAR" : "MASUK";
    const userLabel = activeUser
      ? `${activeUser.full_name} • ${activeUser.emp_code}`
      : "KARYAWAN";

    ctx.fillStyle = "rgba(11, 18, 32, 0.82)";
    ctx.fillRect(10, 10, width - 20, 26);
    ctx.fillStyle = "#34D399";
    ctx.font = "bold 11px monospace";
    ctx.fillText(
      `TIMEMARK VERIFIED • ${actionLabel} • ${faceTag} • ${radiusStatus}`,
      16,
      27
    );

    const boxH = 104;
    const boxY = height - boxH - 10;
    ctx.fillStyle = "rgba(11, 18, 32, 0.86)";
    ctx.fillRect(10, boxY, width - 20, boxH);

    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, boxY, width - 20, boxH);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(wibStamp, 18, boxY + 20);

    ctx.fillStyle = "#BAE6FD";
    ctx.font = "bold 11px sans-serif";
    ctx.fillText(userLabel, 18, boxY + 38);

    ctx.fillStyle = "#86EFAC";
    ctx.font = "11px monospace";
    ctx.fillText(
      `GPS: ${latVal}, ${lngVal} (${distVal}/${targetLocation.radius_meters}m)`,
      18,
      boxY + 56
    );

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "10px sans-serif";
    const devText = currentHpDevice.summary.slice(0, 62);
    ctx.fillText(`Device: ${devText}`, 18, boxY + 74);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "10px monospace";
    ctx.fillText(`QR: ${officeQrCode} • LatLng Verified`, 18, boxY + 91);

    const dataUrl = c.toDataURL("image/jpeg", 0.78);
    setCapturedSelfie(dataUrl);
    setFaceStatus(FD ? "detected" : "fallback");
    setFaceText(
      `Foto TimeMark (${actionLabel}) siap dengan cap waktu, lokasi & verifikasi.`
    );
    stopSelfieCam();
    notify(
      "ok",
      `Foto selfie ${actionLabel} dengan watermark waktu & lokasi berhasil diambil.`
    );
  };

  const submitAttendance = async (
    typeOverride?: "CLOCK_IN" | "CLOCK_OUT",
    manualCodeOverride?: string
  ) => {
    unlockAudioContext();
    if (!activeUser) return;
    const syncedNow = Date.now() + offsetRef.current;
    setNowMs(syncedNow);

    const entryType = typeOverride || selectedAction;

    if (entryType === "CLOCK_IN" && attendanceGuard.hasClockInToday) {
      notify(
        "err",
        "Sudah absen MASUK 1 kali hari ini (tidak bisa absen ganda). Hubungi Admin jika perlu reset/hapus data."
      );
      return;
    }

    if (entryType === "CLOCK_OUT" && attendanceGuard.hasClockOutToday) {
      notify(
        "err",
        "Sudah absen KELUAR 1 kali hari ini (tidak bisa absen ganda). Hubungi Admin jika perlu reset/hapus data."
      );
      return;
    }

    if (attendanceGuard.inCooldown) {
      notify(
        "err",
        `Harus menunggu 6 jam setelah absen terakhir (sisa ${attendanceGuard.remainingText}).`
      );
      return;
    }

    const enteredCode = (manualCodeOverride ?? qrInput).trim().toUpperCase();
    const effectiveQr =
      enteredCode ||
      officeQrCode.trim().toUpperCase() ||
      "ABSENSI-KANTOR-MPI-BTG";

    if (enteredCode && enteredCode !== officeQrCode.trim().toUpperCase()) {
      notify(
        "err",
        `Kode Barcode/QR salah! Gunakan QR resmi (${officeQrCode}).`
      );
      return;
    }

    if (isKaryawanMode) {
      if (!gpsCoords) {
        notify("err", "Aktifkan GPS lokasi untuk memverifikasi titik absen.");
        return;
      }
      if (geofence && !geofence.inside) {
        notify(
          "err",
          `Di luar radius kantor (${geofence.distance}m > ${targetLocation.radius_meters}m).`
        );
        return;
      }
      if (!capturedSelfie) {
        notify(
          "err",
          `Wajib ambil foto selfie kamera depan sebelum absen ${
            entryType === "CLOCK_IN" ? "MASUK" : "KELUAR"
          }.`
        );
        void openSelfieCamera(entryType);
        return;
      }
    }

    const punchedAtIso = new Date(syncedNow).toISOString();
    const devInfo = collectHpDeviceSystemInfo(punchedAtIso);
    setCurrentHpDevice(devInfo);

    const devReg = loadDeviceRegistry();
    devReg[activeUser.emp_code] = devInfo;
    localStorage.setItem(DEVICE_REG_KEY, JSON.stringify(devReg));
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.emp_code.toUpperCase() === activeUser.emp_code.toUpperCase()
          ? { ...emp, last_device: devInfo }
          : emp
      )
    );

    const shiftToday = getEmployeeShiftForIso(activeUser, punchedAtIso);
    const lateInfo =
      entryType === "CLOCK_IN"
        ? calcLateDetail(punchedAtIso, shiftToday.startTime)
        : { rawDiffMinutes: 0, lateMinutes: 0, isLate: false, statusNote: "" };

    const uuid =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${syncedNow}-${Math.random().toString(36).slice(2)}`;

    const latVal = gpsCoords?.lat ?? targetLocation.latitude;
    const lngVal = gpsCoords?.lng ?? targetLocation.longitude;
    const locStampNote = `TimeMark GPS ${latVal}, ${lngVal} (${
      geofence?.distance ?? 0
    }m)`;
    const authSeal = buildPhotoAuthSeal({
      uuid,
      empCode: activeUser.emp_code,
      entryType,
      punchedAt: punchedAtIso,
      lat: latVal,
      lng: lngVal,
      deviceSummary: devInfo.summary,
    });

    const newPunch: TimeEntry = {
      client_uuid: uuid,
      employee_id: Number(activeUser.id),
      entry_type: entryType,
      punched_at: punchedAtIso,
      is_offline_sync: !navigator.onLine,
      qr_code: effectiveQr,
      mode: capturedSelfie
        ? "TIMEMARK + BARCODE + WAJAH"
        : enteredCode
        ? "BARCODE + GPS"
        : "MANUAL KLIK",
      notes: lateInfo.isLate
        ? `${lateInfo.statusNote} • ${locStampNote}`
        : locStampNote,
      latitude: latVal,
      longitude: lngVal,
      distance_meters: geofence?.distance ?? 0,
      is_within_geofence: geofence ? geofence.inside : true,
      selfie_data: capturedSelfie,
      face_detected: Boolean(capturedSelfie && faceStatus !== "no_face"),
      auth_seal: authSeal,
      full_name: activeUser.full_name,
      emp_code: activeUser.emp_code,
      device_info: devInfo.summary,
    };

    const nextQueue = [newPunch, ...offlineQueue];
    setOfflineQueue(nextQueue);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(nextQueue));
    setQrInput("");
    setCapturedSelfie(null);
    setFaceStatus("idle");
    setFaceText("Arahkan wajah ke kamera depan lalu klik Ambil Foto Selfie.");

    if (entryType === "CLOCK_IN") {
      if (isAdminServer) {
        speakIndonesian("Terimakasih Sudah Hadir, Selamat Bertempur");
      } else if (lateInfo.isLate) {
        speakIndonesian(
          `Perhatian, ${activeUser.full_name} terlambat ${lateInfo.lateMinutes} menit dari jam masuk ${shiftToday.startTime}.`
        );
      } else {
        speakIndonesian(
          `Absen masuk ${activeUser.full_name} tercatat tepat waktu.`
        );
      }
    } else {
      speakIndonesian("Terimakasih, semoga selamat sampai rumah");
    }

    if (navigator.onLine) {
      await syncOfflineQueue(nextQueue, true);
      await refreshServer(true);
    }
    notify(
      "ok",
      entryType === "CLOCK_IN"
        ? lateInfo.isLate
          ? `Absen MASUK tercatat (TERLAMBAT ${lateInfo.lateMinutes} menit)!`
          : "Terimakasih Sudah Hadir, Selamat Bertempur!"
        : "Terimakasih, semoga selamat sampai rumah!"
    );
  };

  const lockDeviceToKaryawan = () => {
    stopQrCam();
    stopSelfieCam();
    localStorage.setItem(DEVICE_LOCK_KEY, "1");
    localStorage.removeItem(AUTH_SERVER_KEY);
    localStorage.removeItem(STAFF_SESSION_KEY);
    setIsDeviceLockedKaryawan(true);
    setIsStaffLoggedIn(false);
    setIsPrivilegedAuthed(false);
    setServerMode("KARYAWAN");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("server", "karyawan");
      window.history.replaceState({}, "", url.toString());
    }
    notify(
      "ok",
      "Perangkat dikunci ke Server Karyawan. Silakan login per anggota dengan ID & PIN."
    );
  };

  const verifyPrivilegedLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const expectedPin =
      activeUser?.pin_code || (isManagerServer ? "2026" : "0000");
    if (pinEntry.trim() === expectedPin) {
      localStorage.setItem(AUTH_SERVER_KEY, serverMode);
      setIsPrivilegedAuthed(true);
      setPinEntry("");
      notify("ok", `Login ${serverMode} berhasil.`);
    } else {
      notify("err", `PIN ${serverMode} salah.`);
    }
  };

  const latestLateAlertToday = useMemo(() => {
    const todayIns = allEntries
      .filter(
        (e) =>
          e.entry_type === "CLOCK_IN" &&
          getJakartaDateStr(e.punched_at) === todayStr
      )
      .sort(
        (a, b) =>
          new Date(b.punched_at).getTime() - new Date(a.punched_at).getTime()
      );

    for (const item of todayIns) {
      if (item.client_uuid === dismissedLateUuid) continue;
      const emp = employees.find(
        (e) =>
          Number(e.id) === Number(item.employee_id) ||
          (item.emp_code &&
            e.emp_code.toUpperCase() === item.emp_code.toUpperCase())
      );
      const shift = getEmployeeShiftForIso(emp, item.punched_at);
      const detail = calcLateDetail(item.punched_at, shift.startTime);
      if (detail.isLate) {
        return {
          uuid: item.client_uuid,
          employeeName: item.full_name || emp?.full_name || "Karyawan",
          empCode: item.emp_code || emp?.emp_code || "",
          lateMinutes: detail.lateMinutes,
          shiftLabel: `${shift.code} (${shift.rangeLabel})`,
          punchedTime: formatTimeWIB(item.punched_at),
          statusNote: detail.statusNote,
        };
      }
    }
    return null;
  }, [allEntries, todayStr, employees, dismissedLateUuid]);

  const summaryToday = useMemo(() => {
    const todayEntries = allEntries.filter(
      (e) => getJakartaDateStr(e.punched_at) === todayStr
    );
    const inIds = new Set<string>();
    const outIds = new Set<string>();
    let lateCount = 0;

    for (const item of todayEntries) {
      const emp = employees.find(
        (e) =>
          Number(e.id) === Number(item.employee_id) ||
          (item.emp_code &&
            e.emp_code.toUpperCase() === item.emp_code.toUpperCase())
      );
      const key = emp?.emp_code || String(item.employee_id);
      if (item.entry_type === "CLOCK_IN") {
        inIds.add(key);
        const shift = getEmployeeShiftForIso(emp, item.punched_at);
        if (calcLateDetail(item.punched_at, shift.startTime).isLate) {
          lateCount++;
        }
      } else if (item.entry_type === "CLOCK_OUT") {
        outIds.add(key);
      }
    }

    return {
      masuk: inIds.size,
      terlambat: lateCount,
      keluar: outIds.size,
    };
  }, [allEntries, todayStr, employees]);

  const separatedEmployeeReport = useMemo(() => {
    const selectedEmp =
      staffList.find(
        (e) =>
          String(e.id) === reportEmpFilter ||
          e.emp_code.toUpperCase() === reportEmpFilter.toUpperCase()
      ) || staffList[0];

    const limitDays =
      reportFilter === "Harian" ? 1 : reportFilter === "Mingguan" ? 7 : 31;
    const minMs = nowMs - limitDays * 86400000;

    const entries = selectedEmp
      ? allEntries.filter((e) => {
          const sameEmp =
            Number(e.employee_id) === Number(selectedEmp.id) ||
            (e.emp_code &&
              e.emp_code.toUpperCase() === selectedEmp.emp_code.toUpperCase());
          if (!sameEmp) return false;
          if (reportFilter === "Harian") {
            return getJakartaDateStr(e.punched_at) === todayStr;
          }
          return new Date(e.punched_at).getTime() >= minMs;
        })
      : [];

    const masukCount = entries.filter((e) => e.entry_type === "CLOCK_IN").length;
    const keluarCount = entries.filter((e) => e.entry_type === "CLOCK_OUT").length;
    const telatMenit = entries.reduce((acc, item) => {
      if (item.entry_type !== "CLOCK_IN") return acc;
      const shift = getEmployeeShiftForIso(selectedEmp, item.punched_at);
      return acc + calcLateDetail(item.punched_at, shift.startTime).lateMinutes;
    }, 0);

    return {
      selectedEmp,
      entries,
      masukCount,
      keluarCount,
      telatMenit,
    };
  }, [staffList, reportEmpFilter, reportFilter, nowMs, allEntries, todayStr]);

  const filteredEntries = separatedEmployeeReport.entries;

  const employeePhotoCards = useMemo(() => {
    const baseStaff = employees.filter((e) => e.role === "STAFF");
    const targetStaff =
      photoEmpFilter === "ALL"
        ? baseStaff
        : baseStaff.filter(
            (e) =>
              String(e.id) === photoEmpFilter ||
              e.emp_code.toUpperCase() === photoEmpFilter.toUpperCase()
          );

    const dateTarget = photoDateFilter || todayStr;

    return targetStaff.map((emp) => {
      const matches = allEntries
        .filter((e) => {
          const sameEmp =
            Number(e.employee_id) === Number(emp.id) ||
            (e.emp_code &&
              e.emp_code.toUpperCase() === emp.emp_code.toUpperCase());
          if (!sameEmp) return false;
          if (!dateTarget) return true;
          return getJakartaDateStr(e.punched_at) === dateTarget;
        })
        .sort(
          (a, b) =>
            new Date(a.punched_at).getTime() - new Date(b.punched_at).getTime()
        );

      const inEntry = matches.find((m) => m.entry_type === "CLOCK_IN");
      const outEntry = [...matches]
        .reverse()
        .find((m) => m.entry_type === "CLOCK_OUT");
      const latestWithPhoto =
        [...matches].reverse().find((m) => Boolean(m.selfie_data)) ||
        outEntry ||
        inEntry;

      const refIso =
        latestWithPhoto?.punched_at || `${dateTarget}T07:00:00+07:00`;
      const latVal = latestWithPhoto?.latitude ?? targetLocation.latitude;
      const lngVal = latestWithPhoto?.longitude ?? targetLocation.longitude;
      const withinGeo =
        latestWithPhoto?.is_within_geofence !== undefined
          ? Boolean(latestWithPhoto.is_within_geofence)
          : true;
      const hasPhoto = Boolean(
        inEntry?.selfie_data || outEntry?.selfie_data
      );
      const devSum =
        latestWithPhoto?.device_info ||
        emp.last_device?.summary ||
        "Perangkat Terdaftar";

      const seal =
        latestWithPhoto?.auth_seal ||
        buildPhotoAuthSeal({
          uuid: latestWithPhoto?.client_uuid || `${emp.emp_code}-${dateTarget}`,
          empCode: emp.emp_code,
          entryType: latestWithPhoto?.entry_type || "CLOCK_IN",
          punchedAt: refIso,
          lat: latVal,
          lng: lngVal,
          deviceSummary: devSum,
        });

      const isAuthentic = hasPhoto && withinGeo && Boolean(refIso);

      return {
        emp,
        dateStr: dateTarget,
        dayName: formatDayWIB(refIso),
        dateYearLabel: formatDateYearWIB(refIso),
        inEntry,
        outEntry,
        inTimeWib: inEntry ? formatTimeWIB(inEntry.punched_at) : "-",
        outTimeWib: outEntry ? formatTimeWIB(outEntry.punched_at) : "-",
        coordsLabel: `${latVal}, ${lngVal}`,
        authStatus: isAuthentic
          ? "TERVERIFIKASI AUTENTIK"
          : hasPhoto
          ? "PERLU CEK RADIUS GPS"
          : "BELUM ADA FOTO",
        isAuthentic,
        authSeal: seal,
        deviceSummary: devSum,
      };
    });
  }, [employees, allEntries, photoEmpFilter, photoDateFilter, todayStr, targetLocation]);

  const handleDownloadPhotoAsset = (params: {
    dataUrl: string;
    empCode: string;
    typeLabel: "MASUK" | "KELUAR";
    dateStr: string;
    timeWib: string;
    coordsLabel: string;
    authSeal: string;
  }) => {
    const safeCode = params.empCode.replace(/[^A-Za-z0-9._-]/g, "_");
    const safeTime = params.timeWib.replace(/[^0-9]/g, "");
    const a = document.createElement("a");
    a.href = params.dataUrl;
    a.download = `VERIF_${safeCode}_${params.typeLabel}_${params.dateStr}_${safeTime}.jpg`;
    a.click();
    notify(
      "ok",
      `Foto ${params.typeLabel} ${params.empCode} (${params.coordsLabel} • ${params.authSeal}) diunduh.`
    );
  };

  const toggleReportUuid = (uuid: string) => {
    setSelectedReportUuids((prev) =>
      prev.includes(uuid) ? prev.filter((u) => u !== uuid) : [...prev, uuid]
    );
  };

  const toggleSelectAllReport = () => {
    if (
      filteredEntries.length > 0 &&
      selectedReportUuids.length === filteredEntries.length
    ) {
      setSelectedReportUuids([]);
    } else {
      setSelectedReportUuids(filteredEntries.map((e) => e.client_uuid));
    }
  };

  const handleDeleteSchedulePdf = async () => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat menghapus file input jadwal PDF & gambar jadwal."
      );
      return;
    }

    setPosterCleared(true);
    posterClearedRef.current = true;
    setSchedulePoster(null);
    setSchedulePreview([]);
    setScheduleFileName("Tidak ada file yang dipilih");
    setScheduleImageZoomOpen(false);
    setSchedulePosterClearedFlag(true);
    broadcastLiveSync({ posterCleared: true });

    if (scheduleInputRef.current) {
      scheduleInputRef.current.value = "";
    }

    if (navigator.onLine) {
      try {
        await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "DELETE_SCHEDULE_POSTER",
            payload: { posterCleared: true },
          }),
          cache: "no-store",
        });
      } catch {
        // Tetap terhapus lokal & sinkron lintas tab
      }
    }

    void runGeminiServerGuardAndSync({
      silent: true,
      targetPoster: null,
      forceCleared: true,
      syncToBackend: false,
    });

    notify(
      "ok",
      "File PDF & gambar jadwal keberangkatan berhasil dihapus dan disembunyikan dari dashboard."
    );
  };

  const handleScheduleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat memasukkan file jadwal PDF di dasbor Admin."
      );
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      notify(
        "err",
        "Gunakan file PDF jadwal resmi yang dibuat Admin (.pdf)."
      );
      if (scheduleInputRef.current) scheduleInputRef.current.value = "";
      return;
    }

    setScheduleFileName(file.name);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const parsed = parseScheduleLines(
        extractLinesFromPdfBytes(bytes),
        employees
      );
      setSchedulePreview(parsed);

      const weeklyMap = loadWeeklySchedulesMap();
      const updatedEmployees = employees.map((emp) => {
        const match = parsed.find(
          (r) =>
            r.emp_code.toLowerCase() === emp.emp_code.toLowerCase() ||
            r.full_name.toLowerCase() === emp.full_name.toLowerCase()
        );
        if (!match) return emp;
        const nextWeekly: WeeklyScheduleMap = mergeWeeklyPreservingPM(
          match.weekly,
          emp.weekly_schedule || buildDefaultWeeklySchedule(match.shift_code),
          match.shift_code
        );
        if (!match.weekly) {
          DAYS_OF_WEEK.forEach((d) => {
            if (d !== "Minggu" && nextWeekly[d] !== "P/M") {
              nextWeekly[d] = match.shift_code;
            }
          });
        }
        weeklyMap[emp.emp_code.toUpperCase()] = nextWeekly;
        return {
          ...emp,
          full_name: match.full_name || emp.full_name,
          shift_start_time: match.shift_time,
          weekly_schedule: nextWeekly,
        };
      });

      setPosterCleared(false);
      posterClearedRef.current = false;
      setSchedulePosterClearedFlag(false);
      localStorage.setItem(WEEKLY_SCHED_KEY, JSON.stringify(weeklyMap));
      setEmployees(updatedEmployees);

      const staffOnly = updatedEmployees.filter((emp) => emp.role === "STAFF");
      const uploadedAtLabel = formatFullTimestampWIB(nowMs);
      const posterDataUrl = renderDepartureBoardPosterDataUrl(
        file.name,
        uploadedAtLabel,
        staffOnly,
        parsed
      );

      const posterObj: UploadedSchedulePoster = {
        fileName: file.name,
        uploadedAt: uploadedAtLabel,
        uploadedBy: activeUser?.full_name || "Admin Operasional",
        imageDataUrl: posterDataUrl,
        summaryRows: parsed,
      };

      setSchedulePoster(posterObj);
      localStorage.setItem(SCHEDULE_POSTER_KEY, JSON.stringify(posterObj));
      broadcastLiveSync({ posterCleared: false, weeklySchedules: weeklyMap });

      if (navigator.onLine) {
        try {
          const res = await fetch("/api/absen", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "SAVE_SCHEDULE_POSTER",
              payload: {
                poster: posterObj,
                weeklySchedules: weeklyMap,
                employees: updatedEmployees,
              },
            }),
            cache: "no-store",
          });
          if (res.ok) {
            const data = await res.json();
            applyServerState(data);
          }
        } catch {
          // Tetap tersimpan lokal
        }
      }

      void runGeminiServerGuardAndSync({
        silent: true,
        targetEmployees: updatedEmployees,
        targetPoster: posterObj,
        forceCleared: false,
        syncToBackend: true,
      });

      notify(
        "ok",
        `File PDF ${file.name} berhasil diunggah Admin, dicocokkan AI Gemini & otomatis sinkron ke jadwal keberangkatan!`
      );
    } catch {
      notify("err", `Gagal memproses file PDF ${file.name}.`);
    } finally {
      if (scheduleInputRef.current) scheduleInputRef.current.value = "";
    }
  };

  const getEntriesForExport = () => {
    if (selectedReportUuids.length > 0) {
      const picked = filteredEntries.filter((e) =>
        selectedReportUuids.includes(e.client_uuid)
      );
      if (picked.length > 0) return picked;
    }
    return filteredEntries;
  };

  const buildGroupedTimesheetRows = (entriesToUse: TimeEntry[]) => {
    const groups = new Map<
      string,
      {
        dateStr: string;
        dayName: string;
        empId: number;
        empName: string;
        empCode: string;
        deviceSummary: string;
        shiftInfo: { code: ShiftCode; startTime: string; rangeLabel: string };
        inEntry?: TimeEntry;
        outEntry?: TimeEntry;
      }
    >();

    const chronological = [...entriesToUse].sort(
      (a, b) =>
        new Date(a.punched_at).getTime() - new Date(b.punched_at).getTime()
    );

    for (const item of chronological) {
      const dateStr = getJakartaDateStr(item.punched_at);
      const emp = employees.find(
        (e) =>
          Number(e.id) === Number(item.employee_id) ||
          (item.emp_code &&
            e.emp_code.toUpperCase() === item.emp_code.toUpperCase())
      );
      const key = `${emp?.emp_code || item.employee_id}__${dateStr}`;
      const dayName = new Date(item.punched_at).toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        weekday: "long",
      });
      const devStr =
        item.device_info || emp?.last_device?.summary || "Perangkat HP";

      const existing = groups.get(key) || {
        dateStr,
        dayName,
        empId: Number(item.employee_id),
        empName: item.full_name || emp?.full_name || "Karyawan",
        empCode: item.emp_code || emp?.emp_code || "-",
        deviceSummary: devStr,
        shiftInfo: getEmployeeShiftForIso(emp, item.punched_at),
      };

      if (item.device_info) {
        existing.deviceSummary = item.device_info;
      }

      if (item.entry_type === "CLOCK_IN") {
        if (!existing.inEntry) existing.inEntry = item;
      } else {
        existing.outEntry = item;
      }
      groups.set(key, existing);
    }

    return Array.from(groups.values()).sort((a, b) =>
      b.dateStr.localeCompare(a.dateStr)
    );
  };

  const buildTimesheetHeaderMeta = (
    groupedRows: ReturnType<typeof buildGroupedTimesheetRows>
  ) => {
    const singleEmp =
      separatedEmployeeReport.selectedEmp ||
      employees.find((e) => String(e.id) === reportEmpFilter);

    const memberName = singleEmp
      ? singleEmp.full_name
      : groupedRows[0]?.empName || "ANGGOTA TERPILIH";

    const memberCode = singleEmp
      ? singleEmp.emp_code
      : groupedRows[0]?.empCode || "SECURITY-BTG";

    const periodLabel =
      reportFilter === "Harian"
        ? `Harian (${todayStr})`
        : reportFilter === "Mingguan"
        ? `Mingguan 7 Hari (${todayStr})`
        : `Bulanan 31 Hari (${todayStr})`;

    return {
      memberName,
      memberCode,
      monthLabel: `${periodLabel} • Terpisah Per Karyawan`,
    };
  };

  const runInspection = (format: "XLSX" | "PDF") => {
    if (isKaryawanMode) return;
    const entriesToUse = getEntriesForExport();
    const grouped = buildGroupedTimesheetRows(entriesToUse);
    const meta = buildTimesheetHeaderMeta(grouped);
    const totalLateMins = grouped.reduce((acc, g) => {
      if (!g.inEntry) return acc;
      return (
        acc + calcLateDetail(g.inEntry.punched_at, g.shiftInfo.startTime).lateMinutes
      );
    }, 0);

    setInspectionMode(format);
    setInspectionNote(
      `Inspeksi ${format} [${reportFilter} • ${meta.memberName}]: ${grouped.length} rekap terpisah (${entriesToUse.length} scan) • Total telat (>5 mnt): ${totalLateMins} menit • Data tidak tercampur karyawan lain.`
    );
    notify(
      "ok",
      `Inspeksi ${format} ${reportFilter} untuk ${meta.memberName} selesai.`
    );
  };

  const exportReport = (format: "XLSX" | "CSV" | "PDF") => {
    if (isKaryawanMode) return;
    const entriesToUse = getEntriesForExport();
    const groupedRows = buildGroupedTimesheetRows(entriesToUse);
    const meta = buildTimesheetHeaderMeta(groupedRows);

    const headers = [
      "TANGGAL",
      "HARI",
      "ANGGOTA",
      "DEVICE HP",
      "SHIFT",
      "JAM MASUK",
      "TERAKHIR KELUAR",
      "JAM PENGGAJIAN",
      "JAM REG",
      "TELAT",
      "KETERANGAN",
      "MODE",
    ];

    const periodTag = reportFilter;

    if (format === "CSV") {
      const csvRows = groupedRows.map((g) => {
        const lateInfo = g.inEntry
          ? calcLateDetail(g.inEntry.punched_at, g.shiftInfo.startTime)
          : { lateMinutes: 0, isLate: false, statusNote: "-" };
        return [
          g.dateStr,
          g.dayName,
          `${g.empName} (${g.empCode})`,
          g.deviceSummary,
          g.shiftInfo.code === "OFF"
            ? "OFF (LIBUR)"
            : `${g.shiftInfo.code} (${g.shiftInfo.rangeLabel})`,
          g.inEntry ? formatTimeWIB(g.inEntry.punched_at) : "-",
          g.outEntry ? formatTimeWIB(g.outEntry.punched_at) : "-",
          "0j 00m",
          "0j 00m",
          lateInfo.isLate ? `${lateInfo.lateMinutes}m` : "0m",
          g.inEntry
            ? lateInfo.statusNote
            : g.shiftInfo.code === "OFF"
            ? "LIBUR (OFF)"
            : "HADIR",
          g.inEntry?.mode || g.outEntry?.mode || "BARCODE + GPS",
        ];
      });

      const csv = [
        ["MURINDA", `Laporan Absensi ${periodTag} Terpisah Per Karyawan`],
        ["Periode", meta.monthLabel],
        ["Anggota", meta.memberName],
        ["Kode", meta.memberCode],
        headers,
        ...csvRows,
      ]
        .map((r) =>
          r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")
        )
        .join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Absensi_${periodTag}_${meta.memberName.replace(/\s+/g, "_")}_${todayStr}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const murindaLogoSvg = `<svg width="168" height="36" viewBox="0 0 260 54" xmlns="http://www.w3.org/2000/svg"><text x="0" y="38" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="34" fill="#0B3B8C" letter-spacing="1.2">MURINDA</text><path d="M182 32 L242 10 L214 34 L252 29 L190 46 Z" fill="#DC2626"/><path d="M174 36 L232 16 L208 36 Z" fill="#082A63"/></svg>`;

    const bodyRowsHtml = groupedRows
      .map((g) => {
        const lateInfo = g.inEntry
          ? calcLateDetail(g.inEntry.punched_at, g.shiftInfo.startTime)
          : { lateMinutes: 0, isLate: false, statusNote: "-" };
        const shiftHtml =
          g.shiftInfo.code === "OFF"
            ? `<span style="color:#DC2626;font-weight:900">OFF</span>`
            : `<b>${g.shiftInfo.code}</b> (${g.shiftInfo.rangeLabel})`;
        const telatHtml = lateInfo.isLate
          ? `<span style="color:#DC2626;font-weight:900">${lateInfo.lateMinutes}m</span>`
          : `0m`;
        const ketText = g.inEntry
          ? lateInfo.statusNote
          : g.shiftInfo.code === "OFF"
          ? "LIBUR (OFF)"
          : "HADIR";

        return `<tr>
          <td>${g.dateStr}</td>
          <td>${g.dayName}</td>
          <td><b>${g.empName}</b><br/><span style="font-size:10px;color:#475569">${g.empCode}</span></td>
          <td style="font-size:10px">${g.deviceSummary}</td>
          <td>${shiftHtml}</td>
          <td>${g.inEntry ? formatTimeWIB(g.inEntry.punched_at) : "-"}</td>
          <td>${g.outEntry ? formatTimeWIB(g.outEntry.punched_at) : "-"}</td>
          <td>0j 00m</td>
          <td>0j 00m</td>
          <td>${telatHtml}</td>
          <td>${ketText}</td>
          <td>${g.inEntry?.mode || g.outEntry?.mode || "BARCODE + GPS"}</td>
        </tr>`;
      })
      .join("");

    const sheetHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Laporan Absensi ${periodTag} - ${meta.memberName}</title><style>body{font-family:Arial,sans-serif;color:#082A63;padding:18px}.top{display:flex;align-items:center;gap:18px;border-bottom:3px solid #0B3B8C;padding-bottom:10px;margin-bottom:12px}.title{font-size:20px;font-weight:900;color:#082A63;margin:0}.meta{margin-bottom:14px;font-size:12px;line-height:1.7;color:#082A63}.meta td{border:none;padding:2px 10px 2px 0}.grid{width:100%;border-collapse:collapse;font-size:11px}.grid th{background:#082A63;color:#ffffff;padding:7px 8px;border:1px solid #0B3B8C;text-align:left}.grid td{padding:6px 8px;border:1px solid #94a3b8;color:#0f172a;vertical-align:middle}</style></head><body><div class="top"><div>${murindaLogoSvg}</div><h1 class="title">Laporan Absensi ${periodTag} (${meta.memberName})</h1></div><table class="meta"><tr><td><b>Periode</b></td><td>${meta.monthLabel}</td></tr><tr><td><b>Anggota</b></td><td>${meta.memberName}</td></tr><tr><td><b>Kode</b></td><td>${meta.memberCode}</td></tr></table><table class="grid"><thead><tr>${headers
      .map((h) => `<th>${h}</th>`)
      .join("")}</tr></thead><tbody>${bodyRowsHtml}</tbody></table></body></html>`;

    if (format === "PDF") {
      const printWin = window.open("", "_blank", "width=1050,height=720");
      if (printWin) {
        printWin.document.write(sheetHtml);
        printWin.document.close();
        printWin.focus();
        printWin.print();
      } else {
        window.print();
      }
      return;
    }

    const blob = new Blob([sheetHtml], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `MURINDA_${periodTag}_${meta.memberName.replace(/\s+/g, "_")}_${todayStr}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const startEditEntry = (item: TimeEntry) => {
    if (isKaryawanMode) return;
    setEditingUuid(item.client_uuid);
    setEditId(item.id);
    setEditType(item.entry_type);
    setEditTimeLocal(formatDateTimeLocalWIB(item.punched_at));
    setEditNotes(item.notes || "");
  };

  const commitEditEntry = async () => {
    if (isKaryawanMode || !editingUuid) return;
    const d = editTimeLocal
      ? new Date(`${editTimeLocal}:00+07:00`)
      : new Date(nowMs);
    const nextIso = isNaN(d.getTime())
      ? new Date(nowMs).toISOString()
      : d.toISOString();

    setServerEntries((prev) =>
      prev.map((x) =>
        x.client_uuid === editingUuid
          ? { ...x, entry_type: editType, punched_at: nextIso, notes: editNotes }
          : x
      )
    );
    setOfflineQueue((prev) => {
      const next = prev.map((x) =>
        x.client_uuid === editingUuid
          ? { ...x, entry_type: editType, punched_at: nextIso, notes: editNotes }
          : x
      );
      localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
      return next;
    });

    if (navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "UPDATE_ENTRY",
            payload: {
              id: editId,
              client_uuid: editingUuid,
              entry_type: editType,
              punched_at: nextIso,
              notes: editNotes,
            },
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          applyServerState(data);
        }
      } catch {
        // Pertahankan lokal
      }
    }
    setEditingUuid(null);
    notify("ok", "Waktu & data absen diperbarui.");
  };

  const removeEntry = async (item: TimeEntry) => {
    if (isKaryawanMode) return;
    const nextServer = serverEntries.filter(
      (x) =>
        x.client_uuid !== item.client_uuid && (!item.id || x.id !== item.id)
    );
    const nextQueue = offlineQueue.filter(
      (x) => x.client_uuid !== item.client_uuid
    );

    setServerEntries(nextServer);
    setOfflineQueue(nextQueue);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(nextQueue));

    try {
      const rawCache = localStorage.getItem(CACHE_KEY);
      if (rawCache) {
        const parsedCache = JSON.parse(rawCache);
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            ...parsedCache,
            entries: nextServer,
          })
        );
      }
    } catch {
      // Abaikan error cache
    }

    if (navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "DELETE_ENTRY",
            payload: { id: item.id, client_uuid: item.client_uuid },
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          applyServerState(data);
        }
      } catch {
        // Abaikan error
      }
    }
    notify(
      "ok",
      "Data absen dihapus — status absen anggota tersebut terbuka kembali."
    );
  };

  const beginEditEmployeeCard = (emp: Employee) => {
    const defCode = shiftTimeToCode(emp.shift_start_time);
    const wk = mergeWeeklyPreservingPM(
      emp.weekly_schedule,
      manualWeeklyLockRef.current[emp.emp_code.toUpperCase()],
      defCode
    );
    const todayCode = wk[getJakartaDayKey(syncedIsoNow)] || wk.Senin || defCode;
    setEmpForm({
      id: emp.id,
      emp_code: emp.emp_code,
      full_name: emp.full_name,
      role: emp.role,
      department: emp.department,
      pin_code: emp.pin_code,
      shift_start_time:
        todayCode === "P/M" ? "P/M" : shiftCodeToStartTime(todayCode),
      weekly_schedule: wk,
    });
    if (empFormSectionRef.current) {
      empFormSectionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
    notify(
      "ok",
      `Mode edit aktif untuk ${emp.full_name} (PIN saat ini: ${emp.pin_code}). Pilih kode P, S, M, P/M, atau OFF lalu klik Simpan Edit Karyawan & Jadwal.`
    );
  };

  const saveEmployee = async () => {
    if (
      isKaryawanMode ||
      !empForm.emp_code.trim() ||
      !empForm.full_name.trim()
    ) {
      notify("err", "Isi ID dan Nama Lengkap karyawan.");
      return;
    }
    const cleanCode = empForm.emp_code.trim().toUpperCase();
    const cleanedWeekly = sanitizeWeeklySchedule(
      empForm.weekly_schedule,
      shiftTimeToCode(empForm.shift_start_time)
    );
    const hasAnyPM = DAYS_OF_WEEK.some((d) => cleanedWeekly[d] === "P/M");
    const todayCode =
      cleanedWeekly[getJakartaDayKey(syncedIsoNow)] ||
      cleanedWeekly.Senin ||
      "P";
    const resolvedStartTime =
      hasAnyPM ||
      todayCode === "P/M" ||
      empForm.shift_start_time === "P/M"
        ? "P/M"
        : empForm.shift_start_time || shiftCodeToStartTime(todayCode);

    manualWeeklyLockRef.current[cleanCode] = { ...cleanedWeekly };
    const weeklyMap = loadWeeklySchedulesMap();
    weeklyMap[cleanCode] = { ...cleanedWeekly };
    localStorage.setItem(WEEKLY_SCHED_KEY, JSON.stringify(weeklyMap));

    const payload = {
      id: empForm.id || undefined,
      emp_code: cleanCode,
      full_name: empForm.full_name.trim(),
      role: empForm.role,
      department: empForm.department.trim() || "Security Dormitory Batang",
      pin_code: empForm.pin_code.trim() || "1234",
      shift_start_time: normalizeShiftTime(resolvedStartTime),
      weekly_schedule: { ...cleanedWeekly },
    };

    const matchedExisting = employees.some(
      (e) =>
        (empForm.id && Number(e.id) === Number(empForm.id)) ||
        e.emp_code.toUpperCase() === cleanCode
    );

    const nextEmployeesList = ensureLockedEmployees(
      matchedExisting
        ? employees.map((e) =>
            (empForm.id && Number(e.id) === Number(empForm.id)) ||
            e.emp_code.toUpperCase() === cleanCode
              ? {
                  ...e,
                  ...payload,
                  id: e.id,
                  weekly_schedule: { ...cleanedWeekly },
                }
              : e
          )
        : [
            ...employees,
            {
              ...payload,
              id: Date.now(),
              weekly_schedule: { ...cleanedWeekly },
            },
          ],
      weeklyMap,
      loadDeviceRegistry()
    );

    setEmployees(nextEmployeesList);
    persistWeeklySchedulesFromEmployees(nextEmployeesList);
    broadcastLiveSync({ weeklySchedules: weeklyMap });

    try {
      const rawCache = localStorage.getItem(CACHE_KEY);
      const parsedCache = rawCache ? JSON.parse(rawCache) : {};
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          ...parsedCache,
          employees: nextEmployeesList,
        })
      );
    } catch {
      // Abaikan
    }

    if (navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SAVE_EMPLOYEE",
            payload,
            weeklySchedules: weeklyMap,
            employees: nextEmployeesList,
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok) {
            applyServerState(data);
            setEmpForm({
              id: 0,
              emp_code: "",
              full_name: "",
              role: "STAFF",
              department: "Security Dormitory Batang",
              pin_code: "1001",
              shift_start_time: "07.00",
              weekly_schedule: buildDefaultWeeklySchedule("P"),
            });
            void runGeminiServerGuardAndSync({
              silent: true,
              targetEmployees: nextEmployeesList,
              syncToBackend: true,
            });
            notify(
              "ok",
              `Tersimpan & sinkron realtime: jadwal ${payload.full_name} (termasuk kode P/M) langsung masuk ke dashboard jadwal & anggota!`
            );
            return;
          }
        }
      } catch {
        // Fallback lokal
      }
    }

    setEmpForm({
      id: 0,
      emp_code: "",
      full_name: "",
      role: "STAFF",
      department: "Security Dormitory Batang",
      pin_code: "1001",
      shift_start_time: "07.00",
      weekly_schedule: buildDefaultWeeklySchedule("P"),
    });
    notify(
      "ok",
      `Jadwal ${payload.full_name} (termasuk kode P/M) diperbarui & sinkron realtime ke board Admin & Karyawan.`
    );
  };

  const deleteEmployee = async (emp: Employee) => {
    if (isKaryawanMode) return;
    if (
      LOCKED_STAFF_CODES.includes(
        emp.emp_code.toUpperCase() as (typeof LOCKED_STAFF_CODES)[number]
      )
    ) {
      notify(
        "warn",
        `Kode ${emp.emp_code} dikunci sebagai data anggota inti; gunakan Edit untuk mengubah nama/PIN.`
      );
      return;
    }
    if (navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "DELETE_EMPLOYEE",
            payload: { id: emp.id },
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          applyServerState(data);
        }
      } catch {
        // Abaikan error
      }
    }
    setEmployees((prev) => prev.filter((e) => e.id !== emp.id));
    notify("ok", "Anggota karyawan dihapus.");
  };

  const fillFromCurrentGps = () => {
    if (!("geolocation" in navigator)) {
      notify("err", "GPS tidak tersedia di perangkat ini.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(7));
        const lng = Number(pos.coords.longitude.toFixed(7));
        setLatInput(String(lat));
        setLngInput(String(lng));
        setGpsCoords({ lat, lng });
        notify("ok", `Koordinat terisi dari GPS: ${lat}, ${lng}`);
      },
      () => {
        notify("err", "Gagal membaca GPS saat ini.");
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 30000 }
    );
  };

  const saveCustomLocation = async () => {
    if (isKaryawanMode) return;
    const parsedLat = Number(String(latInput).replace(",", "."));
    const parsedLng = Number(String(lngInput).replace(",", "."));
    const parsedRadius = Math.max(10, Number(radiusInput) || DEFAULT_RADIUS);

    if (
      isNaN(parsedLat) ||
      isNaN(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      notify(
        "err",
        "Masukkan Latitude (-90 s/d 90) dan Longitude (-180 s/d 180) yang valid."
      );
      return;
    }

    const locPayload: LocationItem = {
      id: locations[0]?.id || 1,
      name: locations[0]?.name || "Kantor Utama",
      latitude: parsedLat,
      longitude: parsedLng,
      radius_meters: parsedRadius,
    };

    setLocations([locPayload]);
    setLatInput(String(parsedLat));
    setLngInput(String(parsedLng));
    setRadiusInput(String(parsedRadius));
    localStorage.setItem(LOC_KEY, JSON.stringify(locPayload));

    if (navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SAVE_LOCATION",
            payload: locPayload,
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          applyServerState(data);
        }
      } catch {
        // Tetap tersimpan lokal
      }
    }
    notify(
      "ok",
      `Titik koordinat diperbarui & sinkron ke semua HP: ${parsedLat}, ${parsedLng} (Radius ${parsedRadius}m)`
    );
  };

  const saveOfficeQrToServer = async (nextQr: string) => {
    const clean = nextQr.trim().toUpperCase();
    setOfficeQrCode(clean);
    localStorage.setItem(QR_CODE_KEY, clean);
    if (navigator.onLine && clean) {
      try {
        await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SAVE_QR",
            payload: { qrCode: clean },
          }),
          cache: "no-store",
        });
      } catch {
        // Abaikan
      }
    }
  };

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
    officeQrCode
  )}`;

  const myRecentEntries = useMemo(() => {
    if (!activeUser) return [];
    return allEntries
      .filter(
        (e) =>
          Number(e.employee_id) === Number(activeUser.id) ||
          (e.emp_code &&
            e.emp_code.toUpperCase() === activeUser.emp_code.toUpperCase())
      )
      .slice(0, 5);
  }, [allEntries, activeUser]);

  if (!isKaryawanMode && !isPrivilegedAuthed) {
    return (
      <div className="min-h-screen bg-[#ECEFF4] flex items-center justify-center p-4">
        <form
          onSubmit={verifyPrivilegedLogin}
          className="max-w-sm w-full bg-white rounded-2xl p-5 shadow space-y-3.5 border border-slate-200"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={APP_LOGO_SRC}
                alt="Logo Absensi"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                className="w-8 h-8 rounded-lg object-contain border border-slate-200 bg-slate-50"
              />
              <span className="text-xs font-extrabold uppercase text-slate-900">
                {isManagerServer ? "Server Manager" : "Server Administrator"}
              </span>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[9px] font-extrabold ${
                isManagerServer
                  ? "bg-amber-100 text-amber-800"
                  : "bg-indigo-100 text-indigo-800"
              }`}
            >
              {serverMode}
            </span>
          </div>

          <div className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg">
            {indonesiaClockWIB}
          </div>

          {toast && (
            <div className="px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold">
              {toast.text}
            </div>
          )}

          <p className="text-xs text-slate-500">
            Masukkan PIN {serverMode} ({activeUser?.full_name}) untuk akses penuh
            dasbor.
          </p>

          <input
            type="password"
            inputMode="numeric"
            placeholder={
              isManagerServer
                ? "PIN Manager (default: 2026)"
                : "PIN Admin (default: 0000)"
            }
            value={pinEntry}
            onChange={(e) => setPinEntry(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-center tracking-widest"
          />

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
          >
            Buka Server {serverMode}
          </button>

          <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setServerMode(isManagerServer ? "ADMIN" : "MANAGER");
                setPinEntry("");
              }}
              className="py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold"
            >
              {isManagerServer ? "Ke Server Admin" : "Ke Server Manager"}
            </button>
            <button
              type="button"
              onClick={lockDeviceToKaryawan}
              className="py-1.5 rounded-lg bg-sky-100 text-sky-800 text-[11px] font-bold"
            >
              Kunci HP Karyawan
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (isKaryawanMode && !isStaffLoggedIn) {
    return (
      <div className="min-h-screen bg-[#ECEFF4] flex items-center justify-center p-4">
        <form
          onSubmit={(e) => void handleStaffMemberLogin(e)}
          className="max-w-sm w-full bg-white rounded-2xl p-5 shadow space-y-3 border border-slate-200"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={APP_LOGO_SRC}
                alt="Logo Absensi"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                className="w-8 h-8 rounded-lg object-contain border border-slate-200 bg-slate-50"
              />
              <span className="text-xs font-extrabold uppercase text-slate-900">
                Login Anggota Karyawan
              </span>
            </div>
            <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-extrabold">
              SERVER KARYAWAN
            </span>
          </div>

          <div className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg">
            {indonesiaClockWIB}
          </div>

          {toast && (
            <div
              className={`px-3 py-2 rounded-lg text-white text-xs font-bold ${
                toast.type === "ok"
                  ? "bg-emerald-600"
                  : toast.type === "warn"
                  ? "bg-amber-600"
                  : "bg-rose-600"
              }`}
            >
              {toast.text}
            </div>
          )}

          <p className="text-xs text-slate-500">
            Masukkan <b>ID Karyawan</b> dan <b>PIN</b> yang dibuat Admin di
            server utama agar akun &amp; HP rapi dan tidak bentrok.
          </p>

          <input
            type="text"
            placeholder="ID Karyawan (cth: LJ-SCRTY-MPI.22112026.0004)"
            value={staffLoginCode}
            onChange={(e) => setStaffLoginCode(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold uppercase"
          />

          <input
            type="password"
            inputMode="numeric"
            placeholder="PIN Anggota buatan Admin"
            value={staffLoginPin}
            onChange={(e) => setStaffLoginPin(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-center tracking-widest"
          />

          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[10px] text-slate-600 space-y-0.5">
            <div className="font-bold text-slate-800">
              Sistem Perangkat HP Terbaca:
            </div>
            <div>{currentHpDevice.summary}</div>
            <div>
              Layar: {currentHpDevice.screen_size} • {currentHpDevice.timezone}
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoggingInStaff}
            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-extrabold"
          >
            {isLoggingInStaff
              ? "Menyinkronkan ke Server Admin..."
              : "Masuk Ke Akun Anggota"}
          </button>

          <button
            type="button"
            onClick={() => void triggerGoogleAppDownloadInstall()}
            className="w-full py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
          >
            {installPromptEvent
              ? "Download & Instal Aplikasi (Google)"
              : "Instal Aplikasi di Google / HP"}
          </button>

          {installGuideOpen && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[10px] text-emerald-950 space-y-1">
              <div className="font-extrabold">
                Cara Menginstal Aplikasi di HP via Google:
              </div>
              <div>
                1. Buka halaman ini di browser <b>Google Chrome</b>.
              </div>
              <div>
                2. Ketuk menu <b>⋮ (titik tiga)</b> di pojok kanan atas lalu
                pilih <b>Instal aplikasi</b> atau{" "}
                <b>Tambahkan ke layar utama</b>.
              </div>
              <div>
                3. Ikon aplikasi akan muncul di layar HP dan login memakai ID &amp;
                PIN yang dibuat Admin.
              </div>
            </div>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#ECEFF4] text-slate-900 p-2.5 sm:p-4">
      <div className="max-w-md mx-auto space-y-3.5">
        {toast && (
          <div
            className={`px-4 py-2.5 rounded-xl text-white text-xs font-bold shadow ${
              toast.type === "ok"
                ? "bg-emerald-600"
                : toast.type === "warn"
                ? "bg-amber-600"
                : "bg-rose-600"
            }`}
          >
            {toast.text}
          </div>
        )}

        {latestLateAlertToday && (
          <div className="p-3.5 rounded-2xl bg-rose-600 text-white shadow-md border-2 border-rose-200 space-y-1">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-100">
              Notifikasi Keterlambatan (&gt; 5 Menit) • Shift{" "}
              {latestLateAlertToday.shiftLabel}
            </div>
            <div className="text-base sm:text-lg font-black leading-tight">
              {latestLateAlertToday.employeeName} — Terlambat{" "}
              {latestLateAlertToday.lateMinutes} Menit (Scan{" "}
              {latestLateAlertToday.punchedTime} WIB)
            </div>
            <div className="text-[11px] text-rose-100">
              {latestLateAlertToday.statusNote}
            </div>
            <button
              type="button"
              onClick={() => setDismissedLateUuid(latestLateAlertToday.uuid)}
              className="text-[10px] font-bold underline text-rose-100 pt-0.5"
            >
              Tutup Pemberitahuan
            </button>
          </div>
        )}

        <header className="bg-[#0B1220] text-white rounded-2xl p-3.5 shadow space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={APP_LOGO_SRC}
                alt="Logo Absensi"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                className="w-9 h-9 rounded-xl object-contain bg-white/10 p-1 shrink-0"
              />
              <div>
                <h1 className="text-sm font-extrabold tracking-wide uppercase">
                  APLIKASI ABSENSI QR &amp; GPS
                </h1>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {activeUser?.full_name} ({activeUser?.emp_code}) •{" "}
                  {isKaryawanMode ? "KARYAWAN" : serverMode}
                </p>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase shrink-0 ${
                isAdminServer
                  ? "bg-indigo-500 text-white"
                  : isManagerServer
                  ? "bg-amber-500 text-slate-950"
                  : "bg-sky-600 text-white"
              }`}
            >
              {isAdminServer
                ? "SERVER ADMIN • FULL"
                : isManagerServer
                ? "SERVER MANAGER • FULL"
                : "SERVER KARYAWAN • TERBATAS"}
            </span>
          </div>

          <div className="text-[11px] font-mono text-emerald-300 bg-white/5 px-2.5 py-1.5 rounded-lg">
            {indonesiaClockWIB}
          </div>

          {isKaryawanMode && (
            <div className="text-[10px] text-sky-200 bg-white/5 px-2.5 py-1 rounded-lg truncate">
              Device HP: {currentHpDevice.summary}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`px-2.5 py-1 rounded-md text-white text-[10px] font-extrabold uppercase ${
                dbConnected ? "bg-emerald-600" : "bg-amber-600"
              }`}
            >
              {isOnline
                ? dbConnected
                  ? "DB NEON AKTIF"
                  : "MODE LOKAL"
                : "OFFLINE"}{" "}
              • ANTREAN: {offlineQueue.length}
            </span>
            <button
              type="button"
              onClick={() => {
                void refreshServer(false);
                void runGeminiServerGuardAndSync({
                  silent: true,
                  syncToBackend: true,
                });
                requestCurrentGps();
              }}
              disabled={isSyncing || isGeminiRunning}
              className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold"
            >
              {isSyncing ? "Sinkron..." : "Refresh Server"}
            </button>

            {isKaryawanMode && (
              <button
                type="button"
                onClick={handleStaffMemberLogout}
                className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[10px] font-bold"
              >
                Keluar Akun
              </button>
            )}

            {!isKaryawanMode && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const nextMode: ServerMode = isAdminServer
                      ? "MANAGER"
                      : "ADMIN";
                    localStorage.removeItem(AUTH_SERVER_KEY);
                    setIsPrivilegedAuthed(false);
                    setPinEntry("");
                    setServerMode(nextMode);
                  }}
                  className="px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 text-[10px] font-extrabold"
                >
                  {isAdminServer ? "Server Manager" : "Server Admin"}
                </button>
                <button
                  type="button"
                  onClick={lockDeviceToKaryawan}
                  className="px-2.5 py-1 rounded-md bg-sky-600 text-white text-[10px] font-bold"
                >
                  Mode HP Karyawan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem(AUTH_SERVER_KEY);
                    setIsPrivilegedAuthed(false);
                    setPinEntry("");
                  }}
                  className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[10px] font-bold"
                >
                  Keluar
                </button>
              </>
            )}
          </div>
        </header>

        <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-indigo-600 border border-slate-200/80 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-extrabold text-slate-800">
                Jadwal Shift Keberangkatan (Senin – Minggu)
              </h2>
              <p className="text-[10px] text-slate-500">
                {isKaryawanMode
                  ? `Jadwal Mingguan: ${activeUser?.full_name} (${activeUser?.emp_code})`
                  : "Sinkron Realtime ke Board Admin & Board Setiap Anggota"}
              </p>
            </div>
            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-extrabold uppercase shrink-0">
              {schedulePoster && !posterCleared
                ? "PDF ADMIN AKTIF"
                : "REALTIME NEON"}
            </span>
          </div>

          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[9.5px] leading-relaxed text-slate-700">
            <span className="px-1.5 py-0.5 rounded font-extrabold mr-1 bg-emerald-100 text-emerald-800">
              P
            </span>
            Pagi 07.00–15.00 •{" "}
            <span className="px-1.5 py-0.5 rounded font-extrabold mx-1 bg-amber-100 text-amber-800">
              S
            </span>
            Siang 15.00–23.00 •{" "}
            <span className="px-1.5 py-0.5 rounded font-extrabold mx-1 bg-blue-100 text-blue-800">
              M
            </span>
            Malam 23.00–07.00 •{" "}
            <span className="px-1.5 py-0.5 rounded font-extrabold mx-1 bg-purple-100 text-purple-800">
              P/M
            </span>
            Pagi 07.00–15.00 &amp; Malam 23.00–07.00 •{" "}
            <span className="px-1.5 py-0.5 rounded font-extrabold ml-1 bg-rose-100 text-rose-700">
              OFF
            </span>{" "}
            Libur
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-extrabold text-slate-800">
                {activeUser?.full_name} ({activeUser?.emp_code})
              </span>
              <span className="text-slate-500 font-semibold">
                Senin – Minggu
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {DAYS_OF_WEEK.map((day) => {
                const code = activeUserWeeklySchedule[day] || "P";
                const preset = SHIFT_PRESETS[code] || SHIFT_PRESETS.P;
                const isTodayCol = getJakartaDayKey(syncedIsoNow) === day;
                return (
                  <div
                    key={day}
                    className={`rounded-lg p-1 border ${
                      isTodayCol
                        ? "border-blue-600 ring-1 ring-blue-300 bg-white"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="text-[9px] font-bold text-slate-500">
                      {day.slice(0, 3)}
                    </div>
                    <div
                      className={`mt-0.5 rounded py-0.5 text-[10px] font-black ${preset.badgeClass}`}
                    >
                      {code}
                    </div>
                    <div
                      className={`text-[8px] font-mono mt-0.5 ${
                        code === "OFF"
                          ? "text-rose-600 font-extrabold"
                          : code === "P/M"
                          ? "text-purple-700 font-extrabold"
                          : "text-slate-500"
                      }`}
                    >
                      {code === "OFF"
                        ? "OFF"
                        : code === "P/M"
                        ? "P/M"
                        : preset.start}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {!isKaryawanMode && (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left border-collapse text-[10px]">
                <thead>
                  <tr className="bg-[#082A63] text-white">
                    <th className="p-1.5">Anggota</th>
                    {DAYS_OF_WEEK.map((d) => (
                      <th key={d} className="p-1.5 text-center">
                        {d.slice(0, 3)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {staffList.map((emp) => {
                    const wk = sanitizeWeeklySchedule(
                      emp.weekly_schedule,
                      shiftTimeToCode(emp.shift_start_time)
                    );
                    return (
                      <tr key={emp.id} className="border-t border-slate-100">
                        <td className="p-1.5 font-bold whitespace-nowrap">
                          {emp.full_name}
                        </td>
                        {DAYS_OF_WEEK.map((d) => {
                          const c = wk[d] || "P";
                          const p = SHIFT_PRESETS[c] || SHIFT_PRESETS.P;
                          return (
                            <td key={d} className="p-1 text-center">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded font-extrabold text-[9px] ${p.badgeClass}`}
                              >
                                {c}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!posterCleared && schedulePoster?.imageDataUrl && (
            <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10px] font-extrabold text-[#082A63] truncate">
                  Gambar Jadwal Keberangkatan Resmi ({schedulePoster.fileName})
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setScheduleImageZoomOpen((prev) => !prev)}
                    className="text-[10px] font-bold text-blue-700 underline"
                  >
                    {scheduleImageZoomOpen ? "Perkecil" : "Perbesar Gambar"}
                  </button>
                  {isAdminServer && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteSchedulePdf()}
                      className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[9px] font-bold"
                    >
                      Hapus Gambar
                    </button>
                  )}
                </div>
              </div>
              <div className="rounded-lg overflow-hidden border border-slate-300 bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={schedulePoster.imageDataUrl}
                  alt="Gambar Jadwal Keberangkatan Karyawan"
                  onClick={() => setScheduleImageZoomOpen((prev) => !prev)}
                  className={`w-full object-contain cursor-pointer transition-all ${
                    scheduleImageZoomOpen ? "max-h-[560px]" : "max-h-52"
                  }`}
                />
              </div>
              <div className="flex items-center justify-between text-[9px] text-slate-600">
                <span>Diunggah Admin: {schedulePoster.uploadedAt}</span>
                <a
                  href={schedulePoster.imageDataUrl}
                  download={`Jadwal_Keberangkatan_${todayStr}.png`}
                  className="font-bold text-emerald-700 underline"
                >
                  Simpan Gambar
                </a>
              </div>
            </div>
          )}
        </section>

        {!isKaryawanMode && (
          <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-blue-600 border border-slate-200/80 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold text-slate-800">
                Monitoring Kehadiran Hari Ini ({todayStr})
              </h2>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-extrabold uppercase">
                LIVE SERVER
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-blue-50/80 border border-blue-100">
                <div className="text-base font-extrabold text-blue-700">
                  {summaryToday.masuk}
                </div>
                <div className="text-[10px] text-slate-500 font-medium">
                  Absen Masuk
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-100">
                <div className="text-base font-extrabold text-amber-600">
                  {summaryToday.terlambat}
                </div>
                <div className="text-[10px] text-slate-500 font-medium">
                  Terlambat
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-100">
                <div className="text-base font-extrabold text-emerald-700">
                  {summaryToday.keluar}
                </div>
                <div className="text-[10px] text-slate-500 font-medium">
                  Absen Keluar
                </div>
              </div>
            </div>
          </section>
        )}

        {isAdminServer && (
          <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-violet-600 border border-slate-200/80 shadow-sm space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-extrabold text-slate-800">
                  AI Gemini Kontrol Data Server &amp; Auto-Sync Jadwal
                </h2>
                <p className="text-[10px] text-slate-500">
                  Mencocokkan data absen &amp; input jadwal agar sinkron
                  otomatis ke Admin &amp; Karyawan serta menjaga server prima.
                </p>
              </div>
              <button
                type="button"
                disabled={isGeminiRunning}
                onClick={() =>
                  void runGeminiServerGuardAndSync({
                    silent: false,
                    syncToBackend: true,
                  })
                }
                className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-[10px] font-bold shrink-0"
              >
                {isGeminiRunning ? "Memeriksa..." : "Cek & Sinkron AI"}
              </button>
            </div>

            {geminiHealth && (
              <div className="p-2.5 rounded-xl bg-violet-50/70 border border-violet-200 space-y-1 text-[10px] text-slate-700">
                <div className="flex items-center justify-between font-extrabold text-violet-950">
                  <span>
                    Kondisi Server: {geminiHealth.statusLabel} (Skor{" "}
                    {geminiHealth.healthScore}/100)
                  </span>
                  <span className="font-mono text-[9px] text-violet-700">
                    {geminiHealth.syncedEmployeesCount} Karyawan Sinkron
                  </span>
                </div>
                {geminiHealth.findings.map((f, idx) => (
                  <div key={idx}>• {f}</div>
                ))}
                <div className="text-[9px] text-slate-500 pt-0.5">
                  Pemeriksaan terakhir: {geminiHealth.checkedAt}
                </div>
              </div>
            )}
          </section>
        )}

        {isAdminServer && (
          <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-cyan-600 border border-slate-200/80 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-extrabold text-slate-800">
                  Dashboard Foto Absen Masuk &amp; Keluar per Anggota
                </h2>
                <p className="text-[10px] text-slate-500">
                  Verifikasi autentik foto anti-manipulasi: jam masuk/keluar,
                  koordinat, ID, hari, tanggal &amp; tahun.
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-cyan-100 text-cyan-800 text-[9px] font-extrabold uppercase shrink-0">
                SERVER ADMIN
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={photoEmpFilter}
                onChange={(e) => setPhotoEmpFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-2 py-1.5 text-[10px] font-semibold bg-white"
              >
                <option value="ALL">Semua Anggota ({staffList.length})</option>
                {staffList.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.full_name} ({s.emp_code})
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={photoDateFilter || todayStr}
                  onChange={(e) => setPhotoDateFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-[10px] bg-white"
                />
                {photoDateFilter && photoDateFilter !== todayStr && (
                  <button
                    type="button"
                    onClick={() => setPhotoDateFilter("")}
                    className="px-2 py-1.5 rounded-lg bg-slate-100 text-[9px] font-bold text-slate-700 shrink-0"
                  >
                    Hari Ini
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-0.5">
              {employeePhotoCards.map((card) => (
                <div
                  key={card.emp.emp_code}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-slate-900">
                        {card.emp.full_name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-600">
                        ID: {card.emp.emp_code}
                      </div>
                      <div className="text-[10px] font-semibold text-blue-700">
                        {card.dayName}, {card.dateYearLabel}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase shrink-0 ${
                        card.isAuthentic
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : "bg-amber-100 text-amber-800 border border-amber-300"
                      }`}
                    >
                      {card.authStatus}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-1.5 rounded-lg bg-white border border-slate-200 space-y-1">
                      <div className="flex items-center justify-between text-[9px] font-extrabold">
                        <span className="text-emerald-700">FOTO MASUK</span>
                        <span className="font-mono text-slate-700">
                          {card.inTimeWib}
                        </span>
                      </div>
                      {card.inEntry?.selfie_data ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={card.inEntry.selfie_data}
                          alt={`Foto Masuk ${card.emp.full_name}`}
                          className="w-full h-24 object-cover rounded border border-slate-200"
                        />
                      ) : (
                        <div className="w-full h-24 rounded bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-[9px] text-slate-400">
                          Belum Absen Masuk
                        </div>
                      )}
                      {card.inEntry?.selfie_data && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadPhotoAsset({
                              dataUrl: card.inEntry!.selfie_data!,
                              empCode: card.emp.emp_code,
                              typeLabel: "MASUK",
                              dateStr: card.dateStr,
                              timeWib: card.inTimeWib,
                              coordsLabel: card.coordsLabel,
                              authSeal: card.authSeal,
                            })
                          }
                          className="w-full py-1 rounded bg-emerald-700 text-white text-[9px] font-bold"
                        >
                          Unduh Foto Masuk
                        </button>
                      )}
                    </div>

                    <div className="p-1.5 rounded-lg bg-white border border-slate-200 space-y-1">
                      <div className="flex items-center justify-between text-[9px] font-extrabold">
                        <span className="text-rose-700">FOTO KELUAR</span>
                        <span className="font-mono text-slate-700">
                          {card.outTimeWib}
                        </span>
                      </div>
                      {card.outEntry?.selfie_data ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={card.outEntry.selfie_data}
                          alt={`Foto Keluar ${card.emp.full_name}`}
                          className="w-full h-24 object-cover rounded border border-slate-200"
                        />
                      ) : (
                        <div className="w-full h-24 rounded bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-[9px] text-slate-400">
                          Belum Absen Keluar
                        </div>
                      )}
                      {card.outEntry?.selfie_data && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadPhotoAsset({
                              dataUrl: card.outEntry!.selfie_data!,
                              empCode: card.emp.emp_code,
                              typeLabel: "KELUAR",
                              dateStr: card.dateStr,
                              timeWib: card.outTimeWib,
                              coordsLabel: card.coordsLabel,
                              authSeal: card.authSeal,
                            })
                          }
                          className="w-full py-1 rounded bg-rose-700 text-white text-[9px] font-bold"
                        >
                          Unduh Foto Keluar
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-2 rounded-lg bg-white border border-slate-200 text-[9.5px] text-slate-700 space-y-0.5">
                    <div>
                      <b>Jam Masuk / Keluar:</b> {card.inTimeWib} WIB /{" "}
                      {card.outTimeWib} WIB
                    </div>
                    <div>
                      <b>Koordinat Lokasi:</b> {card.coordsLabel}
                    </div>
                    <div>
                      <b>Hari, Tanggal &amp; Tahun:</b> {card.dayName},{" "}
                      {card.dateYearLabel}
                    </div>
                    <div>
                      <b>Perangkat HP:</b> {card.deviceSummary}
                    </div>
                    <div className="font-mono text-[9px] text-slate-500">
                      Kode Verifikasi: {card.authSeal}
                    </div>
                  </div>

                  {(card.inEntry || card.outEntry) && (
                    <button
                      type="button"
                      onClick={() =>
                        setInspectedPhotoModal({
                          entry: (card.outEntry || card.inEntry)! as TimeEntry,
                          empName: card.emp.full_name,
                          empCode: card.emp.emp_code,
                          inTimeWib: card.inTimeWib,
                          outTimeWib: card.outTimeWib,
                          dayName: card.dayName,
                          dateYearLabel: card.dateYearLabel,
                          coordsLabel: card.coordsLabel,
                          authStatus: card.authStatus,
                          authSeal: card.authSeal,
                        })
                      }
                      className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold"
                    >
                      Lihat Detail Verifikasi Autentik Foto
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {inspectedPhotoModal && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3">
            <div className="max-w-md w-full bg-white rounded-2xl p-4 space-y-3 shadow-xl border border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase text-slate-900">
                  Verifikasi Autentik Foto Absensi
                </h3>
                <button
                  type="button"
                  onClick={() => setInspectedPhotoModal(null)}
                  className="px-2.5 py-1 rounded bg-slate-200 text-slate-800 text-[10px] font-bold"
                >
                  Tutup
                </button>
              </div>

              {inspectedPhotoModal.entry.selfie_data && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={inspectedPhotoModal.entry.selfie_data}
                  alt="Foto Verifikasi"
                  className="w-full max-h-72 object-contain rounded-xl border border-slate-200 bg-slate-950"
                />
              )}

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-1 text-slate-700">
                <div>
                  <b>Nama &amp; ID:</b> {inspectedPhotoModal.empName} (
                  {inspectedPhotoModal.empCode})
                </div>
                <div>
                  <b>Hari, Tanggal &amp; Tahun:</b>{" "}
                  {inspectedPhotoModal.dayName},{" "}
                  {inspectedPhotoModal.dateYearLabel}
                </div>
                <div>
                  <b>Jam Masuk / Keluar:</b> {inspectedPhotoModal.inTimeWib}{" "}
                  WIB / {inspectedPhotoModal.outTimeWib} WIB
                </div>
                <div>
                  <b>Koordinat GPS:</b> {inspectedPhotoModal.coordsLabel}
                </div>
                <div>
                  <b>Status Autentikasi:</b>{" "}
                  <span className="font-extrabold text-emerald-700">
                    {inspectedPhotoModal.authStatus}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  Segel Autentikasi: {inspectedPhotoModal.authSeal}
                </div>
              </div>
            </div>
          </div>
        )}

        <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-emerald-600 border border-slate-200/80 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold text-slate-800">
              1. Absen Masuk &amp; Keluar (Barcode/QR + Foto TimeMark + GPS)
            </h2>
            <span className="text-[10px] font-bold text-slate-500">
              Shift: {activeUserTodayShift.code} (
              {activeUserTodayShift.rangeLabel})
            </span>
          </div>

          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[10px] text-slate-600">
            Aturan anti-ganda: <b>1x Absen Masuk</b> &amp;{" "}
            <b>1x Absen Keluar</b> per hari, dengan jeda minimal <b>6 jam</b>{" "}
            antar absen. Toleransi keterlambatan: <b>5 menit</b>.
          </div>

          {(attendanceGuard.hasClockInToday ||
            attendanceGuard.hasClockOutToday ||
            attendanceGuard.inCooldown) && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[10px] text-amber-900 space-y-0.5">
              {attendanceGuard.hasClockInToday && (
                <div>
                  • Sudah absen <b>MASUK</b> hari ini.
                </div>
              )}
              {attendanceGuard.hasClockOutToday && (
                <div>
                  • Sudah absen <b>KELUAR</b> hari ini.
                </div>
              )}
              {attendanceGuard.inCooldown && (
                <div>
                  • Menunggu jeda 6 jam sejak absen terakhir (sisa{" "}
                  <b>{attendanceGuard.remainingText}</b>).
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isActionLocked("CLOCK_IN")}
              onClick={() => {
                setSelectedAction("CLOCK_IN");
                if (isKaryawanMode) {
                  void openSelfieCamera("CLOCK_IN");
                } else {
                  void submitAttendance("CLOCK_IN");
                }
              }}
              className={`py-2.5 rounded-xl text-xs font-extrabold shadow-sm ${
                isActionLocked("CLOCK_IN")
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                  : selectedAction === "CLOCK_IN"
                  ? "bg-emerald-600 text-white"
                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
              }`}
            >
              {attendanceGuard.hasClockInToday
                ? "Sudah Absen Masuk"
                : isKaryawanMode
                ? "Foto & Absen Masuk"
                : "Absen Masuk"}
            </button>
            <button
              type="button"
              disabled={isActionLocked("CLOCK_OUT")}
              onClick={() => {
                setSelectedAction("CLOCK_OUT");
                if (isKaryawanMode) {
                  void openSelfieCamera("CLOCK_OUT");
                } else {
                  void submitAttendance("CLOCK_OUT");
                }
              }}
              className={`py-2.5 rounded-xl text-xs font-extrabold shadow-sm ${
                isActionLocked("CLOCK_OUT")
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                  : selectedAction === "CLOCK_OUT"
                  ? "bg-rose-600 text-white"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}
            >
              {attendanceGuard.hasClockOutToday
                ? "Sudah Absen Keluar"
                : isKaryawanMode
                ? "Foto & Absen Keluar"
                : "Absen Keluar"}
            </button>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700">
                Kamera Foto TimeMark (Depan + Cap Waktu &amp; Lokasi)
              </span>
              <div className="flex items-center gap-1.5">
                {!selfieCameraOn ? (
                  <button
                    type="button"
                    onClick={() => void openSelfieCamera()}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-bold"
                  >
                    Buka Kamera Selfie
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void takeSelfiePhoto()}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold"
                    >
                      Ambil Foto Selfie
                    </button>
                    <button
                      type="button"
                      onClick={stopSelfieCam}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold"
                    >
                      Tutup
                    </button>
                  </>
                )}
              </div>
            </div>

            <div
              className={`text-[10px] font-semibold px-2 py-1 rounded ${
                faceStatus === "detected"
                  ? "bg-emerald-100 text-emerald-800"
                  : faceStatus === "no_face"
                  ? "bg-rose-100 text-rose-800"
                  : "bg-white text-slate-600 border border-slate-200"
              }`}
            >
              {faceText}
            </div>

            <video
              ref={selfieVideoRef}
              playsInline
              muted
              className={`w-full max-h-52 rounded-lg bg-black object-cover -scale-x-100 ${
                selfieCameraOn ? "block" : "hidden"
              }`}
            />
            <canvas ref={selfieCanvasRef} className="hidden" />

            {capturedSelfie && (
              <div className="space-y-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={capturedSelfie}
                  alt="Preview Selfie TimeMark"
                  className="w-full max-h-52 object-cover rounded-lg border border-emerald-300"
                />
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-emerald-700 font-bold">
                    Foto TimeMark siap dikirim bersama absen{" "}
                    {selectedAction === "CLOCK_OUT" ? "KELUAR" : "MASUK"}.
                  </span>
                  <button
                    type="button"
                    onClick={() => void openSelfieCamera(selectedAction)}
                    className="text-[10px] text-blue-700 underline font-bold"
                  >
                    Foto Ulang
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              placeholder="Scan / ketik kode Barcode atau QR kantor..."
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs uppercase"
            />
            <button
              type="button"
              onClick={() =>
                qrCameraOn ? stopQrCam() : void startScannerCamera()
              }
              className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold shrink-0"
            >
              {qrCameraOn ? "Stop" : "Scan QR"}
            </button>
          </div>

          <video
            ref={qrVideoRef}
            playsInline
            muted
            className={`w-full max-h-44 rounded-lg bg-black object-cover ${
              qrCameraOn ? "block" : "hidden"
            }`}
          />

          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 bg-slate-50 px-2.5 py-2 rounded-lg border border-slate-200">
            <span className="truncate">{geofenceLabel}</span>
            <button
              type="button"
              onClick={requestCurrentGps}
              className="px-2 py-1 rounded bg-white border border-slate-300 text-[10px] font-bold text-slate-700 shrink-0"
            >
              Ambil GPS
            </button>
          </div>

          <button
            type="button"
            disabled={isActionLocked(selectedAction)}
            onClick={() => void submitAttendance()}
            className={`w-full py-2.5 rounded-xl text-white text-xs font-extrabold shadow-sm ${
              isActionLocked(selectedAction)
                ? "bg-slate-400 cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {isActionLocked(selectedAction)
              ? "Absen Hari Ini Sudah Tercatat / Menunggu Jeda 6 Jam"
              : `Kirim Absen ${
                  selectedAction === "CLOCK_OUT" ? "KELUAR" : "MASUK"
                }`}
          </button>

          {isKaryawanMode && (
            <div className="pt-1 space-y-1">
              <div className="text-[10px] font-bold text-slate-500 uppercase">
                Riwayat Absen Anda (Terbaru)
              </div>
              {myRecentEntries.length === 0 ? (
                <div className="text-[11px] text-slate-400 italic">
                  Belum ada catatan absen.
                </div>
              ) : (
                myRecentEntries.map((item) => (
                  <div
                    key={item.client_uuid}
                    className="flex items-center justify-between text-[11px] py-1.5 px-2.5 rounded-lg bg-slate-50 border border-slate-100"
                  >
                    <span className="font-bold">
                      {item.entry_type === "CLOCK_IN" ? "MASUK" : "KELUAR"} •{" "}
                      {formatTimeWIB(item.punched_at)} WIB
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {item.is_offline_sync ? "Antrean" : "Tersimpan"}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {!isKaryawanMode && (
          <>
            {isAdminServer && (
              <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-amber-500 border border-slate-200/80 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-extrabold text-slate-800">
                    2. Input Jadwal Mingguan Karyawan (File .PDF Khusus Admin)
                  </h2>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold uppercase">
                    KHUSUS ADMIN
                  </span>
                </div>
                <p className="text-[10px] text-slate-500">
                  Unggah file <b>.PDF</b> jadwal yang dibuat Admin. Setelah
                  diunggah, <b>Gambar Jadwal Keberangkatan Karyawan</b>{" "}
                  otomatis muncul di board dasbor Admin maupun setiap dasbor
                  Karyawan.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0">
                    Pilih File PDF
                    <input
                      ref={scheduleInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(e) => void handleScheduleFile(e)}
                      className="hidden"
                    />
                  </label>
                  <span className="text-[11px] text-slate-600 truncate flex-1 min-w-0">
                    {scheduleFileName}
                  </span>
                  {!posterCleared &&
                    (schedulePoster || schedulePreview.length > 0) && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteSchedulePdf()}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold shrink-0"
                      >
                        Hapus File PDF
                      </button>
                    )}
                </div>

                {!posterCleared && schedulePreview.length > 0 && (
                  <div className="space-y-1 pt-1 max-h-40 overflow-y-auto">
                    {schedulePreview.map((r, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between text-[11px] bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100"
                      >
                        <span className="font-bold">
                          {r.full_name} ({r.emp_code})
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                            r.shift_code === "OFF"
                              ? "bg-rose-100 text-rose-700"
                              : r.shift_code === "P/M"
                              ? "bg-purple-100 text-purple-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {r.shift_label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-purple-600 border border-slate-200/80 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-extrabold text-slate-800">
                    3. Rekap &amp; Laporan Absensi Terpisah Per Karyawan
                  </h2>
                  <p className="text-[10px] text-slate-500">
                    Dipisahkan per anggota agar data tidak tercampur karyawan lain
                    (Harian, Mingguan &amp; Bulanan).
                  </p>
                </div>
                <div className="flex gap-1 shrink-0">
                  {(["Harian", "Mingguan", "Bulanan"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setReportFilter(p);
                        setSelectedReportUuids([]);
                      }}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                        reportFilter === p
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {staffList.map((s) => {
                  const activeTab =
                    String(s.id) === reportEmpFilter ||
                    s.emp_code.toUpperCase() === reportEmpFilter.toUpperCase();
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setReportEmpFilter(String(s.id));
                        setSelectedReportUuids([]);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition ${
                        activeTab
                          ? "bg-[#082A63] text-white shadow-sm"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {s.full_name.split(" ")[0]}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2">
                <select
                  value={reportEmpFilter}
                  onChange={(e) => {
                    setReportEmpFilter(e.target.value);
                    setSelectedReportUuids([]);
                  }}
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold bg-white"
                >
                  {staffList.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.full_name} ({s.emp_code})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={toggleSelectAllReport}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-bold shrink-0"
                >
                  {filteredEntries.length > 0 &&
                  selectedReportUuids.length === filteredEntries.length
                    ? "Batal Pilih"
                    : `Pilih (${filteredEntries.length})`}
                </button>
              </div>

              {separatedEmployeeReport.selectedEmp && (
                <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between gap-2 text-[10px]">
                  <div className="min-w-0">
                    <div className="font-extrabold text-slate-900 truncate">
                      {separatedEmployeeReport.selectedEmp.full_name} •{" "}
                      {reportFilter}
                    </div>
                    <div className="font-mono text-[9px] text-slate-600 truncate">
                      {separatedEmployeeReport.selectedEmp.emp_code}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-right font-bold">
                    <span className="text-emerald-700">
                      Masuk: {separatedEmployeeReport.masukCount}
                    </span>
                    <span className="text-rose-700">
                      Keluar: {separatedEmployeeReport.keluarCount}
                    </span>
                    <span className="text-amber-700">
                      Telat: {separatedEmployeeReport.telatMenit}m
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => exportReport("XLSX")}
                  className="py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                >
                  Excel {reportFilter}
                </button>
                <button
                  type="button"
                  onClick={() => exportReport("CSV")}
                  className="py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold"
                >
                  CSV {reportFilter}
                </button>
                <button
                  type="button"
                  onClick={() => exportReport("PDF")}
                  className="py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                >
                  PDF {reportFilter}
                </button>
              </div>

              {isAdminServer && (
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => runInspection("XLSX")}
                    className="py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold"
                  >
                    Inspeksi Excel {reportFilter}
                  </button>
                  <button
                    type="button"
                    onClick={() => runInspection("PDF")}
                    className="py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-bold"
                  >
                    Inspeksi PDF {reportFilter}
                  </button>
                </div>
              )}

              {inspectionMode !== "NONE" && (
                <div className="p-2.5 rounded-xl bg-slate-900 text-emerald-300 text-[10px] font-mono space-y-1">
                  <div className="flex items-center justify-between text-white font-sans font-bold text-[11px]">
                    <span>Hasil Inspeksi {inspectionMode}</span>
                    <button
                      type="button"
                      onClick={() => setInspectionMode("NONE")}
                      className="text-[10px] text-rose-300 underline"
                    >
                      Tutup
                    </button>
                  </div>
                  <div>{inspectionNote}</div>
                </div>
              )}

              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {filteredEntries.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    Belum ada data absensi{" "}
                    {separatedEmployeeReport.selectedEmp?.full_name || "anggota"}{" "}
                    pada periode {reportFilter}.
                  </p>
                ) : (
                  filteredEntries.map((item) => {
                    const isEditing = editingUuid === item.client_uuid;
                    const isChecked = selectedReportUuids.includes(
                      item.client_uuid
                    );
                    const emp = employees.find(
                      (e) =>
                        Number(e.id) === Number(item.employee_id) ||
                        (item.emp_code &&
                          e.emp_code.toUpperCase() ===
                            item.emp_code.toUpperCase())
                    );
                    const shiftToday = getEmployeeShiftForIso(
                      emp,
                      item.punched_at
                    );
                    const lateInfo =
                      item.entry_type === "CLOCK_IN"
                        ? calcLateDetail(item.punched_at, shiftToday.startTime)
                        : {
                            lateMinutes: 0,
                            isLate: false,
                            statusNote: "",
                          };

                    return (
                      <div
                        key={item.client_uuid}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleReportUuid(item.client_uuid)}
                              className="mt-0.5 rounded border-slate-300 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-800 truncate">
                                {item.full_name || emp?.full_name || "Karyawan"}{" "}
                                •{" "}
                                <span
                                  className={
                                    item.entry_type === "CLOCK_IN"
                                      ? "text-emerald-700"
                                      : "text-rose-700"
                                  }
                                >
                                  {item.entry_type === "CLOCK_IN"
                                    ? "MASUK"
                                    : "KELUAR"}
                                </span>
                                {lateInfo.isLate && (
                                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-extrabold">
                                    TELAT {lateInfo.lateMinutes}m
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {getJakartaDateStr(item.punched_at)} •{" "}
                                {formatTimeWIB(item.punched_at)} WIB • Shift{" "}
                                {shiftToday.code} ({shiftToday.rangeLabel})
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {item.device_info ||
                                  emp?.last_device?.summary ||
                                  "Perangkat HP"}{" "}
                                • {item.mode || "MANUAL KLIK"}
                              </div>
                              {item.notes && (
                                <div className="text-[10px] text-slate-600 truncate">
                                  {item.notes}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditEntry(item)}
                              className="px-2 py-1 rounded bg-amber-100 text-amber-800 text-[10px] font-bold"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void removeEntry(item)}
                              className="px-2 py-1 rounded bg-rose-100 text-rose-700 text-[10px] font-bold"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="pt-2 border-t border-slate-200 space-y-1.5">
                            <div className="grid grid-cols-2 gap-1.5">
                              <select
                                value={editType}
                                onChange={(e) =>
                                  setEditType(
                                    e.target.value as "CLOCK_IN" | "CLOCK_OUT"
                                  )
                                }
                                className="rounded border border-slate-300 px-2 py-1 text-[11px] bg-white"
                              >
                                <option value="CLOCK_IN">MASUK</option>
                                <option value="CLOCK_OUT">KELUAR</option>
                              </select>
                              <input
                                type="datetime-local"
                                value={editTimeLocal}
                                onChange={(e) =>
                                  setEditTimeLocal(e.target.value)
                                }
                                className="rounded border border-slate-300 px-2 py-1 text-[11px] bg-white"
                              />
                            </div>
                            <input
                              type="text"
                              placeholder="Catatan / keterangan..."
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              className="w-full rounded border border-slate-300 px-2 py-1 text-[11px] bg-white"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingUuid(null)}
                                className="px-2.5 py-1 rounded bg-slate-200 text-slate-700 text-[10px] font-bold"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                onClick={() => void commitEditEntry()}
                                className="px-2.5 py-1 rounded bg-blue-600 text-white text-[10px] font-bold"
                              >
                                Simpan
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {isAdminServer && (
              <>
                <section
                  ref={empFormSectionRef}
                  className="bg-white rounded-2xl p-3.5 border-t-4 border-t-teal-600 border border-slate-200/80 shadow-sm space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-extrabold text-slate-800">
                      4. Kelola Akun, PIN &amp; Jadwal Mingguan Karyawan
                    </h2>
                    <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-800 text-[9px] font-extrabold uppercase">
                      KHUSUS ADMIN
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      placeholder="ID Karyawan (cth: KRY-005)"
                      value={empForm.emp_code}
                      onChange={(e) =>
                        setEmpForm({ ...empForm, emp_code: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Nama Lengkap"
                      value={empForm.full_name}
                      onChange={(e) =>
                        setEmpForm({ ...empForm, full_name: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="PIN Login Anggota (cth: 1001)"
                      value={empForm.pin_code}
                      onChange={(e) =>
                        setEmpForm({ ...empForm, pin_code: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={empForm.shift_start_time}
                      onChange={(e) => {
                        const val = e.target.value;
                        const code = shiftTimeToCode(val);
                        const nextWk = { ...empForm.weekly_schedule };
                        DAYS_OF_WEEK.forEach((d) => {
                          if (d !== "Minggu") nextWk[d] = code;
                        });
                        setEmpForm({
                          ...empForm,
                          shift_start_time: val,
                          weekly_schedule: nextWk,
                        });
                      }}
                      className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                    >
                      {SHIFT_OPTIONS.map((opt) => (
                        <option key={opt.label} value={opt.time}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="text-[10px] font-extrabold text-slate-700">
                      Jadwal Mingguan per Hari (Senin – Minggu):
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {DAYS_OF_WEEK.map((day) => {
                        const code = empForm.weekly_schedule[day] || "P";
                        const preset =
                          SHIFT_PRESETS[code] || SHIFT_PRESETS.P;
                        return (
                          <div
                            key={day}
                            className="flex items-center justify-between gap-1 bg-white p-1.5 rounded-lg border border-slate-200"
                          >
                            <span className="text-[10px] font-bold text-slate-700">
                              {day}
                            </span>
                            <select
                              value={code}
                              onChange={(e) => {
                                const nextCode =
                                  normalizeShiftCodeToken(e.target.value) ||
                                  "P";
                                const nextWk = {
                                  ...empForm.weekly_schedule,
                                  [day]: nextCode,
                                };
                                setEmpForm({
                                  ...empForm,
                                  weekly_schedule: nextWk,
                                  shift_start_time:
                                    nextCode === "P/M"
                                      ? "P/M"
                                      : day === getJakartaDayKey(syncedIsoNow) ||
                                        day === "Senin"
                                      ? shiftCodeToStartTime(nextCode)
                                      : empForm.shift_start_time,
                                });
                              }}
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-extrabold ${preset.selectClass}`}
                            >
                              <option value="P">P • 07.00-15.00</option>
                              <option value="S">S • 15.00-23.00</option>
                              <option value="M">M • 23.00-07.00</option>
                              <option value="P/M">P/M • Pagi &amp; Malam</option>
                              <option value="OFF">OFF • Libur</option>
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void saveEmployee()}
                      className="flex-1 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
                    >
                      {empForm.id
                        ? "Simpan Edit Karyawan & Jadwal"
                        : "Tambah Karyawan & Jadwal"}
                    </button>
                    {empForm.id !== 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEmpForm({
                            id: 0,
                            emp_code: "",
                            full_name: "",
                            role: "STAFF",
                            department: "Security Dormitory Batang",
                            pin_code: "1001",
                            shift_start_time: "07.00",
                            weekly_schedule: buildDefaultWeeklySchedule("P"),
                          })
                        }
                        className="px-3 py-2 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold"
                      >
                        Batal
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-1 max-h-60 overflow-y-auto">
                    {staffList.map((emp) => {
                      const wk = sanitizeWeeklySchedule(
                        emp.weekly_schedule,
                        shiftTimeToCode(emp.shift_start_time)
                      );
                      return (
                        <div
                          key={emp.id}
                          className="p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="truncate">
                              <span className="font-bold">{emp.full_name}</span>{" "}
                              <span className="text-[10px] text-slate-500">
                                ({emp.emp_code} • PIN: {emp.pin_code})
                              </span>
                            </div>
                            <div className="flex gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => beginEditEmployeeCard(emp)}
                                className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteEmployee(emp)}
                                className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold"
                              >
                                Hapus
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {DAYS_OF_WEEK.map((d) => {
                              const c = wk[d] || "P";
                              const p = SHIFT_PRESETS[c] || SHIFT_PRESETS.P;
                              return (
                                <span
                                  key={d}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${p.badgeClass}`}
                                >
                                  {d.slice(0, 3)}:{c}
                                </span>
                              );
                            })}
                          </div>

                          {emp.last_device?.summary && (
                            <div className="text-[9.5px] text-slate-500 truncate">
                              HP Terakhir: {emp.last_device.summary}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-rose-500 border border-slate-200/80 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-extrabold text-slate-800">
                      5. Titik Koordinat Lokasi &amp; Radius Absen
                    </h2>
                    <button
                      type="button"
                      onClick={fillFromCurrentGps}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-bold"
                    >
                      Isi dari GPS
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 mb-0.5">
                        Latitude
                      </label>
                      <input
                        type="text"
                        value={latInput}
                        onChange={(e) => setLatInput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 mb-0.5">
                        Longitude
                      </label>
                      <input
                        type="text"
                        value={lngInput}
                        onChange={(e) => setLngInput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 mb-0.5">
                        Radius (m)
                      </label>
                      <input
                        type="number"
                        value={radiusInput}
                        onChange={(e) => setRadiusInput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void saveCustomLocation()}
                    className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                  >
                    Simpan Titik Koordinat &amp; Radius
                  </button>
                </section>

                <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-slate-800 border border-slate-200/80 shadow-sm space-y-2.5">
                  <h2 className="text-xs font-extrabold text-slate-800">
                    6. Barcode / QR Kantor Resmi
                  </h2>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={officeQrCode}
                      onChange={(e) =>
                        setOfficeQrCode(e.target.value.toUpperCase())
                      }
                      className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void saveOfficeQrToServer(officeQrCode);
                        notify("ok", `QR Kantor disimpan: ${officeQrCode}`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                    >
                      Simpan QR
                    </button>
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrUrl}
                      alt="QR Kantor"
                      className="w-24 h-24 rounded-lg border border-slate-200 p-1 bg-white shrink-0"
                    />
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-700">
                        Kode: {officeQrCode}
                      </div>
                      <a
                        href={qrUrl}
                        download={`QR_${officeQrCode}.png`}
                        className="inline-block px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold"
                      >
                        Unduh Gambar QR
                      </a>
                    </div>
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
