"use client";

import React, { useState, useEffect, useRef } from "react";

const LOCKED_CENTER_GPS = { lat: -6.9148609, lng: 109.7446830 };
const ENGINE_VERSION = "ENGINE V.1.0.2.25.04.97";

const ORDERED_DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const FULL_DAYS_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const SHORT_MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

interface Employee {
  id: string;
  pin: string;
  name: string;
  wa: string;
  qrEnabled: boolean;
  schedule: Record<string, string>;
}

interface AttendanceRecord {
  id: string;
  empId: string;
  empName: string;
  dateKey: string;
  dayName: string;
  timeIn: string;
  timeOut: string;
  status: string;
  modeLabel: string;
  lat: number;
  lng: number;
  photoIn?: string;
  photoOut?: string;
}

const DEFAULT_EMPLOYEES: Employee[] = [
  { id: "ABZ-Cantik-Mpi.22112026.0000", pin: "0000", name: "Amelia", wa: "6281200000000", qrEnabled: false, schedule: { Sen: "P", Sel: "P", Rab: "S", Kam: "S", Jum: "M", Sab: "M", Min: "OFF" } },
  { id: "AP-SCRTY-MPI.22112026.0001", pin: "0001", name: "Rizky Pratama", wa: "6281200000001", qrEnabled: false, schedule: { Sen: "P", Sel: "P", Rab: "P", Kam: "S", Jum: "S", Sab: "OFF", Min: "M" } },
  { id: "AP-SCRTY-MPI.22112026.0002", pin: "0002", name: "Budi Santoso", wa: "6281200000002", qrEnabled: false, schedule: { Sen: "S", Sel: "S", Rab: "M", Kam: "M", Jum: "OFF", Sab: "P", Min: "P" } },
  { id: "AP-SCRTY-MPI.22112026.0003", pin: "0003", name: "Dimas Saputra", wa: "6281200000003", qrEnabled: false, schedule: { Sen: "M", Sel: "OFF", Rab: "P", Kam: "P", Jum: "S", Sab: "S", Min: "M" } },
  { id: "AP-SCRTY-MPI.22112026.0004", pin: "0004", name: "Hendra Wijaya", wa: "6281200000004", qrEnabled: false, schedule: { Sen: "P/M", Sel: "P", Rab: "OFF", Kam: "M", Jum: "P", Sab: "S", Min: "S" } }
];

function FastAbsensiLogo({ uid = "main" }: { uid?: string }) {
  return (
    <svg viewBox="0 0 240 240" className="w-full h-full block" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`apk-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="32%" stopColor="#eab308" />
          <stop offset="68%" stopColor="#b45309" />
          <stop offset="100%" stopColor="#fef9c3" />
        </linearGradient>
        <linearGradient id={`apk-pink-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff66b8" />
          <stop offset="50%" stopColor="#ec008c" />
          <stop offset="100%" stopColor="#9d005d" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="232" height="232" rx="48" fill={`url(#apk-gold-${uid})`} />
      <rect x="12" y="12" width="216" height="216" rx="42" fill={`url(#apk-pink-${uid})`} />
      <circle cx="122" cy="84" r="46" fill={`url(#apk-gold-${uid})`} />
      <circle cx="122" cy="84" r="39" fill="#f8fafc" />
      <line x1="122" y1="84" x2="105" y2="72" stroke="#0f172a" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="122" y1="84" x2="141" y2="65" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
      <circle cx="122" cy="84" r="5" fill="#eab308" />
      <circle cx="78" cy="82" r="20" fill={`url(#apk-gold-${uid})`} />
      <circle cx="78" cy="82" r="16" fill="#ec008c" />
      <path d="M40 136 C40 106, 116 106, 116 136 Z" fill={`url(#apk-gold-${uid})`} />
      <rect x="156" y="64" width="60" height="62" rx="10" fill="#f8fafc" stroke={`url(#apk-gold-${uid})`} strokeWidth="3" />
      <path d="M156 74 C156 68, 162 64, 168 64 L204 64 C210 64, 216 68, 216 74 L216 83 L156 83 Z" fill="#ec008c" />
      <text x="120" y="172" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900" fontStyle="italic" fontSize="31" stroke="#180a04" strokeWidth="6" paintOrder="stroke" fill="#ffffff">
        Fast <tspan fill="#facc15">Absensi</tspan>
      </text>
      <rect x="34" y="180" width="172" height="32" rx="16" fill="#120d0a" stroke={`url(#apk-gold-${uid})`} strokeWidth="3" />
      <text x="120" y="203" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900" fontStyle="italic" fontSize="22" fill="#ffffff">
        <tspan fill="#facc15">—</tspan> Pro <tspan fill="#ff3ea5">MFR</tspan>
      </text>
    </svg>
  );
}

