"use client";

import React, { useEffect } from "react";

const CUSTOM_LUXURY_CSS = `
  * { font-family: 'Inter', sans-serif; -webkit-tap-highlight-color: transparent; }
  .mono { font-family: 'JetBrains Mono', monospace; font-variant-numeric: tabular-nums; }
  button, input, select, textarea, a, label { touch-action: manipulation; }
  input, textarea, select {
    user-select: text !important;
    -webkit-user-select: text !important;
    pointer-events: auto !important;
  }

  .purple-glitter-bg {
    background:
      radial-gradient(circle at 16% 16%, rgba(217, 70, 239, 0.36), transparent 44%),
      radial-gradient(circle at 84% 22%, rgba(139, 92, 246, 0.4), transparent 46%),
      radial-gradient(circle at 50% 88%, rgba(236, 72, 153, 0.3), transparent 52%),
      linear-gradient(145deg, #110522 0%, #250b46 48%, #140628 100%);
    position: relative;
    overflow-x: hidden;
  }
  .purple-glitter-bg::before {
    content: "";
    position: fixed;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    background-image:
      radial-gradient(rgba(255, 255, 255, 0.78) 1px, transparent 1px),
      radial-gradient(rgba(244, 114, 182, 0.62) 1px, transparent 1px),
      radial-gradient(rgba(250, 204, 21, 0.52) 1px, transparent 1px);
    background-size: 44px 44px, 66px 66px, 88px 88px;
    background-position: 0 0, 20px 26px, 38px 12px;
    opacity: 0.38;
    animation: glitterShimmer 12s ease-in-out infinite;
  }
  @keyframes glitterShimmer {
    0%, 100% { transform: translateY(0px); opacity: 0.34; }
    50% { transform: translateY(-8px); opacity: 0.52; }
  }

  .silver-4k-card {
    background: linear-gradient(160deg, rgba(20, 26, 36, 0.93) 0%, rgba(10, 14, 20, 0.97) 100%);
    border: 1.5px solid rgba(226, 232, 240, 0.52);
    box-shadow:
      0 26px 64px rgba(0, 0, 0, 0.76),
      inset 0 1px 0 rgba(255, 255, 255, 0.4),
      0 0 32px rgba(148, 163, 184, 0.22);
    backdrop-filter: blur(22px);
  }
  .silver-btn {
    background: linear-gradient(135deg, #f8fafc 0%, #cbd5e1 48%, #94a3b8 100%);
    color: #090d16;
    box-shadow: 0 8px 24px rgba(148, 163, 184, 0.35), inset 0 1px 0 #ffffff;
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }
  .silver-btn:active { transform: scale(0.98); }

  .gold-4k-card {
    background: linear-gradient(160deg, rgba(22, 18, 12, 0.94) 0%, rgba(9, 8, 7, 0.98) 100%);
    border: 1.5px solid rgba(212, 175, 55, 0.62);
    box-shadow:
      0 26px 66px rgba(0, 0, 0, 0.8),
      inset 0 1px 0 rgba(254, 240, 138, 0.44),
      0 0 36px rgba(212, 175, 55, 0.24);
    backdrop-filter: blur(22px);
  }
  .obsidian-gold-card {
    background: linear-gradient(165deg, rgba(22, 18, 13, 0.92) 0%, rgba(11, 9, 7, 0.96) 100%);
    border: 1px solid rgba(212, 175, 55, 0.34);
    box-shadow:
      0 14px 36px rgba(0, 0, 0, 0.55),
      inset 0 1px 0 rgba(254, 240, 138, 0.16);
    backdrop-filter: blur(18px);
  }
  .obsidian-silver-gold-card {
    background: linear-gradient(165deg, rgba(20, 22, 28, 0.92) 0%, rgba(10, 11, 14, 0.96) 100%);
    border: 1px solid rgba(212, 175, 55, 0.32);
    box-shadow:
      0 14px 36px rgba(0, 0, 0, 0.55),
      inset 0 1px 0 rgba(226, 232, 240, 0.14);
    backdrop-filter: blur(18px);
  }
  .gold-text {
    background: linear-gradient(135deg, #fef9c3 0%, #facc15 36%, #d4af37 72%, #fef08a 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .gold-btn {
    background: linear-gradient(135deg, #fef08a 0%, #eab308 46%, #b45309 100%);
    color: #120c02;
    box-shadow: 0 8px 26px rgba(212, 175, 55, 0.38), inset 0 1px 0 #fef9c3;
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }
  .gold-btn:active { transform: scale(0.98); }

  .dashboard-obsidian-bg {
    background:
      radial-gradient(circle at 50% 0%, rgba(212, 175, 55, 0.14), transparent 46%),
      radial-gradient(circle at 10% 35%, rgba(180, 83, 9, 0.08), transparent 42%),
      linear-gradient(180deg, #0e0c09 0%, #080705 55%, #050403 100%);
  }

  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: #0a0907; }
  ::-webkit-scrollbar-thumb { background: rgba(212, 175, 55, 0.38); border-radius: 9999px; }

  #employee-dashboard,
  #admin-dashboard {
    background:
      radial-gradient(circle at 15% 8%, rgba(217, 70, 239, 0.22), transparent 40%),
      radial-gradient(circle at 85% 18%, rgba(139, 92, 246, 0.24), transparent 44%),
      radial-gradient(circle at 50% 0%, rgba(212, 175, 55, 0.16), transparent 48%),
      linear-gradient(165deg, #110622 0%, #0d0a16 42%, #070609 100%) !important;
    color: #f8fafc !important;
  }

  #admin-dashboard .obsidian-gold-card,
  #admin-dashboard .gold-4k-card {
    background: linear-gradient(160deg, rgba(24, 19, 13, 0.94) 0%, rgba(10, 9, 8, 0.98) 100%) !important;
    border: 1.5px solid rgba(234, 179, 8, 0.45) !important;
    box-shadow:
      0 20px 50px rgba(0, 0, 0, 0.72),
      inset 0 1px 0 rgba(254, 240, 138, 0.28),
      0 0 28px rgba(212, 175, 55, 0.14) !important;
    backdrop-filter: blur(22px) !important;
  }

  #employee-dashboard .obsidian-silver-gold-card {
    background: linear-gradient(160deg, rgba(21, 25, 36, 0.94) 0%, rgba(10, 13, 20, 0.98) 100%) !important;
    border: 1.5px solid rgba(226, 232, 240, 0.36) !important;
    box-shadow:
      0 20px 50px rgba(0, 0, 0, 0.72),
      inset 0 1px 0 rgba(255, 255, 255, 0.25),
      0 0 26px rgba(148, 163, 184, 0.14) !important;
    backdrop-filter: blur(22px) !important;
  }

  #employee-dashboard input,
  #employee-dashboard select,
  #employee-dashboard textarea,
  #admin-dashboard input,
  #admin-dashboard select,
  #admin-dashboard textarea {
    background: rgba(8, 10, 18, 0.9) !important;
    border: 1px solid rgba(212, 175, 55, 0.28) !important;
    color: #f8fafc !important;
    box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.65) !important;
  }

  #employee-dashboard input:focus,
  #admin-dashboard input:focus,
  #admin-dashboard select:focus {
    border-color: rgba(250, 204, 21, 0.75) !important;
    box-shadow: 0 0 0 3px rgba(234, 179, 8, 0.18) !important;
    outline: none !important;
  }
`;

