"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";

type RoleType = "ADMIN" | "MANAGER" | "STAFF";

interface Employee {
  id: number;
  emp_code: string;
  full_name: string;
  role: RoleType;
  department: string;
  pin_code: string;
  shift_start_time?: string;
}

interface AttendanceLog {
  client_uuid: string;
  tanggal: string;
  emp_code: string;
  full_name: string;
  entry_type: "CLOCK_IN" | "CLOCK_OUT" | string;
  punched_at: string;
  jadwal_berangkat: string;
  telat_menit: number;
  status: string;
  koordinat_gps?: string;
  jarak_meter?: number;
  mode_rekam?: string;
  qr_id?: string;
}

const ADMIN_LOGGED_KEY = "absensi_v12_admin_logged_in";
const ADMIN_CODE_KEY = "absensi_v12_admin_code";
const STAFF_LOGGED_KEY = "absensi_v12_staff_logged_in";
const STAFF_CODE_KEY = "absensi_v12_staff_code";
const STAFF_ID_KEY = "absensi_v12_staff_id";
const DEVICE_LOCK_KEY = "absensi_v12_device_locked_karyawan";
const CACHE_KEY = "absensi_v12_gsheet_cache";
const OFFLINE_QUEUE_KEY = "absensi_v12_offline_queue";

const DEFAULT_ACCOUNTS: Employee[] = [
  {
    id: 1,
    emp_code: "ADM-001",
    full_name: "Admin Operasional",
    role: "ADMIN",
    department: "Administrator",
    pin_code: "0000",
    shift_start_time: "07:00",
  },
  {
    id: 2,
    emp_code: "MGR-001",
    full_name: "Manager Operasional",
    role: "MANAGER",
    department: "Manajemen",
    pin_code: "2026",
    shift_start_time: "07:00",
  },
  {
    id: 3,
    emp_code: "AP-SCRTY-MPI.22112026.0001",
    full_name: "ANGGAR PERMADI",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "1001",
    shift_start_time: "07:00",
  },
  {
    id: 4,
    emp_code: "DDS-SCRTY-MPI.22112026.0002",
    full_name: "DANAR SETIAN SUGIYANTO",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0002",
    shift_start_time: "15:00",
  },
  {
    id: 5,
    emp_code: "JRA-SCRTY-MPI.22112026.0003",
    full_name: "JULDA REKSA ADI",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0003",
    shift_start_time: "23:00",
  },
  {
    id: 6,
    emp_code: "LJ-SCRTY-MPI.22112026.0004",
    full_name: "LATIF JUNIYANTON",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0004",
    shift_start_time: "07:00",
  },
  {
    id: 7,
    emp_code: "KRY-001",
    full_name: "Budi Santoso",
    role: "STAFF",
    department: "Operasional",
    pin_code: "1234",
    shift_start_time: "07:00",
  },
];

function safeGetStorage(key: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function safeSetStorage(key: string, val: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // Abaikan error storage
  }
}

function safeRemoveStorage(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Abaikan error storage
  }
}

