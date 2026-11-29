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

const ADMIN_AUTH_KEY = "absensi_v12_admin_auth";
const ADMIN_CODE_KEY = "absensi_v12_admin_emp_code";
const ADMIN_PIN_MAP_KEY = "absensi_v12_admin_pin_map";
const STAFF_SESSION_KEY = "absensi_v12_staff_logged_in";
const STAFF_EMP_KEY = "absensi_v12_staff_emp_id";
const STAFF_EMP_CODE_KEY = "absensi_v12_staff_emp_code";
const DEVICE_LOCK_KEY = "absensi_v12_device_locked_karyawan";
const PIN_MAP_KEY = "absensi_v12_pin_map";
const CACHE_KEY = "absensi_v12_cache";

const DEFAULT_USERS: Employee[] = [
  {
    id: 1,
    emp_code: "ADM-001",
    full_name: "Admin Operasional",
    role: "ADMIN",
    department: "Administrator",
    pin_code: "0000",
    shift_start_time: "07.00",
  },
  {
    id: 2,
    emp_code: "MGR-001",
    full_name: "Manager Operasional",
    role: "MANAGER",
    department: "Manajemen",
    pin_code: "2026",
    shift_start_time: "07.00",
  },
  {
    id: 3,
    emp_code: "AP-SCRTY-MPI.22112026.0001",
    full_name: "ANGGAR PERMADI",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "1001",
    shift_start_time: "07.00",
  },
  {
    id: 4,
    emp_code: "DDS-SCRTY-MPI.22112026.0002",
    full_name: "DANAR SETIAN SUGIYANTO",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0002",
    shift_start_time: "15.00",
  },
  {
    id: 5,
    emp_code: "JRA-SCRTY-MPI.22112026.0003",
    full_name: "JULDA REKSA ADI",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0003",
    shift_start_time: "23.00",
  },
  {
    id: 6,
    emp_code: "LJ-SCRTY-MPI.22112026.0004",
    full_name: "LATIF JUNIYANTON",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0004",
    shift_start_time: "07.00",
  },
];

function loadPinMapSafe(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const merged: Record<string, string> = {};
    [PIN_MAP_KEY, ADMIN_PIN_MAP_KEY].forEach((key) => {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        Object.entries(parsed).forEach(([k, v]) => {
          const code = String(k || "").trim().toUpperCase();
          const pin = String(v ?? "").trim();
          if (code && pin) merged[code] = pin;
        });
      }
    });
    return merged;
  } catch {
    return {};
  }
}

function savePinMapSafe(map: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PIN_MAP_KEY, JSON.stringify(map));
    localStorage.setItem(ADMIN_PIN_MAP_KEY, JSON.stringify(map));
  } catch {
    // Abaikan error storage
  }
}

