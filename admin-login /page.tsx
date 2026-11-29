"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";

type RoleType = "ADMIN" | "MANAGER" | "STAFF";
type ServerMode = "ADMIN" | "MANAGER" | "KARYAWAN";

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

  const [serverMode, setServerMode] = useState<ServerMode>("ADMIN");
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [activeAdminCode, setActiveAdminCode] = useState<string>("ADM-001");

  const [isStaffLoggedIn, setIsStaffLoggedIn] = useState<boolean>(false);
  const [activeStaffCode, setActiveStaffCode] = useState<string>("");

  // Pop-Up Login Admin terbuka saat belum login Admin & tidak sedang memilih Karyawan
  const [adminPopupOpen, setAdminPopupOpen] = useState<boolean>(true);
  const [targetAdminRole, setTargetAdminRole] = useState<"ADMIN" | "MANAGER">(
    "ADMIN"
  );
  const [adminLoginId, setAdminLoginId] = useState<string>("ADM-001");
  const [adminLoginPin, setAdminLoginPin] = useState<string>("");
  const [adminLoginError, setAdminLoginError] = useState<string>("");

  // Form Login Khusus Karyawan (hanya muncul jika user menekan "Masuk ke Karyawan")
  const [staffLoginId, setStaffLoginId] = useState<string>("");
  const [staffLoginPin, setStaffLoginPin] = useState<string>("");
  const [staffLoginError, setStaffLoginError] = useState<string>("");

  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const openAdminPopup = useCallback(
    (roleType: "ADMIN" | "MANAGER" = "ADMIN") => {
      setTargetAdminRole(roleType);
      setServerMode(roleType);
      setAdminLoginError("");
      setAdminLoginPin("");
      setAdminLoginId(roleType === "MANAGER" ? "MGR-001" : "ADM-001");
      setAdminPopupOpen(true);
    },
    []
  );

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

    // Jangan otomatis mengalihkan ke KARYAWAN saat membuka halaman login Admin
    if (adminAuthed) {
      setServerMode(savedAdminCode.startsWith("MGR") ? "MANAGER" : "ADMIN");
      setAdminPopupOpen(false);
    } else {
      setServerMode("ADMIN");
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
          // Abaikan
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

  const handleAdminPopupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminLoginError("");

    const codeInput = adminLoginId.trim().toUpperCase();
    const pinInput = adminLoginPin.trim();

    if (!codeInput || !pinInput) {
      setAdminLoginError("Masukkan ID dan PIN terlebih dahulu.");
      return;
    }

    const allowedRoles: RoleType[] =
      targetAdminRole === "MANAGER" ? ["MANAGER", "ADMIN"] : ["ADMIN", "MANAGER"];
    const candidates = employees.filter((u) => allowedRoles.includes(u.role));

    let matched = candidates.find((u) => {
      const uCode = String(u.emp_code || "").trim().toUpperCase();
      const uName = String(u.full_name || "").trim().toUpperCase();
      return (
        (uCode === codeInput || uName === codeInput) &&
        resolveEffectivePin(u) === pinInput
      );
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
        "ID atau PIN salah. Default Admin: ADM-001 / 0000 • Manager: MGR-001 / 2026."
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
    setServerMode(matched.role === "MANAGER" ? "MANAGER" : "ADMIN");
    setAdminPopupOpen(false);
    setAdminLoginPin("");
    setBanner({
      type: "ok",
      text: `Login berhasil: ${matched.full_name} (${resolvedCode})`,
    });
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffLoginError("");

    const codeInput = staffLoginId.trim().toUpperCase();
    const pinInput = staffLoginPin.trim();

    if (!codeInput || !pinInput) {
      setStaffLoginError("Masukkan ID Karyawan dan PIN Karyawan.");
      return;
    }

    const staffList = employees.filter((u) => u.role === "STAFF");
    let matched = staffList.find((u) => {
      const uCode = String(u.emp_code || "").trim().toUpperCase();
      const uName = String(u.full_name || "").trim().toUpperCase();
      return (
        (uCode === codeInput || uName === codeInput) &&
        resolveEffectivePin(u) === pinInput
      );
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
    setServerMode("KARYAWAN");
    setAdminPopupOpen(false);
    setStaffLoginPin("");
    setBanner({
      type: "ok",
      text: `Login Karyawan berhasil: ${matched.full_name}`,
    });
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
        {banner && (
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold text-white shadow ${
              banner.type === "ok" ? "bg-emerald-600" : "bg-rose-600"
            }`}
          >
            {banner.text}
          </div>
        )}

        <section className="bg-white rounded-2xl p-4 border-t-4 border-t-emerald-500 border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-xs font-extrabold uppercase text-slate-900">
                Server Absensi Pro • Login Terpisah
              </h1>
              <p className="text-[11px] text-slate-500">
                Mode saat ini: <b>{serverMode}</b>
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAdminPopup("ADMIN")}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold"
            >
              Pop-Up Login Admin
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => openAdminPopup("ADMIN")}
              className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
            >
              Buka Server ADMIN (Pop-Up)
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => openAdminPopup("MANAGER")}
                className="py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-200"
              >
                Ke Server Manager
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminPopupOpen(false);
                  setServerMode("KARYAWAN");
                }}
                className="py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold border border-sky-200"
              >
                Masuk ke Karyawan
              </button>
            </div>
          </div>

          {isAdminLoggedIn && activeAdminUser && (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-extrabold text-blue-950">
                  Admin Aktif: {activeAdminUser.full_name} (
                  {activeAdminUser.emp_code})
                </div>
                <div className="text-[11px] text-blue-800">
                  Role: {activeAdminUser.role}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem(ADMIN_AUTH_KEY);
                  setIsAdminLoggedIn(false);
                  openAdminPopup("ADMIN");
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
              >
                Keluar Admin
              </button>
            </div>
          )}
        </section>

        {serverMode === "KARYAWAN" && !adminPopupOpen && (
          <section className="bg-white rounded-2xl p-4 border-t-4 border-t-sky-600 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase text-slate-800">
                Login Khusus Karyawan
              </h2>
              <button
                type="button"
                onClick={() => openAdminPopup("ADMIN")}
                className="text-[11px] font-bold text-blue-600 hover:underline"
              >
                Kembali ke Login Admin
              </button>
            </div>

            {isStaffLoggedIn && activeStaffUser ? (
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs flex items-center justify-between gap-2">
                <div>
                  <div className="font-extrabold text-sky-950">
                    {activeStaffUser.full_name} ({activeStaffUser.emp_code})
                  </div>
                  <div className="text-[11px] text-slate-700">
                    {activeStaffUser.department}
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
                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                >
                  Keluar Karyawan
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleStaffSubmit(e)}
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
                    value={staffLoginId}
                    onChange={(e) => setStaffLoginId(e.target.value)}
                    placeholder="Contoh: LJ-SCRTY-MPI.22112026.0004"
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
                    value={staffLoginPin}
                    onChange={(e) => setStaffLoginPin(e.target.value)}
                    placeholder="PIN Karyawan"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-center tracking-widest"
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
                    Pop-Up Login {targetAdminRole}
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    Tidak dialihkan ke Karyawan • PIN default Admin: 0000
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
                  ID {targetAdminRole}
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
                  PIN {targetAdminRole}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value={adminLoginPin}
                  onChange={(e) => setAdminLoginPin(e.target.value)}
                  placeholder="Masukkan PIN (0000)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-center tracking-widest"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
              >
                Buka Server {targetAdminRole}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
