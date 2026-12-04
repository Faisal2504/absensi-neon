"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";

type RoleType = "ADMIN" | "MANAGER" | "STAFF";
type ServerMode = "ADMIN" | "MANAGER" | "KARYAWAN";
type ShiftCode = "P" | "S" | "M" | "P/M" | "OFF";
type DayKey = "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat" | "Sabtu" | "Minggu";
type SummaryCategoryTab = "NONE" | "MASUK" | "TERLAMBAT" | "KELUAR";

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
  shift_code: string;
  shift_start: string;
  edited_by_admin?: boolean;
}

interface ActiveLateBannerState {
  uuid: string;
  employeeName: string;
  empCode: string;
  lateMinutes: number;
  shiftLabel: string;
  punchedTime: string;
  statusNote: string;
  expiresAtMs: number;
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

interface QrPreviewModalState {
  title: string;
  subtitle: string;
  payloadText: string;
  qrImageUrl: string;
  fileName: string;
  emp?: Employee;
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

const APP_LOGO_SRC = "/fast-absensi-pro-mfr-512.png";

const MURINDA_SVG_MARKUP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 84" width="360" height="84"><rect width="360" height="84" rx="10" fill="#061B44"/><text x="14" y="57" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="48" fill="#FFFFFF" letter-spacing="1.5">MURINDA</text><path d="M236 55 L344 16 L292 58 L352 49 L252 74 Z" fill="#DC2626"/><path d="M224 61 L332 24 L282 62 Z" fill="#991B1B"/></svg>`;

const MURINDA_EMBEDDED_LOGO_SRC = `data:image/svg+xml;utf8,${encodeURIComponent(
  MURINDA_SVG_MARKUP
)}`;
const MURINDA_PNG_SRC = "/murinda-logo.png";
const MURINDA_PNG_FALLBACK_SRC = "1000435793.jpg";

const DEFAULT_LAT = -6.9148609;
const DEFAULT_LNG = 109.744683;
const LOCKED_DEFAULT_RADIUS = 150;
const DEFAULT_COOLDOWN_HOURS = 6;
const DEFAULT_LATE_TOLERANCE_MINUTES = 5;
const LATE_BANNER_DURATION_MS = 5000;
const SCHEDULE_LOCK_GRACE_MS = 20000;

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
    badgeClass:
      "bg-purple-100 text-purple-800 border border-purple-300 font-extrabold",
    selectClass:
      "bg-purple-50 text-purple-800 border-purple-400 font-extrabold",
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
const PERMANENT_ENTRIES_KEY = "absensi_v12_permanent_entries";
const PERMANENT_CSV_ARCHIVE_KEY = "absensi_v12_permanent_csv_archive";
const DELETED_ENTRIES_KEY = "absensi_v12_deleted_entries";
const COOLDOWN_HOURS_KEY = "absensi_v12_cooldown_hours";
const LATE_TOLERANCE_KEY = "absensi_v12_late_tolerance_minutes";
const QUEUE_KEY = "absensi_v12_queue";
const QR_CODE_KEY = "absensi_v12_qr";
const QR_PER_EMP_KEY = "absensi_v12_qr_per_emp";
const QR_NOTIF_KEY = "absensi_v12_qr_notif";
const LOC_KEY = "absensi_v12_custom_loc";
const WEEKLY_SCHED_KEY = "absensi_v12_weekly_sched";
const WEEKLY_SCHED_TS_KEY = "absensi_v12_weekly_sched_ts";
const PIN_MAP_KEY = "absensi_v12_pin_map";
const LATE_LOG_KEY = "absensi_v12_late_records";
const COMPANY_LOGO_KEY = "absensi_v12_company_logo";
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
const REALTIME_CHANNEL_NAME = "absensi_v12_realtime_channel";

function loadCooldownHours(): number {
  if (typeof window === "undefined") return DEFAULT_COOLDOWN_HOURS;
  try {
    const raw = localStorage.getItem(COOLDOWN_HOURS_KEY);
    if (raw === null || raw === "") return DEFAULT_COOLDOWN_HOURS;
    const num = Number(raw);
    if (!isNaN(num) && num >= 0 && num <= 72) return num;
  } catch {
    // Abaikan error storage
  }
  return DEFAULT_COOLDOWN_HOURS;
}

function saveCooldownHours(hours: number) {
  if (typeof window === "undefined") return;
  try {
    const safe = Math.max(0, Math.min(72, Number(hours) || 0));
    localStorage.setItem(COOLDOWN_HOURS_KEY, String(safe));
  } catch {
    // Abaikan error storage
  }
}

function loadLateToleranceMinutes(): number {
  if (typeof window === "undefined") return DEFAULT_LATE_TOLERANCE_MINUTES;
  try {
    const raw = localStorage.getItem(LATE_TOLERANCE_KEY);
    if (raw === null || raw === "") return DEFAULT_LATE_TOLERANCE_MINUTES;
    const num = Number(raw);
    if (!isNaN(num) && num >= 0 && num <= 240) return Math.round(num);
  } catch {
    // Abaikan error storage
  }
  return DEFAULT_LATE_TOLERANCE_MINUTES;
}

function saveLateToleranceMinutes(mins: number) {
  if (typeof window === "undefined") return;
  try {
    const safe = Math.max(0, Math.min(240, Math.round(Number(mins) || 0)));
    localStorage.setItem(LATE_TOLERANCE_KEY, String(safe));
  } catch {
    // Abaikan error storage
  }
}

function loadDeletedEntryUuids(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(DELETED_ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function saveDeletedEntryUuids(uuids: string[]) {
  if (typeof window === "undefined") return;
  try {
    const unique = Array.from(new Set(uuids.filter(Boolean))).slice(-500);
    localStorage.setItem(DELETED_ENTRIES_KEY, JSON.stringify(unique));
  } catch {
    // Abaikan error storage
  }
}

function loadPermanentEntries(): TimeEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PERMANENT_ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TimeEntry[]) : [];
  } catch {
    return [];
  }
}

function persistPermanentEntriesAndCsv(
  entries: TimeEntry[],
  deletedUuids: string[]
) {
  if (typeof window === "undefined") return;
  try {
    const delSet = new Set(deletedUuids);
    const clean = deduplicateAttendanceEntries(
      entries.filter((e) => !delSet.has(e.client_uuid))
    );
    localStorage.setItem(PERMANENT_ENTRIES_KEY, JSON.stringify(clean));

    const headers = [
      "CLIENT_UUID",
      "TANGGAL_WIB",
      "JAM_WIB",
      "ID_KARYAWAN",
      "NAMA_KARYAWAN",
      "TIPE_ABSEN",
      "MODE",
      "KOORDINAT_GPS",
      "JARAK_METER",
      "KETERANGAN",
      "PERANGKAT_HP",
    ];
    const rows = clean.map((item) => {
      const dateWib = new Date(item.punched_at).toLocaleDateString("en-CA", {
        timeZone: "Asia/Jakarta",
      });
      const timeWib = new Date(item.punched_at).toLocaleTimeString("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      return [
        item.client_uuid,
        dateWib,
        timeWib,
        item.emp_code || String(item.employee_id),
        item.full_name || "Karyawan",
        item.entry_type === "CLOCK_OUT" ? "KELUAR" : "MASUK",
        item.mode || "SELFIE 1-KLIK + GPS",
        `${item.latitude ?? ""},${item.longitude ?? ""}`,
        String(item.distance_meters ?? 0),
        item.notes || "-",
        item.device_info || "-",
      ];
    });
    const csvString = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    localStorage.setItem(PERMANENT_CSV_ARCHIVE_KEY, csvString);
  } catch {
    // Abaikan error storage
  }
}

function loadCustomCompanyLogo(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(COMPANY_LOGO_KEY);
    if (raw && raw.startsWith("data:image/")) {
      return raw;
    }
  } catch {
    // Abaikan error storage
  }
  return null;
}

function normalizeLockedRadius(raw: unknown): number {
  const num = Number(raw);
  if (isNaN(num) || num <= 0) return LOCKED_DEFAULT_RADIUS;
  return Math.max(LOCKED_DEFAULT_RADIUS, Math.round(num));
}

function buildEmployeeQrPayload(emp: Employee): string {
  const code = String(emp.emp_code || "").trim().toUpperCase();
  const name = String(emp.full_name || "").trim().toUpperCase();
  const pin = String(emp.pin_code ?? "").trim();
  const shift = String(emp.shift_start_time || "07.00").trim().toUpperCase();
  return `MURINDA-EMP|${code}|${name}|PIN:${pin}|SHIFT:${shift}`;
}