export default function AdminDanKaryawanLoginPage() {
  const [employees, setEmployees] = useState<Employee[]>(DEFAULT_USERS);
  const [pinMap, setPinMap] = useState<Record<string, string>>(() =>
    loadPinMapSafe()
  );

  // Sesi terpisah Admin vs Karyawan
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [activeAdminCode, setActiveAdminCode] = useState<string>("ADM-001");

  const [isStaffLoggedIn, setIsStaffLoggedIn] = useState<boolean>(false);
  const [activeStaffCode, setActiveStaffCode] = useState<string>("");

  const [activeView, setActiveView] = useState<"ADMIN" | "KARYAWAN">("ADMIN");

  // State Pop-Up Login Admin
  const [adminPopupOpen, setAdminPopupOpen] = useState<boolean>(false);
  const [adminLoginId, setAdminLoginId] = useState<string>("ADM-001");
  const [adminLoginPin, setAdminLoginPin] = useState<string>("");
  const [adminLoginError, setAdminLoginError] = useState<string>("");

  // State Form Login Khusus Karyawan
  const [staffLoginId, setStaffLoginId] = useState<string>("");
  const [staffLoginPin, setStaffLoginPin] = useState<string>("");
  const [staffLoginError, setStaffLoginError] = useState<string>("");

  const [toast, setToast] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const showToast = useCallback((type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  }, []);

  const openAdminLoginPopup = useCallback(() => {
    setAdminLoginError("");
    setAdminLoginPin("");
    setAdminLoginId((prev) => (prev.trim() ? prev : activeAdminCode || "ADM-001"));
    setActiveView("ADMIN");
    setAdminPopupOpen(true);
  }, [activeAdminCode]);

  const forceOpenAdminPopup = useCallback(() => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(STAFF_SESSION_KEY);
      localStorage.removeItem(STAFF_EMP_KEY);
      localStorage.removeItem(STAFF_EMP_CODE_KEY);
      localStorage.removeItem(DEVICE_LOCK_KEY);
      localStorage.removeItem(ADMIN_AUTH_KEY);
    }
    setIsStaffLoggedIn(false);
    setActiveStaffCode("");
    setIsAdminLoggedIn(false);
    setActiveView("ADMIN");
    setAdminLoginId("ADM-001");
    setAdminLoginPin("");
    setAdminLoginError("");
    setAdminPopupOpen(true);
    showToast("ok", "Sesi lama dibersihkan. Silakan masuk lewat Pop-Up Login Admin.");
  }, [showToast]);

  const syncFromStorageAndServer = useCallback(async () => {
    if (typeof window === "undefined") return;
    const pins = loadPinMapSafe();
    setPinMap(pins);

    let list: Employee[] = [...DEFAULT_USERS];
    try {
      const rawCache = localStorage.getItem(CACHE_KEY);
      if (rawCache) {
        const parsed = JSON.parse(rawCache);
        if (Array.isArray(parsed?.employees) && parsed.employees.length > 0) {
          list = parsed.employees as Employee[];
        }
      }
    } catch {
      // Abaikan
    }

    if (navigator.onLine) {
      try {
        const res = await fetch(`/api/absen?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (
            data?.ok &&
            Array.isArray(data.employees) &&
            data.employees.length > 0
          ) {
            list = data.employees as Employee[];
          }
          if (data?.pinMap && typeof data.pinMap === "object") {
            Object.entries(data.pinMap as Record<string, unknown>).forEach(
              ([k, v]) => {
                const code = String(k || "").trim().toUpperCase();
                const pin = String(v ?? "").trim();
                if (code && pin) pins[code] = pin;
              }
            );
            setPinMap({ ...pins });
            savePinMapSafe(pins);
          }
        }
      } catch {
        // Fallback lokal
      }
    }

    setEmployees(list);

    const adminAuthed = localStorage.getItem(ADMIN_AUTH_KEY) === "1";
    const savedAdminCode = (localStorage.getItem(ADMIN_CODE_KEY) || "ADM-001")
      .trim()
      .toUpperCase();
    setIsAdminLoggedIn(adminAuthed);
    setActiveAdminCode(savedAdminCode);

    const staffAuthed = localStorage.getItem(STAFF_SESSION_KEY) === "1";
    const savedStaffCode = (localStorage.getItem(STAFF_EMP_CODE_KEY) || "")
      .trim()
      .toUpperCase();
    setIsStaffLoggedIn(staffAuthed && Boolean(savedStaffCode));
    setActiveStaffCode(savedStaffCode);

    if (adminAuthed) {
      setActiveView("ADMIN");
      setAdminPopupOpen(false);
    } else {
      // Prioritaskan jalur Admin & pop-up login Admin agar tidak nyangkut ke karyawan
      setActiveView("ADMIN");
      setAdminPopupOpen(true);
    }
  }, []);

  useEffect(() => {
    void syncFromStorageAndServer();
  }, [syncFromStorageAndServer]);

  const resolveEffectivePin = useCallback(
    (emp: Employee): string => {
      const code = String(emp.emp_code || "").trim().toUpperCase();
      return (
        (code && pinMap[code] !== undefined ? String(pinMap[code]).trim() : "") ||
        String(emp.pin_code ?? "").trim()
      );
    },
    [pinMap]
  );

  const handleAdminPopupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminLoginError("");

    const codeInput = adminLoginId.trim().toUpperCase();
    const pinInput = adminLoginPin.trim();

    if (!codeInput || !pinInput) {
      setAdminLoginError("Masukkan ID Admin dan PIN Admin.");
      return;
    }

    const adminCandidates = employees.filter(
      (u) => u.role === "ADMIN" || u.role === "MANAGER"
    );

    let matchedAdmin = adminCandidates.find((u) => {
      const uCode = String(u.emp_code || "").trim().toUpperCase();
      const uName = String(u.full_name || "").trim().toUpperCase();
      const matchId = uCode === codeInput || uName === codeInput;
      return matchId && resolveEffectivePin(u) === pinInput;
    });

    if (!matchedAdmin && navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "VERIFY_LOGIN",
            payload: { emp_code: codeInput, pin_code: pinInput },
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          const cand = data?.matchedEmployee as Employee | undefined;
          if (cand && (cand.role === "ADMIN" || cand.role === "MANAGER")) {
            matchedAdmin = cand;
          }
        }
      } catch {
        // Fallback lokal
      }
    }

    if (!matchedAdmin) {
      setAdminLoginError(
        "ID Admin atau PIN Admin salah. Default Admin: ADM-001 / 0000."
      );
      return;
    }

    const resolvedCode = String(matchedAdmin.emp_code || codeInput)
      .trim()
      .toUpperCase();
    const nextPins = { ...loadPinMapSafe(), [resolvedCode]: pinInput };
    setPinMap(nextPins);
    savePinMapSafe(nextPins);

    localStorage.setItem(ADMIN_AUTH_KEY, "1");
    localStorage.setItem(ADMIN_CODE_KEY, resolvedCode);
    localStorage.removeItem(DEVICE_LOCK_KEY);

    setIsAdminLoggedIn(true);
    setActiveAdminCode(resolvedCode);
    setActiveView("ADMIN");
    setAdminPopupOpen(false);
    setAdminLoginPin("");
    showToast(
      "ok",
      `Login Admin berhasil: ${matchedAdmin.full_name} (${resolvedCode})`
    );
  };

  const handleAdminLogout = () => {
    localStorage.removeItem(ADMIN_AUTH_KEY);
    setIsAdminLoggedIn(false);
    setAdminLoginPin("");
    setAdminLoginError("");
    setActiveView("ADMIN");
    setAdminPopupOpen(true);
    showToast(
      "ok",
      "Anda keluar dari sesi Admin. Klik Login Admin untuk masuk ulang."
    );
  };

  const handleStaffLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffLoginError("");

    const codeInput = staffLoginId.trim().toUpperCase();
    const pinInput = staffLoginPin.trim();

    if (!codeInput || !pinInput) {
      setStaffLoginError("Masukkan ID Karyawan dan PIN Karyawan.");
      return;
    }

    const staffCandidates = employees.filter((u) => u.role === "STAFF");
    let matchedStaff = staffCandidates.find((u) => {
      const uCode = String(u.emp_code || "").trim().toUpperCase();
      const uName = String(u.full_name || "").trim().toUpperCase();
      const matchId = uCode === codeInput || uName === codeInput;
      return matchId && resolveEffectivePin(u) === pinInput;
    });

    if (!matchedStaff && navigator.onLine) {
      try {
        const res = await fetch("/api/absen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "VERIFY_LOGIN",
            payload: { emp_code: codeInput, pin_code: pinInput },
          }),
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          const cand = data?.matchedEmployee as Employee | undefined;
          if (cand && cand.role === "STAFF") {
            matchedStaff = cand;
          }
        }
      } catch {
        // Fallback lokal
      }
    }

    if (!matchedStaff) {
      setStaffLoginError(
        "ID Karyawan atau PIN Karyawan tidak cocok. Periksa kembali data dari Admin."
      );
      return;
    }

    const resolvedCode = String(matchedStaff.emp_code || codeInput)
      .trim()
      .toUpperCase();
    const nextPins = { ...loadPinMapSafe(), [resolvedCode]: pinInput };
    setPinMap(nextPins);
    savePinMapSafe(nextPins);

    localStorage.setItem(STAFF_SESSION_KEY, "1");
    localStorage.setItem(STAFF_EMP_KEY, String(matchedStaff.id));
    localStorage.setItem(STAFF_EMP_CODE_KEY, resolvedCode);

    setIsStaffLoggedIn(true);
    setActiveStaffCode(resolvedCode);
    setActiveView("KARYAWAN");
    setStaffLoginPin("");
    showToast("ok", `Login Karyawan berhasil: ${matchedStaff.full_name}`);
  };

  const handleStaffLogout = () => {
    localStorage.removeItem(STAFF_SESSION_KEY);
    localStorage.removeItem(STAFF_EMP_KEY);
    localStorage.removeItem(STAFF_EMP_CODE_KEY);
    setIsStaffLoggedIn(false);
    setActiveStaffCode("");
    setStaffLoginPin("");
    showToast("ok", "Sesi Karyawan ditutup.");
  };

  const activeAdminUser = useMemo(
    () =>
      employees.find(
        (u) =>
          (u.role === "ADMIN" || u.role === "MANAGER") &&
          u.emp_code.toUpperCase() === activeAdminCode.toUpperCase()
      ) || employees[0],
    [employees, activeAdminCode]
  );

  const activeStaffUser = useMemo(
    () =>
      employees.find(
        (u) =>
          u.role === "STAFF" &&
          u.emp_code.toUpperCase() === activeStaffCode.toUpperCase()
      ) || null,
    [employees, activeStaffCode]
  );

  return (
    <div className="min-h-screen bg-[#ECEFF4] text-slate-900 p-3 sm:p-5">
      <div className="max-w-xl mx-auto space-y-4">
        {toast && (
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold text-white shadow ${
              toast.type === "ok" ? "bg-emerald-600" : "bg-rose-600"
            }`}
          >
            {toast.text}
          </div>
        )}

        <header className="bg-[#0B1220] text-white rounded-2xl p-4 shadow space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-sm font-extrabold uppercase tracking-wide">
                Portal Akses Admin &amp; Karyawan
              </h1>
              <p className="text-[11px] text-slate-300">
                Sesi Admin &amp; Karyawan terpisah agar tidak saling bentrok
              </p>
            </div>
            <button
              type="button"
              onClick={openAdminLoginPopup}
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold shrink-0"
            >
              {isAdminLoggedIn ? "Ganti / Login Admin" : "Login Admin (Pop-Up)"}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveView("ADMIN");
                if (!isAdminLoggedIn) {
                  openAdminLoginPopup();
                }
              }}
              className={`py-2 rounded-lg text-xs font-extrabold ${
                activeView === "ADMIN"
                  ? "bg-indigo-600 text-white"
                  : "bg-white/10 text-slate-200 hover:bg-white/15"
              }`}
            >
              Jalur Admin {isAdminLoggedIn ? "(Aktif)" : "(Perlu Login)"}
            </button>

            <button
              type="button"
              onClick={() => setActiveView("KARYAWAN")}
              className={`py-2 rounded-lg text-xs font-extrabold ${
                activeView === "KARYAWAN"
                  ? "bg-sky-600 text-white"
                  : "bg-white/10 text-slate-200 hover:bg-white/15"
              }`}
            >
              Jalur Karyawan {isStaffLoggedIn ? "(Aktif)" : "(Login ID & PIN)"}
            </button>
          </div>

          <button
            type="button"
            onClick={forceOpenAdminPopup}
            className="w-full py-2 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-[11px] font-extrabold"
          >
            Reset Sesi &amp; Buka Pop-Up Login Admin
          </button>
        </header>

        {activeView === "ADMIN" && (
          <section className="bg-white rounded-2xl p-4 border-t-4 border-t-indigo-600 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold uppercase text-slate-800">
                Status Server Administrator
              </h2>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                  isAdminLoggedIn
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-rose-100 text-rose-800"
                }`}
              >
                {isAdminLoggedIn ? "ADMIN TERLOGIN" : "BELUM LOGIN ADMIN"}
              </span>
            </div>

            {isAdminLoggedIn && activeAdminUser ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs space-y-1">
                  <div className="font-extrabold text-indigo-950">
                    {activeAdminUser.full_name} ({activeAdminUser.emp_code})
                  </div>
                  <div className="text-[11px] text-slate-700">
                    Role: <b>{activeAdminUser.role}</b> • Departemen:{" "}
                    {activeAdminUser.department}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={openAdminLoginPopup}
                    className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    Buka Pop-Up Login Admin
                  </button>
                  <button
                    type="button"
                    onClick={handleAdminLogout}
                    className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                  >
                    Keluar Admin
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                <p className="text-xs text-amber-950">
                  Sesi Admin sedang tertutup. Klik tombol di bawah untuk membuka{" "}
                  <b>Pop-Up Login Admin</b> dan masuk ulang.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={openAdminLoginPopup}
                    className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold"
                  >
                    Buka Pop-Up Login Admin
                  </button>
                  <button
                    type="button"
                    onClick={forceOpenAdminPopup}
                    className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold"
                  >
                    Reset Sesi &amp; Masuk Admin
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {activeView === "KARYAWAN" && (
          <section className="bg-white rounded-2xl p-4 border-t-4 border-t-sky-600 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold uppercase text-slate-800">
                Login Khusus Anggota Karyawan
              </h2>
              <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-extrabold">
                KHUSUS KARYAWAN
              </span>
            </div>

            {isStaffLoggedIn && activeStaffUser ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs space-y-1">
                  <div className="font-extrabold text-sky-950">
                    {activeStaffUser.full_name} ({activeStaffUser.emp_code})
                  </div>
                  <div className="text-[11px] text-slate-700">
                    Departemen: {activeStaffUser.department} • Shift:{" "}
                    {activeStaffUser.shift_start_time || "07.00"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleStaffLogout}
                  className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                >
                  Keluar Akun Karyawan
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleStaffLoginSubmit(e)}
                className="space-y-2.5"
              >
                {staffLoginError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                    {staffLoginError}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    ID Karyawan
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: LJ-SCRTY-MPI.22112026.0004"
                    value={staffLoginId}
                    onChange={(e) => setStaffLoginId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold uppercase"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    PIN Karyawan
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    placeholder="Masukkan PIN Karyawan"
                    value={staffLoginPin}
                    onChange={(e) => setStaffLoginPin(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tracking-widest"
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
          </section>
        )}

        {adminPopupOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
            <form
              onSubmit={(e) => void handleAdminPopupSubmit(e)}
              className="max-w-sm w-full bg-white rounded-2xl p-5 shadow-2xl border border-slate-200 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div>
                  <h3 className="text-xs font-extrabold uppercase text-slate-900">
                    Pop-Up Login Admin
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    Khusus masuk ke server Administrator (tidak bentrok dengan
                    Karyawan)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminPopupOpen(false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold"
                >
                  Tutup
                </button>
              </div>

              {adminLoginError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-700">
                  {adminLoginError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  ID Admin
                </label>
                <input
                  type="text"
                  value={adminLoginId}
                  onChange={(e) => setAdminLoginId(e.target.value)}
                  placeholder="ADM-001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  PIN Admin
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value={adminLoginPin}
                  onChange={(e) => setAdminLoginPin(e.target.value)}
                  placeholder="PIN Admin (default: 0000)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-center tracking-widest"
                />
              </div>

              <div className="space-y-2">
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold"
                >
                  Masuk Server Admin
                </button>
                <button
                  type="button"
                  onClick={forceOpenAdminPopup}
                  className="w-full py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                >
                  Reset Sesi Karyawan &amp; Muat Ulang Form Admin
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
