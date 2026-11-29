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
  qr_enabled?: boolean;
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

interface UploadedCompanyLogo {
  fileName: string;
  uploadedAt: string;
  uploadedBy: string;
  imageDataUrl: string;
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
const MURINDA_DEFAULT_LOGO_SRC = "1000435793.jpg";
const MURINDA_SECONDARY_LOGO_SRC = "/murinda-logo.png";

const DEFAULT_LAT = -6.9148609;
const DEFAULT_LNG = 109.744683;
const LOCKED_DEFAULT_RADIUS = 150;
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
const QR_PER_EMP_KEY = "absensi_v12_qr_per_emp";
const QR_NOTIF_KEY = "absensi_v12_qr_notif";
const LOC_KEY = "absensi_v12_custom_loc";
const WEEKLY_SCHED_KEY = "absensi_v12_weekly_sched";
const PIN_MAP_KEY = "absensi_v12_pin_map";
const SCHEDULE_POSTER_KEY = "absensi_v12_schedule_poster";
const SCHEDULE_CLEARED_KEY = "absensi_v12_poster_cleared";
const COMPANY_LOGO_KEY = "absensi_v12_company_logo";
const DEVICE_LOCK_KEY = "absensi_v12_device_locked_karyawan";
const STAFF_EMP_KEY = "absensi_v12_staff_emp_id";
const STAFF_EMP_CODE_KEY = "absensi_v12_staff_emp_code";
const STAFF_SESSION_KEY = "absensi_v12_staff_logged_in";
const DEVICE_REG_KEY = "absensi_v12_device_registry";
const AUTH_SERVER_KEY = "absensi_v12_auth_server";
const GEMINI_HEALTH_KEY = "absensi_v12_gemini_health";
const LIVE_SYNC_EVENT = "absensi_v12_live_sync_event";
const REALTIME_CHANNEL_NAME = "absensi_v12_realtime_channel";

function normalizeLockedRadius(raw: unknown): number {
  const num = Number(raw);
  if (isNaN(num) || num <= 0) return LOCKED_DEFAULT_RADIUS;
  return Math.max(LOCKED_DEFAULT_RADIUS, Math.round(num));
}

function loadPinMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PIN_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, string> = {};
    Object.entries(parsed).forEach(([k, v]) => {
      const code = String(k || "").trim().toUpperCase();
      const pin = String(v ?? "").trim();
      if (code && pin) out[code] = pin;
    });
    return out;
  } catch {
    return {};
  }
}

function savePinMap(map: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PIN_MAP_KEY, JSON.stringify(map));
  } catch {
    // Abaikan error storage
  }
}

function loadCompanyLogo(): UploadedCompanyLogo | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(COMPANY_LOGO_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.imageDataUrl === "string" &&
      parsed.imageDataUrl.length > 0
    ) {
      return parsed as UploadedCompanyLogo;
    }
  } catch {
    // Abaikan error storage
  }
  return null;
}

function saveCompanyLogo(logo: UploadedCompanyLogo | null) {
  if (typeof window === "undefined") return;
  try {
    if (!logo) {
      localStorage.removeItem(COMPANY_LOGO_KEY);
    } else {
      localStorage.setItem(COMPANY_LOGO_KEY, JSON.stringify(logo));
    }
  } catch {
    // Abaikan error storage
  }
}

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

function loadQrPerEmpMap(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(QR_PER_EMP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, boolean> = {};
    Object.entries(parsed).forEach(([k, v]) => {
      out[String(k).trim().toUpperCase()] = Boolean(v);
    });
    return out;
  } catch {
    return {};
  }
}

function saveQrPerEmpMap(map: Record<string, boolean>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(QR_PER_EMP_KEY, JSON.stringify(map));
  } catch {
    // Abaikan
  }
}

function loadQrNotifMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(QR_NOTIF_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveQrNotifMap(map: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(QR_NOTIF_KEY, JSON.stringify(map));
  } catch {
    // Abaikan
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
  companyLogo?: UploadedCompanyLogo | null;
  weeklySchedules?: Record<string, WeeklyScheduleMap>;
  qrPerEmp?: Record<string, boolean>;
  qrNotifByEmp?: Record<string, string>;
  pinMap?: Record<string, string>;
  employees?: Employee[];
  triggerRefresh?: boolean;
}) {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(LIVE_SYNC_EVENT, { detail }));
  } catch {
    // Abaikan
  }
  try {
    if ("BroadcastChannel" in window) {
      const bc = new BroadcastChannel(REALTIME_CHANNEL_NAME);
      bc.postMessage(detail);
      bc.close();
    }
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
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.healthScore === "number"
    ) {
      return parsed as GeminiServerHealthReport;
    }
  } catch {
    // Abaikan
  }
  return null;
}

function buildDefaultWeeklySchedule(
  defaultCode: ShiftCode = "P"
): WeeklyScheduleMap {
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
    } else if (
      primary &&
      typeof primary === "object" &&
      (primary as Record<string, unknown>)[day] !== undefined
    ) {
      merged[day] = pMap[day];
    } else if (
      secondary &&
      typeof secondary === "object" &&
      (secondary as Record<string, unknown>)[day] !== undefined
    ) {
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
  if (
    s === "S" ||
    s.includes("15.00") ||
    s.includes("15:00") ||
    lower.includes("siang")
  ) {
    return "S";
  }
  if (
    s === "M" ||
    s.includes("23.00") ||
    s.includes("23:00") ||
    lower.includes("malam")
  ) {
    return "M";
  }
  return "P";
}

function shiftCodeToStartTime(code: ShiftCode): string {
  if (code === "P/M") return "P/M";
  return SHIFT_PRESETS[code]?.start || "07.00";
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
  if (
    s.includes("15:00") ||
    s.includes("15.00") ||
    lower.includes("siang") ||
    upper === "S"
  ) {
    return "15.00";
  }
  if (
    s.includes("23:00") ||
    s.includes("23.00") ||
    lower.includes("malam") ||
    upper === "M"
  ) {
    return "23.00";
  }
  if (
    s.includes("07:00") ||
    s.includes("07.00") ||
    lower.includes("pagi") ||
    upper === "P"
  ) {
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
  const dayStr = new Date(iso || new Date().toISOString()).toLocaleDateString(
    "id-ID",
    {
      timeZone: "Asia/Jakarta",
      weekday: "long",
    }
  );
  const lower = dayStr.toLowerCase();
  if (lower.includes("senin")) return "Senin";
  if (lower.includes("selasa")) return "Selasa";
  if (lower.includes("rabu")) return "Rabu";
  if (lower.includes("kamis")) return "Kamis";
  if (lower.includes("jumat") || lower.includes("jum'at")) return "Jumat";
  if (lower.includes("sabtu")) return "Sabtu";
  return "Minggu";
}

function getEmployeeShiftForIso(
  emp: Employee | undefined,
  iso: string
): {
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
    qr_enabled: true,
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
    qr_enabled: true,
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
    qr_enabled: false,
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
    qr_enabled: false,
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
    qr_enabled: false,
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
    qr_enabled: false,
  },
];

function ensureLockedEmployees(
  list: Employee[],
  weeklyMap: Record<string, WeeklyScheduleMap>,
  devReg: Record<string, DeviceSystemInfo>,
  qrMap?: Record<string, boolean>,
  pinMapArg?: Record<string, string>
): Employee[] {
  const resolvedQrMap = qrMap ?? loadQrPerEmpMap();
  const resolvedPinMap = pinMapArg ?? loadPinMap();
  const normalized: Employee[] = list.map((e) => {
    const empCodeClean = String(e.emp_code || "").trim().toUpperCase();
    const defCode = shiftTimeToCode(e.shift_start_time);
    const resolvedSchedule = mergeWeeklyPreservingPM(
      e.weekly_schedule,
      weeklyMap[empCodeClean],
      defCode
    );
    const qrFlag =
      resolvedQrMap[empCodeClean] !== undefined
        ? Boolean(resolvedQrMap[empCodeClean])
        : e.qr_enabled !== undefined
        ? Boolean(e.qr_enabled)
        : false;
    const resolvedPin =
      (empCodeClean && resolvedPinMap[empCodeClean] !== undefined
        ? String(resolvedPinMap[empCodeClean]).trim()
        : "") ||
      String(e.pin_code ?? "").trim() ||
      "1001";

    return {
      ...e,
      emp_code: empCodeClean,
      pin_code: resolvedPin,
      role: normalizeRole(e.role),
      shift_start_time: normalizeShiftTime(e.shift_start_time),
      weekly_schedule: resolvedSchedule,
      last_device: e.last_device || devReg[empCodeClean] || null,
      qr_enabled: qrFlag,
    };
  });

  LOCKED_STAFF_CODES.forEach((lockedCode, idx) => {
    const exists = normalized.some(
      (emp) => emp.emp_code.toUpperCase() === lockedCode
    );
    if (!exists) {
      const seed = DEFAULT_EMPLOYEES[idx + 2];
      const defCode = shiftTimeToCode(seed?.shift_start_time);
      const lockedPin =
        resolvedPinMap[lockedCode] !== undefined
          ? String(resolvedPinMap[lockedCode]).trim()
          : String(seed?.pin_code || "1001").trim();
      normalized.push({
        ...seed,
        id: seed?.id || 100 + idx,
        emp_code: lockedCode,
        pin_code: lockedPin,
        weekly_schedule: mergeWeeklyPreservingPM(
          seed?.weekly_schedule,
          weeklyMap[lockedCode],
          defCode
        ),
        last_device: devReg[lockedCode] || null,
        qr_enabled:
          resolvedQrMap[lockedCode] !== undefined
            ? Boolean(resolvedQrMap[lockedCode])
            : false,
      });
    }
  });

  return normalized;
}

function getAllKnownEmployeesForLogin(
  currentStateEmployees: Employee[]
): Employee[] {
  const merged = new Map<string, Employee>();
  const pinMap = loadPinMap();

  const pushEmp = (raw: Employee) => {
    const code = String(raw.emp_code || "").trim().toUpperCase();
    const name = String(raw.full_name || "").trim().toUpperCase();
    const key = code || name || `ID-${raw.id}`;
    const existing = merged.get(key);
    const resolvedPin =
      (code && pinMap[code] !== undefined ? String(pinMap[code]).trim() : "") ||
      String(raw.pin_code ?? existing?.pin_code ?? "").trim();
    merged.set(key, {
      ...(existing || {}),
      ...raw,
      emp_code: code || existing?.emp_code || "",
      full_name: String(raw.full_name || existing?.full_name || "").trim(),
      pin_code: resolvedPin,
      role: normalizeRole(raw.role || existing?.role),
    });
  };

  DEFAULT_EMPLOYEES.forEach(pushEmp);

  if (typeof window !== "undefined") {
    try {
      const rawCache = localStorage.getItem(CACHE_KEY);
      if (rawCache) {
        const parsed = JSON.parse(rawCache);
        if (Array.isArray(parsed?.employees)) {
          parsed.employees.forEach(pushEmp);
        }
      }
    } catch {
      // Abaikan error cache
    }
  }

  currentStateEmployees.forEach(pushEmp);

  return Array.from(merged.values());
}