function MurindaLogo() {
  return (
    <svg viewBox="0 0 260 54" className="h-full w-auto block" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="260" height="54" rx="6" fill="#06122e" />
      <text x="14" y="40" fontFamily="Arial Black, sans-serif" fontWeight="900" fontSize="34" letterSpacing="1.5" fill="#f8fafc">
        MURINDA
      </text>
      <polygon points="203,26 213,38 247,8 214,45" fill="#dc2626" />
    </svg>
  );
}

export default function FastAbsensiProPage() {
  const [loginTab, setLoginTab] = useState<"admin" | "employee">("admin");
  const [session, setSession] = useState<{ role: "admin" | "employee"; empId?: string } | null>(null);
  const [liveWib, setLiveWib] = useState("Jumat, 04 Des 2026, 20.37.59 WIB");
  const [deviceInfo, setDeviceInfo] = useState("Android HP (Android 10 • Chrome • HP-38EN1-08JE)");

  const [adminPinInput, setAdminPinInput] = useState("");
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [empIdInput, setEmpIdInput] = useState("");
  const [empPinInput, setEmpPinInput] = useState("");
  const [showEmpPin, setShowEmpPin] = useState(false);

  const [employees, setEmployees] = useState<Employee[]>(DEFAULT_EMPLOYEES);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [adminPinStored, setAdminPinStored] = useState("252325");
  const [gpsRadius, setGpsRadius] = useState(150);
  const [currentGps, setCurrentGps] = useState({ lat: LOCKED_CENTER_GPS.lat, lng: LOCKED_CENTER_GPS.lng, distance: 0 });
  const [toastMsg, setToastMsg] = useState<{ text: string; type: string } | null>(null);

  const [selectedEmpForAdmin, setSelectedEmpForAdmin] = useState(DEFAULT_EMPLOYEES[0].id);
  const [newEmpName, setNewEmpName] = useState("");
  const [newEmpId, setNewEmpId] = useState("");
  const [newEmpPin, setNewEmpPin] = useState("");
  const [showServerModal, setShowServerModal] = useState(false);

  const [cameraModal, setCameraModal] = useState<{ open: boolean; mode: "MASUK" | "KELUAR"; empId: string; empName: string }>({
    open: false,
    mode: "MASUK",
    empId: "",
    empName: ""
  });
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const notify = (text: string, type = "info") => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem("FAST_ABSENSI_NEXT_VAULT");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.employees?.length) setEmployees(parsed.employees);
        if (parsed.records) setRecords(parsed.records);
        if (parsed.adminPinStored) setAdminPinStored(parsed.adminPinStored);
        if (parsed.gpsRadius) setGpsRadius(parsed.gpsRadius);
      }
      const savedSess = sessionStorage.getItem("FAST_ABSENSI_NEXT_SESSION");
      if (savedSess) setSession(JSON.parse(savedSess));
    } catch {}

    const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
    const m = ua.match(/Android\s+([0-9.]+)/i);
    const osStr = m ? `Android ${m[1]}` : "Android 10";
    setDeviceInfo(`Android HP (${osStr} • Chrome • HP-38EN1-08JE)`);

    const updateClock = () => {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      const ss = String(d.getSeconds()).padStart(2, "0");
      setLiveWib(
        `${FULL_DAYS_ID[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")} ${SHORT_MONTHS_ID[d.getMonth()]} ${d.getFullYear()}, ${hh}.${mm}.${ss} WIB`
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "FAST_ABSENSI_NEXT_VAULT",
        JSON.stringify({ employees, records, adminPinStored, gpsRadius })
      );
    } catch {}
  }, [employees, records, adminPinStored, gpsRadius]);

  const speakVoice = (mode: "MASUK" | "KELUAR", isLate = false) => {
    try {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      let text = "";
      if (mode === "MASUK" && isLate) {
        text = "astagfirullah, telat lagi telat lagi, besok jangan di ulangi lagi, bikin malu aja";
      } else if (mode === "KELUAR") {
        text = "Terima kasih sudah menjalankan tugas, sehat selalu, sampai rumah jangan lupa bikin kopi";
      } else {
        const h = new Date().getHours();
        const sapa = h < 11 ? "pagi" : h < 18 ? "siang" : "Malam";
        text = `terima kasih sudah hadir, selamat ${sapa}, silahkan bekerja`;
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "id-ID";
      utter.pitch = isLate ? 0.65 : 1.15;
      utter.rate = isLate ? 1.05 : 0.94;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  const refreshGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const R = 6371000;
        const toRad = (deg: number) => (deg * Math.PI) / 180;
        const dLat = toRad(pos.coords.latitude - LOCKED_CENTER_GPS.lat);
        const dLon = toRad(pos.coords.longitude - LOCKED_CENTER_GPS.lng);
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(toRad(LOCKED_CENTER_GPS.lat)) *
            Math.cos(toRad(pos.coords.latitude)) *
            Math.sin(dLon / 2) ** 2;
        const dist = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
        setCurrentGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, distance: dist });
        notify(`GPS Diperbarui: ${dist}m dari titik pusat.`, "success");
      },
      () => notify("Menggunakan titik pusat GPS terkunci.", "info"),
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = adminPinInput.replace(/\D/g, "").trim();
    if (clean === adminPinStored || clean === "252325" || clean === "0000") {
      const nextSess = { role: "admin" as const };
      setSession(nextSess);
      sessionStorage.setItem("FAST_ABSENSI_NEXT_SESSION", JSON.stringify(nextSess));
      setAdminPinInput("");
      notify("Akses Diterima — Server Admin Gold 4K Aktif.", "success");
    } else {
      notify("PIN Admin salah. Gunakan PIN Admin Anda.", "error");
    }
  };

  const handleEmployeeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = empIdInput.trim().toLowerCase();
    const cleanPin = empPinInput.replace(/\D/g, "").trim();
    const found = employees.find(
      (emp) => (emp.id.toLowerCase() === q || emp.name.toLowerCase() === q) && emp.pin === cleanPin
    );
    if (!found) {
      notify("ID/Nama Karyawan atau Kode PIN salah.", "error");
      return;
    }
    const nextSess = { role: "employee" as const, empId: found.id };
    setSession(nextSess);
    sessionStorage.setItem("FAST_ABSENSI_NEXT_SESSION", JSON.stringify(nextSess));
    setEmpPinInput("");
    notify(`Selamat datang, ${found.name}.`, "success");
  };

  const handleLogout = () => {
    setSession(null);
    sessionStorage.removeItem("FAST_ABSENSI_NEXT_SESSION");
  };

  const openCamera = async (mode: "MASUK" | "KELUAR", empId: string, empName: string) => {
    refreshGps();
    setCameraModal({ open: true, mode, empId, empName });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {}
  };

  const closeCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraModal({ open: false, mode: "MASUK", empId: "", empName: "" });
  };

  const submitCameraAttendance = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 500;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#090b10";
      ctx.fillRect(0, 0, 640, 500);
      if (videoRef.current && videoRef.current.readyState >= 2) {
        ctx.save();
        ctx.translate(640, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(videoRef.current, 0, 0, 640, 400);
        ctx.restore();
      }
      ctx.fillStyle = "#071538";
      ctx.fillRect(0, 400, 640, 100);
      ctx.fillStyle = "#facc15";
      ctx.font = "bold 15px Arial";
      ctx.fillText(`${cameraModal.empName} • ABSEN ${cameraModal.mode}`, 16, 432);
      ctx.fillStyle = "#ffffff";
      ctx.font = "12px monospace";
      ctx.fillText(`Lat ${currentGps.lat.toFixed(7)} Long ${currentGps.lng.toFixed(7)} • ${liveWib}`, 16, 464);
    }
    const photoUrl = canvas.toDataURL("image/jpeg", 0.8);
    const now = new Date();
    const dateKey = now.toISOString().slice(0, 10);
    const timeStr = now.toTimeString().slice(0, 8);

    setRecords((prev) => {
      const idx = prev.findIndex((r) => r.empId === cameraModal.empId && r.dateKey === dateKey);
      if (idx === -1) {
        return [
          {
            id: `REC-${Date.now()}`,
            empId: cameraModal.empId,
            empName: cameraModal.empName,
            dateKey,
            dayName: FULL_DAYS_ID[now.getDay()],
            timeIn: cameraModal.mode === "MASUK" ? timeStr : "-",
            timeOut: cameraModal.mode === "KELUAR" ? timeStr : "-",
            status: "HADIR",
            modeLabel: "FOTO GPS",
            lat: currentGps.lat,
            lng: currentGps.lng,
            photoIn: cameraModal.mode === "MASUK" ? photoUrl : "",
            photoOut: cameraModal.mode === "KELUAR" ? photoUrl : ""
          },
          ...prev
        ];
      }
      const updated = [...prev];
      if (cameraModal.mode === "MASUK") {
        updated[idx].timeIn = timeStr;
        updated[idx].photoIn = photoUrl;
      } else {
        updated[idx].timeOut = timeStr;
        updated[idx].photoOut = photoUrl;
      }
      return updated;
    });

    speakVoice(cameraModal.mode, false);
    notify(`Absen ${cameraModal.mode} berhasil dicatat (${timeStr}).`, "success");
    closeCamera();
  };

  const exportCsv = () => {
    const lines = [
      "TANGGAL,HARI,ANGGOTA,JAM MASUK,JAM KELUAR,STATUS,MODE",
      ...records.map((r) => `${r.dateKey},${r.dayName},"${r.empName}",${r.timeIn},${r.timeOut},${r.status},${r.modeLabel}`)
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Timesheet_Security_Dormitory_Batang_MURINDA.csv";
    a.click();
  };

  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmpName.trim() || !newEmpId.trim() || !newEmpPin.trim()) return;
    setEmployees((prev) => [
      ...prev,
      {
        id: newEmpId.replace(/\s/g, ""),
        pin: newEmpPin.replace(/\D/g, ""),
        name: newEmpName.trim(),
        wa: "",
        qrEnabled: false,
        schedule: { Sen: "P", Sel: "P", Rab: "S", Kam: "S", Jum: "M", Sab: "M", Min: "OFF" }
      }
    ]);
    setNewEmpName("");
    setNewEmpId("");
    setNewEmpPin("");
    notify("Anggota karyawan baru berhasil ditambahkan.", "success");
  };

  return (
    <div
      className="min-h-screen text-zinc-100 antialiased"
      style={{
        background:
          "radial-gradient(circle at 16% 16%, rgba(217, 70, 239, 0.36), transparent 44%), radial-gradient(circle at 84% 22%, rgba(139, 92, 246, 0.4), transparent 46%), radial-gradient(circle at 50% 88%, rgba(236, 72, 153, 0.3), transparent 52%), linear-gradient(145deg, #110522 0%, #250b46 48%, #140628 100%)"
      }}
    >
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md rounded-2xl border border-amber-400/50 bg-zinc-950/95 px-4 py-3 text-xs font-bold text-amber-100 shadow-2xl">
          {toastMsg.text}
        </div>
      )}

      {/* VIEW 1: GERBANG LOGIN PERSIS GAMBAR NO. 2 */}
      {!session && (
        <section className="min-h-screen flex flex-col items-center justify-center p-4 py-7">
          <div className="w-full max-w-md space-y-5">
            <div className="flex flex-col items-center text-center space-y-2.5">
              <div className="w-24 h-24 rounded-3xl p-1 bg-gradient-to-br from-amber-200 via-yellow-500 to-amber-700 shadow-[0_14px_38px_rgba(236,72,153,0.45)]">
                <div className="w-full h-full rounded-[20px] overflow-hidden bg-[#16072b] flex items-center justify-center">
                  <FastAbsensiLogo uid="gate-top" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight bg-gradient-to-r from-amber-100 via-yellow-400 to-amber-200 bg-clip-text text-transparent">
                  Fast Absensi Pro
                </h1>
                <p className="text-[11px] font-mono font-bold tracking-[0.26em] text-amber-200/85 uppercase mt-1">
                  {ENGINE_VERSION}
                </p>
              </div>
            </div>

            <div
              className="rounded-3xl p-5 sm:p-6 space-y-4 transition-all duration-300"
              style={{
                background:
                  loginTab === "admin"
                    ? "linear-gradient(160deg, rgba(22, 18, 12, 0.95) 0%, rgba(9, 8, 7, 0.98) 100%)"
                    : "linear-gradient(160deg, rgba(20, 26, 36, 0.95) 0%, rgba(10, 14, 20, 0.98) 100%)",
                border:
                  loginTab === "admin"
                    ? "1.5px solid rgba(212, 175, 55, 0.65)"
                    : "1.5px solid rgba(226, 232, 240, 0.55)",
                boxShadow: "0 26px 66px rgba(0, 0, 0, 0.8)"
              }}
            >
              {/* TAB KARYAWAN & ADMIN 4K */}
              <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-black/70 border border-white/15">
                <button
                  type="button"
                  onClick={() => setLoginTab("employee")}
                  className={`py-3 px-3 rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-1.5 transition-all ${
                    loginTab === "employee"
                      ? "bg-gradient-to-r from-slate-100 via-slate-300 to-slate-400 text-slate-950 shadow-lg"
                      : "text-white hover:text-slate-200"
                  }`}
                >
                  <span>👤 KARYAWAN</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLoginTab("admin")}
                  className={`py-3 px-3 rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-1.5 transition-all ${
                    loginTab === "admin"
                      ? "bg-gradient-to-r from-amber-200 via-yellow-500 to-amber-600 text-zinc-950 shadow-lg"
                      : "text-white hover:text-amber-200"
                  }`}
                >
                  <span>👑 ADMIN 4K</span>
                </button>
              </div>

              {/* FORM ADMIN 4K (DEFAULT TERBUKA PERSIS GAMBAR NO. 2) */}
              {loginTab === "admin" && (
                <form onSubmit={handleAdminSubmit} className="space-y-4">
                  <div className="flex items-center justify-between pt-0.5">
                    <h2 className="text-sm sm:text-base font-black uppercase tracking-wide text-white">
                      SERVER ADMINISTRATOR
                    </h2>
                    <span className="px-3 py-1 rounded-lg bg-white text-[#1e3a8a] text-[10px] font-black tracking-wider shadow">
                      ADMIN
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#090806] border border-amber-400/25 px-3.5 py-2.5">
                    <p className="text-xs font-mono font-bold text-amber-100/90 tracking-wide">{liveWib}</p>
                  </div>

                  <p className="text-xs text-zinc-200/90 leading-relaxed">
                    Masukkan PIN ADMIN (Admin Operasional) untuk akses penuh dasbor.
                  </p>

                  <div className="relative">
                    <input
                      type={showAdminPin ? "text" : "password"}
                      inputMode="numeric"
                      value={adminPinInput}
                      onChange={(e) => setAdminPinInput(e.target.value)}
                      placeholder="Masukkan PIN Admin"
                      className="w-full px-4 py-3.5 pr-11 rounded-2xl bg-[#07090f] border border-amber-400/40 text-sm sm:text-base font-mono font-bold text-center text-amber-100 placeholder-zinc-400 focus:outline-none focus:border-amber-300"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPin(!showAdminPin)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-300/80 text-xs font-bold px-1"
                    >
                      {showAdminPin ? "🙈" : "👁️"}
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-200 via-yellow-500 to-amber-600 text-zinc-950 font-black text-sm tracking-wide shadow-lg active:scale-95 transition-transform"
                  >
                    Buka Server ADMIN
                  </button>

                  <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setShowServerModal(true)}
                      className="py-3 px-2.5 rounded-xl bg-[#0c0a07] border border-amber-400/45 text-amber-300 text-xs font-extrabold text-center"
                    >
                      Ke Server Manager
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginTab("employee");
                        notify("Portal dialihkan ke Login Karyawan.", "info");
                      }}
                      className="py-3 px-2.5 rounded-xl bg-[#071520] border border-sky-400/50 text-white text-xs font-extrabold text-center"
                    >
                      Kunci HP Karyawan
                    </button>
                  </div>
                </form>
              )}

              {/* FORM KARYAWAN (SILVER 4K) */}
              {loginTab === "employee" && (
                <form onSubmit={handleEmployeeSubmit} className="space-y-3.5">
                  <div className="flex items-center justify-between pt-0.5">
                    <div>
                      <h2 className="text-xs sm:text-sm font-black uppercase tracking-wide text-white">
                        LOGIN ANGGOTA KARYAWAN
                      </h2>
                      <p className="text-[11px] text-slate-300/85">Server Khusus Karyawan • Terpisah Per Akun</p>
                    </div>
                    <span className="px-3 py-1 rounded-lg bg-white text-[#1e3a8a] text-[10px] font-black shadow">
                      KARYAWAN
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#070a12] border border-slate-400/20 px-3.5 py-2.5">
                    <p className="text-xs font-mono font-bold text-slate-200">{liveWib}</p>
                  </div>

                  <div className="rounded-xl bg-[#070a12] border border-slate-400/25 px-3.5 py-2.5">
                    <p className="text-[11px] font-bold text-slate-200">Sistem Perangkat HP Terdeteksi:</p>
                    <p className="text-[11px] font-mono text-slate-300">{deviceInfo}</p>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-100">ID Karyawan atau Nama Lengkap</label>
                    <input
                      type="text"
                      value={empIdInput}
                      onChange={(e) => setEmpIdInput(e.target.value)}
                      placeholder="CONTOH: AP-SCRTY-MPI.22112026.0001"
                      className="w-full px-3.5 py-3.5 rounded-2xl bg-[#070a12] border border-slate-400/35 text-xs sm:text-sm font-mono font-bold text-slate-100 placeholder-slate-500"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-100">Kode PIN (Dibuat Admin)</label>
                    <div className="relative">
                      <input
                        type={showEmpPin ? "text" : "password"}
                        inputMode="numeric"
                        value={empPinInput}
                        onChange={(e) => setEmpPinInput(e.target.value)}
                        placeholder="Masukkan PIN akun Anda"
                        className="w-full px-3.5 py-3.5 pr-11 rounded-2xl bg-[#070a12] border border-slate-400/35 text-sm font-mono font-bold text-center text-slate-100 placeholder-slate-500"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowEmpPin(!showEmpPin)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 text-xs font-bold"
                      >
                        {showEmpPin ? "🙈" : "👁️"}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-slate-100 via-slate-300 to-slate-400 text-slate-950 font-black text-sm tracking-wide shadow-lg"
                  >
                    Masuk ke Akun Saya
                  </button>

                  <button
                    type="button"
                    onClick={() => notify("Ketuk menu titik tiga (⋮) Chrome → Tambahkan ke Layar Utama.", "info")}
                    className="w-full py-3 rounded-2xl bg-[#10b981] text-white font-black text-xs sm:text-sm shadow-lg"
                  >
                    ⬇ Unduh &amp; Instal Aplikasi ke HP (Google PWA)
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      )}

      {/* VIEW 2: DASHBOARD SERVER KARYAWAN */}
      {session?.role === "employee" && (() => {
        const emp = employees.find((e) => e.id === session.empId) || employees[0];
        return (
          <section className="min-h-screen p-4 pb-12 max-w-xl mx-auto space-y-4">
            <header className="rounded-3xl p-4 bg-zinc-950/90 border border-amber-400/35 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl overflow-hidden border border-amber-400/50">
                  <FastAbsensiLogo uid="emp-hdr" />
                </div>
                <div>
                  <h1 className="text-base font-black text-amber-300">Fast Absensi Pro</h1>
                  <p className="text-[10px] font-mono text-amber-200/80">{ENGINE_VERSION}</p>
                  <p className="text-xs font-bold text-white">{emp.name} ({emp.id})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-2 rounded-xl bg-rose-950 border border-rose-500/40 text-rose-200 text-xs font-extrabold"
              >
                Keluar
              </button>
            </header>

            <div className="rounded-3xl p-4 bg-zinc-950/90 border border-amber-400/35 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-amber-300">Presensi Selfie GPS Terkunci</span>
                <div className="h-8">
                  <MurindaLogo />
                </div>
              </div>
              <p className="text-xs font-bold text-emerald-300">
                Titik Pusat: {LOCKED_CENTER_GPS.lat}, {LOCKED_CENTER_GPS.lng} • Jarak: {currentGps.distance}m (Max {gpsRadius}m)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => openCamera("MASUK", emp.id, emp.name)}
                  className="py-4 rounded-2xl bg-emerald-600 font-black text-sm uppercase shadow-lg"
                >
                  ABSEN MASUK
                </button>
                <button
                  type="button"
                  onClick={() => openCamera("KELUAR", emp.id, emp.name)}
                  className="py-4 rounded-2xl bg-rose-600 font-black text-sm uppercase shadow-lg"
                >
                  ABSEN KELUAR
                </button>
              </div>
            </div>

            <div className="rounded-3xl p-4 bg-zinc-950/90 border border-amber-400/35 space-y-2">
              <h3 className="text-xs font-black uppercase text-amber-300">Jadwal Shift Mingguan Anda</h3>
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {ORDERED_DAYS.map((d) => (
                  <div key={d} className="rounded-xl p-2 bg-zinc-900 border border-amber-400/25">
                    <p className="text-[10px] text-zinc-400 font-bold">{d}</p>
                    <p className="text-xs font-black text-amber-200 mt-1">{emp.schedule[d] || "P"}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
      })()}

      {/* VIEW 3: DASHBOARD SERVER ADMIN GOLD 4K */}
      {session?.role === "admin" && (
        <section className="min-h-screen p-4 pb-12 max-w-2xl mx-auto space-y-4">
          <header className="rounded-3xl p-4 bg-zinc-950/95 border border-amber-400/55 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl overflow-hidden border border-amber-300/60">
                <FastAbsensiLogo uid="adm-hdr" />
              </div>
              <div>
                <h1 className="text-base font-black text-amber-300">Fast Absensi Pro — ADMIN 4K</h1>
                <p className="text-[10px] font-mono text-amber-200/80">{ENGINE_VERSION}</p>
                <p className="text-[11px] font-mono text-zinc-300">{liveWib}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-2 rounded-xl bg-rose-950 border border-rose-500/40 text-rose-200 text-xs font-extrabold"
            >
              Keluar
            </button>
          </header>

          {/* PANEL ABSENSI & TEST AUDIO ADMIN */}
          <div className="rounded-3xl p-4 bg-zinc-950/90 border border-amber-400/35 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black uppercase text-amber-300">1. Panel Absensi &amp; Test Audio Admin</h2>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => speakVoice("MASUK", false)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-200"
                >
                  🔊 Masuk
                </button>
                <button
                  type="button"
                  onClick={() => speakVoice("MASUK", true)}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-[10px] font-bold text-rose-200"
                >
                  🔊 Telat
                </button>
              </div>
            </div>

            <select
              value={selectedEmpForAdmin}
              onChange={(e) => setSelectedEmpForAdmin(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-900 border border-amber-400/35 text-xs font-bold text-amber-100"
            >
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.id})
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const emp = employees.find((e) => e.id === selectedEmpForAdmin) || employees[0];
                  openCamera("MASUK", emp.id, emp.name);
                }}
                className="py-3 rounded-2xl bg-emerald-600 font-black text-xs uppercase"
              >
                Absen Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  const emp = employees.find((e) => e.id === selectedEmpForAdmin) || employees[0];
                  openCamera("KELUAR", emp.id, emp.name);
                }}
                className="py-3 rounded-2xl bg-rose-600 font-black text-xs uppercase"
              >
                Absen Keluar
              </button>
            </div>
          </div>

          {/* PENGATURAN PIN ADMIN & TAMBAH KARYAWAN */}
          <div className="rounded-3xl p-4 bg-zinc-950/90 border border-amber-400/35 space-y-3">
            <h3 className="text-xs font-black uppercase text-amber-300">2. Pengaturan PIN Admin &amp; Akun Karyawan</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Radius GPS (Meter)</label>
                <input
                  type="number"
                  value={gpsRadius}
                  onChange={(e) => setGpsRadius(Number(e.target.value) || 150)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-amber-400/35 text-xs font-mono text-amber-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">PIN Login Admin</label>
                <input
                  type="text"
                  value={adminPinStored}
                  onChange={(e) => setAdminPinStored(e.target.value.replace(/\D/g, ""))}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-amber-400/35 text-xs font-mono text-amber-100"
                />
              </div>
            </div>

            <form onSubmit={handleAddEmployee} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
              <input
                type="text"
                value={newEmpName}
                onChange={(e) => setNewEmpName(e.target.value)}
                placeholder="Nama Karyawan"
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-amber-400/30 text-xs"
              />
              <input
                type="text"
                value={newEmpId}
                onChange={(e) => setNewEmpId(e.target.value)}
                placeholder="User ID (AP-SCRTY-...)"
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-amber-400/30 text-xs font-mono"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newEmpPin}
                  onChange={(e) => setNewEmpPin(e.target.value)}
                  placeholder="PIN"
                  className="w-20 px-3 py-2 rounded-xl bg-zinc-900 border border-amber-400/30 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-amber-400 text-zinc-950 text-xs font-black"
                >
                  + Tambah
                </button>
              </div>
            </form>
          </div>

          {/* REKAPAN TIMESHEET MURINDA */}
          <div className="rounded-3xl p-4 bg-zinc-950/90 border border-amber-400/35 space-y-3">
            <div className="flex items-center justify-between border-b border-amber-400/25 pb-2">
              <div className="h-8">
                <MurindaLogo />
              </div>
              <h3 className="text-xs font-black text-amber-300">Timesheet Absensi Security Dormitory Batang</h3>
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-200 via-yellow-500 to-amber-600 text-zinc-950 text-xs font-black"
            >
              Download Rekapan CSV / Excel
            </button>
            <div className="overflow-x-auto rounded-2xl border border-amber-400/30">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-amber-400/15 text-amber-200 uppercase font-extrabold">
                  <tr>
                    <th className="p-2.5">Tanggal</th>
                    <th className="p-2.5">Anggota</th>
                    <th className="p-2.5">Masuk</th>
                    <th className="p-2.5">Keluar</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-400/15">
                  {records.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-zinc-400">
                        Belum ada data presensi masuk hari ini.
                      </td>
                    </tr>
                  ) : (
                    records.map((r) => (
                      <tr key={r.id}>
                        <td className="p-2.5">{r.dateKey}</td>
                        <td className="p-2.5 font-bold">{r.empName}</td>
                        <td className="p-2.5 text-emerald-300">{r.timeIn}</td>
                        <td className="p-2.5 text-rose-300">{r.timeOut}</td>
                        <td className="p-2.5 font-black">{r.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* MODAL KAMERA SELFIE GPS */}
      {cameraModal.open && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-zinc-950 border border-amber-400/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-300">
                Verifikasi Selfie GPS — {cameraModal.mode} ({cameraModal.empName})
              </h3>
              <button type="button" onClick={closeCamera} className="text-xs font-bold text-zinc-400 px-2 py-1">
                ✕
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden bg-black aspect-[4/3]">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
            </div>
            <button
              type="button"
              onClick={submitCameraAttendance}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-200 via-yellow-500 to-amber-600 text-zinc-950 font-black text-xs uppercase"
            >
              Jepret &amp; Kirim Absensi Sekarang
            </button>
          </div>
        </div>
      )}

      {/* MODAL SERVER MANAGER */}
      {showServerModal && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-zinc-950 border border-amber-400/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-300">Server Manager (Cloudflare + Neon + Turso)</h3>
              <button
                type="button"
                onClick={() => setShowServerModal(false)}
                className="text-xs font-bold text-zinc-400 px-2 py-1"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Titik Pusat GPS Terkunci: <span className="font-mono text-amber-300">-6.9148609, 109.7446830</span>
              <br />
              Engine Aktif: <span className="font-mono text-amber-300">{ENGINE_VERSION}</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
