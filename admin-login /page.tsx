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

export default function Page() {
  const [employees, setEmployees] = useState<Employee[]>(DEFAULT_USERS);
  const [pinMap, setPinMap] = useState<Record<string, string>>(() =>
    loadPinMapSafe()
  );

  // Sesi terpisah Admin & Karyawan
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [activeAdminCode, setActiveAdminCode] = useState<string>("ADM-001");

  const [isStaffLoggedIn, setIsStaffLoggedIn] = useState<boolean>(false);
  const [activeStaffCode, setActiveStaffCode] = useState<string>("");

  const [activeView, setActiveView] = useState<"ADMIN" | "KARYAWAN">("ADMIN");

  // Pop-Up Login Admin terbuka default agar langsung bisa masuk ulang
  const [adminPopupOpen, setAdminPopupOpen] = useState<boolean>(true);
  const [adminLoginId, setAdminLoginId] = useState<string>("ADM-001");
  const [adminLoginPin, setAdminLoginPin] = useState<string>("");
  const [adminLoginError, setAdminLoginError] = useState<string>("");

  // Form Login Khusus Karyawan
  const [staffLoginId, setStaffLoginId] = useState<string>("");
  const [staffLoginPin, setStaffLoginPin] = useState<string>("");
  const [staffLoginError, setStaffLoginError] = useState<string>("");

  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const notify = useCallback((type: "ok" | "err", text: string) => {
    setStatusMsg({ type, text });
  }, []);

  const clearAllSessionsAndOpenAdminPopup = useCallback(() => {
    if (typeof window !== "undefined") {
      [
        ADMIN_AUTH_KEY,
        STAFF_SESSION_KEY,
        STAFF_EMP_KEY,
        STAFF_EMP_CODE_KEY,
        DEVICE_LOCK_KEY,
      ].forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch {
          // Abaikan
        }
      });
    }
    setIsAdminLoggedIn(false);
    setIsStaffLoggedIn(false);
    setActiveStaffCode("");
    setActiveView("ADMIN");
    setAdminLoginId("ADM-001");
    setAdminLoginPin("");
    setAdminLoginError("");
    setAdminPopupOpen(true);
    notify(
      "ok",
      "Semua sesi lama direset. Silakan ketik PIN Admin (default: 0000) lalu klik Masuk Server Admin."
    );
  }, [notify]);

  const hardRefreshApp = useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Abaikan
    }
    const url = new URL(window.location.href);
    url.searchParams.set("_v", String(Date.now()));
    window.location.replace(url.toString());
  }, []);

  useEffect(() => {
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
      setActiveView("ADMIN");
      setAdminPopupOpen(true);
    }

    if (navigator.onLine) {
      void fetch(`/api/absen?t=${Date.now()}`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data) return;
          if (
            data?.ok &&
            Array.isArray(data.employees) &&
            data.employees.length > 0
          ) {
            setEmployees(data.employees as Employee[]);
          }
          if (data?.pinMap && typeof data.pinMap === "object") {
            const nextMap = { ...pins };
            Object.entries(data.pinMap as Record<string, unknown>).forEach(
              ([k, v]) => {
                const code = String(k || "").trim().toUpperCase();
                const pin = String(v ?? "").trim();
                if (code && pin) nextMap[code] = pin;
              }
            );
            setPinMap(nextMap);
            savePinMapSafe(nextMap);
          }
        })
        .catch(() => {
          // Abaikan jika endpoint belum tersedia
        });
    }
  }, []);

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

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminLoginError("");

    const codeInput = adminLoginId.trim().toUpperCase();
    const pinInput = adminLoginPin.trim();

    if (!codeInput || !pinInput) {
      setAdminLoginError("ID Admin dan PIN Admin wajib diisi.");
      return;
    }

    const adminList = employees.filter(
      (u) => u.role === "ADMIN" || u.role === "MANAGER"
    );

    let matched = adminList.find((u) => {
      const uCode = String(u.emp_code || "").trim().toUpperCase();
      const uName = String(u.full_name || "").trim().toUpperCase();
      return (uCode === codeInput || uName === codeInput) && resolveEffectivePin(u) === pinInput;
    });

    if (!matched && navigator.onLine) {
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
            matched = cand;
          }
        }
      } catch {
        // Fallback lokal
      }
    }

    if (!matched) {
      setAdminLoginError(
        "Login Admin gagal. Cek ID Admin (ADM-001) dan PIN Admin (default: 0000)."
      );
      return;
    }

    const resolvedCode = String(matched.emp_code || codeInput)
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
    notify("ok", `Berhasil masuk sebagai Admin: ${matched.full_name} (${resolvedCode})`);
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffLoginError("");

    const codeInput = staffLoginId.trim().toUpperCase();
    const pinInput = staffLoginPin.trim();

    if (!codeInput || !pinInput) {
      setStaffLoginError("ID Karyawan dan PIN Karyawan wajib diisi.");
      return;
    }

    const staffList = employees.filter((u) => u.role === "STAFF");
    let matched = staffList.find((u) => {
      const uCode = String(u.emp_code || "").trim().toUpperCase();
      const uName = String(u.full_name || "").trim().toUpperCase();
      return (uCode === codeInput || uName === codeInput) && resolveEffectivePin(u) === pinInput;
    });

    if (!matched && navigator.onLine) {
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
            matched = cand;
          }
        }
      } catch {
        // Fallback lokal
      }
    }

    if (!matched) {
      setStaffLoginError("ID Karyawan atau PIN Karyawan tidak sesuai.");
      return;
    }

    const resolvedCode = String(matched.emp_code || codeInput)
      .trim()
      .toUpperCase();
    const nextPins = { ...loadPinMapSafe(), [resolvedCode]: pinInput };
    setPinMap(nextPins);
    savePinMapSafe(nextPins);

    localStorage.setItem(STAFF_SESSION_KEY, "1");
    localStorage.setItem(STAFF_EMP_KEY, String(matched.id));
    localStorage.setItem(STAFF_EMP_CODE_KEY, resolvedCode);

    setIsStaffLoggedIn(true);
    setActiveStaffCode(resolvedCode);
    setActiveView("KARYAWAN");
    setStaffLoginPin("");
    notify("ok", `Berhasil masuk sebagai Karyawan: ${matched.full_name}`);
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
        {statusMsg && (
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold text-white shadow ${
              statusMsg.type === "ok" ? "bg-emerald-600" : "bg-rose-600"
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <header className="bg-[#0B1220] text-white rounded-2xl p-4 shadow space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-sm font-extrabold uppercase tracking-wide">
                Akses Khusus Admin &amp; Karyawan
              </h1>
              <p className="text-[11px] text-slate-300">
                Sesi terpisah agar login Admin &amp; Karyawan tidak saling bentrok
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveView("ADMIN");
                setAdminLoginError("");
                setAdminLoginPin("");
                setAdminPopupOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold shrink-0"
            >
              Pop-Up Login Admin
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveView("ADMIN");
                if (!isAdminLoggedIn) {
                  setAdminLoginError("");
                  setAdminLoginPin("");
                  setAdminPopupOpen(true);
                }
              }}
              className={`py-2 rounded-lg text-xs font-extrabold ${
                activeView === "ADMIN"
                  ? "bg-indigo-600 text-white"
                  : "bg-white/10 text-slate-200"
              }`}
            >
              Login / Panel Admin
            </button>
            <button
              type="button"
              onClick={() => setActiveView("KARYAWAN")}
              className={`py-2 rounded-lg text-xs font-extrabold ${
                activeView === "KARYAWAN"
                  ? "bg-sky-600 text-white"
                  : "bg-white/10 text-slate-200"
              }`}
            >
              Login Khusus Karyawan
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={clearAllSessionsAndOpenAdminPopup}
              className="py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold"
            >
              Reset Sesi &amp; Buka Admin
            </button>
            <button
              type="button"
              onClick={() => void hardRefreshApp()}
              className="py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-[11px] font-extrabold"
            >
              Bersihkan Cache &amp; Reload
            </button>
          </div>
        </header>

        {activeView === "ADMIN" && (
          <section className="bg-white rounded-2xl p-4 border-t-4 border-t-indigo-600 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase text-slate-800">
                Mode Administrator
              </h2>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                  isAdminLoggedIn
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {isAdminLoggedIn ? "ADMIN AKTIF" : "PERLU LOGIN ADMIN"}
              </span>
            </div>

            {isAdminLoggedIn && activeAdminUser ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs space-y-1">
                  <div className="font-extrabold text-indigo-950">
                    {activeAdminUser.full_name} ({activeAdminUser.emp_code})
                  </div>
                  <div className="text-[11px] text-slate-700">
                    Role: <b>{activeAdminUser.role}</b> • {activeAdminUser.department}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAdminLoginError("");
                      setAdminLoginPin("");
                      setAdminPopupOpen(true);
                    }}
                    className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    Buka Pop-Up Login Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem(ADMIN_AUTH_KEY);
                      setIsAdminLoggedIn(false);
                      setAdminLoginPin("");
                      setAdminPopupOpen(true);
                    }}
                    className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                  >
                    Keluar Admin
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                <p className="text-xs text-amber-950">
                  Klik tombol di bawah untuk membuka <b>Pop-Up Login Admin</b> dan masuk ulang.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAdminLoginError("");
                    setAdminLoginPin("");
                    setAdminPopupOpen(true);
                  }}
                  className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold"
                >
                  Buka Pop-Up Login Admin Sekarang
                </button>
              </div>
            )}
          </section>
        )}

        {activeView === "KARYAWAN" && (
          <section className="bg-white rounded-2xl p-4 border-t-4 border-t-sky-600 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase text-slate-800">
                Login Khusus Anggota Karyawan
              </h2>
              <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-extrabold">
                KARYAWAN
              </span>
            </div>

            {isStaffLoggedIn && activeStaffUser ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs space-y-1">
                  <div className="font-extrabold text-sky-950">
                    {activeStaffUser.full_name} ({activeStaffUser.emp_code})
                  </div>
                  <div className="text-[11px] text-slate-700">
                    {activeStaffUser.department} • Shift {activeStaffUser.shift_start_time || "07.00"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem(STAFF_SESSION_KEY);
                    localStorage.removeItem(STAFF_EMP_KEY);
                    localStorage.removeItem(STAFF_EMP_CODE_KEY);
                    setIsStaffLoggedIn(false);
                    setActiveStaffCode("");
                  }}
                  className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                >
                  Keluar Karyawan
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleStaffSubmit(e)} className="space-y-2.5">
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
                    placeholder="PIN Karyawan"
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
              onSubmit={(e) => void handleAdminSubmit(e)}
              className="max-w-sm w-full bg-white rounded-2xl p-5 shadow-2xl border border-slate-200 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div>
                  <h3 className="text-xs font-extrabold uppercase text-slate-900">
                    Pop-Up Login Admin
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    ID: ADM-001 • PIN default: 0000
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
                  placeholder="Masukkan PIN Admin (0000)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-center tracking-widest"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold"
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