function buildQrCodeImageUrl(dataText: string, size = 240): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(
    dataText
  )}`;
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

function normalizeShiftCodeToken(raw: unknown): ShiftCode | null {
  const s = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!s) return null;
  if (
    s === "P/M" ||
    s === "PM" ||
    s === "P-M" ||
    s === "P+M" ||
    s === "P&M" ||
    s === "P/M/P/M" ||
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

function loadWeeklyScheduleTimestamps(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(WEEKLY_SCHED_TS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function markWeeklyScheduleUpdated(empCode: string, ts = Date.now()) {
  if (typeof window === "undefined") return;
  try {
    const map = loadWeeklyScheduleTimestamps();
    map[empCode.trim().toUpperCase()] = ts;
    localStorage.setItem(WEEKLY_SCHED_TS_KEY, JSON.stringify(map));
  } catch {
    // Abaikan
  }
}

function loadLateRecordsStore(currentMonthKey: string): {
  records: LateRecordItem[];
  deletedUuids: string[];
} {
  if (typeof window === "undefined") {
    return { records: [], deletedUuids: [] };
  }
  try {
    const raw = localStorage.getItem(LATE_LOG_KEY);
    if (!raw) return { records: [], deletedUuids: [] };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { records: [], deletedUuids: [] };
    }
    if (parsed.month_key !== currentMonthKey) {
      const resetState = {
        month_key: currentMonthKey,
        records: [],
        deletedUuids: [],
      };
      localStorage.setItem(LATE_LOG_KEY, JSON.stringify(resetState));
      return { records: [], deletedUuids: [] };
    }
    const records = Array.isArray(parsed.records)
      ? (parsed.records as LateRecordItem[]).filter(
          (r) => r.month_key === currentMonthKey
        )
      : [];
    const deletedUuids = Array.isArray(parsed.deletedUuids)
      ? parsed.deletedUuids.map(String)
      : [];
    return { records, deletedUuids };
  } catch {
    return { records: [], deletedUuids: [] };
  }
}

function saveLateRecordsStore(
  currentMonthKey: string,
  records: LateRecordItem[],
  deletedUuids: string[]
) {
  if (typeof window === "undefined") return;
  try {
    const cleanRecords = records.filter((r) => r.month_key === currentMonthKey);
    localStorage.setItem(
      LATE_LOG_KEY,
      JSON.stringify({
        month_key: currentMonthKey,
        records: cleanRecords,
        deletedUuids: Array.from(new Set(deletedUuids)),
      })
    );
  } catch {
    // Abaikan error storage
  }
}

interface LiveSyncPayload {
  posterCleared?: boolean;
  companyLogo?: string | null;
  weeklySchedules?: Record<string, WeeklyScheduleMap>;
  scheduleUpdatedAt?: Record<string, number>;
  qrPerEmp?: Record<string, boolean>;
  qrNotifByEmp?: Record<string, string>;
  pinMap?: Record<string, string>;
  employees?: Employee[];
  entries?: TimeEntry[];
  deletedEntryUuids?: string[];
  cooldownHours?: number;
  lateToleranceMinutes?: number;
  lateLogState?: {
    month_key: string;
    records: LateRecordItem[];
    deletedUuids: string[];
  };
  triggerRefresh?: boolean;
}

function broadcastLiveSync(detail: LiveSyncPayload) {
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
  const safeCode = normalizeShiftCodeToken(defaultCode) || "P";
  return {
    Senin: safeCode,
    Selasa: safeCode,
    Rabu: safeCode,
    Kamis: safeCode,
    Jumat: safeCode,
    Sabtu: safeCode,
    Minggu: "OFF",
  };
}

function sanitizeWeeklySchedule(
  raw: unknown,
  fallbackCode: ShiftCode = "P"
): WeeklyScheduleMap {
  const safeFallback = normalizeShiftCodeToken(fallbackCode) || "P";
  const base = buildDefaultWeeklySchedule(safeFallback);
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

function resolveAuthoritativeWeeklySchedule(params: {
  empCode: string;
  manualLock?: WeeklyScheduleMap;
  localMapSchedule?: WeeklyScheduleMap;
  incomingSchedule?: unknown;
  fallbackSchedule?: unknown;
  fallbackCode?: ShiftCode;
}): WeeklyScheduleMap {
  const fbCode = normalizeShiftCodeToken(params.fallbackCode) || "P";
  if (params.manualLock) {
    return sanitizeWeeklySchedule(params.manualLock, fbCode);
  }

  const tsMap = loadWeeklyScheduleTimestamps();
  const lastManualTs = tsMap[params.empCode.trim().toUpperCase()] || 0;
  const isRecentlyEditedByAdmin =
    lastManualTs > 0 && Date.now() - lastManualTs < SCHEDULE_LOCK_GRACE_MS;

  if (isRecentlyEditedByAdmin && params.localMapSchedule) {
    return sanitizeWeeklySchedule(params.localMapSchedule, fbCode);
  }

  if (
    params.incomingSchedule &&
    typeof params.incomingSchedule === "object" &&
    Object.keys(params.incomingSchedule as Record<string, unknown>).length > 0
  ) {
    return sanitizeWeeklySchedule(params.incomingSchedule, fbCode);
  }

  if (params.localMapSchedule) {
    return sanitizeWeeklySchedule(params.localMapSchedule, fbCode);
  }

  return sanitizeWeeklySchedule(params.fallbackSchedule, fbCode);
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
  const safeCode = normalizeShiftCodeToken(code) || "P";
  if (safeCode === "P/M") return "P/M";
  return SHIFT_PRESETS[safeCode]?.start || "07.00";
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
    upper === "P/M/P/M" ||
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
  const rawCode =
    emp?.weekly_schedule?.[dayKey] || shiftTimeToCode(emp?.shift_start_time);
  const code: ShiftCode = normalizeShiftCodeToken(rawCode) || "P";
  const preset = SHIFT_PRESETS[code];
  return {
    code,
    startTime: code === "P/M" ? "P/M" : preset.start,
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
  pinMapArg?: Record<string, string>,
  manualLocks?: Record<string, WeeklyScheduleMap>
): Employee[] {
  const resolvedQrMap = qrMap ?? loadQrPerEmpMap();
  const resolvedPinMap = pinMapArg ?? loadPinMap();
  const normalized: Employee[] = list.map((e) => {
    const empCodeClean = String(e.emp_code || "").trim().toUpperCase();
    const defCode = shiftTimeToCode(e.shift_start_time);
    const resolvedSchedule = resolveAuthoritativeWeeklySchedule({
      empCode: empCodeClean,
      manualLock: manualLocks?.[empCodeClean],
      localMapSchedule: weeklyMap[empCodeClean],
      incomingSchedule: e.weekly_schedule,
      fallbackCode: defCode,
    });
    const qrFlag =
      resolvedQrMap[empCodeClean] !== undefined
        ? Boolean(resolvedQrMap[empCodeClean])
        : e.qr_enabled !== undefined
        ? Boolean(e.qr_enabled)
        : false;
    const resolvedPin =
      resolvedPinMap[empCodeClean] !== undefined
        ? String(resolvedPinMap[empCodeClean]).trim()
        : String(e.pin_code ?? "").trim() || "1001";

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
        weekly_schedule: resolveAuthoritativeWeeklySchedule({
          empCode: lockedCode,
          manualLock: manualLocks?.[lockedCode],
          localMapSchedule: weeklyMap[lockedCode],
          incomingSchedule: seed?.weekly_schedule,
          fallbackCode: defCode,
        }),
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

  if (
    norm === "07.00" ||
    norm === "15.00" ||
    norm === "23.00" ||
    norm === "P/M"
  ) {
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
  shiftStart = "07.00",
  toleranceMinutes = DEFAULT_LATE_TOLERANCE_MINUTES
): {
  rawDiffMinutes: number;
  lateMinutes: number;
  isLate: boolean;
  statusNote: string;
} {
  const safeTolerance = Math.max(0, Math.round(Number(toleranceMinutes) || 0));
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
  if (diff > safeTolerance) {
    return {
      rawDiffMinutes: diff,
      lateMinutes: diff,
      isLate: true,
      statusNote: `Terlambat ${diff} menit dari jam masuk ${
        shiftStart === "P/M"
          ? shiftMin === 23 * 60
            ? "23.00 (P/M Malam)"
            : "07.00 (P/M Pagi)"
          : shiftStart
      } (batas toleransi ${safeTolerance} menit terlewati)`,
    };
  }
  if (diff > 0) {
    return {
      rawDiffMinutes: diff,
      lateMinutes: 0,
      isLate: false,
      statusNote: `Tepat waktu (selisih ${diff} menit, masih dalam toleransi ${safeTolerance} menit)`,
    };
  }
  return {
    rawDiffMinutes: 0,
    lateMinutes: 0,
    isLate: false,
    statusNote: "Tepat waktu",
  };
}

function deduplicateAttendanceEntries(list: TimeEntry[]): TimeEntry[] {
  const seenUuids = new Set<string>();
  const seenDailySlot = new Set<string>();
  const sortedAsc = [...list].sort(
    (a, b) =>
      new Date(a.punched_at).getTime() - new Date(b.punched_at).getTime()
  );
  const uniqueAsc: TimeEntry[] = [];

  for (const item of sortedAsc) {
    const uuid = String(item.client_uuid || "").trim();
    if (uuid && seenUuids.has(uuid)) {
      continue;
    }
    const empKey =
      String(item.emp_code || "").trim().toUpperCase() ||
      `ID-${item.employee_id}`;
    const dateKey = getJakartaDateStr(item.punched_at);
    const typeKey = normalizeEntryType(item.entry_type);
    const dailySlotKey = `${empKey}__${dateKey}__${typeKey}`;

    if (seenDailySlot.has(dailySlotKey)) {
      continue;
    }

    if (uuid) seenUuids.add(uuid);
    seenDailySlot.add(dailySlotKey);
    uniqueAsc.push({
      ...item,
      entry_type: typeKey,
    });
  }

  return uniqueAsc.sort(
    (a, b) =>
      new Date(b.punched_at).getTime() - new Date(a.punched_at).getTime()
  );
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
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, WeeklyScheduleMap> = {};
    Object.entries(parsed).forEach(([k, v]) => {
      const code = String(k || "").trim().toUpperCase();
      if (code) out[code] = sanitizeWeeklySchedule(v, "P");
    });
    return out;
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
      currentMap[code] = sanitizeWeeklySchedule(
        emp.weekly_schedule || currentMap[code],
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
  manualLocks?: Record<string, WeeklyScheduleMap>;
  deletedUuids?: string[];
}): {
  employees: Employee[];
  entries: TimeEntry[];
  weeklyMap: Record<string, WeeklyScheduleMap>;
  report: GeminiServerHealthReport;
} {
  const findings: string[] = [];
  let matchedCount = 0;

  const delSet = new Set(params.deletedUuids || loadDeletedEntryUuids());
  const weeklyMap = loadWeeklySchedulesMap();
  const qrMap = loadQrPerEmpMap();
  const pinMap = loadPinMap();
  const normalizedRawEntries: TimeEntry[] = params.entries
    .filter((rawItem) => !delSet.has(String(rawItem.client_uuid || "").trim()))
    .map((rawItem) => {
      const uuid =
        String(rawItem.client_uuid || "").trim() ||
        `guard-${rawItem.id || Math.random().toString(36).slice(2, 9)}`;
      const parsedMs = new Date(rawItem.punched_at).getTime();
      const validIso = isNaN(parsedMs)
        ? new Date().toISOString()
        : new Date(parsedMs).toISOString();
      return {
        ...rawItem,
        client_uuid: uuid,
        punched_at: validIso,
        entry_type: normalizeEntryType(rawItem.entry_type),
      };
    });

  const cleanEntries = deduplicateAttendanceEntries(normalizedRawEntries);
  const cleanedAnomalies = Math.max(
    0,
    normalizedRawEntries.length - cleanEntries.length
  );

  if (cleanedAnomalies > 0) {
    findings.push(
      `Membersihkan ${cleanedAnomalies} duplikasi data absensi (termasuk penguncian P/M) agar rekap tidak ganda.`
    );
  }

  const normalizedEmployees = ensureLockedEmployees(
    params.employees,
    weeklyMap,
    loadDeviceRegistry(),
    qrMap,
    pinMap,
    params.manualLocks
  ).map((emp) => {
    const codeUpper = emp.emp_code.toUpperCase();
    const defCode = shiftTimeToCode(emp.shift_start_time);
    const wk = resolveAuthoritativeWeeklySchedule({
      empCode: codeUpper,
      manualLock: params.manualLocks?.[codeUpper],
      localMapSchedule: weeklyMap[codeUpper],
      incomingSchedule: emp.weekly_schedule,
      fallbackCode: defCode,
    });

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
      pinMap[codeUpper] !== undefined
        ? String(pinMap[codeUpper]).trim()
        : String(emp.pin_code || "1001").trim();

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

  const staffOnly = normalizedEmployees.filter((e) => e.role === "STAFF");
  if (findings.length === 0) {
    findings.push(
      `Seluruh data absensi permanen, arsip CSV, kunci kode P/M anti-ganda, catatan keterlambatan bulanan, default radius lock ${LOCKED_DEFAULT_RADIUS}m & jadwal mingguan sinkron realtime.`
    );
  }
  findings.push(
    params.posterCleared || !params.poster
      ? `Jadwal manual ${staffOnly.length} karyawan terkunci oleh Admin & tampil realtime di dasbor Admin serta Karyawan.`
      : `Gambar jadwal mingguan (${params.poster.fileName}) & jadwal manual ${staffOnly.length} karyawan sinkron di Admin & Karyawan.`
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
  const initMonthKey = getJakartaDateStr(new Date().toISOString()).slice(0, 7);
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
      lateRecords: [] as LateRecordItem[],
      deletedLateUuids: [] as string[],
      deletedEntryUuids: [] as string[],
      cooldownHours: DEFAULT_COOLDOWN_HOURS,
      lateToleranceMinutes: DEFAULT_LATE_TOLERANCE_MINUTES,
      staffEmpId: 3,
      staffEmpCode: "AP-SCRTY-MPI.22112026.0001",
      queue: [] as TimeEntry[],
      employees: DEFAULT_EMPLOYEES,
      locations: DEFAULT_LOCATIONS,
      entries: [] as TimeEntry[],
      schedulePoster: null as UploadedSchedulePoster | null,
      posterCleared: false,
      geminiHealth: null as GeminiServerHealthReport | null,
      customCompanyLogo: null as string | null,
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
  const lateStore = loadLateRecordsStore(initMonthKey);
  const deletedEntryUuids = loadDeletedEntryUuids();
  const deletedSet = new Set(deletedEntryUuids);
  const cooldownHours = loadCooldownHours();
  const lateToleranceMinutes = loadLateToleranceMinutes();
  let employees = ensureLockedEmployees(
    DEFAULT_EMPLOYEES,
    weeklyMap,
    devReg,
    qrPerEmp,
    pinMap
  );
  let locations = DEFAULT_LOCATIONS;
  let entries: TimeEntry[] = loadPermanentEntries().filter(
    (e) => !deletedSet.has(e.client_uuid)
  );
  let isDeviceLockedKaryawan = false;
  let serverMode: ServerMode = "ADMIN";
  let isAuthenticatedPrivileged = false;
  const posterCleared = isSchedulePosterCleared();
  const schedulePoster = posterCleared ? null : loadSchedulePoster();
  const geminiHealth = loadGeminiHealthReport();
  const customCompanyLogo = loadCustomCompanyLogo();

  try {
    const params = new URLSearchParams(window.location.search);
    const qServer = (params.get("server") || "").toLowerCase();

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
      isAuthenticatedPrivileged = false;
    } else {
      serverMode = "ADMIN";
      isAuthenticatedPrivileged = false;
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
      if (Array.isArray(parsedQ)) {
        queue = parsedQ.filter(
          (q: TimeEntry) => !deletedSet.has(q.client_uuid)
        );
      }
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
        const cachedClean = c.entries
          .filter((item: TimeEntry) => !deletedSet.has(item.client_uuid))
          .map((item: TimeEntry) => ({
            ...item,
            entry_type: normalizeEntryType(item.entry_type),
            client_uuid:
              item.client_uuid ||
              `srv-${item.id || Math.random().toString(36).slice(2)}`,
          }));
        entries = deduplicateAttendanceEntries([...cachedClean, ...entries]);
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
    lateRecords: lateStore.records,
    deletedLateUuids: lateStore.deletedUuids,
    deletedEntryUuids,
    cooldownHours,
    lateToleranceMinutes,
    staffEmpId,
    staffEmpCode,
    queue,
    employees,
    locations,
    entries,
    schedulePoster,
    posterCleared,
    geminiHealth,
    customCompanyLogo,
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

  const [isPrivilegedAuthed, setIsPrivilegedAuthed] = useState<boolean>(false);
  const [pinEntry, setPinEntry] = useState("");

  useEffect(() => {
    if (boot.isDeviceLockedKaryawan || boot.serverMode === "KARYAWAN") return;
    let cancelled = false;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.authenticated && (data.role === "ADMIN" || data.role === "MANAGER")) {
          setServerMode(data.role);
          setIsPrivilegedAuthed(true);
          localStorage.setItem(AUTH_SERVER_KEY, data.role);
        } else {
          setIsPrivilegedAuthed(false);
          localStorage.removeItem(AUTH_SERVER_KEY);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsPrivilegedAuthed(false);
          localStorage.removeItem(AUTH_SERVER_KEY);
        }
      });
    return () => { cancelled = true; };
  }, [boot.isDeviceLockedKaryawan, boot.serverMode]);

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
  const [deletedEntryUuids, setDeletedEntryUuids] = useState<string[]>(
    boot.deletedEntryUuids
  );
  const [cooldownHours, setCooldownHours] = useState<number>(
    boot.cooldownHours
  );
  const [cooldownHoursInput, setCooldownHoursInput] = useState<string>(
    String(boot.cooldownHours)
  );
  const [lateToleranceMinutes, setLateToleranceMinutes] = useState<number>(
    boot.lateToleranceMinutes
  );
  const [lateToleranceInput, setLateToleranceInput] = useState<string>(
    String(boot.lateToleranceMinutes)
  );

  const [staffEmpId, setStaffEmpId] = useState<number>(boot.staffEmpId);
  const [staffEmpCode, setStaffEmpCode] = useState<string>(boot.staffEmpCode);
  const [dbConnected, setDbConnected] = useState<boolean>(true);
  const [murindaLogoSrc, setMurindaLogoSrc] = useState<string>(
    MURINDA_EMBEDDED_LOGO_SRC
  );
  const [customCompanyLogo, setCustomCompanyLogo] = useState<string | null>(
    boot.customCompanyLogo
  );
  const [isUploadingLogo, setIsUploadingLogo] = useState<boolean>(false);
  const [qrModalState, setQrModalState] = useState<QrPreviewModalState | null>(
    null
  );
  const [selectedQrEmpId, setSelectedQrEmpId] = useState<string>(() => {
    const firstStaff = boot.employees.find((e) => e.role === "STAFF");
    return firstStaff ? String(firstStaff.id) : "3";
  });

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

  const [activeLateBanner, setActiveLateBanner] =
    useState<ActiveLateBannerState | null>(null);
  const [shownLateUuids, setShownLateUuids] = useState<string[]>([]);
  const [dismissedQrBannerKey, setDismissedQrBannerKey] = useState<string>("");

  const [activeSummaryCategory, setActiveSummaryCategory] =
    useState<SummaryCategoryTab>("NONE");

  const [lateRecords, setLateRecords] = useState<LateRecordItem[]>(
    boot.lateRecords
  );
  const [deletedLateUuids, setDeletedLateUuids] = useState<string[]>(
    boot.deletedLateUuids
  );
  const [editingLateId, setEditingLateId] = useState<string | null>(null);
  const [editLateName, setEditLateName] = useState<string>("");
  const [editLateCode, setEditLateCode] = useState<string>("");
  const [editLateTimeWib, setEditLateTimeWib] = useState<string>("");
  const [editLateMinutes, setEditLateMinutes] = useState<string>("0");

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
  const queueRef = useRef<TimeEntry[]>(boot.queue);
  const deletedUuidsRef = useRef<string[]>(boot.deletedEntryUuids);
  const posterRef = useRef<UploadedSchedulePoster | null>(boot.schedulePoster);
  const manualWeeklyLockRef = useRef<Record<string, WeeklyScheduleMap>>({});
  const activeActionRef = useRef<"CLOCK_IN" | "CLOCK_OUT">("CLOCK_IN");
  const punchSubmitLockRef = useRef<boolean>(false);
  const lastMonthKeyRef = useRef<string>(
    getJakartaDateStr(new Date().toISOString()).slice(0, 7)
  );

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
    queueRef.current = offlineQueue;
  }, [offlineQueue]);

  useEffect(() => {
    deletedUuidsRef.current = deletedEntryUuids;
  }, [deletedEntryUuids]);

  useEffect(() => {
    posterRef.current = schedulePoster;
  }, [schedulePoster]);

  useEffect(() => {
    activeActionRef.current = selectedAction;
  }, [selectedAction]);

  const notify = useCallback((type: "ok" | "warn" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4200);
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
      const current = Date.now() + offsetRef.current;
      setNowMs(current);
      setActiveLateBanner((prev) =>
        prev && current >= prev.expiresAtMs ? null : prev
      );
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

  const todayStr = useMemo(
    () => getJakartaDateStr(new Date(minuteBucketMs).toISOString()),
    [minuteBucketMs]
  );

  const currentMonthKey = useMemo(() => todayStr.slice(0, 7), [todayStr]);

  const currentMonthLabel = useMemo(() => {
    return new Date(minuteBucketMs).toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      month: "long",
      year: "numeric",
    });
  }, [minuteBucketMs]);

  useEffect(() => {
    if (lastMonthKeyRef.current !== currentMonthKey) {
      lastMonthKeyRef.current = currentMonthKey;
      setLateRecords([]);
      setDeletedLateUuids([]);
      setEditingLateId(null);
      saveLateRecordsStore(currentMonthKey, [], []);
    }
  }, [currentMonthKey]);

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
    const qrExists = staffList.some(
      (s) =>
        String(s.id) === selectedQrEmpId ||
        s.emp_code.toUpperCase() === selectedQrEmpId.toUpperCase()
    );
    if (!qrExists) {
      setSelectedQrEmpId(String(staffList[0].id));
    }
  }, [staffList, reportEmpFilter, selectedQrEmpId]);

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
          manualLocks: manualWeeklyLockRef.current,
          deletedUuids: deletedUuidsRef.current,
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
        persistPermanentEntriesAndCsv(
          guarded.entries,
          deletedUuidsRef.current
        );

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
            `AI Gemini Kontrol (${finalReport.healthScore}/100 • ${finalReport.statusLabel}): data absen permanen, CSV, P/M & jadwal sinkron otomatis.`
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
        data.cooldownHours !== undefined &&
        !isNaN(Number(data.cooldownHours))
      ) {
        const nextCooldown = Math.max(0, Number(data.cooldownHours));
        setCooldownHours(nextCooldown);
        setCooldownHoursInput(String(nextCooldown));
        saveCooldownHours(nextCooldown);
      }

      if (
        data.lateToleranceMinutes !== undefined &&
        !isNaN(Number(data.lateToleranceMinutes))
      ) {
        const nextTol = Math.max(0, Math.round(Number(data.lateToleranceMinutes)));
        setLateToleranceMinutes(nextTol);
        setLateToleranceInput(String(nextTol));
        saveLateToleranceMinutes(nextTol);
      }

      if (data.companyLogo !== undefined) {
        if (
          typeof data.companyLogo === "string" &&
          data.companyLogo.startsWith("data:image/")
        ) {
          setCustomCompanyLogo(data.companyLogo);
          localStorage.setItem(COMPANY_LOGO_KEY, data.companyLogo);
        } else if (data.companyLogo === null) {
          setCustomCompanyLogo(null);
          localStorage.removeItem(COMPANY_LOGO_KEY);
        }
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

      const mergedDeletedUuids = Array.from(
        new Set([
          ...deletedUuidsRef.current,
          ...loadDeletedEntryUuids(),
          ...(Array.isArray(data.deletedEntryUuids)
            ? data.deletedEntryUuids.map(String)
            : []),
        ])
      );
      if (mergedDeletedUuids.length !== deletedUuidsRef.current.length) {
        setDeletedEntryUuids(mergedDeletedUuids);
        saveDeletedEntryUuids(mergedDeletedUuids);
      }
      const deletedSet = new Set(mergedDeletedUuids);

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
      const tsMap = loadWeeklyScheduleTimestamps();
      const nowTick = Date.now();

      if (data.weeklySchedules && typeof data.weeklySchedules === "object") {
        Object.entries(data.weeklySchedules as Record<string, unknown>).forEach(
          ([code, sched]) => {
            const cleanCode = String(code).trim().toUpperCase();
            const isLockedLocal =
              Boolean(manualWeeklyLockRef.current[cleanCode]) ||
              (tsMap[cleanCode] &&
                nowTick - tsMap[cleanCode] < SCHEDULE_LOCK_GRACE_MS);

            if (!isLockedLocal) {
              weeklyMap[cleanCode] = sanitizeWeeklySchedule(
                sched,
                shiftTimeToCode(weeklyMap[cleanCode]?.Senin || "P")
              );
            } else if (manualWeeklyLockRef.current[cleanCode]) {
              weeklyMap[cleanCode] = sanitizeWeeklySchedule(
                manualWeeklyLockRef.current[cleanCode],
                "P"
              );
            }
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

                const serverSchedule = resolveAuthoritativeWeeklySchedule({
                  empCode: codeUpper,
                  manualLock: manualWeeklyLockRef.current[codeUpper],
                  localMapSchedule: weeklyMap[codeUpper],
                  incomingSchedule: e.weekly_schedule,
                  fallbackSchedule: prevMatch?.weekly_schedule,
                  fallbackCode: defCode,
                });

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
                  String(e.pin_code ?? "").trim() ||
                  String(prevMatch?.pin_code ?? "").trim() ||
                  "1001";
                nextPinMap[codeUpper] = resolvedPin;

                const hasAnyPM = DAYS_OF_WEEK.some(
                  (d) => serverSchedule[d] === "P/M"
                );
                const todayCode =
                  serverSchedule[getJakartaDayKey(new Date().toISOString())] ||
                  serverSchedule.Senin ||
                  defCode;

                return {
                  ...e,
                  emp_code: codeUpper,
                  pin_code: resolvedPin,
                  shift_start_time:
                    hasAnyPM || todayCode === "P/M"
                      ? "P/M"
                      : normalizeShiftTime(
                          shiftCodeToStartTime(todayCode) ||
                            e.shift_start_time ||
                            prevMatch?.shift_start_time
                        ),
                  weekly_schedule: serverSchedule,
                  last_device: e.last_device || prevMatch?.last_device,
                  qr_enabled: resolvedQr,
                };
              })
            : prevEmps.map((pe) => {
                const codeUpper = pe.emp_code.toUpperCase();
                const defCode = shiftTimeToCode(pe.shift_start_time);
                const mergedWk = resolveAuthoritativeWeeklySchedule({
                  empCode: codeUpper,
                  manualLock: manualWeeklyLockRef.current[codeUpper],
                  localMapSchedule: weeklyMap[codeUpper],
                  incomingSchedule: pe.weekly_schedule,
                  fallbackCode: defCode,
                });
                weeklyMap[codeUpper] = mergedWk;
                const resolvedQr =
                  nextQrMap[codeUpper] !== undefined
                    ? Boolean(nextQrMap[codeUpper])
                    : Boolean(pe.qr_enabled);
                nextQrMap[codeUpper] = resolvedQr;
                const resolvedPin =
                  (nextPinMap[codeUpper] !== undefined
                    ? String(nextPinMap[codeUpper]).trim()
                    : "") ||
                  String(pe.pin_code ?? "").trim() ||
                  "1001";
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
          nextPinMap,
          manualWeeklyLockRef.current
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
          const permanentSaved = loadPermanentEntries().filter(
            (pe) => !deletedSet.has(pe.client_uuid)
          );
          const preservedLocal = [...prevEntries, ...permanentSaved].filter(
            (pe) => !deletedSet.has(pe.client_uuid)
          );

          const mappedServerEntries: TimeEntry[] = rawEntries
            .filter((item) => !deletedSet.has(String(item.client_uuid || "").trim()))
            .map((item) => {
              const prevE = preservedLocal.find(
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
            });

          const nextEntries = deduplicateAttendanceEntries([
            ...mappedServerEntries,
            ...preservedLocal,
          ]);

          persistPermanentEntriesAndCsv(nextEntries, mergedDeletedUuids);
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

  const compressCompanyLogoImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const maxWidth = 360;
          const maxHeight = 140;
          const ratio = Math.min(
            maxWidth / img.width,
            maxHeight / img.height,
            1
          );
          canvas.width = Math.max(1, Math.round(img.width * ratio));
          canvas.height = Math.max(1, Math.round(img.height * ratio));

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(String(event.target?.result || ""));
            return;
          }
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const compressed = canvas.toDataURL("image/png", 0.92);
          resolve(compressed);
        };
        img.onerror = () => reject(new Error("Gagal memproses gambar logo."));
        img.src = String(event.target?.result || "");
      };
      reader.onerror = () => reject(new Error("Gagal membaca file logo."));
      reader.readAsDataURL(file);
    });
  };

  const handleCompanyLogoFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat mengganti logo perusahaan."
      );
      return;
    }

    const file = e.target.files?.[0];
    if (!file) return;

    const isImage =
      file.type.startsWith("image/") ||
      /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);

    if (!isImage) {
      notify(
        "err",
        "Format tidak didukung. Pilih gambar PNG, JPG, JPEG, atau WEBP."
      );
      if (logoInputRef.current) logoInputRef.current.value = "";
      return;
    }

    try {
      setIsUploadingLogo(true);
      const dataUrl = await compressCompanyLogoImage(file);

      setCustomCompanyLogo(dataUrl);
      localStorage.setItem(COMPANY_LOGO_KEY, dataUrl);
      broadcastLiveSync({ companyLogo: dataUrl, triggerRefresh: true });

      if (navigator.onLine) {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SAVE_COMPANY_LOGO",
            payload: { logoDataUrl: dataUrl },
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok) {
            applyServerState(data);
          }
        }
      }

      notify(
        "ok",
        `Logo perusahaan (${file.name}) berhasil diperbarui di dasbor Admin & Karyawan.`
      );
    } catch (err) {
      notify(
        "err",
        err instanceof Error ? err.message : "Gagal mengunggah logo perusahaan."
      );
    } finally {
      setIsUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  };

  const handleDeleteCompanyLogo = async () => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat menghapus logo perusahaan."
      );
      return;
    }

    try {
      setIsUploadingLogo(true);
      setCustomCompanyLogo(null);
      setMurindaLogoSrc(MURINDA_EMBEDDED_LOGO_SRC);
      localStorage.removeItem(COMPANY_LOGO_KEY);
      broadcastLiveSync({ companyLogo: null, triggerRefresh: true });

      if (navigator.onLine) {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "DELETE_COMPANY_LOGO",
            payload: {},
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok) {
            applyServerState(data);
          }
        }
      }

      notify(
        "ok",
        "Logo kustom dihapus & dikembalikan ke logo default MURINDA."
      );
    } catch {
      notify("warn", "Logo kustom dihapus secara lokal.");
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const saveAdminAttendanceRules = async () => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat mengatur waktu jeda & toleransi keterlambatan."
      );
      return;
    }

    const parsedCooldown = Number(String(cooldownHoursInput).replace(",", "."));
    const parsedTolerance = Number(String(lateToleranceInput).replace(",", "."));

    if (isNaN(parsedCooldown) || parsedCooldown < 0 || parsedCooldown > 72) {
      notify("err", "Masukkan waktu jeda yang valid (0 s/d 72 jam).");
      return;
    }

    if (
      isNaN(parsedTolerance) ||
      parsedTolerance < 0 ||
      parsedTolerance > 240
    ) {
      notify(
        "err",
        "Masukkan waktu toleransi keterlambatan yang valid (0 s/d 240 menit)."
      );
      return;
    }

    const cleanCooldown = Math.round(parsedCooldown * 100) / 100;
    const cleanTolerance = Math.round(parsedTolerance);

    setCooldownHours(cleanCooldown);
    setCooldownHoursInput(String(cleanCooldown));
    saveCooldownHours(cleanCooldown);

    setLateToleranceMinutes(cleanTolerance);
    setLateToleranceInput(String(cleanTolerance));
    saveLateToleranceMinutes(cleanTolerance);

    broadcastLiveSync({
      cooldownHours: cleanCooldown,
      lateToleranceMinutes: cleanTolerance,
      triggerRefresh: true,
    });

    if (navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SAVE_SYSTEM_RULES",
            payload: {
              cooldownHours: cleanCooldown,
              lateToleranceMinutes: cleanTolerance,
            },
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok) {
            applyServerState(data);
          }
        }
      } catch {
        // Tetap tersimpan permanen secara lokal & realtime lintas tab
      }
    }

    notify(
      "ok",
      `Pengaturan Admin disimpan realtime: Waktu Jeda ${cleanCooldown} jam • Toleransi Keterlambatan ${cleanTolerance} menit.`
    );
  };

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
        let res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "SUBMIT_PUNCH", punches: queue }),
          cache: "no-store",
          keepalive: true,
        });

        if (!res.ok) {
          const lightweightPunches = queue.map((q) => ({
            ...q,
            selfie_data: null,
            notes: `${q.notes || ""} [FastSync]`.trim(),
          }));
          res = await fetch("/api/absen", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "SUBMIT_PUNCH",
              punches: lightweightPunches,
            }),
            cache: "no-store",
            keepalive: true,
          });
        }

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
        try {
          const lightweightPunches = queue.map((q) => ({
            ...q,
            selfie_data: null,
            notes: `${q.notes || ""} [FastRetry]`.trim(),
          }));
          const retryRes = await fetch("/api/absen", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "SUBMIT_PUNCH",
              punches: lightweightPunches,
            }),
            cache: "no-store",
            keepalive: true,
          });
          if (retryRes.ok) {
            const retryData = await retryRes.json();
            if (retryData?.ok) {
              const syncedSet = new Set<string>(
                queue.map((q) => q.client_uuid)
              );
              setOfflineQueue((prev) => {
                const remaining = prev.filter(
                  (q) => !syncedSet.has(q.client_uuid)
                );
                localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
                return remaining;
              });
              applyServerState(retryData);
            }
          }
        } catch {
          // Tetap di antrean lokal untuk retry otomatis
        }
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
        const pending = queueRef.current;
        if (pending.length > 0 && !syncInFlightRef.current) {
          void syncOfflineQueue(pending, true);
        }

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
                  ? "Terhubung ke Database Server & Jadwal Realtime Sinkron."
                  : `Peringatan DB: ${data.dbError || "Database belum aktif"}`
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
    }, 1000);
    return () => clearInterval(poller);
  }, [isOnline, refreshServer]);

  useEffect(() => {
    if (!isOnline || offlineQueue.length === 0) return;
    void syncOfflineQueue(offlineQueue, true);
    const timer = window.setInterval(() => {
      void syncOfflineQueue(offlineQueue, true);
    }, 1000);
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
      notify("ok", "Online — menyinkronkan data absen & jadwal ke database...");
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

    const handleRealtimePayload = (detail?: LiveSyncPayload) => {
      if (!detail) return;
      if (detail.cooldownHours !== undefined) {
        const nextCd = Math.max(0, Number(detail.cooldownHours));
        setCooldownHours(nextCd);
        setCooldownHoursInput(String(nextCd));
        saveCooldownHours(nextCd);
      }
      if (detail.lateToleranceMinutes !== undefined) {
        const nextTol = Math.max(0, Math.round(Number(detail.lateToleranceMinutes)));
        setLateToleranceMinutes(nextTol);
        setLateToleranceInput(String(nextTol));
        saveLateToleranceMinutes(nextTol);
      }
      if (Array.isArray(detail.deletedEntryUuids) && detail.deletedEntryUuids.length > 0) {
        const mergedDel = Array.from(
          new Set([...deletedUuidsRef.current, ...detail.deletedEntryUuids])
        );
        const delSet = new Set(mergedDel);
        setDeletedEntryUuids(mergedDel);
        saveDeletedEntryUuids(mergedDel);
        setServerEntries((prev) => {
          const filtered = prev.filter((x) => !delSet.has(x.client_uuid));
          persistPermanentEntriesAndCsv(filtered, mergedDel);
          return filtered;
        });
        setOfflineQueue((prev) => {
          const filtered = prev.filter((x) => !delSet.has(x.client_uuid));
          localStorage.setItem(QUEUE_KEY, JSON.stringify(filtered));
          return filtered;
        });
      }
      if (Array.isArray(detail.entries) && detail.entries.length > 0) {
        const delSet = new Set(deletedUuidsRef.current);
        setServerEntries((prev) => {
          const merged = deduplicateAttendanceEntries([
            ...detail.entries!.filter((x) => !delSet.has(x.client_uuid)),
            ...prev.filter((x) => !delSet.has(x.client_uuid)),
          ]);
          persistPermanentEntriesAndCsv(merged, deletedUuidsRef.current);
          return merged;
        });
      }
      if (detail.companyLogo !== undefined) {
        setCustomCompanyLogo(detail.companyLogo);
        if (detail.companyLogo) {
          localStorage.setItem(COMPANY_LOGO_KEY, detail.companyLogo);
        } else {
          localStorage.removeItem(COMPANY_LOGO_KEY);
        }
      }
      if (detail.posterCleared) {
        setPosterCleared(true);
        posterClearedRef.current = true;
        setSchedulePoster(null);
        setSchedulePreview([]);
        setScheduleFileName("Tidak ada file gambar yang dipilih");
        setScheduleImageZoomOpen(false);
      }
      if (detail.pinMap) {
        setPinRegistryMap(detail.pinMap);
        savePinMap(detail.pinMap);
      }
      if (detail.lateLogState) {
        const mk = getJakartaDateStr(
          new Date(Date.now() + offsetRef.current).toISOString()
        ).slice(0, 7);
        if (detail.lateLogState.month_key === mk) {
          setLateRecords(detail.lateLogState.records);
          setDeletedLateUuids(detail.lateLogState.deletedUuids);
          saveLateRecordsStore(
            mk,
            detail.lateLogState.records,
            detail.lateLogState.deletedUuids
          );
        }
      }
      if (detail.scheduleUpdatedAt) {
        Object.entries(detail.scheduleUpdatedAt).forEach(([code, ts]) => {
          markWeeklyScheduleUpdated(code, Number(ts) || Date.now());
        });
      }
      if (detail.weeklySchedules || detail.employees || detail.pinMap) {
        const wm = {
          ...loadWeeklySchedulesMap(),
          ...(detail.weeklySchedules || {}),
        };
        localStorage.setItem(WEEKLY_SCHED_KEY, JSON.stringify(wm));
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
            pm,
            manualWeeklyLockRef.current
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
      handleRealtimePayload((ev as CustomEvent<LiveSyncPayload>).detail);
    };

    let bc: BroadcastChannel | null = null;
    try {
      if ("BroadcastChannel" in window) {
        bc = new BroadcastChannel(REALTIME_CHANNEL_NAME);
        bc.onmessage = (msgEv) => {
          handleRealtimePayload(msgEv.data as LiveSyncPayload);
        };
      }
    } catch {
      // Abaikan
    }

    const onStorageSync = (ev: StorageEvent) => {
      if (ev.key === COOLDOWN_HOURS_KEY) {
        const nextCd = loadCooldownHours();
        setCooldownHours(nextCd);
        setCooldownHoursInput(String(nextCd));
      }
      if (ev.key === LATE_TOLERANCE_KEY) {
        const nextTol = loadLateToleranceMinutes();
        setLateToleranceMinutes(nextTol);
        setLateToleranceInput(String(nextTol));
      }
      if (ev.key === DELETED_ENTRIES_KEY) {
        const nextDel = loadDeletedEntryUuids();
        const delSet = new Set(nextDel);
        setDeletedEntryUuids(nextDel);
        setServerEntries((prev) =>
          prev.filter((x) => !delSet.has(x.client_uuid))
        );
        setOfflineQueue((prev) =>
          prev.filter((x) => !delSet.has(x.client_uuid))
        );
      }
      if (ev.key === PERMANENT_ENTRIES_KEY) {
        const delSet = new Set(loadDeletedEntryUuids());
        const perm = loadPermanentEntries().filter(
          (x) => !delSet.has(x.client_uuid)
        );
        setServerEntries((prev) =>
          deduplicateAttendanceEntries([
            ...perm,
            ...prev.filter((x) => !delSet.has(x.client_uuid)),
          ])
        );
      }
      if (ev.key === COMPANY_LOGO_KEY) {
        setCustomCompanyLogo(loadCustomCompanyLogo());
      }
      if (ev.key === LATE_LOG_KEY) {
        const mk = getJakartaDateStr(
          new Date(Date.now() + offsetRef.current).toISOString()
        ).slice(0, 7);
        const st = loadLateRecordsStore(mk);
        setLateRecords(st.records);
        setDeletedLateUuids(st.deletedUuids);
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
            nextPins,
            manualWeeklyLockRef.current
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
                loadPinMap(),
                manualWeeklyLockRef.current
              )
            );
          }
          if (Array.isArray(c?.entries)) {
            const delSet = new Set(loadDeletedEntryUuids());
            setServerEntries(
              deduplicateAttendanceEntries(
                c.entries.filter(
                  (x: TimeEntry) => !delSet.has(x.client_uuid)
                )
              )
            );
          }
        } catch {
          // Abaikan
        }
      }
      if (ev.key === QUEUE_KEY && ev.newValue) {
        try {
          const q = JSON.parse(ev.newValue);
          const delSet = new Set(loadDeletedEntryUuids());
          if (Array.isArray(q)) {
            setOfflineQueue(
              q.filter((x: TimeEntry) => !delSet.has(x.client_uuid))
            );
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
      if (ev.key === WEEKLY_SCHED_KEY || ev.key === WEEKLY_SCHED_TS_KEY) {
        const wm = loadWeeklySchedulesMap();
        setEmployees((prev) =>
          ensureLockedEmployees(
            prev,
            wm,
            loadDeviceRegistry(),
            loadQrPerEmpMap(),
            loadPinMap(),
            manualWeeklyLockRef.current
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

    const autoHealInterval = window.setInterval(() => {
      void runGeminiServerGuardAndSync({ silent: true, syncToBackend: false });
    }, 15000);

    return () => {
      clearTimeout(t);
      clearInterval(autoHealInterval);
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

    const weeklyMap = loadWeeklySchedulesMap();
    const resolvedWeekly = resolveAuthoritativeWeeklySchedule({
      empCode: resolvedCode,
      manualLock: manualWeeklyLockRef.current[resolvedCode],
      localMapSchedule: weeklyMap[resolvedCode],
      incomingSchedule: matched.weekly_schedule,
      fallbackCode: shiftTimeToCode(matched.shift_start_time),
    });
    weeklyMap[resolvedCode] = resolvedWeekly;
    localStorage.setItem(WEEKLY_SCHED_KEY, JSON.stringify(weeklyMap));

    const syncedEmp: Employee = {
      ...matched,
      emp_code: resolvedCode,
      pin_code: resolvedPin,
      role: normalizeRole(matched.role),
      weekly_schedule: resolvedWeekly,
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
            weekly_schedule: resolvedWeekly,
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
      `Login berhasil: ${syncedEmp.full_name} (${resolvedCode}) • Jadwal shift realtime sinkron!`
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
    const delSet = new Set(deletedEntryUuids);
    const validServer = serverEntries.filter(
      (e) => !delSet.has(e.client_uuid)
    );
    const seen = new Set(validServer.map((e) => e.client_uuid));
    const pending = offlineQueue.filter(
      (q) => !delSet.has(q.client_uuid) && !seen.has(q.client_uuid)
    );
    return deduplicateAttendanceEntries([...pending, ...validServer]);
  }, [serverEntries, offlineQueue, deletedEntryUuids]);

  useEffect(() => {
    const deletedSet = new Set(deletedLateUuids);
    const derivedFromEntries: LateRecordItem[] = [];

    for (const item of allEntries) {
      if (item.entry_type !== "CLOCK_IN") continue;
      const itemDate = getJakartaDateStr(item.punched_at);
      if (!itemDate.startsWith(currentMonthKey)) continue;
      if (deletedSet.has(item.client_uuid)) continue;

      const emp = employees.find(
        (e) =>
          Number(e.id) === Number(item.employee_id) ||
          (item.emp_code &&
            e.emp_code.toUpperCase() === item.emp_code.toUpperCase())
      );
      const shift = getEmployeeShiftForIso(emp, item.punched_at);
      const detail = calcLateDetail(
        item.punched_at,
        shift.startTime,
        lateToleranceMinutes
      );
      if (!detail.isLate) continue;

      derivedFromEntries.push({
        id: `late-${item.client_uuid}`,
        client_uuid: item.client_uuid,
        month_key: currentMonthKey,
        date_str: itemDate,
        emp_code: (item.emp_code || emp?.emp_code || "-").toUpperCase(),
        full_name: item.full_name || emp?.full_name || "Karyawan",
        punched_at: item.punched_at,
        scan_time_wib: `${formatTimeWIB(item.punched_at)} WIB`,
        late_minutes: detail.lateMinutes,
        shift_code: shift.code,
        shift_start: shift.startTime,
      });
    }

    setLateRecords((prev) => {
      const existingByUuid = new Map(
        prev
          .filter(
            (r) =>
              r.month_key === currentMonthKey && !deletedSet.has(r.client_uuid)
          )
          .map((r) => [r.client_uuid, r])
      );

      let changed = false;
      for (const d of derivedFromEntries) {
        const cur = existingByUuid.get(d.client_uuid);
        if (!cur) {
          existingByUuid.set(d.client_uuid, d);
          changed = true;
        } else if (!cur.edited_by_admin) {
          if (
            cur.late_minutes !== d.late_minutes ||
            cur.scan_time_wib !== d.scan_time_wib ||
            cur.full_name !== d.full_name
          ) {
            existingByUuid.set(d.client_uuid, d);
            changed = true;
          }
        }
      }

      const nextList = Array.from(existingByUuid.values()).sort(
        (a, b) =>
          new Date(b.punched_at).getTime() - new Date(a.punched_at).getTime()
      );

      if (!changed && nextList.length === prev.length) {
        return prev;
      }

      saveLateRecordsStore(currentMonthKey, nextList, deletedLateUuids);
      return nextList;
    });
  }, [
    allEntries,
    employees,
    currentMonthKey,
    deletedLateUuids,
    lateToleranceMinutes,
  ]);

  useEffect(() => {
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
      if (shownLateUuids.includes(item.client_uuid)) continue;
      const punchedMs = new Date(item.punched_at).getTime();
      if (!isNaN(punchedMs) && Date.now() + offsetRef.current - punchedMs > 120000) {
        continue;
      }
      const emp = employees.find(
        (e) =>
          Number(e.id) === Number(item.employee_id) ||
          (item.emp_code &&
            e.emp_code.toUpperCase() === item.emp_code.toUpperCase())
      );
      const shift = getEmployeeShiftForIso(emp, item.punched_at);
      const detail = calcLateDetail(
        item.punched_at,
        shift.startTime,
        lateToleranceMinutes
      );
      if (detail.isLate) {
        setShownLateUuids((prev) => [...prev, item.client_uuid]);
        setActiveLateBanner({
          uuid: item.client_uuid,
          employeeName: item.full_name || emp?.full_name || "Karyawan",
          empCode: item.emp_code || emp?.emp_code || "",
          lateMinutes: detail.lateMinutes,
          shiftLabel: `${shift.code} (${shift.rangeLabel})`,
          punchedTime: formatTimeWIB(item.punched_at),
          statusNote: detail.statusNote,
          expiresAtMs:
            Date.now() + offsetRef.current + LATE_BANNER_DURATION_MS,
        });
        break;
      }
    }
  }, [allEntries, todayStr, employees, shownLateUuids, lateToleranceMinutes]);

  const startEditLateRecord = (item: LateRecordItem) => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: catatan keterlambatan hanya dapat diedit oleh Admin."
      );
      return;
    }
    setEditingLateId(item.id);
    setEditLateName(item.full_name);
    setEditLateCode(item.emp_code);
    setEditLateTimeWib(item.scan_time_wib);
    setEditLateMinutes(String(item.late_minutes));
  };

  const commitEditLateRecord = () => {
    if (!isAdminServer || !editingLateId) return;
    const parsedMins = Math.max(0, Math.round(Number(editLateMinutes) || 0));
    const nextList = lateRecords.map((r) =>
      r.id === editingLateId
        ? {
            ...r,
            full_name: editLateName.trim() || r.full_name,
            emp_code: editLateCode.trim().toUpperCase() || r.emp_code,
            scan_time_wib: editLateTimeWib.trim() || r.scan_time_wib,
            late_minutes: parsedMins,
            edited_by_admin: true,
          }
        : r
    );
    setLateRecords(nextList);
    saveLateRecordsStore(currentMonthKey, nextList, deletedLateUuids);
    broadcastLiveSync({
      lateLogState: {
        month_key: currentMonthKey,
        records: nextList,
        deletedUuids: deletedLateUuids,
      },
    });
    setEditingLateId(null);
    notify("ok", "Catatan keterlambatan berhasil diperbarui oleh Admin.");
  };

  const deleteLateRecordByAdmin = (item: LateRecordItem) => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: catatan keterlambatan hanya dapat dihapus oleh Admin."
      );
      return;
    }
    const nextDeleted = Array.from(
      new Set([...deletedLateUuids, item.client_uuid])
    );
    const nextList = lateRecords.filter((r) => r.id !== item.id);
    setDeletedLateUuids(nextDeleted);
    setLateRecords(nextList);
    if (editingLateId === item.id) setEditingLateId(null);
    saveLateRecordsStore(currentMonthKey, nextList, nextDeleted);
    broadcastLiveSync({
      lateLogState: {
        month_key: currentMonthKey,
        records: nextList,
        deletedUuids: nextDeleted,
      },
    });
    notify(
      "ok",
      `Catatan keterlambatan ${item.full_name} dihapus oleh Admin.`
    );
  };

  const resetMonthlyLateRecordsByAdmin = () => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: reset catatan keterlambatan hanya bisa dilakukan Admin."
      );
      return;
    }
    const allCurrentUuids = lateRecords.map((r) => r.client_uuid);
    const nextDeleted = Array.from(
      new Set([...deletedLateUuids, ...allCurrentUuids])
    );
    setLateRecords([]);
    setDeletedLateUuids(nextDeleted);
    setEditingLateId(null);
    saveLateRecordsStore(currentMonthKey, [], nextDeleted);
    broadcastLiveSync({
      lateLogState: {
        month_key: currentMonthKey,
        records: [],
        deletedUuids: nextDeleted,
      },
    });
    notify(
      "ok",
      `Seluruh catatan keterlambatan bulan ${currentMonthLabel} di-reset oleh Admin.`
    );
  };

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
          const detail = calcLateDetail(
            item.punched_at,
            shift.startTime,
            lateToleranceMinutes
          );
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
  }, [staffList, allEntries, minuteBucketMs, todayStr, lateToleranceMinutes]);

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
    const cooldownMs = Math.max(0, cooldownHours) * 60 * 60 * 1000;

    if (!last || cooldownMs <= 0) {
      return {
        hasClockInToday,
        hasClockOutToday,
        inCooldown: false,
        remainingText: "",
        lastEntry: last,
      };
    }

    const diff = minuteBucketMs - new Date(last.punched_at).getTime();
    if (diff >= 0 && diff < cooldownMs) {
      const remMins = Math.ceil((cooldownMs - diff) / 60000);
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
  }, [activeUser, allEntries, todayStr, minuteBucketMs, cooldownHours]);

  const isActionLocked = (actionType: "CLOCK_IN" | "CLOCK_OUT") => {
    if (actionType === "CLOCK_IN" && attendanceGuard.hasClockInToday) {
      return true;
    }
    if (actionType === "CLOCK_OUT" && attendanceGuard.hasClockOutToday) {
      return true;
    }
    return attendanceGuard.inCooldown;
  };

  const resolveEmployeeFromQrScan = useCallback(
    (rawValue: string): Employee | null => {
      const clean = rawValue.trim().toUpperCase();
      if (!clean) return null;
      if (clean.startsWith("MURINDA-EMP|")) {
        const parts = clean.split("|");
        const scannedCode = (parts[1] || "").trim().toUpperCase();
        const found = employeesRef.current.find(
          (emp) => emp.emp_code.toUpperCase() === scannedCode
        );
        if (found) return found;
      }
      const directMatch = employeesRef.current.find(
        (emp) =>
          emp.emp_code.toUpperCase() === clean ||
          emp.full_name.toUpperCase() === clean
      );
      return directMatch || null;
    },
    []
  );

  const submitAttendance = useCallback(
    async (
      typeOverride?: "CLOCK_IN" | "CLOCK_OUT",
      manualCodeOverride?: string,
      selfieOverride?: string | null,
      viaQrOnSelfieError = false,
      targetEmployeeOverride?: Employee | null
    ) => {
      if (punchSubmitLockRef.current) return;
      punchSubmitLockRef.current = true;
      try {
        unlockAudioContext();
        const targetEmp = targetEmployeeOverride || activeUser;
        if (!targetEmp) return;
        const syncedNow = Date.now() + offsetRef.current;
        setNowMs(syncedNow);

        const entryType = typeOverride || activeActionRef.current;

        const empAllToday = allEntries.filter((e) => {
          const sameEmp =
            Number(e.employee_id) === Number(targetEmp.id) ||
            (e.emp_code &&
              e.emp_code.toUpperCase() === targetEmp.emp_code.toUpperCase());
          return sameEmp && getJakartaDateStr(e.punched_at) === todayStr;
        });

        const empHasInToday = empAllToday.some(
          (e) => e.entry_type === "CLOCK_IN"
        );
        const empHasOutToday = empAllToday.some(
          (e) => e.entry_type === "CLOCK_OUT"
        );

        if (entryType === "CLOCK_IN" && empHasInToday) {
          notify(
            "err",
            `${targetEmp.full_name} sudah absen MASUK 1 kali hari ini (terkunci anti-ganda).`
          );
          return;
        }

        if (entryType === "CLOCK_OUT" && empHasOutToday) {
          notify(
            "err",
            `${targetEmp.full_name} sudah absen KELUAR 1 kali hari ini (terkunci anti-ganda).`
          );
          return;
        }

        if (!targetEmployeeOverride && attendanceGuard.inCooldown) {
          notify(
            "err",
            `Harus menunggu ${cooldownHours} jam setelah absen terakhir (sisa ${attendanceGuard.remainingText}).`
          );
          return;
        }

        const enteredCode = (manualCodeOverride ?? qrInput).trim().toUpperCase();
        const matchedQrEmp = resolveEmployeeFromQrScan(enteredCode);
        const validOfficeQr = officeQrCode.trim().toUpperCase();
        const isValidQrCode =
          Boolean(matchedQrEmp) ||
          enteredCode === validOfficeQr ||
          enteredCode.startsWith("MURINDA-EMP|");

        if (
          viaQrOnSelfieError &&
          isKaryawanMode &&
          !isQrModeActiveForActiveUser
        ) {
          notify(
            "err",
            "Mode QR Code untuk akun Anda sedang NONAKTIF. Silakan izin terlebih dahulu kepada Admin untuk mengaktifkan absen QR Code saat terjadi error foto selfie."
          );
          return;
        }

        if (enteredCode && !isValidQrCode) {
          notify(
            "err",
            `Kode Barcode/QR tidak valid! Gunakan QR resmi kantor (${validOfficeQr}) atau QR anggota karyawan.`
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
        devReg[targetEmp.emp_code] = devInfo;
        localStorage.setItem(DEVICE_REG_KEY, JSON.stringify(devReg));
        setEmployees((prev) =>
          prev.map((emp) =>
            emp.emp_code.toUpperCase() === targetEmp.emp_code.toUpperCase()
              ? { ...emp, last_device: devInfo }
              : emp
          )
        );

        const shiftToday = getEmployeeShiftForIso(targetEmp, punchedAtIso);
        const lateInfo =
          entryType === "CLOCK_IN"
            ? calcLateDetail(
                punchedAtIso,
                shiftToday.startTime,
                lateToleranceMinutes
              )
            : { rawDiffMinutes: 0, lateMinutes: 0, isLate: false, statusNote: "" };

        const uuid =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${syncedNow}-${Math.random().toString(36).slice(2)}`;

        const latVal = gpsCoords?.lat ?? targetLocation.latitude;
        const lngVal = gpsCoords?.lng ?? targetLocation.longitude;
        const locStampNote = viaQrOnSelfieError
          ? `QR Aktif (${enteredCode || validOfficeQr}) • GPS ${latVal}, ${lngVal} (${
              geofence?.distance ?? 0
            }m)`
          : `TimeMark GPS ${latVal}, ${lngVal} (${geofence?.distance ?? 0}m)`;
        const authSeal = buildPhotoAuthSeal({
          uuid,
          empCode: targetEmp.emp_code,
          entryType,
          punchedAt: punchedAtIso,
          lat: latVal,
          lng: lngVal,
          deviceSummary: devInfo.summary,
        });

        const newPunch: TimeEntry = {
          client_uuid: uuid,
          employee_id: Number(targetEmp.id),
          entry_type: entryType,
          punched_at: punchedAtIso,
          is_offline_sync: !navigator.onLine,
          qr_code: enteredCode || validOfficeQr,
          mode: selfieDataToSend
            ? `SELFIE 1-KLIK + GPS (${shiftToday.code})`
            : isAdminServer && matchedQrEmp
            ? `QR ANGGOTA REALTIME ADMIN (${shiftToday.code})`
            : `QR AKTIF (ERROR SELFIE • ${shiftToday.code})`,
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
          full_name: targetEmp.full_name,
          emp_code: targetEmp.emp_code,
          device_info: devInfo.summary,
        };

        const nextQueue = deduplicateAttendanceEntries([
          newPunch,
          ...queueRef.current,
        ]);
        const nextEntriesOptimistic = deduplicateAttendanceEntries([
          newPunch,
          ...entriesRef.current,
        ]);

        setOfflineQueue(nextQueue);
        setServerEntries(nextEntriesOptimistic);
        localStorage.setItem(QUEUE_KEY, JSON.stringify(nextQueue));
        persistPermanentEntriesAndCsv(
          nextEntriesOptimistic,
          deletedUuidsRef.current
        );
        try {
          const rawCache = localStorage.getItem(CACHE_KEY);
          const parsedCache = rawCache ? JSON.parse(rawCache) : {};
          localStorage.setItem(
            CACHE_KEY,
            JSON.stringify({
              ...parsedCache,
              entries: nextEntriesOptimistic,
            })
          );
        } catch {
          // Abaikan error cache
        }

        let updatedLateList = lateRecords;
        if (entryType === "CLOCK_IN" && lateInfo.isLate) {
          const punchMonthKey = getJakartaDateStr(punchedAtIso).slice(0, 7);
          const lateEntryItem: LateRecordItem = {
            id: `late-${uuid}`,
            client_uuid: uuid,
            month_key: punchMonthKey,
            date_str: getJakartaDateStr(punchedAtIso),
            emp_code: targetEmp.emp_code.toUpperCase(),
            full_name: targetEmp.full_name,
            punched_at: punchedAtIso,
            scan_time_wib: `${formatTimeWIB(punchedAtIso)} WIB`,
            late_minutes: lateInfo.lateMinutes,
            shift_code: shiftToday.code,
            shift_start: shiftToday.startTime,
          };
          updatedLateList = [
            lateEntryItem,
            ...lateRecords.filter((r) => r.client_uuid !== uuid),
          ];
          setLateRecords(updatedLateList);
          saveLateRecordsStore(punchMonthKey, updatedLateList, deletedLateUuids);

          setShownLateUuids((prev) =>
            prev.includes(uuid) ? prev : [...prev, uuid]
          );
          setActiveLateBanner({
            uuid,
            employeeName: targetEmp.full_name,
            empCode: targetEmp.emp_code,
            lateMinutes: lateInfo.lateMinutes,
            shiftLabel: `${shiftToday.code} (${shiftToday.rangeLabel})`,
            punchedTime: formatTimeWIB(punchedAtIso),
            statusNote: lateInfo.statusNote,
            expiresAtMs: syncedNow + LATE_BANNER_DURATION_MS,
          });
        }

        broadcastLiveSync({
          entries: [newPunch],
          lateLogState: {
            month_key: getJakartaDateStr(punchedAtIso).slice(0, 7),
            records: updatedLateList,
            deletedUuids: deletedLateUuids,
          },
          triggerRefresh: true,
        });

        setQrInput("");
        setCapturedSelfie(null);
        setSelfieErrorOccurred(false);
        setSelfieErrorMessage("");
        setFaceStatus("idle");
        setFaceText("Klik tombol Absen Masuk / Keluar untuk foto selfie langsung.");

        if (entryType === "CLOCK_IN") {
          if (isAdminServer) {
            speakIndonesian(
              `Terimakasih ${targetEmp.full_name} Sudah Hadir, Selamat Menjalankan Tugas`
            );
          } else if (lateInfo.isLate) {
            speakIndonesian(
              `Perhatian, ${targetEmp.full_name} terlambat ${lateInfo.lateMinutes} menit dari jam masuk ${shiftToday.startTime}.`
            );
          } else {
            speakIndonesian(
              `Absen masuk ${targetEmp.full_name} tercatat tepat waktu.`
            );
          }
        } else {
          speakIndonesian(
            "Terimakasih, Silahkan Pulang, Sampai Rumah Jangan Lupa Bikin Kopi"
          );
        }

        notify(
          "ok",
          entryType === "CLOCK_IN"
            ? lateInfo.isLate
              ? `Absen MASUK ${targetEmp.full_name} tercatat (TERLAMBAT ${lateInfo.lateMinutes} menit)!`
              : `Absen MASUK ${targetEmp.full_name} tercatat realtime!`
            : `Absen KELUAR ${targetEmp.full_name} tercatat realtime!`
        );

        if (navigator.onLine) {
          void syncOfflineQueue(nextQueue, true);
        }
      } finally {
        punchSubmitLockRef.current = false;
      }
    },
    [
      activeUser,
      allEntries,
      todayStr,
      attendanceGuard,
      cooldownHours,
      lateToleranceMinutes,
      qrInput,
      resolveEmployeeFromQrScan,
      officeQrCode,
      isKaryawanMode,
      isQrModeActiveForActiveUser,
      capturedSelfie,
      gpsCoords,
      geofence,
      targetLocation,
      faceStatus,
      lateRecords,
      deletedLateUuids,
      isAdminServer,
      syncOfflineQueue,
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
              const matchedEmp = resolveEmployeeFromQrScan(raw);
              notify(
                "ok",
                matchedEmp
                  ? `QR ${matchedEmp.full_name} terbaca — absen otomatis...`
                  : `QR terbaca (${raw}) — memproses absen otomatis...`
              );
              void submitAttendance(targetAct, raw, null, true, matchedEmp);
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
    const width = 420;
    const height = 420;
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
    ctx.fillRect(10, 10, width - 20, 24);
    ctx.fillStyle = "#34D399";
    ctx.font = "bold 10px monospace";
    ctx.fillText(
      `TIMEMARK VERIFIED • ${actionLabel} • ${faceTag} • ${radiusStatus}`,
      14,
      26
    );

    const boxH = 96;
    const boxY = height - boxH - 10;
    ctx.fillStyle = "rgba(11, 18, 32, 0.86)";
    ctx.fillRect(10, boxY, width - 20, boxH);

    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, boxY, width - 20, boxH);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(wibStamp, 16, boxY + 18);

    ctx.fillStyle = "#BAE6FD";
    ctx.font = "bold 10px sans-serif";
    ctx.fillText(userLabel, 16, boxY + 35);

    ctx.fillStyle = "#86EFAC";
    ctx.font = "10px monospace";
    ctx.fillText(
      `GPS: ${latVal}, ${lngVal} (${distVal}/${targetLocation.radius_meters}m)`,
      16,
      boxY + 52
    );

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "9.5px sans-serif";
    const devText = currentHpDevice.summary.slice(0, 56);
    ctx.fillText(`Device: ${devText}`, 16, boxY + 69);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "9.5px monospace";
    ctx.fillText(`QR: ${officeQrCode} • LatLng Verified`, 16, boxY + 85);

    const dataUrl = c.toDataURL("image/jpeg", 0.68);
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
    const matchedEmp = resolveEmployeeFromQrScan(codeClean);
    void submitAttendance(act, codeClean, null, true, matchedEmp);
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

  const verifyPrivilegedLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: serverMode, pin: pinEntry.trim() }),
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok || !data?.authenticated) {
        notify("err", data?.error || "Login " + serverMode + " gagal.");
        return;
      }
      localStorage.setItem(AUTH_SERVER_KEY, serverMode);
      setIsPrivilegedAuthed(true);
      setPinEntry("");
      notify("ok", "Login " + serverMode + " berhasil melalui server.");
    } catch {
      notify("err", "Server autentikasi tidak dapat dihubungi.");
    }
  };

  const summaryToday = useMemo(() => {
    const todayEntries = allEntries
      .filter((e) => getJakartaDateStr(e.punched_at) === todayStr)
      .sort(
        (a, b) =>
          new Date(b.punched_at).getTime() - new Date(a.punched_at).getTime()
      );

    const masukEntries: TimeEntry[] = [];
    const terlambatEntries: TimeEntry[] = [];
    const keluarEntries: TimeEntry[] = [];

    for (const item of todayEntries) {
      const emp = employees.find(
        (e) =>
          Number(e.id) === Number(item.employee_id) ||
          (item.emp_code &&
            e.emp_code.toUpperCase() === item.emp_code.toUpperCase())
      );
      if (item.entry_type === "CLOCK_IN") {
        masukEntries.push(item);
        const shift = getEmployeeShiftForIso(emp, item.punched_at);
        if (
          calcLateDetail(item.punched_at, shift.startTime, lateToleranceMinutes)
            .isLate
        ) {
          terlambatEntries.push(item);
        }
      } else if (item.entry_type === "CLOCK_OUT") {
        keluarEntries.push(item);
      }
    }

    return {
      masuk: masukEntries.length,
      terlambat: terlambatEntries.length,
      keluar: keluarEntries.length,
      masukEntries,
      terlambatEntries,
      keluarEntries,
    };
  }, [allEntries, todayStr, employees, lateToleranceMinutes]);

  const activeSummaryList = useMemo(() => {
    if (activeSummaryCategory === "MASUK") return summaryToday.masukEntries;
    if (activeSummaryCategory === "TERLAMBAT")
      return summaryToday.terlambatEntries;
    if (activeSummaryCategory === "KELUAR") return summaryToday.keluarEntries;
    return [];
  }, [activeSummaryCategory, summaryToday]);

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
      return (
        acc +
        calcLateDetail(item.punched_at, shift.startTime, lateToleranceMinutes)
          .lateMinutes
      );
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
    lateToleranceMinutes,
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

  const handleDownloadQrImage = async (
    qrImageUrl: string,
    fileName: string,
    label: string
  ) => {
    try {
      const res = await fetch(qrImageUrl, { cache: "no-store" });
      if (res.ok) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = fileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        notify("ok", `QR Code ${label} berhasil diunduh.`);
        return;
      }
    } catch {
      // Fallback ke direct link download
    }
    const a = document.createElement("a");
    a.href = qrImageUrl;
    a.download = fileName;
    a.target = "_blank";
    a.click();
    notify("ok", `Mengunduh QR Code ${label}...`);
  };

  const openEmployeeQrModal = (emp: Employee) => {
    const payloadText = buildEmployeeQrPayload(emp);
    const safeCode = emp.emp_code.replace(/[^A-Za-z0-9._-]/g, "_");
    setQrModalState({
      title: `QR Code Anggota: ${emp.full_name}`,
      subtitle: `${emp.emp_code} • PIN: ${emp.pin_code || "-"} • Shift: ${
        emp.shift_start_time || "07.00"
      }`,
      payloadText,
      qrImageUrl: buildQrCodeImageUrl(payloadText, 300),
      fileName: `QR_${safeCode}_PIN_${emp.pin_code || "0000"}.png`,
      emp,
    });
  };

  const openOfficeQrModal = () => {
    const cleanQr = officeQrCode.trim().toUpperCase() || "ABSENSI-KANTOR-MPI-BTG";
    setQrModalState({
      title: `QR Code Resmi Kantor: ${cleanQr}`,
      subtitle: `Radius Lock: ${targetLocation.radius_meters}m • Realtime Server Admin`,
      payloadText: cleanQr,
      qrImageUrl: buildQrCodeImageUrl(cleanQr, 300),
      fileName: `QR_KANTOR_${cleanQr.replace(/[^A-Za-z0-9._-]/g, "_")}.png`,
    });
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
        calcLateDetail(
          g.inEntry.punched_at,
          g.shiftInfo.startTime,
          lateToleranceMinutes
        ).lateMinutes
      );
    }, 0);

    setInspectionMode(format);
    setInspectionNote(
      `Inspeksi ${format} [${reportFilter} • ${meta.memberName}]: ${grouped.length} rekap terpisah (${entriesToUse.length} scan) • Total telat (>${lateToleranceMinutes} mnt): ${totalLateMins} menit • Data permanen tersimpan.`
    );
    notify(
      "ok",
      `Inspeksi ${format} ${reportFilter} untuk ${meta.memberName} selesai.`
    );
  };

  const downloadPermanentCsvArchive = () => {
    if (isKaryawanMode) return;
    persistPermanentEntriesAndCsv(allEntries, deletedEntryUuids);
    const savedCsv =
      (typeof window !== "undefined" &&
        localStorage.getItem(PERMANENT_CSV_ARCHIVE_KEY)) ||
      "";
    const blob = new Blob([savedCsv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ARSIP_PERMANEN_ABSENSI_${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(
      "ok",
      `Arsip CSV permanen (${allEntries.length} catatan) disimpan & diunduh.`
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
          ? calcLateDetail(
              g.inEntry.punched_at,
              g.shiftInfo.startTime,
              lateToleranceMinutes
            )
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
      persistPermanentEntriesAndCsv(allEntries, deletedEntryUuids);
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
          ? calcLateDetail(
              g.inEntry.punched_at,
              g.shiftInfo.startTime,
              lateToleranceMinutes
            )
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

    const updatedServer = serverEntries.map((x) =>
      x.client_uuid === editingUuid
        ? { ...x, entry_type: editType, punched_at: nextIso, notes: editNotes }
        : x
    );
    setServerEntries(updatedServer);
    persistPermanentEntriesAndCsv(updatedServer, deletedEntryUuids);

    setOfflineQueue((prev) => {
      const next = prev.map((x) =>
        x.client_uuid === editingUuid
          ? { ...x, entry_type: editType, punched_at: nextIso, notes: editNotes }
          : x
      );
      localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
      return next;
    });

    broadcastLiveSync({
      entries: updatedServer.filter((x) => x.client_uuid === editingUuid),
      triggerRefresh: true,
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

  const removeEntry = async (item: TimeEntry, silent = false) => {
    if (isKaryawanMode) return;
    const nextDeletedEntries = Array.from(
      new Set([...deletedEntryUuids, item.client_uuid])
    );
    setDeletedEntryUuids(nextDeletedEntries);
    saveDeletedEntryUuids(nextDeletedEntries);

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
    persistPermanentEntriesAndCsv(nextServer, nextDeletedEntries);

    let nextLate = lateRecords;
    let nextDeletedLate = deletedLateUuids;
    if (item.entry_type === "CLOCK_IN") {
      nextDeletedLate = Array.from(
        new Set([...deletedLateUuids, item.client_uuid])
      );
      nextLate = lateRecords.filter((r) => r.client_uuid !== item.client_uuid);
      setDeletedLateUuids(nextDeletedLate);
      setLateRecords(nextLate);
      saveLateRecordsStore(currentMonthKey, nextLate, nextDeletedLate);
    }

    broadcastLiveSync({
      deletedEntryUuids: nextDeletedEntries,
      lateLogState: {
        month_key: currentMonthKey,
        records: nextLate,
        deletedUuids: nextDeletedLate,
      },
      triggerRefresh: true,
    });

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
    if (!silent) {
      notify(
        "ok",
        `Data absen ${
          item.full_name || ""
        } dihapus — tombol absen karyawan langsung aktif (ON) kembali.`
      );
    }
  };

  const removeSummaryCategoryEntries = async (
    category: "MASUK" | "TERLAMBAT" | "KELUAR"
  ) => {
    if (isKaryawanMode) return;
    const targets =
      category === "MASUK"
        ? summaryToday.masukEntries
        : category === "TERLAMBAT"
        ? summaryToday.terlambatEntries
        : summaryToday.keluarEntries;

    if (targets.length === 0) return;

    const targetUuids = new Set(targets.map((t) => t.client_uuid));
    const nextDeletedEntries = Array.from(
      new Set([...deletedEntryUuids, ...Array.from(targetUuids)])
    );
    setDeletedEntryUuids(nextDeletedEntries);
    saveDeletedEntryUuids(nextDeletedEntries);

    const nextServer = serverEntries.filter(
      (x) => !targetUuids.has(x.client_uuid)
    );
    const nextQueue = offlineQueue.filter(
      (x) => !targetUuids.has(x.client_uuid)
    );

    setServerEntries(nextServer);
    setOfflineQueue(nextQueue);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(nextQueue));
    persistPermanentEntriesAndCsv(nextServer, nextDeletedEntries);

    let nextLate = lateRecords;
    let nextDeletedLate = deletedLateUuids;
    if (category === "MASUK" || category === "TERLAMBAT") {
      nextDeletedLate = Array.from(
        new Set([...deletedLateUuids, ...Array.from(targetUuids)])
      );
      nextLate = lateRecords.filter((r) => !targetUuids.has(r.client_uuid));
      setDeletedLateUuids(nextDeletedLate);
      setLateRecords(nextLate);
      saveLateRecordsStore(currentMonthKey, nextLate, nextDeletedLate);
    }

    broadcastLiveSync({
      deletedEntryUuids: nextDeletedEntries,
      lateLogState: {
        month_key: currentMonthKey,
        records: nextLate,
        deletedUuids: nextDeletedLate,
      },
      triggerRefresh: true,
    });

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
      for (const item of targets) {
        try {
          await fetch("/api/absen", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "DELETE_ENTRY",
              payload: { id: item.id, client_uuid: item.client_uuid },
            }),
            cache: "no-store",
          });
        } catch {
          // Lanjutkan penghapusan item berikutnya
        }
      }
      void refreshServer(true);
    }

    notify(
      "ok",
      `${targets.length} data absen ${category} hari ini dihapus — tombol absen karyawan aktif kembali.`
    );
  };

  const beginEditEmployeeCard = (emp: Employee) => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat mengubah data & kode jadwal P, S, M, P/M, OFF."
      );
      return;
    }
    const codeUpper = String(emp.emp_code || "").trim().toUpperCase();
    const defCode = shiftTimeToCode(emp.shift_start_time);
    const wk = resolveAuthoritativeWeeklySchedule({
      empCode: codeUpper,
      manualLock: manualWeeklyLockRef.current[codeUpper],
      localMapSchedule: loadWeeklySchedulesMap()[codeUpper],
      incomingSchedule: emp.weekly_schedule,
      fallbackCode: defCode,
    });
    const hasPM = DAYS_OF_WEEK.some((d) => wk[d] === "P/M");
    const todayCode = wk[getJakartaDayKey(syncedIsoNow)] || wk.Senin || defCode;
    const currentPin =
      (pinRegistryMap[codeUpper] !== undefined
        ? String(pinRegistryMap[codeUpper]).trim()
        : "") || String(emp.pin_code ?? "").trim();

    setEmpForm({
      id: Number(emp.id) || 0,
      emp_code: codeUpper,
      full_name: emp.full_name,
      role: emp.role,
      department: emp.department || "Security Dormitory Batang",
      pin_code: currentPin,
      shift_start_time:
        hasPM || todayCode === "P/M" ? "P/M" : shiftCodeToStartTime(todayCode),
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
      `Mode edit Admin aktif untuk ${emp.full_name}. Ubah kode P, S, M, P/M, OFF atau PIN lalu klik Simpan.`
    );
  };

  const saveEmployee = async () => {
    if (!isAdminServer) {
      notify(
        "err",
        "Akses ditolak: hanya Admin yang dapat mengubah jadwal keberangkatan (P, S, M, P/M, OFF) dan data karyawan."
      );
      return;
    }

    if (!empForm.emp_code.trim() || !empForm.full_name.trim()) {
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
        : shiftCodeToStartTime(todayCode);

    const editTimestamp = Date.now();
    manualWeeklyLockRef.current[cleanCode] = { ...cleanedWeekly };
    markWeeklyScheduleUpdated(cleanCode, editTimestamp);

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

    const payload: Employee = {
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
                  shift_start_time: payload.shift_start_time,
                  weekly_schedule: { ...cleanedWeekly },
                }
              : e
          )
        : [...employees, payload],
      weeklyMap,
      loadDeviceRegistry(),
      nextQrMap,
      nextPinMap,
      manualWeeklyLockRef.current
    );

    setEmployees(nextEmployeesList);
    setSelectedQrEmpId(String(resolvedId));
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
      scheduleUpdatedAt: { [cleanCode]: editTimestamp },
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
              `Jadwal & data ${payload.full_name} (${cleanCode}) tersimpan realtime di dasbor Admin & Karyawan!`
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
      `Jadwal & data ${payload.full_name} (${cleanCode}) • PIN [${cleanPin}] langsung tampil realtime di Admin & Karyawan.`
    );
  };

  const deleteEmployee = async (emp: Employee) => {
    if (!isAdminServer) {
      notify("err", "Akses ditolak: hanya Admin yang dapat menghapus anggota.");
      return;
    }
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

  const qrUrl = buildQrCodeImageUrl(officeQrCode, 220);

  const selectedQrEmployee = useMemo(() => {
    return (
      staffList.find(
        (s) =>
          String(s.id) === selectedQrEmpId ||
          s.emp_code.toUpperCase() === selectedQrEmpId.toUpperCase()
      ) || staffList[0]
    );
  }, [staffList, selectedQrEmpId]);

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
      <div className="fast-login-screen fast-login-admin min-h-screen flex flex-col items-center justify-center p-4 py-8">
        <div className="fast-login-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={APP_LOGO_SRC} alt="Fast Absensi Pro" />
          <h1>Fast Absensi Pro</h1>
          <p>ENGINE V.1.0.2.25.04.97</p>
        </div>
        <form
          onSubmit={verifyPrivilegedLogin}
          className="fast-login-card fast-login-card-admin max-w-md w-full rounded-3xl p-5 sm:p-6 shadow space-y-4 border"
        >
          <div className="fast-login-tabs" role="tablist" aria-label="Pilih server login">
            <button type="button" role="tab" aria-selected="false" className="fast-login-tab" onClick={() => { localStorage.removeItem(DEVICE_LOCK_KEY); localStorage.removeItem(AUTH_SERVER_KEY); localStorage.removeItem(STAFF_SESSION_KEY); setIsDeviceLockedKaryawan(false); setIsStaffLoggedIn(false); setIsPrivilegedAuthed(false); setServerMode("KARYAWAN"); setPinEntry(""); setStaffLoginCode(""); setStaffLoginPin(""); }}>♙ KARYAWAN</button>
            <button type="button" role="tab" aria-selected="true" className="fast-login-tab active">♛ ADMIN 4K</button>
          </div>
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
              isManagerServer ? "Masukkan PIN Manager" : "Masukkan PIN Admin"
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

          <div className="grid grid-cols-1 gap-1.5 pt-2 border-t border-amber-400/20">
            <button
              type="button"
              onClick={() => {
                setServerMode(isManagerServer ? "ADMIN" : "MANAGER");
                setPinEntry("");
              }}
              className="fast-login-secondary-button"
            >
              {isManagerServer ? "Ke Server Admin" : "Ke Server Manager"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (isKaryawanMode && !isStaffLoggedIn) {
    return (
      <div className="fast-login-screen fast-login-employee min-h-screen flex flex-col items-center justify-center p-4 py-8">
        <div className="fast-login-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={APP_LOGO_SRC} alt="Fast Absensi Pro" />
          <h1>Fast Absensi Pro</h1>
          <p>ENGINE V.1.0.2.25.04.97</p>
        </div>
        <form
          onSubmit={handleStaffMemberLogin}
          className="fast-login-card fast-login-card-employee max-w-md w-full rounded-3xl p-5 sm:p-6 shadow space-y-4 border"
        >
          <div className="fast-login-tabs" role="tablist" aria-label="Pilih server login">
            <button type="button" role="tab" aria-selected="true" className="fast-login-tab active">♙ KARYAWAN</button>
            <button type="button" role="tab" aria-selected="false" className="fast-login-tab" onClick={() => { localStorage.removeItem(DEVICE_LOCK_KEY); localStorage.removeItem(AUTH_SERVER_KEY); localStorage.removeItem(STAFF_SESSION_KEY); setIsDeviceLockedKaryawan(false); setIsStaffLoggedIn(false); setIsPrivilegedAuthed(false); setServerMode("ADMIN"); setStaffLoginCode(""); setStaffLoginPin(""); setPinEntry(""); }}>♛ ADMIN 4K</button>
          </div>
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
              <div>
                <h1 className="text-xs font-extrabold uppercase text-slate-900">
                  Login Anggota Karyawan
                </h1>
                <p className="text-[10px] text-slate-500">
                  Server Khusus Karyawan • Terpisah Per Akun
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-extrabold">
              KARYAWAN
            </span>
          </div>

          <div className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg">
            {indonesiaClockWIB}
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[10px] text-slate-600">
            <span className="font-bold text-slate-800 block">
              Sistem Perangkat HP Terdeteksi:
            </span>
            <span className="font-mono">{currentHpDevice.summary}</span>
          </div>

          {toast && (
            <div
              className={`px-3 py-2 rounded-lg text-white text-xs font-bold ${
                toast.type === "err"
                  ? "bg-rose-600"
                  : toast.type === "warn"
                  ? "bg-amber-600"
                  : "bg-emerald-600"
              }`}
            >
              {toast.text}
            </div>
          )}

          <div className="space-y-2">
            <label className="block">
              <span className="text-[10px] font-bold text-slate-600">
                ID Karyawan atau Nama Lengkap
              </span>
              <input
                type="text"
                placeholder="Contoh: AP-SCRTY-MPI.22112026.0001"
                value={staffLoginCode}
                onChange={(e) => setStaffLoginCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono uppercase"
              />
            </label>

            <label className="block">
              <span className="text-[10px] font-bold text-slate-600">
                Kode PIN (Dibuat Admin)
              </span>
              <input
                type="password"
                inputMode="numeric"
                placeholder="Masukkan PIN akun Anda"
                value={staffLoginPin}
                onChange={(e) => setStaffLoginPin(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-center tracking-widest"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={isLoggingInStaff}
            className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-extrabold"
          >
            {isLoggingInStaff ? "Memverifikasi Akun..." : "Masuk ke Akun Saya"}
          </button>

          <button
            type="button"
            onClick={triggerGoogleAppDownloadInstall}
            className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5"
          >
            <span>⬇ Unduh & Instal Aplikasi ke HP (Google PWA)</span>
          </button>

          {installGuideOpen && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-[10px] text-emerald-900 space-y-1">
              <p className="font-bold">Cara Pasang Aplikasi di HP Android / iOS:</p>
              <p>
                1. Buka halaman ini di <b>Google Chrome</b> (Android) atau{" "}
                <b>Safari</b> (iPhone).
              </p>
              <p>
                2. Ketuk menu titik tiga (⋮) di kanan atas Chrome → pilih{" "}
                <b>&ldquo;Instal aplikasi&rdquo;</b> atau{" "}
                <b>&ldquo;Tambahkan ke Layar Utama&rdquo;</b>.
              </p>
              <p>
                3. Ikon aplikasi langsung terpasang di HP untuk login & absen
                harian.
              </p>
            </div>
          )}

          <p className="text-[10px] text-slate-400 text-center">
            Login Karyawan menggunakan ID dan PIN masing-masing. Anda dapat
            berpindah ke tab Admin 4K kapan saja sesuai hak akses akun.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className={`fast-dashboard-screen ${isKaryawanMode ? "fast-dashboard-employee" : "fast-dashboard-admin"} min-h-screen pb-20`}>
      <div className={`${isKaryawanMode ? "max-w-xl" : "max-w-2xl"} mx-auto px-3 sm:px-4 pt-4 space-y-4`}>
        {toast && (
          <div
            className={`fixed top-3 right-3 z-50 px-3.5 py-2 rounded-lg shadow-lg text-xs font-bold text-white ${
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

        {/* HEADER UTAMA */}
        <header className="bg-white rounded-xl p-3.5 shadow-sm border border-slate-200/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={customCompanyLogo || APP_LOGO_SRC}
                alt="Logo Aplikasi Absensi"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                className="w-10 h-10 rounded-xl object-contain border border-slate-200 bg-slate-50 shrink-0"
              />
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Absensi Karyawan
                  </h1>
                  <span
                    className={`px-2 py-0.5 rounded text-[9px] font-extrabold ${
                      isKaryawanMode
                        ? "bg-sky-100 text-sky-800"
                        : isManagerServer
                        ? "bg-amber-100 text-amber-800"
                        : "bg-indigo-100 text-indigo-800"
                    }`}
                  >
                    {isKaryawanMode ? "SERVER KARYAWAN" : `SERVER ${serverMode}`}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-emerald-700">
                  {indonesiaClockWIB}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={customCompanyLogo || murindaLogoSrc}
                alt="Logo Perusahaan"
                onError={() => {
                  if (murindaLogoSrc === MURINDA_EMBEDDED_LOGO_SRC) {
                    setMurindaLogoSrc(MURINDA_PNG_SRC);
                  } else if (murindaLogoSrc === MURINDA_PNG_SRC) {
                    setMurindaLogoSrc(MURINDA_PNG_FALLBACK_SRC);
                  }
                }}
                className="h-7 sm:h-8 w-auto object-contain rounded border border-slate-200 bg-white px-1 py-0.5"
              />

              {isAdminServer && (
                <div className="flex items-center gap-1">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp,image/*"
                    onChange={handleCompanyLogoFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingLogo}
                    onClick={() => logoInputRef.current?.click()}
                    title="Khusus Admin: Unggah logo perusahaan (PNG / JPG)"
                    className="px-2 py-1 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[10px] font-bold disabled:opacity-50"
                  >
                    {isUploadingLogo ? "..." : "Ganti Logo"}
                  </button>
                  {customCompanyLogo && (
                    <button
                      type="button"
                      disabled={isUploadingLogo}
                      onClick={handleDeleteCompanyLogo}
                      title="Khusus Admin: Hapus logo kustom"
                      className="px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold disabled:opacity-50"
                    >
                      Hapus Logo
                    </button>
                  )}
                </div>
              )}

              <span
                className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                  isOnline
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {isOnline ? "● Online" : "● Offline"}
              </span>

              {!isKaryawanMode && (
                <span
                  className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                    dbConnected
                      ? "bg-indigo-50 text-indigo-700"
                      : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {dbConnected ? "DB Terhubung" : "DB Offline"}
                </span>
              )}

              <button
                type="button"
                onClick={triggerGoogleAppDownloadInstall}
                className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
              >
                ⬇ Unduh App HP
              </button>

              <button
                type="button"
                onClick={() => refreshServer(false)}
                disabled={isSyncing}
                className="px-2.5 py-1 rounded-md bg-slate-900 text-white text-[10px] font-bold disabled:opacity-50"
              >
                {isSyncing ? "..." : "↻ Sync"}
              </button>

              {isKaryawanMode && (
                <button
                  type="button"
                  onClick={handleStaffMemberLogout}
                  className="px-2 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold"
                >
                  Ganti Akun
                </button>
              )}
            </div>
          </div>

          {installGuideOpen && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-[10px] text-emerald-900 flex flex-wrap items-center justify-between gap-2">
              <span>
                <b>Unduh Aplikasi ke HP:</b> Buka di <b>Google Chrome</b> → ketuk
                menu <b>⋮</b> → pilih <b>Instal aplikasi / Tambahkan ke Layar
                Utama</b>.
              </span>
              <button
                type="button"
                onClick={() => setInstallGuideOpen(false)}
                className="px-2 py-0.5 rounded bg-emerald-200 text-emerald-900 font-bold"
              >
                Tutup
              </button>
            </div>
          )}

          {/* BAR AKSES & IDENTITAS AKUN AKTIF */}
          {!isKaryawanMode ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    void fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
                    localStorage.removeItem(AUTH_SERVER_KEY);
                    setIsPrivilegedAuthed(false);
                    setServerMode("ADMIN");
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                    serverMode === "ADMIN"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Server Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
                    localStorage.removeItem(AUTH_SERVER_KEY);
                    setIsPrivilegedAuthed(false);
                    setServerMode("MANAGER");
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                    serverMode === "MANAGER"
                      ? "bg-amber-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Server Manager
                </button>
                <button
                  type="button"
                  onClick={lockDeviceToKaryawan}
                  className="px-2.5 py-1 rounded-md bg-sky-100 text-sky-800 text-[11px] font-bold"
                >
                  Kunci Link Karyawan
                </button>
              </div>
              <span className="text-[11px] font-semibold text-slate-500">
                Akun: <b className="text-slate-800">{activeUser?.full_name}</b>
              </span>
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="space-y-0.5">
                <span className="text-slate-600 block">
                  Akun Login:{" "}
                  <b className="text-slate-900">{activeUser?.full_name}</b> (
                  <span className="font-mono">{activeUser?.emp_code}</span>) •
                  Jadwal Hari Ini:{" "}
                  <b className="text-indigo-700">
                    ({activeUserTodayShift.code}){" "}
                    {activeUserTodayShift.rangeLabel}
                  </b>
                </span>
                <span className="text-[10px] font-mono text-slate-500 block">
                  Perangkat HP: {currentHpDevice.summary}
                </span>
              </div>
              <span
                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                  isQrModeActiveForActiveUser
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                Mode QR: {isQrModeActiveForActiveUser ? "AKTIF" : "NONAKTIF"}
              </span>
            </div>
          )}
        </header>

        {/* NOTIFIKASI AKTIVASI / NONAKTIF MODE QR DARI ADMIN KE KARYAWAN */}
        {isKaryawanMode &&
          activeUserQrNotification &&
          dismissedQrBannerKey !== activeUserQrNotification && (
            <div
              className={`rounded-xl p-3 shadow-sm border flex items-start justify-between gap-2 ${
                isQrModeActiveForActiveUser
                  ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                  : "bg-amber-50 border-amber-300 text-amber-900"
              }`}
            >
              <div className="text-[11px] leading-snug">
                <span className="font-extrabold uppercase block">
                  {isQrModeActiveForActiveUser
                    ? "Pemberitahuan Admin: Absen QR Code AKTIF"
                    : "Pemberitahuan Admin: Absen QR Code NONAKTIF"}
                </span>
                <span>{activeUserQrNotification}</span>
              </div>
              <button
                type="button"
                onClick={() => setDismissedQrBannerKey(activeUserQrNotification)}
                className="px-2 py-1 rounded bg-white/80 text-[10px] font-bold border border-slate-300 shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

        {/* BANNER PERINGATAN KETERLAMBATAN OTOMATIS HILANG 5 DETIK */}
        {activeLateBanner && (
          <div className="rounded-xl bg-rose-600 text-white p-3.5 shadow-md border border-rose-700 flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-white text-rose-700 text-[10px] font-extrabold uppercase">
                  Terlambat {activeLateBanner.lateMinutes} Menit
                </span>
                <span className="text-xs font-extrabold">
                  {activeLateBanner.employeeName} ({activeLateBanner.empCode})
                </span>
              </div>
              <p className="text-[11px] text-rose-100">
                Scan Masuk: <b>{activeLateBanner.punchedTime} WIB</b> • Jadwal
                Shift: <b>{activeLateBanner.shiftLabel}</b>
              </p>
              <p className="text-[10px] text-rose-200">
                {activeLateBanner.statusNote} • Notifikasi menutup otomatis
                dalam 5 detik.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveLateBanner(null)}
              className="px-2.5 py-1 rounded bg-rose-800 hover:bg-rose-900 text-white text-[10px] font-bold shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {/* 1. ABSEN MASUK & ABSEN KELUAR (FOTO SELFIE 1-KLIK + QR CADANGAN SAAT ERROR) */}
        <section className="bg-white rounded-xl p-4 shadow-sm border border-slate-200/80 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              1. Absen Masuk & Absen Keluar
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={requestCurrentGps}
                className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold"
              >
                Perbarui GPS
              </button>
            </div>
          </div>

          {/* KARTU JADWAL MINGGUAN HARI INI & SEMINGGU UNTUK KARYAWAN */}
          {isKaryawanMode && (
            <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-3 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-1">
                <span className="text-[10px] font-extrabold uppercase text-indigo-900">
                  Jadwal Keberangkatan Anda (Realtime Admin)
                </span>
                <span className="px-2 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-bold">
                  Hari Ini ({getJakartaDayKey(syncedIsoNow)}):{" "}
                  {activeUserTodayShift.code} •{" "}
                  {activeUserTodayShift.rangeLabel}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center">
                {DAYS_OF_WEEK.map((day) => {
                  const code = activeUserWeeklySchedule[day] || "P";
                  const preset = SHIFT_PRESETS[code] || SHIFT_PRESETS.P;
                  const isToday = getJakartaDayKey(syncedIsoNow) === day;
                  return (
                    <div
                      key={day}
                      className={`rounded-lg p-1.5 border ${
                        isToday
                          ? "ring-2 ring-indigo-500 bg-white border-indigo-400"
                          : "bg-white/90 border-slate-200"
                      }`}
                    >
                      <span className="block text-[9px] font-bold text-slate-500">
                        {day.slice(0, 3)}
                      </span>
                      <span
                        className={`mt-0.5 inline-block px-1.5 py-0.5 rounded text-[10px] font-extrabold ${preset.badgeClass}`}
                      >
                        {code}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TOMBOL UTAMA 1-KLIK LANGSUNG FOTO SELFIE & ABSEN OTOMATIS */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isActionLocked("CLOCK_IN")}
              onClick={() => openSelfieCamera("CLOCK_IN")}
              className="py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs sm:text-sm shadow-sm flex flex-col items-center justify-center gap-0.5"
            >
              <span>
                {attendanceGuard.hasClockInToday
                  ? "✓ Sudah Absen Masuk"
                  : "📷 Absen Masuk"}
              </span>
              {!attendanceGuard.hasClockInToday && (
                <span className="text-[9px] font-semibold text-emerald-100">
                  Klik → Foto Selfie Langsung
                </span>
              )}
            </button>
            <button
              type="button"
              disabled={isActionLocked("CLOCK_OUT")}
              onClick={() => openSelfieCamera("CLOCK_OUT")}
              className="py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs sm:text-sm shadow-sm flex flex-col items-center justify-center gap-0.5"
            >
              <span>
                {attendanceGuard.hasClockOutToday
                  ? "✓ Sudah Absen Keluar"
                  : "📷 Absen Keluar"}
              </span>
              {!attendanceGuard.hasClockOutToday && (
                <span className="text-[9px] font-semibold text-rose-100">
                  Klik → Foto Selfie Langsung
                </span>
              )}
            </button>
          </div>

          {attendanceGuard.inCooldown && (
            <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-semibold">
              Menunggu jeda {cooldownHours} jam sejak absen terakhir (sisa{" "}
              <b>{attendanceGuard.remainingText}</b>).
            </div>
          )}

          {/* STATUS GPS & LOKASI */}
          <div
            className={`px-3 py-2 rounded-lg text-[11px] font-semibold ${
              !geofence
                ? "bg-slate-100 text-slate-600"
                : geofence.inside
                ? "bg-emerald-50 text-emerald-700"
                : "bg-rose-50 text-rose-700"
            }`}
          >
            {geofenceLabel}
          </div>

          {/* PANEL KAMERA SELFIE 1-KLIK */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-slate-700">
                Verifikasi Foto Selfie ({selectedAction === "CLOCK_OUT" ? "KELUAR" : "MASUK"})
              </span>
              <span
                className={`text-[10px] font-bold ${
                  faceStatus === "no_face"
                    ? "text-rose-600"
                    : faceStatus === "detected"
                    ? "text-emerald-700"
                    : "text-slate-500"
                }`}
              >
                {faceText}
              </span>
            </div>

            {selfieCameraOn && (
              <div className="space-y-2">
                <video
                  ref={selfieVideoRef}
                  playsInline
                  muted
                  className="w-full max-h-56 object-cover rounded-lg bg-black scale-x-[-1]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={takeSelfiePhoto}
                    className={`flex-1 py-2.5 rounded-lg text-white text-xs font-extrabold shadow ${
                      selectedAction === "CLOCK_OUT"
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-600 hover:bg-emerald-700"
                    }`}
                  >
                    📸 Ambil Foto & Kirim Absen{" "}
                    {selectedAction === "CLOCK_OUT" ? "KELUAR" : "MASUK"}
                  </button>
                  <button
                    type="button"
                    onClick={stopSelfieCam}
                    className="px-3 py-2 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {capturedSelfie && !selfieCameraOn && (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={capturedSelfie}
                  alt="Selfie Terverifikasi"
                  className="w-16 h-16 rounded-lg object-cover border border-emerald-400"
                />
                <div className="text-[11px] text-emerald-700 font-bold">
                  ✓ Foto selfie + TimeMark lokasi berhasil diproses.
                </div>
              </div>
            )}

            <canvas ref={selfieCanvasRef} className="hidden" />
          </div>

          {/* PANEL ABSEN QR CODE (KHUSUS SAAT TERJADI ERROR FOTO SELFIE & AKTIF DARI ADMIN) */}
          <div
            className={`rounded-xl border p-3 space-y-2 ${
              selfieErrorOccurred
                ? "border-amber-400 bg-amber-50/70"
                : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <span className="text-[11px] font-extrabold text-slate-800 block">
                  Absen QR Code (Cadangan Saat Error Foto Selfie)
                </span>
                <span className="text-[10px] text-slate-500">
                  {isKaryawanMode
                    ? isQrModeActiveForActiveUser
                      ? "Status QR Anda: AKTIF oleh Admin (siap dipakai jika foto selfie error)."
                      : "Status QR Anda: NONAKTIF (izin dulu ke Admin agar diaktifkan saat error selfie)."
                    : "Admin dapat langsung scan QR anggota/kantor secara realtime."}
                </span>
              </div>
              {isKaryawanMode && (
                <span
                  className={`px-2 py-0.5 rounded text-[9px] font-extrabold ${
                    isQrModeActiveForActiveUser
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-rose-100 text-rose-800 border border-rose-300"
                  }`}
                >
                  {isQrModeActiveForActiveUser ? "QR AKTIF" : "QR NONAKTIF"}
                </span>
              )}
            </div>

            {selfieErrorOccurred && selfieErrorMessage && (
              <div className="px-2.5 py-1.5 rounded-lg bg-rose-100 border border-rose-300 text-[10px] font-bold text-rose-800">
                {selfieErrorMessage}
              </div>
            )}

            {isKaryawanMode && !isQrModeActiveForActiveUser ? (
              <div className="rounded-lg bg-slate-100 border border-slate-200 px-3 py-2 text-[10px] text-slate-600">
                Tombol scan QR terkunci karena mode QR Code untuk akun{" "}
                <b>{activeUser?.full_name}</b> sedang <b>NONAKTIF</b>. Hubungi
                Admin untuk mengaktifkan mode QR jika kamera selfie HP Anda
                sedang error.
              </div>
            ) : (
              <>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder={`Scan / ketik kode QR (${officeQrCode})`}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono uppercase bg-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      qrCameraOn ? stopQrCam() : startScannerCamera(selectedAction)
                    }
                    className="px-3 py-2 rounded-lg bg-slate-800 text-white text-xs font-bold shrink-0"
                  >
                    {qrCameraOn ? "Tutup Cam" : "Scan QR"}
                  </button>
                </div>

                {qrCameraOn && (
                  <video
                    ref={qrVideoRef}
                    playsInline
                    muted
                    className="w-full max-h-44 object-cover rounded-lg bg-black"
                  />
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isActionLocked("CLOCK_IN")}
                    onClick={() => handleQrFallbackSubmit("CLOCK_IN")}
                    className="py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 text-emerald-800 border border-emerald-300 text-[11px] font-extrabold"
                  >
                    Masuk via QR
                  </button>
                  <button
                    type="button"
                    disabled={isActionLocked("CLOCK_OUT")}
                    onClick={() => handleQrFallbackSubmit("CLOCK_OUT")}
                    className="py-2 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-800 border border-rose-300 text-[11px] font-extrabold"
                  >
                    Keluar via QR
                  </button>
                </div>
              </>
            )}
          </div>

          {myRecentEntries.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Riwayat Terakhir ({activeUser?.full_name})
              </p>
              {myRecentEntries.map((item) => (
                <div
                  key={item.client_uuid}
                  className="flex items-center justify-between text-[11px] bg-slate-50 px-2.5 py-1.5 rounded-lg"
                >
                  <span
                    className={`font-bold ${
                      item.entry_type === "CLOCK_OUT"
                        ? "text-rose-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {item.entry_type === "CLOCK_OUT" ? "KELUAR" : "MASUK"} •{" "}
                    {getJakartaDateStr(item.punched_at)}
                  </span>
                  <span className="font-mono text-slate-600">
                    {formatTimeWIB(item.punched_at)} WIB
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 2. PENILAIAN KARYAWAN BULANAN (DI BAWAH ABSEN MASUK & KELUAR) */}
        <section className="bg-white rounded-xl p-4 shadow-sm border border-slate-200/80 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                2. Penilaian Disiplin Karyawan (30 Hari / 1 Bulan)
              </h2>
              <p className="text-[10px] text-slate-500">
                Ranking otomatis dari rekap waktu scan masuk karyawan (skor
                0–100 & total menit keterlambatan)
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-extrabold">
              Evaluasi 1 Bulan Berjalan
            </span>
          </div>

          {/* KARTU SOROTAN: PALING RAJIN VS PALING MALAS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase text-emerald-800">
                  🏆 Karyawan Paling Rajin
                </span>
                {mostDiligentEmployee && (
                  <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold">
                    Skor {mostDiligentEmployee.score}/100
                  </span>
                )}
              </div>
              {mostDiligentEmployee ? (
                <>
                  <p className="text-xs font-extrabold text-slate-900">
                    {mostDiligentEmployee.emp.full_name}
                  </p>
                  <p className="text-[10px] font-mono text-slate-600">
                    {mostDiligentEmployee.emp.emp_code}
                  </p>
                  <p className="text-[10px] text-emerald-800 font-semibold">
                    Hadir {mostDiligentEmployee.clockInCount}x • Tepat Waktu{" "}
                    {mostDiligentEmployee.onTimeCount}x • Total Telat{" "}
                    {mostDiligentEmployee.totalLateMinutes} mnt • Rata-rata Scan{" "}
                    {mostDiligentEmployee.avgArrivalWib}
                  </p>
                </>
              ) : (
                <p className="text-[10px] text-slate-500">
                  Belum ada data absensi.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase text-rose-800">
                  ⚠️ Paling Sering Terlambat (Malas)
                </span>
                {mostLazyEmployee && (
                  <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold">
                    Skor {mostLazyEmployee.score}/100
                  </span>
                )}
              </div>
              {mostLazyEmployee ? (
                <>
                  <p className="text-xs font-extrabold text-slate-900">
                    {mostLazyEmployee.emp.full_name}
                  </p>
                  <p className="text-[10px] font-mono text-slate-600">
                    {mostLazyEmployee.emp.emp_code}
                  </p>
                  <p className="text-[10px] text-rose-800 font-semibold">
                    Telat {mostLazyEmployee.lateCount}x (Total{" "}
                    {mostLazyEmployee.totalLateMinutes} mnt) • Hadir{" "}
                    {mostLazyEmployee.clockInCount}x • Rata-rata Scan{" "}
                    {mostLazyEmployee.avgArrivalWib}
                  </p>
                </>
              ) : (
                <p className="text-[10px] text-slate-500">
                  Belum ada data absensi.
                </p>
              )}
            </div>
          </div>

          {/* TABEL RANKING PENILAIAN PER KARYAWAN */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white text-left">
                  <th className="py-2 px-2.5">Rank</th>
                  <th className="py-2 px-2.5">Nama Karyawan</th>
                  <th className="py-2 px-2.5 text-center">Hadir</th>
                  <th className="py-2 px-2.5 text-center">Telat</th>
                  <th className="py-2 px-2.5 text-center">Rata Scan</th>
                  <th className="py-2 px-2.5 text-center">Skor 1 Bln</th>
                  <th className="py-2 px-2.5 text-right">Predikat</th>
                </tr>
              </thead>
              <tbody>
                {monthlyScoresRanking.map((m, idx) => {
                  const isTop =
                    mostDiligentEmployee?.emp.emp_code === m.emp.emp_code;
                  const isBottom =
                    mostLazyEmployee?.emp.emp_code === m.emp.emp_code &&
                    m.totalLateMinutes > 0;
                  return (
                    <tr
                      key={m.emp.emp_code}
                      className="border-t border-slate-200 hover:bg-slate-50"
                    >
                      <td className="py-2 px-2.5 font-extrabold text-slate-700">
                        #{idx + 1}
                      </td>
                      <td className="py-2 px-2.5">
                        <span className="font-bold text-slate-900 block">
                          {m.emp.full_name}
                        </span>
                        <span className="text-[9px] font-mono text-slate-500">
                          {m.emp.emp_code}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-center font-semibold">
                        {m.clockInCount}x
                      </td>
                      <td className="py-2 px-2.5 text-center font-bold text-rose-700">
                        {m.totalLateMinutes}m ({m.lateCount}x)
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono text-slate-700">
                        {m.avgArrivalWib}
                      </td>
                      <td className="py-2 px-2.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${
                            m.score >= 85
                              ? "bg-emerald-100 text-emerald-800"
                              : m.score >= 70
                              ? "bg-amber-100 text-amber-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {m.score}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-right">
                        {isTop ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold">
                            PALING RAJIN
                          </span>
                        ) : isBottom ? (
                          <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold">
                            PALING MALAS
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[9px] font-bold">
                            NORMAL
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* FITUR KHUSUS ADMIN & MANAGER */}
        {!isKaryawanMode && (
          <>
            {/* 3. RINGKASAN HARI INI (BISA DIKLIK UNTUK MELIHAT NAMA KARYAWAN) */}
            <section className="bg-white rounded-xl p-4 shadow-sm border border-slate-200/80 space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  3. Ringkasan Hari Ini ({todayStr})
                </h2>
                <span className="text-[10px] text-slate-500">
                  Klik kotak Masuk / Terlambat / Keluar untuk lihat detail nama
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <button
                  type="button"
                  onClick={() =>
                    setActiveSummaryCategory((prev) =>
                      prev === "MASUK" ? "NONE" : "MASUK"
                    )
                  }
                  className={`rounded-xl p-3 transition border text-center ${
                    activeSummaryCategory === "MASUK"
                      ? "bg-emerald-100 border-emerald-500 ring-2 ring-emerald-400"
                      : "bg-emerald-50 border-emerald-200 hover:bg-emerald-100/70"
                  }`}
                >
                  <p className="text-2xl font-black text-emerald-700">
                    {summaryToday.masuk}
                  </p>
                  <p className="text-[11px] font-bold text-emerald-900">
                    Masuk ▾
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveSummaryCategory((prev) =>
                      prev === "TERLAMBAT" ? "NONE" : "TERLAMBAT"
                    )
                  }
                  className={`rounded-xl p-3 transition border text-center ${
                    activeSummaryCategory === "TERLAMBAT"
                      ? "bg-amber-100 border-amber-500 ring-2 ring-amber-400"
                      : "bg-amber-50 border-amber-200 hover:bg-amber-100/70"
                  }`}
                >
                  <p className="text-2xl font-black text-amber-700">
                    {summaryToday.terlambat}
                  </p>
                  <p className="text-[11px] font-bold text-amber-900">
                    Terlambat (&gt;{lateToleranceMinutes}m) ▾
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveSummaryCategory((prev) =>
                      prev === "KELUAR" ? "NONE" : "KELUAR"
                    )
                  }
                  className={`rounded-xl p-3 transition border text-center ${
                    activeSummaryCategory === "KELUAR"
                      ? "bg-rose-100 border-rose-500 ring-2 ring-rose-400"
                      : "bg-rose-50 border-rose-200 hover:bg-rose-100/70"
                  }`}
                >
                  <p className="text-2xl font-black text-rose-700">
                    {summaryToday.keluar}
                  </p>
                  <p className="text-[11px] font-bold text-rose-900">
                    Keluar ▾
                  </p>
                </button>
              </div>

              {/* PANEL DETAIL DAFTAR KARYAWAN SAAT KATEGORI DIKLIK */}
              {activeSummaryCategory !== "NONE" && (
                <div className="rounded-xl border border-slate-300 bg-slate-50 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-extrabold uppercase text-slate-800">
                      Daftar Karyawan {activeSummaryCategory} Hari Ini (
                      {activeSummaryList.length} orang)
                    </span>
                    <div className="flex items-center gap-1.5">
                      {activeSummaryList.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            void removeSummaryCategoryEntries(
                              activeSummaryCategory
                            )
                          }
                          className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold"
                        >
                          Hapus Semua {activeSummaryCategory}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveSummaryCategory("NONE")}
                        className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[10px] font-bold"
                      >
                        Tutup
                      </button>
                    </div>
                  </div>

                  {activeSummaryList.length === 0 ? (
                    <p className="text-[11px] text-slate-500 py-2 text-center">
                      Tidak ada karyawan pada kategori {activeSummaryCategory}{" "}
                      hari ini.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto">
                      {activeSummaryList.map((item) => {
                        const emp = employees.find(
                          (e) =>
                            Number(e.id) === Number(item.employee_id) ||
                            (item.emp_code &&
                              e.emp_code.toUpperCase() ===
                                item.emp_code.toUpperCase())
                        );
                        const shift = getEmployeeShiftForIso(
                          emp,
                          item.punched_at
                        );
                        const lateInfo =
                          item.entry_type === "CLOCK_IN"
                            ? calcLateDetail(
                                item.punched_at,
                                shift.startTime,
                                lateToleranceMinutes
                              )
                            : null;
                        return (
                          <div
                            key={item.client_uuid}
                            className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-[11px]"
                          >
                            <div>
                              <span className="font-extrabold text-slate-900 block">
                                {item.full_name || emp?.full_name || "Karyawan"}
                              </span>
                              <span className="text-[10px] font-mono text-slate-500">
                                {item.emp_code || emp?.emp_code || "-"} • Jam:{" "}
                                <b className="text-slate-800">
                                  {formatTimeWIB(item.punched_at)} WIB
                                </b>{" "}
                                • Shift {shift.code}
                                {lateInfo && lateInfo.isLate
                                  ? ` • Telat ${lateInfo.lateMinutes} mnt`
                                  : ""}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => void removeEntry(item)}
                              className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold shrink-0"
                            >
                              Hapus
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* CATATAN KETERLAMBATAN BULANAN (RESET TIAP BULAN & EDIT/HAPUS KHUSUS ADMIN) */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-[11px] font-extrabold uppercase text-amber-900">
                      Catatan Keterlambatan Karyawan — Bulan {currentMonthLabel}
                    </h3>
                    <p className="text-[10px] text-amber-800">
                      Otomatis tercatat jika scan masuk melewati toleransi{" "}
                      {lateToleranceMinutes} menit, otomatis reset saat berganti
                      bulan, serta bisa diedit & dihapus khusus Admin.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-extrabold">
                      {lateRecords.length} Catatan
                    </span>
                    {isAdminServer && lateRecords.length > 0 && (
                      <button
                        type="button"
                        onClick={resetMonthlyLateRecordsByAdmin}
                        className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold"
                      >
                        Reset Bulan Ini
                      </button>
                    )}
                  </div>
                </div>

                {lateRecords.length === 0 ? (
                  <p className="text-[10px] text-slate-500 bg-white rounded-lg border border-amber-100 px-3 py-2 text-center">
                    Belum ada catatan keterlambatan pada bulan{" "}
                    {currentMonthLabel}.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-64 overflow-y-auto">
                    {lateRecords.map((lr) => (
                      <div
                        key={lr.id}
                        className="rounded-lg bg-white border border-amber-200 px-2.5 py-2 text-[11px]"
                      >
                        {editingLateId === lr.id && isAdminServer ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              <input
                                type="text"
                                value={editLateName}
                                onChange={(e) =>
                                  setEditLateName(e.target.value)
                                }
                                placeholder="Nama Karyawan"
                                className="rounded border border-slate-300 px-2 py-1 text-xs"
                              />
                              <input
                                type="text"
                                value={editLateCode}
                                onChange={(e) =>
                                  setEditLateCode(e.target.value)
                                }
                                placeholder="ID Karyawan"
                                className="rounded border border-slate-300 px-2 py-1 text-xs font-mono uppercase"
                              />
                              <input
                                type="text"
                                value={editLateTimeWib}
                                onChange={(e) =>
                                  setEditLateTimeWib(e.target.value)
                                }
                                placeholder="Waktu Scan (mis. 07:12:00 WIB)"
                                className="rounded border border-slate-300 px-2 py-1 text-xs font-mono"
                              />
                              <input
                                type="number"
                                min={0}
                                value={editLateMinutes}
                                onChange={(e) =>
                                  setEditLateMinutes(e.target.value)
                                }
                                placeholder="Menit Terlambat"
                                className="rounded border border-slate-300 px-2 py-1 text-xs"
                              />
                            </div>
                            <div className="flex gap-1.5 justify-end">
                              <button
                                type="button"
                                onClick={commitEditLateRecord}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold"
                              >
                                Simpan Perubahan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingLateId(null)}
                                className="px-2.5 py-1 rounded bg-slate-200 text-slate-700 text-[10px] font-bold"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div>
                              <span className="font-extrabold text-slate-900">
                                {lr.full_name}
                              </span>{" "}
                              <span className="text-[10px] font-mono text-slate-500">
                                ({lr.emp_code})
                              </span>
                              <div className="text-[10px] text-slate-600">
                                Tanggal: <b>{lr.date_str}</b> • Scan:{" "}
                                <b className="font-mono">{lr.scan_time_wib}</b>{" "}
                                • Shift <b>{lr.shift_code}</b> ({lr.shift_start}
                                ) •{" "}
                                <span className="text-rose-700 font-extrabold">
                                  Terlambat {lr.late_minutes} menit
                                </span>
                                {lr.edited_by_admin && (
                                  <span className="ml-1.5 px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 text-[9px] font-bold">
                                    Diedit Admin
                                  </span>
                                )}
                              </div>
                            </div>

                            {isAdminServer && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => startEditLateRecord(lr)}
                                  className="px-2 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[10px] font-bold"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteLateRecordByAdmin(lr)}
                                  className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold"
                                >
                                  Hapus
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* 4. FOTO VERIFIKASI ABSENSI KARYAWAN */}
            <section className="bg-white rounded-xl p-4 shadow-sm border border-slate-200/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    4. Foto Verifikasi Absensi Karyawan
                  </h2>
                  <p className="text-[10px] text-slate-500">
                    Foto masuk & keluar tersinkron TimeMark waktu WIB, tanggal,
                    tahun & titik koordinat GPS
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={photoEmpFilter}
                    onChange={(e) => setPhotoEmpFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] bg-white font-semibold"
                  >
                    <option value="ALL">Semua Anggota (4 Karyawan)</option>
                    {staffList.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.full_name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={photoDateFilter || todayStr}
                    onChange={(e) => setPhotoDateFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {employeePhotoCards.map((card) => (
                  <div
                    key={card.emp.emp_code}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">
                          {card.emp.full_name}
                        </p>
                        <p className="text-[10px] font-mono text-slate-500">
                          {card.emp.emp_code}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[9px] font-extrabold ${
                          card.isAuthentic
                            ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                            : "bg-amber-100 text-amber-800 border border-amber-300"
                        }`}
                      >
                        {card.authStatus}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {/* FOTO MASUK */}
                      <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-extrabold text-emerald-700">
                            MASUK
                          </span>
                          <span className="text-[10px] font-mono text-slate-600">
                            {card.inTimeWib}
                          </span>
                        </div>
                        {card.inEntry?.selfie_data ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={card.inEntry.selfie_data}
                              alt={`Masuk ${card.emp.full_name}`}
                              className="w-full h-32 object-cover rounded-md border border-slate-200"
                            />
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setInspectedPhotoModal({
                                    entry: card.inEntry!,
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
                                className="flex-1 py-1 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold"
                              >
                                Inspeksi
                              </button>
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
                                className="flex-1 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold"
                              >
                                Unduh
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="h-32 rounded-md bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 text-center px-2">
                            {card.inEntry
                              ? "Absen QR (Tanpa Foto)"
                              : "Belum Foto Masuk"}
                          </div>
                        )}
                      </div>

                      {/* FOTO KELUAR */}
                      <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-extrabold text-rose-700">
                            KELUAR
                          </span>
                          <span className="text-[10px] font-mono text-slate-600">
                            {card.outTimeWib}
                          </span>
                        </div>
                        {card.outEntry?.selfie_data ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={card.outEntry.selfie_data}
                              alt={`Keluar ${card.emp.full_name}`}
                              className="w-full h-32 object-cover rounded-md border border-slate-200"
                            />
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setInspectedPhotoModal({
                                    entry: card.outEntry!,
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
                                className="flex-1 py-1 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold"
                              >
                                Inspeksi
                              </button>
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
                                className="flex-1 py-1 rounded bg-rose-600 text-white text-[10px] font-bold"
                              >
                                Unduh
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="h-32 rounded-md bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 text-center px-2">
                            {card.outEntry
                              ? "Absen QR (Tanpa Foto)"
                              : "Belum Foto Keluar"}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg bg-white border border-slate-200 px-2.5 py-2 text-[10px] space-y-0.5 text-slate-600">
                      <div className="flex justify-between">
                        <span>Hari / Tanggal:</span>
                        <b className="text-slate-800">
                          {card.dayName}, {card.dateYearLabel}
                        </b>
                      </div>
                      <div className="flex justify-between">
                        <span>Jam Masuk / Keluar:</span>
                        <b className="font-mono text-slate-800">
                          {card.inTimeWib} / {card.outTimeWib}
                        </b>
                      </div>
                      <div className="flex justify-between">
                        <span>Titik Koordinat GPS:</span>
                        <b className="font-mono text-emerald-700">
                          {card.coordsLabel}
                        </b>
                      </div>
                      <div className="flex justify-between">
                        <span>Segel Keaslian Foto:</span>
                        <b className="font-mono text-indigo-700">
                          {card.authSeal}
                        </b>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 5. KELOLA KODE QR & AKTIVASI MODE QR KARYAWAN */}
            <section className="bg-white rounded-xl p-4 shadow-sm border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  5. Kelola Kode QR & Kontrol Mode QR Karyawan
                </h2>
                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                  Realtime & Download QR
                </span>
              </div>

              {/* QR RESMI KANTOR */}
              <div className="flex flex-col sm:flex-row items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrUrl}
                  alt="QR Resmi Kantor"
                  className="w-28 h-28 rounded-lg border border-slate-200 p-1 bg-white shrink-0"
                />
                <div className="flex-1 w-full space-y-2">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 block">
                    QR Code Resmi Kantor
                  </span>
                  <input
                    type="text"
                    value={officeQrCode}
                    onChange={(e) => setOfficeQrCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono uppercase bg-white"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = `ABSENSI-MPI-${Math.random()
                          .toString(36)
                          .slice(2, 6)
                          .toUpperCase()}`;
                        void saveOfficeQrToServer(next);
                        notify("ok", `QR diperbarui & disinkronkan: ${next}`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                    >
                      Buat QR Baru
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void saveOfficeQrToServer(officeQrCode);
                        notify(
                          "ok",
                          `Kode QR ${officeQrCode} tersimpan ke server.`
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold"
                    >
                      Simpan Kode
                    </button>
                    <button
                      type="button"
                      onClick={openOfficeQrModal}
                      className="px-3 py-1.5 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold"
                    >
                      Perbesar & Unduh QR
                    </button>
                  </div>
                </div>
              </div>

              {/* QR CODE PER ANGGOTA KARYAWAN + KONTROL AKTIF / NONAKTIF DARI ADMIN */}
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="text-[11px] font-extrabold uppercase text-indigo-950">
                      QR Code Anggota & Tombol Aktif/Nonaktif Mode QR
                    </h3>
                    <p className="text-[10px] text-slate-600">
                      Karyawan yang mengalami error foto selfie wajib izin
                      Admin; aktifkan QR agar notifikasi otomatis masuk ke
                      dasbor karyawan.
                    </p>
                  </div>
                  <select
                    value={selectedQrEmpId}
                    onChange={(e) => setSelectedQrEmpId(e.target.value)}
                    className="rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800"
                  >
                    {staffList.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.full_name} ({s.emp_code})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedQrEmployee && (
                  <div className="flex flex-col sm:flex-row items-center gap-3 rounded-lg bg-white border border-indigo-200 p-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={buildQrCodeImageUrl(
                        buildEmployeeQrPayload(selectedQrEmployee),
                        200
                      )}
                      alt={`QR ${selectedQrEmployee.full_name}`}
                      className="w-24 h-24 rounded-lg border border-slate-200 p-1 bg-white shrink-0"
                    />
                    <div className="flex-1 w-full space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-extrabold text-slate-900">
                          {selectedQrEmployee.full_name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[9px] font-extrabold ${
                            (qrPerEmpMap[
                              selectedQrEmployee.emp_code.toUpperCase()
                            ] ?? selectedQrEmployee.qr_enabled)
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                              : "bg-rose-100 text-rose-800 border border-rose-300"
                          }`}
                        >
                          {(qrPerEmpMap[
                            selectedQrEmployee.emp_code.toUpperCase()
                          ] ?? selectedQrEmployee.qr_enabled)
                            ? "MODE QR: AKTIF"
                            : "MODE QR: NONAKTIF"}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-slate-600">
                        ID: {selectedQrEmployee.emp_code} • PIN:{" "}
                        {selectedQrEmployee.pin_code || "-"}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            openEmployeeQrModal(selectedQrEmployee)
                          }
                          className="px-2.5 py-1 rounded bg-indigo-600 text-white text-[10px] font-bold"
                        >
                          Lihat & Download QR
                        </button>
                        {isAdminServer && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void setEmployeeQrModeByAdmin(
                                  selectedQrEmployee,
                                  true
                                )
                              }
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                            >
                              Aktifkan QR
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void setEmployeeQrModeByAdmin(
                                  selectedQrEmployee,
                                  false
                                )
                              }
                              className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold"
                            >
                              Nonaktifkan QR
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 6. LAPORAN ABSENSI TERPISAH PER KARYAWAN */}
            <section className="bg-white rounded-xl p-4 shadow-sm border border-slate-200/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    6. Laporan Absensi ({reportFilter}) — Terpisah Per Karyawan
                  </h2>
                  <p className="text-[10px] text-slate-500">
                    Data setiap karyawan dipisahkan agar tidak bercampur •
                    Tersimpan permanen di Arsip CSV & Server
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(["Harian", "Mingguan", "Bulanan"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setReportFilter(tab);
                        setSelectedReportUuids([]);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                        reportFilter === tab
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {/* TAB PEMILIH KARYAWAN TERPISAH */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {staffList.map((s) => {
                  const isSelected =
                    separatedEmployeeReport.selectedEmp?.emp_code.toUpperCase() ===
                    s.emp_code.toUpperCase();
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setReportEmpFilter(String(s.id));
                        setSelectedReportUuids([]);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold border transition ${
                        isSelected
                          ? "bg-indigo-600 text-white border-indigo-700 shadow-sm"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {s.full_name}
                    </button>
                  );
                })}
              </div>

              {/* RINGKASAN KHUSUS KARYAWAN TERPILIH */}
              {separatedEmployeeReport.selectedEmp && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div>
                    <span className="font-extrabold text-slate-900">
                      {separatedEmployeeReport.selectedEmp.full_name}
                    </span>{" "}
                    <span className="text-[10px] font-mono text-slate-500">
                      ({separatedEmployeeReport.selectedEmp.emp_code})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-bold">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      Masuk: {separatedEmployeeReport.masukCount}x
                    </span>
                    <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                      Keluar: {separatedEmployeeReport.keluarCount}x
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                      Telat: {separatedEmployeeReport.telatMenit} mnt
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
                <button
                  type="button"
                  onClick={() => runInspection("XLSX")}
                  className="py-1.5 px-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold"
                >
                  Inspeksi XLSX
                </button>
                <button
                  type="button"
                  onClick={() => runInspection("PDF")}
                  className="py-1.5 px-2 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold"
                >
                  Inspeksi PDF
                </button>
                <button
                  type="button"
                  onClick={() => exportReport("XLSX")}
                  className="py-1.5 px-2 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                >
                  Unduh XLSX
                </button>
                <button
                  type="button"
                  onClick={() => exportReport("CSV")}
                  className="py-1.5 px-2 rounded-lg bg-sky-600 text-white text-[11px] font-bold"
                >
                  Unduh CSV
                </button>
                <button
                  type="button"
                  onClick={downloadPermanentCsvArchive}
                  className="py-1.5 px-2 rounded-lg bg-teal-700 text-white text-[11px] font-bold"
                >
                  CSV Permanen
                </button>
                <button
                  type="button"
                  onClick={() => exportReport("PDF")}
                  className="py-1.5 px-2 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                >
                  Unduh PDF
                </button>
              </div>

              {inspectionMode !== "NONE" && (
                <div className="px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900 flex items-center justify-between gap-2">
                  <span>{inspectionNote}</span>
                  <button
                    type="button"
                    onClick={() => setInspectionMode("NONE")}
                    className="text-[10px] font-bold underline"
                  >
                    Tutup
                  </button>
                </div>
              )}

              {filteredEntries.length > 0 && (
                <div className="flex items-center justify-between text-[11px] bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200">
                  <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        filteredEntries.length > 0 &&
                        selectedReportUuids.length === filteredEntries.length
                      }
                      onChange={toggleSelectAllReport}
                    />
                    <span>
                      Pilih Semua ({selectedReportUuids.length}/
                      {filteredEntries.length} dicentang untuk export)
                    </span>
                  </label>
                  {selectedReportUuids.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedReportUuids([])}
                      className="text-[10px] font-bold text-rose-600"
                    >
                      Reset Pilihan
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-1.5 max-h-96 overflow-y-auto">
                {filteredEntries.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Belum ada data absensi untuk{" "}
                    <b>{separatedEmployeeReport.selectedEmp?.full_name}</b> pada
                    periode {reportFilter}.
                  </p>
                ) : (
                  filteredEntries.map((item) => {
                    const emp = employees.find(
                      (e) =>
                        Number(e.id) === Number(item.employee_id) ||
                        (item.emp_code &&
                          e.emp_code.toUpperCase() ===
                            item.emp_code.toUpperCase())
                    );
                    const shiftInfo = getEmployeeShiftForIso(
                      emp,
                      item.punched_at
                    );
                    const lateDetail =
                      item.entry_type === "CLOCK_IN"
                        ? calcLateDetail(
                            item.punched_at,
                            shiftInfo.startTime,
                            lateToleranceMinutes
                          )
                        : null;
                    const isEditing = editingUuid === item.client_uuid;
                    const isChecked = selectedReportUuids.includes(
                      item.client_uuid
                    );
                    const deviceLabel =
                      item.device_info || emp?.last_device?.summary || "";

                    return (
                      <div
                        key={item.client_uuid}
                        className={`rounded-lg border p-2.5 text-xs ${
                          isChecked
                            ? "border-indigo-400 bg-indigo-50/40"
                            : "border-slate-200 bg-slate-50/60"
                        }`}
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <select
                                value={editType}
                                onChange={(e) =>
                                  setEditType(
                                    e.target.value as "CLOCK_IN" | "CLOCK_OUT"
                                  )
                                }
                                className="rounded border border-slate-300 px-2 py-1.5 text-xs bg-white"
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
                                className="rounded border border-slate-300 px-2 py-1.5 text-xs bg-white"
                              />
                              <input
                                type="text"
                                value={editNotes}
                                onChange={(e) => setEditNotes(e.target.value)}
                                placeholder="Catatan"
                                className="rounded border border-slate-300 px-2 py-1.5 text-xs bg-white"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={commitEditEntry}
                                className="px-3 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold"
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUuid(null)}
                                className="px-3 py-1 rounded bg-slate-200 text-slate-700 text-[11px] font-bold"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() =>
                                  toggleReportUuid(item.client_uuid)
                                }
                                className="mt-1"
                              />
                              {item.selfie_data && (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={item.selfie_data}
                                  alt="Selfie"
                                  className="w-10 h-10 rounded-md object-cover border border-slate-300 shrink-0"
                                />
                              )}
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-slate-900">
                                    {item.full_name || emp?.full_name}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                                      item.entry_type === "CLOCK_OUT"
                                        ? "bg-rose-100 text-rose-700"
                                        : "bg-emerald-100 text-emerald-700"
                                    }`}
                                  >
                                    {item.entry_type === "CLOCK_OUT"
                                      ? "KELUAR"
                                      : "MASUK"}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                      SHIFT_PRESETS[shiftInfo.code].badgeClass
                                    }`}
                                  >
                                    Shift {shiftInfo.code}
                                  </span>
                                  {lateDetail && lateDetail.isLate && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                                      Telat {lateDetail.lateMinutes}m
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] font-mono text-slate-600">
                                  {getJakartaDateStr(item.punched_at)} •{" "}
                                  {formatTimeWIB(item.punched_at)} WIB •{" "}
                                  {item.mode || "SELFIE"}
                                </p>
                                {deviceLabel && (
                                  <p className="text-[10px] font-mono text-indigo-700">
                                    HP: {deviceLabel}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startEditEntry(item)}
                                className="px-2 py-1 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void removeEntry(item)}
                                className="px-2 py-1 rounded bg-rose-50 text-rose-700 text-[10px] font-bold"
                              >
                                Hapus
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

            {/* 7. JADWAL MINGGUAN, PENGATURAN ATURAN ADMIN, ANGGOTA & TITIK KOORDINAT */}
            <section className="bg-white rounded-xl p-4 shadow-sm border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  7. Jadwal Mingguan, Anggota & Titik Koordinat GPS
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                  {isAdminServer
                    ? "Mode Admin: Jadwal & Aturan Aktif"
                    : "Mode Manager: Hanya Lihat"}
                </span>
              </div>

              {/* PENGATURAN WAKTU JEDA & TOLERANSI KETERLAMBATAN KHUSUS ADMIN */}
              {isAdminServer && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-3 space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-1.5">
                    <div>
                      <h3 className="text-[11px] font-extrabold uppercase text-emerald-950">
                        Pengaturan Waktu Jeda & Toleransi Keterlambatan (Khusus Admin)
                      </h3>
                      <p className="text-[10px] text-emerald-800">
                        Atur waktu jeda antar absen (jam) dan batas toleransi
                        keterlambatan (menit). Perubahan langsung sinkron
                        realtime ke dasbor Admin & Karyawan.
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[9px] font-extrabold">
                      Jeda {cooldownHours}j • Toleransi {lateToleranceMinutes}m
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                    <label className="block">
                      <span className="text-[10px] font-bold text-slate-700">
                        Waktu Jeda Absen (Jam)
                      </span>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={72}
                        value={cooldownHoursInput}
                        onChange={(e) => setCooldownHoursInput(e.target.value)}
                        placeholder="Default: 6"
                        className="mt-1 w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-bold text-slate-700">
                        Toleransi Keterlambatan (Menit)
                      </span>
                      <input
                        type="number"
                        step="1"
                        min={0}
                        max={240}
                        value={lateToleranceInput}
                        onChange={(e) => setLateToleranceInput(e.target.value)}
                        placeholder="Default: 5"
                        className="mt-1 w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void saveAdminAttendanceRules()}
                      className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm"
                    >
                      Simpan Aturan Waktu
                    </button>
                  </div>
                </div>
              )}

              {/* PANEL KONTROL AI GEMINI SERVER & SINKRONISASI OTOMATIS */}
              <div className="rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-sky-50 to-emerald-50 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-extrabold">
                      AI GEMINI GUARD
                    </span>
                    <span className="text-xs font-extrabold text-slate-900">
                      Kontrol Sinkronisasi Server, CSV Permanen & Jadwal
                    </span>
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
                    className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-[10px] font-extrabold shadow-sm"
                  >
                    {isGeminiRunning
                      ? "AI Memeriksa..."
                      : "✨ Jalankan AI Kontrol"}
                  </button>
                </div>

                {geminiHealth && (
                  <div className="rounded-lg bg-white/90 border border-indigo-100 p-2.5 text-[10px] space-y-1">
                    <div className="flex items-center justify-between flex-wrap gap-1">
                      <span className="font-bold text-slate-700">
                        Status Sistem:{" "}
                        <b className="text-emerald-700">
                          {geminiHealth.statusLabel} ({geminiHealth.healthScore}
                          /100)
                        </b>
                      </span>
                      <span className="font-mono text-slate-500">
                        Cek: {geminiHealth.checkedAt}
                      </span>
                    </div>
                    <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                      {geminiHealth.findings.map((f, idx) => (
                        <li key={idx}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* UNGGAH / HAPUS GAMBAR JADWAL MINGGUAN (KHUSUS ADMIN, TAMPIL DI ADMIN & KARYAWAN) */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-1.5">
                  <p className="text-[11px] font-bold text-slate-700">
                    Gambar Jadwal Mingguan (Admin & Karyawan)
                  </p>
                  <span className="text-[10px] text-slate-500">
                    P=07.00 • S=15.00 • M=23.00 • P/M=07.00 & 23.00 • OFF=Libur
                  </span>
                </div>

                {isAdminServer ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={scheduleInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleScheduleImageFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => scheduleInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
                    >
                      Pilih Gambar Jadwal
                    </button>

                    {schedulePoster && !posterCleared && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteScheduleImage()}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0"
                      >
                        Hapus Gambar Jadwal
                      </button>
                    )}

                    <span className="text-[11px] text-slate-600 truncate">
                      {schedulePoster && !posterCleared
                        ? schedulePoster.fileName
                        : scheduleFileName}
                    </span>
                  </div>
                ) : (
                  <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    Hanya Admin yang dapat mengunggah atau menghapus gambar
                    jadwal mingguan.
                  </p>
                )}

                {schedulePoster && !posterCleared && (
                  <div className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-slate-600">
                      <span>
                        Terpasang: <b>{schedulePoster.fileName}</b> (
                        {schedulePoster.uploadedAt})
                      </span>
                      <button
                        type="button"
                        onClick={() => setScheduleImageZoomOpen(true)}
                        className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold"
                      >
                        Perbesar Gambar
                      </button>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={schedulePoster.imageDataUrl}
                      alt={schedulePoster.fileName}
                      onClick={() => setScheduleImageZoomOpen(true)}
                      className="w-full max-h-60 object-contain rounded-lg border border-slate-200 bg-slate-50 cursor-pointer"
                    />
                  </div>
                )}

                {schedulePreview.length > 0 && !posterCleared && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {schedulePreview.map((s) => (
                      <span
                        key={s.emp_code}
                        className="px-2 py-1 rounded bg-white border border-slate-200 text-[10px] font-semibold"
                      >
                        {s.full_name}: <b>{s.shift_label}</b>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* FORM EDIT / TAMBAH ANGGOTA & JADWAL SHIFT MINGGUAN (KHUSUS ADMIN) */}
              {isAdminServer ? (
                <div
                  ref={empFormSectionRef}
                  className="space-y-2.5 pt-2 border-t border-slate-100"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-slate-800">
                      {empForm.id
                        ? `Edit Data & Jadwal: ${empForm.full_name}`
                        : "Tambah / Edit Anggota & Jadwal Keberangkatan"}
                    </span>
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
                            pin_code: "",
                            shift_start_time: "07.00",
                            weekly_schedule: buildDefaultWeeklySchedule("P"),
                            qr_enabled: false,
                          })
                        }
                        className="text-[10px] font-bold text-rose-600"
                      >
                        Batal Edit
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="ID Karyawan (mis. AP-SCRTY-MPI.22112026.0001)"
                      value={empForm.emp_code}
                      onChange={(e) =>
                        setEmpForm({ ...empForm, emp_code: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono uppercase"
                    />
                    <input
                      type="text"
                      placeholder="Nama Lengkap Anggota"
                      value={empForm.full_name}
                      onChange={(e) =>
                        setEmpForm({ ...empForm, full_name: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <select
                      value={empForm.role}
                      onChange={(e) =>
                        setEmpForm({
                          ...empForm,
                          role: e.target.value as RoleType,
                        })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                    >
                      <option value="STAFF">KARYAWAN (STAFF)</option>
                      <option value="MANAGER">MANAGER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Kode PIN Login Anggota (wajib diisi Admin)"
                      value={empForm.pin_code}
                      onChange={(e) =>
                        setEmpForm({ ...empForm, pin_code: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                    />
                    <select
                      value={empForm.shift_start_time}
                      onChange={(e) => {
                        const newStart = e.target.value;
                        const code = shiftTimeToCode(newStart);
                        setEmpForm({
                          ...empForm,
                          shift_start_time: newStart,
                          weekly_schedule: buildDefaultWeeklySchedule(code),
                        });
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white sm:col-span-2"
                    >
                      {SHIFT_OPTIONS.map((opt) => (
                        <option key={opt.code} value={opt.time}>
                          Jadwal Utama: {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* PENGATURAN JADWAL MINGGUAN SENIN - MINGGU (P, S, M, P/M, OFF) */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-1">
                      <span className="text-[10px] font-extrabold uppercase text-slate-700">
                        Jadwal Mingguan (Senin – Minggu) — Edit Manual Admin
                      </span>
                      <div className="flex gap-1 flex-wrap">
                        {(["P", "S", "M", "P/M", "OFF"] as ShiftCode[]).map(
                          (c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() =>
                                setEmpForm((prev) => ({
                                  ...prev,
                                  shift_start_time: shiftCodeToStartTime(c),
                                  weekly_schedule: {
                                    Senin: c,
                                    Selasa: c,
                                    Rabu: c,
                                    Kamis: c,
                                    Jumat: c,
                                    Sabtu: c,
                                    Minggu: prev.weekly_schedule.Minggu,
                                  },
                                }))
                              }
                              className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[9px] font-extrabold hover:bg-slate-100"
                            >
                              Set {c}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-7 gap-1.5">
                      {DAYS_OF_WEEK.map((day) => {
                        const code = empForm.weekly_schedule[day] || "P";
                        const preset = SHIFT_PRESETS[code] || SHIFT_PRESETS.P;
                        return (
                          <div
                            key={day}
                            className="rounded-lg bg-white border border-slate-200 p-1.5 text-center space-y-1"
                          >
                            <span className="block text-[10px] font-bold text-slate-600">
                              {day}
                            </span>
                            <select
                              value={code}
                              onChange={(e) => {
                                const val =
                                  normalizeShiftCodeToken(e.target.value) ||
                                  "P";
                                setEmpForm((prev) => ({
                                  ...prev,
                                  shift_start_time:
                                    val === "P/M"
                                      ? "P/M"
                                      : prev.shift_start_time,
                                  weekly_schedule: {
                                    ...prev.weekly_schedule,
                                    [day]: val,
                                  },
                                }));
                              }}
                              className={`w-full rounded border px-1 py-1 text-[10px] font-extrabold text-center ${preset.selectClass}`}
                            >
                              <option value="P">P (07.00)</option>
                              <option value="S">S (15.00)</option>
                              <option value="M">M (23.00)</option>
                              <option value="P/M">P/M (07 & 23)</option>
                              <option value="OFF">OFF (Libur)</option>
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void saveEmployee()}
                    className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
                  >
                    Simpan Anggota & Sinkron Jadwal Realtime
                  </button>
                </div>
              ) : (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                  Anda login sebagai <b>Manager</b>. Pengaturan jadwal
                  keberangkatan karyawan (<b>P, S, M, P/M, OFF</b>) dan data
                  akun anggota dikunci khusus untuk <b>Admin</b>.
                </div>
              )}

              {/* DAFTAR KARYAWAN & JADWAL MINGGUAN MASING-MASING */}
              <div className="space-y-2 max-h-[28rem] overflow-y-auto pt-1">
                {employees.map((emp) => {
                  const wk = sanitizeWeeklySchedule(
                    emp.weekly_schedule,
                    shiftTimeToCode(emp.shift_start_time)
                  );
                  const isQrOn =
                    qrPerEmpMap[emp.emp_code.toUpperCase()] !== undefined
                      ? Boolean(qrPerEmpMap[emp.emp_code.toUpperCase()])
                      : Boolean(emp.qr_enabled);
                  const displayPin =
                    (pinRegistryMap[emp.emp_code.toUpperCase()] !== undefined
                      ? String(pinRegistryMap[emp.emp_code.toUpperCase()]).trim()
                      : "") || String(emp.pin_code || "-").trim();

                  return (
                    <div
                      key={emp.id}
                      className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-slate-900">
                              {emp.full_name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[9px] font-bold">
                              {emp.role}
                            </span>
                            {emp.role === "STAFF" && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                                  isQrOn
                                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                    : "bg-slate-200 text-slate-600"
                                }`}
                              >
                                QR: {isQrOn ? "AKTIF" : "NONAKTIF"}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 block">
                            {emp.emp_code} • PIN:{" "}
                            <b className="text-slate-800">{displayPin}</b>
                          </span>
                          {emp.last_device && (
                            <span className="text-[10px] font-mono text-indigo-700 block">
                              HP Login: {emp.last_device.summary}
                            </span>
                          )}
                        </div>

                        <div className="flex gap-1.5 shrink-0 flex-wrap justify-end">
                          {emp.role === "STAFF" && (
                            <button
                              type="button"
                              onClick={() => openEmployeeQrModal(emp)}
                              className="px-2 py-1 rounded bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold"
                            >
                              QR Anggota
                            </button>
                          )}
                          {isAdminServer && emp.role === "STAFF" && (
                            <button
                              type="button"
                              onClick={() =>
                                void setEmployeeQrModeByAdmin(emp, !isQrOn)
                              }
                              className={`px-2 py-1 rounded text-[10px] font-bold border ${
                                isQrOn
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
                              }`}
                            >
                              {isQrOn ? "Nonaktifkan QR" : "Aktifkan QR"}
                            </button>
                          )}
                          {isAdminServer && (
                            <>
                              <button
                                type="button"
                                onClick={() => beginEditEmployeeCard(emp)}
                                className="px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold"
                              >
                                Edit Jadwal & Data
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteEmployee(emp)}
                                className="px-2 py-1 rounded bg-rose-50 text-rose-700 text-[10px] font-bold"
                              >
                                Hapus
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* GRID JADWAL MINGGUAN SENIN - MINGGU */}
                      {emp.role === "STAFF" && (
                        <div className="grid grid-cols-7 gap-1 text-center pt-1 border-t border-slate-200/80">
                          {DAYS_OF_WEEK.map((day) => {
                            const code = wk[day] || "P";
                            const preset =
                              SHIFT_PRESETS[code] || SHIFT_PRESETS.P;
                            return (
                              <div
                                key={day}
                                className="rounded bg-white border border-slate-200 py-1 px-0.5"
                              >
                                <span className="block text-[9px] font-bold text-slate-400">
                                  {day.slice(0, 3)}
                                </span>
                                <span
                                  className={`inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-extrabold ${preset.badgeClass}`}
                                >
                                  {code}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* TITIK KOORDINAT GPS KANTOR & RADIUS */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <span className="text-[11px] font-bold text-slate-700">
                    Titik Koordinat GPS Kantor & Radius Lock (Min. 150m)
                  </span>
                  <button
                    type="button"
                    onClick={fillFromCurrentGps}
                    className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold"
                  >
                    Ambil dari GPS Saat Ini
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="block">
                    <span className="text-[10px] font-bold text-slate-500">
                      Latitude
                    </span>
                    <input
                      type="text"
                      value={latInput}
                      onChange={(e) => setLatInput(e.target.value)}
                      placeholder="-6.9148609"
                      className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-bold text-slate-500">
                      Longitude
                    </span>
                    <input
                      type="text"
                      value={lngInput}
                      onChange={(e) => setLngInput(e.target.value)}
                      placeholder="109.744683"
                      className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-bold text-slate-500">
                      Radius Lock (Meter)
                    </span>
                    <input
                      type="number"
                      min={150}
                      value={radiusInput}
                      onChange={(e) => setRadiusInput(e.target.value)}
                      placeholder="150"
                      className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => void saveCustomLocation()}
                  className="w-full py-2 rounded-lg bg-slate-900 text-white text-xs font-bold"
                >
                  Simpan Titik Koordinat & Radius Lock
                </button>
              </div>
            </section>
          </>
        )}

        {/* MODAL INSPEKSI FOTO VERIFIKASI ABSENSI */}
        {inspectedPhotoModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-4 shadow-2xl space-y-3 border border-slate-200">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Inspeksi Keaslian Foto Absensi
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {inspectedPhotoModal.empName} ({inspectedPhotoModal.empCode})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedPhotoModal(null)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold"
                >
                  Tutup
                </button>
              </div>

              {inspectedPhotoModal.entry.selfie_data && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={inspectedPhotoModal.entry.selfie_data}
                  alt="Foto Verifikasi"
                  className="w-full max-h-80 object-contain rounded-xl border border-slate-300 bg-black"
                />
              )}

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Status Keaslian:</span>
                  <b className="text-emerald-700">
                    {inspectedPhotoModal.authStatus}
                  </b>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Hari / Tanggal / Tahun:</span>
                  <b>
                    {inspectedPhotoModal.dayName},{" "}
                    {inspectedPhotoModal.dateYearLabel}
                  </b>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Jam Masuk / Keluar:</span>
                  <b className="font-mono">
                    {inspectedPhotoModal.inTimeWib} /{" "}
                    {inspectedPhotoModal.outTimeWib}
                  </b>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Titik Koordinat GPS:</span>
                  <b className="font-mono text-emerald-700">
                    {inspectedPhotoModal.coordsLabel}
                  </b>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Segel Kriptografi:</span>
                  <b className="font-mono text-indigo-700">
                    {inspectedPhotoModal.authSeal}
                  </b>
                </div>
              </div>

              {inspectedPhotoModal.entry.selfie_data && (
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadPhotoAsset({
                      dataUrl: inspectedPhotoModal.entry.selfie_data!,
                      empCode: inspectedPhotoModal.empCode,
                      typeLabel:
                        inspectedPhotoModal.entry.entry_type === "CLOCK_OUT"
                          ? "KELUAR"
                          : "MASUK",
                      dateStr: getJakartaDateStr(
                        inspectedPhotoModal.entry.punched_at
                      ),
                      timeWib: formatTimeWIB(
                        inspectedPhotoModal.entry.punched_at
                      ),
                      coordsLabel: inspectedPhotoModal.coordsLabel,
                      authSeal: inspectedPhotoModal.authSeal,
                    })
                  }
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                >
                  Unduh Foto Terverifikasi
                </button>
              )}
            </div>
          </div>
        )}

        {/* MODAL PREVIEW & DOWNLOAD QR CODE ANGGOTA / KANTOR */}
        {qrModalState && (
          <div className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-sm w-full p-4 shadow-2xl space-y-3 border border-slate-200 text-center">
              <div className="flex items-start justify-between text-left gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {qrModalState.title}
                  </h3>
                  <p className="text-[10px] font-mono text-slate-500">
                    {qrModalState.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQrModalState(null)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold shrink-0"
                >
                  Tutup
                </button>
              </div>

              <div className="flex justify-center py-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrModalState.qrImageUrl}
                  alt={qrModalState.title}
                  className="w-56 h-56 rounded-xl border border-slate-300 p-2 bg-white shadow-sm"
                />
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[10px] font-mono text-slate-700 break-all">
                {qrModalState.payloadText}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void handleDownloadQrImage(
                      qrModalState.qrImageUrl,
                      qrModalState.fileName,
                      qrModalState.title
                    )
                  }
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                >
                  ⬇ Download Gambar QR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof navigator !== "undefined" && navigator.clipboard) {
                      void navigator.clipboard.writeText(
                        qrModalState.payloadText
                      );
                      notify("ok", "Kode QR disalin ke clipboard.");
                    }
                  }}
                  className="px-3 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold"
                >
                  Salin Kode
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL ZOOM GAMBAR JADWAL MINGGUAN */}
        {scheduleImageZoomOpen && schedulePoster && !posterCleared && (
          <div className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-4 shadow-2xl space-y-3 border border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Jadwal Mingguan: {schedulePoster.fileName}
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    Diunggah oleh {schedulePoster.uploadedBy} •{" "}
                    {schedulePoster.uploadedAt}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {isAdminServer && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteScheduleImage()}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                    >
                      Hapus Gambar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setScheduleImageZoomOpen(false)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold"
                  >
                    Tutup
                  </button>
                </div>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={schedulePoster.imageDataUrl}
                alt={schedulePoster.fileName}
                className="w-full max-h-[75vh] object-contain rounded-xl border border-slate-200 bg-slate-50"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