const DEFAULT_LOCATIONS: LocationItem[] = [
  {
    id: 1,
    name: "Kantor Utama",
    latitude: DEFAULT_LAT,
    longitude: DEFAULT_LNG,
    radius_meters: LOCKED_DEFAULT_RADIUS,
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

const formatMinutesToClockWIB = (minutes: number) => {
  const safeMin = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(safeMin / 60)).padStart(2, "0");
  const mm = String(safeMin % 60).padStart(2, "0");
  return `${hh}:${mm} WIB`;
};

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

function parseSavedLocation(raw: string | null): LocationItem | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    const lat = Number(p.latitude);
    const lng = Number(p.longitude);
    const rad = normalizeLockedRadius(p.radius_meters);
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
  const qrMap = loadQrPerEmpMap();
  const pinMap = loadPinMap();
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

  const normalizedEmployees = ensureLockedEmployees(
    params.employees,
    weeklyMap,
    loadDeviceRegistry(),
    qrMap,
    pinMap
  ).map((emp) => {
    const codeUpper = emp.emp_code.toUpperCase();
    const defCode = shiftTimeToCode(emp.shift_start_time);
    const wk = mergeWeeklyPreservingPM(
      emp.weekly_schedule,
      weeklyMap[codeUpper],
      defCode
    );

    const empEntries = cleanEntries.filter(
      (e) =>
        Number(e.employee_id) === Number(emp.id) ||
        (e.emp_code && e.emp_code.toUpperCase() === codeUpper)
    );
    if (empEntries.length > 0) {
      matchedCount++;
    }

    weeklyMap[codeUpper] = wk;
    const resolvedPin =
      (codeUpper && pinMap[codeUpper] !== undefined
        ? String(pinMap[codeUpper]).trim()
        : "") ||
      String(emp.pin_code ?? "").trim() ||
      "1001";
    pinMap[codeUpper] = resolvedPin;

    return {
      ...emp,
      emp_code: codeUpper,
      pin_code: resolvedPin,
      shift_start_time: normalizeShiftTime(emp.shift_start_time),
      weekly_schedule: wk,
      qr_enabled:
        qrMap[codeUpper] !== undefined
          ? Boolean(qrMap[codeUpper])
          : Boolean(emp.qr_enabled),
    };
  });

  savePinMap(pinMap);

  const staffOnly = normalizedEmployees.filter((e) => e.role === "STAFF");
  if (findings.length === 0) {
    findings.push(
      `Seluruh data absensi, PIN anggota, default radius lock ${LOCKED_DEFAULT_RADIUS}m, QR per anggota, kontrol QR & jadwal mingguan sinkron otomatis.`
    );
  }
  findings.push(
    params.posterCleared || !params.poster
      ? `Gambar jadwal mingguan belum dipasang/dibersihkan; jadwal manual ${staffOnly.length} karyawan tetap terjaga.`
      : `Gambar jadwal mingguan (${params.poster.fileName}) tampil di Admin & Karyawan tanpa menimpa jadwal manual anggota.`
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
      qrPerEmp: {} as Record<string, boolean>,
      qrNotifByEmp: {} as Record<string, string>,
      pinMap: {} as Record<string, string>,
      staffEmpId: 3,
      staffEmpCode: "AP-SCRTY-MPI.22112026.0001",
      queue: [] as TimeEntry[],
      employees: DEFAULT_EMPLOYEES,
      locations: DEFAULT_LOCATIONS,
      entries: [] as TimeEntry[],
      schedulePoster: null as UploadedSchedulePoster | null,
      posterCleared: false,
      companyLogo: null as UploadedCompanyLogo | null,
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
  const qrPerEmp = loadQrPerEmpMap();
  const qrNotifByEmp = loadQrNotifMap();
  const pinMap = loadPinMap();
  let employees = ensureLockedEmployees(
    DEFAULT_EMPLOYEES,
    weeklyMap,
    devReg,
    qrPerEmp,
    pinMap
  );
  let locations = DEFAULT_LOCATIONS;
  let entries: TimeEntry[] = [];
  let isDeviceLockedKaryawan = false;
  let serverMode: ServerMode = "ADMIN";
  let isAuthenticatedPrivileged = false;
  const posterCleared = isSchedulePosterCleared();
  const schedulePoster = posterCleared ? null : loadSchedulePoster();
  const companyLogo = loadCompanyLogo();
  const geminiHealth = loadGeminiHealthReport();

  try {
    const params = new URLSearchParams(window.location.search);
    const qServer = (params.get("server") || "").toLowerCase();
    const qEmp = (params.get("emp") || "").trim().toUpperCase();
    const qPin = (params.get("pin") || "").trim();
    const savedAuthServer = localStorage.getItem(AUTH_SERVER_KEY);

    if (
      qServer === "karyawan" ||
      qServer === "staff" ||
      qEmp ||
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
        employees = ensureLockedEmployees(
          c.employees,
          weeklyMap,
          devReg,
          qrPerEmp,
          pinMap
        );
      }
      if (Array.isArray(c.locations) && c.locations.length > 0) {
        locations = c.locations.map((l: LocationItem) => ({
          id: Number(l.id) || 1,
          name: String(l.name || "Kantor Utama"),
          latitude: Number(l.latitude) || DEFAULT_LAT,
          longitude: Number(l.longitude) || DEFAULT_LNG,
          radius_meters: normalizeLockedRadius(l.radius_meters),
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

    if (qEmp && qPin) {
      const targetEmp = employees.find(
        (e) =>
          e.emp_code.toUpperCase() === qEmp &&
          ((pinMap[e.emp_code.toUpperCase()] !== undefined
            ? String(pinMap[e.emp_code.toUpperCase()]).trim()
            : "") || String(e.pin_code ?? "").trim()) === qPin
      );
      if (targetEmp) {
        staffEmpId = Number(targetEmp.id) || 3;
        staffEmpCode = targetEmp.emp_code.toUpperCase();
        isStaffLoggedIn = true;
        localStorage.setItem(STAFF_EMP_KEY, String(staffEmpId));
        localStorage.setItem(STAFF_EMP_CODE_KEY, staffEmpCode);
        localStorage.setItem(STAFF_SESSION_KEY, "1");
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
    qrPerEmp,
    qrNotifByEmp,
    pinMap,
    staffEmpId,
    staffEmpCode,
    queue,
    employees,
    locations,
    entries,
    schedulePoster,
    posterCleared,
    companyLogo,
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
  const [pinRegistryMap, setPinRegistryMap] = useState<Record<string, string>>(
    boot.pinMap
  );
  const [qrPerEmpMap, setQrPerEmpMap] = useState<Record<string, boolean>>(
    boot.qrPerEmp
  );
  const [qrNotifByEmp, setQrNotifByEmp] = useState<Record<string, string>>(
    boot.qrNotifByEmp
  );
  const [locations, setLocations] = useState<LocationItem[]>(boot.locations);
  const [serverEntries, setServerEntries] = useState<TimeEntry[]>(boot.entries);
  const [offlineQueue, setOfflineQueue] = useState<TimeEntry[]>(boot.queue);
  const [staffEmpId, setStaffEmpId] = useState<number>(boot.staffEmpId);
  const [staffEmpCode, setStaffEmpCode] = useState<string>(boot.staffEmpCode);
  const [dbConnected, setDbConnected] = useState<boolean>(true);

  const [companyLogo, setCompanyLogo] = useState<UploadedCompanyLogo | null>(
    boot.companyLogo
  );
  const [logoFileName, setLogoFileName] = useState<string>(
    boot.companyLogo?.fileName || "Murinda Bawaan (1000435793.jpg)"
  );
  const [logoZoomOpen, setLogoZoomOpen] = useState<boolean>(false);
  const [murindaFallbackIdx, setMurindaFallbackIdx] = useState<number>(0);

  const [qrZoomOpen, setQrZoomOpen] = useState<boolean>(false);
  const [selectedQrEmpCode, setSelectedQrEmpCode] = useState<string>(() => {
    const first = boot.employees.find((e) => e.role === "STAFF");
    return first ? first.emp_code : "AP-SCRTY-MPI.22112026.0001";
  });
  const [previewEmpQrModal, setPreviewEmpQrModal] = useState<Employee | null>(
    null
  );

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
  const [selfieErrorOccurred, setSelfieErrorOccurred] = useState(false);
  const [selfieErrorMessage, setSelfieErrorMessage] = useState("");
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
    "Klik tombol Absen Masuk / Keluar untuk foto selfie langsung."
  );

  const [dismissedLateUuid, setDismissedLateUuid] = useState<string | null>(null);
  const [dismissedQrBannerKey, setDismissedQrBannerKey] = useState<string>("");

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
    boot.schedulePoster?.fileName || "Tidak ada file gambar yang dipilih"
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
    pin_code: "",
    shift_start_time: "07.00",
    weekly_schedule: buildDefaultWeeklySchedule("P"),
    qr_enabled: false,
  });
  const [latInput, setLatInput] = useState<string>(
    String(boot.locations[0]?.latitude ?? DEFAULT_LAT)
  );
  const [lngInput, setLngInput] = useState<string>(
    String(boot.locations[0]?.longitude ?? DEFAULT_LNG)
  );
  const [radiusInput, setRadiusInput] = useState<string>(
    String(
      normalizeLockedRadius(
        boot.locations[0]?.radius_meters ?? LOCKED_DEFAULT_RADIUS
      )
    )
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
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const empFormSectionRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef<number>(0);
  const syncInFlightRef = useRef<boolean>(false);
  const posterClearedRef = useRef<boolean>(boot.posterCleared);
  const employeesRef = useRef<Employee[]>(boot.employees);
  const entriesRef = useRef<TimeEntry[]>(boot.entries);
  const posterRef = useRef<UploadedSchedulePoster | null>(boot.schedulePoster);
  const manualWeeklyLockRef = useRef<Record<string, WeeklyScheduleMap>>({});
  const activeActionRef = useRef<"CLOCK_IN" | "CLOCK_OUT">("CLOCK_IN");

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

  useEffect(() => {
    activeActionRef.current = selectedAction;
  }, [selectedAction]);

  const notify = useCallback((type: "ok" | "warn" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const activeMurindaLogoSrc = useMemo(() => {
    if (companyLogo?.imageDataUrl) return companyLogo.imageDataUrl;
    if (murindaFallbackIdx === 0) return MURINDA_DEFAULT_LOGO_SRC;
    if (murindaFallbackIdx === 1) return MURINDA_SECONDARY_LOGO_SRC;
    return MURINDA_DEFAULT_LOGO_SRC;
  }, [companyLogo, murindaFallbackIdx]);

  const handleMurindaLogoError = useCallback(() => {
    if (companyLogo?.imageDataUrl) {
      setMurindaFallbackIdx(0);
      return;
    }
    setMurindaFallbackIdx((prev) => (prev === 0 ? 1 : 0));
  }, [companyLogo]);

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
  const minuteBucketMs = useMemo(
    () => Math.floor(nowMs / 60000) * 60000,
    [nowMs]
  );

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
    const qrEmpExists = staffList.some(
      (s) => s.emp_code.toUpperCase() === selectedQrEmpCode.toUpperCase()
    );
    if (!qrEmpExists) {
      setSelectedQrEmpCode(staffList[0].emp_code);
    }
  }, [staffList, reportEmpFilter, selectedQrEmpCode]);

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
  }, [
    isDeviceLockedKaryawan,
    serverMode,
    staffList,
    staffEmpCode,
    staffEmpId,
    employees,
  ]);

  const isKaryawanMode = isDeviceLockedKaryawan || serverMode === "KARYAWAN";
  const isManagerServer = !isKaryawanMode && serverMode === "MANAGER";
  const isAdminServer = !isKaryawanMode && serverMode === "ADMIN";

  const isQrModeActiveForActiveUser = useMemo(() => {
    if (!activeUser) return false;
    const codeUpper = activeUser.emp_code.toUpperCase();
    if (!isKaryawanMode) return true;
    if (qrPerEmpMap[codeUpper] !== undefined) {
      return Boolean(qrPerEmpMap[codeUpper]);
    }
    return Boolean(activeUser.qr_enabled);
  }, [activeUser, isKaryawanMode, qrPerEmpMap]);

  const activeUserQrNotification = useMemo(() => {
    if (!activeUser) return "";
    return qrNotifByEmp[activeUser.emp_code.toUpperCase()] || "";
  }, [activeUser, qrNotifByEmp]);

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
        if (!opts?.silent) setIsGeminiRunning(true);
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
            `Auto-Heal & AI Kontrol (${finalReport.healthScore}/100 • ${finalReport.statusLabel}): data absen, PIN & jadwal sinkron otomatis.`
          );
        }
      } catch {
        // Isolasi error AI agar tidak mengganggu server/APK absen
      } finally {
        if (!opts?.silent) setIsGeminiRunning(false);
      }
    },
    [notify]
  );

  const applyServerState = useCallback(
    (data: Record<string, unknown>) => {
      if (!data?.ok) return;
      if (data.dbConnected !== undefined) {
        setDbConnected(Boolean(data.dbConnected));
      }

      if (data.officeQr) {
        setOfficeQrCode(String(data.officeQr));
        localStorage.setItem(QR_CODE_KEY, String(data.officeQr));
      }

      if (
        data.companyLogo &&
        typeof data.companyLogo === "object" &&
        (data.companyLogo as UploadedCompanyLogo).imageDataUrl
      ) {
        const srvLogo = data.companyLogo as UploadedCompanyLogo;
        setCompanyLogo(srvLogo);
        setLogoFileName(srvLogo.fileName || "Logo Perusahaan");
        saveCompanyLogo(srvLogo);
      }

      const nextQrMap = loadQrPerEmpMap();
      if (data.qrPerEmployee && typeof data.qrPerEmployee === "object") {
        Object.entries(data.qrPerEmployee as Record<string, unknown>).forEach(
          ([k, v]) => {
            nextQrMap[String(k).trim().toUpperCase()] = Boolean(v);
          }
        );
      }

      const nextNotifMap = loadQrNotifMap();
      if (data.qrNotifications && typeof data.qrNotifications === "object") {
        Object.entries(data.qrNotifications as Record<string, unknown>).forEach(
          ([k, v]) => {
            if (typeof v === "string") {
              nextNotifMap[String(k).trim().toUpperCase()] = v;
            }
          }
        );
      }

      const nextPinMap = loadPinMap();
      if (data.pinMap && typeof data.pinMap === "object") {
        Object.entries(data.pinMap as Record<string, unknown>).forEach(
          ([k, v]) => {
            const code = String(k || "").trim().toUpperCase();
            const pin = String(v ?? "").trim();
            if (code && pin) nextPinMap[code] = pin;
          }
        );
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
        setScheduleFileName("Tidak ada file gambar yang dipilih");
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
        setScheduleFileName(poster.fileName || "Jadwal Gambar");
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
                const resolvedQr =
                  nextQrMap[codeUpper] !== undefined
                    ? Boolean(nextQrMap[codeUpper])
                    : e.qr_enabled !== undefined
                    ? Boolean(e.qr_enabled)
                    : Boolean(prevMatch?.qr_enabled);
                nextQrMap[codeUpper] = resolvedQr;

                const resolvedPin =
                  (nextPinMap[codeUpper] !== undefined
                    ? String(nextPinMap[codeUpper]).trim()
                    : "") ||
                  String(prevMatch?.pin_code ?? "").trim() ||
                  String(e.pin_code ?? "").trim() ||
                  "1001";
                nextPinMap[codeUpper] = resolvedPin;

                return {
                  ...e,
                  emp_code: codeUpper,
                  pin_code: resolvedPin,
                  shift_start_time: normalizeShiftTime(
                    e.shift_start_time ||
                      prevMatch?.shift_start_time ||
                      shiftCodeToStartTime(serverSchedule.Senin || "P")
                  ),
                  weekly_schedule: serverSchedule,
                  last_device: e.last_device || prevMatch?.last_device,
                  qr_enabled: resolvedQr,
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
                const resolvedQr =
                  nextQrMap[codeUpper] !== undefined
                    ? Boolean(nextQrMap[codeUpper])
                    : Boolean(pe.qr_enabled);
                nextQrMap[codeUpper] = resolvedQr;
                const resolvedPin =
                  (nextPinMap[codeUpper] !== undefined
                    ? String(nextPinMap[codeUpper]).trim()
                    : "") || String(pe.pin_code ?? "").trim() || "1001";
                nextPinMap[codeUpper] = resolvedPin;
                return {
                  ...pe,
                  pin_code: resolvedPin,
                  weekly_schedule: mergedWk,
                  qr_enabled: resolvedQr,
                };
              });

        setPinRegistryMap(nextPinMap);
        savePinMap(nextPinMap);
        setQrPerEmpMap(nextQrMap);
        saveQrPerEmpMap(nextQrMap);
        setQrNotifByEmp(nextNotifMap);
        saveQrNotifMap(nextNotifMap);
        localStorage.setItem(WEEKLY_SCHED_KEY, JSON.stringify(weeklyMap));
        const nextEmps = ensureLockedEmployees(
          baseList,
          weeklyMap,
          devReg,
          nextQrMap,
          nextPinMap
        );

        const nextLocs: LocationItem[] =
          rawLocs.length > 0
            ? rawLocs.map((l) => ({
                id: Number(l.id) || 1,
                name: String(l.name || "Kantor Utama"),
                latitude: Number(l.latitude) || DEFAULT_LAT,
                longitude: Number(l.longitude) || DEFAULT_LNG,
                radius_meters: normalizeLockedRadius(l.radius_meters),
              }))
            : DEFAULT_LOCATIONS;

        setLocations(nextLocs);
        if (nextLocs[0]) {
          localStorage.setItem(LOC_KEY, JSON.stringify(nextLocs[0]));
        }
        setLatInput(String(nextLocs[0]?.latitude ?? DEFAULT_LAT));
        setLngInput(String(nextLocs[0]?.longitude ?? DEFAULT_LNG));
        setRadiusInput(
          String(
            normalizeLockedRadius(
              nextLocs[0]?.radius_meters ?? LOCKED_DEFAULT_RADIUS
            )
          )
        );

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
              : prevEntries;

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

  const setEmployeeQrModeByAdmin = async (
    emp: Employee,
    enabled: boolean
  ) => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat mengatur Aktif/Nonaktif mode QR karyawan."
      );
      return;
    }

    const codeUpper = emp.emp_code.trim().toUpperCase();
    const stampWib = formatFullTimestampWIB(nowMs);
    const notifMsg = enabled
      ? `Admin MENGAKTIFKAN absen mode QR Code untuk ${emp.full_name} (${stampWib}). Silakan scan/gunakan QR Code saat terjadi error foto selfie.`
      : `Admin MENONAKTIFKAN absen mode QR Code untuk ${emp.full_name} (${stampWib}). Gunakan foto selfie 1-klik atau izin ke Admin jika error selfie.`;

    const nextQrMap = { ...loadQrPerEmpMap(), [codeUpper]: enabled };
    const nextNotifMap = { ...loadQrNotifMap(), [codeUpper]: notifMsg };

    setQrPerEmpMap(nextQrMap);
    saveQrPerEmpMap(nextQrMap);
    setQrNotifByEmp(nextNotifMap);
    saveQrNotifMap(nextNotifMap);

    setEmployees((prev) =>
      prev.map((item) =>
        item.emp_code.toUpperCase() === codeUpper
          ? { ...item, qr_enabled: enabled }
          : item
      )
    );

    if (!enabled && activeUser?.emp_code.toUpperCase() === codeUpper) {
      stopQrCam();
      setQrInput("");
    }

    broadcastLiveSync({
      qrPerEmp: nextQrMap,
      qrNotifByEmp: nextNotifMap,
      triggerRefresh: true,
    });

    if (navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SET_EMPLOYEE_QR_MODE",
            payload: {
              emp_code: codeUpper,
              employee_id: emp.id,
              qr_enabled: enabled,
              notification: notifMsg,
            },
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok) applyServerState(data);
        }
      } catch {
        // Tetap tersimpan lokal & tersinkron lintas tab
      }
    }

    notify(
      "ok",
      `Mode QR ${emp.full_name} diatur menjadi ${
        enabled ? "AKTIF" : "NONAKTIF"
      } & notifikasi dikirim ke dasbor karyawan.`
    );
  };

  const syncOfflineQueue = useCallback(
    async (queue: TimeEntry[], silent = false) => {
      if (!navigator.onLine || queue.length === 0 || syncInFlightRef.current) {
        return;
      }
      syncInFlightRef.current = true;
      if (!silent) setIsSyncing(true);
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
        if (!silent) setIsSyncing(false);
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
      if (!silent) setIsSyncing(true);
      try {
        const rawQ = localStorage.getItem(QUEUE_KEY);
        const pending: TimeEntry[] = rawQ ? JSON.parse(rawQ) : [];
        if (pending.length > 0) await syncOfflineQueue(pending, true);

        const res = await fetch(`/api/absen?t=${Date.now()}`, {
          cache: "no-store",
        });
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
        if (!silent) setIsSyncing(false);
      }
    },
    [notify, syncOfflineQueue, applyServerState]
  );

  useEffect(() => {
    if (!isOnline) return;
    const poller = window.setInterval(() => {
      void refreshServer(true);
    }, 1500);
    return () => clearInterval(poller);
  }, [isOnline, refreshServer]);

  useEffect(() => {
    if (!isOnline || offlineQueue.length === 0) return;
    const timer = window.setInterval(() => {
      void syncOfflineQueue(offlineQueue, true);
    }, 2000);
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

    type LiveSyncDetail = {
      posterCleared?: boolean;
      companyLogo?: UploadedCompanyLogo | null;
      weeklySchedules?: Record<string, WeeklyScheduleMap>;
      qrPerEmp?: Record<string, boolean>;
      qrNotifByEmp?: Record<string, string>;
      pinMap?: Record<string, string>;
      employees?: Employee[];
      triggerRefresh?: boolean;
    };

    const handleRealtimePayload = (detail?: LiveSyncDetail) => {
      if (!detail) return;
      if (detail.posterCleared) {
        setPosterCleared(true);
        posterClearedRef.current = true;
        setSchedulePoster(null);
        setSchedulePreview([]);
        setScheduleFileName("Tidak ada file gambar yang dipilih");
        setScheduleImageZoomOpen(false);
      }
      if (detail.companyLogo !== undefined) {
        setCompanyLogo(detail.companyLogo);
        setLogoFileName(
          detail.companyLogo?.fileName || "Murinda Bawaan (1000435793.jpg)"
        );
        setMurindaFallbackIdx(0);
      }
      if (detail.pinMap) {
        setPinRegistryMap(detail.pinMap);
        savePinMap(detail.pinMap);
      }
      if (detail.weeklySchedules || detail.employees || detail.pinMap) {
        const wm = detail.weeklySchedules || loadWeeklySchedulesMap();
        const pm = detail.pinMap || loadPinMap();
        const qm = detail.qrPerEmp || loadQrPerEmpMap();
        setEmployees((prev) =>
          ensureLockedEmployees(
            detail.employees && detail.employees.length > 0
              ? detail.employees
              : prev,
            wm,
            loadDeviceRegistry(),
            qm,
            pm
          )
        );
      }
      if (detail.qrPerEmp) {
        setQrPerEmpMap(detail.qrPerEmp);
      }
      if (detail.qrNotifByEmp) {
        setQrNotifByEmp(detail.qrNotifByEmp);
      }
      if (detail.triggerRefresh && navigator.onLine) {
        void refreshServer(true);
      }
    };

    const onLiveSyncEvent = (ev: Event) => {
      handleRealtimePayload((ev as CustomEvent<LiveSyncDetail>).detail);
    };

    let bc: BroadcastChannel | null = null;
    try {
      if ("BroadcastChannel" in window) {
        bc = new BroadcastChannel(REALTIME_CHANNEL_NAME);
        bc.onmessage = (msgEv) => {
          handleRealtimePayload(msgEv.data as LiveSyncDetail);
        };
      }
    } catch {
      // Abaikan
    }

    const onStorageSync = (ev: StorageEvent) => {
      if (ev.key === COMPANY_LOGO_KEY) {
        const loadedLogo = loadCompanyLogo();
        setCompanyLogo(loadedLogo);
        setLogoFileName(
          loadedLogo?.fileName || "Murinda Bawaan (1000435793.jpg)"
        );
        setMurindaFallbackIdx(0);
      }
      if (ev.key === PIN_MAP_KEY) {
        const nextPins = loadPinMap();
        setPinRegistryMap(nextPins);
        setEmployees((prev) =>
          ensureLockedEmployees(
            prev,
            loadWeeklySchedulesMap(),
            loadDeviceRegistry(),
            loadQrPerEmpMap(),
            nextPins
          )
        );
      }
      if (ev.key === CACHE_KEY && ev.newValue) {
        try {
          const c = JSON.parse(ev.newValue);
          if (Array.isArray(c?.employees) && c.employees.length > 0) {
            setEmployees(
              ensureLockedEmployees(
                c.employees,
                loadWeeklySchedulesMap(),
                loadDeviceRegistry(),
                loadQrPerEmpMap(),
                loadPinMap()
              )
            );
          }
          if (Array.isArray(c?.entries)) {
            setServerEntries(c.entries);
          }
        } catch {
          // Abaikan
        }
      }
      if (ev.key === QR_PER_EMP_KEY) {
        setQrPerEmpMap(loadQrPerEmpMap());
      }
      if (ev.key === QR_NOTIF_KEY) {
        setQrNotifByEmp(loadQrNotifMap());
      }
      if (ev.key === SCHEDULE_CLEARED_KEY) {
        if (ev.newValue === "1") {
          setPosterCleared(true);
          posterClearedRef.current = true;
          setSchedulePoster(null);
          setSchedulePreview([]);
          setScheduleFileName("Tidak ada file gambar yang dipilih");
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
            setScheduleFileName(parsed.fileName || "Jadwal Gambar");
          } catch {
            // Abaikan
          }
        } else if (!ev.newValue) {
          setSchedulePoster(null);
          setSchedulePreview([]);
          setScheduleFileName("Tidak ada file gambar yang dipilih");
          setScheduleImageZoomOpen(false);
        }
      }
      if (ev.key === WEEKLY_SCHED_KEY) {
        const wm = loadWeeklySchedulesMap();
        setEmployees((prev) =>
          ensureLockedEmployees(
            prev,
            wm,
            loadDeviceRegistry(),
            loadQrPerEmpMap(),
            loadPinMap()
          )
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
      if (bc) bc.close();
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

    const findLocalMatch = (list: Employee[]): Employee | undefined => {
      const pins = loadPinMap();
      return list.find((emp) => {
        const empCode = String(emp.emp_code || "").trim().toUpperCase();
        const empName = String(emp.full_name || "").trim().toUpperCase();
        const effectivePin =
          (empCode && pins[empCode] !== undefined
            ? String(pins[empCode]).trim()
            : "") || String(emp.pin_code ?? "").trim();
        const idOrNameMatch = empCode === codeClean || empName === codeClean;
        return idOrNameMatch && effectivePin === pinClean;
      });
    };

    let matched: Employee | undefined = findLocalMatch(
      getAllKnownEmployeesForLogin(employees)
    );

    if (navigator.onLine) {
      try {
        const res = await fetch(`/api/absen?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const latestSrv = await res.json();
          if (latestSrv?.ok) {
            applyServerState(latestSrv);
            if (Array.isArray(latestSrv.employees)) {
              matched =
                findLocalMatch(latestSrv.employees as Employee[]) || matched;
            }
          }
        }
      } catch {
        // Lanjut ke VERIFY_LOGIN
      }

      if (!matched) {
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
          } else if (Array.isArray(data?.employees) && data.employees.length > 0) {
            const fromSrv = findLocalMatch(data.employees as Employee[]);
            if (fromSrv) matched = fromSrv;
          }
        } catch {
          // Fallback ke data lokal/cache jika permintaan jaringan gagal
        }
      }
    }

    setIsLoggingInStaff(false);

    if (!matched) {
      notify(
        "err",
        "ID Karyawan atau PIN salah. Pastikan ID Karyawan dan PIN sesuai yang diatur Admin."
      );
      return;
    }

    const resolvedCode = String(matched.emp_code || codeClean)
      .trim()
      .toUpperCase();
    const resolvedPin = String(pinClean).trim();

    const nextPins = { ...loadPinMap(), [resolvedCode]: resolvedPin };
    setPinRegistryMap(nextPins);
    savePinMap(nextPins);

    const syncedEmp: Employee = {
      ...matched,
      emp_code: resolvedCode,
      pin_code: resolvedPin,
      role: normalizeRole(matched.role),
      last_device: devInfo,
    };

    const devReg = loadDeviceRegistry();
    devReg[resolvedCode] = devInfo;
    localStorage.setItem(DEVICE_REG_KEY, JSON.stringify(devReg));

    setEmployees((prev) => {
      const exists = prev.some(
        (emp) =>
          emp.emp_code.toUpperCase() === resolvedCode ||
          Number(emp.id) === Number(syncedEmp.id)
      );
      const next = exists
        ? prev.map((emp) =>
            emp.emp_code.toUpperCase() === resolvedCode ||
            Number(emp.id) === Number(syncedEmp.id)
              ? { ...emp, ...syncedEmp, last_device: devInfo }
              : emp
          )
        : [...prev, syncedEmp];

      try {
        const rawCache = localStorage.getItem(CACHE_KEY);
        const parsedCache = rawCache ? JSON.parse(rawCache) : {};
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            ...parsedCache,
            employees: next,
          })
        );
      } catch {
        // Abaikan error cache
      }
      return next;
    });

    if (navigator.onLine) {
      void fetch("/api/absen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_EMPLOYEE",
          payload: {
            id: syncedEmp.id,
            emp_code: resolvedCode,
            full_name: syncedEmp.full_name,
            role: syncedEmp.role,
            department: syncedEmp.department || "Security Dormitory Batang",
            pin_code: resolvedPin,
            shift_start_time: normalizeShiftTime(syncedEmp.shift_start_time),
            weekly_schedule: syncedEmp.weekly_schedule,
            qr_enabled: Boolean(syncedEmp.qr_enabled),
          },
        }),
        cache: "no-store",
      }).catch(() => {});
    }

    setStaffEmpId(Number(syncedEmp.id) || 3);
    setStaffEmpCode(resolvedCode);
    localStorage.setItem(STAFF_EMP_KEY, String(Number(syncedEmp.id) || 3));
    localStorage.setItem(STAFF_EMP_CODE_KEY, resolvedCode);
    localStorage.setItem(STAFF_SESSION_KEY, "1");
    setIsStaffLoggedIn(true);
    setStaffLoginPin("");

    notify(
      "ok",
      `Login berhasil: ${syncedEmp.full_name} (${resolvedCode}) • Data & jadwal sinkron!`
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
      radius_meters: normalizeLockedRadius(loc.radius_meters),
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
      return `${gpsStatusText} • Target (${targetLocation.latitude}, ${targetLocation.longitude}) • Radius Lock ${targetLocation.radius_meters}m`;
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

  const todayStr = useMemo(
    () => getJakartaDateStr(new Date(minuteBucketMs).toISOString()),
    [minuteBucketMs]
  );

  const monthlyScoresRanking = useMemo<EmployeeMonthlyMetric[]>(() => {
    const thirtyDaysAgoMs = minuteBucketMs - 30 * 86400000;
    const currentMonthPrefix = todayStr.slice(0, 7);

    return staffList
      .map((emp) => {
        const empClockIns = allEntries
          .filter((e) => {
            if (e.entry_type !== "CLOCK_IN") return false;
            const sameEmp =
              Number(e.employee_id) === Number(emp.id) ||
              (e.emp_code &&
                e.emp_code.toUpperCase() === emp.emp_code.toUpperCase());
            if (!sameEmp) return false;
            const ms = new Date(e.punched_at).getTime();
            const dateStr = getJakartaDateStr(e.punched_at);
            return (
              (!isNaN(ms) && ms >= thirtyDaysAgoMs) ||
              dateStr.startsWith(currentMonthPrefix)
            );
          })
          .sort(
            (a, b) =>
              new Date(a.punched_at).getTime() - new Date(b.punched_at).getTime()
          );

        let totalLateMinutes = 0;
        let lateCount = 0;
        let onTimeCount = 0;
        let arrivalMinutesSum = 0;
        let earliestMs = Infinity;

        for (const item of empClockIns) {
          const ms = new Date(item.punched_at).getTime();
          if (!isNaN(ms) && ms < earliestMs) earliestMs = ms;
          arrivalMinutesSum += getWibMinutesOfDay(item.punched_at);
          const shift = getEmployeeShiftForIso(emp, item.punched_at);
          const detail = calcLateDetail(item.punched_at, shift.startTime);
          if (detail.isLate) {
            lateCount += 1;
            totalLateMinutes += detail.lateMinutes;
          } else {
            onTimeCount += 1;
          }
        }

        const clockInCount = empClockIns.length;
        const avgArrivalWib =
          clockInCount > 0
            ? formatMinutesToClockWIB(arrivalMinutesSum / clockInCount)
            : "-";

        const rawScore =
          clockInCount === 0
            ? 75
            : 100 -
              totalLateMinutes * 0.6 -
              lateCount * 4 +
              Math.min(10, onTimeCount * 0.5);
        const score = Math.max(0, Math.min(100, Math.round(rawScore)));

        const daysElapsed =
          earliestMs < Infinity
            ? Math.max(
                1,
                Math.floor((minuteBucketMs - earliestMs) / 86400000) + 1
              )
            : 0;
        const isOneMonthReady = daysElapsed >= 30 || clockInCount >= 20;

        return {
          emp,
          clockInCount,
          onTimeCount,
          lateCount,
          totalLateMinutes,
          avgArrivalWib,
          score,
          daysElapsed,
          isOneMonthReady,
        };
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.totalLateMinutes !== b.totalLateMinutes) {
          return a.totalLateMinutes - b.totalLateMinutes;
        }
        return a.emp.full_name.localeCompare(b.emp.full_name);
      });
  }, [staffList, allEntries, minuteBucketMs, todayStr]);

  const mostDiligentEmployee = useMemo<EmployeeMonthlyMetric | null>(() => {
    if (monthlyScoresRanking.length === 0) return null;
    const neverLatePool = monthlyScoresRanking.filter(
      (m) => m.clockInCount > 0 && m.totalLateMinutes === 0
    );
    if (neverLatePool.length > 0) {
      return [...neverLatePool].sort(
        (a, b) => b.clockInCount - a.clockInCount || b.score - a.score
      )[0];
    }
    return monthlyScoresRanking[0];
  }, [monthlyScoresRanking]);

  const mostLazyEmployee = useMemo<EmployeeMonthlyMetric | null>(() => {
    if (monthlyScoresRanking.length === 0) return null;
    const latePool = monthlyScoresRanking.filter(
      (m) => m.totalLateMinutes > 0 || m.lateCount > 0
    );
    if (latePool.length > 0) {
      return [...latePool].sort(
        (a, b) =>
          b.totalLateMinutes - a.totalLateMinutes ||
          b.lateCount - a.lateCount ||
          a.score - b.score
      )[0];
    }
    return [...monthlyScoresRanking].sort((a, b) => a.score - b.score)[0] || null;
  }, [monthlyScoresRanking]);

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

    const diff = minuteBucketMs - new Date(last.punched_at).getTime();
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
  }, [activeUser, allEntries, todayStr, minuteBucketMs]);

  const isActionLocked = (actionType: "CLOCK_IN" | "CLOCK_OUT") => {
    if (actionType === "CLOCK_IN" && attendanceGuard.hasClockInToday) {
      return true;
    }
    if (actionType === "CLOCK_OUT" && attendanceGuard.hasClockOutToday) {
      return true;
    }
    return attendanceGuard.inCooldown;
  };

  const submitAttendance = useCallback(
    async (
      typeOverride?: "CLOCK_IN" | "CLOCK_OUT",
      manualCodeOverride?: string,
      selfieOverride?: string | null,
      viaQrOnSelfieError = false
    ) => {
      unlockAudioContext();
      if (!activeUser) return;
      const syncedNow = Date.now() + offsetRef.current;
      setNowMs(syncedNow);

      const entryType = typeOverride || activeActionRef.current;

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

      if (viaQrOnSelfieError && isKaryawanMode && !isQrModeActiveForActiveUser) {
        notify(
          "err",
          "Mode QR Code untuk akun Anda sedang NONAKTIF. Silakan izin terlebih dahulu kepada Admin untuk mengaktifkan absen QR Code saat terjadi error foto selfie."
        );
        return;
      }

      if (enteredCode && enteredCode !== officeQrCode.trim().toUpperCase()) {
        notify(
          "err",
          `Kode Barcode/QR salah! Gunakan QR resmi (${officeQrCode}).`
        );
        return;
      }

      const selfieDataToSend =
        selfieOverride !== undefined ? selfieOverride : capturedSelfie;

      if (!selfieDataToSend && !viaQrOnSelfieError) {
        notify(
          "err",
          "Absensi wajib melalui foto selfie satu klik (atau gunakan QR Code yang telah diaktifkan Admin saat terjadi error foto selfie)."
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
      const locStampNote = viaQrOnSelfieError
        ? `QR Aktif (Error Selfie) • GPS ${latVal}, ${lngVal} (${
            geofence?.distance ?? 0
          }m)`
        : `TimeMark GPS ${latVal}, ${lngVal} (${geofence?.distance ?? 0}m)`;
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
        mode: selfieDataToSend
          ? "SELFIE 1-KLIK + GPS"
          : "QR AKTIF (ERROR SELFIE)",
        notes: lateInfo.isLate
          ? `${lateInfo.statusNote} • ${locStampNote}`
          : locStampNote,
        latitude: latVal,
        longitude: lngVal,
        distance_meters: geofence?.distance ?? 0,
        is_within_geofence: geofence ? geofence.inside : true,
        selfie_data: selfieDataToSend || null,
        face_detected: Boolean(selfieDataToSend && faceStatus !== "no_face"),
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
      setSelfieErrorOccurred(false);
      setSelfieErrorMessage("");
      setFaceStatus("idle");
      setFaceText("Klik tombol Absen Masuk / Keluar untuk foto selfie langsung.");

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
    },
    [
      activeUser,
      attendanceGuard,
      qrInput,
      officeQrCode,
      isKaryawanMode,
      isQrModeActiveForActiveUser,
      capturedSelfie,
      gpsCoords,
      geofence,
      targetLocation,
      faceStatus,
      offlineQueue,
      isAdminServer,
      syncOfflineQueue,
      refreshServer,
      notify,
    ]
  );

  const startScannerCamera = async (forAction?: "CLOCK_IN" | "CLOCK_OUT") => {
    if (isKaryawanMode && !isQrModeActiveForActiveUser) {
      notify(
        "err",
        "Mode QR Code NONAKTIF. Izin dulu ke Admin agar absen QR diaktifkan saat terjadi error selfie."
      );
      return;
    }
    try {
      const targetAct = forAction || activeActionRef.current;
      setSelectedAction(targetAct);
      activeActionRef.current = targetAct;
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
              notify("ok", `QR terbaca (${raw}) — memproses absen otomatis...`);
              void submitAttendance(targetAct, raw, null, true);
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
          "Kamera scanner aktif. Ketik kode QR resmi lalu pilih Masuk/Keluar QR jika tidak terbaca otomatis."
        );
      }
    } catch {
      setQrCameraOn(false);
      notify("warn", "Kamera QR terkendala. Ketik kode QR resmi secara manual.");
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
        "Kamera depan aktif; klik Ambil Foto Selfie untuk langsung absen."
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
        setFaceText("Klik Ambil Foto Selfie untuk langsung menyimpan absen.");
        return;
      }
      faceRafRef.current = requestAnimationFrame(loop);
    };
    faceRafRef.current = requestAnimationFrame(loop);
  }, []);

  const openSelfieCamera = async (forAction?: "CLOCK_IN" | "CLOCK_OUT") => {
    const act = forAction || selectedAction;
    setSelectedAction(act);
    activeActionRef.current = act;
    try {
      stopQrCam();
      stopSelfieCam();
      setCapturedSelfie(null);
      setSelfieErrorOccurred(false);
      setSelfieErrorMessage("");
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
      const errMsg = isQrModeActiveForActiveUser
        ? "Kamera selfie gagal dibuka / error. Mode QR Code Anda AKTIF — silakan gunakan QR Code untuk absen Masuk/Keluar."
        : "Kamera selfie gagal dibuka / error. Mode QR Code NONAKTIF — minta izin ke Admin untuk mengaktifkan absen QR Code.";
      setSelfieErrorOccurred(true);
      setSelfieErrorMessage(errMsg);
      setFaceStatus("no_face");
      setFaceText(errMsg);
      notify("err", errMsg);
    }
  };

  const takeSelfiePhoto = async () => {
    const act = activeActionRef.current;
    if (!selfieVideoRef.current || !selfieCanvasRef.current) {
      const errMsg = isQrModeActiveForActiveUser
        ? "Kamera selfie tidak siap. Gunakan QR Code untuk absen Masuk/Keluar."
        : "Kamera selfie tidak siap. Mode QR Code NONAKTIF — minta izin ke Admin.";
      setSelfieErrorOccurred(true);
      setSelfieErrorMessage(errMsg);
      notify("err", errMsg);
      return;
    }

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
      const errMsg = isQrModeActiveForActiveUser
        ? "Wajah tidak terdeteksi / error foto selfie. Arahkan wajah atau pakai QR Code (AKTIF) untuk absen."
        : "Wajah tidak terdeteksi / error foto selfie. Arahkan wajah atau izin ke Admin untuk mengaktifkan QR Code.";
      setFaceStatus("no_face");
      setFaceText(errMsg);
      setSelfieErrorOccurred(true);
      setSelfieErrorMessage(errMsg);
      notify("err", errMsg);
      return;
    }

    const c = selfieCanvasRef.current;
    const width = 480;
    const height = 480;
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d");
    if (!ctx) {
      const errMsg =
        "Gagal memproses foto selfie. Gunakan QR Code (jika diaktifkan Admin) untuk absen Masuk/Keluar.";
      setSelfieErrorOccurred(true);
      setSelfieErrorMessage(errMsg);
      notify("err", errMsg);
      return;
    }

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
    const faceTag = FD ? (detected ? "FACE VERIFIED" : "CAM LIVE") : "CAM LIVE";
    const actionLabel = act === "CLOCK_OUT" ? "KELUAR" : "MASUK";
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
    setSelfieErrorOccurred(false);
    setSelfieErrorMessage("");
    setFaceStatus(FD ? "detected" : "fallback");
    setFaceText(`Foto ${actionLabel} diambil — mengirim absen otomatis...`);
    stopSelfieCam();

    void submitAttendance(act, undefined, dataUrl, false);
  };

  const handleQrFallbackSubmit = (act: "CLOCK_IN" | "CLOCK_OUT") => {
    setSelectedAction(act);
    activeActionRef.current = act;
    if (isKaryawanMode && !isQrModeActiveForActiveUser) {
      notify(
        "err",
        "Mode QR Code untuk akun Anda sedang NONAKTIF. Silakan izin dulu ke Admin agar absen QR diaktifkan saat terjadi error foto selfie."
      );
      return;
    }
    const codeClean = qrInput.trim().toUpperCase();
    if (!codeClean) {
      notify(
        "err",
        `Scan atau masukkan kode QR resmi (${officeQrCode}) untuk absen ${
          act === "CLOCK_OUT" ? "KELUAR" : "MASUK"
        } saat error selfie.`
      );
      return;
    }
    void submitAttendance(act, codeClean, null, true);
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
    const minMs = minuteBucketMs - limitDays * 86400000;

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
  }, [
    staffList,
    reportEmpFilter,
    reportFilter,
    minuteBucketMs,
    allEntries,
    todayStr,
  ]);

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
      const hasPhoto = Boolean(inEntry?.selfie_data || outEntry?.selfie_data);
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
  }, [
    employees,
    allEntries,
    photoEmpFilter,
    photoDateFilter,
    todayStr,
    targetLocation,
  ]);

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

  const handleCompanyLogoFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat mengunggah logo perusahaan."
      );
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage =
      file.type.startsWith("image/") ||
      /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);
    if (!isImage) {
      notify("err", "Pilih file gambar logo (PNG, JPG, WEBP, GIF).");
      if (logoInputRef.current) logoInputRef.current.value = "";
      return;
    }

    setLogoFileName(file.name);
    try {
      const imageDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") resolve(reader.result);
          else reject(new Error("Gagal membaca file logo"));
        };
        reader.onerror = () => reject(new Error("Gagal membaca file logo"));
        reader.readAsDataURL(file);
      });

      const uploadedAt = formatFullTimestampWIB(nowMs);
      const logoObj: UploadedCompanyLogo = {
        fileName: file.name,
        uploadedAt,
        uploadedBy: activeUser?.full_name || "Admin Operasional",
        imageDataUrl,
      };

      setCompanyLogo(logoObj);
      setMurindaFallbackIdx(0);
      saveCompanyLogo(logoObj);
      broadcastLiveSync({ companyLogo: logoObj, triggerRefresh: true });

      if (navigator.onLine) {
        try {
          const res = await fetch("/api/absen", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "SAVE_COMPANY_LOGO",
              payload: { companyLogo: logoObj },
            }),
            cache: "no-store",
          });
          if (res.ok) {
            const data = await res.json();
            applyServerState(data);
          }
        } catch {
          // Tetap tersimpan lokal & sinkron lintas tab
        }
      }

      notify(
        "ok",
        `Logo perusahaan (${file.name}) diperbarui & tampil di dasbor Admin maupun Karyawan.`
      );
    } catch {
      notify("err", `Gagal memuat gambar logo ${file.name}.`);
    } finally {
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  };

  const handleResetCompanyLogo = async () => {
    if (!isAdminServer) return;
    setCompanyLogo(null);
    setLogoFileName("Murinda Bawaan (1000435793.jpg)");
    setLogoZoomOpen(false);
    setMurindaFallbackIdx(0);
    saveCompanyLogo(null);
    broadcastLiveSync({ companyLogo: null, triggerRefresh: true });

    if (navigator.onLine) {
      try {
        await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SAVE_COMPANY_LOGO",
            payload: { companyLogo: null },
          }),
          cache: "no-store",
        });
      } catch {
        // Abaikan
      }
    }
    notify("ok", "Logo dikembalikan ke gambar asli Murinda bawaan.");
  };

  const handleDeleteScheduleImage = async () => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat menghapus gambar jadwal mingguan."
      );
      return;
    }

    setPosterCleared(true);
    posterClearedRef.current = true;
    setSchedulePoster(null);
    setSchedulePreview([]);
    setScheduleFileName("Tidak ada file gambar yang dipilih");
    setScheduleImageZoomOpen(false);
    setSchedulePosterClearedFlag(true);
    broadcastLiveSync({ posterCleared: true, triggerRefresh: true });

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
      "Gambar jadwal mingguan berhasil dihapus dari dasbor Admin dan Karyawan."
    );
  };

  const handleScheduleImageFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat mengunggah gambar jadwal mingguan."
      );
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage =
      file.type.startsWith("image/") ||
      /\.(png|jpe?g|webp|gif)$/i.test(file.name);

    if (!isImage) {
      notify(
        "err",
        "Gunakan file gambar jadwal (JPG, PNG, WEBP) untuk dasbor Admin & Karyawan."
      );
      if (scheduleInputRef.current) scheduleInputRef.current.value = "";
      return;
    }

    setScheduleFileName(file.name);
    try {
      const imageDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            resolve(reader.result);
          } else {
            reject(new Error("Gagal membaca gambar"));
          }
        };
        reader.onerror = () => reject(new Error("Gagal membaca gambar"));
        reader.readAsDataURL(file);
      });

      const uploadedAtLabel = formatFullTimestampWIB(nowMs);
      const posterObj: UploadedSchedulePoster = {
        fileName: file.name,
        uploadedAt: uploadedAtLabel,
        uploadedBy: activeUser?.full_name || "Admin Operasional",
        imageDataUrl,
        summaryRows: [],
      };

      setPosterCleared(false);
      posterClearedRef.current = false;
      setSchedulePosterClearedFlag(false);
      setSchedulePreview([]);
      setSchedulePoster(posterObj);
      localStorage.setItem(SCHEDULE_POSTER_KEY, JSON.stringify(posterObj));
      broadcastLiveSync({ posterCleared: false, triggerRefresh: true });

      if (navigator.onLine) {
        try {
          const res = await fetch("/api/absen", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "SAVE_SCHEDULE_POSTER",
              payload: {
                poster: posterObj,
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
        targetPoster: posterObj,
        forceCleared: false,
        syncToBackend: true,
      });

      notify(
        "ok",
        `Gambar jadwal ${file.name} berhasil masuk ke dasbor Admin & Karyawan (jadwal anggota tetap manual oleh Admin).`
      );
    } catch {
      notify("err", `Gagal memuat gambar jadwal ${file.name}.`);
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
        acc +
        calcLateDetail(g.inEntry.punched_at, g.shiftInfo.startTime).lateMinutes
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
          g.inEntry?.mode || g.outEntry?.mode || "SELFIE 1-KLIK + GPS",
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
      a.download = `Absensi_${periodTag}_${meta.memberName.replace(
        /\s+/g,
        "_"
      )}_${todayStr}.csv`;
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
          <td>${g.inEntry?.mode || g.outEntry?.mode || "SELFIE 1-KLIK + GPS"}</td>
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
    a.download = `MURINDA_${periodTag}_${meta.memberName.replace(
      /\s+/g,
      "_"
    )}_${todayStr}.xls`;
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
    const codeUpper = emp.emp_code.trim().toUpperCase();
    const defCode = shiftTimeToCode(emp.shift_start_time);
    const wk = mergeWeeklyPreservingPM(
      emp.weekly_schedule,
      manualWeeklyLockRef.current[codeUpper],
      defCode
    );
    const todayCode = wk[getJakartaDayKey(syncedIsoNow)] || wk.Senin || defCode;
    const currentPin =
      (codeUpper && pinRegistryMap[codeUpper] !== undefined
        ? String(pinRegistryMap[codeUpper]).trim()
        : "") || String(emp.pin_code ?? "").trim();

    setEmpForm({
      id: emp.id,
      emp_code: codeUpper,
      full_name: emp.full_name,
      role: emp.role,
      department: emp.department,
      pin_code: currentPin,
      shift_start_time:
        todayCode === "P/M" ? "P/M" : shiftCodeToStartTime(todayCode),
      weekly_schedule: wk,
      qr_enabled: Boolean(
        qrPerEmpMap[codeUpper] !== undefined
          ? qrPerEmpMap[codeUpper]
          : emp.qr_enabled
      ),
    });
    if (empFormSectionRef.current) {
      empFormSectionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
    notify(
      "ok",
      `Mode edit aktif untuk ${emp.full_name} (PIN saat ini: ${currentPin}). Ubah PIN atau jadwal lalu klik Simpan Edit Karyawan & Jadwal.`
    );
  };

  const saveEmployee = async () => {
    if (
      isKaryawanMode ||
      !empForm.emp_code.trim() ||
      !empForm.full_name.trim()
    ) {
      notify("err", "Isi ID Karyawan dan Nama Lengkap terlebih dahulu.");
      return;
    }

    const cleanPin = String(empForm.pin_code ?? "").trim();
    if (!cleanPin) {
      notify(
        "err",
        "Wajib mengisi kode PIN login anggota agar anggota dapat login di server/APK karyawan."
      );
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

    const nextPinMap = { ...loadPinMap(), [cleanCode]: cleanPin };
    setPinRegistryMap(nextPinMap);
    savePinMap(nextPinMap);

    const nextQrMap = {
      ...loadQrPerEmpMap(),
      [cleanCode]: Boolean(empForm.qr_enabled),
    };
    setQrPerEmpMap(nextQrMap);
    saveQrPerEmpMap(nextQrMap);

    const matchedExisting = employees.find(
      (e) =>
        (empForm.id && Number(e.id) === Number(empForm.id)) ||
        e.emp_code.toUpperCase() === cleanCode
    );
    const resolvedId = matchedExisting?.id || empForm.id || Date.now();

    const payload = {
      id: resolvedId,
      emp_code: cleanCode,
      full_name: empForm.full_name.trim(),
      role: empForm.role,
      department: empForm.department.trim() || "Security Dormitory Batang",
      pin_code: cleanPin,
      shift_start_time: normalizeShiftTime(resolvedStartTime),
      weekly_schedule: { ...cleanedWeekly },
      qr_enabled: Boolean(empForm.qr_enabled),
    };

    const nextEmployeesList = ensureLockedEmployees(
      matchedExisting
        ? employees.map((e) =>
            Number(e.id) === Number(resolvedId) ||
            e.emp_code.toUpperCase() === cleanCode
              ? {
                  ...e,
                  ...payload,
                  id: e.id,
                  pin_code: cleanPin,
                  weekly_schedule: { ...cleanedWeekly },
                }
              : e
          )
        : [
            ...employees,
            {
              ...payload,
              id: resolvedId,
              pin_code: cleanPin,
              weekly_schedule: { ...cleanedWeekly },
            },
          ],
      weeklyMap,
      loadDeviceRegistry(),
      nextQrMap,
      nextPinMap
    );

    setEmployees(nextEmployeesList);
    setSelectedQrEmpCode(cleanCode);
    persistWeeklySchedulesFromEmployees(nextEmployeesList);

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

    broadcastLiveSync({
      weeklySchedules: weeklyMap,
      qrPerEmp: nextQrMap,
      pinMap: nextPinMap,
      employees: nextEmployeesList,
      triggerRefresh: true,
    });

    setEmpForm({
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

    if (navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SAVE_EMPLOYEE",
            payload,
            pinMap: nextPinMap,
            weeklySchedules: weeklyMap,
            employees: nextEmployeesList,
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok) {
            applyServerState(data);
            notify(
              "ok",
              `Tersimpan & realtime ke database: ${payload.full_name} (${cleanCode}) • PIN: ${cleanPin} & QR anggota langsung diperbarui.`
            );
            return;
          }
        }
      } catch {
        // Fallback lokal + realtime lintas tab
      }
    }

    notify(
      "ok",
      `Data ${payload.full_name} (${cleanCode}) & PIN [${cleanPin}] disimpan • QR anggota & login langsung sinkron.`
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

    const codeUpper = emp.emp_code.toUpperCase();
    const nextPins = { ...loadPinMap() };
    delete nextPins[codeUpper];
    setPinRegistryMap(nextPins);
    savePinMap(nextPins);

    const updatedEmps = employees.filter((e) => e.id !== emp.id);
    setEmployees(updatedEmps);

    try {
      const rawCache = localStorage.getItem(CACHE_KEY);
      if (rawCache) {
        const parsedCache = JSON.parse(rawCache);
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            ...parsedCache,
            employees: updatedEmps,
          })
        );
      }
    } catch {
      // Abaikan
    }

    broadcastLiveSync({
      pinMap: nextPins,
      employees: updatedEmps,
      triggerRefresh: true,
    });

    if (navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "DELETE_EMPLOYEE",
            payload: { id: emp.id, emp_code: codeUpper },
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
    const parsedRadius = normalizeLockedRadius(radiusInput);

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
    broadcastLiveSync({ triggerRefresh: true });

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
      `Titik koordinat diperbarui & sinkron ke semua HP: ${parsedLat}, ${parsedLng} (Radius Lock ${parsedRadius}m)`
    );
  };

  const saveOfficeQrToServer = async (nextQr: string) => {
    const clean = nextQr.trim().toUpperCase();
    setOfficeQrCode(clean);
    localStorage.setItem(QR_CODE_KEY, clean);
    broadcastLiveSync({ triggerRefresh: true });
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

  const getEmployeeEffectivePin = useCallback(
    (emp: Employee): string => {
      const codeUpper = String(emp.emp_code || "").trim().toUpperCase();
      return (
        (codeUpper && pinRegistryMap[codeUpper] !== undefined
          ? String(pinRegistryMap[codeUpper]).trim()
          : "") || String(emp.pin_code ?? "").trim()
      );
    },
    [pinRegistryMap]
  );

  const buildEmployeeQuickAccessUrl = useCallback(
    (emp: Employee): string => {
      const pinVal = getEmployeeEffectivePin(emp);
      const baseOrigin =
        typeof window !== "undefined"
          ? `${window.location.origin}${window.location.pathname}`
          : "https://absensi-neon-sage.vercel.app/";
      const params = new URLSearchParams({
        server: "karyawan",
        emp: emp.emp_code.toUpperCase(),
        pin: pinVal,
        qr: officeQrCode.trim().toUpperCase(),
      });
      return `${baseOrigin}?${params.toString()}`;
    },
    [getEmployeeEffectivePin, officeQrCode]
  );

  const buildEmployeeQrImageUrl = useCallback(
    (emp: Employee): string => {
      const payload = JSON.stringify({
        type: "MURINDA_MEMBER_ACCESS",
        emp_code: emp.emp_code.toUpperCase(),
        full_name: emp.full_name,
        pin_code: getEmployeeEffectivePin(emp),
        office_qr: officeQrCode.trim().toUpperCase(),
        quick_url: buildEmployeeQuickAccessUrl(emp),
      });
      return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
        payload
      )}`;
    },
    [getEmployeeEffectivePin, officeQrCode, buildEmployeeQuickAccessUrl]
  );

  const triggerImageDownload = async (imageUrl: string, fileName: string) => {
    try {
      const resp = await fetch(imageUrl);
      if (resp.ok) {
        const blob = await resp.blob();
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(objectUrl);
        notify("ok", `QR Code diunduh: ${fileName}`);
        return;
      }
    } catch {
      // Fallback download langsung
    }
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = fileName;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    notify("ok", `Mengunduh ${fileName}...`);
  };

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
    officeQrCode
  )}`;

  const selectedQrEmployee = useMemo<Employee | null>(() => {
    if (staffList.length === 0) return null;
    return (
      staffList.find(
        (s) => s.emp_code.toUpperCase() === selectedQrEmpCode.toUpperCase()
      ) || staffList[0]
    );
  }, [staffList, selectedQrEmpCode]);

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

  const qrBannerKey = `${activeUser?.emp_code || ""}__${isQrModeActiveForActiveUser}__${activeUserQrNotification}`;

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

        <header className="bg-[#0B1220] text-white rounded-2xl p-3.5 shadow space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={APP_LOGO_SRC}
                alt="Logo Absensi"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                className="w-9 h-9 rounded-xl object-contain bg-white/10 p-1 shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-sm font-extrabold tracking-wide uppercase truncate">
                  APLIKASI ABSENSI QR &amp; GPS
                </h1>
                <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                  {activeUser?.full_name} ({activeUser?.emp_code}) •{" "}
                  {isKaryawanMode ? "KARYAWAN" : serverMode}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <span
                className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase shrink-0 whitespace-nowrap ${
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
                  : "SERVER KARYAWAN • MODE TERBATAS"}
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeMurindaLogoSrc}
                alt="Logo Murinda"
                onClick={() => setLogoZoomOpen((prev) => !prev)}
                onError={handleMurindaLogoError}
                className="h-9 w-24 rounded-md object-cover border border-white/25 bg-[#05183A] cursor-pointer"
              />
            </div>
          </div>

          {logoZoomOpen && (
            <div className="p-2 rounded-xl bg-white/10 border border-white/20 space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-white truncate">
                  Logo Murinda ({logoFileName})
                </span>
                <button
                  type="button"
                  onClick={() => setLogoZoomOpen(false)}
                  className="text-sky-300 underline font-bold"
                >
                  Tutup
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeMurindaLogoSrc}
                alt="Logo Murinda Diperbesar"
                onError={handleMurindaLogoError}
                className="w-full max-h-40 object-contain rounded-lg bg-[#05183A]"
              />
            </div>
          )}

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
              className={`px-2.5 py-1 rounded-md text-white text-[10px] font-extrabold uppercase whitespace-nowrap ${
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
              className="w-28 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold text-center whitespace-nowrap shrink-0"
            >
              {isSyncing ? "Menyinkron..." : "Refresh Server"}
            </button>

            {isKaryawanMode && (
              <button
                type="button"
                onClick={handleStaffMemberLogout}
                className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[10px] font-bold whitespace-nowrap shrink-0"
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
                  className="px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 text-[10px] font-extrabold whitespace-nowrap shrink-0"
                >
                  {isAdminServer ? "Server Manager" : "Server Admin"}
                </button>
                <button
                  type="button"
                  onClick={lockDeviceToKaryawan}
                  className="px-2.5 py-1 rounded-md bg-sky-600 text-white text-[10px] font-bold whitespace-nowrap shrink-0"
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
                  className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[10px] font-bold whitespace-nowrap shrink-0"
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
                Nilai Skor Bulanan Per Karyawan (Evaluasi 1 Bulan • Absen Masuk)
              </h2>
              <p className="text-[10px] text-slate-500">
                Dihitung dari menit/waktu absen masuk (toleransi 5 menit) &amp;
                ditampilkan di dasbor atas.
              </p>
            </div>
            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-extrabold uppercase shrink-0">
              SKOR 1 BULAN
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 space-y-0.5">
              <div className="text-[9px] font-extrabold uppercase text-emerald-800">
                Paling Rajin (Tidak Pernah Telat)
              </div>
              <div className="text-xs font-extrabold text-slate-900 truncate">
                {mostDiligentEmployee
                  ? mostDiligentEmployee.emp.full_name
                  : "-"}
              </div>
              <div className="text-[10px] font-mono text-emerald-700 font-bold">
                {mostDiligentEmployee
                  ? `Skor ${mostDiligentEmployee.score}/100 • Telat ${mostDiligentEmployee.totalLateMinutes}m • Avg ${mostDiligentEmployee.avgArrivalWib}`
                  : "-"}
              </div>
            </div>

            <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 space-y-0.5">
              <div className="text-[9px] font-extrabold uppercase text-rose-800">
                Paling Malas (Akumulasi Menit Telat)
              </div>
              <div className="text-xs font-extrabold text-slate-900 truncate">
                {mostLazyEmployee ? mostLazyEmployee.emp.full_name : "-"}
              </div>
              <div className="text-[10px] font-mono text-rose-700 font-bold">
                {mostLazyEmployee
                  ? `Skor ${mostLazyEmployee.score}/100 • Telat ${mostLazyEmployee.totalLateMinutes}m (${mostLazyEmployee.lateCount}x) • Avg ${mostLazyEmployee.avgArrivalWib}`
                  : "-"}
              </div>
            </div>
          </div>

          <div className="space-y-1 max-h-44 overflow-y-auto">
            {monthlyScoresRanking.map((row, idx) => {
              const isCurrentStaff =
                activeUser &&
                row.emp.emp_code.toUpperCase() ===
                  activeUser.emp_code.toUpperCase();
              return (
                <div
                  key={row.emp.emp_code}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[10px] ${
                    isCurrentStaff
                      ? "bg-blue-50 border-blue-300"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="font-black text-slate-700 mr-1.5">
                      #{idx + 1}
                    </span>
                    <span className="font-extrabold text-slate-900">
                      {row.emp.full_name}
                    </span>
                    <span className="ml-1.5 text-[9px] text-slate-500 font-mono">
                      ({row.isOneMonthReady ? "1 Bulan" : `${row.daysElapsed}h`} •
                      Masuk {row.clockInCount}x • Avg {row.avgArrivalWib} •
                      Telat {row.totalLateMinutes}m)
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-black text-[10px] shrink-0 ${
                      row.score >= 90
                        ? "bg-emerald-100 text-emerald-800"
                        : row.score >= 70
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {row.score}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {isKaryawanMode &&
          dismissedQrBannerKey !== qrBannerKey &&
          (activeUserQrNotification || !isQrModeActiveForActiveUser) && (
            <div
              className={`p-3 rounded-2xl border space-y-1 shadow-sm ${
                isQrModeActiveForActiveUser
                  ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                  : "bg-amber-50 border-amber-300 text-amber-950"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase">
                  Notifikasi Mode QR Code Karyawan:{" "}
                  {isQrModeActiveForActiveUser ? "AKTIF" : "NONAKTIF"}
                </span>
                <button
                  type="button"
                  onClick={() => setDismissedQrBannerKey(qrBannerKey)}
                  className="text-[10px] font-bold underline"
                >
                  Tutup
                </button>
              </div>
              <div className="text-[11px] font-semibold">
                {activeUserQrNotification ||
                  "Mode absen QR Code untuk akun Anda sedang NONAKTIF. Jika terjadi error pada absen foto selfie, silakan izin terlebih dahulu kepada Admin untuk mengaktifkan mode QR Code."}
              </div>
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

        <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-indigo-600 border border-slate-200/80 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-extrabold text-slate-800">
                Jadwal Shift Keberangkatan (Senin – Minggu)
              </h2>
              <p className="text-[10px] text-slate-500">
                {isKaryawanMode
                  ? `Jadwal Mingguan: ${activeUser?.full_name} (${activeUser?.emp_code})`
                  : "Jadwal Anggota Manual oleh Admin & Gambar Jadwal Sinkron"}
              </p>
            </div>
            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-extrabold uppercase shrink-0">
              {schedulePoster && !posterCleared
                ? "GAMBAR JADWAL AKTIF"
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
                  Gambar Jadwal Keberangkatan ({schedulePoster.fileName})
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
                      onClick={() => void handleDeleteScheduleImage()}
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
                  Menjaga kesehatan data server, PIN &amp; gambar jadwal tanpa
                  menimpa jadwal manual anggota.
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
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold text-slate-800">
              1. Absen Masuk &amp; Keluar Satu Klik Foto Selfie (QR Cadangan Error)
            </h2>
            <span className="text-[10px] font-bold text-slate-500 shrink-0">
              Shift: {activeUserTodayShift.code} (
              {activeUserTodayShift.rangeLabel})
            </span>
          </div>

          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[10px] text-slate-600 space-y-1">
            <div>
              Klik <b>Absen Masuk</b> atau <b>Absen Keluar</b> untuk foto selfie
              langsung (otomatis terkirim tanpa tombol kirim terpisah).
              Toleransi keterlambatan: <b>5 menit</b>.
            </div>
            <div className="flex items-center justify-between pt-0.5 border-t border-slate-200/80">
              <span className="font-bold text-slate-800">
                Status Mode QR Karyawan:
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[9px] font-extrabold ${
                  isQrModeActiveForActiveUser
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-rose-100 text-rose-800"
                }`}
              >
                {isQrModeActiveForActiveUser ? "AKTIF" : "NONAKTIF"}
              </span>
            </div>
            {!isQrModeActiveForActiveUser && (
              <div className="text-[9.5px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-1 font-semibold">
                Pemberitahuan: Mode QR Code sedang NONAKTIF. Jika terjadi error
                pada absen foto selfie, izin dulu ke Admin agar mode QR Code
                diaktifkan.
              </div>
            )}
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
              onClick={() => void openSelfieCamera("CLOCK_IN")}
              className={`py-2.5 rounded-xl text-xs font-extrabold shadow-sm ${
                isActionLocked("CLOCK_IN")
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }`}
            >
              {attendanceGuard.hasClockInToday
                ? "Sudah Absen Masuk"
                : "Absen Masuk (1-Klik Selfie)"}
            </button>
            <button
              type="button"
              disabled={isActionLocked("CLOCK_OUT")}
              onClick={() => void openSelfieCamera("CLOCK_OUT")}
              className={`py-2.5 rounded-xl text-xs font-extrabold shadow-sm ${
                isActionLocked("CLOCK_OUT")
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                  : "bg-rose-600 hover:bg-rose-700 text-white"
              }`}
            >
              {attendanceGuard.hasClockOutToday
                ? "Sudah Absen Keluar"
                : "Absen Keluar (1-Klik Selfie)"}
            </button>
          </div>

          <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold text-amber-950">
                QR Code Absen Masuk / Keluar (Saat Error Foto Selfie)
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                  isQrModeActiveForActiveUser
                    ? "bg-emerald-200 text-emerald-900"
                    : "bg-rose-200 text-rose-900"
                }`}
              >
                {isQrModeActiveForActiveUser ? "AKTIF" : "NONAKTIF"}
              </span>
            </div>

            {!isQrModeActiveForActiveUser ? (
              <div className="p-2 rounded-lg bg-white border border-rose-200 text-[10px] text-rose-800 font-semibold">
                Mode QR Code untuk <b>{activeUser?.full_name}</b> sedang{" "}
                <b>NONAKTIF</b>. Silakan izin dulu ke Admin agar mode QR Code
                diaktifkan saat terjadi error foto selfie.
              </div>
            ) : (
              <>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Scan / ketik kode QR kantor saat error selfie..."
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs uppercase"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      qrCameraOn
                        ? stopQrCam()
                        : void startScannerCamera(selectedAction)
                    }
                    className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold shrink-0"
                  >
                    {qrCameraOn ? "Stop" : "Scan QR"}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={isActionLocked("CLOCK_IN")}
                    onClick={() => handleQrFallbackSubmit("CLOCK_IN")}
                    className={`py-2 rounded-lg text-[11px] font-extrabold ${
                      isActionLocked("CLOCK_IN")
                        ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                        : "bg-emerald-700 hover:bg-emerald-800 text-white"
                    }`}
                  >
                    Absen Masuk via QR
                  </button>
                  <button
                    type="button"
                    disabled={isActionLocked("CLOCK_OUT")}
                    onClick={() => handleQrFallbackSubmit("CLOCK_OUT")}
                    className={`py-2 rounded-lg text-[11px] font-extrabold ${
                      isActionLocked("CLOCK_OUT")
                        ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                        : "bg-rose-700 hover:bg-rose-800 text-white"
                    }`}
                  >
                    Absen Keluar via QR
                  </button>
                </div>
              </>
            )}
          </div>

          <video
            ref={qrVideoRef}
            playsInline
            muted
            className={`w-full max-h-44 rounded-lg bg-black object-cover ${
              qrCameraOn ? "block" : "hidden"
            }`}
          />

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700">
                Kamera Foto Selfie Otomatis (
                {selectedAction === "CLOCK_OUT" ? "KELUAR" : "MASUK"})
              </span>
            </div>

            <div
              className={`text-[10px] font-semibold px-2 py-1 rounded ${
                selfieErrorOccurred || faceStatus === "no_face"
                  ? "bg-rose-100 text-rose-800"
                  : faceStatus === "detected"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-white text-slate-600 border border-slate-200"
              }`}
            >
              {selfieErrorOccurred && selfieErrorMessage
                ? selfieErrorMessage
                : faceText}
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

            {selfieCameraOn && (
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => void takeSelfiePhoto()}
                  className="py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm"
                >
                  Ambil Foto Selfie
                </button>
                <button
                  type="button"
                  onClick={stopSelfieCam}
                  className="py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm"
                >
                  Tutup
                </button>
              </div>
            )}
          </div>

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
              <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-amber-500 border border-slate-200/80 shadow-sm space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-extrabold text-slate-800">
                      2. Input Gambar Logo Perusahaan &amp; Jadwal Mingguan
                    </h2>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold uppercase">
                      KHUSUS ADMIN
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Unggah <b>gambar logo perusahaan</b> (JPG, PNG, WEBP) agar
                    muncul di board Admin maupun Karyawan secara realtime.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shrink-0">
                      Pilih Gambar Logo
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleCompanyLogoFile(e)}
                        className="hidden"
                      />
                    </label>
                    <span className="text-[11px] text-slate-600 truncate flex-1 min-w-0">
                      {logoFileName}
                    </span>
                    {companyLogo && (
                      <button
                        type="button"
                        onClick={() => void handleResetCompanyLogo()}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10px] font-bold shrink-0"
                      >
                        Reset Logo
                      </button>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <p className="text-[10px] text-slate-500">
                    Unggah <b>gambar jadwal</b> (JPG, PNG, WEBP) untuk
                    ditampilkan di dasbor Admin maupun Karyawan tanpa
                    menyinkronkan otomatis jadwal anggota (jadwal anggota diisi
                    manual oleh Admin).
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0">
                      Pilih Gambar Jadwal
                      <input
                        ref={scheduleInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleScheduleImageFile(e)}
                        className="hidden"
                      />
                    </label>
                    <span className="text-[11px] text-slate-600 truncate flex-1 min-w-0">
                      {scheduleFileName}
                    </span>
                    {!posterCleared && schedulePoster?.imageDataUrl && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteScheduleImage()}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold shrink-0"
                      >
                        Hapus Gambar
                      </button>
                    )}
                  </div>
                </div>

                {schedulePreview.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {schedulePreview.map((item) => (
                      <div
                        key={item.emp_code}
                        className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200"
                      >
                        <span className="font-bold">
                          {item.full_name} ({item.emp_code})
                        </span>
                        <span className="font-extrabold text-blue-700">
                          {item.shift_code} • {item.shift_time}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-sky-600 border border-slate-200/80 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold text-slate-800">
                  3. Rekap Laporan Absensi (Harian / Mingguan / Bulanan)
                </h2>
                <span className="text-[10px] font-bold text-slate-500">
                  {filteredEntries.length} catatan
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(["Harian", "Mingguan", "Bulanan"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setReportFilter(tab)}
                    className={`py-1.5 rounded-lg text-xs font-bold ${
                      reportFilter === tab
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                <select
                  value={reportEmpFilter}
                  onChange={(e) => {
                    setReportEmpFilter(e.target.value);
                    setSelectedReportUuids([]);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-bold bg-white"
                >
                  {staffList.map((emp) => (
                    <option key={emp.id} value={String(emp.id)}>
                      Karyawan Terpisah: {emp.full_name} ({emp.emp_code})
                    </option>
                  ))}
                </select>
              </div>

              {separatedEmployeeReport.selectedEmp && (
                <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center justify-between gap-2 text-[10px]">
                  <div>
                    <div className="font-extrabold text-[#082A63]">
                      Rekap Khusus: {separatedEmployeeReport.selectedEmp.full_name}
                    </div>
                    <div className="text-slate-600 font-mono">
                      ID: {separatedEmployeeReport.selectedEmp.emp_code} • Periode{" "}
                      {reportFilter}
                    </div>
                  </div>
                  <div className="text-right font-mono font-bold text-slate-800 shrink-0">
                    <div>Masuk: {separatedEmployeeReport.masukCount}x</div>
                    <div>Keluar: {separatedEmployeeReport.keluarCount}x</div>
                    <div className="text-rose-700">
                      Telat: {separatedEmployeeReport.telatMenit}m
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => runInspection("XLSX")}
                  className="py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-extrabold border border-amber-300"
                >
                  Inspeksi Data XLSX
                </button>
                <button
                  type="button"
                  onClick={() => runInspection("PDF")}
                  className="py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-extrabold border border-amber-300"
                >
                  Inspeksi Data PDF
                </button>
              </div>

              {inspectionMode !== "NONE" && inspectionNote && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[10px] text-amber-950 flex items-start justify-between gap-2">
                  <span>{inspectionNote}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectionMode("NONE");
                      setInspectionNote("");
                    }}
                    className="font-bold underline shrink-0"
                  >
                    Tutup
                  </button>
                </div>
              )}

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => exportReport("XLSX")}
                  className="py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Unduh XLSX
                </button>
                <button
                  type="button"
                  onClick={() => exportReport("CSV")}
                  className="py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                >
                  Unduh CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportReport("PDF")}
                  className="py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                >
                  Unduh PDF
                </button>
              </div>

              <div className="flex items-center justify-between px-1 pt-0.5 text-[10px] text-slate-600">
                <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={
                      filteredEntries.length > 0 &&
                      selectedReportUuids.length === filteredEntries.length
                    }
                    onChange={toggleSelectAllReport}
                  />
                  <span>
                    Pilih Baris ({selectedReportUuids.length}/
                    {filteredEntries.length})
                  </span>
                </label>
                <span>
                  {selectedReportUuids.length > 0
                    ? "Ekspor baris terpilih"
                    : "Ekspor semua baris tampil"}
                </span>
              </div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {filteredEntries.length === 0 ? (
                  <div className="text-center py-4 text-xs text-slate-400">
                    Belum ada data absensi pada filter ini.
                  </div>
                ) : (
                  filteredEntries.map((item) => {
                    const isEditing = editingUuid === item.client_uuid;
                    const empObj = employees.find(
                      (e) =>
                        Number(e.id) === Number(item.employee_id) ||
                        (item.emp_code &&
                          e.emp_code.toUpperCase() ===
                            item.emp_code.toUpperCase())
                    );
                    const shiftObj = getEmployeeShiftForIso(
                      empObj,
                      item.punched_at
                    );
                    const lateDetail =
                      item.entry_type === "CLOCK_IN"
                        ? calcLateDetail(item.punched_at, shiftObj.startTime)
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
                              checked={selectedReportUuids.includes(
                                item.client_uuid
                              )}
                              onChange={() => toggleReportUuid(item.client_uuid)}
                              className="mt-0.5 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-800 truncate">
                                {item.full_name || empObj?.full_name || "Karyawan"} •{" "}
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
                                {lateDetail.isLate && (
                                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-extrabold">
                                    TELAT {lateDetail.lateMinutes}m
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {getJakartaDateStr(item.punched_at)} •{" "}
                                {formatTimeWIB(item.punched_at)} WIB • Shift{" "}
                                {shiftObj.code} ({shiftObj.rangeLabel})
                              </div>
                              {item.notes && (
                                <div className="text-[10px] text-slate-600 mt-0.5">
                                  {item.notes}
                                </div>
                              )}
                            </div>
                          </div>

                          {isAdminServer && (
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
                          )}
                        </div>

                        {isEditing && isAdminServer && (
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
                              placeholder="Catatan / keterangan"
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              className="w-full rounded border border-slate-300 px-2 py-1 text-[11px] bg-white"
                            />
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => void commitEditEntry()}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold"
                              >
                                Simpan Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUuid(null)}
                                className="px-2.5 py-1 rounded bg-slate-200 text-slate-700 text-[10px] font-bold"
                              >
                                Batal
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
                  className="bg-white rounded-2xl p-3.5 border-t-4 border-t-purple-600 border border-slate-200/80 shadow-sm space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-extrabold text-slate-800">
                      4. Kelola Anggota Karyawan, PIN &amp; Jadwal Mingguan
                    </h2>
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-[9px] font-extrabold uppercase">
                      KHUSUS ADMIN
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      placeholder="ID Karyawan"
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
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <select
                      value={empForm.role}
                      onChange={(e) =>
                        setEmpForm({
                          ...empForm,
                          role: e.target.value as RoleType,
                        })
                      }
                      className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                    >
                      <option value="STAFF">STAFF</option>
                      <option value="MANAGER">MANAGER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                    <input
                      type="text"
                      placeholder="PIN Login"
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
                        const nextWeek = buildDefaultWeeklySchedule(code);
                        if (code === "P/M") {
                          nextWeek.Sabtu = "P/M";
                          nextWeek.Minggu = "OFF";
                        }
                        setEmpForm({
                          ...empForm,
                          shift_start_time: val,
                          weekly_schedule: nextWeek,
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

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold text-slate-800">
                        Jadwal Mingguan (Senin – Minggu)
                      </span>
                      <span className="text-[9px] text-slate-500">
                        P • S • M • P/M • OFF
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {DAYS_OF_WEEK.map((day) => {
                        const currentCode =
                          empForm.weekly_schedule?.[day] || "P";
                        const preset =
                          SHIFT_PRESETS[currentCode] || SHIFT_PRESETS.P;
                        return (
                          <div
                            key={day}
                            className="flex items-center justify-between gap-1 bg-white p-1.5 rounded-lg border border-slate-200"
                          >
                            <span className="text-[10px] font-bold text-slate-700">
                              {day}
                            </span>
                            <select
                              value={currentCode}
                              onChange={(e) => {
                                const nextCode = e.target.value as ShiftCode;
                                const nextWeekly = {
                                  ...empForm.weekly_schedule,
                                  [day]: nextCode,
                                };
                                const todayKey = getJakartaDayKey(syncedIsoNow);
                                const hasPM = DAYS_OF_WEEK.some(
                                  (d) => nextWeekly[d] === "P/M"
                                );
                                const nextStart =
                                  hasPM || nextWeekly[todayKey] === "P/M"
                                    ? "P/M"
                                    : shiftCodeToStartTime(
                                        nextWeekly[todayKey] || "P"
                                      );
                                setEmpForm({
                                  ...empForm,
                                  shift_start_time: nextStart,
                                  weekly_schedule: nextWeekly,
                                });
                              }}
                              className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold border ${preset.selectClass}`}
                            >
                              <option value="P">P (07.00-15.00)</option>
                              <option value="S">S (15.00-23.00)</option>
                              <option value="M">M (23.00-07.00)</option>
                              <option value="P/M">
                                P/M (07.00-15.00 &amp; 23.00-07.00)
                              </option>
                              <option value="OFF">OFF (Libur)</option>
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
                      className="flex-1 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
                    >
                      {empForm.id
                        ? "Simpan Edit Karyawan & Jadwal"
                        : "Tambah Karyawan & Jadwal"}
                    </button>
                    {empForm.id > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEmpForm({
                            id: 0,
                            emp_code: "",
                            full_name: "",
                            role: "STAFF",
                            department: "Security Dormitory Batang",
                            pin_code: "",
                            shift_start_time: "07.00",
                            weekly_schedule: buildDefaultWeeklySchedule("P"),
                            qr_enabled: false,
                          })
                        }
                        className="px-3 py-2 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold"
                      >
                        Batal
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-1 max-h-96 overflow-y-auto">
                    {employees.map((emp) => {
                      const codeUpper = emp.emp_code.toUpperCase();
                      const wk = sanitizeWeeklySchedule(
                        emp.weekly_schedule,
                        shiftTimeToCode(emp.shift_start_time)
                      );
                      const qrActive =
                        qrPerEmpMap[codeUpper] !== undefined
                          ? Boolean(qrPerEmpMap[codeUpper])
                          : Boolean(emp.qr_enabled);
                      const effectivePin = getEmployeeEffectivePin(emp);

                      return (
                        <div
                          key={emp.id}
                          className="p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-bold truncate">
                                {emp.full_name}{" "}
                                <span className="text-[10px] text-slate-500">
                                  ({emp.role} • PIN: {effectivePin})
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {emp.emp_code}
                              </div>
                              {emp.last_device && (
                                <div className="text-[9px] text-sky-700 truncate">
                                  HP: {emp.last_device.summary}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {emp.role === "STAFF" && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewEmpQrModal(emp)}
                                  className="px-2 py-1 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold"
                                >
                                  QR
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => beginEditEmployeeCard(emp)}
                                className="px-2 py-1 rounded bg-amber-100 text-amber-800 text-[10px] font-bold"
                              >
                                Edit
                              </button>
                              {emp.role !== "ADMIN" &&
                                !LOCKED_STAFF_CODES.includes(
                                  codeUpper as (typeof LOCKED_STAFF_CODES)[number]
                                ) && (
                                  <button
                                    type="button"
                                    onClick={() => void deleteEmployee(emp)}
                                    className="px-2 py-1 rounded bg-rose-100 text-rose-700 text-[10px] font-bold"
                                  >
                                    Hapus
                                  </button>
                                )}
                            </div>
                          </div>

                          <div className="grid grid-cols-7 gap-0.5 text-center">
                            {DAYS_OF_WEEK.map((d) => {
                              const c = wk[d] || "P";
                              const p = SHIFT_PRESETS[c] || SHIFT_PRESETS.P;
                              return (
                                <div
                                  key={d}
                                  className="bg-white rounded border border-slate-200 py-0.5"
                                >
                                  <div className="text-[8px] text-slate-400">
                                    {d.slice(0, 2)}
                                  </div>
                                  <div
                                    className={`text-[9px] font-extrabold rounded mx-0.5 ${p.badgeClass}`}
                                  >
                                    {c}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {emp.role === "STAFF" && (
                            <div className="flex items-center justify-between pt-1 border-t border-slate-200/80 text-[10px]">
                              <span className="font-semibold text-slate-700">
                                Mode QR Karyawan:{" "}
                                <b
                                  className={
                                    qrActive
                                      ? "text-emerald-700"
                                      : "text-rose-700"
                                  }
                                >
                                  {qrActive ? "AKTIF" : "NONAKTIF"}
                                </b>
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void setEmployeeQrModeByAdmin(emp, true)
                                  }
                                  className={`px-2 py-0.5 rounded text-[9px] font-extrabold ${
                                    qrActive
                                      ? "bg-emerald-600 text-white"
                                      : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                  }`}
                                >
                                  Aktifkan QR
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void setEmployeeQrModeByAdmin(emp, false)
                                  }
                                  className={`px-2 py-0.5 rounded text-[9px] font-extrabold ${
                                    !qrActive
                                      ? "bg-rose-600 text-white"
                                      : "bg-rose-100 text-rose-800 hover:bg-rose-200"
                                  }`}
                                >
                                  Nonaktifkan QR
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-teal-600 border border-slate-200/80 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-extrabold text-slate-800">
                      5. Titik Koordinat &amp; Radius Kantor (Realtime Semua HP)
                    </h2>
                    <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-800 text-[9px] font-extrabold uppercase">
                      KHUSUS ADMIN
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Ubah koordinat &amp; radius di sini — langsung tersimpan
                    dan sinkron ke HP karyawan. Radius minimum terkunci{" "}
                    <b>{LOCKED_DEFAULT_RADIUS}m</b>.
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 mb-0.5">
                        Latitude
                      </label>
                      <input
                        type="text"
                        value={latInput}
                        onChange={(e) => setLatInput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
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
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 mb-0.5">
                        Radius (m)
                      </label>
                      <input
                        type="number"
                        min={LOCKED_DEFAULT_RADIUS}
                        value={radiusInput}
                        onChange={(e) => setRadiusInput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={fillFromCurrentGps}
                      className="py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                    >
                      Ambil Koordinat GPS
                    </button>
                    <button
                      type="button"
                      onClick={() => void saveCustomLocation()}
                      className="py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
                    >
                      Simpan &amp; Sinkron HP
                    </button>
                  </div>
                </section>

                <section className="bg-white rounded-2xl p-3.5 border-t-4 border-t-slate-800 border border-slate-200/80 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-extrabold text-slate-800">
                      6. QR Code Kantor &amp; QR Code Per Anggota Karyawan
                    </h2>
                    <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 text-[9px] font-extrabold uppercase">
                      KHUSUS ADMIN
                    </span>
                  </div>

                  <input
                    type="text"
                    value={officeQrCode}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setOfficeQrCode(val);
                      localStorage.setItem(QR_CODE_KEY, val);
                    }}
                    onBlur={(e) => void saveOfficeQrToServer(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono uppercase"
                  />

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-extrabold text-slate-800">
                        QR Code Kantor ({officeQrCode})
                      </span>
                      <button
                        type="button"
                        onClick={() => setQrZoomOpen((prev) => !prev)}
                        className="text-blue-700 font-bold underline"
                      >
                        {qrZoomOpen ? "Perkecil QR" : "Klik QR Perbesar"}
                      </button>
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrUrl}
                        alt="QR Code Kantor"
                        onClick={() => setQrZoomOpen((prev) => !prev)}
                        className={`rounded-xl border border-slate-200 bg-white p-2 cursor-pointer transition-all ${
                          qrZoomOpen ? "w-56 h-56" : "w-32 h-32"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void triggerImageDownload(
                            qrUrl,
                            `QR_KANTOR_${officeQrCode}.png`
                          )
                        }
                        className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold"
                      >
                        Download QR Code Kantor
                      </button>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold text-indigo-950">
                        QR Code Per Anggota Karyawan (Realtime Ikut PIN &amp; Data)
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-indigo-200 text-indigo-900 text-[9px] font-extrabold">
                        REALTIME
                      </span>
                    </div>

                    <select
                      value={selectedQrEmpCode}
                      onChange={(e) => setSelectedQrEmpCode(e.target.value)}
                      className="w-full rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                    >
                      {staffList.map((s) => (
                        <option key={s.emp_code} value={s.emp_code}>
                          {s.full_name} ({s.emp_code}) • PIN:{" "}
                          {getEmployeeEffectivePin(s)}
                        </option>
                      ))}
                    </select>

                    {selectedQrEmployee && (
                      <div className="p-2.5 rounded-xl bg-white border border-indigo-200 space-y-2">
                        <div className="flex items-center justify-between text-[10px]">
                          <div className="min-w-0">
                            <div className="font-extrabold text-slate-900 truncate">
                              {selectedQrEmployee.full_name}
                            </div>
                            <div className="font-mono text-[9px] text-slate-600 truncate">
                              ID: {selectedQrEmployee.emp_code} • PIN:{" "}
                              <b>{getEmployeeEffectivePin(selectedQrEmployee)}</b>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewEmpQrModal(selectedQrEmployee)
                            }
                            className="px-2 py-1 rounded bg-indigo-100 text-indigo-800 text-[9px] font-extrabold shrink-0"
                          >
                            Buka Popup QR
                          </button>
                        </div>

                        <div className="flex flex-col items-center gap-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={buildEmployeeQrImageUrl(selectedQrEmployee)}
                            alt={`QR ${selectedQrEmployee.full_name}`}
                            onClick={() =>
                              setPreviewEmpQrModal(selectedQrEmployee)
                            }
                            className="w-36 h-36 rounded-xl border border-slate-200 bg-white p-1.5 cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              void triggerImageDownload(
                                buildEmployeeQrImageUrl(selectedQrEmployee),
                                `QR_ANGGOTA_${selectedQrEmployee.full_name.replace(
                                  /\s+/g,
                                  "_"
                                )}_${selectedQrEmployee.emp_code}.png`
                              )
                            }
                            className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold"
                          >
                            Download QR Anggota ({selectedQrEmployee.full_name})
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5 pt-1 border-t border-indigo-200/80">
                      <div className="text-[10px] font-extrabold text-indigo-950">
                        Kolom Download QR Code Semua Anggota:
                      </div>
                      {staffList.map((member) => {
                        const memberPin = getEmployeeEffectivePin(member);
                        const memberQrImg = buildEmployeeQrImageUrl(member);
                        return (
                          <div
                            key={member.emp_code}
                            className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-slate-200 text-[10px]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={memberQrImg}
                                alt={`QR ${member.full_name}`}
                                onClick={() => setPreviewEmpQrModal(member)}
                                className="w-10 h-10 rounded border border-slate-200 bg-white p-0.5 cursor-pointer shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-extrabold text-slate-900 truncate">
                                  {member.full_name}
                                </div>
                                <div className="font-mono text-[9px] text-slate-600 truncate">
                                  {member.emp_code} • PIN:{" "}
                                  <span className="font-extrabold text-indigo-700">
                                    {memberPin}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void triggerImageDownload(
                                  memberQrImg,
                                  `QR_${member.full_name.replace(
                                    /\s+/g,
                                    "_"
                                  )}_${member.emp_code}.png`
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[9.5px] font-extrabold shrink-0"
                            >
                              Download QR
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {previewEmpQrModal && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
            <div className="max-w-sm w-full bg-white rounded-2xl p-4 space-y-3 shadow-xl border border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase text-slate-900">
                  QR Code Akses Cepat Anggota
                </h3>
                <button
                  type="button"
                  onClick={() => setPreviewEmpQrModal(null)}
                  className="px-2.5 py-1 rounded bg-slate-200 text-slate-800 text-[10px] font-bold"
                >
                  Tutup
                </button>
              </div>

              <div className="flex flex-col items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={buildEmployeeQrImageUrl(previewEmpQrModal)}
                  alt={`QR ${previewEmpQrModal.full_name}`}
                  className="w-52 h-52 rounded-xl border border-slate-200 bg-white p-2"
                />
                <div className="text-center text-[11px] space-y-0.5">
                  <div className="font-extrabold text-slate-900">
                    {previewEmpQrModal.full_name}
                  </div>
                  <div className="font-mono text-[10px] text-slate-600">
                    ID: {previewEmpQrModal.emp_code}
                  </div>
                  <div className="font-mono text-[10px] text-indigo-700 font-bold">
                    PIN Aktif: {getEmployeeEffectivePin(previewEmpQrModal)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  void triggerImageDownload(
                    buildEmployeeQrImageUrl(previewEmpQrModal),
                    `QR_ANGGOTA_${previewEmpQrModal.full_name.replace(
                      /\s+/g,
                      "_"
                    )}_${previewEmpQrModal.emp_code}.png`
                  )
                }
                className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold"
              >
                Download QR Code Anggota Ini
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
