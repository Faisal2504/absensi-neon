"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AttendanceEntry,
  BugLog,
  DayKey,
  Employee,
  LateRecord,
  LocationSetting,
  RoleType,
  RulesSetting,
  ShiftCode,
  VaultSnapshot,
  WeeklyScheduleMap,
} from "../lib/turso-unified";

const DAYS: DayKey[] = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

const SHIFT_OPTIONS: Array<{ code: ShiftCode; label: string; badge: string }> = [
  { code: "P", label: "Pagi (07.00-15.00)", badge: "bg-amber-500/20 text-amber-300 border-amber-400/40" },
  { code: "S", label: "Siang (15.00-23.00)", badge: "bg-sky-500/20 text-sky-300 border-sky-400/40" },
  { code: "M", label: "Malam (23.00-07.00)", badge: "bg-indigo-500/20 text-indigo-300 border-indigo-400/40" },
  { code: "P/M", label: "Pagi & Malam", badge: "bg-purple-500/20 text-purple-300 border-purple-400/40" },
  { code: "OFF", label: "Libur", badge: "bg-slate-600/30 text-slate-300 border-slate-500/40" },
];

const OFFLINE_QUEUE_KEY = "mfr_absensi_offline_v2";
const THEME_KEY = "mfr_absensi_theme_v2";
const ADMIN_PIN_SESSION = "mfr_admin_pin_session";
const POLL_INTERVAL_MS = 60_000;

interface OfflinePunchItem {
  client_uuid: string;
  emp_code: string;
  entry_type: "CLOCK_IN" | "CLOCK_OUT";
  punched_at: string;
  latitude: number | null;
  longitude: number | null;
  mode: string;
  notes: string;
  selfie_data: string | null;
  device_info: string;
  qr_token?: string;
}

