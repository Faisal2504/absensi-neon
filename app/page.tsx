"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FastAbsensiLogo } from "@/components/FastAbsensiLogo";
import type { AppState, AttendanceRecord, EmployeeItem } from "@/app/api/absen/route";

const LOCAL_CACHE_KEY = "fast_absensi_pro_mfr_state_v2";

function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

const SHIFT_OPTIONS = ["P", "S", "M", "P/M", "OFF"] as const;

const FALLBACK_INITIAL_STATE: AppState = {
  companyName: "PT. MURINDA PROPERTI INVESTAMA",
  companyLogo: "",
  adminPin: "123456",
  cooldownSeconds: 60,
  cooldownResetAt: 0,
  officeLat: -6.9125,
  officeLng: 109.7305,
  gpsRadiusMeters: 100,
  employees: [
    {
      id: "EMP-001",
      name: "Karyawan 01",
      role: "Staff Operasional",
      pin: "1111",
      shift: "P",
      score: 100,
      monthlyLateCount: 0,
      monthlyLateMinutes: 0,
      lastActionTimestamp: 0,
    },
  ],
  records: [],
  lastMonthReset: new Date().toISOString().slice(0, 7),
};

export default function FastAbsensiProPage() {
  const [serverMode, setServerMode] = useState<"portal" | "karyawan" | "admin">("portal");
  const [appState, setAppState] = useState<AppState | null>(null);
  const [bootError, setBootError] = useState<string>("");
  const versionRef = useRef<number>(0);
  const [syncStatus, setSyncStatus] = useState<"TERHUBUNG" | "MENYINKRONKAN" | "OFFLINE">("TERHUBUNG");
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Auth states
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");
  const [empPinInput, setEmpPinInput] = useState<string>("");
  const [loggedInEmpId, setLoggedInEmpId] = useState<string | null>(null);

  const [adminPinInput, setAdminPinInput] = useState<string>("");
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);

  // Toast / Alert (auto-dismiss)
  const [bannerMsg, setBannerMsg] = useState<{ type: "ok" | "err" | "warn"; text: string } | null>(null);

  // GPS Karyawan Realtime
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [gpsError, setGpsError] = useState<string>("");
  const [nowTick, setNowTick] = useState<number>(Date.now());
  const [isSubmittingAbsen, setIsSubmittingAbsen] = useState(false);

  // Admin Form States
  const [cooldownInput, setCooldownInput] = useState<string>("60");
  const [latInput, setLatInput] = useState<string>("");
  const [lngInput, setLngInput] = useState<string>("");
  const [radiusInput, setRadiusInput] = useState<string>("100");
  const [newAdminPin, setNewAdminPin] = useState<string>("");
  const [companyNameInput, setCompanyNameInput] = useState<string>("");

  // Admin Add Employee
  const [newEmpName, setNewEmpName] = useState("");
  const [newEmpRole, setNewEmpRole] = useState("Staff");
  const [newEmpPin, setNewEmpPin] = useState("");
  const [newEmpShift, setNewEmpShift] = useState("P");

  // Admin Summary Filter Modal & CSV Edit Modal
  const [summaryFilter, setSummaryFilter] = useState<"ALL" | "HADIR" | "TERLAMBAT" | null>(null);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);

  const channelRef = useRef<BroadcastChannel | null>(null);

  const showToast = useCallback((type: "ok" | "err" | "warn", text: string) => {
    setBannerMsg({ type, text });
  }, []);

  useEffect(() => {
    if (!bannerMsg) return;
    const t = setTimeout(() => setBannerMsg(null), 4000);
    return () => clearTimeout(t);
  }, [bannerMsg]);

  // Baca query parameter & muat cache instan jika ada
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const srv = params.get("server");
    if (srv === "karyawan") setServerMode("karyawan");
    else if (srv === "admin") setServerMode("admin");

    try {
      const cached = localStorage.getItem(LOCAL_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as AppState;
        if (parsed && Array.isArray(parsed.employees)) {
          setAppState(parsed);
        }
      }
    } catch {
      // Abaikan jika localStorage kosong/rusak
    }
  }, []);

  const hasHydratedForms = useRef(false);
  useEffect(() => {
    if (!appState || hasHydratedForms.current) return;
    hasHydratedForms.current = true;
    setCooldownInput(String(appState.cooldownSeconds));
    setLatInput(String(appState.officeLat));
    setLngInput(String(appState.officeLng));
    setRadiusInput(String(appState.gpsRadiusMeters));
    setCompanyNameInput(appState.companyName);
    if (appState.employees.length > 0 && !selectedEmpId) {
      setSelectedEmpId(appState.employees[0].id);
    }
  }, [appState, selectedEmpId]);

  const fetchLatestState = useCallback(async (forceFull = false) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const v = forceFull ? 0 : versionRef.current;
      const res = await fetch(`/api/absen?v=${v}&t=${Date.now()}`, {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const rawText = await res.text();
      let json: Record<string, unknown> = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        setSyncStatus("OFFLINE");
        setBootError(`Server HTTP ${res.status}: Respons bukan JSON (${rawText.slice(0, 120)})`);
        setAppState((prev) => prev ?? FALLBACK_INITIAL_STATE);
        return;
      }

      if (!res.ok) {
        setSyncStatus("OFFLINE");
        setBootError(String(json?.error || `Server error HTTP ${res.status}`));
        setAppState((prev) => prev ?? FALLBACK_INITIAL_STATE);
        return;
      }

      setBootError("");
      setSyncStatus("TERHUBUNG");

      if (!json.unchanged && json.state) {
        versionRef.current = Number(json.version || 1);
        const nextState = json.state as AppState;
        setAppState(nextState);
        try {
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(nextState));
        } catch {
          // Abaikan quota storage
        }
        setCooldownInput(String(nextState.cooldownSeconds));
        setRadiusInput(String(nextState.gpsRadiusMeters));
        setLatInput(String(nextState.officeLat));
        setLngInput(String(nextState.officeLng));
      }
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      setSyncStatus("OFFLINE");
      const msg =
        err instanceof Error
          ? `${err.name}: ${err.message}`
          : "Koneksi ke /api/absen terputus.";
      setBootError(msg);
      setAppState((prev) => prev ?? FALLBACK_INITIAL_STATE);
    }
  }, []);

  useEffect(() => {
    fetchLatestState(true);

    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      const bc = new BroadcastChannel("fast_absensi_pro_mfr_sync");
      bc.onmessage = () => {
        fetchLatestState(true);
      };
      channelRef.current = bc;
    }

    const interval = setInterval(() => {
      fetchLatestState(false);
    }, 450);

    const onVisibility = () => {
      if (document.visibilityState === "visible") fetchLatestState(true);
    };
    window.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onVisibility);
      channelRef.current?.close();
    };
  }, [fetchLatestState]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsError("Perangkat/Browser tidak mendukung GPS.");
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        });
        setGpsError("");
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? "Izin lokasi ditolak. Aktifkan izin GPS browser!"
            : "Mencari sinyal GPS presisi..."
        );
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const dispatchAction = async (action: string, payload?: Record<string, unknown>) => {
    setSyncStatus("MENYINKRONKAN");
    try {
      const res = await fetch("/api/absen", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        body: JSON.stringify({ action, payload }),
      });
      const json = await res.json();
      setSyncStatus("TERHUBUNG");

      if (!res.ok) {
        showToast("err", json.error || "Gagal memproses permintaan.");
        return false;
      }

      if (json.state) {
        versionRef.current = json.version;
        setAppState(json.state);
        try {
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(json.state));
        } catch {
          // Abaikan
        }
      }
      channelRef.current?.postMessage({ updatedAt: Date.now() });
      return true;
    } catch {
      setSyncStatus("OFFLINE");
      showToast("err", "Koneksi ke server terganggu. Coba lagi.");
      return false;
    }
  };

  const toggleFullScreen = async () => {
    if (typeof document === "undefined") return;
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Abaikan
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const activeEmployee: EmployeeItem | null = useMemo(() => {
    if (!appState || !loggedInEmpId) return null;
    return appState.employees.find((e) => e.id === loggedInEmpId) || null;
  }, [appState, loggedInEmpId]);

  const gpsStatus = useMemo(() => {
    if (!appState || !userCoords) {
      return {
        distance: null as number | null,
        isInsideRadius: false,
        allowedRadius: appState?.gpsRadiusMeters ?? 100,
      };
    }
    const dist = calculateDistanceMeters(
      appState.officeLat,
      appState.officeLng,
      userCoords.lat,
      userCoords.lng
    );
    const allowed = appState.gpsRadiusMeters;
    return {
      distance: dist,
      isInsideRadius: dist <= allowed,
      allowedRadius: allowed,
    };
  }, [appState, userCoords]);

  const remainingCooldownSec = useMemo(() => {
    if (!appState || !activeEmployee) return 0;
    const effectiveLast =
      appState.cooldownResetAt > activeEmployee.lastActionTimestamp
        ? 0
        : activeEmployee.lastActionTimestamp;
    if (effectiveLast <= 0 || appState.cooldownSeconds <= 0) return 0;
    const elapsed = Math.floor((nowTick - effectiveLast) / 1000);
    return Math.max(0, appState.cooldownSeconds - elapsed);
  }, [appState, activeEmployee, nowTick]);

  const handleEmployeeAttendance = async (type: "CLOCK_IN" | "CLOCK_OUT") => {
    if (!activeEmployee || !appState) return;
    if (!userCoords) {
      showToast("err", "Lokasi GPS belum ditemukan. Pastikan GPS aktif.");
      return;
    }
    if (!gpsStatus.isInsideRadius) {
      showToast(
        "err",
        `Absen dikunci! Anda berada di luar radius (${gpsStatus.distance}m / maks ${gpsStatus.allowedRadius}m).`
      );
      return;
    }
    if (remainingCooldownSec > 0) {
      showToast("warn", `Tunggu waktu jeda ${remainingCooldownSec} detik lagi.`);
      return;
    }

    setIsSubmittingAbsen(true);
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);
    const timeStr = now.toTimeString().slice(0, 8);

    const hour = now.getHours();
    const minute = now.getMinutes();
    let isLate = false;
    let lateMinutes = 0;

    if (type === "CLOCK_IN") {
      if (activeEmployee.shift === "P" && (hour > 8 || (hour === 8 && minute > 0))) {
        isLate = true;
        lateMinutes = (hour - 8) * 60 + minute;
      } else if (activeEmployee.shift === "S" && (hour > 15 || (hour === 15 && minute > 0))) {
        isLate = true;
        lateMinutes = (hour - 15) * 60 + minute;
      } else if (activeEmployee.shift === "M" && (hour > 23 || (hour === 23 && minute > 0))) {
        isLate = true;
        lateMinutes = (hour - 23) * 60 + minute;
      }
    }

    const ok = await dispatchAction(type, {
      employeeId: activeEmployee.id,
      lat: userCoords.lat,
      lng: userCoords.lng,
      method: "GPS",
      date: dateStr,
      time: timeStr,
      isLate,
      lateMinutes,
    });

    setIsSubmittingAbsen(false);
    if (ok) {
      if (type === "CLOCK_IN" && isLate) {
        showToast("warn", `Absen Masuk tercatat (Terlambat ${lateMinutes} menit).`);
      } else {
        showToast(
          "ok",
          type === "CLOCK_IN"
            ? `Absen Masuk berhasil pukul ${timeStr} (${gpsStatus.distance}m dari kantor)!`
            : `Absen Keluar berhasil pukul ${timeStr}!`
        );
      }
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || "");
      const ok = await dispatchAction("UPDATE_LOGO", { companyLogo: base64 });
      if (ok) showToast("ok", "Logo perusahaan berhasil diperbarui & tersinkron ke semua layar!");
    };
    reader.readAsDataURL(file);
  };

  const handleExportCsv = () => {
    if (!appState) return;
    const headers = [
      "ID",
      "ID Karyawan",
      "Nama Karyawan",
      "Tanggal",
      "Jam Masuk",
      "Jam Keluar",
      "Shift",
      "Status",
      "Terlambat (Menit)",
      "Jarak GPS (m)",
      "Metode",
    ];
    const rows = appState.records.map((r) => [
      r.id,
      r.employeeId,
      `"${r.employeeName.replace(/"/g, '""')}"`,
      r.date,
      r.clockIn,
      r.clockOut,
      r.shift,
      r.status,
      r.lateMinutes,
      r.distanceMeters,
      r.method,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Rekap_Absensi_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const dashboardBgClass =
    serverMode === "admin"
      ? "bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 text-white"
      : serverMode === "karyawan"
      ? "bg-gradient-to-br from-emerald-950 via-teal-900 to-cyan-950 text-white"
      : "bg-gradient-to-br from-slate-900 via-blue-950 to-slate-950 text-white";

  if (!appState) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-950 text-white gap-4 px-6 text-center">
        <FastAbsensiLogo className="w-12 h-12" />
        <p className="text-sm text-slate-300 animate-pulse">
          Menghubungkan ke Server Database Turso Realtime...
        </p>
      </div>
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayRecords = appState.records.filter((r) => r.date === todayStr);
  const todayLateRecords = todayRecords.filter((r) => r.status === "Terlambat");

  return (
    <div className={`min-h-screen w-full max-w-none overflow-x-hidden transition-colors duration-500 ${dashboardBgClass}`}>
      {/* TOP BAR FULL-WIDTH */}
      <header className="w-full border-b border-white/15 bg-black/30 backdrop-blur-md px-4 md:px-8 py-3.5 sticky top-0 z-40">
        <div className="w-full flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <FastAbsensiLogo className="w-10 h-10" />
            <div className="h-8 w-px bg-white/20 hidden sm:block" />
            <div>
              <h1 className="text-lg md:text-xl font-extrabold tracking-tight text-white">
                SISTEM ABSENSI REALTIME
              </h1>
              <p className="text-xs text-white/70">{appState.companyName}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                syncStatus === "OFFLINE"
                  ? "bg-rose-500/20 text-rose-300 border-rose-400/30"
                  : "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus === "OFFLINE" ? "bg-rose-400" : "bg-emerald-400 animate-ping"
                }`}
              />
              {syncStatus === "OFFLINE"
                ? "CEK TURSO ENV"
                : syncStatus === "TERHUBUNG"
                ? "LIVE TURSO <0.5s"
                : "SYNC..."}
            </span>

            <div className="flex rounded-xl bg-white/10 p-1 border border-white/15">
              <button
                onClick={() => setServerMode("karyawan")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  serverMode === "karyawan"
                    ? "bg-emerald-500 text-slate-950 shadow"
                    : "text-white/80 hover:text-white"
                }`}
              >
                Server Karyawan
              </button>
              <button
                onClick={() => setServerMode("admin")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  serverMode === "admin"
                    ? "bg-indigo-500 text-white shadow"
                    : "text-white/80 hover:text-white"
                }`}
              >
                Server Admin
              </button>
            </div>

            <button
              onClick={toggleFullScreen}
              title="Tampilan Layar Penuh (Monitor PC/Windows)"
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/20 transition"
            >
              {isFullscreen ? "Keluar Full Screen" : "Full Screen PC"}
            </button>
          </div>
        </div>
      </header>

      {/* PERINGATAN JIKA KONEKSI TURSO BERMASALAH */}
      {bootError && (
        <div className="w-full bg-rose-600/90 text-white text-xs font-semibold px-4 py-2 text-center flex items-center justify-center gap-3">
          <span>Peringatan Server Turso: {bootError}</span>
          <button
            onClick={() => fetchLatestState(true)}
            className="px-2.5 py-0.5 rounded bg-white text-rose-900 font-bold text-[11px]"
          >
            Refresh
          </button>
        </div>
      )}

      {/* NOTIFIKASI OTOMATIS (AUTO-DISMISS) */}
      {bannerMsg && (
        <div className="fixed top-20 right-4 md:right-8 z-50 max-w-md animate-bounce">
          <div
            className={`px-4 py-3 rounded-xl shadow-2xl border text-sm font-semibold backdrop-blur-md ${
              bannerMsg.type === "ok"
                ? "bg-emerald-600/95 border-emerald-300 text-white"
                : bannerMsg.type === "warn"
                ? "bg-amber-500/95 border-amber-200 text-slate-950"
                : "bg-rose-600/95 border-rose-300 text-white"
            }`}
          >
            {bannerMsg.text}
          </div>
        </div>
      )}

      {/* LOGO UTAMA MURINDA DI BAWAH JUDUL ABSENSI */}
      <div className="w-full px-4 md:px-8 pt-6 pb-2 flex flex-col items-center justify-center text-center">
        {appState.companyLogo ? (
          <div className="p-2.5 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={appState.companyLogo}
              alt="Logo Perusahaan"
              className="h-16 md:h-20 w-auto object-contain rounded-lg"
            />
          </div>
        ) : (
          <div className="px-5 py-2.5 rounded-2xl bg-white/10 border border-white/20 text-sm font-bold tracking-wider uppercase text-white/90">
            {appState.companyName}
          </div>
        )}
      </div>

      {/* KONTEN UTAMA FULL-WIDTH MONITOR */}
      <main className="w-full px-4 md:px-8 py-6">
        {serverMode === "portal" && (
          <div className="w-full max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            <div
              onClick={() => setServerMode("karyawan")}
              className="cursor-pointer rounded-3xl p-8 bg-gradient-to-br from-emerald-600/40 to-teal-800/40 border border-emerald-400/30 hover:border-emerald-300 transition shadow-2xl"
            >
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-400 text-slate-950">
                AKSES KARYAWAN
              </span>
              <h2 className="text-2xl font-extrabold mt-4">Dashboard Absensi Karyawan</h2>
              <p className="text-sm text-white/80 mt-2">
                Absen Masuk & Keluar berbasis GPS radius kantor secara realtime.
              </p>
            </div>

            <div
              onClick={() => setServerMode("admin")}
              className="cursor-pointer rounded-3xl p-8 bg-gradient-to-br from-indigo-600/40 to-purple-800/40 border border-indigo-400/30 hover:border-indigo-300 transition shadow-2xl"
            >
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-400 text-slate-950">
                AKSES ADMIN
              </span>
              <h2 className="text-2xl font-extrabold mt-4">Dashboard Kontrol Admin</h2>
              <p className="text-sm text-white/80 mt-2">
                Kelola radius GPS, waktu jeda & reset waktu, shift, logo utama, serta edit/hapus data CSV permanen.
              </p>
            </div>
          </div>
        )}

        {/* ==================== SERVER KARYAWAN ==================== */}
        {serverMode === "karyawan" && (
          <div className="w-full">
            {!activeEmployee ? (
              <div className="max-w-md mx-auto rounded-3xl bg-white/10 backdrop-blur-md border border-white/20 p-6 md:p-8 shadow-2xl">
                <h2 className="text-xl font-extrabold text-center">Login Server Karyawan</h2>
                <p className="text-xs text-center text-teal-200 mt-1">
                  Pilih nama Anda dan masukkan PIN akses
                </p>

                <div className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-teal-200 mb-1.5">
                      Nama Karyawan
                    </label>
                    <select
                      value={selectedEmpId}
                      onChange={(e) => setSelectedEmpId(e.target.value)}
                      className="w-full rounded-xl bg-slate-900/90 border border-white/20 px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-400"
                    >
                      {appState.employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.id}) — Shift {emp.shift}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-teal-200 mb-1.5">
                      PIN Karyawan
                    </label>
                    <input
                      type="password"
                      value={empPinInput}
                      onChange={(e) => setEmpPinInput(e.target.value)}
                      placeholder="Masukkan PIN..."
                      className="w-full rounded-xl bg-slate-900/90 border border-white/20 px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>

                  <button
                    onClick={() => {
                      const target = appState.employees.find((e) => e.id === selectedEmpId);
                      if (!target) return;
                      if (target.pin !== empPinInput.trim()) {
                        showToast("err", "PIN Karyawan salah!");
                        return;
                      }
                      setLoggedInEmpId(target.id);
                      setEmpPinInput("");
                      showToast("ok", `Selamat datang, ${target.name}!`);
                    }}
                    className="w-full py-3.5 rounded-xl font-extrabold text-sm bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-lg transition"
                  >
                    MASUK DASHBOARD KARYAWAN
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full space-y-6">
                <div className="w-full rounded-2xl bg-white/10 border border-white/15 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-xl font-extrabold">{activeEmployee.name}</h2>
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-emerald-400 text-slate-950">
                        Shift: {activeEmployee.shift}
                      </span>
                    </div>
                    <p className="text-xs text-teal-200 mt-1">
                      ID: {activeEmployee.id} • Jabatan: {activeEmployee.role}
                    </p>
                  </div>

                  <button
                    onClick={() => setLoggedInEmpId(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 border border-rose-400/30 transition"
                  >
                    Keluar Akun
                  </button>
                </div>

                <div
                  className={`w-full rounded-2xl p-5 border transition ${
                    gpsStatus.isInsideRadius
                      ? "bg-emerald-500/20 border-emerald-400/40"
                      : "bg-rose-500/25 border-rose-400/50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                        Status Lokasi & Radius Kantor
                      </p>
                      {gpsError ? (
                        <p className="text-sm font-bold text-amber-300 mt-1">{gpsError}</p>
                      ) : gpsStatus.distance !== null ? (
                        <p className="text-base md:text-lg font-extrabold mt-1">
                          Jarak Anda: {gpsStatus.distance} meter{" "}
                          <span className="text-xs font-normal text-white/80">
                            (Batas Radius Kantor: {gpsStatus.allowedRadius} meter)
                          </span>
                        </p>
                      ) : (
                        <p className="text-sm text-white/80 mt-1">Mendeteksi koordinat GPS...</p>
                      )}
                    </div>

                    <div>
                      {gpsStatus.isInsideRadius ? (
                        <span className="px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-400 text-slate-950">
                          DI DALAM RADIUS — ABSEN AKTIF
                        </span>
                      ) : (
                        <span className="px-4 py-2 rounded-xl text-xs font-extrabold bg-rose-500 text-white">
                          DI LUAR RADIUS — TOMBOL ABSEN TERKUNCI
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button
                    disabled={
                      isSubmittingAbsen || !gpsStatus.isInsideRadius || remainingCooldownSec > 0
                    }
                    onClick={() => handleEmployeeAttendance("CLOCK_IN")}
                    className="py-6 px-6 rounded-2xl font-extrabold text-lg shadow-xl transition flex flex-col items-center justify-center gap-1 bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>ABSEN MASUK</span>
                    <span className="text-xs font-semibold">
                      {remainingCooldownSec > 0
                        ? `Jeda Aktif: ${remainingCooldownSec} detik`
                        : !gpsStatus.isInsideRadius
                        ? "Terkunci (Di Luar Radius GPS)"
                        : "Klik untuk Absen Masuk Sekarang"}
                    </span>
                  </button>

                  <button
                    disabled={
                      isSubmittingAbsen || !gpsStatus.isInsideRadius || remainingCooldownSec > 0
                    }
                    onClick={() => handleEmployeeAttendance("CLOCK_OUT")}
                    className="py-6 px-6 rounded-2xl font-extrabold text-lg shadow-xl transition flex flex-col items-center justify-center gap-1 bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>ABSEN KELUAR</span>
                    <span className="text-xs font-semibold">
                      {remainingCooldownSec > 0
                        ? `Jeda Aktif: ${remainingCooldownSec} detik`
                        : !gpsStatus.isInsideRadius
                        ? "Terkunci (Di Luar Radius GPS)"
                        : "Klik untuk Absen Pulang Sekarang"}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-5">
                    <p className="text-xs text-teal-200 uppercase font-bold">Skor Performa Bulanan</p>
                    <p className="text-3xl font-black mt-1 text-emerald-300">
                      {activeEmployee.score} <span className="text-sm font-normal">/ 100</span>
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-5">
                    <p className="text-xs text-teal-200 uppercase font-bold">Terlambat Bulan Ini</p>
                    <p className="text-3xl font-black mt-1 text-amber-300">
                      {activeEmployee.monthlyLateCount} <span className="text-sm font-normal">kali</span>
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-5">
                    <p className="text-xs text-teal-200 uppercase font-bold">Total Menit Terlambat</p>
                    <p className="text-3xl font-black mt-1 text-rose-300">
                      {activeEmployee.monthlyLateMinutes}{" "}
                      <span className="text-sm font-normal">menit</span>
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/10 border border-white/15 p-5 overflow-x-auto">
                  <h3 className="text-base font-extrabold mb-3">Riwayat Absensi Anda</h3>
                  <table className="w-full text-left text-xs md:text-sm">
                    <thead>
                      <tr className="border-b border-white/15 text-teal-200">
                        <th className="py-2.5 px-3">Tanggal</th>
                        <th className="py-2.5 px-3">Masuk</th>
                        <th className="py-2.5 px-3">Keluar</th>
                        <th className="py-2.5 px-3">Shift</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Jarak GPS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {appState.records
                        .filter((r) => r.employeeId === activeEmployee.id)
                        .map((rec) => (
                          <tr key={rec.id} className="border-b border-white/10 hover:bg-white/5">
                            <td className="py-2.5 px-3 font-medium">{rec.date}</td>
                            <td className="py-2.5 px-3 text-emerald-300 font-bold">{rec.clockIn}</td>
                            <td className="py-2.5 px-3 text-amber-300 font-bold">{rec.clockOut}</td>
                            <td className="py-2.5 px-3">{rec.shift}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-xs font-bold ${
                                  rec.status === "Terlambat"
                                    ? "bg-rose-500/30 text-rose-200"
                                    : "bg-emerald-500/30 text-emerald-200"
                                }`}
                              >
                                {rec.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">{rec.distanceMeters} m</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== SERVER ADMIN ==================== */}
        {serverMode === "admin" && (
          <div className="w-full">
            {!isAdminLoggedIn ? (
              <div className="max-w-md mx-auto rounded-3xl bg-white/10 backdrop-blur-md border border-white/20 p-6 md:p-8 shadow-2xl">
                <h2 className="text-xl font-extrabold text-center">Login Server Admin</h2>
                <p className="text-xs text-center text-indigo-200 mt-1">
                  Masukkan PIN Administrator untuk mengendalikan server
                </p>

                <div className="mt-6 space-y-4">
                  <input
                    type="password"
                    value={adminPinInput}
                    onChange={(e) => setAdminPinInput(e.target.value)}
                    placeholder="PIN Admin (Default: 123456)"
                    className="w-full rounded-xl bg-slate-900/90 border border-white/20 px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-400"
                  />
                  <button
                    onClick={() => {
                      if (adminPinInput.trim() !== appState.adminPin) {
                        showToast("err", "PIN Admin salah!");
                        return;
                      }
                      setIsAdminLoggedIn(true);
                      setAdminPinInput("");
                      showToast("ok", "Login Admin Berhasil!");
                    }}
                    className="w-full py-3.5 rounded-xl font-extrabold text-sm bg-indigo-500 hover:bg-indigo-400 text-white shadow-lg transition"
                  >
                    BUKA PANEL ADMIN
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div
                    onClick={() => setSummaryFilter("ALL")}
                    className="cursor-pointer rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 p-5 transition"
                  >
                    <p className="text-xs font-bold uppercase text-indigo-200">
                      Total Karyawan Terdaftar (Klik)
                    </p>
                    <p className="text-3xl font-black mt-1">{appState.employees.length}</p>
                  </div>

                  <div
                    onClick={() => setSummaryFilter("HADIR")}
                    className="cursor-pointer rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 p-5 transition"
                  >
                    <p className="text-xs font-bold uppercase text-emerald-200">
                      Absen Masuk Hari Ini (Klik)
                    </p>
                    <p className="text-3xl font-black mt-1 text-emerald-300">
                      {todayRecords.length}
                    </p>
                  </div>

                  <div
                    onClick={() => setSummaryFilter("TERLAMBAT")}
                    className="cursor-pointer rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 p-5 transition"
                  >
                    <p className="text-xs font-bold uppercase text-rose-200">
                      Terlambat Hari Ini (Klik)
                    </p>
                    <p className="text-3xl font-black mt-1 text-rose-300">
                      {todayLateRecords.length}
                    </p>
                  </div>
                </div>

                {summaryFilter && (
                  <div className="rounded-2xl bg-slate-900/95 border border-indigo-400/40 p-5 shadow-2xl">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-extrabold uppercase text-indigo-300">
                        Detail Ringkasan: {summaryFilter}
                      </h3>
                      <button
                        onClick={() => setSummaryFilter(null)}
                        className="px-3 py-1 rounded-lg text-xs font-bold bg-white/15 hover:bg-white/25"
                      >
                        Tutup
                      </button>
                    </div>
                    <div className="text-xs space-y-1.5 max-h-48 overflow-y-auto">
                      {summaryFilter === "ALL" &&
                        appState.employees.map((e) => (
                          <div key={e.id} className="p-2 rounded bg-white/5 flex justify-between">
                            <span>
                              {e.name} ({e.id})
                            </span>
                            <span>Shift: {e.shift}</span>
                          </div>
                        ))}
                      {summaryFilter === "HADIR" &&
                        todayRecords.map((r) => (
                          <div key={r.id} className="p-2 rounded bg-white/5 flex justify-between">
                            <span>{r.employeeName}</span>
                            <span>
                              Masuk: {r.clockIn} | Keluar: {r.clockOut}
                            </span>
                          </div>
                        ))}
                      {summaryFilter === "TERLAMBAT" &&
                        todayLateRecords.map((r) => (
                          <div key={r.id} className="p-2 rounded bg-white/5 flex justify-between">
                            <span>{r.employeeName}</span>
                            <span className="text-rose-300">Terlambat {r.lateMinutes} menit</span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-amber-300">
                        Kontrol Waktu Jeda Absen (Realtime)
                      </h3>
                      <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-200 font-bold">
                        Aktif: {appState.cooldownSeconds} detik
                      </span>
                    </div>

                    <div className="flex flex-wrap items-end gap-3">
                      <div className="flex-1 min-w-[160px]">
                        <label className="block text-xs text-indigo-200 mb-1">
                          Atur Waktu Jeda (Detik)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={cooldownInput}
                          onChange={(e) => setCooldownInput(e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-white/20 px-3.5 py-2.5 text-sm text-white"
                        />
                      </div>

                      <button
                        onClick={async () => {
                          const ok = await dispatchAction("UPDATE_COOLDOWN", {
                            cooldownSeconds: Number(cooldownInput || 0),
                          });
                          if (ok) {
                            showToast(
                              "ok",
                              `Waktu jeda diubah menjadi ${cooldownInput} detik & langsung aktif di karyawan!`
                            );
                          }
                        }}
                        className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-400 hover:bg-emerald-300 text-slate-950 transition"
                      >
                        Simpan Waktu Jeda
                      </button>

                      <button
                        onClick={async () => {
                          const ok = await dispatchAction("RESET_COOLDOWN");
                          if (ok) {
                            showToast(
                              "ok",
                              "Waktu jeda di-RESET! Semua karyawan langsung aktif kembali sekarang."
                            );
                          }
                        }}
                        className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-rose-500 hover:bg-rose-400 text-white shadow-lg transition"
                      >
                        Reset Waktu Sekarang
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/10 border border-white/15 p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-cyan-300">
                        Pengaturan Radius & Titik GPS Kantor
                      </h3>
                      <span className="text-xs px-2.5 py-1 rounded-lg bg-cyan-400/20 text-cyan-200 font-bold">
                        Radius: {appState.gpsRadiusMeters}m
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-indigo-200 mb-1">Latitude</label>
                        <input
                          type="text"
                          value={latInput}
                          onChange={(e) => setLatInput(e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-white/20 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-indigo-200 mb-1">Longitude</label>
                        <input
                          type="text"
                          value={lngInput}
                          onChange={(e) => setLngInput(e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-white/20 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-indigo-200 mb-1">
                          Radius GPS (Meter)
                        </label>
                        <input
                          type="number"
                          min={5}
                          value={radiusInput}
                          onChange={(e) => setRadiusInput(e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-white/20 px-3 py-2 text-sm text-white font-bold text-cyan-300"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        onClick={() => {
                          if (!userCoords) {
                            showToast("err", "GPS perangkat admin belum aktif.");
                            return;
                          }
                          setLatInput(String(userCoords.lat));
                          setLngInput(String(userCoords.lng));
                          showToast("ok", "Koordinat lokasi Anda saat ini berhasil diisi.");
                        }}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/20"
                      >
                        Ambil Titik Lokasi Saya
                      </button>

                      <button
                        onClick={async () => {
                          const ok = await dispatchAction("UPDATE_GPS", {
                            officeLat: Number(latInput),
                            officeLng: Number(lngInput),
                            gpsRadiusMeters: Number(radiusInput || 100),
                          });
                          if (ok) {
                            showToast(
                              "ok",
                              `Koordinat & Radius GPS (${radiusInput}m) berhasil disimpan ke server!`
                            );
                          }
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-extrabold bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition"
                      >
                        Simpan Radius & GPS
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-6 space-y-3">
                    <h3 className="text-base font-extrabold">
                      Logo Utama Perusahaan (Di Bawah Judul Absensi)
                    </h3>
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        type="text"
                        value={companyNameInput}
                        onChange={(e) => setCompanyNameInput(e.target.value)}
                        placeholder="Nama Perusahaan"
                        className="flex-1 min-w-[180px] rounded-xl bg-slate-900 border border-white/20 px-3.5 py-2 text-sm text-white"
                      />
                      <button
                        onClick={async () => {
                          const ok = await dispatchAction("UPDATE_LOGO", {
                            companyLogo: appState.companyLogo,
                            companyName: companyNameInput,
                          });
                          if (ok) showToast("ok", "Nama perusahaan diperbarui!");
                        }}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-500 hover:bg-indigo-400"
                      >
                        Simpan Nama
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <label className="cursor-pointer px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-400 text-slate-950 hover:bg-emerald-300">
                        Upload / Ganti Logo Utama
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>

                      {appState.companyLogo && (
                        <button
                          onClick={async () => {
                            const ok = await dispatchAction("UPDATE_LOGO", { companyLogo: "" });
                            if (ok) showToast("ok", "Logo utama dihapus.");
                          }}
                          className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-500/30 hover:bg-rose-500/50 text-rose-200 border border-rose-400/30"
                        >
                          Hapus Logo
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/10 border border-white/15 p-6 space-y-3">
                    <h3 className="text-base font-extrabold">Keamanan & PIN Admin</h3>
                    <p className="text-xs text-indigo-200">
                      PIN Admin aktif saat ini: <span className="font-bold">{appState.adminPin}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        type="text"
                        value={newAdminPin}
                        onChange={(e) => setNewAdminPin(e.target.value)}
                        placeholder="PIN Admin Baru (min 4 digit)"
                        className="flex-1 rounded-xl bg-slate-900 border border-white/20 px-3.5 py-2 text-sm text-white"
                      />
                      <button
                        onClick={async () => {
                          const ok = await dispatchAction("UPDATE_ADMIN_PIN", {
                            adminPin: newAdminPin,
                          });
                          if (ok) {
                            setNewAdminPin("");
                            showToast("ok", "PIN Admin berhasil diperbarui secara realtime!");
                          }
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950"
                      >
                        Update PIN Admin
                      </button>
                      <button
                        onClick={() => setIsAdminLoggedIn(false)}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-500/30 hover:bg-rose-500/50 text-rose-200"
                      >
                        Logout Admin
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/10 border border-white/15 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-extrabold">
                      Manajemen Karyawan, Shift & Keterlambatan Bulanan
                    </h3>
                    <button
                      onClick={async () => {
                        const ok = await dispatchAction("RESET_LATE");
                        if (ok) showToast("ok", "Catatan keterlambatan bulanan semua karyawan di-reset!");
                      }}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-400/30"
                    >
                      Reset Keterlambatan Bulanan
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-black/20 p-3.5 rounded-xl">
                    <input
                      type="text"
                      value={newEmpName}
                      onChange={(e) => setNewEmpName(e.target.value)}
                      placeholder="Nama Karyawan"
                      className="rounded-lg bg-slate-900 border border-white/20 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={newEmpRole}
                      onChange={(e) => setNewEmpRole(e.target.value)}
                      placeholder="Jabatan"
                      className="rounded-lg bg-slate-900 border border-white/20 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={newEmpPin}
                      onChange={(e) => setNewEmpPin(e.target.value)}
                      placeholder="PIN Login"
                      className="rounded-lg bg-slate-900 border border-white/20 px-3 py-2 text-xs text-white"
                    />
                    <select
                      value={newEmpShift}
                      onChange={(e) => setNewEmpShift(e.target.value)}
                      className="rounded-lg bg-slate-900 border border-white/20 px-3 py-2 text-xs text-white"
                    >
                      {SHIFT_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          Shift {s}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={async () => {
                        if (!newEmpName.trim()) return;
                        const ok = await dispatchAction("ADD_EMPLOYEE", {
                          employee: {
                            name: newEmpName.trim(),
                            role: newEmpRole.trim() || "Staff",
                            pin: newEmpPin.trim() || "1234",
                            shift: newEmpShift,
                          },
                        });
                        if (ok) {
                          setNewEmpName("");
                          setNewEmpPin("");
                          showToast("ok", "Karyawan baru ditambahkan!");
                        }
                      }}
                      className="rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs py-2"
                    >
                      + Tambah Anggota
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs md:text-sm">
                      <thead>
                        <tr className="border-b border-white/15 text-indigo-200">
                          <th className="py-2 px-3">ID</th>
                          <th className="py-2 px-3">Nama</th>
                          <th className="py-2 px-3">PIN</th>
                          <th className="py-2 px-3">Shift (P/M Terkunci)</th>
                          <th className="py-2 px-3">Telat Bulan Ini</th>
                          <th className="py-2 px-3">Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {appState.employees.map((emp) => {
                          const isLockedPM = emp.shift === "P/M";
                          return (
                            <tr key={emp.id} className="border-b border-white/10">
                              <td className="py-2 px-3 font-mono text-xs">{emp.id}</td>
                              <td className="py-2 px-3 font-bold">{emp.name}</td>
                              <td className="py-2 px-3 font-mono">{emp.pin}</td>
                              <td className="py-2 px-3">
                                <select
                                  disabled={isLockedPM}
                                  value={emp.shift}
                                  onChange={async (e) => {
                                    const updatedList = appState.employees.map((item) =>
                                      item.id === emp.id ? { ...item, shift: e.target.value } : item
                                    );
                                    await dispatchAction("UPDATE_SHIFTS", {
                                      employees: updatedList,
                                    });
                                    showToast("ok", `Shift ${emp.name} diperbarui!`);
                                  }}
                                  className="rounded-lg bg-slate-900 border border-white/20 px-2.5 py-1 text-xs disabled:opacity-60"
                                >
                                  {SHIFT_OPTIONS.map((s) => (
                                    <option key={s} value={s}>
                                      {s} {s === "P/M" ? "(Terkunci)" : ""}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-2 px-3">
                                {emp.monthlyLateCount}x ({emp.monthlyLateMinutes}m)
                              </td>
                              <td className="py-2 px-3 flex gap-2">
                                <button
                                  onClick={() =>
                                    dispatchAction("RESET_LATE", { employeeId: emp.id })
                                  }
                                  className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-200 text-xs font-bold"
                                >
                                  Reset Telat
                                </button>
                                <button
                                  onClick={() =>
                                    dispatchAction("DELETE_EMPLOYEE", { employeeId: emp.id })
                                  }
                                  className="px-2.5 py-1 rounded bg-rose-500/20 text-rose-200 text-xs font-bold"
                                >
                                  Hapus
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/10 border border-white/15 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-extrabold">
                        Database Rekap Absensi & CSV (Edit / Hapus Permanen)
                      </h3>
                      <p className="text-xs text-indigo-200">
                        Setiap perubahan edit atau hapus langsung tersimpan permanen ke Turso & CSV
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        onClick={handleExportCsv}
                        className="px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow"
                      >
                        Download CSV Terbaru
                      </button>
                      {appState.records.length > 0 && (
                        <button
                          onClick={async () => {
                            const ok = await dispatchAction("DELETE_ALL_RECORDS");
                            if (ok) showToast("ok", "Seluruh data log CSV berhasil dibersihkan permanen.");
                          }}
                          className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600/80 hover:bg-rose-500 text-white"
                        >
                          Hapus Semua Log CSV
                        </button>
                      )}
                    </div>
                  </div>

                  {editingRecord && (
                    <div className="rounded-xl bg-slate-900 border border-amber-400/50 p-4 space-y-3">
                      <p className="text-xs font-extrabold uppercase text-amber-300">
                        Edit Permanen Data Absensi: {editingRecord.employeeName} ({editingRecord.date})
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-white/70">Tanggal</label>
                          <input
                            type="text"
                            value={editingRecord.date}
                            onChange={(e) =>
                              setEditingRecord({ ...editingRecord, date: e.target.value })
                            }
                            className="w-full rounded bg-slate-800 border border-white/20 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-white/70">Jam Masuk</label>
                          <input
                            type="text"
                            value={editingRecord.clockIn}
                            onChange={(e) =>
                              setEditingRecord({ ...editingRecord, clockIn: e.target.value })
                            }
                            className="w-full rounded bg-slate-800 border border-white/20 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-white/70">Jam Keluar</label>
                          <input
                            type="text"
                            value={editingRecord.clockOut}
                            onChange={(e) =>
                              setEditingRecord({ ...editingRecord, clockOut: e.target.value })
                            }
                            className="w-full rounded bg-slate-800 border border-white/20 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-white/70">Status</label>
                          <select
                            value={editingRecord.status}
                            onChange={(e) =>
                              setEditingRecord({ ...editingRecord, status: e.target.value })
                            }
                            className="w-full rounded bg-slate-800 border border-white/20 px-2.5 py-1.5 text-xs"
                          >
                            <option value="Tepat Waktu">Tepat Waktu</option>
                            <option value="Terlambat">Terlambat</option>
                            <option value="Izin">Izin</option>
                            <option value="Sakit">Sakit</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-white/70">Menit Telat</label>
                          <input
                            type="number"
                            value={editingRecord.lateMinutes}
                            onChange={(e) =>
                              setEditingRecord({
                                ...editingRecord,
                                lateMinutes: Number(e.target.value || 0),
                              })
                            }
                            className="w-full rounded bg-slate-800 border border-white/20 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            const ok = await dispatchAction("EDIT_RECORD", {
                              record: editingRecord,
                            });
                            if (ok) {
                              setEditingRecord(null);
                              showToast("ok", "Data CSV berhasil diubah secara permanen!");
                            }
                          }}
                          className="px-4 py-1.5 rounded-lg text-xs font-extrabold bg-emerald-400 text-slate-950"
                        >
                          Simpan Perubahan Permanen
                        </button>
                        <button
                          onClick={() => setEditingRecord(null)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white/15"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs md:text-sm">
                      <thead>
                        <tr className="border-b border-white/15 text-indigo-200">
                          <th className="py-2.5 px-3">Tanggal</th>
                          <th className="py-2.5 px-3">Nama Karyawan</th>
                          <th className="py-2.5 px-3">Masuk</th>
                          <th className="py-2.5 px-3">Keluar</th>
                          <th className="py-2.5 px-3">Shift</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Jarak</th>
                          <th className="py-2.5 px-3">Aksi Permanen</th>
                        </tr>
                      </thead>
                      <tbody>
                        {appState.records.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-6 text-center text-white/60">
                              Belum ada data absensi tercatat.
                            </td>
                          </tr>
                        ) : (
                          appState.records.map((rec) => (
                            <tr key={rec.id} className="border-b border-white/10 hover:bg-white/5">
                              <td className="py-2.5 px-3">{rec.date}</td>
                              <td className="py-2.5 px-3 font-bold">{rec.employeeName}</td>
                              <td className="py-2.5 px-3 text-emerald-300 font-bold">
                                {rec.clockIn}
                              </td>
                              <td className="py-2.5 px-3 text-amber-300 font-bold">
                                {rec.clockOut}
                              </td>
                              <td className="py-2.5 px-3">{rec.shift}</td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-xs font-bold ${
                                    rec.status === "Terlambat"
                                      ? "bg-rose-500/30 text-rose-200"
                                      : "bg-emerald-500/30 text-emerald-200"
                                  }`}
                                >
                                  {rec.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">{rec.distanceMeters}m</td>
                              <td className="py-2.5 px-3 flex gap-2">
                                <button
                                  onClick={() => setEditingRecord(rec)}
                                  className="px-2.5 py-1 rounded bg-amber-400/20 hover:bg-amber-400/40 text-amber-200 text-xs font-bold"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={async () => {
                                    const ok = await dispatchAction("DELETE_RECORD", {
                                      recordId: rec.id,
                                    });
                                    if (ok) {
                                      showToast("ok", "Baris data dihapus permanen dari server!");
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded bg-rose-500/25 hover:bg-rose-500/45 text-rose-200 text-xs font-bold"
                                >
                                  Hapus Permanen
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