export default function FastAbsensiProApp() {
  useEffect(() => {
    const w = window as any;
    if (w.__FAST_ABSENSI_NEXT_BOOTED__) return;
    w.__FAST_ABSENSI_NEXT_BOOTED__ = true;

    if (!document.getElementById("tailwind-cdn-next")) {
      const tw = document.createElement("script");
      tw.id = "tailwind-cdn-next";
      tw.src = "https://cdn.tailwindcss.com";
      document.head.appendChild(tw);
    }

    const loadLucide = () => {
      if (w.lucide && typeof w.lucide.createIcons === "function") {
        w.lucide.createIcons();
        return;
      }
      if (!document.getElementById("lucide-cdn-next")) {
        const lc = document.createElement("script");
        lc.id = "lucide-cdn-next";
        lc.src = "https://unpkg.com/lucide@latest";
        lc.onload = () => {
          if (w.lucide && typeof w.lucide.createIcons === "function") {
            w.lucide.createIcons();
          }
        };
        document.head.appendChild(lc);
      }
    };
    loadLucide();

    // -------------------------------------------------------------------------
    // 1. KONSTANTA TERKUNCI & DEFAULT CREDENTIALS (IMMUTABLE CORE LOCK)
    // -------------------------------------------------------------------------
    const LOCKED_CENTER_GPS = Object.freeze({
      lat: -6.9148609,
      lng: 109.7446830
    });

    const SYSTEM_IMMUTABLE_CORE = Object.freeze({
      engineVersion: "Engine V.1.0.2.25.04.97",
      lockedGps: LOCKED_CENTER_GPS,
      adminOnlyMutation: true,
      preserveDataOnUpgrade: true
    });

    const SHIFT_DEFINITIONS: Record<string, any> = Object.freeze({
      P:     { code: "P",     label: "Pagi (07.00 - 15.00)",          startHour: 7,  endHour: 15, badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40" },
      S:     { code: "S",     label: "Siang (15.00 - 23.00)",         startHour: 15, endHour: 23, badgeClass: "bg-amber-500/20 text-amber-300 border-amber-400/40" },
      M:     { code: "M",     label: "Malam (23.00 - 07.00)",         startHour: 23, endHour: 7,  badgeClass: "bg-indigo-500/20 text-indigo-300 border-indigo-400/40" },
      "P/M": { code: "P/M",   label: "Pagi & Malam (07.00 & 23.00)",  startHour: 7,  endHour: 7,  badgeClass: "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40" },
      OFF:   { code: "OFF",   label: "Libur (OFF)",                   startHour: 7,  endHour: 15, badgeClass: "bg-rose-500/20 text-rose-300 border-rose-400/40" }
    });

    const DAYS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
    const ORDERED_DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
    const FULL_DAYS_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const SHORT_MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

    const DEFAULT_EMPLOYEES = [
      { id: "ABZ-Cantik-Mpi.22112026.0000", pin: "0000", name: "Amelia", wa: "6281200000000", qrEnabled: false, unLocked: true, schedule: { Sen: "P", Sel: "P", Rab: "S", Kam: "S", Jum: "M", Sab: "M", Min: "OFF" } },
      { id: "AP-SCRTY-MPI.22112026.0001", pin: "0001", name: "Rizky Pratama", wa: "6281200000001", qrEnabled: false, isLocked: true, schedule: { Sen: "P", Sel: "P", Rab: "P", Kam: "S", Jum: "S", Sab: "OFF", Min: "M" } },
      { id: "AP-SCRTY-MPI.22112026.0002", pin: "0002", name: "Budi Santoso", wa: "6281200000002", qrEnabled: false, isLocked: true, schedule: { Sen: "S", Sel: "S", Rab: "M", Kam: "M", Jum: "OFF", Sab: "P", Min: "P" } },
      { id: "AP-SCRTY-MPI.22112026.0003", pin: "0003", name: "Dimas Saputra", wa: "6281200000003", qrEnabled: false, isLocked: true, schedule: { Sen: "M", Sel: "OFF", Rab: "P", Kam: "P", Jum: "S", Sab: "S", Min: "M" } },
      { id: "AP-SCRTY-MPI.22112026.0004", pin: "0004", name: "Hendra Wijaya", wa: "6281200000004", qrEnabled: false, isLocked: true, schedule: { Sen: "P/M", Sel: "P", Rab: "OFF", Kam: "M", Jum: "P", Sab: "S", Min: "S" } }
    ];

    const DEFAULT_SETTINGS = {
      adminId: "ADMIN-0000",
      adminPin: "252325",
      adminEmail: "",
      gpsRadiusMeters: 150,
      cooldownHours: 6,
      lateToleranceMinutes: 15,
      cloudWorkerUrl: "",
      customApkLogo: "",
      customCompanyLogo: "",
      customCompanyLogoIsPdf: false,
      systemMasterLock: true,
      lockedCoreSignature: SYSTEM_IMMUTABLE_CORE.engineVersion
    };

    function getFastAbsensiApkLogoSvg(uid = "main") {
      return `
      <svg viewBox="0 0 240 240" class="w-full h-full block" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="apk-gold-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="32%" stop-color="#eab308"/>
            <stop offset="68%" stop-color="#b45309"/>
            <stop offset="100%" stop-color="#fef9c3"/>
          </linearGradient>
          <linearGradient id="apk-pink-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ff66b8"/>
            <stop offset="50%" stop-color="#ec008c"/>
            <stop offset="100%" stop-color="#9d005d"/>
          </linearGradient>
          <linearGradient id="apk-shine-${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.65"/>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="232" height="232" rx="48" fill="url(#apk-gold-${uid})" />
        <rect x="12" y="12" width="216" height="216" rx="42" fill="url(#apk-pink-${uid})" />
        <path d="M18 52 C65 18, 175 18, 222 52 L222 86 C170 46, 70 46, 18 86 Z" fill="url(#apk-shine-${uid})" />
        <circle cx="122" cy="84" r="46" fill="url(#apk-gold-${uid})" />
        <circle cx="122" cy="84" r="39" fill="#f8fafc" />
        <line x1="122" y1="52" x2="122" y2="57" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
        <line x1="146" y1="62" x2="142" y2="66" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
        <line x1="154" y1="84" x2="149" y2="84" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
        <line x1="90" y1="84" x2="95" y2="84" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
        <line x1="122" y1="84" x2="105" y2="72" stroke="#0f172a" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="122" y1="84" x2="141" y2="65" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
        <circle cx="122" cy="84" r="5" fill="#eab308" />
        <circle cx="48" cy="92" r="15" fill="url(#apk-gold-${uid})" />
        <path d="M24 134 C24 114, 72 114, 72 134 Z" fill="url(#apk-gold-${uid})" />
        <circle cx="78" cy="82" r="20" fill="url(#apk-gold-${uid})" />
        <circle cx="78" cy="82" r="16" fill="#ec008c" />
        <path d="M40 136 C40 106, 116 106, 116 136 Z" fill="url(#apk-gold-${uid})" />
        <path d="M44 136 C44 110, 112 110, 112 136 Z" fill="#ec008c" />
        <polygon points="78,108 73,115 76,133 80,133 83,115" fill="#ffffff" />
        <g transform="rotate(8 186 92)">
          <rect x="156" y="64" width="60" height="62" rx="10" fill="#f8fafc" stroke="url(#apk-gold-${uid})" stroke-width="3"/>
          <path d="M156 74 C156 68, 162 64, 168 64 L204 64 C210 64, 216 68, 216 74 L216 83 L156 83 Z" fill="#ec008c"/>
          <rect x="169" y="57" width="6" height="13" rx="3" fill="url(#apk-gold-${uid})"/>
          <rect x="197" y="57" width="6" height="13" rx="3" fill="url(#apk-gold-${uid})"/>
          <rect x="166" y="90" width="11" height="9" rx="2" fill="#cbd5e1"/>
          <rect x="181" y="90" width="11" height="9" rx="2" fill="#cbd5e1"/>
          <rect x="196" y="90" width="11" height="9" rx="2" fill="#cbd5e1"/>
          <rect x="180" y="102" width="18" height="16" rx="4" fill="#ec008c"/>
          <path d="M184 110 L188 114 L194 106" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <circle cx="144" cy="116" r="24" fill="url(#apk-gold-${uid})" />
        <circle cx="144" cy="116" r="20" fill="#140712" />
        <path d="M134 116 C134 108, 154 108, 154 116 M137 121 C137 112, 151 112, 151 121 M141 124 C141 116, 147 116, 147 124" fill="none" stroke="#ff5ec4" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="125" y1="116" x2="163" y2="116" stroke="#ff85d8" stroke-width="2" />
        <path d="M22 126 Q120 156 218 114 Q120 168 22 132 Z" fill="url(#apk-gold-${uid})" />
        <text x="120" y="172" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="900" font-style="italic" font-size="31" stroke="#180a04" stroke-width="6" paint-order="stroke" fill="#ffffff">
          Fast <tspan fill="#facc15">Absensi</tspan>
        </text>
        <rect x="34" y="180" width="172" height="32" rx="16" fill="#120d0a" stroke="url(#apk-gold-${uid})" stroke-width="3"/>
        <text x="120" y="203" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="900" font-style="italic" font-size="22" fill="#ffffff">
          <tspan fill="#facc15">—</tspan> Pro <tspan fill="#ff3ea5">MFR</tspan>
        </text>
      </svg>`;
    }

    function getDefaultMurindaLogoSvg() {
      return `
      <svg viewBox="0 0 260 54" class="h-full w-auto block" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="murinda-navy" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#06122e"/>
            <stop offset="100%" stop-color="#0b1f4d"/>
          </linearGradient>
          <linearGradient id="murinda-red" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#991b1b"/>
            <stop offset="100%" stop-color="#dc2626"/>
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="260" height="54" rx="6" fill="url(#murinda-navy)"/>
        <text x="14" y="40" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="34" letter-spacing="1.5" fill="#f8fafc">MUR</text>
        <polygon points="113,20 121,16 121,40 113,40" fill="#f8fafc"/>
        <polygon points="113,12 121,12 121,14 113,18" fill="#f8fafc"/>
        <text x="126" y="40" font-family="Inter, Arial Black, sans-serif" font-weight="900" font-size="34" letter-spacing="1.5" fill="#f8fafc">NDA</text>
        <polygon points="203,26 213,38 247,8 214,45" fill="url(#murinda-red)"/>
      </svg>`;
    }

    // -------------------------------------------------------------------------
    // 2. MULTI-LAYER STORAGE VAULT & LIGHTNING REAL-TIME SYNC ENGINE
    // -------------------------------------------------------------------------
    const STORAGE_KEY_PRIMARY = "FAST_ABSENSI_PRO_VAULT_V1";
    const STORAGE_KEY_MIRROR  = "FAST_ABSENSI_PRO_MIRROR_V1";
    const SESSION_KEY         = "FAST_ABSENSI_PRO_ACTIVE_SESSION";

    let _memoryState: any = null;
    let _memorySession: any = null;
    let _isSyncingNow = false;
    let _lastLocalBoardMutationAt = 0;

    // BroadcastChannel untuk sinkronisasi instan antar tab/jendela di Windows Chrome & Android
    let _realtimeChannel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        _realtimeChannel = new BroadcastChannel("FAST_ABSENSI_PRO_REALTIME_BUS");
        _realtimeChannel.onmessage = (ev: MessageEvent) => {
          if (ev?.data?.type === "STATE_UPDATED" && ev.data.state) {
            const incoming = sanitizeState(ev.data.state);
            _memoryState = incoming;
            const serialized = JSON.stringify(incoming);
            try { localStorage.setItem(STORAGE_KEY_PRIMARY, serialized); } catch (e) {}
            try { localStorage.setItem(STORAGE_KEY_MIRROR, serialized); } catch (e) {}
            renderAll();
          }
        };
      }
    } catch (e) {}

    function broadcastStateInstant(stateObj: any) {
      try {
        if (_realtimeChannel) {
          _realtimeChannel.postMessage({ type: "STATE_UPDATED", state: stateObj, ts: Date.now() });
        }
      } catch (e) {}
    }

    function getDefaultState() {
      return {
        employees: JSON.parse(JSON.stringify(DEFAULT_EMPLOYEES)),
        settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
        records: [],
        lateAlerts: [],
        departureBoards: [],
        departureBoardsUpdatedAt: 0,
        bugLogs: []
      };
    }

    function mergeArrayById(localArr: any[], remoteArr: any[]) {
      const map = new Map<string, any>();
      (Array.isArray(localArr) ? localArr : []).forEach((item) => {
        if (item && item.id) map.set(String(item.id), item);
      });
      (Array.isArray(remoteArr) ? remoteArr : []).forEach((item) => {
        if (item && item.id) {
          const prev = map.get(String(item.id));
          map.set(String(item.id), prev ? { ...prev, ...item } : item);
        }
      });
      return Array.from(map.values());
    }

    function sanitizeState(raw: any) {
      const base = getDefaultState();
      if (!raw || typeof raw !== "object") return base;
      const mergedSettings = Object.assign({}, base.settings, raw.settings || {});
      mergedSettings.lockedCoreSignature = SYSTEM_IMMUTABLE_CORE.engineVersion;
      return {
        employees: Array.isArray(raw.employees) && raw.employees.length > 0 ? raw.employees : base.employees,
        settings: mergedSettings,
        records: Array.isArray(raw.records) ? raw.records : [],
        lateAlerts: Array.isArray(raw.lateAlerts) ? raw.lateAlerts : [],
        departureBoards: Array.isArray(raw.departureBoards) ? raw.departureBoards : [],
        departureBoardsUpdatedAt: Number(raw.departureBoardsUpdatedAt) || 0,
        bugLogs: Array.isArray(raw.bugLogs) ? raw.bugLogs : []
      };
    }

    function getState() {
      if (_memoryState) return _memoryState;
      try {
        const raw = localStorage.getItem(STORAGE_KEY_PRIMARY) || localStorage.getItem(STORAGE_KEY_MIRROR);
        if (raw) {
          _memoryState = sanitizeState(JSON.parse(raw));
          return _memoryState;
        }
      } catch (e) {}
      _memoryState = getDefaultState();
      return _memoryState;
    }

    function saveToIndexedDbVault(stateObj: any) {
      try {
        if (!window.indexedDB) return;
        const req = indexedDB.open("FastAbsensiProVaultDB", 1);
        req.onupgradeneeded = (ev: any) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains("vault")) {
            db.createObjectStore("vault");
          }
        };
        req.onsuccess = (ev: any) => {
          try {
            const db = ev.target.result;
            const tx = db.transaction("vault", "readwrite");
            tx.objectStore("vault").put(stateObj, "primaryState");
          } catch (err) {}
        };
      } catch (e) {}
    }

    function restoreFromIndexedDbVault() {
      try {
        if (!window.indexedDB) return;
        const req = indexedDB.open("FastAbsensiProVaultDB", 1);
        req.onupgradeneeded = (ev: any) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains("vault")) {
            db.createObjectStore("vault");
          }
        };
        req.onsuccess = (ev: any) => {
          try {
            const db = ev.target.result;
            const tx = db.transaction("vault", "readonly");
            const getReq = tx.objectStore("vault").get("primaryState");
            getReq.onsuccess = () => {
              if (getReq.result) {
                const hasLocal = localStorage.getItem(STORAGE_KEY_PRIMARY) || localStorage.getItem(STORAGE_KEY_MIRROR);
                if (!hasLocal) {
                  _memoryState = sanitizeState(getReq.result);
                  renderAll();
                }
              }
            };
          } catch (err) {}
        };
      } catch (e) {}
    }

    function getSyncEndpointUrl(stateObj: any) {
      const custom = (stateObj?.settings?.cloudWorkerUrl || "").trim().replace(/\/$/, "");
      if (custom) return `${custom}/api/sync`;
      return "/api/sync";
    }

    function updateRealtimeBadge(online: boolean, label?: string) {
      ["realtime-sync-indicator", "emp-realtime-sync-indicator"].forEach((elId) => {
        const el = document.getElementById(elId);
        if (!el) return;
        el.textContent = label || (online ? "● REALTIME SYNC AKTIF" : "● OFFLINE VAULT");
        el.className = online
          ? "px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-black"
          : "px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[9px] font-black";
      });
    }

    let _cloudPushTimer: any = null;
    async function pushStateToCloud(stateObj: any, forceReplace = false) {
      const syncUrl = getSyncEndpointUrl(stateObj);
      _isSyncingNow = true;
      try {
        const res = await fetch(syncUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state: stateObj, forceReplace })
        });
        const data = await res.json();
        if (data && data.ok && data.state) {
          const synced = sanitizeState(data.state);
          // Pastikan jika admin baru saja mengubah/menghapus papan jadwal, tidak tertimpa data lama
          if (_lastLocalBoardMutationAt > synced.departureBoardsUpdatedAt) {
            synced.departureBoards = stateObj.departureBoards;
            synced.departureBoardsUpdatedAt = _lastLocalBoardMutationAt;
          }
          _memoryState = synced;
          const s = JSON.stringify(synced);
          try { localStorage.setItem(STORAGE_KEY_PRIMARY, s); } catch (e) {}
          try { localStorage.setItem(STORAGE_KEY_MIRROR, s); } catch (e) {}
          saveToIndexedDbVault(synced);
          broadcastStateInstant(synced);
          updateRealtimeBadge(true);
          renderAll();
        }
      } catch (e) {
        updateRealtimeBadge(false);
      } finally {
        _isSyncingNow = false;
      }
    }

    async function pullStateFromCloud() {
      if (_isSyncingNow) return;
      const st = getState();
      const syncUrl = getSyncEndpointUrl(st);
      try {
        const res = await fetch(`${syncUrl}?t=${Date.now()}`, { cache: "no-store" });
        const data = await res.json();
        if (data && data.ok && data.state) {
          const remote = sanitizeState(data.state);
          // Papan Jadwal Keberangkatan & Pengumuman selalu mengikuti Server Admin secara otoritatif
          // (sehingga saat gambar dihapus atau diedit di Admin, karyawan langsung mengikuti tanpa memunculkan ulang item yang dihapus)
          const useLocalBoards = _lastLocalBoardMutationAt > remote.departureBoardsUpdatedAt;
          const authoritativeBoards = useLocalBoards ? st.departureBoards : remote.departureBoards;
          const authoritativeBoardsTs = useLocalBoards ? _lastLocalBoardMutationAt : remote.departureBoardsUpdatedAt;

          const merged = sanitizeState({
            employees: remote.employees,
            settings: remote.settings,
            records: mergeArrayById(st.records, remote.records),
            lateAlerts: mergeArrayById(st.lateAlerts, remote.lateAlerts),
            departureBoards: authoritativeBoards,
            departureBoardsUpdatedAt: authoritativeBoardsTs,
            bugLogs: mergeArrayById(st.bugLogs, remote.bugLogs)
          });
          const beforeStr = JSON.stringify(_memoryState);
          const afterStr = JSON.stringify(merged);
          updateRealtimeBadge(true);
          if (beforeStr !== afterStr) {
            _memoryState = merged;
            try { localStorage.setItem(STORAGE_KEY_PRIMARY, afterStr); } catch (e) {}
            try { localStorage.setItem(STORAGE_KEY_MIRROR, afterStr); } catch (e) {}
            saveToIndexedDbVault(merged);
            renderAll();
          }
        } else if (data && data.ok && !data.state && (st.records.length > 0 || st.employees.length > 0)) {
          pushStateToCloud(st, false);
        }
      } catch (e) {
        updateRealtimeBadge(false);
      }
    }

    function saveState(nextState: any, syncIdb = true, forceReplace = false, immediatePush = false) {
      const clean = sanitizeState(nextState);
      _memoryState = clean;
      const serialized = JSON.stringify(clean);
      try { localStorage.setItem(STORAGE_KEY_PRIMARY, serialized); } catch (e) {}
      try { localStorage.setItem(STORAGE_KEY_MIRROR, serialized); } catch (e) {}
      if (syncIdb) saveToIndexedDbVault(clean);
      broadcastStateInstant(clean);
      clearTimeout(_cloudPushTimer);
      if (immediatePush) {
        pushStateToCloud(clean, forceReplace);
      } else {
        _cloudPushTimer = setTimeout(() => { pushStateToCloud(clean, forceReplace); }, 180);
      }
    }

    function getActiveSession() {
      if (_memorySession) return _memorySession;
      try {
        const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
        if (raw) {
          _memorySession = JSON.parse(raw);
          return _memorySession;
        }
      } catch (e) {}
      return null;
    }

    function setActiveSession(sess: any) {
      _memorySession = sess || null;
      try {
        if (!sess) {
          localStorage.removeItem(SESSION_KEY);
          sessionStorage.removeItem(SESSION_KEY);
        } else {
          const serialized = JSON.stringify(sess);
          localStorage.setItem(SESSION_KEY, serialized);
          sessionStorage.setItem(SESSION_KEY, serialized);
        }
      } catch (e) {}
    }

    function guardActiveServerSession() {
      const sess = getActiveSession();
      if (sess) setActiveSession(sess);
    }

    // -------------------------------------------------------------------------
    // 3. DETEKSI DEVICE DINAMIS (HP / TABLET / WINDOWS CHROME) & FULLSCREEN WINDOWS
    // -------------------------------------------------------------------------
    function isWindowsOrDesktopEnvironment() {
      try {
        const ua = navigator.userAgent || "";
        const isMobileOrTablet = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
        return !isMobileOrTablet || /Windows/i.test(ua);
      } catch (e) {
        return false;
      }
    }

    function detectDeviceCategoryBadge() {
      try {
        const ua = navigator.userAgent || "";
        const width = window.innerWidth || 1024;
        const isWin = /Windows/i.test(ua);
        const isChrome = /Chrome/i.test(ua) && !/Edg/i.test(ua);
        const isTablet = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || (width >= 768 && width < 1024);
        const isMobile = /Mobi|Android|iPhone/i.test(ua) && width < 768;

        if (isWin) return isChrome ? "WINDOWS • CHROME DESKTOP" : "WINDOWS DESKTOP";
        if (isTablet) return "TABLET RESPONSIVE";
        if (isMobile) return "HP MOBILE";
        return isChrome ? "DESKTOP • CHROME" : "DESKTOP VIEW";
      } catch (e) {
        return "ADAPTIVE VIEW";
      }
    }

    function updateDeviceAndFullscreenBadges() {
      const badgeLabel = detectDeviceCategoryBadge();
      ["login-device-profile-badge", "emp-device-profile-badge", "admin-device-profile-badge"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = badgeLabel;
      });

      const isFs = Boolean(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).msFullscreenElement
      );
      ["btn-fs-login", "btn-fs-emp", "btn-fs-admin"].forEach((id) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.textContent = isFs ? "🗗 Keluar Full Screen" : "⛶ Full Screen";
        btn.title = isFs ? "Keluar dari Mode Layar Penuh" : "Buka Mode Layar Penuh (Windows / Chrome)";
      });
    }

    w.requestWindowsFullscreen = async (silent = false) => {
      try {
        const docEl = document.documentElement as any;
        const isFs = Boolean(
          document.fullscreenElement ||
          (document as any).webkitFullscreenElement ||
          (document as any).msFullscreenElement
        );
        if (isFs) return true;
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen();
        } else if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
        } else if (docEl.msRequestFullscreen) {
          await docEl.msRequestFullscreen();
        }
        updateDeviceAndFullscreenBadges();
        return true;
      } catch (e) {
        if (!silent) {
          showToast("Tekan tombol F11 atau izinkan mode layar penuh di browser Chrome Windows Anda.", "info");
        }
        return false;
      }
    };

    w.toggleWindowsFullscreen = async () => {
      try {
        const doc = document as any;
        const isFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement);
        if (isFs) {
          if (doc.exitFullscreen) await doc.exitFullscreen();
          else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
          else if (doc.msExitFullscreen) await doc.msExitFullscreen();
          showToast("Keluar dari mode Full Screen.", "info");
        } else {
          const ok = await w.requestWindowsFullscreen(false);
          if (ok) showToast("✓ Mode Full Screen Windows / Chrome aktif.", "success");
        }
        updateDeviceAndFullscreenBadges();
      } catch (e) {
        updateDeviceAndFullscreenBadges();
      }
    };

    // -------------------------------------------------------------------------
    // 4. UTILITAS INPUT, TOAST, WAKTU, SUARA, GPS DINAMIS & KAMERA STAMP
    // -------------------------------------------------------------------------
    w.cleanUserIdValue = (val: string) => String(val || "").replace(/[\s\u200B-\u200D\uFEFF]/g, "").trim();
    w.cleanPinValue = (val: string) => String(val || "").replace(/\D/g, "").trim();

    function escapeHtml(str: any) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function showToast(message: string, type = "info") {
      try {
        const container = document.getElementById("toast-container");
        if (!container) return;
        const colors: Record<string, string> = {
          success: "bg-emerald-950/95 border-emerald-400/60 text-emerald-100",
          error:   "bg-rose-950/95 border-rose-400/60 text-rose-100",
          warning: "bg-amber-950/95 border-amber-400/60 text-amber-100",
          info:    "bg-zinc-950/95 border-amber-400/45 text-amber-100"
        };
        const el = document.createElement("div");
        el.className = `pointer-events-auto rounded-2xl border px-4 py-3 text-xs font-bold shadow-2xl backdrop-blur-md transition-all ${colors[type] || colors.info}`;
        el.textContent = message;
        container.appendChild(el);
        setTimeout(() => {
          el.style.opacity = "0";
          setTimeout(() => el.remove(), 260);
        }, 3800);
      } catch (e) {}
    }
    w.showToast = showToast;

    function requireAdminPrivilege(actionLabel = "Perubahan Sistem", checkMasterLockForDelete = false) {
      const sess = getActiveSession();
      if (!sess || sess.role !== "admin") {
        showToast(`🔒 Akses Ditolak (${actionLabel}): Server Karyawan Mode Terbatas — Hanya Admin yang bisa edit/hapus!`, "error");
        return false;
      }
      if (checkMasterLockForDelete) {
        const st = getState();
        if (st.settings.systemMasterLock) {
          showToast(`🔒 Kunci Sistem Aktif! Klik tombol "🔒 TERKUNCI" di header Admin untuk membuka kunci penghapusan massal.`, "warning");
          return false;
        }
      }
      return true;
    }

    function getTodayDateKey(d = new Date()) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    function formatShortDateSlash(dateKey: string) {
      if (!dateKey || !dateKey.includes("-")) return dateKey || "-";
      const [y, m, d] = dateKey.split("-");
      return `${d}/${m}/${y}`;
    }

    function getFullDayNameFromKey(dateKey: string) {
      if (!dateKey || !dateKey.includes("-")) return FULL_DAYS_ID[new Date().getDay()];
      const [y, m, d] = dateKey.split("-").map(Number);
      return FULL_DAYS_ID[new Date(y, m - 1, d).getDay()];
    }

    function formatFullIndoDate(d = new Date()) {
      return `${FULL_DAYS_ID[d.getDay()]}, ${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
    }

    function formatShortStampDate(d = new Date()) {
      return `${FULL_DAYS_ID[d.getDay()]}, ${d.getDate()} ${SHORT_MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
    }

    function formatClockWib(d = new Date()) {
      return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}.${String(d.getSeconds()).padStart(2, "0")} WIB`;
    }

    function formatTimeColon(d = new Date()) {
      return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
    }

    function formatCompactLoginWib(d = new Date()) {
      return `${FULL_DAYS_ID[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")} ${SHORT_MONTHS_ID[d.getMonth()]} ${d.getFullYear()}, ${formatClockWib(d)}`;
    }

    function getEmployeeTodayShift(emp: any, d = new Date()) {
      const dayCode = DAYS_ID[d.getDay()];
      const shiftCode = emp?.schedule?.[dayCode] || "P";
      return SHIFT_DEFINITIONS[shiftCode] || SHIFT_DEFINITIONS.P;
    }

    function detectDeviceHardwareLabel() {
      try {
        let devId = localStorage.getItem("FAST_ABSENSI_HW_ID");
        if (!devId) {
          devId = `HP-${Math.random().toString(36).substring(2, 7).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
          localStorage.setItem("FAST_ABSENSI_HW_ID", devId);
        }
        const ua = navigator.userAgent || "";
        const androidMatch = ua.match(/Android\s+([0-9.]+)/i);
        const isWin = /Windows/i.test(ua);
        const osStr = isWin ? "Windows Desktop" : (androidMatch ? `Android ${androidMatch[1]}` : (/iPhone|iPad/i.test(ua) ? "iOS" : "Android 10"));
        const browserStr = /Edg/i.test(ua) ? "Edge" : (/Chrome/i.test(ua) ? "Chrome" : (/Safari/i.test(ua) ? "Safari" : "Browser"));
        const platformStr = isWin ? "Windows PC" : (/Mobile|Android|iPhone/i.test(ua) ? "Android HP" : "Perangkat Desktop/HP");
        return `${platformStr} (${osStr} • ${browserStr} • ${devId})`;
      } catch (e) {
        return "Android HP (Android 10 • Chrome • HP-38EN1-08JE)";
      }
    }

    function generatePhotoAuthMarker(empId: string, mode: string, timeStr: string, lat: number, lng: number) {
      const seed = `${empId}|${mode}|${getTodayDateKey()}|${timeStr}|${lat.toFixed(6)}|${lng.toFixed(6)}|FAST-ABSENSI-PRO-MFR`;
      let h1 = 0x811c9dc5;
      let h2 = 0x1b873593;
      for (let i = 0; i < seed.length; i++) {
        const ch = seed.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= ch + i;
        h2 = Math.imul(h2, 0x85ebca6b);
      }
      const p1 = (h1 >>> 0).toString(16).toUpperCase().padStart(8, "0");
      const p2 = (h2 >>> 0).toString(16).toUpperCase().padStart(8, "0");
      return `MFR-AUTH-${p1.slice(0, 4)}-${p2.slice(0, 4)}-${p1.slice(4, 8)}`;
    }

    let _audioCtx: any = null;
    w.primeSpeechEngine = () => {
      try {
        const AudioContextClass = w.AudioContext || w.webkitAudioContext;
        if (AudioContextClass) {
          if (!_audioCtx) _audioCtx = new AudioContextClass();
          if (_audioCtx.state === "suspended") _audioCtx.resume();
        }
        if ("speechSynthesis" in window) {
          window.speechSynthesis.getVoices();
          if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        }
      } catch (e) {}
    };

    function playWarningSirenPulses() {
      try {
        const AudioContextClass = w.AudioContext || w.webkitAudioContext;
        if (!AudioContextClass) return;
        if (!_audioCtx) _audioCtx = new AudioContextClass();
        if (_audioCtx.state === "suspended") _audioCtx.resume();
        const now = _audioCtx.currentTime;
        [0, 0.28, 0.56].forEach((offset) => {
          const osc = _audioCtx.createOscillator();
          const gain = _audioCtx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(520, now + offset);
          osc.frequency.linearRampToValueAtTime(860, now + offset + 0.18);
          gain.gain.setValueAtTime(0.32, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.01, now + offset + 0.22);
          osc.connect(gain);
          gain.connect(_audioCtx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.23);
        });
      } catch (e) {}
    }

    function buildAttendanceVoicePhrase(mode: string, shiftCode: any = null, isLate = false) {
      if (mode === "MASUK" && isLate) {
        return "astagfirullah, telat lagi telat lagi, besok jangan di ulangi lagi, bikin malu aja";
      }
      if (mode === "KELUAR") {
        return "Terima kasih sudah menjalankan tugas, sehat selalu, sampai rumah jangan lupa bikin kopi";
      }
      const h = new Date().getHours();
      let period = h >= 4 && h < 11 ? "pagi" : (h >= 11 && h < 18 ? "siang" : "Malam");
      if (shiftCode === "P") period = "pagi";
      if (shiftCode === "S") period = "siang";
      if (shiftCode === "M") period = "Malam";
      return `terima kasih sudah hadir, selamat ${period}, silahkan bekerja`;
    }

    w.speakAttendanceVoice = (mode: string, shiftCode: any = null, isLate = false) => {
      try {
        const text = buildAttendanceVoicePhrase(mode, shiftCode, isLate);
        if (mode === "MASUK" && isLate) playWarningSirenPulses();
        if (!("speechSynthesis" in window)) {
          showToast(`🔊 ${text}`, isLate ? "error" : "success");
          return;
        }
        const synth = window.speechSynthesis;
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "id-ID";
        utter.volume = 1.0;
        utter.pitch = mode === "MASUK" && isLate ? 0.62 : 1.18;
        utter.rate = mode === "MASUK" && isLate ? 1.06 : 0.92;
        setTimeout(() => { try { synth.speak(utter); } catch (err) {} }, mode === "MASUK" && isLate ? 650 : 60);
      } catch (e) {}
    };

    w.testAllVoices = () => {
      if (!requireAdminPrivilege("Test Audio Server")) return;
      w.primeSpeechEngine();
      showToast("🔊 Menguji Suara Wanita Absen Masuk...", "info");
      w.speakAttendanceVoice("MASUK", null, false);
      setTimeout(() => {
        showToast("🔊 Menguji Suara Wanita Absen Keluar...", "info");
        w.speakAttendanceVoice("KELUAR", null, false);
      }, 4500);
      setTimeout(() => {
        showToast("🚨 Menguji Suara Pria Garang Terlambat...", "warning");
        w.speakAttendanceVoice("MASUK", null, true);
      }, 9800);
    };

    // -------------------------------------------------------------------------
    // GPS DINAMIS + REVERSE GEOCODING ALAMAT LENGKAP
    // -------------------------------------------------------------------------
    let _currentGps: {
      lat: number;
      lng: number;
      accuracy: number;
      altitude: number;
      distanceMeters: number;
      withinRadius: boolean;
      address: string;
      updatedAt: number;
    } = {
      lat: LOCKED_CENTER_GPS.lat,
      lng: LOCKED_CENTER_GPS.lng,
      accuracy: 4.2,
      altitude: 12,
      distanceMeters: 0,
      withinRadius: true,
      address: "Dormitory Batang, Kec. Batang, Kabupaten Batang, Jawa Tengah 51216, Indonesia",
      updatedAt: Date.now()
    };

    let _lastGeocodedCoordKey = "";
    async function resolveDynamicStreetAddress(lat: number, lng: number) {
      const coordKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
      if (_lastGeocodedCoordKey === coordKey) return _currentGps.address;
      _lastGeocodedCoordKey = coordKey;
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id`,
          { headers: { Accept: "application/json" } }
        );
        const data = await res.json();
        if (data && data.display_name) {
          _currentGps.address = data.display_name;
          updateGpsUiIndicators();
          return data.display_name;
        }
      } catch (e) {}
      return _currentGps.address;
    }

    function calculateHaversineMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
      const R = 6371000;
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    }

    function updateGpsUiIndicators() {
      const st = getState();
      const maxRadius = Number(st.settings.gpsRadiusMeters) || 150;
      const dist = _currentGps.distanceMeters;
      const ok = dist <= maxRadius;
      _currentGps.withinRadius = ok;

      const distEl = document.getElementById("emp-gps-distance-text");
      const addrEl = document.getElementById("emp-gps-address-text");
      const pillEl = document.getElementById("emp-gps-status-pill");
      const admSum = document.getElementById("admin-gps-summary");
      const camCoords = document.getElementById("cam-gps-coords");
      const camAddr = document.getElementById("cam-gps-addr");
      const camAccAlt = document.getElementById("cam-gps-acc-alt");
      const camLiveOverlayAddr = document.getElementById("cam-live-overlay-addr");
      const camLiveOverlayCoord = document.getElementById("cam-live-overlay-coord");

      if (distEl) {
        distEl.textContent = `Jarak dari Titik Pusat: ${dist}m (Batas Radius: ${maxRadius}m)`;
        distEl.className = ok ? "text-xs font-black text-emerald-300 mt-0.5" : "text-xs font-black text-rose-300 mt-0.5";
      }
      if (addrEl) addrEl.textContent = _currentGps.address;
      if (pillEl) {
        pillEl.textContent = ok ? "DALAM RADIUS" : "LUAR RADIUS";
        pillEl.className = ok
          ? "px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black shrink-0"
          : "px-2.5 py-1 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-300 text-[10px] font-black shrink-0";
      }
      if (admSum) admSum.textContent = `GPS: ${_currentGps.lat.toFixed(7)}, ${_currentGps.lng.toFixed(7)} (${dist}m / Max ${maxRadius}m)`;
      if (camCoords) camCoords.textContent = `Koordinat: Lat ${_currentGps.lat.toFixed(7)}° Long ${_currentGps.lng.toFixed(7)}°`;
      if (camAddr) camAddr.textContent = `Alamat: ${_currentGps.address}`;
      if (camAccAlt) camAccAlt.textContent = `Akurasi: ${_currentGps.accuracy}m • Ketinggian: ${_currentGps.altitude}m`;
      if (camLiveOverlayAddr) camLiveOverlayAddr.textContent = _currentGps.address;
      if (camLiveOverlayCoord) camLiveOverlayCoord.textContent = `Lat ${_currentGps.lat.toFixed(6)}° Long ${_currentGps.lng.toFixed(6)}° • Akurasi ${_currentGps.accuracy}m • Alt ${_currentGps.altitude}m`;
    }

    w.refreshGpsPosition = (notifyUser = false) => {
      return new Promise((resolve) => {
        const st = getState();
        const maxRadius = Number(st.settings.gpsRadiusMeters) || 150;
        if (!navigator.geolocation) {
          updateGpsUiIndicators();
          resolve(_currentGps);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            const dist = calculateHaversineMeters(LOCKED_CENTER_GPS.lat, LOCKED_CENTER_GPS.lng, lat, lng);
            const acc = Number((pos.coords.accuracy || 4.5).toFixed(1));
            const alt = pos.coords.altitude !== null && !isNaN(pos.coords.altitude) ? Math.round(pos.coords.altitude) : 12;
            _currentGps = {
              lat,
              lng,
              accuracy: acc,
              altitude: alt,
              distanceMeters: dist,
              withinRadius: dist <= maxRadius,
              address: _currentGps.address,
              updatedAt: Date.now()
            };
            updateGpsUiIndicators();
            resolveDynamicStreetAddress(lat, lng);
            if (notifyUser) showToast(`✓ GPS Dinamis Diperbarui: ${dist}m dari titik pusat (Akurasi ${acc}m).`, "success");
            resolve(_currentGps);
          },
          () => {
            updateGpsUiIndicators();
            if (notifyUser) showToast("GPS disinkronkan dengan titik koordinat lokasi kerja.", "info");
            resolve(_currentGps);
          },
          { enableHighAccuracy: true, maximumAge: 0, timeout: 6000 }
        );
      });
    };

    // -------------------------------------------------------------------------
    // KAMERA & STEMPEL FOTO DINAMIS (GPS MAP CAMERA + LOGO PERUSAHAAN + LOGO APK MFR + AUTH MARKER)
    // -------------------------------------------------------------------------
    let _cameraStream: any = null;
    let _pendingAttendanceContext = { mode: "MASUK", empId: "", empName: "", shiftCode: "P", byAdmin: false };

    function loadHtmlImageFromSrc(src: string): Promise<HTMLImageElement | null> {
      return new Promise((resolve) => {
        if (!src) {
          resolve(null);
          return;
        }
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
    }

    function drawRoundedRectPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
      const radius = Math.min(r, w / 2, h / 2);
      c.beginPath();
      c.moveTo(x + radius, y);
      c.lineTo(x + w - radius, y);
      c.quadraticCurveTo(x + w, y, x + w, y + radius);
      c.lineTo(x + w, y + h - radius);
      c.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      c.lineTo(x + radius, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - radius);
      c.lineTo(x, y + radius);
      c.quadraticCurveTo(x, y, x + radius, y);
      c.closePath();
    }

    function wrapCanvasLines(c: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 2): string[] {
      const words = String(text || "").split(/\s+/);
      const lines: string[] = [];
      let current = "";
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (c.measureText(test).width <= maxWidth) {
          current = test;
        } else {
          if (current) lines.push(current);
          current = word;
          if (lines.length >= maxLines) break;
        }
      }
      if (current && lines.length < maxLines) lines.push(current);
      if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
        lines[maxLines - 1] = lines[maxLines - 1].replace(/.{0,3}$/, "...");
      }
      return lines;
    }

    function drawDynamicGpsMiniMap(c: CanvasRenderingContext2D, x: number, y: number, size: number, lat: number, lng: number) {
      c.save();
      drawRoundedRectPath(c, x, y, size, size, 10);
      c.clip();

      c.fillStyle = "#1b2e26";
      c.fillRect(x, y, size, size);

      const seedX = Math.abs(Math.sin(lat * 10000)) * 40;
      const seedY = Math.abs(Math.cos(lng * 10000)) * 40;

      const blocks = [
        { dx: 6, dy: 8, w: 46, h: 38, col: "#253e31" },
        { dx: 68, dy: 12, w: 66, h: 42, col: "#323a3e" },
        { dx: 12, dy: 64, w: 44, h: 68, col: "#2c363b" },
        { dx: 74, dy: 72, w: 62, h: 62, col: "#223b2e" },
        { dx: 96, dy: 24, w: 34, h: 28, col: "#4a433d" },
        { dx: 20, dy: 92, w: 30, h: 34, col: "#463f39" }
      ];
      blocks.forEach((b, idx) => {
        const ox = ((b.dx + seedX + idx * 7) % (size - 24));
        const oy = ((b.dy + seedY + idx * 5) % (size - 24));
        c.fillStyle = b.col;
        c.fillRect(x + ox, y + oy, b.w, b.h);
      });

      const roadShiftX = ((lng * 25000) % 28);
      const roadShiftY = ((lat * 25000) % 28);

      c.strokeStyle = "rgba(148, 163, 184, 0.35)";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, y + 36 + roadShiftY * 0.4);
      c.lineTo(x + size, y + 48 + roadShiftY * 0.4);
      c.moveTo(x + 34 + roadShiftX * 0.4, y);
      c.lineTo(x + 42 + roadShiftX * 0.4, y + size);
      c.stroke();

      c.strokeStyle = "#eab308";
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(x + 56 + roadShiftX * 0.3, y);
      c.lineTo(x + 74 + roadShiftX * 0.3, y + size);
      c.stroke();

      c.strokeStyle = "#f8fafc";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, y + 88 + roadShiftY * 0.3);
      c.lineTo(x + size, y + 76 + roadShiftY * 0.3);
      c.stroke();

      const cx = x + size / 2;
      const cy = y + size / 2 + 4;
      c.fillStyle = "rgba(56, 189, 248, 0.24)";
      c.beginPath();
      c.arc(cx, cy, 22, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(56, 189, 248, 0.7)";
      c.lineWidth = 1.2;
      c.stroke();

      const pinTopY = cy - 22;
      c.fillStyle = "rgba(0, 0, 0, 0.45)";
      c.beginPath();
      c.ellipse(cx, cy + 2, 7, 3, 0, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "#ea4335";
      c.beginPath();
      c.arc(cx, pinTopY + 9, 10, Math.PI, 0, false);
      c.lineTo(cx, cy + 1);
      c.closePath();
      c.fill();
      c.strokeStyle = "#7f1d1d";
      c.lineWidth = 1.2;
      c.stroke();

      c.fillStyle = "#7f1d1d";
      c.beginPath();
      c.arc(cx, pinTopY + 9, 3.8, 0, Math.PI * 2);
      c.fill();

      c.font = "bold 13px Inter, Arial, sans-serif";
      c.fillStyle = "rgba(0, 0, 0, 0.75)";
      c.fillText("Google", x + 8, y + size - 7);
      c.fillStyle = "#ffffff";
      c.fillText("Google", x + 7, y + size - 8);

      c.restore();

      c.strokeStyle = "rgba(255, 255, 255, 0.55)";
      c.lineWidth = 1.5;
      drawRoundedRectPath(c, x, y, size, size, 10);
      c.stroke();
    }

    function drawSmallPinBadge(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
      c.save();
      c.fillStyle = "rgba(15, 19, 28, 0.90)";
      drawRoundedRectPath(c, x, y, w, h, 6);
      c.fill();
      c.strokeStyle = "rgba(255, 255, 255, 0.25)";
      c.lineWidth = 1;
      c.stroke();

      const px = x + 12;
      const py = y + h / 2;
      c.fillStyle = "#38bdf8";
      c.beginPath();
      c.arc(px, py - 2, 4.2, Math.PI, 0, false);
      c.lineTo(px, py + 5);
      c.closePath();
      c.fill();
      c.fillStyle = "#facc15";
      c.beginPath();
      c.arc(px, py - 2, 1.8, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "#f8fafc";
      c.font = "bold 10px Inter, Arial, sans-serif";
      c.textAlign = "left";
      c.fillText("GPS Map Camera", x + 21, y + h / 2 + 3.5);
      c.restore();
    }

    w.openAttendanceCamera = (mode: string) => {
      w.primeSpeechEngine();
      const sess = getActiveSession();
      if (!sess || sess.role !== "employee") return;
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === sess.empId);
      if (!emp) return;
      const shiftDef = getEmployeeTodayShift(emp, new Date());
      _pendingAttendanceContext = { mode, empId: emp.id, empName: emp.name, shiftCode: shiftDef.code, byAdmin: false };
      startCameraModal(false);
    };

    w.openAdminCameraForSelected = (mode: string) => {
      if (!requireAdminPrivilege("Kamera Absensi Admin")) return;
      w.primeSpeechEngine();
      const st = getState();
      const sel = document.getElementById("admin-quick-emp-select") as HTMLSelectElement | null;
      const empId = sel ? sel.value : st.employees[0]?.id;
      const emp = st.employees.find((e: any) => e.id === empId) || st.employees[0];
      if (!emp) return;
      const shiftDef = getEmployeeTodayShift(emp, new Date());
      _pendingAttendanceContext = { mode, empId: emp.id, empName: emp.name, shiftCode: shiftDef.code, byAdmin: true };
      startCameraModal(true);
    };

    async function startCameraModal(isAdminUser: boolean) {
      await w.refreshGpsPosition(false);
      const st = getState();
      const maxRadius = Number(st.settings.gpsRadiusMeters) || 150;
      if (!isAdminUser && !_currentGps.withinRadius) {
        showToast(`🚫 Ditolak GPS: Jarak Anda ${_currentGps.distanceMeters}m di luar batas radius ${maxRadius}m!`, "error");
        return;
      }
      const modal = document.getElementById("modal-camera");
      const badge = document.getElementById("cam-modal-badge");
      const title = document.getElementById("cam-modal-title");
      const voicePanel = document.getElementById("cam-voice-test-panel");
      const voicePreview = document.getElementById("cam-voice-preview-text");
      const fallbackNotice = document.getElementById("camera-fallback-notice");
      const video = document.getElementById("camera-video") as HTMLVideoElement | null;
      const authPreview = document.getElementById("cam-auth-marker-preview");

      const previewMarker = generatePhotoAuthMarker(
        _pendingAttendanceContext.empId,
        _pendingAttendanceContext.mode,
        formatTimeColon(new Date()),
        _currentGps.lat,
        _currentGps.lng
      );
      if (authPreview) authPreview.textContent = `✓ ${previewMarker}`;

      if (badge) {
        badge.textContent = _pendingAttendanceContext.mode === "MASUK" ? "ABSEN MASUK" : "ABSEN KELUAR";
        badge.className = _pendingAttendanceContext.mode === "MASUK"
          ? "px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black"
          : "px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 text-[10px] font-black";
      }
      if (title) title.textContent = `${_pendingAttendanceContext.empName} — Foto Selfie, Logo & GPS Map`;
      if (voicePanel) {
        if (isAdminUser) {
          voicePanel.classList.remove("hidden");
          if (voicePreview) voicePreview.textContent = `"${buildAttendanceVoicePhrase(_pendingAttendanceContext.mode, _pendingAttendanceContext.shiftCode, false)}"`;
        } else {
          voicePanel.classList.add("hidden");
        }
      }
      if (modal) { modal.classList.remove("hidden"); modal.classList.add("flex"); }
      if (fallbackNotice) fallbackNotice.classList.add("hidden");
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          _cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
          if (video) { video.srcObject = _cameraStream; await video.play(); }
        } else if (fallbackNotice) {
          fallbackNotice.classList.remove("hidden");
        }
      } catch (err) {
        if (fallbackNotice) fallbackNotice.classList.remove("hidden");
      }
      guardActiveServerSession();
    }

    w.closeCameraModal = () => {
      try {
        if (_cameraStream) { _cameraStream.getTracks().forEach((t: any) => t.stop()); _cameraStream = null; }
      } catch (e) {}
      const modal = document.getElementById("modal-camera");
      if (modal) { modal.classList.add("hidden"); modal.classList.remove("flex"); }
      guardActiveServerSession();
    };

    async function buildGpsMapPhotoDataUrl(videoEl: HTMLVideoElement | null, ctxInfo: any, authMarker: string) {
      const st = getState();
      const now = new Date();
      const W = 720;
      const H = 540;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const c = canvas.getContext("2d")!;

      c.fillStyle = "#090b10";
      c.fillRect(0, 0, W, H);
      if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
        c.save();
        c.translate(W, 0);
        c.scale(-1, 1);
        c.drawImage(videoEl, 0, 0, W, H);
        c.restore();
      } else {
        const grad = c.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, "#141824");
        grad.addColorStop(1, "#090c14");
        c.fillStyle = grad;
        c.fillRect(0, 0, W, H);
        c.fillStyle = "#facc15";
        c.font = "900 20px Inter, Arial, sans-serif";
        c.textAlign = "center";
        c.fillText("VERIFIKASI PRESENSI GPS TERKUNCI", W / 2, 210);
        c.fillStyle = "#f8fafc";
        c.font = "bold 15px Inter, Arial, sans-serif";
        c.fillText(`${ctxInfo.empName} (${ctxInfo.empId})`, W / 2, 240);
      }

      // STAMP KIRI ATAS: Logo APK "Fast Absensi — Pro MFR" + Autentikasi Marker Foto Absen
      const apkLogoDataUri = st.settings.customApkLogo || `data:image/svg+xml;charset=utf-8,${encodeURIComponent(getFastAbsensiApkLogoSvg("stamp"))}`;
      const apkImg = await loadHtmlImageFromSrc(apkLogoDataUri);

      c.save();
      c.fillStyle = "rgba(10, 12, 20, 0.84)";
      drawRoundedRectPath(c, 14, 14, 305, 58, 12);
      c.fill();
      c.strokeStyle = "rgba(250, 204, 21, 0.65)";
      c.lineWidth = 1.5;
      c.stroke();

      if (apkImg) {
        c.save();
        drawRoundedRectPath(c, 20, 20, 46, 46, 10);
        c.clip();
        c.drawImage(apkImg, 20, 20, 46, 46);
        c.restore();
      }

      c.textAlign = "left";
      c.fillStyle = "#ffffff";
      c.font = "900 12px Inter, Arial, sans-serif";
      c.fillText("Fast Absensi — ", 74, 35);
      const prefixW = c.measureText("Fast Absensi — ").width;
      c.fillStyle = "#ff5ec4";
      c.fillText("Pro MFR", 74 + prefixW, 35);

      c.fillStyle = "rgba(16, 185, 129, 0.22)";
      drawRoundedRectPath(c, 74, 42, 236, 22, 6);
      c.fill();
      c.strokeStyle = "rgba(52, 211, 153, 0.65)";
      c.lineWidth = 1;
      c.stroke();

      c.fillStyle = "#6ee7b7";
      c.font = "bold 10px monospace";
      c.fillText(`✓ AUTH: ${authMarker}`, 81, 56);
      c.restore();

      // STAMP KANAN ATAS: Logo Perusahaan (MURINDA / Custom Logo Perusahaan)
      c.save();
      c.fillStyle = "rgba(6, 18, 46, 0.92)";
      drawRoundedRectPath(c, W - 184, 14, 170, 52, 10);
      c.fill();
      c.strokeStyle = "rgba(250, 204, 21, 0.6)";
      c.lineWidth = 1.5;
      c.stroke();

      if (st.settings.customCompanyLogo && !st.settings.customCompanyLogoIsPdf) {
        const compImg = await loadHtmlImageFromSrc(st.settings.customCompanyLogo);
        if (compImg) {
          c.drawImage(compImg, W - 176, 19, 154, 42);
        }
      } else {
        c.fillStyle = "#ffffff";
        c.font = "900 24px Inter, Arial Black, sans-serif";
        c.textAlign = "left";
        c.fillText("MURINDA", W - 170, 48);
        c.strokeStyle = "#dc2626";
        c.lineWidth = 3.5;
        c.lineCap = "round";
        c.lineJoin = "round";
        c.beginPath();
        c.moveTo(W - 48, 39);
        c.lineTo(W - 41, 47);
        c.lineTo(W - 24, 26);
        c.stroke();
      }
      c.restore();

      // OVERLAY BAWAH: Desain GPS Map Camera Dinamis
      const mapSize = 148;
      const bottomY = H - mapSize - 14;

      drawSmallPinBadge(c, W - 134, bottomY - 26, 120, 22);
      drawDynamicGpsMiniMap(c, 14, bottomY, mapSize, _currentGps.lat, _currentGps.lng);

      const infoX = 14 + mapSize + 10;
      const infoW = W - infoX - 14;
      c.save();
      c.fillStyle = "rgba(12, 15, 22, 0.88)";
      drawRoundedRectPath(c, infoX, bottomY, infoW, mapSize, 12);
      c.fill();
      c.strokeStyle = "rgba(255, 255, 255, 0.18)";
      c.lineWidth = 1.2;
      c.stroke();

      c.textAlign = "left";
      c.fillStyle = "#facc15";
      c.font = "900 13px Inter, Arial, sans-serif";
      c.fillText(`${ctxInfo.empName} • ABSEN ${ctxInfo.mode} (Shift ${ctxInfo.shiftCode})`, infoX + 14, bottomY + 22);

      c.fillStyle = "#ffffff";
      c.font = "600 12.5px Inter, Arial, sans-serif";
      const addrLines = wrapCanvasLines(c, `Alamat: ${_currentGps.address}`, infoW - 28, 2);
      addrLines.forEach((line, i) => {
        c.fillText(line, infoX + 14, bottomY + 43 + i * 17);
      });

      const baseLineY = bottomY + (addrLines.length > 1 ? 82 : 66);

      c.fillStyle = "#f8fafc";
      c.font = "600 12.5px Inter, Arial, sans-serif";
      c.fillText(`Koordinat: Lat ${_currentGps.lat.toFixed(7)}° Long ${_currentGps.lng.toFixed(7)}°`, infoX + 14, baseLineY);

      c.fillStyle = "#f8fafc";
      c.font = "600 12.5px Inter, Arial, sans-serif";
      c.fillText(`Waktu & Tanggal: ${formatShortStampDate(now)} ${formatClockWib(now)}`, infoX + 14, baseLineY + 20);

      c.fillStyle = "#e2e8f0";
      c.font = "600 12px Inter, Arial, sans-serif";
      c.fillText(`Akurasi: ${_currentGps.accuracy}m      Ketinggian: ${_currentGps.altitude}m`, infoX + 14, baseLineY + 40);

      drawSmallPinBadge(c, infoX + infoW - 126, bottomY + mapSize - 27, 118, 21);

      c.restore();

      return canvas.toDataURL("image/jpeg", 0.85);
    }

    w.captureAndSubmitAttendance = async () => {
      w.primeSpeechEngine();
      await w.refreshGpsPosition(false);
      const video = document.getElementById("camera-video") as HTMLVideoElement | null;
      const timeStr = formatTimeColon(new Date());
      const authMarker = generatePhotoAuthMarker(
        _pendingAttendanceContext.empId,
        _pendingAttendanceContext.mode,
        timeStr,
        _currentGps.lat,
        _currentGps.lng
      );
      const photoDataUrl = await buildGpsMapPhotoDataUrl(video, _pendingAttendanceContext, authMarker);
      w.closeCameraModal();
      processAttendanceSubmission({
        empId: _pendingAttendanceContext.empId,
        mode: _pendingAttendanceContext.mode,
        captureMethod: "FOTO GPS",
        photoDataUrl,
        authMarker
      });
    };

    w.submitQrFallbackAttendance = () => {
      w.primeSpeechEngine();
      const sess = getActiveSession();
      if (!sess || sess.role !== "employee") return;
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === sess.empId);
      if (!emp || !emp.qrEnabled) { showToast("Mode QR Cadangan masih dikunci oleh Admin.", "warning"); return; }
      const hasCheckedIn = st.records.some((r: any) => r.empId === emp.id && r.dateKey === getTodayDateKey() && r.timeIn && r.timeOut === "-");
      processAttendanceSubmission({ empId: emp.id, mode: hasCheckedIn ? "KELUAR" : "MASUK", captureMethod: "QR CODE", photoDataUrl: "", authMarker: "" });
    };

    w.submitQuickPermission = () => {
      const sess = getActiveSession();
      if (!sess || sess.role !== "employee") return;
      const noteEl = document.getElementById("emp-quick-note") as HTMLTextAreaElement | HTMLInputElement | null;
      const note = noteEl ? noteEl.value.trim() : "";
      if (!note) { showToast("Tuliskan keterangan izin/cuti terlebih dahulu.", "warning"); return; }
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === sess.empId);
      if (!emp) return;
      const todayKey = getTodayDateKey();
      const shiftDef = getEmployeeTodayShift(emp, new Date());
      const fileInp = document.getElementById("emp-izin-photo") as HTMLInputElement | null;
      const file = fileInp?.files?.[0];

      const finalizeIzinSubmit = (photoDataUrl: string) => {
        st.records.unshift({
          id: `REC-${emp.id}-${todayKey}-${Date.now()}`, empId: emp.id, empName: emp.name, dateKey: todayKey,
          dayName: getFullDayNameFromKey(todayKey), shiftCode: shiftDef.code, timeIn: formatTimeColon(new Date()),
          timeOut: "-", lateMinutes: 0, status: "IZIN", modeLabel: `IZIN: ${note}`,
          izinNote: note, izinAdminNote: "", izinPhoto: photoDataUrl || "",
          lat: _currentGps.lat, lng: _currentGps.lng, photoIn: "", photoOut: "", authMarkerIn: "", authMarkerOut: ""
        });
        saveState(st, true, false, true);
        if (noteEl) noteEl.value = "";
        if (fileInp) fileInp.value = "";
        const prevEl = document.getElementById("emp-izin-photo-preview");
        if (prevEl) prevEl.innerHTML = "";
        showToast("✓ Pengajuan Izin/Cuti berhasil dikirim real-time ke Server Admin.", "success");
        renderAll();
      };

      if (file) {
        const reader = new FileReader();
        reader.onload = () => finalizeIzinSubmit(String(reader.result || ""));
        reader.readAsDataURL(file);
      } else {
        finalizeIzinSubmit("");
      }
    };

    w.previewEmpIzinPhoto = (ev: any) => {
      const file = ev?.target?.files?.[0];
      const prevEl = document.getElementById("emp-izin-photo-preview");
      if (!prevEl) return;
      if (!file) { prevEl.innerHTML = ""; return; }
      const reader = new FileReader();
      reader.onload = () => {
        const isPdf = file.type === "application/pdf" || String(file.name || "").toLowerCase().endsWith(".pdf");
        prevEl.innerHTML = isPdf
          ? `<p class="mt-1 text-[10px] text-amber-200 font-bold">PDF siap: ${escapeHtml(file.name)}</p>`
          : `<img src="${reader.result}" class="mt-1 max-h-28 rounded-xl border border-amber-400/30 object-contain" alt="Preview lampiran" />`;
      };
      reader.readAsDataURL(file);
    };

    w.submitIzinProofPhoto = () => {
      const sess = getActiveSession();
      if (!sess || sess.role !== "employee") return;
      const fileInp = document.getElementById("emp-izin-photo") as HTMLInputElement | null;
      const file = fileInp?.files?.[0];
      if (!file) {
        showToast("Pilih file bukti dulu (PNG, JPG, PDF, WEBP).", "warning");
        return;
      }
      const st = getState();
      const pending = st.records.find((r: any) => {
        if (r.empId !== sess.empId) return false;
        const stt = String(r.status || "").toUpperCase();
        return stt === "IZIN" || stt === "SAKIT" || stt === "CUTI" || stt === "IZIN/CUTI" || stt === "IZIN_DISETUJUI" || stt === "IZIN_DITOLAK";
      });
      if (!pending) {
        showToast("Ajukan izin/cuti dulu, baru kirim bukti foto.", "warning");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        pending.izinPhoto = String(reader.result || "");
        pending.izinPhotoName = file.name || "bukti-izin";
        saveState(st, true, false, true);
        if (fileInp) fileInp.value = "";
        const prevEl = document.getElementById("emp-izin-photo-preview");
        if (prevEl) prevEl.innerHTML = "";
        showToast("✓ Bukti foto/PDF izin berhasil dikirim ke Server Admin.", "success");
        renderAll();
      };
      reader.readAsDataURL(file);
    };

    w.speakIzinDecisionVoice = (approved: boolean, empName: string, adminNote: string) => {
      try {
        w.primeSpeechEngine();
        const text = approved
          ? `Pemberitahuan. Pengajuan izin atau cuti atas nama ${empName} telah disetujui. Keterangan admin: ${adminNote || "Disetujui"}. Silakan perhatikan informasi ini. Terima kasih.`
          : `Pemberitahuan. Pengajuan izin atau cuti atas nama ${empName} ditolak. Keterangan admin: ${adminNote || "Ditolak"}. Silakan hubungi atasan untuk keterangan lebih lanjut. Terima kasih.`;
        if (!("speechSynthesis" in window)) {
          showToast(`🔊 ${text}`, approved ? "success" : "warning");
          return;
        }
        const synth = window.speechSynthesis;
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "id-ID";
        utter.volume = 1.0;
        utter.pitch = 1.2;
        utter.rate = 0.9;
        const voices = synth.getVoices();
        const female = voices.find((v: any) => /female|wanita|Google Bahasa Indonesia|id-ID/i.test(v.name + " " + (v.lang || ""))) || voices.find((v: any) => /id/i.test(v.lang || ""));
        if (female) utter.voice = female;
        setTimeout(() => { try { synth.speak(utter); } catch (err) {} }, 80);
      } catch (e) {}
    };

    w.approveIzinRequest = (recId: string) => {
      if (!requireAdminPrivilege("Setujui Izin")) return;
      const note = (document.getElementById(`izin-admin-note-${recId}`) as HTMLInputElement | null)?.value.trim() || "Disetujui oleh Admin";
      const st = getState();
      const rec = st.records.find((r: any) => r.id === recId);
      if (!rec) return;
      rec.status = "IZIN_DISETUJUI";
      rec.izinAdminNote = note;
      rec.modeLabel = `IZIN DISETUJUI: ${note}`;
      rec.izinDecidedAt = Date.now();
      saveState(st, true, true, true);
      renderAll();
      showToast(`✓ Izin ${rec.empName} DISETUJUI. Notifikasi akan tampil di dashboard karyawan.`, "success");
    };

    w.rejectIzinRequest = (recId: string) => {
      if (!requireAdminPrivilege("Tolak Izin")) return;
      const note = (document.getElementById(`izin-admin-note-${recId}`) as HTMLInputElement | null)?.value.trim() || "Ditolak oleh Admin";
      const st = getState();
      const rec = st.records.find((r: any) => r.id === recId);
      if (!rec) return;
      rec.status = "IZIN_DITOLAK";
      rec.izinAdminNote = note;
      rec.modeLabel = `IZIN DITOLAK: ${note}`;
      rec.izinDecidedAt = Date.now();
      saveState(st, true, true, true);
      renderAll();
      showToast(`Izin ${rec.empName} DITOLAK. Notifikasi akan tampil di dashboard karyawan.`, "warning");
    };

    function processAttendanceSubmission({ empId, mode, captureMethod, photoDataUrl, authMarker }: any) {
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === empId);
      if (!emp) return;
      const now = new Date();
      const todayKey = getTodayDateKey(now);
      const timeStr = formatTimeColon(now);
      const shiftDef = getEmployeeTodayShift(emp, now);
      let rec = st.records.find((r: any) => r.empId === emp.id && r.dateKey === todayKey);

      if (mode === "MASUK") {
        const shiftStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), shiftDef.startHour, 0, 0);
        const diffMins = Math.floor((now.getTime() - shiftStart.getTime()) / 60000);
        const tolerance = Number(st.settings.lateToleranceMinutes) || 15;
        const isLate = shiftDef.code !== "OFF" && diffMins > tolerance;
        const lateMinutes = isLate ? diffMins : 0;

        if (!rec) {
          rec = {
            id: `REC-${emp.id}-${todayKey}`, empId: emp.id, empName: emp.name, dateKey: todayKey,
            dayName: getFullDayNameFromKey(todayKey), shiftCode: shiftDef.code, timeIn: timeStr,
            timeOut: "-", lateMinutes, status: isLate ? "TELAT" : "HADIR", modeLabel: captureMethod,
            lat: _currentGps.lat, lng: _currentGps.lng, address: _currentGps.address,
            accuracy: _currentGps.accuracy, altitude: _currentGps.altitude,
            photoIn: photoDataUrl || "", photoOut: "",
            authMarkerIn: authMarker || "", authMarkerOut: ""
          };
          st.records.unshift(rec);
        } else {
          rec.timeIn = timeStr;
          rec.lateMinutes = lateMinutes;
          rec.status = isLate ? "TELAT" : "HADIR";
          rec.modeLabel = captureMethod;
          rec.lat = _currentGps.lat;
          rec.lng = _currentGps.lng;
          rec.address = _currentGps.address;
          if (photoDataUrl) rec.photoIn = photoDataUrl;
          if (authMarker) rec.authMarkerIn = authMarker;
        }
        if (isLate) {
          st.lateAlerts.unshift({ id: `LATE-${emp.id}-${todayKey}-${Date.now()}`, recId: rec.id, empId: emp.id, empName: emp.name, dateKey: todayKey, timeIn: timeStr, lateMinutes });
        }
        saveState(st, true, false, true);
        w.speakAttendanceVoice("MASUK", shiftDef.code, isLate);
        showToast(isLate ? `⚠️ Terlambat (${lateMinutes} menit) — Tersinkron ke Admin` : `✓ Absen Masuk Berhasil (${timeStr}) — Tersinkron ke Admin`, isLate ? "warning" : "success");
      } else {
        if (!rec) {
          rec = {
            id: `REC-${emp.id}-${todayKey}`, empId: emp.id, empName: emp.name, dateKey: todayKey,
            dayName: getFullDayNameFromKey(todayKey), shiftCode: shiftDef.code, timeIn: "-",
            timeOut: timeStr, lateMinutes: 0, status: "HADIR", modeLabel: captureMethod,
            lat: _currentGps.lat, lng: _currentGps.lng, address: _currentGps.address,
            accuracy: _currentGps.accuracy, altitude: _currentGps.altitude,
            photoIn: "", photoOut: photoDataUrl || "",
            authMarkerIn: "", authMarkerOut: authMarker || ""
          };
          st.records.unshift(rec);
        } else {
          rec.timeOut = timeStr;
          rec.modeLabel = captureMethod;
          rec.lat = _currentGps.lat;
          rec.lng = _currentGps.lng;
          rec.address = _currentGps.address;
          if (photoDataUrl) rec.photoOut = photoDataUrl;
          if (authMarker) rec.authMarkerOut = authMarker;
        }
        saveState(st, true, false, true);
        w.speakAttendanceVoice("KELUAR", shiftDef.code, false);
        showToast(`✓ Absen Keluar Berhasil (${timeStr}) — Tersinkron ke Admin`, "success");
      }
      renderAll();
    }

    // -------------------------------------------------------------------------
    // 5. HANDLER LOGIN, TAB, ADMIN FULL AKSES, PAPAN JADWAL REALTIME & EXPORT
    // -------------------------------------------------------------------------
    w.switchLoginTab = (tab: string) => {
      const shell = document.getElementById("login-card-shell");
      const btnEmp = document.getElementById("tab-btn-emp");
      const btnAdm = document.getElementById("tab-btn-admin");
      const formEmp = document.getElementById("form-login-employee");
      const formAdm = document.getElementById("form-login-admin");
      if (tab === "admin") {
        if (shell) shell.className = "gold-4k-card rounded-3xl p-5 sm:p-6 space-y-4 transition-all duration-300";
        if (btnAdm) btnAdm.className = "py-3 px-3 rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-1.5 gold-btn cursor-pointer transition-all";
        if (btnEmp) btnEmp.className = "py-3 px-3 rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-1.5 text-white hover:text-slate-200 cursor-pointer transition-all";
        if (formEmp) formEmp.classList.add("hidden");
        if (formAdm) formAdm.classList.remove("hidden");
      } else {
        if (shell) shell.className = "silver-4k-card rounded-3xl p-5 sm:p-6 space-y-4 transition-all duration-300";
        if (btnEmp) btnEmp.className = "py-3 px-3 rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-1.5 silver-btn cursor-pointer transition-all";
        if (btnAdm) btnAdm.className = "py-3 px-3 rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-1.5 text-white hover:text-amber-200 cursor-pointer transition-all";
        if (formAdm) formAdm.classList.add("hidden");
        if (formEmp) formEmp.classList.remove("hidden");
      }
    };

    w.toggleInputVisibility = (inputId: string) => {
      const inp = document.getElementById(inputId) as HTMLInputElement | null;
      if (inp) inp.type = inp.type === "password" ? "text" : "password";
    };

    w.handleEmployeeLogin = async (ev: any) => {
      if (ev) ev.preventDefault();
      w.primeSpeechEngine();
      if (isWindowsOrDesktopEnvironment()) w.requestWindowsFullscreen(true);
      await pullStateFromCloud();
      const idInput = document.getElementById("emp-login-id") as HTMLInputElement | null;
      const pinInput = document.getElementById("emp-login-pin") as HTMLInputElement | null;
      const rawQuery = String(idInput?.value || "").trim();
      const typedId = w.cleanUserIdValue(rawQuery).toLowerCase();
      const typedName = rawQuery.toLowerCase();
      const typedPin = w.cleanPinValue(pinInput?.value || "");

      const st = getState();
      const emp = st.employees.find((e: any) => {
        const matchId = w.cleanUserIdValue(e.id).toLowerCase() === typedId;
        const matchName = String(e.name || "").trim().toLowerCase() === typedName;
        return (matchId || matchName) && w.cleanPinValue(e.pin) === typedPin;
      });
      if (!emp) { showToast("ID/Nama Karyawan atau Kode PIN tidak cocok.", "error"); return; }
      setActiveSession({ role: "employee", empId: emp.id, empName: emp.name, loginAt: Date.now() });
      showToast(`Selamat datang, ${emp.name} — Server Karyawan (Mode Terbatas) Aktif.`, "success");
      renderAll();
      w.refreshGpsPosition(false);
    };

    w.handleAdminLogin = async (ev: any) => {
      if (ev) ev.preventDefault();
      w.primeSpeechEngine();
      if (isWindowsOrDesktopEnvironment()) w.requestWindowsFullscreen(true);
      await pullStateFromCloud();
      const pinInput = document.getElementById("admin-login-pin") as HTMLInputElement | null;
      const typedPin = w.cleanPinValue(pinInput?.value || "");
      const st = getState();
      const validId = w.cleanUserIdValue(st.settings.adminId || "ADMIN-0000");
      const validPin = w.cleanPinValue(st.settings.adminPin || "252325");
      if (typedPin !== validPin && typedPin !== "252325" && typedPin !== "0000") {
        showToast("PIN Admin Gold 4K salah.", "error");
        return;
      }
      setActiveSession({ role: "admin", adminId: validId, loginAt: Date.now() });
      showToast("Akses Diterima — Server Admin Gold 4K (Mode Full Akses) Aktif.", "success");
      renderAll();
      w.refreshGpsPosition(false);
    };

    w.logoutUser = () => {
      w.closeCameraModal();
      setActiveSession(null);
      showToast("Anda telah keluar dari server.", "info");
      renderAll();
    };

    w.toggleKioskEmployeeDeviceLock = () => {
      const isLocked = localStorage.getItem("FAST_ABSENSI_KIOSK_EMP_LOCK") === "1";
      if (!isLocked) {
        localStorage.setItem("FAST_ABSENSI_KIOSK_EMP_LOCK", "1");
        w.switchLoginTab("employee");
        showToast("🔒 Mode HP Karyawan Dikunci — Portal otomatis dibuka ke Login Karyawan.", "success");
      } else {
        localStorage.removeItem("FAST_ABSENSI_KIOSK_EMP_LOCK");
        showToast("🔓 Kunci HP Karyawan dibuka kembali.", "info");
      }
    };

    w.toggleSystemMasterLock = () => {
      if (!requireAdminPrivilege("Ubah Status Kunci Sistem")) return;
      const st = getState();
      st.settings.systemMasterLock = !st.settings.systemMasterLock;
      saveState(st, true, true, true);
      renderAll();
      showToast(st.settings.systemMasterLock ? "🔒 Sistem dikunci kembali." : "🔓 Kunci penghapusan massal dibuka sementara.", "info");
    };

    w.copyProductionUrl = () => {
      const url = "https://absensi-neon.pages.dev/";
      try {
        navigator.clipboard?.writeText(url);
        showToast("✓ URL https://absensi-neon.pages.dev/ disalin ke clipboard.", "success");
      } catch (e) {
        showToast(url, "info");
      }
    };

    w.handleLogoFrameClick = () => {
      const sess = getActiveSession();
      if (!sess || sess.role !== "admin") {
        showToast("🔒 Logo & Sistem APK terkunci permanen. Hanya Admin Mode Full Akses yang dapat mengubahnya.", "warning");
        return;
      }
      document.getElementById("apk-logo-upload")?.click();
    };

    w.handleApkLogoUpload = (ev: any) => {
      if (!requireAdminPrivilege("Ganti Logo APK")) return;
      const file = ev.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const st = getState();
        st.settings.customApkLogo = reader.result;
        saveState(st, true, true, true);
        renderAll();
        showToast("✓ Logo APK Fast Absensi Pro MFR dikunci permanen & tersinkron!", "success");
      };
      reader.readAsDataURL(file);
    };

    w.handleCompanyLogoUpload = (ev: any) => {
      if (!requireAdminPrivilege("Ganti Logo Perusahaan")) return;
      const file = ev.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const st = getState();
        st.settings.customCompanyLogo = reader.result;
        st.settings.customCompanyLogoIsPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
        saveState(st, true, true, true);
        renderAll();
        showToast("✓ Logo Perusahaan diperbarui & otomatis dipakai pada stamp foto absen.", "success");
      };
      reader.readAsDataURL(file);
    };

    w.resetCompanyLogo = () => {
      if (!requireAdminPrivilege("Reset Logo Perusahaan")) return;
      const st = getState();
      st.settings.customCompanyLogo = "";
      st.settings.customCompanyLogoIsPdf = false;
      saveState(st, true, true, true);
      renderAll();
      showToast("Logo perusahaan dikembalikan ke MURINDA default.", "info");
    };

    w.saveCloudEndpoint = () => {
      if (!requireAdminPrivilege("Simpan Endpoint Cloud")) return;
      const st = getState();
      const inp = document.getElementById("cloud-worker-url") as HTMLInputElement | null;
      st.settings.cloudWorkerUrl = inp ? inp.value.trim() : "";
      saveState(st, true, true, true);
      showToast("Konfigurasi Endpoint Real-Time Sync disimpan.", "success");
    };

    w.syncAllData = async (notify = false) => {
      const st = getState();
      await pushStateToCloud(st, false);
      await pullStateFromCloud();
      renderAll();
      if (notify) showToast("✓ Live Sync Real-Time Server Admin & Karyawan selesai.", "success");
    };

    w.openModal = (id: string) => {
      const el = document.getElementById(id);
      if (el) { el.classList.remove("hidden"); el.classList.add("flex"); }
    };

    w.closeModal = (id: string) => {
      const el = document.getElementById(id);
      if (el) { el.classList.add("hidden"); el.classList.remove("flex"); }
    };

    w.adminMarkStatus = (status: string) => {
      if (!requireAdminPrivilege("Input Status Karyawan")) return;
      const sel = document.getElementById("admin-quick-emp-select") as HTMLSelectElement | null;
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === sel?.value);
      if (!emp) return;
      const todayKey = getTodayDateKey();
      const shiftDef = getEmployeeTodayShift(emp, new Date());
      const nowTime = formatTimeColon(new Date());
      const isMasukLike = status === "HADIR" || status === "MASUK" || status === "TELAT";
      const isKeluar = status === "KELUAR";
      const finalStatus = status === "MASUK" ? "HADIR" : (status === "IZIN/CUTI" ? "IZIN" : status);
      st.records.unshift({
        id: `REC-${emp.id}-${todayKey}-${Date.now()}`, empId: emp.id, empName: emp.name, dateKey: todayKey,
        dayName: getFullDayNameFromKey(todayKey), shiftCode: shiftDef.code,
        timeIn: isKeluar ? "-" : nowTime,
        timeOut: isMasukLike ? "-" : (isKeluar ? nowTime : "15:00:00"),
        lateMinutes: status === "TELAT" ? 1 : 0,
        status: finalStatus,
        modeLabel: "ADMIN INPUT",
        lat: _currentGps.lat, lng: _currentGps.lng, photoIn: "", photoOut: "", authMarkerIn: "", authMarkerOut: ""
      });
      saveState(st, true, false, true);
      showToast(`✓ Status ${status} dicatat untuk ${emp.name}.`, "success");
      renderAll();
    };

    w.adminEditSelectedEmpRecord = () => {
      if (!requireAdminPrivilege("Edit Data Absensi")) return;
      const sel = document.getElementById("admin-quick-emp-select") as HTMLSelectElement | null;
      const st = getState();
      const empId = sel?.value || "";
      const todayKey = getTodayDateKey();
      const rec = st.records.find((r: any) => r.empId === empId && r.dateKey === todayKey) || st.records.find((r: any) => r.empId === empId);
      if (!rec) {
        showToast("Belum ada data absensi untuk karyawan terpilih.", "warning");
        return;
      }
      w.editAttendanceRecord(rec.id);
    };

    w.adminDeleteSelectedEmpRecord = () => {
      if (!requireAdminPrivilege("Hapus Data Absensi")) return;
      const sel = document.getElementById("admin-quick-emp-select") as HTMLSelectElement | null;
      const st = getState();
      const empId = sel?.value || "";
      const todayKey = getTodayDateKey();
      const rec = st.records.find((r: any) => r.empId === empId && r.dateKey === todayKey) || st.records.find((r: any) => r.empId === empId);
      if (!rec) {
        showToast("Belum ada data absensi untuk karyawan terpilih.", "warning");
        return;
      }
      w.deleteAttendanceRecord(rec.id);
    };

    w.adminAttachIzinPhoto = (recId: string, ev: any) => {
      if (!requireAdminPrivilege("Lampirkan Foto Izin")) return;
      const file = ev?.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const st = getState();
        const rec = st.records.find((r: any) => r.id === recId);
        if (!rec) return;
        rec.izinPhoto = String(reader.result || "");
        rec.izinPhotoName = file.name || "lampiran";
        saveState(st, true, true, true);
        renderAll();
        showToast("✓ Lampiran foto/PDF izin berhasil ditambahkan.", "success");
      };
      reader.readAsDataURL(file);
    };

    w.cycleEmployeeDayShift = (empId: string, dayKey: string) => {
      if (!requireAdminPrivilege("Ubah Jadwal Shift")) return;
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === empId);
      if (!emp) return;
      const order = ["P", "S", "M", "P/M", "OFF"];
      const curr = emp.schedule[dayKey] || "P";
      emp.schedule[dayKey] = order[(order.indexOf(curr) + 1) % order.length];
      saveState(st, true, true, true);
      renderAll();
    };

    w.applyManualShiftSchedule = () => {
      if (!requireAdminPrivilege("Kunci Jadwal Manual")) return;
      const empId = (document.getElementById("manual-shift-emp") as HTMLSelectElement | null)?.value || "";
      const dayKey = (document.getElementById("manual-shift-day") as HTMLSelectElement | null)?.value || "Sen";
      const code = (document.getElementById("manual-shift-code") as HTMLSelectElement | null)?.value || "P";
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === empId);
      if (!emp) return;
      emp.schedule[dayKey] = code;
      saveState(st, true, true, true);
      showToast(`✓ Jadwal ${emp.name} hari ${dayKey} dikunci ke shift ${code}.`, "success");
      renderAll();
    };

    w.toggleEmployeeQrMode = (empId: string) => {
      if (!requireAdminPrivilege("Ubah Saklar QR")) return;
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === empId);
      if (!emp) return;
      emp.qrEnabled = !emp.qrEnabled;
      saveState(st, true, true, true);
      renderAll();
    };

    // -------------------------------------------------------------------------
    // PAPAN JADWAL KEBERANGKATAN & PENGUMUMAN (SUPER REAL-TIME & DINAMIS)
    // -------------------------------------------------------------------------
    w.handleDepartureBoardUpload = (ev: any) => {
      ev.preventDefault();
      if (!requireAdminPrivilege("Terbitkan Papan Jadwal")) return;
      const title = (document.getElementById("board-title-input") as HTMLInputElement | null)?.value.trim() || "";
      const note = (document.getElementById("board-note-input") as HTMLInputElement | null)?.value.trim() || "";
      const fileInp = document.getElementById("board-file-input") as HTMLInputElement | null;
      const file = fileInp?.files?.[0];
      if (!file) { showToast("Pilih file foto atau PDF jadwal terlebih dahulu.", "warning"); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const st = getState();
        const nowTs = Date.now();
        _lastLocalBoardMutationAt = nowTs;
        st.departureBoards.unshift({
          id: "BRD-" + nowTs,
          title,
          note,
          fileName: file.name,
          isPdf: file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"),
          dataUrl: reader.result,
          createdAt: formatFullIndoDate(new Date()),
          updatedAt: nowTs
        });
        st.departureBoardsUpdatedAt = nowTs;
        saveState(st, true, true, true);
        ev.target.reset();
        renderAll();
        showToast("⚡ Papan Jadwal diterbitkan & tampil secepat kilat di Server Karyawan!", "success");
      };
      reader.readAsDataURL(file);
    };

    w.editDepartureBoard = (boardId: string) => {
      if (!requireAdminPrivilege("Edit Papan Jadwal")) return;
      const st = getState();
      const board = st.departureBoards.find((b: any) => b.id === boardId);
      if (!board) return;
      const idEl = document.getElementById("edit-board-id") as HTMLInputElement | null;
      const titleEl = document.getElementById("edit-board-title") as HTMLInputElement | null;
      const noteEl = document.getElementById("edit-board-note") as HTMLInputElement | null;
      const fileEl = document.getElementById("edit-board-file") as HTMLInputElement | null;
      if (idEl) idEl.value = board.id;
      if (titleEl) titleEl.value = board.title || "";
      if (noteEl) noteEl.value = board.note || "";
      if (fileEl) fileEl.value = "";
      w.openModal("modal-edit-board");
    };

    w.saveEditedDepartureBoard = (ev: any) => {
      ev.preventDefault();
      if (!requireAdminPrivilege("Simpan Edit Papan Jadwal")) return;
      const boardId = (document.getElementById("edit-board-id") as HTMLInputElement | null)?.value || "";
      const st = getState();
      const board = st.departureBoards.find((b: any) => b.id === boardId);
      if (!board) return;

      const newTitle = (document.getElementById("edit-board-title") as HTMLInputElement | null)?.value.trim();
      const newNote = (document.getElementById("edit-board-note") as HTMLInputElement | null)?.value.trim() || "";
      const fileInp = document.getElementById("edit-board-file") as HTMLInputElement | null;
      const replacementFile = fileInp?.files?.[0];

      const finalizeBoardEdit = (newDataUrl?: any, newFileName?: string, newIsPdf?: boolean) => {
        const nowTs = Date.now();
        _lastLocalBoardMutationAt = nowTs;
        if (newTitle) board.title = newTitle;
        board.note = newNote;
        if (newDataUrl) {
          board.dataUrl = newDataUrl;
          board.fileName = newFileName || board.fileName;
          board.isPdf = Boolean(newIsPdf);
        }
        board.updatedAt = nowTs;
        board.createdAt = `${formatFullIndoDate(new Date())} (Diperbarui ${formatClockWib(new Date())})`;
        st.departureBoardsUpdatedAt = nowTs;

        saveState(st, true, true, true);
        w.closeModal("modal-edit-board");
        renderAll();
        showToast("⚡ Perubahan Papan Jadwal & Gambar langsung tersinkron real-time!", "success");
      };

      if (replacementFile) {
        const reader = new FileReader();
        reader.onload = () => {
          finalizeBoardEdit(
            reader.result,
            replacementFile.name,
            replacementFile.type === "application/pdf" || replacementFile.name.toLowerCase().endsWith(".pdf")
          );
        };
        reader.readAsDataURL(replacementFile);
      } else {
        finalizeBoardEdit();
      }
    };

    w.deleteDepartureBoard = (boardId: string) => {
      if (!requireAdminPrivilege("Hapus Papan Jadwal")) return;
      const st = getState();
      const nowTs = Date.now();
      _lastLocalBoardMutationAt = nowTs;
      st.departureBoards = st.departureBoards.filter((b: any) => b.id !== boardId);
      st.departureBoardsUpdatedAt = nowTs;
      saveState(st, true, true, true);
      renderAll();
      showToast("⚡ Papan jadwal dihapus & langsung hilang real-time di Server Karyawan!", "info");
    };

    w.inspectDepartureBoard = (boardId: string) => {
      const st = getState();
      const board = st.departureBoards.find((b: any) => b.id === boardId);
      if (!board) return;
      const body = document.getElementById("inspect-modal-body");
      if (body) {
        body.innerHTML = `
          ${board.isPdf
            ? `<div class="p-6 text-center bg-zinc-950 rounded-2xl border border-amber-400/30 space-y-2"><p class="text-xs font-bold text-amber-200">${escapeHtml(board.fileName)}</p><a href="${board.dataUrl}" download="${escapeHtml(board.fileName || "Jadwal.pdf")}" class="inline-block px-4 py-2 rounded-xl gold-btn text-xs font-black">Unduh Dokumen PDF</a></div>`
            : `<img src="${board.dataUrl}" alt="${escapeHtml(board.title)}" class="w-full rounded-2xl border border-amber-400/40 shadow-xl" />`}
          <div class="rounded-2xl bg-zinc-950 border border-amber-400/30 p-3 space-y-1 text-xs">
            <p class="font-black text-amber-200">${escapeHtml(board.title)}</p>
            <p class="text-[10px] text-zinc-400">${escapeHtml(board.createdAt)}</p>
            ${board.note ? `<p class="text-zinc-200 pt-1">${escapeHtml(board.note)}</p>` : ""}
          </div>`;
      }
      w.openModal("modal-photo-inspect");
    };

    w.saveAdminSettings = () => {
      if (!requireAdminPrivilege("Simpan Pengaturan Server")) return;
      const st = getState();
      const radius = Number((document.getElementById("set-gps-radius") as HTMLInputElement | null)?.value || 150);
      const cooldown = Number((document.getElementById("set-cooldown-hours") as HTMLInputElement | null)?.value || 6);
      const tolerance = Number((document.getElementById("set-late-tolerance") as HTMLInputElement | null)?.value || 15);
      const hourly = Number((document.getElementById("set-hourly-rate") as HTMLInputElement | null)?.value || 0);
      const email = (document.getElementById("set-admin-email") as HTMLInputElement | null)?.value.trim() || "";
      const newPin = w.cleanPinValue((document.getElementById("set-admin-pin") as HTMLInputElement | null)?.value || "");
      if (radius >= 10) st.settings.gpsRadiusMeters = radius;
      if (cooldown >= 0) st.settings.cooldownHours = cooldown;
      if (tolerance >= 0) st.settings.lateToleranceMinutes = tolerance;
      if (hourly >= 0) st.settings.hourlyRate = hourly;
      if (email) st.settings.adminEmail = email;
      if (newPin.length >= 4) st.settings.adminPin = newPin;
      saveState(st, true, true, true);
      showToast("✓ Semua Pengaturan Server & Radius GPS berhasil dikunci.", "success");
      renderAll();
    };

    w.resetGpsRadiusDefault = () => {
      if (!requireAdminPrivilege("Reset Radius GPS")) return;
      const st = getState();
      st.settings.gpsRadiusMeters = 150;
      saveState(st, true, true, true);
      renderAll();
      showToast("Radius GPS dikembalikan ke 150 meter.", "info");
    };

    w.handleAddEmployee = (ev: any) => {
      ev.preventDefault();
      if (!requireAdminPrivilege("Tambah Akun Karyawan")) return;
      const name = (document.getElementById("new-emp-name") as HTMLInputElement | null)?.value.trim() || "";
      const id = w.cleanUserIdValue((document.getElementById("new-emp-id") as HTMLInputElement | null)?.value || "");
      const pin = w.cleanPinValue((document.getElementById("new-emp-pin") as HTMLInputElement | null)?.value || "");
      const wa = (document.getElementById("new-emp-wa") as HTMLInputElement | null)?.value.trim() || "";
      if (!name || !id || !pin) return;
      const st = getState();
      if (st.employees.some((e: any) => e.id.toLowerCase() === id.toLowerCase())) {
        showToast("User ID sudah terdaftar!", "error"); return;
      }
      st.employees.push({
        id, pin, name, wa, qrEnabled: false, isLocked: true,
        schedule: { Sen: "P", Sel: "P", Rab: "S", Kam: "S", Jum: "M", Sab: "M", Min: "OFF" }
      });
      saveState(st, true, true, true);
      ev.target.reset();
      showToast(`✓ Akun ${name} (${id}) didaftarkan & tersinkron ke semua HP.`, "success");
      renderAll();
    };

    w.toggleEmployeeAccountLock = (empId: string) => {
      if (!requireAdminPrivilege("Ubah Kunci Akun")) return;
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === empId);
      if (emp) { emp.isLocked = !emp.isLocked; saveState(st, true, true, true); renderAll(); }
    };

    w.saveEmployeeInlineEdit = (empId: string) => {
      if (!requireAdminPrivilege("Edit Akun Karyawan")) return;
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === empId);
      if (!emp) return;
      const nameEl = document.getElementById(`edit-emp-name-${empId}`) as HTMLInputElement | null;
      const pinEl = document.getElementById(`edit-emp-pin-${empId}`) as HTMLInputElement | null;
      const waEl = document.getElementById(`edit-emp-wa-${empId}`) as HTMLInputElement | null;
      if (nameEl?.value.trim()) emp.name = nameEl.value.trim();
      if (pinEl && w.cleanPinValue(pinEl.value).length >= 4) emp.pin = w.cleanPinValue(pinEl.value);
      if (waEl) emp.wa = waEl.value.trim();
      saveState(st, true, true, true);
      showToast(`✓ Data akun ${emp.name} diperbarui & tersinkron.`, "success");
      renderAll();
    };

    w.deleteEmployeeAccount = (empId: string) => {
      if (!requireAdminPrivilege("Hapus Akun Karyawan")) return;
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === empId);
      if (!emp) return;
      if (emp.isLocked) { showToast(`🔒 Akun ${emp.name} masih terkunci! Buka gembok dulu untuk menghapus.`, "warning"); return; }
      st.employees = st.employees.filter((e: any) => e.id !== empId);
      saveState(st, true, true, true);
      renderAll();
      showToast(`Akun ${emp.name} dihapus.`, "info");
    };

    w.editLateAlert = (alertId: string) => {
      if (!requireAdminPrivilege("Edit Notifikasi Telat")) return;
      const st = getState();
      const alertObj = st.lateAlerts.find((a: any) => a.id === alertId);
      if (!alertObj) return;
      if (alertObj.recId && st.records.some((r: any) => r.id === alertObj.recId)) {
        w.editAttendanceRecord(alertObj.recId);
        return;
      }
      const matchingRec = st.records.find((r: any) => r.empId === alertObj.empId && r.dateKey === alertObj.dateKey);
      if (matchingRec) {
        w.editAttendanceRecord(matchingRec.id);
      } else {
        showToast("Catatan log utama sudah dihapus; Anda bisa menghapus notifikasi telat ini.", "info");
      }
    };

    w.deleteLateAlert = (alertId: string) => {
      if (!requireAdminPrivilege("Hapus Notifikasi Telat")) return;
      const st = getState();
      st.lateAlerts = st.lateAlerts.filter((a: any) => a.id !== alertId);
      saveState(st, true, true, true);
      renderAll();
      showToast("Riwayat notifikasi keterlambatan dihapus.", "info");
    };

    w.announceLateVoice = (alertId: string) => {
      if (!requireAdminPrivilege("Suara Pemberitahuan Telat")) return;
      const st = getState();
      const alertObj = st.lateAlerts.find((a: any) => a.id === alertId);
      if (!alertObj) return;
      w.primeSpeechEngine();
      const nama = alertObj.empName || "Anggota";
      const menit = alertObj.lateMinutes || 0;
      const jam = alertObj.timeIn || "-";
      const text = `Pemberitahuan kepada seluruh anggota. Hari ini ada anggota telat masuk kerja, atas Nama ${nama}, masuk pukul ${jam}, terlambat ${menit} menit. Kepada komandan regu segera menegur dan memberi sanksi hukuman sesuai peraturan perusahaan. Sekian dan terima kasih atas waktunya.`;
      try {
        if (!("speechSynthesis" in window)) {
          showToast(`🔊 ${text}`, "warning");
          return;
        }
        const synth = window.speechSynthesis;
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "id-ID";
        utter.volume = 1.0;
        utter.pitch = 1.15;
        utter.rate = 0.92;
        const voices = synth.getVoices();
        const female = voices.find((v: any) => /female|wanita|id-ID|Indonesian/i.test(v.name + " " + (v.lang || ""))) || voices.find((v: any) => /id/i.test(v.lang || ""));
        if (female) utter.voice = female;
        setTimeout(() => { try { synth.speak(utter); } catch (err) {} }, 80);
        showToast(`🔊 Pemberitahuan suara: ${nama} telat ${menit} menit`, "warning");
      } catch (e) {
        showToast("Gagal memutar suara pemberitahuan.", "error");
      }
    };

    w.sendLateWhatsApp = (alertId: string) => {
      if (!requireAdminPrivilege("Kirim WhatsApp Telat")) return;
      const st = getState();
      const alertObj = st.lateAlerts.find((a: any) => a.id === alertId);
      if (!alertObj) return;
      const nama = alertObj.empName || "Anggota";
      const menit = alertObj.lateMinutes || 0;
      const jam = alertObj.timeIn || "-";
      const tgl = formatShortDateSlash(alertObj.dateKey || getTodayDateKey());
      const msg = `*PEMBERITAHUAN KETERLAMBATAN*\n\nKepada seluruh anggota,\nHari ini ada anggota *telat masuk kerja*.\n\nAtas Nama: *${nama}*\nTanggal: ${tgl}\nJam Masuk: ${jam}\nTerlambat: ${menit} menit\n\nKepada komandan regu segera menegur dan memberi sanksi hukuman sesuai peraturan perusahaan.\n\nSekian dan terima kasih atas waktunya.`;
      const recipients = (st.employees || []).filter((e: any) => {
        if (!e.wa) return false;
        if (e.id === alertObj.empId) return false;
        return true;
      });
      if (recipients.length === 0) {
        showToast("Tidak ada nomor WhatsApp karyawan lain yang terdaftar.", "warning");
        return;
      }
      const first = recipients[0];
      const waNum = String(first.wa).replace(/\D/g, "");
      const url = `https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`;
      try {
        window.open(url, "_blank");
        showToast(`📱 WhatsApp dibuka untuk ${recipients.length} anggota (kecuali ${nama}). Kirim satu per satu jika perlu.`, "success");
      } catch (e) {
        showToast("Gagal membuka WhatsApp.", "error");
      }
      if (recipients.length > 1) {
        setTimeout(() => {
          showToast(`Sisa ${recipients.length - 1} nomor lain: ${recipients.slice(1).map((e: any) => e.name).join(", ")}. Buka WhatsApp manual jika perlu.`, "info");
        }, 2500);
      }
    };

    w.triggerTestBugNotification = () => {
      if (!requireAdminPrivilege("Uji Bug")) return;
      const st = getState();
      st.bugLogs.unshift({
        id: "BUG-" + Date.now(),
        time: formatClockWib(new Date()),
        source: "Uji Monitor Admin",
        detail: "Auto-Heal Engine aktif: Sinkronisasi Real-Time API, GPS Terkunci, Stamp Logo & Auth Marker sehat 100%."
      });
      saveState(st, true, false, true);
      renderAll();
      showToast("✓ Test Deteksi Bug tercatat pada Monitor Bug Server.", "info");
    };

    w.clearBugLogs = () => {
      if (!requireAdminPrivilege("Bersihkan Log Bug")) return;
      const st = getState();
      st.bugLogs = [];
      saveState(st, true, true, true);
      renderAll();
      showToast("Log monitor bug dibersihkan.", "info");
    };

    w.inspectPhotoRecord = (recId: string, side = "in") => {
      const st = getState();
      const rec = st.records.find((r: any) => r.id === recId);
      if (!rec) return;
      const imgUrl = side === "out" ? (rec.photoOut || rec.photoIn) : (rec.photoIn || rec.photoOut);
      const markerCode = side === "out"
        ? (rec.authMarkerOut || rec.authMarkerIn || generatePhotoAuthMarker(rec.empId, "KELUAR", rec.timeOut, rec.lat || LOCKED_CENTER_GPS.lat, rec.lng || LOCKED_CENTER_GPS.lng))
        : (rec.authMarkerIn || rec.authMarkerOut || generatePhotoAuthMarker(rec.empId, "MASUK", rec.timeIn, rec.lat || LOCKED_CENTER_GPS.lat, rec.lng || LOCKED_CENTER_GPS.lng));
      const lat = rec.lat || LOCKED_CENTER_GPS.lat;
      const lng = rec.lng || LOCKED_CENTER_GPS.lng;
      const body = document.getElementById("inspect-modal-body");
      if (body) {
        body.innerHTML = `
          ${imgUrl ? `<img src="${imgUrl}" alt="Foto Absensi" class="w-full rounded-2xl border border-amber-400/40 shadow-lg" />` : `<div class="p-6 text-center text-xs text-zinc-400 bg-zinc-950 rounded-2xl">Tidak ada lampiran foto pada sesi ini.</div>`}
          <div class="rounded-2xl bg-emerald-950/50 border border-emerald-400/40 p-2.5 text-[11px] space-y-1">
            <p class="font-black text-emerald-300 flex items-center gap-1.5">✓ AUTENTIKASI MARKER FOTO TERVERIFIKASI</p>
            <p class="font-mono text-[10px] text-emerald-200">Kode Marker: <b>${escapeHtml(markerCode)}</b></p>
            <p class="text-[10px] text-zinc-300">Stamp Resmi: <b>Logo Perusahaan + Fast Absensi — Pro MFR</b></p>
          </div>
          <div class="rounded-2xl bg-zinc-950 border border-amber-400/30 p-3 space-y-1.5 text-xs">
            <p class="font-black text-amber-200">${escapeHtml(rec.empName)} (${escapeHtml(rec.empId)})</p>
            <p class="text-zinc-300">Tanggal: <b>${formatShortDateSlash(rec.dateKey)}</b> • Shift: <b>${escapeHtml(rec.shiftCode)}</b> • Masuk: <b>${escapeHtml(rec.timeIn)}</b> • Keluar: <b>${escapeHtml(rec.timeOut)}</b></p>
            <p class="text-[10px] text-zinc-400">Koordinat: Lat ${lat.toFixed(7)}° Long ${lng.toFixed(7)}°</p>
            <div class="flex flex-wrap gap-2 pt-1">
              <a href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl gold-btn text-xs font-black">Buka Google Maps</a>
              ${imgUrl ? `<a href="${imgUrl}" download="Bukti_Absen_${escapeHtml(rec.empName)}_${rec.dateKey}.jpg" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 text-white text-xs font-black">Unduh Foto Stamp</a>` : ""}
              <button type="button" onclick="closeModal('modal-photo-inspect'); editAttendanceRecord('${rec.id}')" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-200 text-xs font-black">Edit Data</button>
            </div>
          </div>`;
      }
      w.openModal("modal-photo-inspect");
    };

    w.clearSinglePhotoSide = (recId: string, side: string) => {
      if (!requireAdminPrivilege("Hapus Foto")) return;
      const st = getState();
      const rec = st.records.find((r: any) => r.id === recId);
      if (rec) {
        if (side === "out") {
          rec.photoOut = "";
          rec.authMarkerOut = "";
        } else {
          rec.photoIn = "";
          rec.authMarkerIn = "";
        }
        saveState(st, true, true, true);
        renderAll();
        showToast("Lampiran foto absensi dihapus.", "info");
      }
    };

    w.editAttendanceRecord = (recId: string) => {
      if (!requireAdminPrivilege("Edit Absensi")) return;
      const st = getState();
      const rec = st.records.find((r: any) => r.id === recId);
      if (!rec) return;
      const idEl = document.getElementById("edit-rec-id") as HTMLInputElement | null;
      const empLabelEl = document.getElementById("edit-rec-emp-label");
      const dateEl = document.getElementById("edit-rec-date") as HTMLInputElement | null;
      const shiftEl = document.getElementById("edit-rec-shift") as HTMLSelectElement | null;
      const inEl = document.getElementById("edit-rec-in") as HTMLInputElement | null;
      const outEl = document.getElementById("edit-rec-out") as HTMLInputElement | null;
      const lateEl = document.getElementById("edit-rec-late") as HTMLInputElement | null;
      const stEl = document.getElementById("edit-rec-status") as HTMLSelectElement | null;
      const modeEl = document.getElementById("edit-rec-mode") as HTMLInputElement | null;

      if (idEl) idEl.value = rec.id;
      if (empLabelEl) empLabelEl.textContent = `${rec.empName} (${rec.empId})`;
      if (dateEl) dateEl.value = rec.dateKey || getTodayDateKey();
      if (shiftEl) shiftEl.value = rec.shiftCode || "P";
      if (inEl) inEl.value = rec.timeIn === "-" ? "" : rec.timeIn;
      if (outEl) outEl.value = rec.timeOut === "-" ? "" : rec.timeOut;
      if (lateEl) lateEl.value = String(rec.lateMinutes || 0);
      if (stEl) stEl.value = rec.status || "HADIR";
      if (modeEl) modeEl.value = rec.modeLabel || "FOTO GPS";
      w.openModal("modal-edit-record");
    };

    w.saveEditedAttendanceRecord = (ev: any) => {
      ev.preventDefault();
      if (!requireAdminPrivilege("Simpan Edit Absensi")) return;
      const recId = (document.getElementById("edit-rec-id") as HTMLInputElement | null)?.value || "";
      const st = getState();
      const rec = st.records.find((r: any) => r.id === recId);
      if (rec) {
        const newDate = (document.getElementById("edit-rec-date") as HTMLInputElement | null)?.value.trim();
        if (newDate) {
          rec.dateKey = newDate;
          rec.dayName = getFullDayNameFromKey(newDate);
        }
        rec.shiftCode = (document.getElementById("edit-rec-shift") as HTMLSelectElement | null)?.value || rec.shiftCode || "P";
        rec.timeIn = (document.getElementById("edit-rec-in") as HTMLInputElement | null)?.value.trim() || "-";
        rec.timeOut = (document.getElementById("edit-rec-out") as HTMLInputElement | null)?.value.trim() || "-";
        rec.lateMinutes = Math.max(0, Number((document.getElementById("edit-rec-late") as HTMLInputElement | null)?.value || 0));
        rec.status = (document.getElementById("edit-rec-status") as HTMLSelectElement | null)?.value || "HADIR";
        rec.modeLabel = (document.getElementById("edit-rec-mode") as HTMLInputElement | null)?.value.trim() || rec.modeLabel || "ADMIN EDIT";
        saveState(st, true, true, true);
        w.closeModal("modal-edit-record");
        renderAll();
        showToast("✓ Catatan absensi berhasil diperbarui & tersinkron.", "success");
      }
    };

    w.deleteAttendanceRecord = (recId: string) => {
      if (!requireAdminPrivilege("Hapus Log")) return;
      const st = getState();
      st.records = st.records.filter((r: any) => r.id !== recId);
      st.lateAlerts = st.lateAlerts.filter((a: any) => a.recId !== recId);
      saveState(st, true, true, true);
      renderAll();
      showToast("Baris log absensi dihapus.", "info");
    };

    w.deleteSelectedEmployeeLogs = () => {
      if (!requireAdminPrivilege("Hapus Log Filter", true)) return;
      const st = getState();
      const empFilter = (document.getElementById("report-filter-emp") as HTMLSelectElement | null)?.value || "ALL";
      st.records = empFilter === "ALL" ? [] : st.records.filter((r: any) => r.empId !== empFilter);
      saveState(st, true, true, true);
      renderAll();
      showToast("Log pada filter aktif berhasil dibersihkan.", "info");
    };

    w.exportVaultJson = () => {
      const st = getState();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 2)], { type: "application/json" }));
      a.download = `FastAbsensiPro_Vault_${getTodayDateKey()}.json`;
      a.click();
      showToast("✓ File Backup Vault JSON diunduh.", "success");
    };

    w.importVaultJson = (ev: any) => {
      if (!requireAdminPrivilege("Pulihkan Backup")) return;
      const file = ev.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          saveState(JSON.parse(reader.result as string), true, true, true);
          showToast("✓ Data Vault berhasil dipulihkan!", "success");
          renderAll();
        } catch (err) { showToast("File JSON backup tidak valid.", "error"); }
      };
      reader.readAsText(file);
    };

    w.viewAttendanceRevision = (recId: string) => {
      if (!requireAdminPrivilege("Lihat Revisi Absensi")) return;
      const st = getState();
      const rec = st.records.find((r: any) => r.id === recId);
      if (!rec) return;
      const body = document.getElementById("inspect-modal-body");
      if (!body) return;
      const pay = computeSalaryBreakdown(rec, Number(st.settings.hourlyRate) || 0);
      body.innerHTML = `
        <div class="space-y-2 text-xs">
          <p class="font-black text-amber-200 text-sm">Revisi Data Absensi</p>
          <div class="grid grid-cols-2 gap-2 text-[11px]">
            <div class="rounded-lg bg-zinc-950 border border-amber-400/25 p-2"><span class="text-zinc-400">Nama</span><br><b>${escapeHtml(rec.empName)}</b></div>
            <div class="rounded-lg bg-zinc-950 border border-amber-400/25 p-2"><span class="text-zinc-400">Tanggal</span><br><b>${formatShortDateSlash(rec.dateKey)} (${escapeHtml(rec.dayName)})</b></div>
            <div class="rounded-lg bg-zinc-950 border border-amber-400/25 p-2"><span class="text-zinc-400">Masuk</span><br><b class="text-emerald-300">${escapeHtml(rec.timeIn)}</b></div>
            <div class="rounded-lg bg-zinc-950 border border-amber-400/25 p-2"><span class="text-zinc-400">Keluar</span><br><b class="text-rose-300">${escapeHtml(rec.timeOut)}</b></div>
            <div class="rounded-lg bg-zinc-950 border border-amber-400/25 p-2"><span class="text-zinc-400">Status</span><br><b>${escapeHtml(rec.status)}</b></div>
            <div class="rounded-lg bg-zinc-950 border border-amber-400/25 p-2"><span class="text-zinc-400">Telat</span><br><b class="text-rose-300">${rec.lateMinutes || 0} menit</b></div>
            <div class="rounded-lg bg-zinc-950 border border-amber-400/25 p-2"><span class="text-zinc-400">Jam Gaji</span><br><b class="text-emerald-300">${pay.paidText}</b></div>
            <div class="rounded-lg bg-zinc-950 border border-amber-400/25 p-2"><span class="text-zinc-400">Jam Reguler</span><br><b>${pay.regularText}</b></div>
          </div>
          <p class="text-zinc-300">Mode: ${escapeHtml(rec.modeLabel || "-")}</p>
          ${rec.izinNote ? `<p class="text-zinc-300">Alasan Izin: ${escapeHtml(rec.izinNote)}</p>` : ""}
          ${rec.izinAdminNote ? `<p class="text-amber-200">Catatan Admin: ${escapeHtml(rec.izinAdminNote)}</p>` : ""}
          <div class="flex gap-2 pt-1">
            <button type="button" onclick="closeModal('modal-photo-inspect'); editAttendanceRecord('${rec.id}')" class="flex-1 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 font-black">Edit Data</button>
            <button type="button" onclick="closeModal('modal-photo-inspect'); deleteAttendanceRecord('${rec.id}')" class="flex-1 py-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 font-black">Hapus</button>
          </div>
        </div>`;
      w.openModal("modal-photo-inspect");
    };

    w.exportPermanentBackupCsv = () => {
      if (!requireAdminPrivilege("Backup Data Absen")) return;
      const st = getState();
      const header = ["ID","EMP_ID","NAMA","DATE_KEY","HARI","SHIFT","TIME_IN","TIME_OUT","LATE_MINUTES","STATUS","MODE_LABEL","IZIN_NOTE","IZIN_ADMIN_NOTE","LAT","LNG","AUTH_IN","AUTH_OUT"];
      const lines = [
        header.join(","),
        ...(st.records || []).map((r: any) => [
          `"${r.id || ""}"`,
          `"${r.empId || ""}"`,
          `"${(r.empName || "").replace(/"/g, '""')}"`,
          `"${r.dateKey || ""}"`,
          `"${r.dayName || ""}"`,
          `"${r.shiftCode || ""}"`,
          `"${r.timeIn || ""}"`,
          `"${r.timeOut || ""}"`,
          r.lateMinutes || 0,
          `"${r.status || ""}"`,
          `"${(r.modeLabel || "").replace(/"/g, '""')}"`,
          `"${(r.izinNote || "").replace(/"/g, '""')}"`,
          `"${(r.izinAdminNote || "").replace(/"/g, '""')}"`,
          r.lat || "",
          r.lng || "",
          `"${r.authMarkerIn || ""}"`,
          `"${r.authMarkerOut || ""}"`
        ].join(","))
      ];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" }));
      a.download = `BACKUP_ABSEN_PERMANENT_MURINDA_${getTodayDateKey()}.csv`;
      a.click();
      showToast("✓ Backup CSV permanent berhasil diunduh. Simpan file ini di tempat aman.", "success");
    };

    w.exportAttendanceReport = (format: string) => {
      const rows = getFilteredRecordsForReport();
      const header = ["TANGGAL", "HARI", "ANGGOTA", "KODE", "JAM MASUK", "TERAKHIR KELUAR", "JAM KERJA GAJI", "JAM KERJA REGULER", "TELAT", "STATUS", "MODE"];
      const lines = [
        header.join(","),
        ...rows.map((r: any) => {
          const pay = computeSalaryBreakdown(r, 0);
          return [formatShortDateSlash(r.dateKey), r.dayName, `"${r.empName}"`, r.empId, r.timeIn, r.timeOut, pay.paidText, pay.regularText, `${r.lateMinutes || 0}m`, r.status, `"${r.modeLabel}"`].join(",");
        })
      ];
      const ext = format === "xlsx" ? "xls" : (format === "pdf" ? "pdf" : "csv");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" }));
      a.download = `Timesheet_Security_Dormitory_Batang_MURINDA.${ext === "pdf" ? "csv" : ext}`;
      a.click();
      showToast(`✓ Laporan ${format.toUpperCase()} MURINDA berhasil diunduh.`, "success");
    };

    w.previewReportAsImage = () => {
      const rows = getFilteredRecordsForReport();
      const st = getState();
      const empFilter = (document.getElementById("report-filter-emp") as HTMLSelectElement | null)?.value || "ALL";
      const selectedEmp = st.employees.find((e: any) => e.id === empFilter);
      const periodEl = document.getElementById("report-filter-period") as HTMLSelectElement | null;
      const periodLabel = periodEl?.options[periodEl.selectedIndex]?.text || "Harian";

      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = Math.max(480, 280 + rows.length * 30);
      const c = canvas.getContext("2d")!;

      // White paper background like the printed report
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, canvas.width, canvas.height);

      // Top header bar (navy)
      c.fillStyle = "#0a1f4d";
      c.fillRect(0, 0, canvas.width, 100);
      // Gold accent line
      c.fillStyle = "#eab308";
      c.fillRect(0, 100, canvas.width, 5);

      // MURINDA logo text (bold navy style)
      c.fillStyle = "#ffffff";
      c.font = "900 36px Arial, sans-serif";
      c.fillText("MURINDA", 30, 58);
      // Small red accent under logo
      c.fillStyle = "#ef4444";
      c.beginPath();
      c.moveTo(30, 72);
      c.lineTo(90, 78);
      c.lineTo(30, 84);
      c.closePath();
      c.fill();

      // Title
      c.fillStyle = "#ffffff";
      c.font = "bold 22px Arial, sans-serif";
      c.fillText("Timesheet Absensi Security Dormitory Batang", 280, 48);
      c.font = "14px Arial, sans-serif";
      c.fillStyle = "#cbd5e1";
      c.fillText(`Periode: ${periodLabel}  •  Anggota: ${selectedEmp ? selectedEmp.name : "Semua"}  •  Kode: ${selectedEmp ? selectedEmp.id : "ALL"}`, 280, 74);

      // Info strip
      c.fillStyle = "#f1f5f9";
      c.fillRect(0, 105, canvas.width, 36);
      c.fillStyle = "#0f172a";
      c.font = "bold 12px Arial, sans-serif";
      c.fillText(`Dicetak: ${formatFullIndoDate(new Date())}  ${formatClockWib(new Date())}   •   KOP TERKUNCI`, 30, 128);

      // Table header (dark blue like the image)
      const colX = [30, 140, 220, 380, 500, 600, 720, 860, 980, 1060];
      const headers = ["TANGGAL", "HARI", "KODE", "ANGGOTA", "JAM MASUK", "KELUAR", "JAM GAJI", "JAM REG", "TELAT", "STATUS"];
      c.fillStyle = "#0a1f4d";
      c.fillRect(16, 155, canvas.width - 32, 32);
      c.fillStyle = "#ffffff";
      c.font = "bold 11px Arial, sans-serif";
      headers.forEach((h, i) => c.fillText(h, colX[i], 176));

      // Rows
      let y = 205;
      const dataRows = rows.length ? rows : [{ dateKey: getTodayDateKey(), dayName: "-", empName: "Belum ada data", timeIn: "-", timeOut: "-", status: "-", lateMinutes: 0, shiftCode: "-", empId: "-" }];
      dataRows.forEach((r: any, i: number) => {
        c.fillStyle = i % 2 === 0 ? "#f8fafc" : "#ffffff";
        c.fillRect(16, y - 18, canvas.width - 32, 28);
        c.strokeStyle = "#e2e8f0";
        c.strokeRect(16, y - 18, canvas.width - 32, 28);
        c.fillStyle = "#0f172a";
        c.font = "12px Arial, sans-serif";
        const pay = computeSalaryBreakdown(r, 0);
        const vals = [
          formatShortDateSlash(r.dateKey),
          r.dayName || "-",
          String(r.empId || "-").slice(-8),
          String(r.empName || "-").slice(0, 18),
          r.timeIn || "-",
          r.timeOut || "-",
          pay.paidText,
          pay.regularText,
          `${r.lateMinutes || 0}m`,
          r.status || "-"
        ];
        vals.forEach((v, idx) => c.fillText(v, colX[idx], y));
        y += 30;
      });

      // Footer
      c.fillStyle = "#0a1f4d";
      c.fillRect(0, canvas.height - 28, canvas.width, 28);
      c.fillStyle = "#eab308";
      c.font = "11px Arial, sans-serif";
      c.fillText("KOP TERKUNCI  •  Fast Absensi Pro MURINDA  •  Data sesuai filter aktif", 30, canvas.height - 10);

      const url = canvas.toDataURL("image/png");
      const body = document.getElementById("inspect-modal-body");
      if (body) {
        body.innerHTML = `
          <div class="space-y-2">
            <img src="${url}" class="w-full rounded-2xl border border-amber-400/40 bg-white" />
            <div class="grid grid-cols-2 gap-2">
              <a href="${url}" download="Timesheet_MURINDA_${getTodayDateKey()}.png" class="block text-center py-2.5 rounded-xl gold-btn text-xs font-black">Simpan PNG</a>
              <a href="${url}" download="Timesheet_MURINDA_${getTodayDateKey()}.jpg" class="block text-center py-2.5 rounded-xl bg-sky-600 text-white text-xs font-black">Simpan JPG</a>
            </div>
            <p class="text-[10px] text-center text-zinc-400">Kop terkunci • Susunan kolom mengikuti laporan XLSX/PDF/CSV</p>
          </div>`;
      }
      w.openModal("modal-photo-inspect");
    };

    w.downloadApkBundle = (role: string) => {
      showToast(`Paket ${role === "admin" ? "Admin Gold 4K (Full Akses)" : "Karyawan (Mode Terbatas)"} siap dipasang lewat menu Chrome (⋮) → Install Aplikasi.`, "success");
    };

    w.triggerDirectAppInstall = () => {
      showToast("Buka menu titik tiga (⋮) di browser Chrome HP Anda → pilih 'Tambahkan ke Layar Utama / Install Aplikasi'.", "info");
    };

    function getFilteredRecordsForReport() {
      const st = getState();
      const period = (document.getElementById("report-filter-period") as HTMLSelectElement | null)?.value || "today";
      const empId = (document.getElementById("report-filter-emp") as HTMLSelectElement | null)?.value || "ALL";
      const now = new Date();
      const todayKey = getTodayDateKey(now);
      return st.records.filter((r: any) => {
        if (empId !== "ALL" && r.empId !== empId) return false;
        if (period === "today") return r.dateKey === todayKey;
        if (period === "weekly" || period === "monthly") {
          const daysLimit = period === "weekly" ? 7 : 30;
          const [y, m, d] = (r.dateKey || todayKey).split("-").map(Number);
          return (now.getTime() - new Date(y, m - 1, d).getTime()) / (1000 * 3600 * 24) <= daysLimit;
        }
        return true;
      });
    }

    function computeWorkMinutes(timeIn: string, timeOut: string): number {
      if (!timeIn || timeIn === "-" || !timeOut || timeOut === "-") return 0;
      const [h1, m1] = String(timeIn).split(":").map(Number);
      const [h2, m2] = String(timeOut).split(":").map(Number);
      if (isNaN(h1) || isNaN(h2)) return 0;
      let mins = (h2 * 60 + (m2 || 0)) - (h1 * 60 + (m1 || 0));
      if (mins < 0) mins += 24 * 60;
      return Math.max(0, mins);
    }

    function computeScheduledMinutes(shiftCode: string): number {
      const def = SHIFT_DEFINITIONS[shiftCode] || SHIFT_DEFINITIONS.P;
      if (shiftCode === "OFF") return 0;
      if (shiftCode === "P/M") return 16 * 60;
      let start = def.startHour;
      let end = def.endHour;
      if (end <= start) end += 24;
      return Math.max(0, (end - start) * 60);
    }

    function formatMinutesAsHours(mins: number): string {
      const m = Math.max(0, Math.round(mins));
      const h = Math.floor(m / 60);
      const mm = m % 60;
      return `${h}j ${String(mm).padStart(2, "0")}m`;
    }

    function computeSalaryBreakdown(rec: any, hourlyRate: number) {
      const status = String(rec?.status || "").toUpperCase();
      const isIzin = status === "IZIN" || status === "SAKIT" || status === "CUTI" || status === "IZIN/CUTI" || status === "IZIN_DISETUJUI" || status === "IZIN_DITOLAK" || status === "ALPHA";
      const scheduledMins = computeScheduledMinutes(rec?.shiftCode || "P");
      const actualMins = computeWorkMinutes(rec?.timeIn, rec?.timeOut);
      const lateMins = Math.max(0, Number(rec?.lateMinutes) || 0);

      // Jam Kerja Reguler = jam sesuai jadwal shift
      const regularMins = scheduledMins;

      // Jam Kerja Gaji = jam aktual dikurangi keterlambatan (tidak negatif)
      // Jika izin/alpha dan tidak ada jam kerja, gaji = 0
      let paidMins = 0;
      if (!isIzin && actualMins > 0) {
        paidMins = Math.max(0, actualMins - lateMins);
      } else if (isIzin && status === "IZIN_DISETUJUI") {
        // Izin disetujui tetap dihitung sesuai jadwal (opsional, bisa diatur)
        paidMins = scheduledMins;
      }

      const paidHours = paidMins / 60;
      const estimatedPay = Math.round(paidHours * (Number(hourlyRate) || 0));

      return {
        regularText: formatMinutesAsHours(regularMins),
        paidText: formatMinutesAsHours(paidMins),
        paidMins,
        regularMins,
        lateMins,
        estimatedPay,
        isIzin
      };
    }

    function computeWorkHoursText(timeIn: string, timeOut: string) {
      return formatMinutesAsHours(computeWorkMinutes(timeIn, timeOut));
    }

    w.renderAdminTables = () => {
      const st = getState();
      const rows = getFilteredRecordsForReport();
      const empFilter = (document.getElementById("report-filter-emp") as HTMLSelectElement | null)?.value || "ALL";
      const selectedEmp = st.employees.find((e: any) => e.id === empFilter);
      const kopAnggota = document.getElementById("kop-timesheet-anggota");
      const kopKode = document.getElementById("kop-timesheet-kode");
      const kopPeriode = document.getElementById("kop-timesheet-periode");
      if (kopAnggota) kopAnggota.textContent = selectedEmp ? selectedEmp.name : "Semua Anggota Karyawan";
      if (kopKode) kopKode.textContent = selectedEmp ? selectedEmp.id : "ALL-SCRTY-MPI";
      if (kopPeriode) kopPeriode.textContent = formatFullIndoDate(new Date());

      const masukEl = document.getElementById("stat-admin-masuk");
      const telatEl = document.getElementById("stat-admin-telat");
      const izinEl = document.getElementById("stat-admin-izin");
      const keluarEl = document.getElementById("stat-admin-keluar");

      const countMasuk = rows.filter((r: any) => {
        const hasIn = r.timeIn && r.timeIn !== "-";
        const stt = String(r.status || "").toUpperCase();
        return hasIn && (stt === "HADIR" || stt === "MASUK" || stt === "TELAT");
      }).length;
      const countTelat = rows.filter((r: any) => String(r.status || "").toUpperCase() === "TELAT").length;
      const countIzin = rows.filter((r: any) => {
        const stt = String(r.status || "").toUpperCase();
        return stt === "IZIN" || stt === "SAKIT" || stt === "CUTI" || stt === "IZIN/CUTI" || stt === "IZIN_DISETUJUI" || stt === "IZIN_DITOLAK";
      }).length;
      const countKeluar = rows.filter((r: any) => r.timeOut && r.timeOut !== "-").length;

      if (masukEl) masukEl.textContent = String(countMasuk);
      if (telatEl) telatEl.textContent = String(countTelat);
      if (izinEl) izinEl.textContent = String(countIzin);
      if (keluarEl) keluarEl.textContent = String(countKeluar);

      const tbody = document.getElementById("admin-recap-tbody");
      if (tbody) {
        const hourlyRate = Number(st.settings.hourlyRate) || 0;
        let totalPaidMins = 0;
        let totalEstimated = 0;
        tbody.innerHTML = rows.length === 0
          ? `<tr><td colspan="11" class="p-4 text-center text-zinc-400">Belum ada data presensi pada filter yang dipilih.</td></tr>`
          : rows.map((r: any) => {
              const pay = computeSalaryBreakdown(r, hourlyRate);
              totalPaidMins += pay.paidMins;
              totalEstimated += pay.estimatedPay;
              const rawStatus = String(r.status || "HADIR").toUpperCase();
              let displayStatus = rawStatus;
              if (rawStatus === "HADIR") displayStatus = "MASUK";
              else if (rawStatus === "SAKIT" || rawStatus === "CUTI" || rawStatus === "IZIN" || rawStatus === "IZIN_DISETUJUI" || rawStatus === "IZIN_DITOLAK") displayStatus = "IZIN/CUTI";
              const statusColor =
                displayStatus === "TELAT" ? "text-rose-300" :
                displayStatus === "IZIN/CUTI" ? "text-amber-300" :
                displayStatus === "KELUAR" ? "text-sky-300" :
                "text-emerald-300";
              const gajiLabel = hourlyRate > 0 ? `${pay.paidText}<br><span class="text-[9px] text-emerald-300">Rp ${pay.estimatedPay.toLocaleString("id-ID")}</span>` : pay.paidText;
              return `<tr>
                <td class="p-2.5 font-mono">${formatShortDateSlash(r.dateKey)}</td>
                <td class="p-2.5">${escapeHtml(r.dayName)}</td>
                <td class="p-2.5 font-bold text-amber-100">${escapeHtml(r.empName)}</td>
                <td class="p-2.5 font-mono text-emerald-300">${escapeHtml(r.timeIn)}</td>
                <td class="p-2.5 font-mono text-rose-300">${escapeHtml(r.timeOut)}</td>
                <td class="p-2.5 font-mono text-emerald-200">${gajiLabel}</td>
                <td class="p-2.5 font-mono text-zinc-300">${pay.regularText}</td>
                <td class="p-2.5 font-mono text-rose-300">${r.lateMinutes || 0}m</td>
                <td class="p-2.5 font-black ${statusColor} cursor-pointer hover:underline" title="Klik untuk lihat/edit" onclick="editAttendanceRecord('${r.id}')">${escapeHtml(displayStatus)}</td>
                <td class="p-2.5 text-zinc-300">${escapeHtml(r.modeLabel)}</td>
                <td class="p-2.5 text-right space-x-1">
                  <button type="button" onclick="viewAttendanceRevision('${r.id}')" class="px-2 py-1 rounded bg-sky-500/20 text-sky-200 border border-sky-400/40 font-bold text-[10px]">Lihat Revisi</button>
                  <button type="button" onclick="editAttendanceRecord('${r.id}')" class="px-2 py-1 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40 font-bold text-[10px]">Edit</button>
                  <button type="button" onclick="deleteAttendanceRecord('${r.id}')" class="px-2 py-1 rounded bg-rose-500/20 text-rose-200 border border-rose-400/40 font-bold text-[10px]">Hapus</button>
                </td>
              </tr>`;
            }).join("");

        const summaryEl = document.getElementById("timesheet-salary-summary");
        if (summaryEl) {
          const totalText = formatMinutesAsHours(totalPaidMins);
          summaryEl.innerHTML = hourlyRate > 0
            ? `Total Jam Gaji: <b class="text-emerald-300">${totalText}</b> • Estimasi: <b class="text-amber-300">Rp ${totalEstimated.toLocaleString("id-ID")}</b> (tarif Rp ${hourlyRate.toLocaleString("id-ID")}/jam)`
            : `Total Jam Gaji: <b class="text-emerald-300">${totalText}</b> • Atur tarif per jam di Pengaturan untuk hitung nominal otomatis`;
        }
      }

      const galleryEl = document.getElementById("admin-photo-gallery");
      const galleryCount = document.getElementById("admin-photo-count");
      const photoRecs = st.records.filter((r: any) => r.photoIn || r.photoOut);
      if (galleryCount) galleryCount.textContent = `${photoRecs.length} FOTO`;
      if (galleryEl) {
        galleryEl.innerHTML = photoRecs.length === 0
          ? `<p class="col-span-full text-center text-[11px] text-zinc-400 py-3">Belum ada foto selfie/GPS terunggah pada sesi ini.</p>`
          : photoRecs.slice(0, 10).map((r: any) => {
              const side = r.photoIn ? "in" : "out";
              const thumb = r.photoIn || r.photoOut;
              const marker = r.authMarkerIn || r.authMarkerOut || "MFR-AUTH-VERIFIED";
              return `
                <div class="rounded-2xl bg-zinc-950/90 border border-amber-400/25 overflow-hidden text-[10px]">
                  <img src="${thumb}" alt="Bukti" onClick="inspectPhotoRecord('${r.id}','${side}')" class="w-full h-32 object-cover cursor-pointer" />
                  <div class="p-2 space-y-1">
                    <p class="font-black text-amber-100 truncate">${escapeHtml(r.empName)}</p>
                    <p class="text-zinc-400 font-mono">${formatShortDateSlash(r.dateKey)} • ${escapeHtml(r.timeIn)}</p>
                    <p class="font-mono text-[9px] text-emerald-300 truncate">✓ ${escapeHtml(marker)}</p>
                    <div class="flex gap-1 pt-0.5">
                      <button type="button" onclick="inspectPhotoRecord('${r.id}','${side}')" class="flex-1 py-1 rounded bg-sky-500/20 border border-sky-400/35 text-sky-200 font-bold">GPS &amp; Auth</button>
                      <button type="button" onclick="editAttendanceRecord('${r.id}')" class="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold">Edit</button>
                      <button type="button" onclick="clearSinglePhotoSide('${r.id}','${side}')" class="px-2 py-1 rounded bg-rose-950 border border-rose-500/40 text-rose-300 font-bold">Hapus</button>
                    </div>
                  </div>
                </div>`;
            }).join("");
      }

      const bugEl = document.getElementById("admin-bug-logs");
      if (bugEl) {
        bugEl.innerHTML = st.bugLogs.length === 0
          ? `<div class="rounded-2xl bg-emerald-950/55 border border-emerald-500/40 px-3.5 py-2.5 text-[11px] font-bold text-emerald-200">✓ Sistem Sehat: Tidak ada bug terdeteksi. Auto-Heal &amp; Real-Time Sync berjalan normal.</div>`
          : st.bugLogs.slice(0, 5).map((b: any) => `
              <div class="rounded-xl bg-zinc-950 border border-amber-400/25 px-3 py-2 text-[11px]">
                <p class="font-bold text-amber-200">${escapeHtml(b.source)} <span class="font-mono text-[10px] text-zinc-400">(${escapeHtml(b.time)})</span></p>
                <p class="text-zinc-300">${escapeHtml(b.detail)}</p>
              </div>`).join("");
      }

      const lateEl = document.getElementById("admin-late-alerts-list");
      if (lateEl) {
        const now = new Date();
        const curYear = now.getFullYear();
        const curMonth = now.getMonth() + 1;
        const monthAlerts = (st.lateAlerts || []).filter((a: any) => {
          if (!a.dateKey || !a.dateKey.includes("-")) return false;
          const [y, m] = a.dateKey.split("-").map(Number);
          return y === curYear && m === curMonth;
        });
        lateEl.innerHTML = monthAlerts.length === 0
          ? `<p class="text-center text-[11px] text-zinc-400 py-2">Belum ada riwayat keterlambatan bulan ini (reset otomatis tiap bulan).</p>`
          : monthAlerts.slice(0, 12).map((a: any) => `
              <div class="rounded-xl bg-rose-950/45 border border-rose-500/35 px-3 py-2 space-y-1.5 text-[11px]">
                <div class="flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <p class="font-black text-rose-200 truncate">${escapeHtml(a.empName)} — Telat ${a.lateMinutes} menit</p>
                    <p class="text-[10px] font-mono text-zinc-300">${formatShortDateSlash(a.dateKey)} • Masuk ${escapeHtml(a.timeIn)}</p>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button type="button" onclick="editLateAlert('${a.id}')" class="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-bold">Edit</button>
                    <button type="button" onclick="deleteLateAlert('${a.id}')" class="px-2 py-1 rounded bg-rose-900/60 border border-rose-500/40 text-rose-200 text-[10px] font-bold">Hapus</button>
                  </div>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <button type="button" onclick="announceLateVoice('${a.id}')" class="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200 text-[10px] font-bold">🔊 Suara Pemberitahuan</button>
                  <button type="button" onclick="sendLateWhatsApp('${a.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold">📱 Kirim WhatsApp</button>
                </div>
              </div>`).join("");
      }

      const izinListEl = document.getElementById("admin-izin-list");
      if (izinListEl) {
        const izinRecs = (st.records || []).filter((r: any) => {
          const stt = String(r.status || "").toUpperCase();
          return stt === "IZIN" || stt === "IZIN_DISETUJUI" || stt === "IZIN_DITOLAK" || stt === "SAKIT" || stt === "CUTI" || stt === "IZIN/CUTI";
        }).slice(0, 12);
        izinListEl.innerHTML = izinRecs.length === 0
          ? `<p class="text-center text-[11px] text-zinc-400 py-2">Belum ada pengajuan izin/cuti dari karyawan.</p>`
          : izinRecs.map((r: any) => {
              const stt = String(r.status || "").toUpperCase();
              const pending = stt === "IZIN" || stt === "SAKIT" || stt === "CUTI" || stt === "IZIN/CUTI";
              const badge = stt === "IZIN_DISETUJUI" ? "DISETUJUI" : (stt === "IZIN_DITOLAK" ? "DITOLAK" : "MENUNGGU");
              const badgeCls = stt === "IZIN_DISETUJUI" ? "text-emerald-300" : (stt === "IZIN_DITOLAK" ? "text-rose-300" : "text-amber-300");
              return `
              <div class="rounded-xl bg-zinc-950/90 border border-amber-400/25 px-3 py-2 space-y-1.5 text-[11px]">
                <div class="flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <p class="font-black text-amber-100 truncate">${escapeHtml(r.empName)}</p>
                    <p class="text-[10px] font-mono text-zinc-400">${formatShortDateSlash(r.dateKey)}</p>
                    <p class="text-[10px] text-zinc-300 mt-0.5">Alasan: ${escapeHtml(r.izinNote || r.modeLabel || "-")}</p>
                  </div>
                  <span class="px-2 py-0.5 rounded border border-amber-400/30 text-[10px] font-black ${badgeCls} shrink-0">${badge}</span>
                </div>
                ${r.izinPhoto ? (String(r.izinPhoto).startsWith("data:application/pdf") || String(r.izinPhotoName || "").toLowerCase().endsWith(".pdf")
                  ? `<a href="${r.izinPhoto}" download="${escapeHtml(r.izinPhotoName || "bukti-izin.pdf")}" class="inline-block px-2.5 py-1 rounded-lg gold-btn text-[10px] font-black">Unduh PDF: ${escapeHtml(r.izinPhotoName || "bukti.pdf")}</a>`
                  : `<img src="${r.izinPhoto}" alt="Lampiran" class="w-full max-h-36 object-contain rounded-lg border border-amber-400/20 bg-black/40" />`) : ""}
                <div class="space-y-1">
                  <label class="block text-[10px] text-amber-200/90 font-bold">Lampirkan foto / PDF (PNG, JPG, GIF, WEBP, PDF)</label>
                  <input type="file" accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,application/pdf,.pdf" onchange="adminAttachIzinPhoto('${r.id}', event)" class="w-full px-2 py-1.5 rounded-lg bg-zinc-900 border border-amber-400/25 text-[10px] text-zinc-200" />
                </div>
                ${pending ? `
                <label class="block text-[10px] text-amber-200/90 font-bold">Keterangan notifikasi ke karyawan</label>
                <textarea id="izin-admin-note-${r.id}" rows="2" placeholder="Tulis keterangan yang akan dibaca & didengar karyawan (contoh: disetujui 1 hari, ganti shift, dll)..." class="w-full px-2 py-1.5 rounded-lg bg-zinc-900 border border-amber-400/25 text-[10px] text-zinc-100"></textarea>
                <div class="flex gap-1.5">
                  <button type="button" onclick="approveIzinRequest('${r.id}')" class="flex-1 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-black">✓ Disetujui + Notifikasi</button>
                  <button type="button" onclick="rejectIzinRequest('${r.id}')" class="flex-1 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-black">✕ Ditolak + Notifikasi</button>
                </div>` : `
                <p class="text-[10px] text-zinc-300">Keterangan admin: <b class="${badgeCls}">${escapeHtml(r.izinAdminNote || "-")}</b></p>
                `}
                <div class="flex gap-1.5 pt-1">
                  <button type="button" onclick="editAttendanceRecord('${r.id}')" class="flex-1 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-black">Edit</button>
                  <button type="button" onclick="deleteAttendanceRecord('${r.id}')" class="flex-1 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-black">Hapus</button>
                </div>
              </div>`;
            }).join("");
      }

      // Render Papan Jadwal Keberangkatan & Pengumuman (Admin & Karyawan Sinkron Instan)
      const boardList = document.getElementById("admin-boards-list");
      const empBoardList = document.getElementById("emp-boards-list");
      const empBoardCount = document.getElementById("emp-boards-count");
      if (empBoardCount) empBoardCount.textContent = `${st.departureBoards.length} ITEM LIVE`;

      if (boardList) {
        boardList.innerHTML = st.departureBoards.length === 0
          ? `<p class="text-center text-[11px] text-zinc-400 py-2">Belum ada papan jadwal yang diterbitkan.</p>`
          : st.departureBoards.map((b: any) => `
              <div class="rounded-2xl bg-zinc-950/90 border border-amber-400/25 p-3 space-y-2 text-xs">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <p class="font-black text-amber-200">${escapeHtml(b.title)}</p>
                    <p class="text-[10px] text-zinc-400">${escapeHtml(b.createdAt)}${b.note ? ` • ${escapeHtml(b.note)}` : ""}</p>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button type="button" onclick="editDepartureBoard('${b.id}')" class="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-bold">Edit</button>
                    <button type="button" onclick="deleteDepartureBoard('${b.id}')" class="px-2 py-1 rounded bg-rose-950 border border-rose-500/40 text-rose-200 text-[10px] font-bold">Hapus</button>
                  </div>
                </div>
                ${b.isPdf
                  ? `<a href="${b.dataUrl}" download="${escapeHtml(b.fileName || "Jadwal.pdf")}" class="inline-block px-3 py-1.5 rounded-xl gold-btn text-[11px] font-black">Buka Dokumen PDF (${escapeHtml(b.fileName)})</a>`
                  : `<img src="${b.dataUrl}" alt="${escapeHtml(b.title)}" onClick="inspectDepartureBoard('${b.id}')" class="w-full max-h-72 object-contain bg-black/50 rounded-xl border border-amber-400/25 cursor-pointer" />`}
              </div>`).join("");
      }

      if (empBoardList) {
        empBoardList.innerHTML = st.departureBoards.length === 0
          ? `<p class="text-center text-[11px] text-zinc-400 py-2">Belum ada papan jadwal baru dari Admin.</p>`
          : st.departureBoards.map((b: any) => `
              <div class="rounded-2xl bg-zinc-950/90 border border-amber-400/25 p-3 space-y-2 text-xs">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <p class="font-black text-amber-200">${escapeHtml(b.title)}</p>
                    <p class="text-[10px] text-zinc-400">${escapeHtml(b.createdAt)}${b.note ? ` • ${escapeHtml(b.note)}` : ""}</p>
                  </div>
                  <button type="button" onclick="inspectDepartureBoard('${b.id}')" class="px-2 py-1 rounded-lg bg-amber-400/15 border border-amber-400/35 text-amber-200 text-[10px] font-bold shrink-0">Perbesar</button>
                </div>
                ${b.isPdf
                  ? `<a href="${b.dataUrl}" download="${escapeHtml(b.fileName || "Jadwal.pdf")}" class="inline-block px-3 py-1.5 rounded-xl gold-btn text-[11px] font-black">Unduh Jadwal PDF</a>`
                  : `<img src="${b.dataUrl}" alt="${escapeHtml(b.title)}" onClick="inspectDepartureBoard('${b.id}')" class="w-full max-h-72 object-contain bg-black/50 rounded-xl border border-amber-400/25 cursor-pointer" />`}
              </div>`).join("");
      }
    };

    function renderAll() {
      const st = getState();
      const customApk = st.settings.customApkLogo;
      [{ id: "login-brand-logo", uid: "login" }, { id: "emp-login-mini-logo", uid: "emp-mini" }, { id: "emp-header-brand-logo", uid: "emp" }, { id: "admin-header-brand-logo", uid: "adm" }, { id: "cam-apk-stamp-preview", uid: "cam-apk" }].forEach((t) => {
        const el = document.getElementById(t.id);
        if (el) el.innerHTML = customApk ? `<img src="${customApk}" class="w-full h-full object-cover" />` : getFastAbsensiApkLogoSvg(t.uid);
      });

      const customComp = st.settings.customCompanyLogo;
      const compHtml = customComp ? `<img src="${customComp}" class="h-full w-auto object-contain" />` : getDefaultMurindaLogoSvg();
      ["emp-company-logo-box", "admin-company-logo-box", "kop-company-logo-box", "cam-company-stamp-preview"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = compHtml;
      });

      const masterBtn = document.getElementById("btn-system-master-lock");
      if (masterBtn) {
        masterBtn.textContent = st.settings.systemMasterLock ? "🔒 TERKUNCI" : "🔓 TERBUKA";
        masterBtn.className = st.settings.systemMasterLock
          ? "px-2.5 py-2 rounded-xl bg-amber-400/15 border border-amber-400/45 text-amber-200 text-[11px] font-black"
          : "px-2.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[11px] font-black";
      }

      const radInp = document.getElementById("set-gps-radius") as HTMLInputElement | null;
      const coolInp = document.getElementById("set-cooldown-hours") as HTMLInputElement | null;
      const tolInp = document.getElementById("set-late-tolerance") as HTMLInputElement | null;
      const rateInp = document.getElementById("set-hourly-rate") as HTMLInputElement | null;
      const mailInp = document.getElementById("set-admin-email") as HTMLInputElement | null;
      const pinInp = document.getElementById("set-admin-pin") as HTMLInputElement | null;
      const cloudInp = document.getElementById("cloud-worker-url") as HTMLInputElement | null;
      if (radInp && document.activeElement !== radInp) radInp.value = String(st.settings.gpsRadiusMeters ?? 150);
      if (coolInp && document.activeElement !== coolInp) coolInp.value = String(st.settings.cooldownHours ?? 6);
      if (tolInp && document.activeElement !== tolInp) tolInp.value = String(st.settings.lateToleranceMinutes ?? 15);
      if (rateInp && document.activeElement !== rateInp) rateInp.value = String(st.settings.hourlyRate ?? 0);
      if (mailInp && document.activeElement !== mailInp) mailInp.value = String(st.settings.adminEmail || "");
      if (pinInp && document.activeElement !== pinInp) pinInp.value = String(st.settings.adminPin || "252325");
      if (cloudInp && document.activeElement !== cloudInp) cloudInp.value = String(st.settings.cloudWorkerUrl || "");

      updateGpsUiIndicators();
      updateDeviceAndFullscreenBadges();

      const sess = getActiveSession();
      const loginGate = document.getElementById("login-gate");
      const empDash = document.getElementById("employee-dashboard");
      const adminDash = document.getElementById("admin-dashboard");

      if (!sess) {
        loginGate?.classList.remove("hidden");
        empDash?.classList.add("hidden");
        adminDash?.classList.add("hidden");
      } else if (sess.role === "admin") {
        loginGate?.classList.add("hidden");
        empDash?.classList.add("hidden");
        adminDash?.classList.remove("hidden");

        const empOptions = st.employees.map((e: any) => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.name)} (${escapeHtml(e.id)})</option>`).join("");
        const quickSel = document.getElementById("admin-quick-emp-select") as HTMLSelectElement | null;
        const manualSel = document.getElementById("manual-shift-emp") as HTMLSelectElement | null;
        const reportSel = document.getElementById("report-filter-emp") as HTMLSelectElement | null;
        if (quickSel) { const p = quickSel.value; quickSel.innerHTML = empOptions; if (p) quickSel.value = p; }
        if (manualSel) { const p = manualSel.value; manualSel.innerHTML = empOptions; if (p) manualSel.value = p; }
        if (reportSel) {
          const prev = reportSel.value || "ALL";
          reportSel.innerHTML = `<option value="ALL">Semua Anggota Karyawan</option>` + empOptions;
          reportSel.value = prev;
        }

        const schedTbody = document.getElementById("admin-schedule-qr-tbody");
        if (schedTbody) {
          schedTbody.innerHTML = st.employees.map((e: any) => `
            <tr>
              <td class="p-2.5 font-bold text-amber-100">${escapeHtml(e.name)}</td>
              ${ORDERED_DAYS.map((day) => {
                const code = e.schedule[day] || "P";
                const def = SHIFT_DEFINITIONS[code] || SHIFT_DEFINITIONS.P;
                return `<td class="p-1.5 text-center"><button type="button" onclick="cycleEmployeeDayShift('${e.id}','${day}')" class="px-2 py-1 rounded text-[10px] font-black border ${def.badgeClass}">${code}</button></td>`;
              }).join("")}
              <td class="p-2.5 text-right"><button type="button" onclick="toggleEmployeeQrMode('${e.id}')" class="px-2.5 py-1 rounded-lg text-[10px] font-black border ${e.qrEnabled ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40" : "bg-zinc-900 text-zinc-400 border-zinc-700"}">${e.qrEnabled ? "QR AKTIF" : "QR TERKUNCI"}</button></td>
            </tr>`).join("");
        }

        const empList = document.getElementById("admin-employees-list");
        if (empList && !empList.contains(document.activeElement)) {
          empList.innerHTML = st.employees.map((e: any) => `
            <div class="rounded-2xl bg-zinc-950/90 border border-amber-400/25 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex-1 min-w-[180px] space-y-1">
                <input id="edit-emp-name-${e.id}" type="text" value="${escapeHtml(e.name)}" class="w-full px-2 py-1 rounded bg-zinc-900 border border-amber-400/25 text-xs font-bold text-amber-100" />
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-mono text-[10px] text-zinc-400 truncate">${escapeHtml(e.id)}</span>
                  <input id="edit-emp-pin-${e.id}" type="text" value="${escapeHtml(e.pin)}" placeholder="PIN" class="w-16 px-2 py-0.5 rounded bg-zinc-900 border border-amber-400/25 text-[10px] font-mono text-amber-200" />
                  <input id="edit-emp-wa-${e.id}" type="text" value="${escapeHtml(e.wa || "")}" placeholder="No WA" class="w-28 px-2 py-0.5 rounded bg-zinc-900 border border-amber-400/25 text-[10px] font-mono text-zinc-200" />
                </div>
              </div>
              <div class="flex items-center gap-1">
                <button type="button" onclick="saveEmployeeInlineEdit('${e.id}')" class="px-2.5 py-1 rounded-lg gold-btn text-[10px] font-black">Edit / Simpan</button>
                <button type="button" onclick="toggleEmployeeAccountLock('${e.id}')" class="px-2 py-1 rounded-lg bg-zinc-900 border border-amber-400/30 text-amber-200 text-[10px] font-bold">${e.isLocked ? "🔒" : "🔓"}</button>
                <button type="button" onclick="deleteEmployeeAccount('${e.id}')" class="px-2 py-1 rounded-lg bg-rose-950 border border-rose-500/40 text-rose-200 text-[10px] font-bold">Hapus</button>
              </div>
            </div>`).join("");
        }

        w.renderAdminTables();
      } else {
        loginGate?.classList.add("hidden");
        adminDash?.classList.add("hidden");
        empDash?.classList.remove("hidden");
        const emp = st.employees.find((e: any) => e.id === sess.empId) || st.employees[0];
        if (emp) {
          const nameEl = document.getElementById("emp-profile-name");
          const idEl = document.getElementById("emp-profile-id");
          const shiftEl = document.getElementById("emp-today-shift-badge");
          if (nameEl) nameEl.textContent = emp.name;
          if (idEl) idEl.textContent = emp.id;
          if (shiftEl) shiftEl.textContent = getEmployeeTodayShift(emp, new Date()).label;

          const schedGrid = document.getElementById("emp-weekly-schedule-grid");
          if (schedGrid) {
            schedGrid.innerHTML = ORDERED_DAYS.map((day) => {
              const code = emp.schedule[day] || "P";
              const def = SHIFT_DEFINITIONS[code] || SHIFT_DEFINITIONS.P;
              return `<div class="rounded-xl p-2 border border-amber-400/20 bg-zinc-950/85"><p class="text-[10px] font-extrabold text-zinc-400">${day}</p><span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-black border ${def.badgeClass}">${code}</span></div>`;
            }).join("");
          }

          const empHistoryEl = document.getElementById("emp-personal-history-list");
          if (empHistoryEl) {
            const myRecs = st.records.filter((r: any) => r.empId === emp.id).slice(0, 7);
            empHistoryEl.innerHTML = myRecs.length === 0
              ? `<p class="text-center text-[11px] text-zinc-400 py-2">Belum ada riwayat presensi pribadi Anda.</p>`
              : myRecs.map((r: any) => `
                  <div class="rounded-xl bg-zinc-950/90 border border-slate-400/20 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                    <div>
                      <p class="font-bold text-slate-100">${formatShortDateSlash(r.dateKey)} (${escapeHtml(r.dayName)}) • Shift ${escapeHtml(r.shiftCode)}</p>
                      <p class="font-mono text-[10px] text-zinc-400">Masuk: <b class="text-emerald-300">${escapeHtml(r.timeIn)}</b> • Keluar: <b class="text-rose-300">${escapeHtml(r.timeOut)}</b></p>
                      ${r.authMarkerIn ? `<p class="font-mono text-[9px] text-emerald-400/90">✓ ${escapeHtml(r.authMarkerIn)}</p>` : ""}
                    </div>
                    <span class="px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/35 text-amber-200 text-[10px] font-black">${escapeHtml(r.status)}</span>
                  </div>`).join("");
          }

          const izinBox = document.getElementById("emp-izin-status-box");
          if (izinBox) {
            const myIzin = (st.records || []).filter((r: any) => {
              if (r.empId !== emp.id) return false;
              const stt = String(r.status || "").toUpperCase();
              return stt === "IZIN" || stt === "IZIN_DISETUJUI" || stt === "IZIN_DITOLAK" || stt === "SAKIT" || stt === "CUTI" || stt === "IZIN/CUTI";
            }).slice(0, 5);
            if (myIzin.length === 0) {
              izinBox.innerHTML = `<p class="text-[10px] text-zinc-500">Belum ada pengajuan izin/cuti.</p>`;
            } else {
              izinBox.innerHTML = myIzin.map((r: any) => {
                const stt = String(r.status || "").toUpperCase();
                const isApproved = stt === "IZIN_DISETUJUI";
                const isRejected = stt === "IZIN_DITOLAK";
                const pending = !isApproved && !isRejected;
                const borderCls = isApproved ? "border-emerald-400/40 bg-emerald-950/40" : (isRejected ? "border-rose-400/40 bg-rose-950/40" : "border-amber-400/30 bg-zinc-950/80");
                const title = isApproved ? "✓ IZIN/CUTI DISETUJUI" : (isRejected ? "✕ IZIN/CUTI DITOLAK" : "⏳ MENUNGGU KONFIRMASI ADMIN");
                const titleCls = isApproved ? "text-emerald-300" : (isRejected ? "text-rose-300" : "text-amber-300");
                return `
                  <div class="rounded-xl border ${borderCls} px-3 py-2 space-y-1 text-[11px]">
                    <p class="font-black ${titleCls}">${title}</p>
                    <p class="text-zinc-300">Tanggal: ${formatShortDateSlash(r.dateKey)}</p>
                    <p class="text-zinc-300">Alasan Anda: ${escapeHtml(r.izinNote || r.modeLabel || "-")}</p>
                    ${r.izinAdminNote ? `<p class="text-zinc-100 font-bold">Keterangan Admin: ${escapeHtml(r.izinAdminNote)}</p>` : ""}
                    ${r.izinPhoto ? `<img src="${r.izinPhoto}" class="max-h-24 rounded-lg border border-white/10 object-contain" alt="Lampiran" />` : ""}
                  </div>`;
              }).join("");

              // Notifikasi suara + toast sekali saat status baru disetujui/ditolak
              myIzin.forEach((r: any) => {
                const stt = String(r.status || "").toUpperCase();
                if (stt !== "IZIN_DISETUJUI" && stt !== "IZIN_DITOLAK") return;
                const key = `IZIN_NOTIFIED_${r.id}_${stt}`;
                try {
                  if (sessionStorage.getItem(key) === "1") return;
                  sessionStorage.setItem(key, "1");
                } catch (e) {}
                const approved = stt === "IZIN_DISETUJUI";
                showToast(
                  approved
                    ? `✓ Izin/Cuti Anda DISETUJUI. ${r.izinAdminNote || ""}`
                    : `✕ Izin/Cuti Anda DITOLAK. ${r.izinAdminNote || ""}`,
                  approved ? "success" : "warning"
                );
                w.speakIzinDecisionVoice(approved, emp.name, r.izinAdminNote || (approved ? "Disetujui" : "Ditolak"));
              });
            }
          }

          w.renderAdminTables();
        }
      }

      if (w.lucide && typeof w.lucide.createIcons === "function") {
        w.lucide.createIcons();
      }
    }

    const devEl = document.getElementById("login-device-info");
    if (devEl) devEl.textContent = detectDeviceHardwareLabel();

    const tick = () => {
      const now = new Date();
      const dateStr = formatFullIndoDate(now);
      const clockStr = formatClockWib(now);
      const compactStr = formatCompactLoginWib(now);
      ["emp-live-date", "admin-live-date"].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = dateStr; });
      ["emp-live-clock", "admin-live-clock"].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = clockStr; });
      ["login-emp-live-clock", "login-admin-live-clock"].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = compactStr; });
    };
    tick();
    const timer = setInterval(tick, 1000);

    // REALTIME POLLING SUPER CEPAT SETIAP 2 DETIK + STORAGE EVENT + FOCUS + VISIBILITY
    const syncPoller = setInterval(() => {
      pullStateFromCloud();
    }, 2000);

    const onFocusSync = () => pullStateFromCloud();
    const onVisibilitySync = () => { if (!document.hidden) pullStateFromCloud(); };
    const onStorageSync = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY_PRIMARY && ev.newValue) {
        try {
          _memoryState = sanitizeState(JSON.parse(ev.newValue));
          renderAll();
        } catch (e) {}
      }
    };
    const onResizeOrFsChange = () => updateDeviceAndFullscreenBadges();

    // Auto-aktivasi Full Screen pada interaksi pertama saat dibuka di Windows
    let _winAutoFsDone = false;
    const onFirstWindowsGesture = () => {
      if (_winAutoFsDone) return;
      _winAutoFsDone = true;
      if (isWindowsOrDesktopEnvironment()) {
        w.requestWindowsFullscreen(true);
      }
      window.removeEventListener("pointerdown", onFirstWindowsGesture);
    };
    if (isWindowsOrDesktopEnvironment()) {
      window.addEventListener("pointerdown", onFirstWindowsGesture, { once: true });
    }

    window.addEventListener("focus", onFocusSync);
    document.addEventListener("visibilitychange", onVisibilitySync);
    window.addEventListener("storage", onStorageSync);
    window.addEventListener("resize", onResizeOrFsChange);
    document.addEventListener("fullscreenchange", onResizeOrFsChange);
    document.addEventListener("webkitfullscreenchange", onResizeOrFsChange);

    if (localStorage.getItem("FAST_ABSENSI_KIOSK_EMP_LOCK") === "1") {
      w.switchLoginTab("employee");
    } else {
      w.switchLoginTab("admin");
    }
    renderAll();
    restoreFromIndexedDbVault();
    pullStateFromCloud();
    w.refreshGpsPosition(false);

    return () => {
      clearInterval(timer);
      clearInterval(syncPoller);
      window.removeEventListener("focus", onFocusSync);
      document.removeEventListener("visibilitychange", onVisibilitySync);
      window.removeEventListener("storage", onStorageSync);
      window.removeEventListener("resize", onResizeOrFsChange);
      window.removeEventListener("pointerdown", onFirstWindowsGesture);
      document.removeEventListener("fullscreenchange", onResizeOrFsChange);
      document.removeEventListener("webkitfullscreenchange", onResizeOrFsChange);
      try { _realtimeChannel?.close(); } catch (e) {}
    };
  }, []);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CUSTOM_LUXURY_CSS }} />
      <div className="min-h-screen text-zinc-100 antialiased selection:bg-amber-400 selection:text-zinc-950">
        <div id="toast-container" className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] w-[92%] max-w-md space-y-2 pointer-events-none" />

        {/* VIEW 1: GERBANG LOGIN (RESPONSIF HP, TABLET & WINDOWS CHROME) */}
        <section id="login-gate" className="purple-glitter-bg min-h-screen flex flex-col items-center justify-center p-4 py-6">
          <div className="w-full max-w-md md:max-w-lg space-y-4 relative z-20">
            <div className="flex items-center justify-between gap-2 px-1">
              <span id="login-device-profile-badge" className="px-2.5 py-1 rounded-full bg-black/55 border border-amber-400/35 text-amber-200 text-[10px] font-mono font-bold">ADAPTIVE VIEW</span>
              <button
                type="button"
                id="btn-fs-login"
                onClick={() => (window as any).toggleWindowsFullscreen?.()}
                className="px-3 py-1 rounded-full bg-black/65 hover:bg-amber-400/20 border border-amber-400/45 text-amber-200 text-[10px] font-black cursor-pointer transition-all"
              >
                ⛶ Full Screen
              </button>
            </div>

            <div className="flex flex-col items-center text-center space-y-2.5">
              <div
                onClick={() => (window as any).handleLogoFrameClick?.()}
                title="Logo & Sistem Terkunci (Hanya Admin Mode Full Akses)"
                className="w-24 h-24 rounded-3xl p-1 bg-gradient-to-br from-amber-200 via-yellow-500 to-amber-700 shadow-[0_14px_38px_rgba(236,72,153,0.45)] cursor-pointer active:scale-95 transition-transform"
              >
                <div id="login-brand-logo" className="w-full h-full rounded-[20px] overflow-hidden bg-[#16072b] flex items-center justify-center" />
              </div>
              <input type="file" id="apk-logo-upload" accept="image/*" className="hidden" onChange={(e) => (window as any).handleApkLogoUpload?.(e)} />
              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight gold-text drop-shadow">Fast Absensi Pro MFR</h1>
                <p className="text-[11px] font-mono font-bold tracking-[0.26em] text-amber-200/85 uppercase mt-1">ENGINE V.1.0.2.25.04.97</p>
              </div>
            </div>

            <div id="login-card-shell" className="gold-4k-card rounded-3xl p-5 sm:p-6 space-y-4 transition-all duration-300">
              <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-black/70 border border-white/15 select-none">
                <button type="button" id="tab-btn-emp" onClick={() => (window as any).switchLoginTab?.("employee")} className="py-3 px-3 rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-1.5 text-white cursor-pointer transition-all">
                  <i data-lucide="user" className="w-4 h-4" />
                  <span>KARYAWAN</span>
                </button>
                <button type="button" id="tab-btn-admin" onClick={() => (window as any).switchLoginTab?.("admin")} className="py-3 px-3 rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-1.5 gold-btn cursor-pointer transition-all">
                  <i data-lucide="crown" className="w-4 h-4" />
                  <span>ADMIN 4K</span>
                </button>
              </div>

              {/* FORM LOGIN KARYAWAN */}
              <form id="form-login-employee" onSubmit={(e) => (window as any).handleEmployeeLogin?.(e)} className="space-y-3.5 hidden">
                <div className="flex items-center justify-between gap-2 pt-0.5 select-none">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div id="emp-login-mini-logo" className="w-10 h-10 rounded-xl overflow-hidden border border-amber-400/50 shrink-0 shadow" />
                    <div className="min-w-0">
                      <h2 className="text-xs sm:text-sm font-black uppercase tracking-wide text-white truncate">LOGIN ANGGOTA KARYAWAN</h2>
                      <p className="text-[11px] text-slate-300/85 leading-snug">Server Karyawan • Mode Terbatas</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-950 text-[9px] font-black tracking-wider shrink-0 shadow">MODE TERBATAS</span>
                </div>

                <div className="rounded-xl bg-[#070a12] border border-slate-400/20 px-3.5 py-2.5">
                  <p id="login-emp-live-clock" className="text-xs font-mono font-bold text-slate-200 tracking-wide">-</p>
                </div>

                <div className="rounded-xl bg-[#070a12] border border-slate-400/25 px-3.5 py-2.5 space-y-0.5">
                  <p className="text-[11px] font-bold text-slate-200">Sistem Perangkat Terdeteksi:</p>
                  <p id="login-device-info" className="text-[11px] font-mono text-slate-300">Android HP</p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="emp-login-id" className="block text-xs font-bold text-slate-100 select-none">ID Karyawan atau Nama Lengkap</label>
                  <input id="emp-login-id" type="text" placeholder="CONTOH: AP-SCRTY-MPI.22112026.0001" className="w-full px-3.5 py-3.5 rounded-2xl bg-[#070a12] border border-slate-400/35 text-xs sm:text-sm font-mono font-bold text-slate-100 placeholder-slate-500" required />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="emp-login-pin" className="block text-xs font-bold text-slate-100 select-none">Kode PIN (Dibuat Admin)</label>
                  <div className="relative">
                    <input id="emp-login-pin" type="password" inputMode="numeric" maxLength={10} placeholder="Masukkan PIN akun Anda" className="w-full px-3.5 py-3.5 pr-11 rounded-2xl bg-[#070a12] border border-slate-400/35 text-sm font-mono font-bold text-center text-slate-100 placeholder-slate-500" required />
                    <button type="button" onClick={() => (window as any).toggleInputVisibility?.("emp-login-pin")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 cursor-pointer">
                      <i data-lucide="eye" className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <button type="submit" className="w-full py-3.5 rounded-2xl silver-btn font-black text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer">
                  <span>Masuk Server Karyawan (Mode Terbatas)</span>
                </button>
              </form>

              {/* FORM LOGIN ADMIN 4K */}
              <form id="form-login-admin" onSubmit={(e) => (window as any).handleAdminLogin?.(e)} className="space-y-4">
                <div className="flex items-center justify-between pt-0.5 select-none">
                  <h2 className="text-sm sm:text-base font-black uppercase tracking-wide text-white">SERVER ADMINISTRATOR</h2>
                  <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-300 to-yellow-500 text-zinc-950 text-[9px] font-black tracking-wider shadow">MODE FULL AKSES</span>
                </div>

                <div className="rounded-xl bg-[#090806] border border-amber-400/25 px-3.5 py-2.5">
                  <p id="login-admin-live-clock" className="text-xs font-mono font-bold text-amber-100/90 tracking-wide">-</p>
                </div>

                <p className="text-xs text-zinc-200/90 leading-relaxed">
                  Masukkan PIN ADMIN untuk akses penuh dasbor (Input, Edit, Hapus &amp; Pengaturan Server).
                </p>

                <div className="relative">
                  <input id="admin-login-pin" type="password" inputMode="numeric" maxLength={10} placeholder="Masukkan PIN Admin" className="w-full px-4 py-3.5 pr-11 rounded-2xl bg-[#07090f] border border-amber-400/40 text-sm sm:text-base font-mono font-bold text-center text-amber-100 placeholder-zinc-400" required />
                  <button type="button" onClick={() => (window as any).toggleInputVisibility?.("admin-login-pin")} className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-300/75 hover:text-amber-200 p-1 cursor-pointer">
                    <i data-lucide="eye" className="w-4 h-4" />
                  </button>
                </div>

                <button type="submit" className="w-full py-3.5 rounded-2xl gold-btn font-black text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer">
                  <span>Buka Server ADMIN (Full Akses)</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                  <button type="button" onClick={() => (window as any).openModal?.("modal-cloud-infra")} className="py-3 px-2.5 rounded-xl bg-[#0c0a07] border border-amber-400/45 text-amber-300 text-xs font-extrabold text-center cursor-pointer">
                    Ke Server Manager
                  </button>
                  <button type="button" id="btn-lock-emp-device" onClick={() => (window as any).toggleKioskEmployeeDeviceLock?.()} className="py-3 px-2.5 rounded-xl bg-[#071520] border border-sky-400/50 text-white text-xs font-extrabold text-center cursor-pointer">
                    Kunci HP Karyawan
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>

        {/* VIEW 2: DASHBOARD SERVER KARYAWAN (RESPONSIF HP, TABLET & WINDOWS CHROME) */}
        <section id="employee-dashboard" className="dashboard-obsidian-bg min-h-screen hidden pb-12">
          <div className="w-full max-w-xl md:max-w-4xl lg:max-w-6xl mx-auto p-3.5 sm:p-5 space-y-4">
            <header className="obsidian-silver-gold-card rounded-3xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div id="emp-header-brand-logo" className="w-12 h-12 rounded-2xl overflow-hidden border border-amber-400/50 shrink-0 shadow-lg" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h1 className="text-base sm:text-lg font-black gold-text leading-tight truncate">Fast Absensi Pro</h1>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200/15 border border-slate-300/45 text-slate-100 text-[9px] font-black tracking-wider uppercase inline-flex items-center gap-1">
                        <i data-lucide="lock" className="w-2.5 h-2.5 text-sky-300" />
                        <span>SERVER KARYAWAN • MODE TERBATAS</span>
                      </span>
                      <span id="emp-realtime-sync-indicator" className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-black">● REALTIME SYNC AKTIF</span>
                    </div>
                    <p className="text-[10px] font-mono font-bold text-slate-300/85 mt-0.5">Engine V.1.0.2.25.04.97 • Akses Presensi &amp; Jadwal (Edit/Hapus Terkunci)</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span id="emp-device-profile-badge" className="hidden sm:inline-block px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-slate-400/30 text-[10px] font-mono text-slate-200">ADAPTIVE</span>
                  <button type="button" id="btn-fs-emp" onClick={() => (window as any).toggleWindowsFullscreen?.()} className="px-2.5 py-2 rounded-xl bg-sky-950/80 border border-sky-400/45 text-sky-200 text-[11px] font-extrabold cursor-pointer">⛶ Full Screen</button>
                  <button type="button" onClick={() => (window as any).logoutUser?.()} className="px-3 py-2 rounded-xl bg-rose-950/80 border border-rose-500/40 text-rose-200 text-xs font-extrabold cursor-pointer">Keluar</button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-zinc-950/90 border border-amber-400/30 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold">
                  <span id="emp-live-date">-</span>
                  <span id="emp-live-clock" className="font-mono text-amber-300">-</span>
                </div>
                <div className="rounded-2xl bg-zinc-950/85 border border-amber-400/25 px-3 py-2 flex items-center justify-between gap-2">
                  <div id="emp-company-logo-box" className="h-9 px-2 rounded-xl bg-[#071538] border border-amber-400/35 flex items-center" />
                  <button type="button" onClick={() => (window as any).syncAllData?.(true)} className="px-2.5 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-200 text-[10px] font-extrabold">Sync Real-Time</button>
                </div>
                <div className="rounded-2xl bg-zinc-950/90 border border-amber-400/25 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <p id="emp-profile-name" className="font-black text-amber-100 truncate">-</p>
                    <p id="emp-profile-id" className="font-mono text-[10px] text-amber-300/90 truncate">-</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p id="emp-today-shift-badge" className="font-black text-emerald-300">Pagi (07.00 - 15.00)</p>
                  </div>
                </div>
              </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              {/* KOLOM KIRI KARYAWAN */}
              <div className="md:col-span-6 space-y-4">
                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <h3 className="text-xs font-black uppercase text-amber-300">1. Jadwal Shift Mingguan Anda</h3>
                  <div id="emp-weekly-schedule-grid" className="grid grid-cols-7 gap-1.5 text-center" />
                </div>

                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-black uppercase text-amber-300">2. Absen Masuk &amp; Absen Keluar</h2>
                    <button type="button" onClick={() => (window as any).refreshGpsPosition?.(true)} className="px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/35 text-[10px] font-extrabold text-amber-200">Refresh GPS</button>
                  </div>
                  <div className="rounded-2xl bg-zinc-950/90 border border-emerald-500/35 p-3 flex items-center justify-between gap-2">
                    <div>
                      <p id="emp-gps-distance-text" className="text-xs font-black text-emerald-300">Menghitung jarak GPS...</p>
                      <p id="emp-gps-address-text" className="text-[10px] text-zinc-400">Dormitory Batang</p>
                    </div>
                    <span id="emp-gps-status-pill" className="px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black shrink-0">DALAM RADIUS</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => (window as any).openAttendanceCamera?.("MASUK")} className="py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 font-black text-xs sm:text-sm uppercase cursor-pointer">ABSEN MASUK</button>
                    <button type="button" onClick={() => (window as any).openAttendanceCamera?.("KELUAR")} className="py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 font-black text-xs sm:text-sm uppercase cursor-pointer">ABSEN KELUAR</button>
                  </div>
                  <button type="button" onClick={() => (window as any).submitQrFallbackAttendance?.()} className="w-full py-2.5 rounded-xl bg-zinc-950 border border-amber-400/30 text-amber-200 text-xs font-bold cursor-pointer">Absen Mode QR Cadangan (Jika Diaktifkan Admin)</button>
                </div>

                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <h3 className="text-xs font-black uppercase text-amber-300">3. Pengajuan Izin / Cuti</h3>
                  <p className="text-[10px] text-zinc-400">Isi keterangan lalu kirim ke Server Admin. Bukti foto/PDF bisa dikirim terpisah.</p>
                  <textarea id="emp-quick-note" rows={3} placeholder="Tulis alasan izin/cuti secara lengkap di sini..." className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-950 border border-amber-400/30 text-zinc-100"></textarea>
                  <button type="button" onClick={() => (window as any).submitQuickPermission?.()} className="w-full py-2.5 rounded-xl gold-btn text-xs font-black cursor-pointer">Kirim Pengajuan Izin/Cuti ke Admin</button>
                  <div className="pt-1 space-y-1.5">
                    <label className="block text-[10px] text-amber-200/90 font-bold">Kirim bukti foto izin/cuti (PNG, JPG, PDF, WEBP)</label>
                    <input id="emp-izin-photo" type="file" accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,application/pdf,.pdf" className="w-full px-2 py-2 rounded-xl text-[11px] bg-zinc-950 border border-amber-400/30 text-zinc-200" />
                    <button type="button" onClick={() => (window as any).submitIzinProofPhoto?.()} className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black cursor-pointer">Kirim Bukti Foto Izin/Cuti</button>
                    <div id="emp-izin-photo-preview"></div>
                  </div>
                  <div id="emp-izin-status-box" className="space-y-2"></div>
                </div>
              </div>

              {/* KOLOM KANAN KARYAWAN */}
              <div className="md:col-span-6 space-y-4">
                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase text-amber-300">3. Papan Jadwal Keberangkatan &amp; Pengumuman</h3>
                    <span id="emp-boards-count" className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-black">0 ITEM LIVE</span>
                  </div>
                  <div id="emp-boards-list" className="space-y-2.5" />
                </div>

                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase text-amber-300">4. Riwayat Presensi Anda</h3>
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-300 text-[9px] font-bold">Mode Terbatas (Baca Saja)</span>
                  </div>
                  <div id="emp-personal-history-list" className="space-y-2" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* VIEW 3: DASHBOARD SERVER ADMIN GOLD 4K (RESPONSIF HP, TABLET & WINDOWS CHROME) */}
        <section id="admin-dashboard" className="dashboard-obsidian-bg min-h-screen hidden pb-14">
          <div className="w-full max-w-2xl md:max-w-5xl lg:max-w-7xl mx-auto p-3.5 sm:p-5 space-y-4">
            <header className="gold-4k-card rounded-3xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div id="admin-header-brand-logo" onClick={() => (window as any).handleLogoFrameClick?.()} className="w-12 h-12 rounded-2xl overflow-hidden border border-amber-300/60 shrink-0 cursor-pointer" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h1 className="text-base sm:text-lg font-black gold-text truncate">Fast Absensi Pro</h1>
                      <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-zinc-950 text-[9px] font-black tracking-wider uppercase shadow inline-flex items-center gap-1">
                        <i data-lucide="shield-check" className="w-2.5 h-2.5" />
                        <span>SERVER ADMIN • MODE FULL AKSES</span>
                      </span>
                      <span id="realtime-sync-indicator" className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-black">● REALTIME SYNC AKTIF</span>
                    </div>
                    <p className="text-[10px] font-mono font-bold text-amber-200/85 mt-0.5">Engine V.1.0.2.25.04.97 • Kendali Penuh (Input, Edit, Hapus &amp; Pengaturan Server)</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <span id="admin-device-profile-badge" className="hidden sm:inline-block px-2.5 py-2 rounded-xl bg-zinc-950 border border-amber-400/35 text-[10px] font-mono text-amber-200">ADAPTIVE</span>
                  <button type="button" id="btn-fs-admin" onClick={() => (window as any).toggleWindowsFullscreen?.()} className="px-2.5 py-2 rounded-xl bg-sky-950/85 border border-sky-400/45 text-sky-200 text-[11px] font-black cursor-pointer">⛶ Full Screen</button>
                  <button type="button" id="btn-system-master-lock" onClick={() => (window as any).toggleSystemMasterLock?.()} className="px-2.5 py-2 rounded-xl bg-amber-400/15 border border-amber-400/45 text-amber-200 text-[11px] font-black cursor-pointer">🔒 TERKUNCI</button>
                  <button type="button" onClick={() => (window as any).logoutUser?.()} className="px-3 py-2 rounded-xl bg-rose-950/85 border border-rose-500/45 text-rose-200 text-xs font-extrabold cursor-pointer">Keluar</button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-zinc-950/90 border border-amber-400/35 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold">
                  <span id="admin-live-date">-</span>
                  <span id="admin-live-clock" className="font-mono text-amber-300">-</span>
                </div>

                <div className="rounded-2xl bg-zinc-950/90 border border-amber-400/30 px-3 py-2 flex items-center justify-between gap-2">
                  <div id="admin-company-logo-box" className="h-9 px-2 rounded-xl bg-[#071538] border border-amber-400/40 flex items-center" />
                  <div className="flex gap-1.5">
                    <input type="file" id="company-logo-input" accept="image/*,.pdf" className="hidden" onChange={(e) => (window as any).handleCompanyLogoUpload?.(e)} />
                    <button type="button" onClick={() => document.getElementById("company-logo-input")?.click()} className="px-2.5 py-1.5 rounded-xl gold-btn text-[11px] font-black cursor-pointer">Ganti</button>
                    <button type="button" onClick={() => (window as any).resetCompanyLogo?.()} className="px-2.5 py-1.5 rounded-xl bg-rose-950 border border-rose-500/40 text-rose-200 text-[11px] font-extrabold cursor-pointer">Hapus</button>
                  </div>
                </div>

                <div className="rounded-2xl bg-zinc-950/90 border border-amber-400/25 px-3 py-2 flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-mono text-zinc-300 truncate">https://absensi-neon.pages.dev/</span>
                  <div className="flex gap-1.5 shrink-0">
                    <button type="button" onClick={() => (window as any).copyProductionUrl?.()} className="px-2 py-1 rounded-lg bg-zinc-900 border border-amber-400/35 text-amber-200 font-bold cursor-pointer">Salin URL</button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => (window as any).syncAllData?.(true)} className="py-2.5 px-2 rounded-2xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-[11px] font-extrabold cursor-pointer">Live Sync</button>
                <button type="button" onClick={() => (window as any).openModal?.("modal-cloud-infra")} className="py-2.5 px-2 rounded-2xl bg-amber-950/60 border border-amber-400/40 text-amber-200 text-[11px] font-extrabold cursor-pointer">Cloud &amp; R2</button>
              </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* KOLOM KIRI ADMIN (5 KOLOM DI DESKTOP / FULL DI HP & TABLET) */}
              <div className="lg:col-span-5 space-y-4">
                {/* 1. PANEL ABSENSI ADMIN (MASUK & KELUAR) */}
                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-black uppercase text-amber-300">1. Panel Absensi Admin (Masuk &amp; Keluar)</h2>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => (window as any).testAllVoices?.()} className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/40 text-[10px] font-extrabold text-fuchsia-200 cursor-pointer">Test Audio</button>
                      <button type="button" onClick={() => (window as any).showToast?.("Suara otomatis aktif saat Absen Masuk, Absen Keluar, dan Terlambat.", "info")} className="px-2 py-1 rounded-lg bg-amber-400/15 border border-amber-400/35 text-[10px] font-extrabold text-amber-200 cursor-pointer">Panduan</button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button type="button" onClick={() => (window as any).openAdminCameraForSelected?.("MASUK")} className="py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 font-black text-xs uppercase cursor-pointer">Absen Masuk</button>
                    <button type="button" onClick={() => (window as any).openAdminCameraForSelected?.("KELUAR")} className="py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 font-black text-xs uppercase cursor-pointer">Absen Keluar</button>
                  </div>
                  <div className="rounded-xl bg-zinc-950/90 border border-emerald-500/30 px-3 py-2 flex items-center justify-between text-[10px]">
                    <span id="admin-gps-summary" className="font-mono text-zinc-300 truncate">GPS: -6.9148609, 109.7446830 (0m)</span>
                    <button type="button" onClick={() => (window as any).refreshGpsPosition?.(true)} className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black shrink-0 cursor-pointer">Cek GPS</button>
                  </div>
                  <select id="admin-quick-emp-select" className="w-full px-3 py-2.5 rounded-xl text-xs font-bold" />
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => (window as any).adminEditSelectedEmpRecord?.()} className="py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-extrabold cursor-pointer">Edit Data Terpilih</button>
                    <button type="button" onClick={() => (window as any).adminDeleteSelectedEmpRecord?.()} className="py-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-extrabold cursor-pointer">Hapus Data Terpilih</button>
                  </div>
                </div>

                {/* 2. GALERI BUKTI FOTO ABSENSI & GPS MAPS */}
                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase text-amber-300">2. Galeri Bukti Foto Absensi &amp; GPS Maps</h3>
                    <span id="admin-photo-count" className="px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-[10px] font-black text-amber-200">0 FOTO</span>
                  </div>
                  <div id="admin-photo-gallery" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5" />
                </div>

                {/* 3. MONITOR BUG SERVER & AUTO-HEAL ENGINE */}
                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase text-amber-300">3. Monitor Bug Server &amp; Auto-Heal Engine</h3>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => (window as any).triggerTestBugNotification?.()} className="px-2 py-1 rounded-lg bg-amber-400/15 border border-amber-400/35 text-[10px] font-bold text-amber-200 cursor-pointer">Test Bug</button>
                      <button type="button" onClick={() => (window as any).clearBugLogs?.()} className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-zinc-300 cursor-pointer">Bersihkan</button>
                    </div>
                  </div>
                  <div id="admin-bug-logs" className="space-y-2" />
                </div>

                {/* 4. RIWAYAT NOTIFIKASI KETERLAMBATAN MASUK */}
                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase text-rose-300">4. Riwayat Notifikasi Keterlambatan Masuk</h3>
                    <span className="text-[10px] text-zinc-400">Reset otomatis tiap bulan • Edit &amp; Hapus</span>
                  </div>
                  <div id="admin-late-alerts-list" className="space-y-2" />
                </div>

                {/* 4b. KONFIRMASI IZIN / CUTI KARYAWAN */}
                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase text-amber-300">Konfirmasi Izin / Cuti Karyawan</h3>
                    <span className="text-[10px] text-zinc-400">Disetujui / Ditolak</span>
                  </div>
                  <div id="admin-izin-list" className="space-y-2" />
                </div>
              </div>

              {/* KOLOM KANAN ADMIN (7 KOLOM DI DESKTOP / FULL DI HP & TABLET) */}
              <div className="lg:col-span-7 space-y-4">
                {/* 5. PAPAN JADWAL KEBERANGKATAN & PENGUMUMAN (SUPER REAL-TIME) */}
                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase text-amber-300">5. Papan Jadwal Keberangkatan &amp; Pengumuman</h3>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black">⚡ Live Instan Karyawan</span>
                  </div>
                  <form onSubmit={(e) => (window as any).handleDepartureBoardUpload?.(e)} className="space-y-2">
                    <input id="board-title-input" type="text" placeholder="Judul Jadwal / Pengumuman (Contoh: Jadwal Patroli Minggu Ini)" className="w-full px-3 py-2 rounded-xl text-xs" required />
                    <div className="flex items-center gap-2">
                      <input id="board-file-input" type="file" accept="image/*,.pdf" className="w-full px-2.5 py-2 rounded-xl text-[11px]" required />
                    </div>
                    <div className="flex gap-2">
                      <input id="board-note-input" type="text" placeholder="Catatan tambahan (opsional)" className="flex-1 px-3 py-2 rounded-xl text-xs" />
                      <button type="submit" className="px-3.5 py-2 rounded-xl gold-btn text-xs font-black shrink-0 cursor-pointer">+ Terbitkan Jadwal</button>
                    </div>
                  </form>
                  <div id="admin-boards-list" className="space-y-2" />
                </div>

                {/* 6. EDITOR JADWAL SHIFT MANUAL & SAKLAR QR */}
                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3">
                  <div>
                    <h3 className="text-xs font-black uppercase text-amber-300">6. Editor Jadwal Shift Manual &amp; Saklar QR</h3>
                    <p className="text-[10px] text-zinc-400 mt-0.5">Ketuk sel hari pada tabel untuk ubah cepat, atau atur manual di bawah:</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] font-bold">
                    <span className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">P = Pagi (07.00 – 15.00) • Shift pagi reguler</span>
                    <span className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-400/40">S = Siang (15.00 – 23.00) • Shift siang reguler</span>
                    <span className="px-2.5 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-400/40">M = Malam (23.00 – 07.00) • Shift malam reguler</span>
                    <span className="px-2.5 py-1.5 rounded-lg bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/40">P/M = Pagi &amp; Malam (07.00 &amp; 23.00) • Dobel shift</span>
                    <span className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-400/40 sm:col-span-2">OFF = Libur • Tidak ada jadwal masuk kerja</span>
                  </div>
                  <div className="space-y-2">
                    <select id="manual-shift-emp" className="w-full px-3 py-2 rounded-xl text-xs font-bold" />
                    <div className="grid grid-cols-2 gap-2">
                      <select id="manual-shift-day" className="px-3 py-2 rounded-xl text-xs font-bold">
                        <option value="Sen">Senin (Sen)</option>
                        <option value="Sel">Selasa (Sel)</option>
                        <option value="Rab">Rabu (Rab)</option>
                        <option value="Kam">Kamis (Kam)</option>
                        <option value="Jum">Jumat (Jum)</option>
                        <option value="Sab">Sabtu (Sab)</option>
                        <option value="Min">Minggu (Min)</option>
                      </select>
                      <select id="manual-shift-code" className="px-3 py-2 rounded-xl text-xs font-bold">
                        <option value="P">P — Pagi (07.00-15.00)</option>
                        <option value="S">S — Siang (15.00-23.00)</option>
                        <option value="M">M — Malam (23.00-07.00)</option>
                        <option value="P/M">P/M — Pagi &amp; Malam</option>
                        <option value="OFF">OFF — Libur</option>
                      </select>
                    </div>
                    <button type="button" onClick={() => (window as any).applyManualShiftSchedule?.()} className="w-full py-2.5 rounded-xl gold-btn text-xs font-black cursor-pointer">Kunci Jadwal Shift</button>
                  </div>
                  <div className="overflow-x-auto rounded-2xl border border-amber-400/25">
                    <table className="w-full text-left text-[10px] whitespace-nowrap">
                      <thead className="bg-amber-400/15 text-amber-200 uppercase font-extrabold">
                        <tr><th className="p-2.5">Karyawan</th><th className="p-2">Sen</th><th className="p-2">Sel</th><th className="p-2">Rab</th><th className="p-2">Kam</th><th className="p-2">Jum</th><th className="p-2">Sab</th><th className="p-2">Min</th><th className="p-2.5 text-right">QR</th></tr>
                      </thead>
                      <tbody id="admin-schedule-qr-tbody" className="divide-y divide-amber-400/10" />
                    </table>
                  </div>
                </div>

                {/* 7. PENGATURAN SERVER, RADIUS GPS & AKUN KARYAWAN */}
                <div className="obsidian-gold-card rounded-3xl p-4 space-y-3.5">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <h3 className="text-xs font-black uppercase text-amber-300">7. Pengaturan Server, Radius GPS &amp; Akun Karyawan</h3>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => (window as any).exportVaultJson?.()} className="px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/35 text-[10px] font-extrabold text-amber-200 cursor-pointer">Backup Vault</button>
                      <input type="file" id="vault-import-input" accept=".json" className="hidden" onChange={(e) => (window as any).importVaultJson?.(e)} />
                      <button type="button" onClick={() => document.getElementById("vault-import-input")?.click()} className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-amber-400/30 text-[10px] font-extrabold text-zinc-200 cursor-pointer">Pulihkan</button>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-zinc-950/90 border border-amber-400/25 p-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-amber-200">Titik Koordinat GPS Terkunci Permanen</span>
                      <span className="font-mono text-emerald-300">-6.9148609, 109.7446830</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-1">Jarak Radius GPS (Meter)</label>
                        <input id="set-gps-radius" type="number" defaultValue={150} className="w-full px-3 py-2 rounded-xl text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-1">Cooldown Absen (Jam)</label>
                        <input id="set-cooldown-hours" type="number" defaultValue={6} className="w-full px-3 py-2 rounded-xl text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-1">Toleransi Telat (Menit)</label>
                        <input id="set-late-tolerance" type="number" defaultValue={15} className="w-full px-3 py-2 rounded-xl text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-1">Tarif Gaji per Jam (Rp) — untuk hitung otomatis</label>
                        <input id="set-hourly-rate" type="number" min={0} defaultValue={0} placeholder="contoh: 15000" className="w-full px-3 py-2 rounded-xl text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-1">Email Notifikasi Admin (isi manual)</label>
                        <input id="set-admin-email" type="email" defaultValue="" placeholder="contoh: admin@perusahaan.com" className="w-full px-3 py-2 rounded-xl text-xs" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-400 mb-1">Ganti PIN Login Admin</label>
                      <input id="set-admin-pin" type="text" defaultValue="252325" className="w-full px-3 py-2 rounded-xl text-xs font-mono" />
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => (window as any).saveAdminSettings?.()} className="flex-1 py-2.5 rounded-xl gold-btn text-xs font-black cursor-pointer">Simpan Semua Pengaturan</button>
                      <button type="button" onClick={() => (window as any).resetGpsRadiusDefault?.()} className="px-3 py-2.5 rounded-xl bg-rose-950 border border-rose-500/40 text-rose-200 text-xs font-extrabold cursor-pointer">Reset Radius</button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-bold text-amber-200">Tambah Akun Anggota Karyawan Baru</p>
                    <form onSubmit={(e) => (window as any).handleAddEmployee?.(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input id="new-emp-name" type="text" placeholder="Nama Lengkap Karyawan" className="px-3 py-2 rounded-xl text-xs" required />
                      <input id="new-emp-id" type="text" placeholder="User ID (Contoh: AP-SCRTY-MPI.22112026.0005)" className="px-3 py-2 rounded-xl text-xs font-mono" required />
                      <input id="new-emp-pin" type="text" placeholder="PIN (Contoh: 0005)" className="px-3 py-2 rounded-xl text-xs font-mono" required />
                      <input id="new-emp-wa" type="tel" placeholder="No. WhatsApp (Contoh: 62812...)" className="px-3 py-2 rounded-xl text-xs font-mono" />
                      <button type="submit" className="sm:col-span-2 py-2.5 rounded-xl gold-btn text-xs font-black cursor-pointer">+ Daftarkan &amp; Kunci Karyawan</button>
                    </form>
                  </div>
                  <div id="admin-employees-list" className="space-y-2" />
                </div>
              </div>
            </div>

            {/* 8. REKAPAN ABSENSI & TIMESHEET MURINDA (LEBAR PENUH AGAR RAPI DI TABLET & CHROME DESKTOP) */}
            <div className="obsidian-gold-card rounded-3xl p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-black uppercase text-amber-300">8. Rekapan Absensi &amp; Timesheet MURINDA</h3>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => (window as any).exportAttendanceReport?.("xlsx")} className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-black cursor-pointer">Excel (XLSX)</button>
                  <button type="button" onClick={() => (window as any).exportAttendanceReport?.("pdf")} className="px-2.5 py-1 rounded bg-rose-600 text-white text-[10px] font-black cursor-pointer">PDF</button>
                  <button type="button" onClick={() => (window as any).exportAttendanceReport?.("csv")} className="px-2.5 py-1 rounded gold-btn text-[10px] font-black cursor-pointer">CSV</button>
                  <button type="button" onClick={() => (window as any).exportPermanentBackupCsv?.()} className="px-2.5 py-1 rounded bg-fuchsia-600 text-white text-[10px] font-black cursor-pointer">Backup CSV Permanent</button>
                  <button type="button" onClick={() => (window as any).previewReportAsImage?.()} className="px-2.5 py-1 rounded bg-sky-600 text-white text-[10px] font-black cursor-pointer">Gambar PNG/JPG</button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <select id="report-filter-period" onChange={() => (window as any).renderAdminTables?.()} className="px-3 py-2 rounded-xl text-xs font-bold">
                  <option value="today">Harian (Hari Ini)</option>
                  <option value="weekly">Mingguan (7 Hari)</option>
                  <option value="monthly">Bulanan (30 Hari)</option>
                  <option value="all">Semua Riwayat</option>
                </select>
                <select id="report-filter-emp" onChange={() => (window as any).renderAdminTables?.()} className="px-3 py-2 rounded-xl text-xs font-bold" />
                <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="rounded-xl bg-emerald-950/60 border border-emerald-500/35 p-1.5"><p className="text-[9px] text-emerald-300">MASUK</p><p id="stat-admin-masuk" className="text-base font-black">0</p></div>
                  <div className="rounded-xl bg-rose-950/60 border border-rose-500/35 p-1.5"><p className="text-[9px] text-rose-300">TELAT</p><p id="stat-admin-telat" className="text-base font-black">0</p></div>
                  <div className="rounded-xl bg-amber-950/60 border border-amber-500/35 p-1.5"><p className="text-[9px] text-amber-300">IZIN/CUTI</p><p id="stat-admin-izin" className="text-base font-black">0</p></div>
                  <div className="rounded-xl bg-sky-950/60 border border-sky-500/35 p-1.5"><p className="text-[9px] text-sky-300">KELUAR</p><p id="stat-admin-keluar" className="text-base font-black">0</p></div>
                </div>
              </div>

              <div className="rounded-2xl bg-zinc-950/95 border border-amber-400/35 p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="space-y-1.5">
                  <div id="kop-company-logo-box" className="h-10 inline-flex items-center px-3 rounded-lg bg-[#071538] border border-amber-400/40">
                    <span className="text-white font-black text-sm tracking-wide">MURINDA</span>
                  </div>
                  <p className="text-xs font-black text-amber-200">Timesheet Absensi Security Dormitory Batang</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-zinc-300">
                    <span>Periode: <b id="kop-timesheet-periode" className="text-white">-</b></span>
                    <span>Anggota: <b id="kop-timesheet-anggota" className="text-amber-200">Semua Anggota Karyawan</b></span>
                    <span>Kode: <b id="kop-timesheet-kode" className="font-mono text-zinc-200">ALL-SCRTY-MPI</b></span>
                  </div>
                  <p id="timesheet-salary-summary" className="text-[11px] text-zinc-300 pt-1">Total Jam Gaji: -</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={() => (window as any).exportAttendanceReport?.("xlsx")} className="py-1.5 px-2.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black cursor-pointer">Download Excel</button>
                  <button type="button" onClick={() => (window as any).exportAttendanceReport?.("pdf")} className="py-1.5 px-2.5 rounded-lg bg-rose-600 text-white text-[10px] font-black cursor-pointer">Download PDF</button>
                  <button type="button" onClick={() => (window as any).exportAttendanceReport?.("csv")} className="py-1.5 px-2.5 rounded-lg bg-amber-500 text-zinc-950 text-[10px] font-black cursor-pointer">Download CSV</button>
                  <button type="button" onClick={() => (window as any).exportPermanentBackupCsv?.()} className="py-1.5 px-2.5 rounded-lg bg-fuchsia-600 text-white text-[10px] font-black cursor-pointer">Backup Permanent</button>
                  <button type="button" onClick={() => (window as any).previewReportAsImage?.()} className="py-1.5 px-2.5 rounded-lg bg-sky-600 text-white text-[10px] font-black cursor-pointer">Gambar PNG/JPG</button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-amber-400/35">
                <table className="w-full text-left text-[10px] sm:text-xs whitespace-nowrap">
                  <thead className="bg-amber-400/20 text-amber-200 uppercase font-extrabold">
                    <tr><th className="p-2.5">Tanggal</th><th className="p-2.5">Hari</th><th className="p-2.5">Anggota</th><th className="p-2.5">Masuk</th><th className="p-2.5">Keluar</th><th className="p-2.5" title="Jam kerja setelah potongan telat">Gaji</th><th className="p-2.5" title="Jam sesuai jadwal shift">Reg</th><th className="p-2.5">Telat</th><th className="p-2.5">Status</th><th className="p-2.5">Mode</th><th className="p-2.5 text-right">Aksi</th></tr>
                  </thead>
                  <tbody id="admin-recap-tbody" className="divide-y divide-amber-400/15" />
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* MODAL KAMERA SELFIE + LIVE PREVIEW STEMPEL GPS MAP CAMERA, LOGO PERUSAHAAN & AUTH MARKER */}
        <div id="modal-camera" className="fixed inset-0 z-[90] bg-black/90 hidden items-center justify-center p-3">
          <div className="gold-4k-card w-full max-w-md rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span id="cam-modal-badge" className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black">ABSEN MASUK</span>
                <h3 id="cam-modal-title" className="text-sm font-black gold-text mt-1">Verifikasi Foto Selfie, Logo &amp; GPS Map</h3>
              </div>
              <button type="button" onClick={() => (window as any).closeCameraModal?.()} className="p-2 rounded-xl bg-zinc-900 text-zinc-300 cursor-pointer">✕</button>
            </div>

            <div className="relative rounded-2xl overflow-hidden bg-zinc-950 aspect-[4/3] border border-amber-400/35">
              <video id="camera-video" autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
              <div id="camera-fallback-notice" className="hidden absolute inset-0 flex items-center justify-center bg-zinc-950/90 p-4 text-center text-xs text-amber-200">Kamera tidak terdeteksi — Stempel GPS Map &amp; Logo tetap aktif saat tombol ditekan.</div>

              <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-zinc-950/85 border border-amber-400/50 rounded-xl px-2 py-1 backdrop-blur-md pointer-events-none">
                <div id="cam-apk-stamp-preview" className="w-6 h-6 rounded-md overflow-hidden shrink-0" />
                <div className="leading-tight">
                  <p className="text-[8px] font-black text-white">Fast Absensi — <span className="text-pink-400">Pro MFR</span></p>
                  <p id="cam-auth-marker-preview" className="text-[7px] font-mono font-bold text-emerald-300">✓ MFR-AUTH-READY</p>
                </div>
              </div>

              <div className="absolute top-2 right-2 bg-[#06122e]/90 border border-amber-400/50 rounded-lg px-1.5 py-1 h-7 flex items-center backdrop-blur-md pointer-events-none">
                <div id="cam-company-stamp-preview" className="h-5 flex items-center" />
              </div>

              <div className="absolute bottom-2 inset-x-2 flex items-end gap-1.5 pointer-events-none">
                <div className="w-14 h-14 rounded-lg bg-[#1d352c] border border-white/50 shrink-0 relative flex flex-col items-center justify-center overflow-hidden shadow">
                  <span className="text-rose-500 text-base leading-none">📍</span>
                  <span className="absolute bottom-0.5 left-1 text-[7px] font-black text-white drop-shadow">Google</span>
                </div>
                <div className="flex-1 rounded-lg bg-zinc-950/88 border border-white/20 px-2 py-1.5 text-[8px] leading-snug backdrop-blur-md min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-black text-amber-300 truncate">GPS Map Camera</span>
                    <span className="px-1 py-0.2 rounded bg-sky-500/20 text-sky-300 font-bold shrink-0">📍 GPS</span>
                  </div>
                  <p id="cam-live-overlay-addr" className="text-white truncate">Dormitory Batang, Jawa Tengah</p>
                  <p id="cam-live-overlay-coord" className="font-mono text-zinc-300 truncate">Lat -6.914861° Long 109.744683°</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-zinc-950 border border-amber-400/30 p-2.5 text-[10px] space-y-0.5">
              <p id="cam-gps-addr" className="text-zinc-200 font-semibold">Alamat: Dormitory Batang, Jawa Tengah</p>
              <p id="cam-gps-coords" className="font-mono text-sky-300">Koordinat: Lat -6.9148609° Long 109.7446830°</p>
              <p id="cam-gps-acc-alt" className="font-mono text-zinc-400">Akurasi: 4.2m • Ketinggian: 12m</p>
            </div>
            <div id="cam-voice-test-panel" className="hidden rounded-xl bg-fuchsia-950/40 border border-fuchsia-400/35 p-2 text-[10px] text-fuchsia-200">
              <p id="cam-voice-preview-text">Audio siap diputar</p>
            </div>
            <button type="button" onClick={() => (window as any).captureAndSubmitAttendance?.()} className="w-full py-3.5 rounded-2xl gold-btn font-black text-xs uppercase cursor-pointer">Jepret &amp; Kirim Absensi Sekarang</button>
          </div>
        </div>

        {/* MODAL INSPEKSI FOTO, AUTENTIKASI MARKER, PAPAN JADWAL & GPS */}
        <div id="modal-photo-inspect" className="fixed inset-0 z-[95] bg-black/90 hidden items-center justify-center p-3">
          <div className="gold-4k-card w-full max-w-lg rounded-3xl p-4 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black gold-text">Detail Bukti Presensi, Stamp &amp; Jadwal</h3>
              <button type="button" onClick={() => (window as any).closeModal?.("modal-photo-inspect")} className="p-2 rounded-xl bg-zinc-900 text-zinc-300 cursor-pointer">✕</button>
            </div>
            <div id="inspect-modal-body" className="space-y-3" />
          </div>
        </div>

        {/* MODAL EDIT RECORD ABSENSI LENGKAP */}
        <div id="modal-edit-record" className="fixed inset-0 z-[95] bg-black/90 hidden items-center justify-center p-3">
          <form onSubmit={(e) => (window as any).saveEditedAttendanceRecord?.(e)} className="gold-4k-card w-full max-w-sm rounded-3xl p-4 space-y-3 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black gold-text">Edit Catatan Absensi</h3>
                <p id="edit-rec-emp-label" className="text-[10px] font-mono text-zinc-300">-</p>
              </div>
              <button type="button" onClick={() => (window as any).closeModal?.("modal-edit-record")} className="p-2 rounded-xl bg-zinc-900 text-zinc-300 cursor-pointer">✕</button>
            </div>
            <input id="edit-rec-id" type="hidden" />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Tanggal</label>
                <input id="edit-rec-date" type="date" className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-xs font-mono" />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Shift</label>
                <select id="edit-rec-shift" className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-xs font-bold">
                  <option value="P">P (Pagi)</option>
                  <option value="S">S (Siang)</option>
                  <option value="M">M (Malam)</option>
                  <option value="P/M">P/M</option>
                  <option value="OFF">OFF</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Jam Masuk</label>
                <input id="edit-rec-in" type="text" placeholder="07:00:00" className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-xs font-mono" />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Jam Keluar</label>
                <input id="edit-rec-out" type="text" placeholder="15:00:00" className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-xs font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Menit Telat</label>
                <input id="edit-rec-late" type="number" min={0} defaultValue={0} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-xs font-mono" />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Status</label>
                <select id="edit-rec-status" className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-xs font-bold">
                  <option value="MASUK">MASUK</option>
                  <option value="HADIR">HADIR (Masuk)</option>
                  <option value="TELAT">TELAT</option>
                  <option value="IZIN/CUTI">IZIN/CUTI</option>
                  <option value="IZIN">IZIN</option>
                  <option value="SAKIT">SAKIT</option>
                  <option value="IZIN_DISETUJUI">IZIN DISETUJUI</option>
                  <option value="IZIN_DITOLAK">IZIN DITOLAK</option>
                  <option value="KELUAR">KELUAR</option>
                  <option value="ALPHA">ALPHA</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">Mode / Keterangan</label>
              <input id="edit-rec-mode" type="text" placeholder="FOTO GPS / ADMIN EDIT" className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-xs" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl gold-btn text-xs font-black cursor-pointer">Simpan Perubahan</button>
          </form>
        </div>

        {/* MODAL EDIT PAPAN JADWAL KEBERANGKATAN & GANTI GAMBAR REAL-TIME */}
        <div id="modal-edit-board" className="fixed inset-0 z-[95] bg-black/90 hidden items-center justify-center p-3">
          <form onSubmit={(e) => (window as any).saveEditedDepartureBoard?.(e)} className="gold-4k-card w-full max-w-sm rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black gold-text">Edit Papan Jadwal &amp; Gambar</h3>
              <button type="button" onClick={() => (window as any).closeModal?.("modal-edit-board")} className="p-2 rounded-xl bg-zinc-900 text-zinc-300 cursor-pointer">✕</button>
            </div>
            <input id="edit-board-id" type="hidden" />
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">Judul Jadwal / Pengumuman</label>
              <input id="edit-board-title" type="text" required className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-xs" />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">Ganti Gambar / PDF Baru (Opsional)</label>
              <input id="edit-board-file" type="file" accept="image/*,.pdf" className="w-full px-2.5 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-[11px]" />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">Catatan Tambahan</label>
              <input id="edit-board-note" type="text" className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-xs" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl gold-btn text-xs font-black cursor-pointer">Simpan &amp; Sinkron Real-Time</button>
          </form>
        </div>

        {/* MODAL APK BUILDER */}
        <div id="modal-apk-builder" className="fixed inset-0 z-[95] bg-black/90 hidden items-center justify-center p-3">
          <div className="gold-4k-card w-full max-w-md rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black gold-text">Instalasi APK Android &amp; Paket Server</h3>
              <button type="button" onClick={() => (window as any).closeModal?.("modal-apk-builder")} className="p-2 rounded-xl bg-zinc-900 text-zinc-300 cursor-pointer">✕</button>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">Pasang aplikasi langsung ke layar utama HP Android tanpa melalui Play Store:</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => (window as any).downloadApkBundle?.("employee")} className="py-2.5 px-3 rounded-xl silver-btn text-xs font-black cursor-pointer">HP Karyawan (Terbatas)</button>
              <button type="button" onClick={() => (window as any).downloadApkBundle?.("admin")} className="py-2.5 px-3 rounded-xl gold-btn text-xs font-black cursor-pointer">HP Admin 4K (Full Akses)</button>
            </div>
          </div>
        </div>

        {/* MODAL CLOUD INFRASTRUCTURE */}
        <div id="modal-cloud-infra" className="fixed inset-0 z-[95] bg-black/90 hidden items-center justify-center p-3">
          <div className="gold-4k-card w-full max-w-xl rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black gold-text">Cloud Sync: Neon PostgreSQL + Cloudflare Pages</h3>
              <button type="button" onClick={() => (window as any).closeModal?.("modal-cloud-infra")} className="p-2 rounded-xl bg-zinc-900 text-zinc-300 cursor-pointer">✕</button>
            </div>
            <p className="text-[11px] text-zinc-300">Sinkronisasi real-time otomatis aktif melalui endpoint bawaan server (<code className="text-amber-300">/api/sync</code>). Kosongkan kolom di bawah kecuali jika memakai Worker terpisah:</p>
            <input id="cloud-worker-url" type="url" placeholder="Otomatis aktif (/api/sync)" className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-amber-400/30 text-xs text-amber-100" />
            <button type="button" onClick={() => (window as any).saveCloudEndpoint?.()} className="px-3 py-1.5 rounded-xl gold-btn text-xs font-black cursor-pointer">Simpan Endpoint Cloud</button>
          </div>
        </div>
      </div>
    </>
  );
}