function loadOfflineQueue(): AttendanceLog[] {
  const raw = safeGetStorage(OFFLINE_QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AttendanceLog[]) : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(queue: AttendanceLog[]): void {
  safeSetStorage(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
}

function normalizeRole(rawRole: unknown): RoleType {
  const r = String(rawRole || "STAFF").trim().toUpperCase();
  if (r === "ADMIN") return "ADMIN";
  if (r === "MANAGER") return "MANAGER";
  return "STAFF";
}

function parseMinutes(hhmm: string): number {
  const clean = String(hhmm || "07:00").replace(".", ":").trim();
  const [hStr, mStr] = clean.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 7 * 60;
  return h * 60 + m;
}

export default function Page() {
  const [employees, setEmployees] = useState<Employee[]>(DEFAULT_ACCOUNTS);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<AttendanceLog[]>(() =>
    loadOfflineQueue()
  );
  const [syncing, setSyncing] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<"ADMIN" | "KARYAWAN">("ADMIN");
  const [adminPopupOpen, setAdminPopupOpen] = useState<boolean>(true);

  const [isAdminAuthed, setIsAdminAuthed] = useState<boolean>(false);
  const [adminIdInput, setAdminIdInput] = useState<string>("ADM-001");
  const [adminPinInput, setAdminPinInput] = useState<string>("");
  const [adminError, setAdminError] = useState<string>("");
  const [activeAdminName, setActiveAdminName] =
    useState<string>("Admin Operasional");
  const [activeAdminCode, setActiveAdminCode] = useState<string>("ADM-001");

  const [isStaffAuthed, setIsStaffAuthed] = useState<boolean>(false);
  const [staffIdInput, setStaffIdInput] = useState<string>("");
  const [staffPinInput, setStaffPinInput] = useState<string>("");
  const [staffError, setStaffError] = useState<string>("");
  const [activeStaffName, setActiveStaffName] = useState<string>("");
  const [activeStaffCode, setActiveStaffCode] = useState<string>("");

  const [gpsText, setGpsText] = useState<string>("-6.914744, 109.712890");
  const [qrInput, setQrInput] = useState<string>("KANTOR-UTAMA-01");
  const [infoBanner, setInfoBanner] = useState<string>("");

  const flushOfflineQueue = useCallback(async () => {
    const currentQueue = loadOfflineQueue();
    setOfflineQueue(currentQueue);

    if (currentQueue.length === 0) {
      setInfoBanner("Tidak ada antrean offline yang perlu dikirim.");
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setInfoBanner(
        `Masih offline. ${currentQueue.length} data absen tersimpan aman di antrean lokal.`
      );
      return;
    }

    setSyncing(true);
    const remaining: AttendanceLog[] = [];
    let sentCount = 0;

    for (const item of currentQueue) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: item.entry_type === "CLOCK_OUT" ? "CLOCK_OUT" : "CLOCK_IN",
            payload: { ...item, mode_rekam: "Online (Synced)" },
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok) {
          sentCount += 1;
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }

    saveOfflineQueue(remaining);
    setOfflineQueue(remaining);
    setSyncing(false);

    if (sentCount > 0 && remaining.length === 0) {
      setInfoBanner(
        `Berhasil menyinkronkan ${sentCount} antrean offline ke Google Sheets.`
      );
    } else if (sentCount > 0) {
      setInfoBanner(
        `Terkirim ${sentCount} antrean, sisa ${remaining.length} menunggu koneksi stabil.`
      );
    } else {
      setInfoBanner(
        `Gagal mengirim antrean (${remaining.length} data tetap aman di HP).`
      );
    }
  }, []);

  const syncFromServer = useCallback(async () => {
    setSyncing(true);
    let latestEmployees: Employee[] = DEFAULT_ACCOUNTS;

    try {
      const rawCache = safeGetStorage(CACHE_KEY);
      if (rawCache) {
        const cached = JSON.parse(rawCache);
        if (Array.isArray(cached?.employees) && cached.employees.length > 0) {
          latestEmployees = cached.employees as Employee[];
          setEmployees(latestEmployees);
        }
        if (Array.isArray(cached?.logs)) {
          setLogs(cached.logs as AttendanceLog[]);
        }
      }

      if (typeof navigator !== "undefined" && navigator.onLine) {
        const res = await fetch(`/api/absen?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok) {
            const nextEmployees: Employee[] = Array.isArray(data.employees)
              ? data.employees.map(
                  (row: Record<string, unknown>, idx: number) => ({
                    id: Number(row.id || idx + 1),
                    emp_code: String(row.emp_code || "")
                      .trim()
                      .toUpperCase(),
                    full_name: String(row.full_name || "").trim(),
                    role: normalizeRole(row.role),
                    department: String(
                      row.department || "Security Dormitory Batang"
                    ).trim(),
                    pin_code: String(row.pin_code ?? "0000").trim(),
                    shift_start_time: String(
                      row.shift_start_time || "07:00"
                    ).trim(),
                  })
                )
              : latestEmployees;

            const nextLogs: AttendanceLog[] = Array.isArray(data.logs)
              ? (data.logs as AttendanceLog[])
              : [];

            if (nextEmployees.length > 0) {
              latestEmployees = nextEmployees;
              setEmployees(nextEmployees);
            }
            setLogs(nextLogs);

            safeSetStorage(
              CACHE_KEY,
              JSON.stringify({
                employees: latestEmployees,
                logs: nextLogs,
                updatedAt: new Date().toISOString(),
              })
            );
          }
        }
      }
    } catch {
      // Tetap pakai cache lokal jika gagal memuat server
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const admFlag = safeGetStorage(ADMIN_LOGGED_KEY) === "1";
    const admCode = (safeGetStorage(ADMIN_CODE_KEY) || "ADM-001")
      .trim()
      .toUpperCase();
    const admUser =
      DEFAULT_ACCOUNTS.find(
        (u) =>
          (u.role === "ADMIN" || u.role === "MANAGER") &&
          u.emp_code.toUpperCase() === admCode
      ) || DEFAULT_ACCOUNTS[0];

    setIsAdminAuthed(admFlag);
    setActiveAdminCode(admUser.emp_code);
    setActiveAdminName(admUser.full_name);
    setAdminIdInput(admUser.emp_code);

    const stfFlag = safeGetStorage(STAFF_LOGGED_KEY) === "1";
    const stfCode = safeGetStorage(STAFF_CODE_KEY).trim().toUpperCase();
    const stfUser = stfFlag
      ? DEFAULT_ACCOUNTS.find(
          (u) => u.role === "STAFF" && u.emp_code.toUpperCase() === stfCode
        ) || null
      : null;

    if (stfUser) {
      setIsStaffAuthed(true);
      setActiveStaffCode(stfUser.emp_code);
      setActiveStaffName(stfUser.full_name);
    }

    setOfflineQueue(loadOfflineQueue());
    setActiveTab("ADMIN");
    setAdminPopupOpen(!admFlag);

    void syncFromServer();

    if (typeof navigator !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsText(
            `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`
          );
        },
        () => {
          // Pertahankan koordinat default bila izin lokasi ditolak
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    }
  }, [syncFromServer]);

  const handleOpenAdminPopup = useCallback(() => {
    setAdminError("");
    setAdminPinInput("");
    setActiveTab("ADMIN");
    setAdminPopupOpen(true);
  }, []);

  const handleResetAndOpenAdmin = useCallback(() => {
    safeRemoveStorage(ADMIN_LOGGED_KEY);
    safeRemoveStorage(STAFF_LOGGED_KEY);
    safeRemoveStorage(STAFF_CODE_KEY);
    safeRemoveStorage(STAFF_ID_KEY);
    safeRemoveStorage(DEVICE_LOCK_KEY);

    setIsAdminAuthed(false);
    setIsStaffAuthed(false);
    setActiveStaffCode("");
    setActiveStaffName("");
    setAdminIdInput("ADM-001");
    setAdminPinInput("");
    setAdminError("");
    setActiveTab("ADMIN");
    setAdminPopupOpen(true);
    setInfoBanner(
      "Sesi direset. Silakan masuk lewat Pop-Up Login Admin (ID: ADM-001, PIN: 0000)."
    );
  }, []);

  const handleAdminSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAdminError("");

    const code = adminIdInput.trim().toUpperCase();
    const pin = adminPinInput.trim();

    if (!code || !pin) {
      setAdminError("Masukkan ID Admin dan PIN Admin.");
      return;
    }

    let found = employees.find(
      (u) =>
        (u.role === "ADMIN" || u.role === "MANAGER") &&
        u.emp_code.toUpperCase() === code &&
        String(u.pin_code).trim() === pin
    );

    if (!found && typeof navigator !== "undefined" && navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "VERIFY_LOGIN",
            payload: { emp_code: code, pin_code: pin },
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          const cand = data?.matchedEmployee as Employee | undefined;
          if (cand && (cand.role === "ADMIN" || cand.role === "MANAGER")) {
            found = { ...cand, role: normalizeRole(cand.role) };
          }
        }
      } catch {
        // Fallback lokal
      }
    }

    if (!found) {
      setAdminError(
        "ID atau PIN Admin salah. Default Admin: ADM-001 / PIN: 0000."
      );
      return;
    }

    safeSetStorage(ADMIN_LOGGED_KEY, "1");
    safeSetStorage(ADMIN_CODE_KEY, found.emp_code);
    safeRemoveStorage(DEVICE_LOCK_KEY);

    setIsAdminAuthed(true);
    setActiveAdminCode(found.emp_code);
    setActiveAdminName(found.full_name);
    setAdminPinInput("");
    setAdminPopupOpen(false);
    setActiveTab("ADMIN");
    setInfoBanner(`Login Admin berhasil: ${found.full_name} (${found.emp_code})`);
    void syncFromServer();
  };

  const handleAdminLogout = () => {
    safeRemoveStorage(ADMIN_LOGGED_KEY);
    setIsAdminAuthed(false);
    setAdminPinInput("");
    setAdminError("");
    setActiveTab("ADMIN");
    setAdminPopupOpen(true);
    setInfoBanner("Sesi Admin ditutup. Silakan login ulang lewat pop-up.");
  };

  const handleStaffSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStaffError("");

    const code = staffIdInput.trim().toUpperCase();
    const pin = staffPinInput.trim();

    if (!code || !pin) {
      setStaffError("Masukkan ID Karyawan dan PIN Karyawan.");
      return;
    }

    let found = employees.find(
      (u) =>
        u.role === "STAFF" &&
        (u.emp_code.toUpperCase() === code ||
          u.full_name.toUpperCase() === code) &&
        String(u.pin_code).trim() === pin
    );

    if (!found && typeof navigator !== "undefined" && navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "VERIFY_LOGIN",
            payload: { emp_code: code, pin_code: pin },
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          const cand = data?.matchedEmployee as Employee | undefined;
          if (cand && normalizeRole(cand.role) === "STAFF") {
            found = { ...cand, role: "STAFF" };
          }
        }
      } catch {
        // Fallback lokal
      }
    }

    if (!found) {
      setStaffError("ID Karyawan atau PIN Karyawan tidak cocok.");
      return;
    }

    safeSetStorage(STAFF_LOGGED_KEY, "1");
    safeSetStorage(STAFF_CODE_KEY, found.emp_code);
    safeSetStorage(STAFF_ID_KEY, String(found.id));

    setIsStaffAuthed(true);
    setActiveStaffCode(found.emp_code);
    setActiveStaffName(found.full_name);
    setStaffPinInput("");
    setActiveTab("KARYAWAN");
    setInfoBanner(`Login Karyawan berhasil: ${found.full_name}`);
    void syncFromServer();
  };

  const handleStaffLogout = () => {
    safeRemoveStorage(STAFF_LOGGED_KEY);
    safeRemoveStorage(STAFF_CODE_KEY);
    safeRemoveStorage(STAFF_ID_KEY);

    setIsStaffAuthed(false);
    setActiveStaffCode("");
    setActiveStaffName("");
    setStaffPinInput("");
    setInfoBanner("Sesi Karyawan ditutup.");
  };

  const activeStaffUser = useMemo(
    () =>
      employees.find(
        (u) =>
          u.role === "STAFF" &&
          u.emp_code.toUpperCase() === activeStaffCode.toUpperCase()
      ) || null,
    [employees, activeStaffCode]
  );

  const handlePunch = async (entryType: "CLOCK_IN" | "CLOCK_OUT") => {
    if (!activeStaffUser) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const jadwal = activeStaffUser.shift_start_time || "07:00";
    const diff = parseMinutes(`${hh}:${mm}`) - parseMinutes(jadwal);
    const telatMenit = entryType === "CLOCK_IN" ? Math.max(0, diff) : 0;
    const status =
      entryType === "CLOCK_OUT"
        ? "PULANG"
        : telatMenit > 10
        ? "TERLAMBAT"
        : "HADIR";

    const isOnline = typeof navigator !== "undefined" && navigator.onLine;
    const newLog: AttendanceLog = {
      client_uuid: `${activeStaffUser.emp_code}-${entryType}-${Date.now()}`,
      tanggal: now.toISOString().slice(0, 10),
      emp_code: activeStaffUser.emp_code,
      full_name: activeStaffUser.full_name,
      entry_type: entryType,
      punched_at: now.toISOString(),
      jadwal_berangkat: jadwal,
      telat_menit: telatMenit,
      status,
      koordinat_gps: gpsText,
      jarak_meter: 12,
      mode_rekam: isOnline ? "Online" : "Offline",
      qr_id: qrInput.trim().toUpperCase() || "KANTOR-UTAMA-01",
    };

    const nextLogs = [newLog, ...logs];
    setLogs(nextLogs);
    safeSetStorage(
      CACHE_KEY,
      JSON.stringify({
        employees,
        logs: nextLogs,
        updatedAt: now.toISOString(),
      })
    );

    let sentToServer = false;
    if (isOnline) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: entryType,
            payload: newLog,
          }),
        });
        const data = await res.json().catch(() => null);
        sentToServer = Boolean(res.ok && data?.ok);
      } catch {
        sentToServer = false;
      }
    }

    if (!sentToServer) {
      const nextQueue = [...loadOfflineQueue(), newLog];
      saveOfflineQueue(nextQueue);
      setOfflineQueue(nextQueue);
      setInfoBanner(
        `${entryType === "CLOCK_IN" ? "Absen Masuk" : "Absen Pulang"} masuk antrean offline (${nextQueue.length} menunggu sync).`
      );
    } else {
      setInfoBanner(
        `${entryType === "CLOCK_IN" ? "Absen Masuk" : "Absen Pulang"} tersimpan ke Google Sheets (${status}, Telat: ${telatMenit} mnt).`
      );
    }
  };

  const handleDownloadCsv = () => {
    const headers = [
      "Tanggal",
      "ID Karyawan",
      "Nama",
      "Jenis",
      "Waktu",
      "Jadwal",
      "Telat Menit",
      "Status",
      "Koordinat",
      "QR ID",
    ];
    const lines = [
      headers.join(","),
      ...logs.map((r) =>
        [
          r.tanggal,
          r.emp_code,
          `"${String(r.full_name || "").replace(/"/g, '""')}"`,
          r.entry_type,
          r.punched_at,
          r.jadwal_berangkat,
          r.telat_menit,
          r.status,
          `"${String(r.koordinat_gps || "").replace(/"/g, '""')}"`,
          r.qr_id || "",
        ].join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-absensi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 p-4">
      <div className="max-w-2xl mx-auto space-y-4">
        {infoBanner && (
          <div className="p-3 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow">
            {infoBanner}
          </div>
        )}

        <div className="bg-white rounded-2xl p-4 shadow border border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h1 className="text-sm font-extrabold uppercase">
                Absensi Admin &amp; Karyawan (Google Sheets + Offline)
              </h1>
              <p className="text-xs text-slate-500">
                {syncing
                  ? "Menyinkronkan data..."
                  : `${employees.length} akun • ${logs.length} log • ${offlineQueue.length} antrean offline`}
              </p>
            </div>
            <div className="flex gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => void flushOfflineQueue()}
                className="px-2.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold"
              >
                Sync Antrean Offline ({offlineQueue.length})
              </button>
              <button
                type="button"
                onClick={() => void syncFromServer()}
                className="px-2.5 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold"
              >
                Sync Data
              </button>
              <button
                type="button"
                onClick={handleOpenAdminPopup}
                className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
              >
                Pop-Up Login Admin
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab("ADMIN");
                if (!isAdminAuthed) {
                  handleOpenAdminPopup();
                }
              }}
              className={`py-2 rounded-lg text-xs font-extrabold ${
                activeTab === "ADMIN"
                  ? "bg-blue-600 text-white"
                  : "bg-slate-200 text-slate-800"
              }`}
            >
              Khusus Admin
            </button>

            <button
              type="button"
              onClick={() => {
                setAdminPopupOpen(false);
                setActiveTab("KARYAWAN");
              }}
              className={`py-2 rounded-lg text-xs font-extrabold ${
                activeTab === "KARYAWAN"
                  ? "bg-sky-600 text-white"
                  : "bg-slate-200 text-slate-800"
              }`}
            >
              Khusus Karyawan
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetAndOpenAdmin}
            className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
          >
            Reset Sesi &amp; Buka Pop-Up Login Admin
          </button>
        </div>

        {activeTab === "ADMIN" && (
          <div className="bg-white rounded-2xl p-4 shadow border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase">
                Panel Admin &amp; Rekap Data
              </h2>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Unduh CSV
              </button>
            </div>

            {isAdminAuthed ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs flex items-center justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-blue-950">
                      {activeAdminName} ({activeAdminCode})
                    </div>
                    <div className="text-blue-800">Status: Terlogin Admin</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleOpenAdminPopup}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold"
                    >
                      Pop-Up Admin
                    </button>
                    <button
                      type="button"
                      onClick={handleAdminLogout}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                    >
                      Keluar
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-slate-700">
                    Daftar Akun Tersinkron ({employees.length})
                  </div>
                  <div className="divide-y border rounded-xl border-slate-200 max-h-56 overflow-y-auto text-xs">
                    {employees.map((u) => (
                      <div
                        key={u.emp_code}
                        className="p-2.5 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold">{u.full_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {u.emp_code} • Shift {u.shift_start_time || "07:00"}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-extrabold">
                          {u.role}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-slate-600">
                  Sesi Admin belum aktif. Klik tombol di bawah untuk membuka
                  pop-up login Admin.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAdminPopup}
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
                >
                  Buka Pop-Up Login Admin
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === "KARYAWAN" && (
          <div className="bg-white rounded-2xl p-4 shadow border border-slate-200 space-y-3">
            <h2 className="text-xs font-extrabold uppercase">
              Portal &amp; Login Khusus Karyawan
            </h2>

            {isStaffAuthed && activeStaffUser ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs flex items-center justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-sky-950">
                      {activeStaffUser.full_name} ({activeStaffUser.emp_code})
                    </div>
                    <div className="text-sky-800">
                      {activeStaffUser.department} • Shift{" "}
                      {activeStaffUser.shift_start_time || "07:00"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleStaffLogout}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                  >
                    Keluar
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block font-bold mb-1">Koordinat GPS</label>
                    <input
                      type="text"
                      value={gpsText}
                      onChange={(e) => setGpsText(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Kode QR</label>
                    <input
                      type="text"
                      value={qrInput}
                      onChange={(e) => setQrInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePunch("CLOCK_IN")}
                    className="py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                  >
                    Absen Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePunch("CLOCK_OUT")}
                    className="py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold"
                  >
                    Absen Pulang
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleStaffSubmit(e)}
                className="space-y-3"
              >
                {staffError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold">
                    {staffError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold mb-1">
                    ID Karyawan
                  </label>
                  <input
                    type="text"
                    value={staffIdInput}
                    onChange={(e) => setStaffIdInput(e.target.value)}
                    placeholder="Contoh: LJ-SCRTY-MPI.22112026.0004"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    PIN Karyawan
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={staffPinInput}
                    onChange={(e) => setStaffPinInput(e.target.value)}
                    placeholder="PIN Karyawan"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold"
                >
                  Masuk Khusus Karyawan
                </button>
              </form>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl p-4 shadow border border-slate-200 space-y-2">
          <h2 className="text-xs font-extrabold uppercase">
            Log Absensi Terbaru ({logs.length})
          </h2>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada log absensi.</p>
          ) : (
            <div className="divide-y border rounded-xl border-slate-200 max-h-60 overflow-y-auto text-xs">
              {logs.map((row) => (
                <div
                  key={row.client_uuid}
                  className="p-2.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold">
                      {row.full_name} • {row.entry_type}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {row.tanggal} • Jadwal {row.jadwal_berangkat} • Telat{" "}
                      {row.telat_menit} mnt
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                      row.status === "TERLAMBAT"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {adminPopupOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
            <form
              onSubmit={(e) => void handleAdminSubmit(e)}
              className="w-full max-w-sm bg-white rounded-2xl p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between border-b pb-2">
                <h3 className="text-xs font-extrabold uppercase">
                  Pop-Up Login Admin
                </h3>
                <button
                  type="button"
                  onClick={() => setAdminPopupOpen(false)}
                  className="px-2.5 py-1 rounded bg-slate-100 text-xs font-bold"
                >
                  Tutup
                </button>
              </div>

              {adminError && (
                <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold">
                  {adminError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1">ID Admin</label>
                <input
                  type="text"
                  value={adminIdInput}
                  onChange={(e) => setAdminIdInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  PIN Admin (default: 0000)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={adminPinInput}
                  onChange={(e) => setAdminPinInput(e.target.value)}
                  placeholder="0000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-center tracking-widest"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
              >
                Masuk Server Admin
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