function emptyWeekly(code: ShiftCode = "P"): WeeklyScheduleMap {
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

function getBadgeClass(code: ShiftCode): string {
  return SHIFT_OPTIONS.find((s) => s.code === code)?.badge ?? SHIFT_OPTIONS[0].badge;
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `mfr_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function wibClock(ms: number): string {
  const wib = new Date(ms + 7 * 60 * 60 * 1000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(wib.getUTCDate()).padStart(2, "0");
  const hh = String(wib.getUTCHours()).padStart(2, "0");
  const mm = String(wib.getUTCMinutes()).padStart(2, "0");
  const ss = String(wib.getUTCSeconds()).padStart(2, "0");
  return `${d}/${m}/${y} ${hh}:${mm}:${ss} WIB`;
}

function wibTimeOnly(iso: string): string {
  const parsed = Date.parse(iso);
  const wib = new Date((Number.isNaN(parsed) ? Date.now() : parsed) + 7 * 60 * 60 * 1000);
  const hh = String(wib.getUTCHours()).padStart(2, "0");
  const mm = String(wib.getUTCMinutes()).padStart(2, "0");
  const ss = String(wib.getUTCSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function readOfflineQueue(): OfflinePunchItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflinePunchItem[]) : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(items: OfflinePunchItem[]) {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Abaikan jika kuota penyimpanan penuh
  }
}

function detectDeviceSummary(): string {
  if (typeof navigator === "undefined") return "Browser";
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return `Android • ${window.screen.width}x${window.screen.height}`;
  if (/iPhone|iPad/i.test(ua)) return `iOS • ${window.screen.width}x${window.screen.height}`;
  if (/Windows/i.test(ua)) return `Windows PC • ${window.screen.width}x${window.screen.height}`;
  return `Web • ${window.screen.width}x${window.screen.height}`;
}

export default function ClientPage() {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<"GOLD" | "PLATINUM">("GOLD");
  const [serverMode, setServerMode] = useState<"KARYAWAN" | "ADMIN" | "MANAGER">("KARYAWAN");
  const [adminPin, setAdminPin] = useState("");
  const [privilegedAuthed, setPrivilegedAuthed] = useState(false);
  const [pinEntry, setPinEntry] = useState("");

  const [staffIdentifier, setStaffIdentifier] = useState("");
  const [staffPin, setStaffPin] = useState("");
  const [activeStaff, setActiveStaff] = useState<Employee | null>(null);

  const [dbConnected, setDbConnected] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [offlineCount, setOfflineCount] = useState(0);
  const [clockText, setClockText] = useState("");
  const [todayStr, setTodayStr] = useState("");
  const [monthKey, setMonthKey] = useState("");

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [lateRecords, setLateRecords] = useState<LateRecord[]>([]);
  const [bugLogs, setBugLogs] = useState<BugLog[]>([]);
  const [location, setLocation] = useState<LocationSetting>({
    name: "Pos Utama Security Dormitory Batang",
    latitude: -6.914744,
    longitude: 109.71289,
    radius_meters: 150,
  });
  const [rules, setRules] = useState<RulesSetting>({
    cooldown_hours: 6,
    late_tolerance_minutes: 15,
  });
  const [officeQr, setOfficeQr] = useState("QR-POS-UTAMA");

  const [toast, setToast] = useState<{ type: "ok" | "err" | "warn"; text: string } | null>(null);
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [qrInput, setQrInput] = useState("");

  const [cameraOpen, setCameraOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<"CLOCK_IN" | "CLOCK_OUT">("CLOCK_IN");
  const [selfieError, setSelfieError] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const reportedErrorsRef = useRef>(new Map());

  const [empForm, setEmpForm] = useState<{
    id: number;
    emp_code: string;
    full_name: string;
    role: RoleType;
    pin_code: string;
    qr_enabled: boolean;
    weekly_schedule: WeeklyScheduleMap;
  }>({
    id: 0,
    emp_code: "",
    full_name: "",
    role: "STAFF",
    pin_code: "",
    qr_enabled: false,
    weekly_schedule: emptyWeekly("P"),
  });

  const [latInput, setLatInput] = useState("-6.914744");
  const [lngInput, setLngInput] = useState("109.712890");
  const [radiusInput, setRadiusInput] = useState("150");
  const [cooldownInput, setCooldownInput] = useState("6");
  const [toleranceInput, setToleranceInput] = useState("15");
  const [qrOfficeInput, setQrOfficeInput] = useState("QR-POS-UTAMA");
  const [reportEmpCode, setReportEmpCode] = useState("ALL");

  const notify = useCallback((type: "ok" | "err" | "warn", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const reportBug = useCallback(async (source: string, message: string, detail: string) => {
    const key = `${source}:${message}`;
    const last = reportedErrorsRef.current.get(key) ?? 0;
    if (Date.now() - last < 10 * 60_000) return;
    reportedErrorsRef.current.set(key, Date.now());
    try {
      await fetch("/api/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REPORT_BUG",
          payload: { source, message, detail },
        }),
      });
    } catch {
      // Abaikan saat offline
    }
  }, []);

  const applySnapshot = useCallback((data: VaultSnapshot) => {
    setDbConnected(Boolean(data.db_connected));
    setTodayStr(data.today_str);
    setMonthKey(data.month_key);
    setEmployees(data.employees);
    setEntries(data.entries);
    setLateRecords(data.late_records);
    setLocation(data.location);
    setRules(data.rules);
    setOfficeQr(data.office_qr_code);
    setBugLogs(data.bug_logs ?? []);
    setLatInput(String(data.location.latitude));
    setLngInput(String(data.location.longitude));
    setRadiusInput(String(data.location.radius_meters));
    setCooldownInput(String(data.rules.cooldown_hours));
    setToleranceInput(String(data.rules.late_tolerance_minutes));
    setQrOfficeInput(data.office_qr_code);

    setActiveStaff((prev) => {
      if (!prev) return null;
      return data.employees.find((e) => e.emp_code === prev.emp_code) ?? prev;
    });
  }, []);

  const refreshVault = useCallback(
    async (pinOverride?: string) => {
      if (!navigator.onLine) {
        setIsOnline(false);
        return;
      }
      setIsOnline(true);
      setIsSyncing(true);
      try {
        const usePin = pinOverride !== undefined ? pinOverride : adminPin;
        const headers: Record<string, string> = {};
        if (usePin) headers["x-admin-pin"] = usePin;
        const res = await fetch("/api/vault", { cache: "no-store", headers });
        const text = await res.text();
        const data = JSON.parse(text) as VaultSnapshot;
        if (res.ok && data.ok) {
          applySnapshot(data);
        } else {
          setDbConnected(false);
          notify("err", data.error || "Gagal sinkronisasi server.");
        }
      } catch (err) {
        setDbConnected(false);
        void reportBug("CLIENT_FETCH_VAULT", "Gagal fetch /api/vault", String(err));
      } finally {
        setIsSyncing(false);
      }
    },
    [adminPin, applySnapshot, notify, reportBug]
  );

  const flushOfflineQueue = useCallback(async () => {
    if (!navigator.onLine) return;
    const queue = readOfflineQueue();
    if (queue.length === 0) {
      setOfflineCount(0);
      return;
    }
    const remaining: OfflinePunchItem[] = [];
    for (const item of queue) {
      try {
        const res = await fetch("/api/vault", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "PUNCH_ATTENDANCE", payload: item }),
        });
        if (!res.ok && res.status >= 500) {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }
    writeOfflineQueue(remaining);
    setOfflineCount(remaining.length);
    if (remaining.length < queue.length) {
      notify("ok", `${queue.length - remaining.length} data offline berhasil disinkronkan.`);
      void refreshVault();
    }
  }, [notify, refreshVault]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }, []);

  const requestGps = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        // Diam agar tidak spam toast
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 30_000 }
    );
  }, []);

  useEffect(() => {
    setMounted(true);
    setClockText(wibClock(Date.now()));
    setOfflineCount(readOfflineQueue().length);

    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === "PLATINUM" || savedTheme === "GOLD") setTheme(savedTheme);
      const savedPin = sessionStorage.getItem(ADMIN_PIN_SESSION) || "";
      if (savedPin) {
        setAdminPin(savedPin);
        setServerMode("ADMIN");
        setPrivilegedAuthed(true);
      }
    } catch {
      // Abaikan
    }

    const clockTimer = window.setInterval(() => setClockText(wibClock(Date.now())), 1000);
    const onErr = (ev: ErrorEvent) => {
      void reportBug("CLIENT_WINDOW_ERROR", ev.message, ev.filename || "");
    };
    const onRej = (ev: PromiseRejectionEvent) => {
      void reportBug("CLIENT_PROMISE_REJECTION", String(ev.reason), "");
    };
    const onOnline = () => {
      setIsOnline(true);
      void flushOfflineQueue();
      void refreshVault();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onRej);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    void refreshVault();
    requestGps();

    return () => {
      window.clearInterval(clockTimer);
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onRej);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      stopCamera();
    };
  }, [flushOfflineQueue, refreshVault, reportBug, requestGps, stopCamera]);

  // 1 jalur polling tunggal 60 detik, berhenti saat tab disembunyikan
  useEffect(() => {
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("mfr_absensi_sync")
        : null;
    if (channel) {
      channel.onmessage = () => void refreshVault();
    }

    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void refreshVault();
      }
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(poll);
      channel?.close();
    };
  }, [refreshVault]);

  const notifyBroadcast = () => {
    try {
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel("mfr_absensi_sync");
        ch.postMessage({ ts: Date.now() });
        ch.close();
      }
    } catch {
      // Abaikan
    }
  };

  const toggleTheme = () => {
    const next = theme === "GOLD" ? "PLATINUM" : "GOLD";
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Abaikan
    }
  };

  const adminPost = async (action: string, payload: Record<string, unknown>) => {
    const res = await fetch("/api/vault", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-pin": adminPin,
      },
      body: JSON.stringify({ action, payload, admin_pin: adminPin }),
    });
    const data = (await res.json()) as VaultSnapshot;
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "Operasi gagal.");
    }
    applySnapshot(data);
    notifyBroadcast();
    return data;
  };

  const handlePrivilegedLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const mode = serverMode === "MANAGER" ? "MANAGER" : "ADMIN";
      const res = await fetch("/api/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "AUTH_PRIVILEGED",
          payload: { mode, pin: pinEntry.trim() },
        }),
      });
      const data = (await res.json()) as VaultSnapshot;
      if (!res.ok || !data.ok) {
        notify("err", data.error || "PIN salah.");
        return;
      }
      if (mode === "ADMIN") {
        setAdminPin(pinEntry.trim());
        try {
          sessionStorage.setItem(ADMIN_PIN_SESSION, pinEntry.trim());
        } catch {
          // Abaikan
        }
      }
      setPrivilegedAuthed(true);
      setPinEntry("");
      applySnapshot(data);
      notify("ok", `Masuk ke Server ${mode}.`);
    } catch {
      notify("err", "Gagal menghubungi server.");
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "STAFF_LOGIN",
          payload: {
            identifier: staffIdentifier.trim(),
            pin: staffPin.trim(),
            device: {
              summary: detectDeviceSummary(),
              screen_size: `${window.screen.width}x${window.screen.height}`,
            },
          },
        }),
      });
      const data = (await res.json()) as VaultSnapshot & {
        logged_in_employee?: Employee | null;
      };
      if (!res.ok || !data.ok || !data.logged_in_employee) {
        notify("err", data.error || "Login gagal.");
        return;
      }
      applySnapshot(data);
      setActiveStaff(data.logged_in_employee);
      setStaffPin("");
      notify("ok", `Selamat datang, ${data.logged_in_employee.full_name}.`);
    } catch {
      notify("err", "Server sedang tidak terjangkau.");
    }
  };

  const submitPunch = async (
    entryType: "CLOCK_IN" | "CLOCK_OUT",
    modeLabel: string,
    selfieData: string | null,
    qrToken?: string
  ) => {
    const targetEmp =
      serverMode === "KARYAWAN"
        ? activeStaff
        : employees.find((e) => e.emp_code === "ADM-001") ?? employees[0];
    if (!targetEmp) {
      notify("err", "Akun belum aktif.");
      return;
    }

    const item: OfflinePunchItem = {
      client_uuid: makeUuid(),
      emp_code: targetEmp.emp_code,
      entry_type: entryType,
      punched_at: new Date().toISOString(),
      latitude: gps?.lat ?? null,
      longitude: gps?.lng ?? null,
      mode: modeLabel,
      notes: "",
      selfie_data: selfieData,
      device_info: detectDeviceSummary(),
      qr_token: qrToken,
    };

    if (!navigator.onLine) {
      const next = [...readOfflineQueue(), item];
      writeOfflineQueue(next);
      setOfflineCount(next.length);
      notify("warn", "Offline: absensi disimpan di perangkat & dikirim otomatis saat online.");
      return;
    }

    try {
      const res = await fetch("/api/vault", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(adminPin ? { "x-admin-pin": adminPin } : {}),
        },
        body: JSON.stringify({
          action: "PUNCH_ATTENDANCE",
          payload: item,
          admin_pin: adminPin,
        }),
      });
      const data = (await res.json()) as VaultSnapshot & {
        late_minutes_just_now?: number;
      };
      if (!res.ok || !data.ok) {
        notify("err", data.error || "Absensi gagal dicatat.");
        return;
      }
      applySnapshot(data);
      notifyBroadcast();
      if (data.late_minutes_just_now && data.late_minutes_just_now > 0) {
        notify(
          "warn",
          `Tercatat ${entryType === "CLOCK_OUT" ? "KELUAR" : "MASUK"} (Terlambat ${data.late_minutes_just_now} mnt).`
        );
      } else {
        notify("ok", `Absensi ${entryType === "CLOCK_OUT" ? "KELUAR" : "MASUK"} berhasil!`);
      }
    } catch {
      const next = [...readOfflineQueue(), item];
      writeOfflineQueue(next);
      setOfflineCount(next.length);
      notify("warn", "Koneksi terganggu: absensi diamankan ke antrean offline.");
    }
  };

  const openSelfie = async (type: "CLOCK_IN" | "CLOCK_OUT") => {
    setPendingAction(type);
    setSelfieError("");
    requestGps();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch {
      setSelfieError(
        "Kamera selfie gagal dibuka. Jika error berlanjut, minta izin Admin untuk mengaktifkan Mode QR darurat."
      );
      notify("err", "Kamera tidak dapat diakses.");
    }
  };

  const snapAndSubmitSelfie = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const targetW = 420;
    const ratio = video.videoHeight > 0 ? video.videoHeight / video.videoWidth : 0.75;
    const targetH = Math.round(targetW * ratio);
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, targetW, targetH);
    ctx.fillStyle = "rgba(0,0,0,0.68)";
    ctx.fillRect(0, targetH - 48, targetW, 48);
    ctx.fillStyle = theme === "GOLD" ? "#FCD34D" : "#E2E8F0";
    ctx.font = "bold 11px monospace";
    const activeName =
      serverMode === "KARYAWAN"
        ? activeStaff?.full_name ?? "-"
        : "ADMIN";
    ctx.fillText(`${activeName} • ${clockText}`, 8, targetH - 28);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "10px monospace";
    ctx.fillText(
      `GPS: ${gps ? `${gps.lat}, ${gps.lng}` : "N/A"} • ${detectDeviceSummary()}`,
      8,
      targetH - 12
    );

    const dataUrl = canvas.toDataURL("image/jpeg", 0.6);
    stopCamera();
    void submitPunch(pendingAction, "SELFIE 1-KLIK + GPS", dataUrl);
  };

  const exportCsv = () => {
    const rows =
      reportEmpCode === "ALL"
        ? entries
        : entries.filter((e) => e.emp_code === reportEmpCode);
    const header = [
      "Tanggal",
      "Jam WIB",
      "ID Karyawan",
      "Nama",
      "Jenis",
      "Shift",
      "Telat (mnt)",
      "Jarak (m)",
      "Mode",
      "Segel",
    ];
    const csvLines = [
      header.join(","),
      ...rows.map((r) =>
        [
          r.date_str,
          wibTimeOnly(r.punched_at),
          r.emp_code,
          `"${r.full_name.replace(/"/g, '""')}"`,
          r.entry_type,
          r.shift_code,
          r.late_minutes,
          r.distance_meters ?? "",
          `"${r.mode.replace(/"/g, '""')}"`,
          r.auth_seal,
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + csvLines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `absensi-${reportEmpCode}-${todayStr || "rekap"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const staffOnly = useMemo(
    () => employees.filter((e) => e.role === "STAFF"),
    [employees]
  );

  const filteredEntries = useMemo(
    () =>
      reportEmpCode === "ALL"
        ? entries
        : entries.filter((e) => e.emp_code === reportEmpCode),
    [entries, reportEmpCode]
  );

  const summaryToday = useMemo(() => {
    const todayRows = entries.filter((e) => e.date_str === todayStr);
    return {
      masuk: todayRows.filter((e) => e.entry_type === "CLOCK_IN").length,
      telat: todayRows.filter((e) => e.entry_type === "CLOCK_IN" && e.late_minutes > 0).length,
      keluar: todayRows.filter((e) => e.entry_type === "CLOCK_OUT").length,
    };
  }, [entries, todayStr]);

  const cardSurface =
    theme === "GOLD"
      ? "bg-[#111520] border border-amber-500/35 shadow-lg shadow-amber-950/20"
      : "bg-[#131924] border border-slate-300/30 shadow-lg shadow-slate-950/30";
  const accentText = theme === "GOLD" ? "text-amber-300" : "text-slate-200";
  const accentBtn =
    theme === "GOLD"
      ? "bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-slate-950"
      : "bg-gradient-to-r from-slate-200 to-slate-400 hover:from-white hover:to-slate-300 text-slate-950";

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#07090F] text-amber-300 flex items-center justify-center text-sm font-semibold">
        Memuat Fast Absensi Pro...
      </div>
    );
  }

  return (
    <div
      className={
        theme === "GOLD"
          ? "min-h-screen bg-[radial-gradient(circle_at_top,#1f1a0c_0%,#07090F_60%)] text-slate-100 pb-16"
          : "min-h-screen bg-[radial-gradient(circle_at_top,#1c2433_0%,#090d14_60%)] text-slate-100 pb-16"
      }
    >
      <canvas ref={canvasRef} className="hidden" />

      {toast && (
        <div
          className={`fixed top-3 right-3 z-50 px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl border ${
            toast.type === "ok"
              ? "bg-emerald-950/95 border-emerald-400 text-emerald-200"
              : toast.type === "warn"
              ? "bg-amber-950/95 border-amber-400 text-amber-200"
              : "bg-rose-950/95 border-rose-400 text-rose-200"
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="max-w-4xl mx-auto px-3 sm:px-5 pt-4 space-y-4">
        {/* HEADER */}
        <header className={`${cardSurface} rounded-2xl p-4 space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className={`text-base sm:text-lg font-extrabold tracking-wide ${accentText}`}>
                FAST ABSENSI PRO • MFR APPS TECH
              </h1>
              <p className="text-[11px] font-mono text-emerald-400">{clockText}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
              <span
                className={`px-2 py-1 rounded-lg border ${
                  dbConnected
                    ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
                    : "bg-rose-500/15 border-rose-400/40 text-rose-300"
                }`}
              >
                {dbConnected ? "TURSO AKTIF" : "DB OFFLINE"}
              </span>
              <span
                className={`px-2 py-1 rounded-lg border ${
                  isOnline
                    ? "bg-sky-500/15 border-sky-400/40 text-sky-300"
                    : "bg-amber-500/15 border-amber-400/40 text-amber-300"
                }`}
              >
                {isOnline ? "ONLINE" : `OFFLINE (${offlineCount})`}
              </span>
              <button
                type="button"
                onClick={toggleTheme}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20"
              >
                {theme === "GOLD" ? "Tema: Gold 4K" : "Tema: Platinum 4K"}
              </button>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void refreshVault()}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20"
              >
                {isSyncing ? "..." : "Refresh"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10 text-[11px]">
            {(["KARYAWAN", "MANAGER", "ADMIN"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setServerMode(mode);
                  if (mode === "KARYAWAN") setPrivilegedAuthed(false);
                }}
                className={`px-3 py-1 rounded-lg font-extrabold ${
                  serverMode === mode
                    ? accentBtn
                    : "bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {mode}
              </button>
            ))}
            {serverMode !== "KARYAWAN" && privilegedAuthed && (
              <button
                type="button"
                onClick={() => {
                  setAdminPin("");
                  setPrivilegedAuthed(false);
                  try {
                    sessionStorage.removeItem(ADMIN_PIN_SESSION);
                  } catch {
                    // Abaikan
                  }
                }}
                className="ml-auto px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-bold"
              >
                Keluar
              </button>
            )}
          </div>
        </header>

        {/* LOGIN ADMIN / MANAGER */}
        {serverMode !== "KARYAWAN" && !privilegedAuthed && (
          <form
            onSubmit={handlePrivilegedLogin}
            className={`${cardSurface} rounded-2xl p-5 max-w-sm mx-auto space-y-3`}
          >
            <h2 className={`text-sm font-extrabold uppercase ${accentText}`}>
              Masuk Server {serverMode}
            </h2>
            <input
              type="password"
              inputMode="numeric"
              value={pinEntry}
              onChange={(e) => setPinEntry(e.target.value)}
              placeholder={serverMode === "ADMIN" ? "PIN Admin" : "PIN Manager"}
              className="w-full rounded-xl bg-black/40 border border-white/20 px-3 py-2 text-sm text-center tracking-widest"
            />
            <button type="submit" className={`w-full py-2.5 rounded-xl text-xs font-extrabold ${accentBtn}`}>
              Buka Dashboard {serverMode}
            </button>
          </form>
        )}

        {/* LOGIN KARYAWAN */}
        {serverMode === "KARYAWAN" && !activeStaff && (
          <form
            onSubmit={handleStaffLogin}
            className={`${cardSurface} rounded-2xl p-5 max-w-sm mx-auto space-y-3`}
          >
            <h2 className={`text-sm font-extrabold uppercase ${accentText}`}>
              Login Anggota Karyawan
            </h2>
            <input
              type="text"
              value={staffIdentifier}
              onChange={(e) => setStaffIdentifier(e.target.value)}
              placeholder="ID Karyawan / Nama Lengkap"
              className="w-full rounded-xl bg-black/40 border border-white/20 px-3 py-2 text-xs uppercase font-mono"
            />
            <input
              type="password"
              inputMode="numeric"
              value={staffPin}
              onChange={(e) => setStaffPin(e.target.value)}
              placeholder="PIN Karyawan"
              className="w-full rounded-xl bg-black/40 border border-white/20 px-3 py-2 text-sm text-center tracking-widest"
            />
            <button type="submit" className={`w-full py-2.5 rounded-xl text-xs font-extrabold ${accentBtn}`}>
              Masuk Akun Saya
            </button>
          </form>
        )}

        {/* PANEL ABSENSI KARYAWAN */}
        {serverMode === "KARYAWAN" && activeStaff && (
          <section className={`${cardSurface} rounded-2xl p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className={`text-sm font-extrabold ${accentText}`}>
                  {activeStaff.full_name}
                </h2>
                <p className="text-[10px] font-mono text-slate-400">
                  {activeStaff.emp_code} • {activeStaff.department}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveStaff(null)}
                className="px-2.5 py-1 rounded-lg bg-white/10 text-[10px] font-bold"
              >
                Ganti Akun
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void openSelfie("CLOCK_IN")}
                className="flex-1 min-w-[130px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold"
              >
                Foto Selfie MASUK
              </button>
              <button
                type="button"
                onClick={() => void openSelfie("CLOCK_OUT")}
                className="flex-1 min-w-[130px] py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold"
              >
                Foto Selfie KELUAR
              </button>
            </div>

            {cameraOpen && (
              <div className="space-y-2 bg-black/60 p-3 rounded-xl border border-white/15">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-52 object-cover rounded-lg bg-black"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={snapAndSubmitSelfie}
                    className={`flex-1 py-2 rounded-lg text-xs font-extrabold ${accentBtn}`}
                  >
                    Ambil & Kirim {pendingAction === "CLOCK_OUT" ? "KELUAR" : "MASUK"}
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-3 py-2 rounded-lg bg-slate-700 text-xs font-bold"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {selfieError && (
              <p className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-lg px-3 py-2">
                {selfieError}
              </p>
            )}

            {activeStaff.qr_enabled ? (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <p className="text-[10px] font-bold text-emerald-300">
                  Mode QR Darurat: AKTIF (diizinkan Admin)
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder={`Masukkan kode (${officeQr})`}
                    className="flex-1 min-w-[150px] rounded-lg bg-black/40 border border-emerald-400/40 px-3 py-1.5 text-xs font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => void submitPunch("CLOCK_IN", "QR DARURAT", null, qrInput)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-xs font-bold"
                  >
                    Masuk QR
                  </button>
                  <button
                    type="button"
                    onClick={() => void submitPunch("CLOCK_OUT", "QR DARURAT", null, qrInput)}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 text-xs font-bold"
                  >
                    Keluar QR
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[10px] text-slate-400">
                Mode QR darurat terkunci (NONAKTIF) oleh Admin.
              </p>
            )}

            <div className="grid grid-cols-7 gap-1 pt-2 border-t border-white/10 text-center">
              {DAYS.map((d) => {
                const c = activeStaff.weekly_schedule[d] ?? "P";
                return (
                  <div key={d} className="rounded-lg bg-black/30 border border-white/10 p-1.5">
                    <span className="block text-[9px] text-slate-400">{d.slice(0, 3)}</span>
                    <span className={`inline-block mt-1 px-1.5 py-0.5 rounded border text-[9px] font-bold ${getBadgeClass(c)}`}>
                      {c}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* PANEL ADMIN & MANAGER */}
        {serverMode !== "KARYAWAN" && privilegedAuthed && (
          <>
            <section className="grid grid-cols-3 gap-2">
              <div className={`${cardSurface} rounded-xl p-3 text-center`}>
                <p className="text-xl font-black text-emerald-400">{summaryToday.masuk}</p>
                <p className="text-[10px] text-slate-300 font-bold">Masuk Hari Ini</p>
              </div>
              <div className={`${cardSurface} rounded-xl p-3 text-center`}>
                <p className="text-xl font-black text-amber-300">{summaryToday.telat}</p>
                <p className="text-[10px] text-slate-300 font-bold">Terlambat</p>
              </div>
              <div className={`${cardSurface} rounded-xl p-3 text-center`}>
                <p className="text-xl font-black text-sky-400">{summaryToday.keluar}</p>
                <p className="text-[10px] text-slate-300 font-bold">Keluar Hari Ini</p>
              </div>
            </section>

            {/* KELOLA ANGGOTA & JADWAL (EDIT KHUSUS ADMIN) */}
            <section className={`${cardSurface} rounded-2xl p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className={`text-xs font-extrabold uppercase ${accentText}`}>
                  Anggota & Jadwal Mingguan ({employees.length})
                </h2>
                <span className="text-[10px] text-slate-400">
                  {serverMode === "ADMIN" ? "Edit & Hapus Khusus Admin" : "Mode Lihat Saja"}
                </span>
              </div>

              {serverMode === "ADMIN" && (
                <div className="rounded-xl bg-black/30 border border-white/10 p-3 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      placeholder="ID Karyawan"
                      value={empForm.emp_code}
                      onChange={(e) => setEmpForm({ ...empForm, emp_code: e.target.value })}
                      className="rounded-lg bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs font-mono uppercase"
                    />
                    <input
                      type="text"
                      placeholder="Nama Lengkap"
                      value={empForm.full_name}
                      onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })}
                      className="rounded-lg bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={empForm.role}
                      onChange={(e) =>
                        setEmpForm({ ...empForm, role: e.target.value as RoleType })
                      }
                      className="rounded-lg bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs"
                    >
                      <option value="STAFF">STAFF</option>
                      <option value="MANAGER">MANAGER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                    <input
                      type="text"
                      placeholder="PIN Login"
                      value={empForm.pin_code}
                      onChange={(e) => setEmpForm({ ...empForm, pin_code: e.target.value })}
                      className="rounded-lg bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-7 gap-1.5">
                    {DAYS.map((day) => (
                      <label key={day} className="text-[9px] text-slate-400">
                        {day}
                        <select
                          value={empForm.weekly_schedule[day]}
                          onChange={(e) =>
                            setEmpForm({
                              ...empForm,
                              weekly_schedule: {
                                ...empForm.weekly_schedule,
                                [day]: e.target.value as ShiftCode,
                              },
                            })
                          }
                          className="mt-0.5 w-full rounded bg-black/50 border border-white/15 px-1 py-1 text-[10px] text-white"
                        >
                          {SHIFT_OPTIONS.map((o) => (
                            <option key={o.code} value={o.code}>
                              {o.code}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await adminPost("SAVE_EMPLOYEE", empForm);
                        setEmpForm({
                          id: 0,
                          emp_code: "",
                          full_name: "",
                          role: "STAFF",
                          pin_code: "",
                          qr_enabled: false,
                          weekly_schedule: emptyWeekly("P"),
                        });
                        notify("ok", "Data & jadwal anggota tersimpan.");
                      } catch (err) {
                        notify("err", err instanceof Error ? err.message : "Gagal.");
                      }
                    }}
                    className={`w-full py-2 rounded-lg text-xs font-extrabold ${accentBtn}`}
                  >
                    Simpan Anggota & Jadwal
                  </button>
                </div>
              )}

              <div className="divide-y divide-white/10">
                {employees.map((emp) => (
                  <div key={emp.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-1">
                      <p className="font-bold text-white">
                        {emp.full_name}{" "}
                        <span className="font-mono text-[10px] text-slate-400">
                          ({emp.emp_code}) • {emp.role}
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {DAYS.map((d) => (
                          <span
                            key={d}
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${getBadgeClass(
                              emp.weekly_schedule[d] ?? "P"
                            )}`}
                          >
                            {d.slice(0, 3)}:{emp.weekly_schedule[d] ?? "P"}
                          </span>
                        ))}
                      </div>
                    </div>

                    {serverMode === "ADMIN" && (
                      <div className="flex flex-wrap gap-1">
                        {emp.role === "STAFF" && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await adminPost("TOGGLE_QR", {
                                  emp_code: emp.emp_code,
                                  qr_enabled: !emp.qr_enabled,
                                });
                                notify("ok", `QR ${emp.emp_code} diperbarui.`);
                              } catch (err) {
                                notify("err", err instanceof Error ? err.message : "Gagal.");
                              }
                            }}
                            className={`px-2 py-1 rounded text-[10px] font-bold ${
                              emp.qr_enabled
                                ? "bg-emerald-600 text-white"
                                : "bg-white/10 text-slate-300"
                            }`}
                          >
                            QR: {emp.qr_enabled ? "ON" : "OFF"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setEmpForm({
                              id: emp.id,
                              emp_code: emp.emp_code,
                              full_name: emp.full_name,
                              role: emp.role,
                              pin_code: emp.pin_code,
                              qr_enabled: emp.qr_enabled,
                              weekly_schedule: emp.weekly_schedule,
                            })
                          }
                          className="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-bold"
                        >
                          Edit
                        </button>
                        {emp.emp_code !== "ADM-001" && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await adminPost("DELETE_EMPLOYEE", { emp_code: emp.emp_code });
                                notify("ok", "Anggota dihapus.");
                              } catch (err) {
                                notify("err", err instanceof Error ? err.message : "Gagal.");
                              }
                            }}
                            className="px-2 py-1 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-bold"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* REKAP & LAPORAN */}
            <section className={`${cardSurface} rounded-2xl p-4 space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={`text-xs font-extrabold uppercase ${accentText}`}>
                  Data Absensi ({filteredEntries.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  <select
                    value={reportEmpCode}
                    onChange={(e) => setReportEmpCode(e.target.value)}
                    className="rounded-lg bg-black/40 border border-white/15 px-2 py-1 text-[11px]"
                  >
                    <option value="ALL">Semua Anggota ({employees.length})</option>
                    {staffOnly.map((e) => (
                      <option key={e.emp_code} value={e.emp_code}>
                        {e.full_name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-[10px] font-bold"
                  >
                    Unduh CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-2.5 py-1 rounded-lg bg-white/10 text-[10px] font-bold"
                  >
                    Cetak / PDF
                  </button>
                </div>
              </div>

              <div className="divide-y divide-white/10 max-h-80 overflow-y-auto">
                {filteredEntries.map((item) => (
                  <div key={item.client_uuid} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-white">
                        {item.full_name}{" "}
                        <span
                          className={`ml-1 px-1.5 py-0.5 rounded text-[9px] ${
                            item.entry_type === "CLOCK_OUT"
                              ? "bg-sky-500/20 text-sky-300"
                              : "bg-emerald-500/20 text-emerald-300"
                          }`}
                        >
                          {item.entry_type === "CLOCK_OUT" ? "KELUAR" : "MASUK"}
                        </span>
                        {item.late_minutes > 0 && (
                          <span className="ml-1 px-1.5 py-0.5 rounded text-[9px] bg-rose-500/20 text-rose-300">
                            Telat {item.late_minutes} mnt
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400">
                        {item.date_str} • {wibTimeOnly(item.punched_at)} WIB • {item.mode}
                      </p>
                    </div>
                    {serverMode === "ADMIN" && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminPost("DELETE_ENTRY", { client_uuid: item.client_uuid });
                            notify("ok", "Catatan dihapus.");
                          } catch (err) {
                            notify("err", err instanceof Error ? err.message : "Gagal.");
                          }
                        }}
                        className="px-2 py-1 rounded bg-rose-500/20 text-rose-200 text-[10px] font-bold"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* PENGATURAN & LOG BUG (KHUSUS ADMIN) */}
            {serverMode === "ADMIN" && (
              <section className={`${cardSurface} rounded-2xl p-4 space-y-3`}>
                <h2 className={`text-xs font-extrabold uppercase ${accentText}`}>
                  Pengaturan Server, GPS, Aturan & Log Bug ({monthKey})
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={latInput}
                    onChange={(e) => setLatInput(e.target.value)}
                    placeholder="Latitude"
                    className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="text"
                    value={lngInput}
                    onChange={(e) => setLngInput(e.target.value)}
                    placeholder="Longitude"
                    className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min={150}
                    value={radiusInput}
                    onChange={(e) => setRadiusInput(e.target.value)}
                    placeholder="Radius (min 150m)"
                    className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={0}
                    value={cooldownInput}
                    onChange={(e) => setCooldownInput(e.target.value)}
                    placeholder="Jeda (Jam)"
                    className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={toleranceInput}
                    onChange={(e) => setToleranceInput(e.target.value)}
                    placeholder="Toleransi Telat (Menit)"
                    className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={qrOfficeInput}
                    onChange={(e) => setQrOfficeInput(e.target.value)}
                    placeholder="Kode QR Kantor"
                    className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs font-mono uppercase"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await adminPost("SAVE_LOCATION", {
                          name: location.name,
                          latitude: Number(latInput),
                          longitude: Number(lngInput),
                          radius_meters: Number(radiusInput),
                        });
                        await adminPost("SAVE_RULES", {
                          cooldown_hours: Number(cooldownInput),
                          late_tolerance_minutes: Number(toleranceInput),
                        });
                        await adminPost("SAVE_QR", { qr_code: qrOfficeInput });
                        notify("ok", "Pengaturan lokasi, aturan & QR disimpan.");
                      } catch (err) {
                        notify("err", err instanceof Error ? err.message : "Gagal.");
                      }
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-extrabold ${accentBtn}`}
                  >
                    Simpan Semua Pengaturan
                  </button>
                  {lateRecords.length > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminPost("RESET_MONTH_LATE", {});
                          notify("ok", "Rekap keterlambatan bulan ini direset.");
                        } catch (err) {
                          notify("err", err instanceof Error ? err.message : "Gagal.");
                        }
                      }}
                      className="px-3 py-2 rounded-lg bg-rose-600 text-xs font-bold"
                    >
                      Reset Telat Bulan Ini ({lateRecords.length})
                    </button>
                  )}
                </div>

                {bugLogs.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-rose-300">
                        Notifikasi Bug Terakhir ({bugLogs.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => void adminPost("CLEAR_BUG_LOGS", {})}
                        className="text-[10px] underline text-slate-300"
                      >
                        Bersihkan Log
                      </button>
                    </div>
                    {bugLogs.slice(0, 8).map((b) => (
                      <div key={b.id} className="text-[10px] font-mono bg-black/40 rounded p-2 text-rose-200">
                        [{b.source}] {b.message}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
