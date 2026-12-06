"use client";

import React, { useState, useEffect, useCallback } from "react";

type RoleType = "ADMIN" | "MANAGER" | "STAFF";

interface UserAccount {
  id: number;
  emp_code: string;
  full_name: string;
  role: RoleType;
  department: string;
  pin_code: string;
}

const ADMIN_LOGGED_KEY = "absensi_v12_admin_logged_in";
const ADMIN_CODE_KEY = "absensi_v12_admin_code";
const STAFF_LOGGED_KEY = "absensi_v12_staff_logged_in";
const STAFF_CODE_KEY = "absensi_v12_staff_code";
const STAFF_ID_KEY = "absensi_v12_staff_id";
const DEVICE_LOCK_KEY = "absensi_v12_device_locked_karyawan";

const ACCOUNTS: UserAccount[] = [
  {
    id: 1,
    emp_code: "ADM-001",
    full_name: "Admin Operasional",
    role: "ADMIN",
    department: "Administrator",
    pin_code: "0000",
  },
  {
    id: 2,
    emp_code: "MGR-001",
    full_name: "Manager Operasional",
    role: "MANAGER",
    department: "Manajemen",
    pin_code: "2026",
  },
  {
    id: 3,
    emp_code: "AP-SCRTY-MPI.22112026.0001",
    full_name: "ANGGAR PERMADI",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "1001",
  },
  {
    id: 4,
    emp_code: "DDS-SCRTY-MPI.22112026.0002",
    full_name: "DANAR SETIAN SUGIYANTO",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0002",
  },
  {
    id: 5,
    emp_code: "JRA-SCRTY-MPI.22112026.0003",
    full_name: "JULDA REKSA ADI",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0003",
  },
  {
    id: 6,
    emp_code: "LJ-SCRTY-MPI.22112026.0004",
    full_name: "LATIF JUNIYANTON",
    role: "STAFF",
    department: "Security Dormitory Batang",
    pin_code: "0004",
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
    // Abaikan jika storage diblokir browser
  }
}

function safeRemoveStorage(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Abaikan jika storage diblokir browser
  }
}

export default function Page() {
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

  const [infoBanner, setInfoBanner] = useState<string>("");

  useEffect(() => {
    const admFlag = safeGetStorage(ADMIN_LOGGED_KEY) === "1";
    const admCode = (safeGetStorage(ADMIN_CODE_KEY) || "ADM-001")
      .trim()
      .toUpperCase();
    const admUser =
      ACCOUNTS.find(
        (u) =>
          (u.role === "ADMIN" || u.role === "MANAGER") &&
          u.emp_code.toUpperCase() === admCode
      ) || ACCOUNTS[0];

    setIsAdminAuthed(admFlag);
    setActiveAdminCode(admUser.emp_code);
    setActiveAdminName(admUser.full_name);
    setAdminIdInput(admUser.emp_code);

    const stfFlag = safeGetStorage(STAFF_LOGGED_KEY) === "1";
    const stfCode = safeGetStorage(STAFF_CODE_KEY).trim().toUpperCase();
    const stfUser = stfFlag
      ? ACCOUNTS.find(
          (u) => u.role === "STAFF" && u.emp_code.toUpperCase() === stfCode
        ) || null
      : null;

    if (stfUser) {
      setIsStaffAuthed(true);
      setActiveStaffCode(stfUser.emp_code);
      setActiveStaffName(stfUser.full_name);
    } else {
      setIsStaffAuthed(false);
      setActiveStaffCode("");
      setActiveStaffName("");
    }

    // Selalu utamakan jalur Admin & buka pop-up bila belum login Admin
    setActiveTab("ADMIN");
    setAdminPopupOpen(!admFlag);
  }, []);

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

  const handleAdminSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAdminError("");

    const code = adminIdInput.trim().toUpperCase();
    const pin = adminPinInput.trim();

    if (!code || !pin) {
      setAdminError("Masukkan ID Admin dan PIN Admin.");
      return;
    }

    const found = ACCOUNTS.find(
      (u) =>
        (u.role === "ADMIN" || u.role === "MANAGER") &&
        u.emp_code.toUpperCase() === code &&
        u.pin_code === pin
    );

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

  const handleStaffSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStaffError("");

    const code = staffIdInput.trim().toUpperCase();
    const pin = staffPinInput.trim();

    if (!code || !pin) {
      setStaffError("Masukkan ID Karyawan dan PIN Karyawan.");
      return;
    }

    const found = ACCOUNTS.find(
      (u) =>
        u.role === "STAFF" &&
        (u.emp_code.toUpperCase() === code ||
          u.full_name.toUpperCase() === code) &&
        u.pin_code === pin
    );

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

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 p-4">
      <div className="max-w-lg mx-auto space-y-4">
        {infoBanner && (
          <div className="p-3 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow">
            {infoBanner}
          </div>
        )}

        <div className="bg-white rounded-2xl p-4 shadow border border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-sm font-extrabold uppercase">
                Akses Admin &amp; Karyawan
              </h1>
              <p className="text-xs text-slate-500">
                Sesi terpisah agar tidak saling bentrok
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenAdminPopup}
              className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shrink-0"
            >
              Pop-Up Login Admin
            </button>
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
            <h2 className="text-xs font-extrabold uppercase">Panel Admin</h2>

            {isAdminAuthed ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs">
                  <div className="font-extrabold text-blue-950">
                    {activeAdminName} ({activeAdminCode})
                  </div>
                  <div className="text-blue-800">Status: Terlogin Admin</div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleOpenAdminPopup}
                    className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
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
              Login Khusus Karyawan
            </h2>

            {isStaffAuthed ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs">
                  <div className="font-extrabold text-sky-950">
                    {activeStaffName} ({activeStaffCode})
                  </div>
                  <div className="text-sky-800">Status: Terlogin Karyawan</div>
                </div>
                <button
                  type="button"
                  onClick={handleStaffLogout}
                  className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                >
                  Keluar Karyawan
                </button>
              </div>
            ) : (
              <form onSubmit={handleStaffSubmit} className="space-y-3">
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

        {adminPopupOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
            <form
              onSubmit={handleAdminSubmit}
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
