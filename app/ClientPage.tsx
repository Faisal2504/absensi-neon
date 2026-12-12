"use client";
import { initCanonicalUrlAndDynamicSync } from "@/lib/url-canonical-sync";
import { initServerV2Guard } from "@/lib/server-v2-guard";
import { initMpiScheduleAndQrEngine } from "@/lib/mpi-schedule-qr-sync";
import { BUILD_VERSION, DEFAULT_SERVER_CODE } from "@/lib/build-info";
import React, { useEffect, useState } from "react";

// ============================================================
// UBAH HANYA BARIS INI UNTUK GANTI NOMOR VERSI
// ============================================================
// Dynamic build code – follows GitHub Action / Termux push (MFR-BUILD-...)
const APP_VERSION = BUILD_VERSION;
const SERVER_SYNC_CODE = DEFAULT_SERVER_CODE;
// ============================================================

const CUSTOM_LUXURY_CSS = `

  /* Hilangkan tombol/banner pembaruan di halaman login & elemen cooldown/grok */
  #btn-force-new-server,
  #force-update-server-btn,
  #server-version-mismatch-box,
  #login-server-update-banner,
  [id*="force-new-server"],
  [id*="hapus-data-lama"],
  [id*="server-update-banner"],
  #emp-absen-cooldown-info,
  #set-cooldown-hours,
  label[for="set-cooldown-hours"],
  #admin-server-url-panel,
  #login-server-update-banner,
  #login-refresh-server-banner,
  [id*="grok-assist"],
  [id*="grok_assist"],
  [data-grok-assist] {
    display: none !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }


  #emp-absen-cooldown-info,
  #set-cooldown-hours,
  label[for="set-cooldown-hours"],
  [id*="grok-assist"],
  [id*="grok_assist"],
  [data-grok-assist] { display: none !important; }

  * { font-family: 'Inter', sans-serif; -webkit-tap-highlight-color: transparent; }
  #login-gate { min-height: 100vh; min-height: 100svh; min-height: 100dvh; padding-top: max(1rem, env(safe-area-inset-top)); padding-bottom: max(1rem, env(safe-area-inset-bottom)); }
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


  /* Performa scroll & menu */
  html, body { overscroll-behavior-y: contain; -webkit-overflow-scrolling: touch; }
  #login-gate, #employee-dashboard, #admin-dashboard {
    content-visibility: visible;
    contain: none;
  }
  .obsidian-gold-card, .obsidian-silver-gold-card, .gold-4k-card {
    content-visibility: visible;
    contain-intrinsic-size: auto 120px;
  }
  * { -webkit-tap-highlight-color: transparent; }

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

  

  /* === UNLOCK TOTAL SCROLL 1 JARI (ANDROID CHROME / PWA / WINDOWS) === */
  html {
    height: auto !important;
    min-height: 100% !important;
    overflow-x: clip !important;
    overflow-y: auto !important;
    touch-action: auto !important;
    -webkit-overflow-scrolling: touch !important;
  }
  body {
    height: auto !important;
    min-height: 100vh !important;
    overflow: visible !important;
    position: static !important;
    touch-action: auto !important;
    overscroll-behavior-y: auto !important;
  }
  main, #__next, #login-gate, #employee-dashboard, #admin-dashboard,
  .obsidian-gold-card, .obsidian-silver-gold-card, .gold-4k-card, .silver-4k-card {
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
    content-visibility: visible !important;
    contain: none !important;
    touch-action: auto !important;
  }
  .overflow-x-auto {
    overflow-x: auto !important;
    overflow-y: visible !important;
    touch-action: pan-x pan-y !important;
    -webkit-overflow-scrolling: touch !important;
  }
  .purple-glitter-bg::before {
    pointer-events: none !important;
  }
  #employee-dashboard #emp-boards-list,
  #employee-dashboard [data-emp-departure-board],
  #employee-dashboard [data-emp-announcement],
  #employee-dashboard [data-emp-mpi-qr],
  #employee-dashboard #mfr-mpi-admin-hub {
    display: none !important;
  }


html{height:auto!important;min-height:100%!important;overflow-x:clip!important;overflow-y:auto!important;touch-action:auto!important;-webkit-overflow-scrolling:touch!important}body{height:auto!important;min-height:100vh!important;overflow:visible!important;position:static!important;touch-action:auto!important}main,#__next,#login-gate,#employee-dashboard,#admin-dashboard,.obsidian-gold-card,.obsidian-silver-gold-card,.gold-4k-card,.silver-4k-card{height:auto!important;max-height:none!important;overflow:visible!important;content-visibility:visible!important;contain:none!important;touch-action:auto!important}.overflow-x-auto{overflow-x:auto!important;overflow-y:visible!important;touch-action:pan-x pan-y!important;-webkit-overflow-scrolling:touch!important}.purple-glitter-bg::before{pointer-events:none!important}#employee-dashboard #emp-boards-list,#employee-dashboard [data-emp-departure-board],#employee-dashboard [data-emp-announcement],#employee-dashboard [data-emp-mpi-qr],#employee-dashboard #mfr-mpi-admin-hub{display:none!important}
`;

type MonitorService = {
  ok: boolean;
  detail?: string;
  latencyMs?: number;
  stateBytes?: number | null;
};

type AdminMonitorHealth = {
  checkedAt: number;
  deployment: MonitorService;
  turso: MonitorService;
  tidb: MonitorService;
  imagekit: MonitorService;
  resend: MonitorService;
  quota: { available: boolean; detail: string };
};

function AdminServiceMonitor() {
  const [health, setHealth] = useState<AdminMonitorHealth | null>(null);
  const [error, setError] = useState("");
  const [emailStatus, setEmailStatus] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dashboard = document.getElementById("admin-dashboard");
    if (!dashboard) return;

    let active = true;
    let running = false;
    let lastAlertSignature = "";

    const check = async () => {
      if (!active || dashboard.classList.contains("hidden") || running) return;
      running = true;
      setLoading(true);
      try {
        const response = await fetch("/api/admin/monitor", {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = await response.json();
        if (!response.ok || !data?.ok) {
          throw new Error(data?.error || `Monitor gagal (${response.status}).`);
        }
        if (!active) return;

        const nextHealth = data as AdminMonitorHealth;
        setHealth(nextHealth);
        setError("");

        const checkedServices: Array<[string, MonitorService | undefined]> = [
          ["Cloudflare Pages", nextHealth.deployment],
          ["Turso", nextHealth.turso],
          ["TiDB", nextHealth.tidb],
          ["ImageKit", nextHealth.imagekit],
          ["Resend", nextHealth.resend],
        ];
        const unhealthy = checkedServices.filter(([, service]) => !service?.ok);
        const signature = unhealthy.map(([name, service]) => `${name}: ${service?.detail || "tidak tersedia"}`).join("\n");
        if (signature && signature !== lastAlertSignature) {
          lastAlertSignature = signature;
          try {
            const report = await fetch("/api/admin/monitor", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "report-error",
                source: "Monitor Layanan",
                code: "SERVICE_UNAVAILABLE",
                detail: signature,
                fixHint: "Periksa koneksi/konfigurasi layanan pada Cloudflare dan provider terkait.",
              }),
            });
            const result = await report.json();
            if (!report.ok || !result?.ok) throw new Error(result?.error || "Laporan email gagal.");
            if (active) setEmailStatus(`Email: ${result.emailStatus}`);
          } catch (reportError) {
            if (active) setEmailStatus(reportError instanceof Error ? `Email gagal: ${reportError.message}` : "Email gagal dikirim.");
          }
        } else if (!signature) {
          lastAlertSignature = "";
          setEmailStatus("");
        }
      } catch (monitorError) {
        if (active) setError(monitorError instanceof Error ? monitorError.message : "Monitor layanan gagal.");
      } finally {
        running = false;
        if (active) setLoading(false);
      }
    };

    const observer = new MutationObserver(() => {
      if (!dashboard.classList.contains("hidden")) void check();
    });
    observer.observe(dashboard, { attributes: true, attributeFilter: ["class"] });
    const interval = window.setInterval(() => void check(), 60_000);
    void check();

    return () => {
      active = false;
      observer.disconnect();
      window.clearInterval(interval);
    };
  }, []);

  const services: Array<[string, MonitorService | undefined]> = health
    ? [
        ["Cloudflare Pages", health.deployment],
        ["Turso", health.turso],
        ["TiDB", health.tidb],
        ["ImageKit", health.imagekit],
        ["Resend", health.resend],
      ]
    : [];

  return (
    <section className="gold-4k-card rounded-2xl p-3.5 sm:p-4 space-y-3" aria-label="Monitoring layanan">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-black text-amber-200">Monitoring Layanan</h2>
          <p className="text-[10px] text-zinc-400">Status koneksi dan penyimpanan; bukan pembacaan kuota paket.</p>
        </div>
        <span className="text-[10px] text-zinc-400">{loading ? "Memeriksa..." : health ? new Date(health.checkedAt).toLocaleTimeString("id-ID") : "Menunggu Admin"}</span>
      </div>
      {error && <p role="alert" className="rounded-lg bg-rose-950/60 p-2 text-[11px] text-rose-200">{error}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {services.map(([name, service]) => (
          <div key={name} className="rounded-xl bg-zinc-950/80 border border-white/10 p-2">
            <p className="text-[10px] text-zinc-400">{name}</p>
            <p className={`mt-1 text-[11px] font-black ${service?.ok ? "text-emerald-300" : "text-rose-300"}`}>
              {service ? service.ok ? "TERSEDIA" : "GANGGUAN" : "—"}
            </p>
            {service?.detail && (
              <p className="mt-1 text-[9px] leading-snug text-zinc-400 break-words">{service.detail}</p>
            )}
            {name === "Turso" && service?.latencyMs != null && (
              <p className="text-[9px] text-zinc-500">{service.latencyMs} ms · {service.stateBytes == null ? "ukuran data —" : `${(service.stateBytes / 1024 / 1024).toFixed(2)} MB`}</p>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-[10px] text-zinc-400">
        <span>{health?.quota.detail || "Informasi kuota tidak tersedia."}</span>
        <span>{emailStatus}</span>
      </div>
    </section>
  );
}

export default function FastAbsensiProApp() {
  useEffect(() => {
if(typeof window!=="undefined"){try{document.documentElement.style.overflowY="auto";document.body.style.overflow="visible";document.body.style.height="auto";if("serviceWorker"in navigator){navigator.serviceWorker.getRegistrations().then(r=>r.forEach(x=>x.unregister()))}}catch(_){}}


    if (typeof window !== "undefined") {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k) continue;
          const v = localStorage.getItem(k) || "";
          if (v.includes("app.github.dev") || v.includes("trycloudflare.com")) {
            localStorage.setItem(
              k,
              v
                .replace(/https?:\\\/\\\/[a-zA-Z0-9-]+\.app\.github\.dev\\\/?/g, window.location.origin)
                .replace(/https?:\/\/[a-zA-Z0-9-]+\.app\.github\.dev\/?/g, window.location.origin)
                .replace(/https?:\\\/\\\/[a-zA-Z0-9-]+\.trycloudflare\.com\\\/?/g, window.location.origin)
                .replace(/https?:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com\/?/g, window.location.origin)
            );
          }
        }
      } catch (_) {}
    }


    if (typeof window !== "undefined") {
      try {
        document.documentElement.style.overflowY = "auto";
        document.documentElement.style.height = "auto";
        document.body.style.overflow = "visible";
        document.body.style.height = "auto";
        document.body.style.position = "static";
        if ("serviceWorker" in navigator) {
          navigator.serviceWorker.getRegistrations().then((regs) => {
            regs.forEach((r) => r.unregister());
          });
        }
        if ("caches" in window && !localStorage.getItem("cache_cleared_v1072")) {
          caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
          localStorage.setItem("cache_cleared_v1072", "1");
        }
      } catch (_) {}
    }

    const w = window as any;
    if (w.__FAST_ABSENSI_NEXT_BOOTED__) return;
    w.__FAST_ABSENSI_NEXT_BOOTED__ = true;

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

    // Load html2canvas for Download JPG feature
    if (!document.getElementById("html2canvas-cdn")) {
      const h2c = document.createElement("script");
      h2c.id = "html2canvas-cdn";
      h2c.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
      document.head.appendChild(h2c);
    }


    // -------------------------------------------------------------------------
    // 1. KONSTANTA TERKUNCI & DEFAULT CREDENTIALS (IMMUTABLE CORE LOCK)
    // -------------------------------------------------------------------------
    const LOCKED_CENTER_GPS = Object.freeze({
      lat: -6.9148609,
      lng: 109.7446830
    });


    const SYSTEM_CHANGELOG = [
      {
        version: APP_VERSION,
        date: "2026-12-08",
        notes: [
          "Cooldown absen dihapus permanen — absen kembali normal",
          "Turso menjadi sumber utama data (realtime sync dipercepat)",
          "Lock sync dipisah (pull & push tidak saling blokir)",
          "Retry Turso ditingkatkan ke 6x dengan recovery lebih baik",
          "Polling realtime setiap 800ms"
        ]
      },
      {
        version: "V.1.0.4.8",
        date: "2026-12-06",
        notes: [
          "Keamanan akses admin diperkuat (satu kredensial aktif)",
          "Input login karyawan distandarisasi otomatis",
          "Data karyawan login selalu mengikuti server admin secara dinamis (poll + pull sebelum login)",
          "Status kunci server tersinkron dan hanya dapat dibuka oleh Admin",
          "Login karyawan super toleran: ID dengan/ tanpa MPI, parsial, nama, atau nomor akhir (0004) + PIN",
          "Hapus data lama permanen lebih agresif (localStorage, sessionStorage, IndexedDB, mfr_*)",
          "Kode server MFR-SYNC di banner admin & karyawan (cek situs lama vs baru)",
          "Cloud/admin sumber utama daftar karyawan — buang data lokal lama (Rizky dll)",
          "Fitur kunci master & gembok akun dinonaktifkan (edit admin bebas)",
          "Tombol ABSEN MASUK/KELUAR otomatis OFF setelah absen; ON lagi jika record dihapus admin atau hari berganti",
          "Sinkron admin ↔ karyawan stabil (merge by id + push immediate + poll)"
        ]
      },
      {
        version: "V.1.0.2.0",
        date: "2026-12-05",
        notes: [
          "Karyawan baru: Anggar, Danar, Julda, Latif",
          "Banner MASUK dinamis, centang hapus timesheet",
          "Laporan XLS/PDF/CSV + foto, logo MURINDA",
          "Penilaian Rajin/Malas 30 hari"
        ]
      }
    ];

    // ============================================================
    // FITUR BARU: PAPAN HUKUMAN PUSH UP + LARI & PATROLI TERLAMBAT
    // ============================================================
    let hukumanList = [];
    let patroliTerlambatList = [];
    try {
      hukumanList = JSON.parse(localStorage.getItem("mfr_hukuman_v1") || "[]");
      patroliTerlambatList = JSON.parse(localStorage.getItem("mfr_patroli_v1") || "[]");
    } catch (e) {}

    function saveHukumanData() {
      localStorage.setItem("mfr_hukuman_v1", JSON.stringify(hukumanList));
      // Data hukuman disimpan lokal; sinkron cloud via saveState/pushStateToCloud saat state utama berubah
      try {
        if (typeof (window as any).__mfrPushCloud === "function") (window as any).__mfrPushCloud();
      } catch (e) {}
    }
    function savePatroliData() {
      localStorage.setItem("mfr_patroli_v1", JSON.stringify(patroliTerlambatList));
      try {
        if (typeof (window as any).__mfrPushCloud === "function") (window as any).__mfrPushCloud();
      } catch (e) {}
    }

    let editingHukumanIdx = -1;
    let editingPatroliIdx = -1;

    function renderHukumanPanel(isAdmin) {
      const containerId = isAdmin ? "admin-hukuman-list" : "emp-hukuman-list";
      const container = document.getElementById(containerId);
      if (!container) return;

      const totalPushup = hukumanList.reduce((a, b) => a + (Number(b.pushup) || 0), 0);
      const totalLari = hukumanList.reduce((a, b) => a + (Number(b.lari) || 0), 0);

      let rows = "";
      if (hukumanList.length === 0) {
        rows = `<tr><td colspan="${isAdmin ? 6 : 5}" class="py-5 text-center text-slate-400">Belum ada data hukuman</td></tr>`;
      } else {
        hukumanList.forEach((item, idx) => {
          rows += `<tr class="border-b border-white/5 hover:bg-white/5">
            <td class="py-2 font-medium text-white">${item.nama || "-"}</td>
            <td class="py-2 text-slate-300">${item.tanggal || "-"}</td>
            <td class="py-2 text-center text-amber-300 font-bold">${item.pushup || 0}x</td>
            <td class="py-2 text-center text-amber-300 font-bold">${item.lari || 0}x</td>
            <td class="py-2 text-slate-400 text-[11px]">${item.keterangan || "-"}</td>
            ${isAdmin ? `<td class="py-2 text-center space-x-2">
              <button type="button" onclick="window.__editHukuman(${idx})" class="text-blue-400 text-[11px] underline">Edit</button>
              <button type="button" onclick="window.__deleteHukuman(${idx})" class="text-red-400 text-[11px] underline">Hapus</button>
            </td>` : ""}
          </tr>`;
        });
      }

      container.innerHTML = `
        <div class="overflow-x-auto">
          <table class="w-full text-xs">
            <thead>
              <tr class="text-yellow-400/90 border-b border-yellow-700/30">
                <th class="py-2 text-left">Nama</th>
                <th class="py-2 text-left">Tanggal</th>
                <th class="py-2 text-center">Push Up</th>
                <th class="py-2 text-center">Lari</th>
                <th class="py-2 text-left">Keterangan</th>
                ${isAdmin ? '<th class="py-2 text-center">Aksi</th>' : ''}
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="flex justify-between items-center pt-2 border-t border-yellow-700/30 text-xs mt-2">
          <span class="text-slate-400">Total</span>
          <div class="flex gap-4 font-bold">
            <span class="text-amber-300">${totalPushup} Push Up</span>
            <span class="text-amber-300">${totalLari} Lari</span>
          </div>
        </div>
        ${isAdmin ? `
        <div id="hukuman-form-box" class="hidden mt-3 bg-black/40 rounded-xl p-3 space-y-2 border border-yellow-600/30">
          <div class="grid grid-cols-2 gap-2">
            <input id="hukuman-nama" placeholder="Nama Karyawan" class="px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white">
            <input id="hukuman-tanggal" type="date" class="px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white">
            <input id="hukuman-pushup" type="number" placeholder="Push Up" value="10" class="px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white">
            <input id="hukuman-lari" type="number" placeholder="Lari" value="5" class="px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white">
          </div>
          <textarea id="hukuman-ket" placeholder="Keterangan" rows="2" class="w-full px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white"></textarea>
          <div class="flex gap-2">
            <button type="button" onclick="window.__saveHukuman()" class="gold-btn px-4 py-2 rounded-lg text-xs font-bold">Simpan</button>
            <button type="button" onclick="window.__closeHukumanForm()" class="bg-red-900/60 text-red-200 px-4 py-2 rounded-lg text-xs">Batal</button>
          </div>
        </div>` : ""}
      `;
    }

    function renderPatroliPanel(isAdmin) {
      const containerId = isAdmin ? "admin-patroli-list" : "emp-patroli-list";
      const container = document.getElementById(containerId);
      if (!container) return;

      let rows = "";
      if (patroliTerlambatList.length === 0) {
        rows = `<tr><td colspan="${isAdmin ? 6 : 5}" class="py-5 text-center text-slate-400">Belum ada data patroli terlambat</td></tr>`;
      } else {
        patroliTerlambatList.forEach((item, idx) => {
          rows += `<tr class="border-b border-white/5 hover:bg-white/5">
            <td class="py-2 font-medium text-white">${item.nama || "-"}</td>
            <td class="py-2 text-slate-300">${item.tanggal || "-"}</td>
            <td class="py-2 text-slate-300">${item.lokasi || "-"}</td>
            <td class="py-2 text-slate-300">${item.jam_seharusnya || "-"} → ${item.jam_aktual || "-"}</td>
            <td class="py-2 text-slate-400 text-[11px]">${item.keterangan || "-"}</td>
            ${isAdmin ? `<td class="py-2 text-center space-x-2">
              <button type="button" onclick="window.__editPatroli(${idx})" class="text-blue-400 text-[11px] underline">Edit</button>
              <button type="button" onclick="window.__deletePatroli(${idx})" class="text-red-400 text-[11px] underline">Hapus</button>
            </td>` : ""}
          </tr>`;
        });
      }

      container.innerHTML = `
        <div class="overflow-x-auto">
          <table class="w-full text-xs">
            <thead>
              <tr class="text-yellow-400/90 border-b border-yellow-700/30">
                <th class="py-2 text-left">Nama</th>
                <th class="py-2 text-left">Tanggal</th>
                <th class="py-2 text-left">Lokasi</th>
                <th class="py-2 text-left">Jam</th>
                <th class="py-2 text-left">Keterangan</th>
                ${isAdmin ? '<th class="py-2 text-center">Aksi</th>' : ''}
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        ${isAdmin ? `
        <div id="patroli-form-box" class="hidden mt-3 bg-black/40 rounded-xl p-3 space-y-2 border border-yellow-600/30">
          <div class="grid grid-cols-2 gap-2">
            <input id="patroli-nama" placeholder="Nama Karyawan" class="px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white">
            <input id="patroli-tanggal" type="date" class="px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white">
            <input id="patroli-lokasi" placeholder="Lokasi" class="px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white">
            <input id="patroli-jam-seharusnya" placeholder="Jam Seharusnya" class="px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white">
            <input id="patroli-jam-aktual" placeholder="Jam Aktual" class="px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white">
          </div>
          <textarea id="patroli-ket" placeholder="Keterangan" rows="2" class="w-full px-3 py-2 rounded-lg text-xs bg-black/50 border border-yellow-700/40 text-white"></textarea>
          <div class="flex gap-2">
            <button type="button" onclick="window.__savePatroli()" class="gold-btn px-4 py-2 rounded-lg text-xs font-bold">Simpan</button>
            <button type="button" onclick="window.__closePatroliForm()" class="bg-red-900/60 text-red-200 px-4 py-2 rounded-lg text-xs">Batal</button>
          </div>
        </div>` : ""}
      `;
    }

    // Expose functions to window
    (window as any).__openHukumanForm = function() {
      editingHukumanIdx = -1;
      const box = document.getElementById("hukuman-form-box");
      if (box) box.classList.remove("hidden");
      const n = document.getElementById("hukuman-nama") as HTMLInputElement | null; if (n) n.value = "";
      const t = document.getElementById("hukuman-tanggal") as HTMLInputElement | null; if (t) t.value = new Date().toISOString().slice(0,10);
      const p = document.getElementById("hukuman-pushup") as HTMLInputElement | null; if (p) p.value = "10";
      const l = document.getElementById("hukuman-lari") as HTMLInputElement | null; if (l) l.value = "5";
      const k = document.getElementById("hukuman-ket") as HTMLInputElement | null; if (k) k.value = "";
    };
    (window as any).__closeHukumanForm = function() {
      const box = document.getElementById("hukuman-form-box");
      if (box) box.classList.add("hidden");
      editingHukumanIdx = -1;
    };
    (window as any).__saveHukuman = function() {
      const nama = ((document.getElementById("hukuman-nama") as HTMLInputElement | null)?.value || "").trim();
      const tanggal = (document.getElementById("hukuman-tanggal") as HTMLInputElement | null)?.value || "";
      const pushup = Number((document.getElementById("hukuman-pushup") as HTMLInputElement | null)?.value) || 0;
      const lari = Number((document.getElementById("hukuman-lari") as HTMLInputElement | null)?.value) || 0;
      const keterangan = ((document.getElementById("hukuman-ket") as HTMLInputElement | null)?.value || "").trim();
      if (!nama || !tanggal) return alert("Nama dan tanggal wajib diisi");
      const item = { id: crypto.randomUUID(), nama, tanggal, pushup, lari, keterangan, jenis: "manual", created_at: new Date().toISOString() };
      if (editingHukumanIdx >= 0) {
        hukumanList[editingHukumanIdx] = { ...hukumanList[editingHukumanIdx], ...item };
      } else {
        hukumanList.unshift(item);
      }
      saveHukumanData();
      (window as any).__closeHukumanForm();
      renderHukumanPanel(true);
      renderHukumanPanel(false);
    };
    (window as any).__editHukuman = function(idx) {
      const item = hukumanList[idx];
      if (!item) return;
      editingHukumanIdx = idx;
      const box = document.getElementById("hukuman-form-box");
      if (box) box.classList.remove("hidden");
      const n = document.getElementById("hukuman-nama") as HTMLInputElement | null; if (n) n.value = item.nama || "";
      const t = document.getElementById("hukuman-tanggal") as HTMLInputElement | null; if (t) t.value = item.tanggal || "";
      const p = document.getElementById("hukuman-pushup") as HTMLInputElement | null; if (p) p.value = item.pushup || 0;
      const l = document.getElementById("hukuman-lari") as HTMLInputElement | null; if (l) l.value = item.lari || 0;
      const k = document.getElementById("hukuman-ket") as HTMLInputElement | null; if (k) k.value = item.keterangan || "";
    };
    (window as any).__deleteHukuman = function(idx) {
      if (!confirm("Hapus data hukuman ini?")) return;
      hukumanList.splice(idx, 1);
      saveHukumanData();
      renderHukumanPanel(true);
      renderHukumanPanel(false);
    };
    (window as any).__downloadHukumanJPG = async function() {
      const el = document.getElementById("admin-hukuman-panel") || document.getElementById("emp-hukuman-list");
      if (!el || !(window as any).html2canvas) return alert("html2canvas belum siap, coba lagi");
      const canvas = await (window as any).html2canvas(el, { backgroundColor: "#0f0a1a", scale: 2 });
      const link = document.createElement("a");
      link.download = "hukuman-pushup-lari-" + new Date().toISOString().slice(0,10) + ".jpg";
      link.href = canvas.toDataURL("image/jpeg", 0.92);
      link.click();
    };

    (window as any).__openPatroliForm = function() {
      editingPatroliIdx = -1;
      const box = document.getElementById("patroli-form-box");
      if (box) box.classList.remove("hidden");
      const n = document.getElementById("patroli-nama") as HTMLInputElement | null; if (n) n.value = "";
      const t = document.getElementById("patroli-tanggal") as HTMLInputElement | null; if (t) t.value = new Date().toISOString().slice(0,10);
      const l = document.getElementById("patroli-lokasi") as HTMLInputElement | null; if (l) l.value = "";
      const js = document.getElementById("patroli-jam-seharusnya") as HTMLInputElement | null; if (js) js.value = "";
      const ja = document.getElementById("patroli-jam-aktual") as HTMLInputElement | null; if (ja) ja.value = "";
      const k = document.getElementById("patroli-ket") as HTMLInputElement | null; if (k) k.value = "";
    };
    (window as any).__closePatroliForm = function() {
      const box = document.getElementById("patroli-form-box");
      if (box) box.classList.add("hidden");
      editingPatroliIdx = -1;
    };
    (window as any).__savePatroli = function() {
      const nama = ((document.getElementById("patroli-nama") as HTMLInputElement | null)?.value || "").trim();
      const tanggal = (document.getElementById("patroli-tanggal") as HTMLInputElement | null)?.value || "";
      const lokasi = ((document.getElementById("patroli-lokasi") as HTMLInputElement | null)?.value || "").trim();
      const jam_seharusnya = ((document.getElementById("patroli-jam-seharusnya") as HTMLInputElement | null)?.value || "").trim();
      const jam_aktual = ((document.getElementById("patroli-jam-aktual") as HTMLInputElement | null)?.value || "").trim();
      const keterangan = ((document.getElementById("patroli-ket") as HTMLInputElement | null)?.value || "").trim();
      if (!nama || !tanggal) return alert("Nama dan tanggal wajib diisi");
      const item = { id: crypto.randomUUID(), nama, tanggal, lokasi, jam_seharusnya, jam_aktual, keterangan, created_at: new Date().toISOString() };
      if (editingPatroliIdx >= 0) {
        patroliTerlambatList[editingPatroliIdx] = { ...patroliTerlambatList[editingPatroliIdx], ...item };
      } else {
        patroliTerlambatList.unshift(item);
      }
      savePatroliData();
      (window as any).__closePatroliForm();
      renderPatroliPanel(true);
      renderPatroliPanel(false);
    };
    (window as any).__editPatroli = function(idx) {
      const item = patroliTerlambatList[idx];
      if (!item) return;
      editingPatroliIdx = idx;
      const box = document.getElementById("patroli-form-box");
      if (box) box.classList.remove("hidden");
      const n = document.getElementById("patroli-nama") as HTMLInputElement | null; if (n) n.value = item.nama || "";
      const t = document.getElementById("patroli-tanggal") as HTMLInputElement | null; if (t) t.value = item.tanggal || "";
      const l = document.getElementById("patroli-lokasi") as HTMLInputElement | null; if (l) l.value = item.lokasi || "";
      const js = document.getElementById("patroli-jam-seharusnya") as HTMLInputElement | null; if (js) js.value = item.jam_seharusnya || "";
      const ja = document.getElementById("patroli-jam-aktual") as HTMLInputElement | null; if (ja) ja.value = item.jam_aktual || "";
      const k = document.getElementById("patroli-ket") as HTMLInputElement | null; if (k) k.value = item.keterangan || "";
    };
    (window as any).__deletePatroli = function(idx) {
      if (!confirm("Hapus data patroli ini?")) return;
      patroliTerlambatList.splice(idx, 1);
      savePatroliData();
      renderPatroliPanel(true);
      renderPatroliPanel(false);
    };
    (window as any).__downloadPatroliJPG = async function() {
      const el = document.getElementById("admin-patroli-panel") || document.getElementById("emp-patroli-list");
      if (!el || !(window as any).html2canvas) return alert("html2canvas belum siap, coba lagi");
      const canvas = await (window as any).html2canvas(el, { backgroundColor: "#0f0a1a", scale: 2 });
      const link = document.createElement("a");
      link.download = "patroli-terlambat-" + new Date().toISOString().slice(0,10) + ".jpg";
      link.href = canvas.toDataURL("image/jpeg", 0.92);
      link.click();
    };

    // Alias for buttons
    (window as any).openHukumanForm = (window as any).__openHukumanForm;
    (window as any).downloadHukumanJPG = (window as any).__downloadHukumanJPG;
    (window as any).openPatroliForm = (window as any).__openPatroliForm;
    (window as any).downloadPatroliJPG = (window as any).__downloadPatroliJPG;

    // Auto render when dashboard shown
    const originalShowAdmin = (window as any).showAdminDashboard;
    // We will call render after DOM is ready
    setTimeout(() => {
      renderHukumanPanel(true);
      renderPatroliPanel(true);
      renderHukumanPanel(false);
      renderPatroliPanel(false);
    }, 1500);


    const SYSTEM_IMMUTABLE_CORE = Object.freeze({
      engineVersion: APP_VERSION,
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

    // Jadwal sesuai dokumen resmi "JADWAL SECURITY DORMITORY" (Des 2026)
    const DEFAULT_EMPLOYEES = [
      { id: "AP-SCRTY-22112026.0001", name: "ANGGAR PERMADI", wa: "", qrEnabled: false, isLocked: false, schedule: { Sen: "M", Sel: "M", Rab: "S", Kam: "OFF", Jum: "M", Sab: "S", Min: "OFF" } },
      { id: "DDS-SCRTY-22112026.0002", name: "DANAR SEPTIAN SUGIYANTO", wa: "", qrEnabled: false, isLocked: false, schedule: { Sen: "S", Sel: "S", Rab: "OFF", Kam: "S", Jum: "S", Sab: "OFF", Min: "S" } },
      { id: "JRA-SCRTY-22112026.0003", name: "JULDA REKSA ADI", wa: "", qrEnabled: false, isLocked: false, schedule: { Sen: "P", Sel: "OFF", Rab: "P", Kam: "P/M", Jum: "OFF", Sab: "P", Min: "P" } },
      { id: "LJ-SCRTY-22112026.0004", name: "LATIF JUNIYANTON", wa: "", qrEnabled: false, isLocked: false, schedule: { Sen: "OFF", Sel: "P", Rab: "M", Kam: "OFF", Jum: "P", Sab: "M", Min: "M" } }
    ];

    const DEFAULT_SETTINGS = {
      adminId: "ADMIN-0000",
      adminEmail: "muhammadfaisal250497@gmail.com",
      gpsRadiusMeters: 150,
      cooldownHours: 0,
      lateToleranceMinutes: 1,
      cloudWorkerUrl: "",
      customApkLogo: "",
      customCompanyLogo: "",
      customCompanyLogoIsPdf: false,
      systemMasterLock: false,
      serverSyncCode: SERVER_SYNC_CODE,
      lockedCoreSignature: SYSTEM_IMMUTABLE_CORE.engineVersion
    };

    // LOGO RESMI MURINDA — TERKUNCI (jangan diganti kecuali diminta pemilik)
    const LOGO_LOCKED = true;
    const MURINDA_LOGO_DATAURL = "data:image/jpeg;base64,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";
    const OFFICIAL_COMPANY_LOGO = MURINDA_LOGO_DATAURL;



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

    let employeeListUnlocked = false;
    let _memoryState: any = null;
    let _memorySession: any = null;
    let _isPulling = false;
    let _isPushing = false;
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
            try { localStorage.setItem(STORAGE_KEY_PRIMARY, serialized); try { localStorage.setItem(ETERNAL_VAULT_STORAGE_KEY, serialized); } catch (_) {} } catch (e) {}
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

    
    let _legacyPhotoMigrated = false;
    async function migrateLegacyPhotosAndVaultToTurso() {
      if (_legacyPhotoMigrated) return;
      _legacyPhotoMigrated = true;
      try {
        const st = getState();
        let changed = false;
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || "";
          if (!/FAST_ABSENSI|MFR_/i.test(k) || k === STORAGE_KEY_PRIMARY || k === STORAGE_KEY_MIRROR || k === SESSION_KEY) continue;
          try {
            const parsed = JSON.parse(localStorage.getItem(k) || "null");
            if (parsed && Array.isArray(parsed.records) && parsed.records.length > 0) {
              const deleted = new Set([...(st.deletedRecordIds || [])].map(String));
              st.records = mergeArrayById(st.records, parsed.records, Array.from(deleted));
              changed = true;
            }
          } catch (e) {}
        }
        const deletedPhotos = new Set((st.deletedPhotoKeys || []).map(String));
        for (const r of (st.records || [])) {
          if (!r || !r.id) continue;
          for (const [field, side] of [["photoIn", "in"], ["photoOut", "out"], ["izinPhoto", "izin"]]) {
            if (deletedPhotos.has(r.id + ":" + side)) {
              if (r[field]) { r[field] = ""; changed = true; }
              continue;
            }
            const val = r[field];
            if (typeof val === "string" && val.startsWith("data:image/")) {
              try {
                const compact = await compressImageDataUrlFast(val);
                const upRes = await fetch("/api/imagekit/upload", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    dataUrl: compact,
                    fileName: "legacy_" + r.empId + "_" + side + "_" + r.dateKey + ".jpg",
                  }),
                });
                const up = await upRes.json().catch(() => null);
                if (up && up.ok && up.url) {
                  r[field] = up.url;
                  if (up.fileId) r[field + "FileId"] = up.fileId;
                  changed = true;
                } else if (compact !== val) {
                  r[field] = compact;
                  changed = true;
                }
              } catch (e) {}
            }
          }
        }
        if (changed) {
          saveState(st, true, false, true);
          if (typeof renderAll === "function") renderAll();
        }
      } catch (e) {}
    }

    
    // === ETERNAL ADMIN VAULT & LIGHTWEIGHT KARYAWAN SYNC ===
    
const _tc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("mfr_turso_1pintu") : null;
async function compressImageDataUrlFast(u: string): Promise<string> {
  if (typeof u !== "string" || !u.startsWith("data:image/") || u.length < 65000) return u;
  return await new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 1600;
        const sourceWidth = img.width || maxSide;
        const sourceHeight = img.height || maxSide;
        const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
        const w = Math.max(1, Math.round(sourceWidth * scale));
        const h = Math.max(1, Math.round(sourceHeight * scale));
        const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
        const ctx = cv.getContext("2d"); if (!ctx) return res(u);
        ctx.drawImage(img, 0, 0, w, h);
        const qualities = [0.84, 0.78, 0.72];
        let best = u;
        for (const quality of qualities) {
          const out = cv.toDataURL("image/jpeg", quality);
          if (out.length < best.length) best = out;
          if (out.length <= 480000) break;
        }
        res(best);
      } catch (_) { res(u); }
    };
    img.onerror = () => res(u);
    img.src = u;
  });
}
function purgeLocalPhotos(o: any) {
  try {
    const id = String(o?.recordId || "").trim(), side = String(o?.side || "").trim(), url = String(o?.photoUrl || "").trim();
    const fm: any = { in: "photoIn", out: "photoOut", izin: "izinPhoto" };
    for (const s of [window.localStorage, window.sessionStorage]) {
      if (!s) continue;
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i); if (!k) continue;
        const raw = s.getItem(k); if (!raw || (!raw.startsWith("{") && !raw.startsWith("["))) continue;
        try {
          const d = JSON.parse(raw); let mod = false;
          for (const a of ["records", "lateAlerts"]) {
            if (!Array.isArray(d?.[a])) continue;
            if (id && o?.deleteWholeRecord) { const b = d[a].length; d[a] = d[a].filter((x: any) => String(x?.id) !== id); if (d[a].length !== b) mod = true; }
            for (const it of d[a]) {
              if (!it) continue;
              for (const [sk, fn] of Object.entries(fm)) {
                if ((id && String(it.id) === id && (!side || side === sk)) || (url && String(it[fn as string] || "") === url)) {
                  if (it[fn as string]) { it[fn as string] = ""; it[fn + "FileId"] = ""; mod = true; }
                }
              }
            }
          }
          if (mod) s.setItem(k, JSON.stringify(d));
        } catch (_) {}
      }
    }
  } catch (_) {}
}
(window as any).purgePhotoPermanently = async (o: any) => {
  purgeLocalPhotos(o);
  try { saveState(getState(), false, false, false); if (typeof renderAll === "function") renderAll(); } catch (_) {}
  await fetch("/api/photo-purge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) }).catch(() => {});
  if (_tc) _tc.postMessage({ t: "PURGE", at: Date.now() });
};
(window as any).pushEmployeeAttendanceRealtime = async (rec: any) => {
  if (!rec?.id) return;
  const cr = { ...rec };
  for (const [f, s] of [["photoIn", "in"], ["photoOut", "out"], ["izinPhoto", "izin"]] as const) {
    if (typeof cr[f] === "string" && cr[f].startsWith("data:image/")) {
      cr[f] = await compressImageDataUrlFast(cr[f]);
      const r = await fetch("/api/imagekit/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ file: cr[f], image: cr[f], dataUrl: cr[f], fileName: `absen_${cr.empId || "e"}_${s}_${Date.now()}.jpg` }) }).catch(() => null);
      const j = r ? await r.json().catch(() => null) : null;
      if (j?.ok && j?.url) { cr[f] = j.url; if (j.fileId) cr[f + "FileId"] = j.fileId; }
    }
  }
  await fetch("/api/absen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ record: cr, role: "karyawan" }) }).catch(() => {});
  try {
    const st = getState(); const idx = (st.records || []).findIndex((x: any) => String(x?.id) === String(cr.id));
    if (idx >= 0) st.records[idx] = { ...st.records[idx], ...cr }; else st.records = [...(st.records || []), cr];
    saveState(st, true, false, true);
  } catch (_) {}
  if (_tc) _tc.postMessage({ t: "SYNC", at: Date.now() });
};
if (typeof window !== "undefined" && !(window as any)._turboRtOn) {
  (window as any)._turboRtOn = true;
  const syncNow = () => { if (typeof pullStateFromCloud === "function") pullStateFromCloud().catch(() => {}); };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncNow(); });
  window.addEventListener("online", syncNow);
  if (_tc) _tc.onmessage = syncNow;
}

const ETERNAL_VAULT_STORAGE_KEY = "MFR_ETERNAL_ADMIN_VAULT_V1";

    function detectActiveAppRole(): "admin" | "karyawan" {
      try {
        const sess = localStorage.getItem(SESSION_KEY) || "";
        if (sess.includes("admin")) return "admin";
        const adminTab = document.querySelector('[data-role="admin"].active, #admin-dashboard:not(.hidden)');
        if (adminTab) return "admin";
      } catch (_) {}
      return "karyawan";
    }

    function mirrorToEternalLocalVault(st: any) {
      try {
        if (!st || typeof st !== "object") return;
        const prevRaw = localStorage.getItem(ETERNAL_VAULT_STORAGE_KEY);
        const prev = prevRaw ? JSON.parse(prevRaw) : {};
        const delRecs = new Set<string>([
          ...(Array.isArray(prev.deletedRecordIds) ? prev.deletedRecordIds : []).map(String),
          ...(Array.isArray(st.deletedRecordIds) ? st.deletedRecordIds : []).map(String),
        ]);
        const delPhotos = new Set<string>([
          ...(Array.isArray(prev.deletedPhotoKeys) ? prev.deletedPhotoKeys : []).map(String),
          ...(Array.isArray(st.deletedPhotoKeys) ? st.deletedPhotoKeys : []).map(String),
        ]);
        const mergedRecs = mergeArrayById(prev.records || [], st.records || [], Array.from(delRecs));
        for (const r of mergedRecs) {
          if (!r?.id) continue;
          if (delPhotos.has(r.id + ":in")) r.photoIn = "";
          if (delPhotos.has(r.id + ":out")) r.photoOut = "";
          if (delPhotos.has(r.id + ":izin")) r.izinPhoto = "";
        }
        const vaultPayload = {
          employees: Array.isArray(st.employees) && st.employees.length > 0 ? st.employees : (prev.employees || []),
          records: mergedRecs,
          lateAlerts: mergeArrayById(prev.lateAlerts || [], st.lateAlerts || [], []),
          departureBoards: Array.isArray(st.departureBoards) && st.departureBoards.length > 0 ? st.departureBoards : (prev.departureBoards || []),
          settings: { ...(prev.settings || {}), ...(st.settings || {}), cooldownHours: 0 },
          deletedRecordIds: Array.from(delRecs).slice(-2000),
          deletedPhotoKeys: Array.from(delPhotos).slice(-3000),
          savedAt: Date.now(),
        };
        localStorage.setItem(ETERNAL_VAULT_STORAGE_KEY, JSON.stringify(vaultPayload));
      } catch (_) {}
    }

    function restoreFromEternalLocalVaultIfNeeded() {
      try {
        const vaultRaw = localStorage.getItem(ETERNAL_VAULT_STORAGE_KEY);
        if (!vaultRaw) return;
        const vault = JSON.parse(vaultRaw);
        if (!vault || typeof vault !== "object") return;
        const cur = getState();
        const delRecs = new Set<string>([
          ...(cur.deletedRecordIds || []).map(String),
          ...(vault.deletedRecordIds || []).map(String),
        ]);
        const mergedRecs = mergeArrayById(vault.records || [], cur.records || [], Array.from(delRecs));
        const mergedEmps = (cur.employees && cur.employees.length > 0) ? cur.employees : (vault.employees || []);
        if (mergedRecs.length > (cur.records || []).length || mergedEmps.length > (cur.employees || []).length) {
          cur.records = mergedRecs;
          cur.employees = mergedEmps;
          cur.deletedRecordIds = Array.from(delRecs);
          cur.settings = { ...(vault.settings || {}), ...(cur.settings || {}), cooldownHours: 0 };
          localStorage.setItem(STORAGE_KEY_PRIMARY, JSON.stringify(cur));
          localStorage.setItem(STORAGE_KEY_MIRROR, JSON.stringify(cur));
        }
      } catch (_) {}
    }

    // Otomatis lepas foto base64 besar di latar belakang ke ImageKit agar HP Admin & Karyawan tetap super ringan
    let _offloadingPhotos = false;
    async function offloadHeavyBase64PhotosToImageKit() {
      if (_offloadingPhotos || !navigator.onLine) return;
      _offloadingPhotos = true;
      try {
        const st = getState();
        let updated = false;
        let processed = 0;
        for (const r of (st.records || [])) {
          if (!r?.id || processed >= 3) continue;
          for (const [field, side] of [["photoIn", "in"], ["photoOut", "out"], ["izinPhoto", "izin"]] as const) {
            const val = r[field];
            if (typeof val === "string" && val.startsWith("data:image/")) {
              processed++;
              const compact = typeof compressImageDataUrlFast === "function" ? await compressImageDataUrlFast(val) : val;
              const upRes = await fetch("/api/imagekit/upload", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  file: compact,
                  image: compact,
                  dataUrl: compact,
                  fileName: `vault_${r.empId || "emp"}_${side}_${r.dateKey || Date.now()}.jpg`,
                }),
              }).catch(() => null);
              const up = upRes ? await upRes.json().catch(() => null) : null;
              if (up && up.ok && up.url) {
                r[field] = up.url;
                if (up.fileId) r[field + "FileId"] = up.fileId;
                updated = true;
              }
            }
          }
        }
        if (updated) {
          mirrorToEternalLocalVault(st);
          saveState(st, true, false, true);
          if (typeof renderAll === "function") renderAll();
        }
      } catch (_) {}
      finally {
        _offloadingPhotos = false;
      }
    }

    if (typeof window !== "undefined") {
      setTimeout(() => {
        restoreFromEternalLocalVaultIfNeeded();
        mirrorToEternalLocalVault(getState());
        offloadHeavyBase64PhotosToImageKit();
      }, 400);

      setInterval(() => {
        if (document.visibilityState === "visible") {
          mirrorToEternalLocalVault(getState());
          offloadHeavyBase64PhotosToImageKit();
        }
      }, 12000);
    }

    
// === DYNAMIC ADMIN -> KARYAWAN LIVE MIRROR & AUTO CODE-UPDATE ENGINE ===
if (typeof window !== "undefined" && !(window as any)._adminToKaryawanLiveReady) {
  (window as any)._adminToKaryawanLiveReady = true;
  let _knownBuildId = "";
  let _lastAppliedMasterAt = 0;
  let _lastMasterSig = "";
  let _reloadingForUpdate = false;

  const _safeWriteStorage = (key: string, val: string) => {
    try {
      const fn = (window as any).__mfrOrigSetItem || Storage.prototype.setItem;
      fn.call(window.localStorage, key, val);
    } catch (_) {
      try { localStorage.setItem(key, val); } catch (__) {}
    }
  };

  const _applyAdminMasterState = (serverState: any, updatedAt: number) => {
    if (!serverState || typeof serverState !== "object") return;
    const role = typeof detectActiveAppRole === "function" ? detectActiveAppRole() : "karyawan";
    const rawLocal = localStorage.getItem(STORAGE_KEY_PRIMARY);
    const localObj = rawLocal ? JSON.parse(rawLocal) : (typeof getDefaultState === "function" ? getDefaultState() : {});

    const delRecs = new Set<string>([
      ...(Array.isArray(serverState.deletedRecordIds) ? serverState.deletedRecordIds : []).map(String),
      ...(role === "admin" && Array.isArray(localObj.deletedRecordIds) ? localObj.deletedRecordIds : []).map(String),
    ]);
    const delPhotos = new Set<string>([
      ...(Array.isArray(serverState.deletedPhotoKeys) ? serverState.deletedPhotoKeys : []).map(String),
      ...(role === "admin" && Array.isArray(localObj.deletedPhotoKeys) ? localObj.deletedPhotoKeys : []).map(String),
    ]);
    const purgedUrls = new Set<string>(
      (Array.isArray(serverState.purgedPhotoUrls) ? serverState.purgedPhotoUrls : []).map(String)
    );

    // Otoritas Master Admin: Karyawan selalu mengikuti daftar karyawan, pengaturan & jadwal dari Admin
    const masterEmployees = Array.isArray(serverState.employees) && serverState.employees.length > 0
      ? serverState.employees
      : (localObj.employees || []);
    const masterSettings = {
      ...(localObj.settings || {}),
      ...(serverState.settings || {}),
      cooldownHours: 0,
      systemMasterLock: Boolean(serverState.settings?.systemMasterLock ?? localObj.settings?.systemMasterLock),
    };
    const masterBoards = Array.isArray(serverState.departureBoards)
      ? serverState.departureBoards
      : (localObj.departureBoards || []);

    // Gabungkan riwayat absen tanpa mengembalikan data/foto yang sudah dihapus Admin
    const recMap = new Map<string, any>();
    for (const r of (Array.isArray(localObj.records) ? localObj.records : [])) {
      if (r?.id && !delRecs.has(String(r.id))) recMap.set(String(r.id), { ...r });
    }
    for (const r of (Array.isArray(serverState.records) ? serverState.records : [])) {
      if (!r?.id || delRecs.has(String(r.id))) continue;
      const prev = recMap.get(String(r.id));
      const merged = prev ? { ...prev, ...r } : { ...r };
      for (const [f, s] of [["photoIn", "in"], ["photoOut", "out"], ["izinPhoto", "izin"]] as const) {
        const val = String(merged[f] || "");
        if (delPhotos.has(r.id + ":" + s) || (val && purgedUrls.has(val))) {
          merged[f] = "";
          merged[f + "FileId"] = "";
        }
      }
      recMap.set(String(r.id), merged);
    }

    const nextState = {
      ...localObj,
      employees: masterEmployees,
      settings: masterSettings,
      departureBoards: masterBoards,
      departureBoardsUpdatedAt: Math.max(Number(localObj.departureBoardsUpdatedAt) || 0, Number(serverState.departureBoardsUpdatedAt) || 0),
      records: Array.from(recMap.values()),
      deletedRecordIds: Array.from(delRecs),
      deletedPhotoKeys: Array.from(delPhotos),
      purgedPhotoUrls: Array.from(purgedUrls),
    };

    const sig = JSON.stringify({
      e: nextState.employees,
      s: nextState.settings,
      b: nextState.departureBoards,
      r: nextState.records.length,
      dr: nextState.deletedRecordIds.length,
      dp: nextState.deletedPhotoKeys.length,
      u: updatedAt,
    });

    if (sig === _lastMasterSig) return;
    _lastMasterSig = sig;
    _lastAppliedMasterAt = Math.max(_lastAppliedMasterAt, updatedAt || Date.now());

    // Simpan pilihan dropdown karyawan yang sedang aktif agar tidak lompat saat refresh dinamis
    const activeSelects = Array.from(document.querySelectorAll("select")).map((el: any) => ({
      id: el.id,
      val: el.value,
    }));

    const serialized = JSON.stringify(nextState);
    _safeWriteStorage(STORAGE_KEY_PRIMARY, serialized);
    _safeWriteStorage(STORAGE_KEY_MIRROR, serialized);
    if (typeof mirrorToEternalLocalVault === "function") mirrorToEternalLocalVault(nextState);

    if (typeof renderAll === "function") {
      try { renderAll(); } catch (_) {}
    }

    for (const item of activeSelects) {
      if (!item.id || !item.val) continue;
      const el = document.getElementById(item.id) as HTMLSelectElement | null;
      if (el && Array.from(el.options).some((o) => o.value === item.val)) {
        el.value = item.val;
      }
    }
  };

  const _pollDynamicMaster = async (forceFull = false) => {
    if (!navigator.onLine || !getActiveSession()) return;
    try {
      const role = typeof detectActiveAppRole === "function" ? detectActiveAppRole() : "karyawan";
      const sinceParam = forceFull ? 0 : _lastAppliedMasterAt;
      const res = await fetch(`/api/sync?since=${sinceParam}&role=${role}&mode=${role === "karyawan" ? "light" : "full"}&_t=${Date.now()}`);
      const data = await res.json().catch(() => null);
      if (data?.ok && data?.state && !data.unchanged) {
        _applyAdminMasterState(data.state, Number(data.updatedAt || Date.now()));
      }
    } catch (_) {}
  };

  const _checkNewCodingDeployment = async () => {
    if (!navigator.onLine || _reloadingForUpdate) return;
    try {
      const res = await fetch(`/api/version?_t=${Date.now()}`);
      const info = await res.json().catch(() => null);
      if (!info?.ok || !info?.buildId) return;
      if (!_knownBuildId) {
        _knownBuildId = String(info.buildId);
        return;
      }
      if (String(info.buildId) !== _knownBuildId) {
        _reloadingForUpdate = true;
        // Amankan dulu seluruh data lokal sebelum memuat koding baru
        try {
          const st = typeof getState === "function" ? getState() : null;
          if (st && getActiveSession()) {
            const role = typeof detectActiveAppRole === "function" ? detectActiveAppRole() : "karyawan";
            await fetch("/api/sync", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ state: st, role }),
            }).catch(() => {});
          }
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
        } catch (_) {}
        window.location.reload();
      }
    } catch (_) {}
  };

  setTimeout(() => {
    restoreServerSession();
    if (getActiveSession()) _pollDynamicMaster(true);
    _checkNewCodingDeployment();
  }, 300);

  setInterval(() => {
    if (document.visibilityState === "visible" && getActiveSession()) _pollDynamicMaster(false);
  }, 5000);

  setInterval(() => {
    if (document.visibilityState === "visible") _checkNewCodingDeployment();
  }, 15000);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (getActiveSession()) _pollDynamicMaster(false);
      _checkNewCodingDeployment();
    }
  });

  window.addEventListener("online", () => {
    _pollDynamicMaster(true);
    _checkNewCodingDeployment();
  });
}

    try { initMpiScheduleAndQrEngine({ getState, saveState: typeof saveState === "function" ? saveState : undefined, renderAll: typeof renderAll === "function" ? renderAll : undefined, storagePrimaryKey: STORAGE_KEY_PRIMARY, storageMirrorKey: STORAGE_KEY_MIRROR }); } catch (_) {}
    try { initServerV2Guard({ getState, renderAll: typeof renderAll === "function" ? renderAll : undefined, storagePrimaryKey: STORAGE_KEY_PRIMARY, storageMirrorKey: STORAGE_KEY_MIRROR }); } catch (_) {}
    try { initCanonicalUrlAndDynamicSync({ getState, renderAll: typeof renderAll === "function" ? renderAll : undefined, storagePrimaryKey: STORAGE_KEY_PRIMARY, storageMirrorKey: STORAGE_KEY_MIRROR }); } catch (_) {}
    function getDefaultState() {
      return {
        employees: JSON.parse(JSON.stringify(DEFAULT_EMPLOYEES)),
        settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
        records: [],
        lateAlerts: [],
        departureBoards: [],
        departureBoardsUpdatedAt: 0,
        bugLogs: [],
        deletedRecordIds: [],
        deletedLateAlertIds: []
      };
    }

    function pickLongerStr(a: any, b: any) {
      const sa = typeof a === "string" ? a : "";
      const sb = typeof b === "string" ? b : "";
      // foto kosong setelah hapus admin harus menang jika eksplisit ""
      if (b === "" && sa.startsWith("data:")) return "";
      if (a === "" && sb.startsWith("data:")) return sb;
      return sb.length >= sa.length ? (b ?? a) : (a ?? b);
    }

    function mergeRecordPreferPhotos(prev: any, next: any) {
      if (!prev) return next;
      if (!next) return prev;
      const out = { ...prev, ...next };
      // Pertahankan foto lama jika data baru tidak membawa foto (upgrade coding / sync parsial)
      out.photoIn = pickLongerStr(prev.photoIn, next.photoIn);
      out.photoOut = pickLongerStr(prev.photoOut, next.photoOut);
      out.izinPhoto = pickLongerStr(prev.izinPhoto, next.izinPhoto);
      out.authMarkerIn = pickLongerStr(prev.authMarkerIn, next.authMarkerIn);
      out.authMarkerOut = pickLongerStr(prev.authMarkerOut, next.authMarkerOut);
      // Jika admin menghapus foto (flag), hormati
      if (next._photoInDeleted) { out.photoIn = ""; out._photoInDeleted = true; }
      if (next._photoOutDeleted) { out.photoOut = ""; out._photoOutDeleted = true; }
      return out;
    }

    function mergeArrayById(localArr: any[], remoteArr: any[], deletedIds: string[] = []) {
      const deleted = new Set(deletedIds.map(String));
      const map = new Map<string, any>();
      (Array.isArray(localArr) ? localArr : []).forEach((item) => {
        if (item && item.id && !deleted.has(String(item.id))) map.set(String(item.id), item);
      });
      (Array.isArray(remoteArr) ? remoteArr : []).forEach((item) => {
        if (item && item.id && !deleted.has(String(item.id))) {
          const prev = map.get(String(item.id));
          map.set(String(item.id), prev ? mergeRecordPreferPhotos(prev, item) : item);
        }
      });
      return Array.from(map.values());
    }

    function sanitizeState(raw: any) {
      const base = getDefaultState();
      if (!raw || typeof raw !== "object") return base;
      const mergedSettings = Object.assign({}, base.settings, raw.settings || {});
      mergedSettings.lockedCoreSignature = SYSTEM_IMMUTABLE_CORE.engineVersion;
      mergedSettings.systemMasterLock = Boolean(mergedSettings.systemMasterLock);
      mergedSettings.serverSyncCode = SERVER_SYNC_CODE;
      // Logo resmi terkunci — selalu pakai logo resmi kecuali admin sengaja set custom
      if (LOGO_LOCKED && !mergedSettings.customCompanyLogo) {
        mergedSettings.customCompanyLogo = OFFICIAL_COMPANY_LOGO;
        mergedSettings.customCompanyLogoIsPdf = false;
      }

      let employees = Array.isArray(raw.employees) && raw.employees.length > 0
        ? raw.employees.map((e: any) => ({ ...e, isLocked: false }))
        : base.employees;

      // Buang data karyawan usang yang sering tertinggal di HP lama
      const staleNames = ["RIZKY", "RIZKI", "RIZKY PRATAMA"];
      const defaultIds = new Set(DEFAULT_EMPLOYEES.map((e: any) => e.id));
      employees = employees.filter((e: any) => {
        const nm = String(e.name || "").toUpperCase();
        const isStale = staleNames.some((s) => nm.includes(s));
        if (isStale && !defaultIds.has(e.id)) return false;
        return true;
      }).map((e: any) => ({ ...e, isLocked: false }));

      if (!employees.length) employees = base.employees;

      return {
        employees,
        settings: mergedSettings,
        records: Array.isArray(raw.records) ? raw.records : [],
        lateAlerts: (Array.isArray(raw.lateAlerts) ? raw.lateAlerts : []).filter((a: any) => {
          const del = new Set((Array.isArray(raw.deletedLateAlertIds) ? raw.deletedLateAlertIds : []).map(String));
          return a && a.id && !del.has(String(a.id));
        }),
        departureBoards: Array.isArray(raw.departureBoards) ? raw.departureBoards : [],
        departureBoardsUpdatedAt: Number(raw.departureBoardsUpdatedAt) || 0,
        bugLogs: Array.isArray(raw.bugLogs) ? raw.bugLogs : [],
        deletedRecordIds: Array.isArray(raw.deletedRecordIds) ? raw.deletedRecordIds : [],
        deletedLateAlertIds: Array.isArray(raw.deletedLateAlertIds) ? raw.deletedLateAlertIds : []
      };
    }

    
    function wipeLocalVaultKeepSessionOptional() {
      try { localStorage.removeItem(STORAGE_KEY_PRIMARY); } catch (e) {}
      try { localStorage.removeItem(STORAGE_KEY_MIRROR); } catch (e) {}
      try { localStorage.setItem("FAST_ABSENSI_SYNC_CODE", SERVER_SYNC_CODE); } catch (e) {}
      _memoryState = null;
    }

    /** Migrasi ringan: JANGAN hapus data lokal/cloud. Hanya selaraskan kode sync. */
    function migrateLocalStateIfNeeded() {
      try {
        const seenCode = localStorage.getItem("FAST_ABSENSI_SYNC_CODE") || "";
        const st = getState();
        if (seenCode !== SERVER_SYNC_CODE) {
          try { localStorage.setItem("FAST_ABSENSI_SYNC_CODE", SERVER_SYNC_CODE); } catch (e) {}
        }
        if (st && st.settings) {
          if (st.settings.serverSyncCode !== SERVER_SYNC_CODE) {
            st.settings.serverSyncCode = SERVER_SYNC_CODE;
          }
          // Jangan overwrite employees/records. Jangan wipe vault. Jangan push default kosong.
        }
      } catch (e) {}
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

    function getSyncEndpointUrl(_stateObj: any) {
      // Semua perangkat memakai endpoint Cloudflare Pages yang sama.
      // Endpoint ini tersambung langsung ke database utama Turso.
      return "/api/sync";
    }

    function updateRealtimeBadge(online: boolean, label?: string) {
      const text = label || (online ? "● TURSO SYNC AKTIF" : "● GAGAL SINKRON");
      ["realtime-sync-indicator", "emp-realtime-sync-indicator"].forEach((elId) => {
        const el = document.getElementById(elId);
        if (!el) return;
        el.textContent = text;
        el.className = online
          ? "px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-black"
          : "px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[9px] font-black";
      });
      ["admin-sync-status-banner", "emp-sync-status-banner"].forEach((id) => {
        const banner = document.getElementById(id);
        if (!banner) return;
        if (online) {
          banner.classList.add("hidden");
        } else {
          banner.classList.remove("hidden");
          banner.textContent = "⚠️ Sinkron Turso sementara gagal. Mencoba ulang otomatis… Data lokal tetap aman.";
        }
      });
    }

    let _cloudPushTimer: any = null;
    
    // ========== ImageKit (foto cloud) + Resend (email error) ==========
    const IMAGEKIT_CONFIG = {
      enabled: true,
      // Diisi lewat env/public settings admin (Cloudflare env → NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT)
      urlEndpoint: (typeof process !== "undefined" && (process as any).env && (process as any).env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT) || "",
      publicKey: (typeof process !== "undefined" && (process as any).env && (process as any).env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY) || ""
    };

    async function uploadPhotoToImageKit(dataUrl: string, fileName: string) {
      if (!dataUrl || !String(dataUrl).startsWith("data:")) return { ok: false, url: dataUrl };
      const optimized = dataUrl.startsWith("data:image/")
        ? await compressImageDataUrlFast(dataUrl)
        : dataUrl;
      try {
        const res = await fetch("/api/imagekit/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dataUrl: optimized, fileName })
        });
        const json = await res.json();
        if (json && json.ok && json.url) return { ok: true, url: json.url, fileId: json.fileId };
      } catch (e) {}
      return { ok: false, url: optimized };
    }

    async function deleteImageKitFile(fileId: string) {
      if (!fileId) return;
      if ((window as any).purgePhotoPermanently) { await (window as any).purgePhotoPermanently({ fileId }); return; }
      await fetch("/api/photo-purge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileId }) }).catch(() => {});
      return;
      if (!fileId) return;
      try {
        await fetch("/api/imagekit/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileId })
        });
      } catch (e) {}
    }

    async function reportErrorToAdmin(subject: string, errorCode: string, detail: string, fixHint: string) {
      try {
        await fetch("/api/resend/error", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: "muhammadfaisal250497@gmail.com",
            subject: `[FastAbsensi] ${subject}`,
            errorCode,
            detail,
            fixHint,
            appVersion: APP_VERSION,
            syncCode: SERVER_SYNC_CODE,
            at: new Date().toISOString()
          })
        });
      } catch (e) {}
    }

    w.reportErrorToAdmin = reportErrorToAdmin;

    async function pushStateToCloud(stateObj: any, forceReplace = false) {
      if (!getActiveSession()) return false;
      const syncUrl = getSyncEndpointUrl(stateObj);
      if (_isPushing) {
        clearTimeout(_cloudPushTimer);
        _cloudPushTimer = setTimeout(() => { pushStateToCloud(stateObj, forceReplace); }, 200);
        return false;
      }
      // Lindungi database Turso: jangan kirim state kosong/default yang akan menimpa data penuh.
      try {
        const empN = Array.isArray(stateObj?.employees) ? stateObj.employees.length : 0;
        const recN = Array.isArray(stateObj?.records) ? stateObj.records.length : 0;
        if (empN === 0 && recN === 0 && !forceReplace) {
          console.warn("pushStateToCloud dibatalkan: state lokal kosong (melindungi data Turso).");
          return false;
        }
      } catch (e) {}
      _isPushing = true;
      let lastErr: any = null;
      try {
        for (let attempt = 1; attempt <= 6; attempt++) {
          try {
            const res = await fetch(syncUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
              body: JSON.stringify({
                state: {
                  ...stateObj,
                  settings: {
                    ...(stateObj?.settings || {}),
                    customCompanyLogo: stateObj?.settings?.customCompanyLogo === OFFICIAL_COMPANY_LOGO ? "" : (stateObj?.settings?.customCompanyLogo || "")
                  }
                },
                forceReplace: !!forceReplace
              })
            });
            const data = await res.json().catch(() => null);
            if (res.status === 401) {
              setActiveSession(null);
              renderAll();
              return;
            }
            if (!res.ok || !data || data.ok !== true) {
              throw new Error(data?.error || `HTTP ${res.status}: Turso POST gagal`);
            }
            const baseState = (data.state && typeof data.state === "object") ? data.state : stateObj;
            const synced = sanitizeState(baseState);
            if (_lastLocalBoardMutationAt > (synced.departureBoardsUpdatedAt || 0)) {
              synced.departureBoards = stateObj.departureBoards;
              synced.departureBoardsUpdatedAt = _lastLocalBoardMutationAt;
            }
            // Paksa cooldown 0
            if (synced.settings) synced.settings.cooldownHours = 0;
            _memoryState = synced;
            const s = JSON.stringify(synced);
            try { localStorage.setItem(STORAGE_KEY_PRIMARY, s); } catch (e) {}
            try { localStorage.setItem(STORAGE_KEY_MIRROR, s); } catch (e) {}
            saveToIndexedDbVault(synced);
            broadcastStateInstant(synced);
            updateRealtimeBadge(true, "● TURSO SYNC AKTIF");
            return true;
          } catch (e) {
            lastErr = e;
            await new Promise((r) => setTimeout(r, 300 * attempt));
          }
        }
        console.error("Turso sync POST failed:", lastErr);
        updateRealtimeBadge(false);
        return false;
      } finally {
        _isPushing = false;
      }
    }

    async function pullStateFromCloud() {
      if (_isPulling || !getActiveSession()) return;
      const st = getState();
      const syncUrl = getSyncEndpointUrl(st);
      _isPulling = true;
      try {
        let data: any = null;
        let lastErr: any = null;
        for (let attempt = 1; attempt <= 5; attempt++) {
          try {
            const res = await fetch(`${syncUrl}?t=${Date.now()}&v=1`, {
              
              headers: { "Cache-Control": "no-cache" }
            });
            data = await res.json().catch(() => null);
            if (res.status === 401) {
              setActiveSession(null);
              renderAll();
              return;
            }
            if (!res.ok || !data || data.ok !== true) {
              throw new Error(data?.error || `HTTP ${res.status}: gagal membaca Turso`);
            }
            lastErr = null;
            break;
          } catch (e) {
            lastErr = e;
            data = null;
            await new Promise((r) => setTimeout(r, 400 * attempt));
          }
        }
        if (lastErr || !data) {
          throw lastErr || new Error("gagal membaca Turso");
        }

        
    // Pelindung 1 Pintu: Jika Turso belum berisi data namun lokal punya data, langsung dorong ke Turso
    if (data && (!data.state || !Array.isArray(data.state.records) || data.state.records.length === 0)) {
      const localCheck = getState();
      if ((localCheck.records && localCheck.records.length > 0) || (localCheck.employees && localCheck.employees.length > 0)) {
        saveState(localCheck, true, false, true);
        updateRealtimeBadge(true);
        return;
      }
    }

        if (data.state && typeof data.state === "object") {
          const remote = sanitizeState(data.state);
          const useLocalBoards = _lastLocalBoardMutationAt > remote.departureBoardsUpdatedAt;
          const authoritativeBoards = useLocalBoards ? st.departureBoards : remote.departureBoards;
          const authoritativeBoardsTs = useLocalBoards ? _lastLocalBoardMutationAt : remote.departureBoardsUpdatedAt;

          // Daftar karyawan dari server Admin menjadi sumber utama.
          const authoritativeEmployees =
            Array.isArray(remote.employees) && remote.employees.length > 0
              ? remote.employees
              : st.employees;

          const mergedSettings = Object.assign({}, remote.settings || {}, {
            systemMasterLock: Boolean(remote.settings?.systemMasterLock ?? st.settings?.systemMasterLock),
            serverSyncCode: SERVER_SYNC_CODE,
            lockedCoreSignature: SYSTEM_IMMUTABLE_CORE.engineVersion,
            cooldownHours: 0
          });

          const merged = sanitizeState({
            employees: authoritativeEmployees,
            settings: mergedSettings,
            records: mergeArrayById(st.records, remote.records, [
              ...((st as any).deletedRecordIds || []),
              ...((remote as any).deletedRecordIds || [])
            ]),
            lateAlerts: mergeArrayById(
              st.lateAlerts,
              remote.lateAlerts,
              [
                ...((st as any).deletedLateAlertIds || []),
                ...((remote as any).deletedLateAlertIds || [])
              ]
            ),
            departureBoards: authoritativeBoards,
            departureBoardsUpdatedAt: authoritativeBoardsTs,
            bugLogs: mergeArrayById(st.bugLogs, remote.bugLogs),
            deletedRecordIds: Array.from(new Set([
              ...((st as any).deletedRecordIds || []),
              ...((remote as any).deletedRecordIds || [])
            ])),
            deletedLateAlertIds: Array.from(new Set([
              ...((st as any).deletedLateAlertIds || []),
              ...((remote as any).deletedLateAlertIds || [])
            ]))
          });

          // Status kunci HP disimpan di Turso agar Admin dapat membuka kunci dari perangkat lain.
          if (remote.settings?.employeeDeviceLock === true) {
            try { localStorage.setItem("FAST_ABSENSI_KIOSK_EMP_LOCK", "1"); } catch (e) {}
            try { w.switchLoginTab?.("employee"); } catch (e) {}
          } else {
            try { localStorage.removeItem("FAST_ABSENSI_KIOSK_EMP_LOCK"); } catch (e) {}
          }

          const beforeStr = JSON.stringify(_memoryState);
          const afterStr = JSON.stringify(merged);
          updateRealtimeBadge(true);

          if (beforeStr !== afterStr) {
            _memoryState = merged;
            try { localStorage.setItem(STORAGE_KEY_PRIMARY, afterStr); } catch (e) {}
            try { localStorage.setItem(STORAGE_KEY_MIRROR, afterStr); } catch (e) {}
            try { localStorage.setItem("FAST_ABSENSI_SYNC_CODE", SERVER_SYNC_CODE); } catch (e) {}
            saveToIndexedDbVault(merged);

            try {
              const sess = getActiveSession();
              if (sess && sess.role === "employee") {
                const still = (merged.employees || []).some((e: any) => e.id === sess.empId);
                if (!still) {
                  setActiveSession(null);
                  showToast("Data karyawan diperbarui dari server. Silakan login ulang dengan ID/PIN terbaru.", "info");
                }
              }
            } catch (e) {}

            renderAll();
          }

          // Kirim catatan lokal yang belum ada di Turso, agar absensi yang dibuat saat offline
          // ikut masuk ke server tanpa mengganti seluruh database.
          const remoteRecords = Array.isArray(remote.records) ? remote.records : [];
          const localRecords = Array.isArray(st.records) ? st.records : [];
          const hasLocalOnlyRecords = localRecords.some((localRecord: any) =>
            !remoteRecords.some((remoteRecord: any) =>
              (localRecord?.id && remoteRecord?.id && String(localRecord.id) === String(remoteRecord.id)) ||
              JSON.stringify(localRecord) === JSON.stringify(remoteRecord)
            )
          );
          if (hasLocalOnlyRecords) {
            await pushStateToCloud(merged, false);
          }
        } else if ((st.records && st.records.length > 0) || (st.employees && st.employees.length > 0)) {
          // Turso masih kosong: seed dari lokal HANYA jika lokal punya data nyata.
          await pushStateToCloud(st, false);
        } else {
          // Lokal & cloud kosong → jangan tulis apa pun
          updateRealtimeBadge(true);
        }
      } catch (e) {
        console.error("Turso sync GET failed:", e);
        updateRealtimeBadge(false);
      } finally {
        _isPulling = false;
      }
    }

    function saveState(nextState: any, syncIdb = true, forceReplace = false, immediatePush = false) {
      const clean = sanitizeState(nextState);
      _memoryState = clean;
      const serialized = JSON.stringify(clean);
      try { localStorage.setItem(STORAGE_KEY_PRIMARY, serialized); try { localStorage.setItem(ETERNAL_VAULT_STORAGE_KEY, serialized); } catch (_) {} } catch (e) {}
      try { localStorage.setItem(STORAGE_KEY_MIRROR, serialized); } catch (e) {}
      if (syncIdb) saveToIndexedDbVault(clean);
      broadcastStateInstant(clean);
      clearTimeout(_cloudPushTimer);
      if (immediatePush) {
        pushStateToCloud(clean, forceReplace);
      } else {
        _cloudPushTimer = setTimeout(() => { pushStateToCloud(clean, forceReplace); }, 120);
      }
    }
    // Hook opsional untuk modul hukuman/patroli agar bisa nudge cloud push
    (window as any).__mfrPushCloud = function() {
      try {
        const st = _memoryState;
        if (st) pushStateToCloud(st, false);
      } catch (e) {}
    };


    function getActiveSession() {
      return _memorySession;
    }

    function setActiveSession(sess: any) {
      const wasAuthenticated = Boolean(_memorySession);
      _memorySession = sess || null;
      try {
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
      } catch (e) {}
      if (wasAuthenticated !== Boolean(_memorySession)) {
        window.dispatchEvent(new CustomEvent("mfr:session-updated", { detail: Boolean(_memorySession) }));
      }
    }

    async function restoreServerSession() {
      try {
        const response = await fetch("/api/auth/session", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.authenticated || !result.user) {
          setActiveSession(null);
          renderAll();
          return;
        }

        setActiveSession({ ...result.user, loginAt: Date.now() });
        renderAll();
      } catch (error) {
        console.error("Pemulihan sesi server gagal:", error);
        setActiveSession(null);
        renderAll();
      }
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
        // Android Chrome / HP: request fullscreen agar bilah URL tersembunyi
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen({ navigationUI: "hide" } as any);
        } else if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
        } else if (docEl.msRequestFullscreen) {
          await docEl.msRequestFullscreen();
        } else {
          if (!silent) showToast("Browser ini tidak mendukung Full Screen API. Tambahkan ke layar utama (PWA).", "info");
          return false;
        }
        updateDeviceAndFullscreenBadges();
        return true;
      } catch (e) {
        if (!silent) {
          showToast("Ketuk ⛶ Full Screen lalu izinkan. Di Android Chrome, bilah URL bisa tetap muncul sebentar.", "info");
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
        showToast(`Akses ditolak (${actionLabel}): hanya Admin yang bisa mengubah data.`, "error");
        return false;
      }
      if (getState().settings?.systemMasterLock) {
        showToast(`Sistem terkunci. Admin harus membuka kunci sebelum ${actionLabel.toLowerCase()}.`, "warning");
        return false;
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

    
    // ===== HELPER: status absensi hari ini + kontrol tombol + banner update =====
    function getEmployeeTodayAttendanceState(empId: string) {
      const st = getState();
      const todayKey = getTodayDateKey();
      const deleted = new Set(st.deletedRecordIds || []);
      const rec = (st.records || []).find((r: any) => {
        if (r.empId !== empId || r.dateKey !== todayKey) return false;
        if (deleted.has(r.id)) return false;
        const stt = String(r.status || "").toUpperCase();
        if (stt.includes("IZIN") || stt === "SAKIT" || stt === "CUTI" || stt === "ALPHA") return false;
        return true;
      });

      const hasIn = !!(rec && rec.timeIn && String(rec.timeIn) !== "-");
      const hasOut = !!(rec && rec.timeOut && String(rec.timeOut) !== "-");

      // Cooldown dinonaktifkan permanen — absen kembali normal (hanya cek hasIn/hasOut)
      return {
        rec,
        hasIn,
        hasOut,
        canMasuk: !hasIn,
        canKeluar: hasIn && !hasOut,
        cooldownActive: false,
        cooldownLeftMin: 0
      };
    }

    let _absenBtnTimer: any = null;
    function startAbsenButtonWatcher() {
      try { if (_absenBtnTimer) clearInterval(_absenBtnTimer); } catch (e) {}
      _absenBtnTimer = setInterval(() => {
        try { updateEmployeeAbsenButtons(); updateAdminAbsenButtons(); } catch (e) {}
      }, 10000);
    }

    function setAbsenBtnOff(btn: HTMLButtonElement | null, label: string) {
      if (!btn) return;
      btn.disabled = true;
      btn.classList.add("opacity-40", "pointer-events-none", "grayscale");
      btn.classList.remove("bg-emerald-600", "hover:bg-emerald-500", "bg-rose-600", "hover:bg-rose-500");
      btn.textContent = label;
    }
    function setAbsenBtnOn(btn: HTMLButtonElement | null, label: string, kind: "in" | "out") {
      if (!btn) return;
      btn.disabled = false;
      btn.classList.remove("opacity-40", "pointer-events-none", "grayscale");
      if (kind === "in") {
        btn.classList.add("bg-emerald-600", "hover:bg-emerald-500");
        btn.classList.remove("bg-rose-600", "hover:bg-rose-500");
      } else {
        btn.classList.add("bg-rose-600", "hover:bg-rose-500");
        btn.classList.remove("bg-emerald-600", "hover:bg-emerald-500");
      }
      btn.textContent = label;
    }

    function updateEmployeeAbsenButtons() {
      const sess = getActiveSession();
      if (!sess || sess.role !== "employee") {
        updateAdminAbsenButtons();
        return;
      }
      const state = getEmployeeTodayAttendanceState(sess.empId);
      const btnIn = document.getElementById("btn-emp-absen-masuk") as HTMLButtonElement | null;
      const btnOut = document.getElementById("btn-emp-absen-keluar") as HTMLButtonElement | null;
      const info = document.getElementById("emp-absen-cooldown-info");

      // Cooldown dihapus — absen normal berdasarkan status hari ini saja
      if (btnIn) {
        if (!state.canMasuk) setAbsenBtnOff(btnIn, "SUDAH ABSEN MASUK");
        else setAbsenBtnOn(btnIn, "ABSEN MASUK", "in");
      }
      if (btnOut) {
        if (state.hasOut) setAbsenBtnOff(btnOut, "SUDAH ABSEN KELUAR");
        else if (!state.hasIn) setAbsenBtnOff(btnOut, "ABSEN KELUAR");
        else setAbsenBtnOn(btnOut, "ABSEN KELUAR", "out");
      }
      if (info) {
        if (state.hasOut) {
          info.textContent = `✓ Siklus hari ini selesai (MASUK+KELUAR). Tombol aktif lagi besok atau jika admin hapus data.`;
          info.className = "text-[11px] text-emerald-300 font-semibold";
        } else if (state.hasIn && !state.hasOut) {
          info.textContent = `✓ Sudah absen MASUK. Silakan absen KELUAR kapan saja.`;
          info.className = "text-[11px] text-amber-200 font-semibold";
        } else {
          info.textContent = `Siap absen masuk. Tidak ada cooldown — absen bebas setelah status hari ini.`;
          info.className = "text-[11px] text-zinc-400";
        }
      }
    }

    function updateAdminAbsenButtons() {
      const sel = document.getElementById("admin-quick-emp-select") as HTMLSelectElement | null;
      const empId = sel?.value || "";
      const btnIn = document.getElementById("btn-admin-absen-masuk") as HTMLButtonElement | null;
      const btnOut = document.getElementById("btn-admin-absen-keluar") as HTMLButtonElement | null;
      if (!btnIn && !btnOut) return;
      if (!empId) {
        if (btnIn) setAbsenBtnOn(btnIn, "ABSEN MASUK", "in");
        if (btnOut) setAbsenBtnOn(btnOut, "ABSEN KELUAR", "out");
        return;
      }
      const state = getEmployeeTodayAttendanceState(empId);
      if (btnIn) {
        if (!state.canMasuk) setAbsenBtnOff(btnIn, "SUDAH ABSEN MASUK");
        else setAbsenBtnOn(btnIn, "ABSEN MASUK", "in");
      }
      if (btnOut) {
        if (state.hasOut) setAbsenBtnOff(btnOut, "SUDAH ABSEN KELUAR");
        else if (!state.hasIn) setAbsenBtnOff(btnOut, "ABSEN KELUAR");
        else setAbsenBtnOn(btnOut, "ABSEN KELUAR", "out");
      }
    }

    function isSensitiveUpdateNote(note: string) {
      const s = String(note || "").toLowerCase();
      return (
        s.includes("pin admin") ||
        s.includes("pin ") ||
        s.includes("password") ||
        s.includes("token") ||
        s.includes("secret") ||
        s.includes("auth token") ||
        s.includes("turso") ||
        s.includes("database_url") ||
        s.includes("credential")
      );
    }

    function showAppUpdateBanners() {
      try {
        const seen = localStorage.getItem("FAST_ABSENSI_SEEN_VERSION") || "";
        const latest = SYSTEM_CHANGELOG[0];
        const adminBanner = document.getElementById("system-update-banner");
        const empBanner = document.getElementById("emp-system-update-banner");
        const loginBanner = document.getElementById("login-system-update-banner");
        // Login page: tidak pernah tampilkan detail changelog
        if (loginBanner) loginBanner.classList.add("hidden");

        if (!latest || seen === latest.version || seen === APP_VERSION) {
          adminBanner?.classList.add("hidden");
          empBanner?.classList.add("hidden");
          return;
        }

        // --- ADMIN: detail non-sensitif + tombol Install/Update ---
        if (adminBanner) {
          adminBanner.classList.remove("hidden");
          const notesEl = adminBanner.querySelector("[data-update-notes]") as HTMLElement | null;
          if (notesEl) {
            const safeNotes = (latest.notes || []).filter((n: string) => !isSensitiveUpdateNote(n));
            const notesHtml = safeNotes.map((n: string) => `• ${escapeHtml(n)}`).join("<br/>");
            notesEl.innerHTML = `<b>${escapeHtml(latest.version)}</b> (${escapeHtml(latest.date)})<br/>${notesHtml || "Pembaruan sistem tersedia."}`;
          }
        }

        // --- KARYAWAN: hanya pemberitahuan generik + Install/Update (tanpa detail sensitif) ---
        if (empBanner) {
          empBanner.classList.remove("hidden");
          const notesEl = empBanner.querySelector("[data-update-notes]") as HTMLElement | null;
          if (notesEl) {
            notesEl.innerHTML = `Versi baru aplikasi tersedia. Ketuk <b>Install / Update</b> untuk memasang pembaruan dan menyelaraskan data dengan server.`;
          }
        }
      } catch (e) {}
    }

    w.dismissAppUpdateBanner = () => {
      localStorage.setItem("FAST_ABSENSI_SEEN_VERSION", APP_VERSION);
      document.getElementById("system-update-banner")?.classList.add("hidden");
      document.getElementById("emp-system-update-banner")?.classList.add("hidden");
      document.getElementById("login-system-update-banner")?.classList.add("hidden");
    };

    /** Install/Update: bersihkan cache lokal ringan + hard reload agar kode & data server terbaru */
    w.installAppUpdate = async () => {
      try {
        showToast("Memasang pembaruan...", "info");
        localStorage.setItem("FAST_ABSENSI_SEEN_VERSION", APP_VERSION);
        localStorage.setItem("FAST_ABSENSI_SYNC_CODE", SERVER_SYNC_CODE);
        // Tarik state cloud terbaru sebelum reload
        try { await pullStateFromCloud().then(() => migrateLegacyPhotosAndVaultToTurso()); } catch (e) {}
        try {
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
        } catch (e) {}
        // Hard reload (bypass cache)
        const url = new URL(window.location.href);
        url.searchParams.set("v", APP_VERSION.replace(/[^0-9]/g, ""));
        url.searchParams.set("_", String(Date.now()));
        window.location.replace(url.toString());
      } catch (e) {
        try { window.location.reload(); } catch (err) {}
      }
    };


    // Tombol "Hapus Data Server Lama & Kode Baru" HANYA untuk Admin setelah login PIN.
    // Tidak pernah menghapus data/foto secara otomatis — hanya admin yang bisa hapus manual.
    w.forceUpgradeToNewServer = async () => {
      try {
        const sess = getActiveSession?.();
        if (!sess || sess.role !== "admin") {
          showToast("Akses ditolak. Hanya Admin setelah login PIN yang bisa melakukan ini.", "error");
          return;
        }
        if (!confirm("Terbitkan kode server baru? Data & foto LAMA TIDAK akan dihapus. Lanjutkan?")) return;
        showToast("Menyelaraskan dari database Turso (tanpa menghapus data lama)...", "info");
        await pullStateFromCloud();
        updateRealtimeBadge(true);
        showToast("Kode server diselaraskan. Semua data & foto lama tetap aman.", "success");
        renderAll();
      } catch (e) {
        updateRealtimeBadge(false);
        showToast("Sync Turso gagal. Data lokal tetap aman.", "error");
      }
    };

    (window as any).__updateAdminAbsenButtons = updateAdminAbsenButtons;
    (window as any).__updateEmployeeAbsenButtons = updateEmployeeAbsenButtons;

    w.openAttendanceCamera = (mode: string) => {
      w.primeSpeechEngine();
      const sess = getActiveSession();
      if (!sess || sess.role !== "employee") return;
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === sess.empId);
      if (!emp) return;

      const att = getEmployeeTodayAttendanceState(emp.id);
      // Cooldown dihapus permanen
      if (mode === "MASUK" && !att.canMasuk) {
        showToast("Anda sudah absen MASUK hari ini. Tombol aktif lagi jika admin menghapus data atau hari berganti.", "warning");
        return;
      }
      if (mode === "KELUAR" && !att.canKeluar) {
        showToast(
          att.hasOut
            ? "Anda sudah absen KELUAR hari ini."
            : "Absen MASUK dulu sebelum absen KELUAR.",
          "warning"
        );
        return;
      }

      const shiftDef = getEmployeeTodayShift(emp, new Date());
      _pendingAttendanceContext = {
        mode,
        empId: emp.id,
        empName: emp.name,
        shiftCode: shiftDef.code,
        byAdmin: false
      };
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
      const att = getEmployeeTodayAttendanceState(emp.id);
      // Cooldown dihapus permanen
      if (mode === "MASUK" && !att.canMasuk) {
        showToast("Karyawan sudah Absen MASUK hari ini. Hapus data absen untuk buka lagi.", "warning");
        updateAdminAbsenButtons();
        return;
      }
      if (mode === "KELUAR" && !att.canKeluar) {
        showToast(att.hasOut ? "Sudah Absen KELUAR." : "Belum Absen MASUK.", "warning");
        updateAdminAbsenButtons();
        return;
      }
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
      let photoDataUrl = await buildGpsMapPhotoDataUrl(video, _pendingAttendanceContext, authMarker);
      // Upload ke ImageKit agar foto tidak hilang saat update coding (fallback: dataUrl lokal)
      try {
        const fn = `absen_${_pendingAttendanceContext.empId}_${_pendingAttendanceContext.mode}_${Date.now()}.jpg`;
        const up = await uploadPhotoToImageKit(photoDataUrl, fn);
        if (up.ok && up.url) photoDataUrl = up.url;
      } catch (e) {}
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

      const finalizeIzinSubmit = async (photoDataUrl: string) => {
        let storedPhoto = photoDataUrl;
        if (photoDataUrl) {
          const optimized = photoDataUrl.startsWith("data:image/")
            ? await compressImageDataUrlFast(photoDataUrl)
            : photoDataUrl;
          const uploaded = await uploadPhotoToImageKit(
            optimized,
            `izin_${emp.id}_${todayKey}_${Date.now()}.${file?.type === "application/pdf" ? "pdf" : "jpg"}`,
          );
          if (uploaded.ok) {
            storedPhoto = uploaded.url;
          } else if (optimized.length <= 480000) {
            storedPhoto = optimized;
            showToast("ImageKit belum tersambung; bukti kecil disimpan sementara dan akan tersinkron.", "warning");
          } else {
            showToast("Bukti terlalu besar untuk disimpan lokal. Periksa koneksi penyimpanan foto lalu coba lagi.", "error");
            return;
          }
        }
        st.records.unshift({
          id: `REC-${emp.id}-${todayKey}-${Date.now()}`, empId: emp.id, empName: emp.name, dateKey: todayKey,
          dayName: getFullDayNameFromKey(todayKey), shiftCode: shiftDef.code, timeIn: formatTimeColon(new Date()),
          timeOut: "-", lateMinutes: 0, status: "IZIN", modeLabel: `IZIN: ${note}`,
          izinNote: note, izinAdminNote: "", izinPhoto: storedPhoto || "",
          izinPhotoFileId: "",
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
        reader.onload = () => { void finalizeIzinSubmit(String(reader.result || "")); };
        reader.readAsDataURL(file);
      } else {
        void finalizeIzinSubmit("");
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
          : `<img loading="lazy" decoding="async" src="${reader.result}" class="mt-1 max-h-28 rounded-xl border border-amber-400/30 object-contain" alt="Preview lampiran" />`;
      };
      reader.readAsDataURL(file);
    };

    w.submitIzinProofPhoto = async () => {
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
      reader.onload = async () => {
        const dataUrl = String(reader.result || "");
        const optimized = dataUrl.startsWith("data:image/")
          ? await compressImageDataUrlFast(dataUrl)
          : dataUrl;
        const uploaded = await uploadPhotoToImageKit(
          optimized,
          `izin_${sess.empId}_${Date.now()}.${file.type === "application/pdf" ? "pdf" : "jpg"}`,
        );
        if (!uploaded.ok && optimized.length > 480000) {
          showToast("Penyimpanan foto tidak tersedia. Bukti belum dikirim; coba lagi setelah koneksi pulih.", "error");
          return;
        }
        pending.izinPhoto = uploaded.ok ? uploaded.url : optimized;
        pending.izinPhotoFileId = uploaded.fileId || "";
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
      const deleted = new Set(st.deletedRecordIds || []);
      let rec = st.records.find(
        (r: any) => r.empId === emp.id && r.dateKey === todayKey && !deleted.has(r.id)
      );

      if (mode === "MASUK") {
        if (rec && rec.timeIn && String(rec.timeIn) !== "-") {
          showToast("Absen MASUK hari ini sudah tercatat.", "warning");
          renderAll();
          updateEmployeeAbsenButtons();
          return;
        }
        const shiftStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), shiftDef.startHour, 0, 0);
        let refStart = shiftStart;
        if (shiftDef.code === "M" && now.getHours() < 12) {
          refStart = new Date(shiftStart.getTime() - 24 * 3600 * 1000);
          refStart.setHours(23, 0, 0, 0);
        }
        const diffMins = Math.floor((now.getTime() - refStart.getTime()) / 60000);
        const tolerance = Number(st.settings.lateToleranceMinutes) || 15;
        const isLate = shiftDef.code !== "OFF" && diffMins > tolerance;
        const lateMinutes = isLate ? Math.max(0, diffMins) : 0;

        if (!rec) {
          rec = {
            id: `REC-${emp.id}-${todayKey}`,
            empId: emp.id,
            empName: emp.name,
            dateKey: todayKey,
            dayName: getFullDayNameFromKey(todayKey),
            shiftCode: shiftDef.code,
            timeIn: timeStr,
            timeOut: "-",
            lateMinutes,
            status: isLate ? "TELAT" : "HADIR",
            modeLabel: captureMethod,
            lat: _currentGps.lat,
            lng: _currentGps.lng,
            address: _currentGps.address,
            accuracy: _currentGps.accuracy,
            altitude: _currentGps.altitude,
            photoIn: photoDataUrl || "",
            photoOut: "",
            authMarkerIn: authMarker || "",
            authMarkerOut: ""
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
          if (!Array.isArray(st.lateAlerts)) st.lateAlerts = [];
          if (!Array.isArray(st.deletedLateAlertIds)) st.deletedLateAlertIds = [];
          const delSet = new Set(st.deletedLateAlertIds.map(String));
          // Satu notifikasi per karyawan per hari — hindari spam & data dobel
          const existsToday = st.lateAlerts.some(
            (a: any) => a && a.empId === emp.id && a.dateKey === todayKey && !delSet.has(String(a.id))
          );
          if (!existsToday) {
            st.lateAlerts.unshift({
              id: `LATE-${emp.id}-${todayKey}`,
              recId: rec.id,
              empId: emp.id,
              empName: emp.name,
              dateKey: todayKey,
              timeIn: timeStr,
              lateMinutes
            });
          } else {
            // Perbarui menit telat pada entri yang sama
            st.lateAlerts = st.lateAlerts.map((a: any) => {
              if (a && a.empId === emp.id && a.dateKey === todayKey && !delSet.has(String(a.id))) {
                return { ...a, timeIn: timeStr, lateMinutes, recId: rec.id };
              }
              return a;
            });
          }
        }
        saveState(st, true, false, true);
        w.speakAttendanceVoice("MASUK", shiftDef.code, isLate);
        const cdH = Number(st.settings?.cooldownHours) || 0;
        showToast(
          isLate
            ? `Terlambat (${lateMinutes} mnt). Foto tersimpan & sync. Tombol terkunci cooldown.`
            : `Absen Masuk OK (${timeStr}). Foto tersimpan. Tombol terkunci` + (cdH > 0 ? ` cooldown ${cdH} jam` : ""),
          isLate ? "warning" : "success"
        );
        try { updateEmployeeAbsenButtons(); updateAdminAbsenButtons(); } catch (e) {}
      } else if (mode === "KELUAR") {
        if (!rec || !rec.timeIn || String(rec.timeIn) === "-") {
          showToast("Belum ada Absen MASUK hari ini. Absen masuk dulu.", "warning");
          renderAll();
          updateEmployeeAbsenButtons(); updateAdminAbsenButtons();
          return;
        }
        if (rec.timeOut && String(rec.timeOut) !== "-") {
          showToast("Absen KELUAR hari ini sudah tercatat.", "warning");
          renderAll();
          updateEmployeeAbsenButtons(); updateAdminAbsenButtons();
          return;
        }
        rec.timeOut = timeStr;
        rec.modeLabel = captureMethod;
        rec.lat = _currentGps.lat;
        rec.lng = _currentGps.lng;
        rec.address = _currentGps.address;
        if (photoDataUrl) rec.photoOut = photoDataUrl;
        if (authMarker) rec.authMarkerOut = authMarker;
        saveState(st, true, false, true);
        w.speakAttendanceVoice("KELUAR", shiftDef.code, false);
        showToast(`Absen Keluar OK (${timeStr}). Foto tersimpan. Tombol KELUAR OFF · sync admin`, "success");
      }
      renderAll();
      updateEmployeeAbsenButtons();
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

    
    function buildEmployeeLoginQrPayload(emp: any) {
      // Format dinamis mengikuti ID & PIN terbaru dari server admin
      const id = w.cleanUserIdValue(emp.id || "");
      const pin = w.cleanPinValue(emp.pin || "");
      return `FASTABSENSI|v1|${id}|${pin}|${SERVER_SYNC_CODE}`;
    }

    w.focusEmployeeInlineEdit = (empId: string) => {
      const nameInp = document.getElementById(`edit-emp-name-${empId}`) as HTMLInputElement | null;
      if (nameInp) {
        nameInp.focus();
        nameInp.select();
      }
      showToast("Silakan ubah data, lalu tekan Simpan.", "info");
    };

    w.showEmployeeLoginQr = (empId: string) => {
      const st = getState();
      const emp = st.employees.find((e: any) => e.id === empId);
      if (!emp) return;
      const payload = buildEmployeeLoginQrPayload(emp);
      const url = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=8&data=${encodeURIComponent(payload)}`;
      const modal = document.getElementById("modal-login-qr");
      const img = document.getElementById("login-qr-image") as HTMLImageElement | null;
      const meta = document.getElementById("login-qr-meta");
      const raw = document.getElementById("login-qr-raw");
      if (img) img.src = url;
      if (meta) meta.textContent = `${emp.name} • ${emp.id} • PIN ${emp.pin}`;
      if (raw) raw.textContent = payload;
      if (modal) {
        modal.classList.remove("hidden");
        modal.classList.add("flex");
      }
    };

    w.closeLoginQrModal = () => {
      const modal = document.getElementById("modal-login-qr");
      if (modal) {
        modal.classList.add("hidden");
        modal.classList.remove("flex");
      }
    };

    w.loginWithQrPayload = async (raw: string) => {
      try { await pullStateFromCloud(); } catch (e) {}
      const textIn = String(raw || "").trim();
      if (!textIn) {
        showToast("Kode QR kosong.", "warning");
        return;
      }
      // Format: FASTABSENSI|v1|ID|PIN|SYNC_CODE
      const parts = textIn.split("|");
      let id = "";
      let pin = "";
      if (parts.length >= 4 && parts[0] === "FASTABSENSI") {
        id = w.cleanUserIdValue(parts[2]);
        pin = w.cleanPinValue(parts[3]);
        const code = parts[4] || "";
        if (code && code !== SERVER_SYNC_CODE) {
          showToast(`Kode server QR berbeda (${code}). Data akan diselaraskan otomatis dari Turso.`, "warning");
        }
      } else {
        // fallback: coba JSON
        try {
          const j = JSON.parse(textIn);
          id = w.cleanUserIdValue(j.id || j.empId || "");
          pin = w.cleanPinValue(j.pin || "");
        } catch (e) {
          showToast("Format QR tidak dikenali. Gunakan QR Login dari Admin.", "error");
          return;
        }
      }
      const idInput = document.getElementById("emp-login-id") as HTMLInputElement | null;
      const pinInput = document.getElementById("emp-login-pin") as HTMLInputElement | null;
      if (idInput) idInput.value = id;
      if (pinInput) pinInput.value = pin;
      // Jalankan login yang sama dengan form
      await w.handleEmployeeLogin({ preventDefault() {} });
    };

    let _qrScanStream: MediaStream | null = null;
    let _qrScanTimer: any = null;

    w.openQrLoginScanner = async () => {
      w.switchLoginTab("employee");
      const modal = document.getElementById("modal-qr-scan");
      const video = document.getElementById("qr-scan-video") as HTMLVideoElement | null;
      const status = document.getElementById("qr-scan-status");
      if (modal) {
        modal.classList.remove("hidden");
        modal.classList.add("flex");
      }
      if (status) status.textContent = "Menyalakan kamera...";
      try {
        _qrScanStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false
        });
        if (video) {
          video.srcObject = _qrScanStream;
          await video.play();
        }
        if (status) status.textContent = "Arahkan kamera ke QR Login karyawan";
        const BD = (window as any).BarcodeDetector;
        if (typeof BD === "function") {
          const detector = new BD({ formats: ["qr_code"] });
          const tick = async () => {
            if (!video || video.readyState < 2) return;
            try {
              const codes = await detector.detect(video);
              if (codes && codes[0] && codes[0].rawValue) {
                w.closeQrLoginScanner();
                await w.loginWithQrPayload(codes[0].rawValue);
              }
            } catch (e) {}
          };
          _qrScanTimer = setInterval(tick, 700);
        } else if (status) {
          status.textContent = "Perangkat tidak support scan otomatis. Tempel teks QR di kolom bawah, atau ketik ID+PIN.";
        }
      } catch (err) {
        if (status) status.textContent = "Kamera tidak tersedia. Tempel payload QR manual di kolom bawah.";
      }
    };

    w.closeQrLoginScanner = () => {
      try {
        if (_qrScanTimer) clearInterval(_qrScanTimer);
        _qrScanTimer = null;
        if (_qrScanStream) _qrScanStream.getTracks().forEach((t) => t.stop());
        _qrScanStream = null;
      } catch (e) {}
      const modal = document.getElementById("modal-qr-scan");
      if (modal) {
        modal.classList.add("hidden");
        modal.classList.remove("flex");
      }
    };

    w.submitManualQrPayload = async () => {
      const inp = document.getElementById("qr-manual-payload") as HTMLInputElement | null;
      await w.loginWithQrPayload(inp?.value || "");
    };

        // forceUpgrade wipe DIHAPUS permanen — jangan pernah hapus data Turso dari client



    w.handleEmployeeLogin = async (ev: any) => {
      if (ev) ev.preventDefault();
      w.primeSpeechEngine();
      try { w.requestWindowsFullscreen(true); } catch (e) {}

      const idInput = document.getElementById("emp-login-id") as HTMLInputElement | null;
      const pinInput = document.getElementById("emp-login-pin") as HTMLInputElement | null;
      const identity = String(idInput?.value || "").trim();
      const pin = w.cleanPinValue(pinInput?.value || "");
      if (!identity || !pin) {
        showToast("Isi ID/Nama dan PIN terlebih dahulu.", "warning");
        return;
      }

      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: "employee", identity, pin }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.ok || !result.user) {
          showToast(result?.error || "Login karyawan gagal.", "error");
          return;
        }

        const emp = result.user;
        setActiveSession({ ...emp, loginAt: Date.now() });
        showToast(`Selamat datang, ${emp.empName} — Server Karyawan aktif.`, "success");
        try { (window as any).playLoginSuccessVideo?.(); } catch (e) {}
        renderAll();
        updateEmployeeAbsenButtons();
        w.refreshGpsPosition(false);
      } catch (error) {
        console.error("Login karyawan gagal menghubungi server:", error);
        showToast("Server login tidak dapat dihubungi. Periksa koneksi lalu coba lagi.", "error");
      }
    };

    // ========== ANIMASI VIDEO SELAMAT DATANG SETELAH LOGIN KARYAWAN ==========
    w.playLoginSuccessVideo = function() {
      const modal = document.getElementById("login-success-video-modal");
      const video = document.getElementById("login-success-video") as HTMLVideoElement | null;
      if (!modal || !video) return;
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      video.currentTime = 0;
      video.muted = false;
      video.volume = 1;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Jika autoplay dengan suara diblokir, coba muted dulu lalu unmute
          video.muted = true;
          video.play().then(() => {
            setTimeout(() => { video.muted = false; }, 100);
          }).catch(() => {});
        });
      }
      video.onended = () => {
        w.closeLoginSuccessVideo();
      };
    };

    w.closeLoginSuccessVideo = function() {
      const modal = document.getElementById("login-success-video-modal");
      const video = document.getElementById("login-success-video") as HTMLVideoElement | null;
      if (video) {
        video.pause();
        video.currentTime = 0;
      }
      if (modal) {
        modal.classList.add("hidden");
        modal.classList.remove("flex");
      }
    };

    w.handleAdminLogin = async (ev: any) => {
      if (ev) ev.preventDefault();
      w.primeSpeechEngine();
      try { w.requestWindowsFullscreen(true); } catch (e) {}
      const pinInput = document.getElementById("admin-login-pin") as HTMLInputElement | null;
      const pin = String(pinInput?.value || "").trim();
      if (!pin) {
        showToast("Masukkan PIN Admin.", "warning");
        return;
      }

      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: "admin", pin }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.ok || !result.user) {
          showToast(result?.error || "Login Admin gagal.", "error");
          return;
        }

        setActiveSession({ ...result.user, loginAt: Date.now() });
        showToast("Login Admin berhasil.", "success");
        renderAll();
        w.refreshGpsPosition(false);
      } catch (error) {
        console.error("Login Admin gagal menghubungi server:", error);
        showToast("Server login tidak dapat dihubungi. Periksa koneksi lalu coba lagi.", "error");
      }
    };

    w.logoutUser = async () => {
      w.closeCameraModal();
      let logoutSucceeded = false;
      try {
        const response = await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        logoutSucceeded = true;
      } catch (error) {
        console.error("Logout server gagal:", error);
      }
      setActiveSession(null);
      showToast(
        logoutSucceeded
          ? "Anda telah keluar dari server."
          : "Sesi lokal ditutup, tetapi logout server gagal. Hubungkan perangkat ke internet lalu coba lagi.",
        logoutSucceeded ? "info" : "error",
      );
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
      const sess = getActiveSession();
      if (!sess || sess.role !== "admin") {
        showToast("Akses ditolak: hanya Admin yang dapat membuka atau mengunci sistem.", "error");
        return;
      }
      const st = getState();
      st.settings.systemMasterLock = !Boolean(st.settings.systemMasterLock);
      saveState(st, true, true, true);
      renderAll();
      showToast(
        st.settings.systemMasterLock ? "Sistem dikunci. Edit data dinonaktifkan." : "Sistem dibuka. Admin dapat mengedit data.",
        "success",
      );
    }

    w.copyProductionUrl = () => {
      const url = window.location.origin + "/";
      try {
        navigator.clipboard?.writeText(url);
        showToast("Alamat server disalin ke clipboard.", "success");
      } catch (e) {
        showToast("Tidak dapat menyalin alamat server.", "error");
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
            : `<img loading="lazy" decoding="async" src="${board.dataUrl}" alt="${escapeHtml(board.title)}" class="w-full rounded-2xl border border-amber-400/40 shadow-xl" />`}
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
      const cooldown = 0; // Cooldown permanen dinonaktifkan
      const tolerance = Number((document.getElementById("set-late-tolerance") as HTMLInputElement | null)?.value || 15);
      const hourly = Number((document.getElementById("set-hourly-rate") as HTMLInputElement | null)?.value || 0);
      const email = (document.getElementById("set-admin-email") as HTMLInputElement | null)?.value.trim() || "";
      if (radius >= 10) st.settings.gpsRadiusMeters = radius;
      st.settings.cooldownHours = 0;
      if (tolerance >= 0) st.settings.lateToleranceMinutes = tolerance;
      if (hourly >= 0) st.settings.hourlyRate = hourly;
      if (email) st.settings.adminEmail = email;
      saveState(st, true, true, true);
      showToast("✓ Semua Pengaturan Server & Radius GPS berhasil dikunci.", "success");
      renderAll();
    };

    w.changeAdminPin = async () => {
      if (!requireAdminPrivilege("Ganti PIN Admin")) return;
      const currentPinEl = document.getElementById("admin-pin-current") as HTMLInputElement | null;
      const newPinEl = document.getElementById("admin-pin-new") as HTMLInputElement | null;
      const confirmPinEl = document.getElementById("admin-pin-confirm") as HTMLInputElement | null;
      const currentPin = String(currentPinEl?.value || "").trim();
      const newPin = String(newPinEl?.value || "").trim();
      const confirmPin = String(confirmPinEl?.value || "").trim();

      if (!currentPin || newPin.length < 16 || newPin.length > 64) {
        showToast("PIN saat ini wajib diisi; PIN baru harus 16–64 karakter.", "warning");
        return;
      }
      if (newPin !== confirmPin) {
        showToast("Konfirmasi PIN baru tidak cocok.", "warning");
        return;
      }

      try {
        const response = await fetch("/api/auth/admin-pin", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currentPin, newPin }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.ok) {
          showToast(result?.error || "PIN Admin gagal diperbarui.", "error");
          return;
        }
        if (currentPinEl) currentPinEl.value = "";
        if (newPinEl) newPinEl.value = "";
        if (confirmPinEl) confirmPinEl.value = "";
        showToast("PIN Admin berhasil diperbarui dan tersimpan di server.", "success");
      } catch (error) {
        console.error("Perubahan PIN Admin gagal menghubungi server:", error);
        showToast("Server tidak dapat dihubungi. PIN belum diubah.", "error");
      }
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
        id, pin, name, wa, qrEnabled: false, isLocked: false,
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

    w.toggleAdminEmployeeListLock = () => {
      if (!requireAdminPrivilege("Buka/Tutup Daftar Karyawan")) return;
      employeeListUnlocked = !employeeListUnlocked;
      renderAll();
      showToast(employeeListUnlocked ? "Daftar karyawan dibuka untuk Admin." : "Daftar karyawan dikunci.", "info");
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
      /* kunci akun dinonaktifkan */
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
      const id = String(alertId || "");
      if (!id) return;
      if (!Array.isArray(st.deletedLateAlertIds)) st.deletedLateAlertIds = [];
      if (!st.deletedLateAlertIds.includes(id)) st.deletedLateAlertIds.push(id);
      // Batasi tombstone agar tidak membesarkan state (max 500 id terakhir)
      if (st.deletedLateAlertIds.length > 500) {
        st.deletedLateAlertIds = st.deletedLateAlertIds.slice(-500);
      }
      st.lateAlerts = (st.lateAlerts || []).filter((a: any) => String(a.id) !== id);
      // forceReplace + immediate push agar Turso tidak mengembalikan data terhapus
      saveState(st, true, true, true);
      renderAll();
      showToast("Notifikasi telat dihapus permanen (tidak akan kembali dari server).", "success");
    };

    w.clearAllLateAlertsPermanent = () => {
      if (!requireAdminPrivilege("Hapus Semua Notifikasi Telat")) return;
      if (!confirm("Hapus SEMUA riwayat keterlambatan secara PERMANEN dari server? Tindakan ini tidak bisa dibatalkan otomatis.")) return;
      const st = getState();
      if (!Array.isArray(st.deletedLateAlertIds)) st.deletedLateAlertIds = [];
      (st.lateAlerts || []).forEach((a: any) => {
        const id = String(a?.id || "");
        if (id && !st.deletedLateAlertIds.includes(id)) st.deletedLateAlertIds.push(id);
      });
      if (st.deletedLateAlertIds.length > 500) {
        st.deletedLateAlertIds = st.deletedLateAlertIds.slice(-500);
      }
      st.lateAlerts = [];
      saveState(st, true, true, true);
      renderAll();
      showToast("Semua notifikasi keterlambatan dihapus permanen dari server.", "success");
    };

    w.runGrokAssistCommand = async (preset?: string) => { void preset; return; 
      if (!requireAdminPrivilege("Grok Assist")) return;
      const inputEl = document.getElementById("grok-assist-input") as HTMLTextAreaElement | null;
      const logEl = document.getElementById("grok-assist-log");
      const cmdRaw = String(preset || inputEl?.value || "").trim();
      const cmd = cmdRaw.toLowerCase().replace(/\s+/g, " ");
      const log = (msg: string) => {
        if (logEl) {
          const ts = new Date().toLocaleTimeString("id-ID");
          logEl.textContent = `[${ts}] ${msg}\n` + (logEl.textContent || "");
        }
        try { showToast(msg.replace(/\n/g, " ").slice(0, 140), "info"); } catch (e) {}
      };
      if (!cmd) {
        log("Ketik perintah natural, contoh: \"cek error\", \"sync server\", \"hapus semua telat\", \"monitor bug\".");
        return;
      }
      try {
        const hist = JSON.parse(localStorage.getItem("GROK_ASSIST_HISTORY") || "[]");
        if (cmdRaw && hist[0] !== cmdRaw) {
          hist.unshift(cmdRaw);
          localStorage.setItem("GROK_ASSIST_HISTORY", JSON.stringify(hist.slice(0, 40)));
        }
      } catch (e) {}

      // Parser dinamis: kenali sinonim bahasa natural
      const has = (...keys: string[]) => keys.some((k) => cmd.includes(k));
      const st = getState();

      // MONITOR / ERROR / BUG
      if (has("monitor", "pantau", "error", "bug", "gagal sinkron", "gagal sync", "masalah")) {
        const bugs = (st.bugLogs || []).slice(0, 8);
        const bugLines = bugs.length
          ? bugs.map((b: any, i: number) => `${i+1}. ${b?.message || b?.error || JSON.stringify(b).slice(0, 80)}`).join("\n")
          : "(log bug kosong)";
        let syncHint = "unknown";
        try {
          const r = await fetch("/api/sync?t=" + Date.now(), {});
          const j = await r.json().catch(() => null);
          syncHint = j?.ok ? "TURSO OK" : ("TURSO ERROR: " + (j?.error || r.status));
        } catch (e: any) {
          syncHint = "TURSO fetch gagal: " + String(e?.message || e);
        }
        log(
          `MONITOR GROK FULL\n` +
          `versi=${APP_VERSION} · kode=${SERVER_SYNC_CODE}\n` +
          `sync=${syncHint}\n` +
          `karyawan=${(st.employees||[]).length} · absensi=${(st.records||[]).length} · telat=${(st.lateAlerts||[]).length} · bug=${(st.bugLogs||[]).length}\n` +
          `tombstone_telat=${(st.deletedLateAlertIds||[]).length}\n` +
          `--- log bug ---\n${bugLines}`
        );
        return;
      }

      if (has("diagnosa", "status", "cek data", "kondisi")) {
        log(
          `DIAGNOSA · v=${APP_VERSION}\n` +
          `karyawan=${(st.employees||[]).length} · records=${(st.records||[]).length} · telat=${(st.lateAlerts||[]).length}\n` +
          `cooldown=${st.settings?.cooldownHours}j · radius=${st.settings?.gpsRadiusMeters}m`
        );
        return;
      }

      if (has("daftar karyawan", "list karyawan", "nama karyawan")) {
        const lines = (st.employees || []).map((e: any, i: number) => `${i+1}. ${e.name} | ${e.id} | PIN ${e.pin}`).join("\n");
        log(lines || "Belum ada karyawan.");
        return;
      }

      if (has("sync", "turso", "sinkron")) {
        log("Menjalankan sync Turso...");
        try {
          await pullStateFromCloud();
          await pushStateToCloud(getState(), false);
          updateRealtimeBadge(true);
          log("Sync Turso berhasil. Data aman.");
        } catch (e: any) {
          updateRealtimeBadge(false);
          log("Sync gagal: " + String(e?.message || e));
        }
        return;
      }

      if (has("buka kunci", "unlock")) {
        (st.employees || []).forEach((e: any) => { e.isLocked = false; });
        st.settings.systemMasterLock = false;
        saveState(st, true, true, true);
        renderAll();
        log("Semua kunci dibuka.");
        return;
      }

      if (has("hapus semua telat", "clear late") || (has("hapus") && has("telat"))) {
        if (!confirm("IZIN ADMIN: Hapus SEMUA notifikasi telat permanen?")) {
          log("Dibatalkan admin.");
          return;
        }
        w.clearAllLateAlertsPermanent?.();
        log("Semua telat dihapus permanen.");
        return;
      }

      if (has("hapus bug", "clear bug", "bersihkan bug")) {
        if (!confirm("IZIN ADMIN: Hapus log bug?")) { log("Dibatalkan."); return; }
        st.bugLogs = [];
        saveState(st, true, true, true);
        renderAll();
        log("Log bug dibersihkan.");
        return;
      }

      if (has("cooldown 0", "reset cooldown") || (has("cooldown") && has("0"))) {
        if (!confirm("Set cooldown = 0 jam?")) { log("Dibatalkan."); return; }
        st.settings.cooldownHours = 0;
        saveState(st, true, true, true);
        try { updateAdminAbsenButtons(); updateEmployeeAbsenButtons(); } catch (e) {}
        renderAll();
        log("Cooldown = 0 jam.");
        return;
      }

      const mSet = cmd.match(/set cooldown\s*(\d+)/) || cmd.match(/cooldown\s*(\d+)\s*jam/);
      if (mSet) {
        const n = parseInt(mSet[1], 10);
        if (!confirm(`Set cooldown = ${n} jam?`)) { log("Dibatalkan."); return; }
        st.settings.cooldownHours = n;
        saveState(st, true, true, true);
        try { updateAdminAbsenButtons(); updateEmployeeAbsenButtons(); } catch (e) {}
        renderAll();
        log(`Cooldown = ${n} jam.`);
        return;
      }

      if (has("fullscreen", "layar penuh", "full screen")) {
        await w.requestWindowsFullscreen(false);
        log("Permintaan Full Screen dikirim (sembunyikan bilah URL jika browser mengizinkan).");
        return;
      }

      log(
        "Perintah belum dikenali. Coba ketik natural:\n" +
        "• cek error / monitor bug / diagnosa\n" +
        "• sync turso / sinkron\n" +
        "• hapus semua telat / hapus bug\n" +
        "• buka kunci / cooldown 0 / set cooldown 7\n" +
        "• daftar karyawan / fullscreen"
      );
    };

    /** Keyboard panel Grok: edit / hapus teks perintah & log */
    w.grokAssistEditInput = () => {
      if (!requireAdminPrivilege("Grok Assist Edit")) return;
      const inputEl = document.getElementById("grok-assist-input") as HTMLTextAreaElement | null;
      if (!inputEl) return;
      inputEl.readOnly = false;
      inputEl.focus();
      const len = inputEl.value.length;
      try { inputEl.setSelectionRange(len, len); } catch (e) {}
      showToast("Mode EDIT aktif — ketik di kotak perintah.", "info");
    };

    w.grokAssistClearInput = () => {
      if (!requireAdminPrivilege("Grok Assist Hapus Teks")) return;
      const inputEl = document.getElementById("grok-assist-input") as HTMLTextAreaElement | null;
      if (inputEl) inputEl.value = "";
      showToast("Kotak perintah dikosongkan.", "info");
    };

    w.grokAssistDeleteInput = () => {
      if (!requireAdminPrivilege("Grok Assist Hapus Teks")) return;
      const inputEl = document.getElementById("grok-assist-input") as HTMLTextAreaElement | null;
      if (!inputEl) return;
      // Hapus seleksi atau seluruh teks
      const start = inputEl.selectionStart ?? 0;
      const end = inputEl.selectionEnd ?? 0;
      if (start !== end) {
        const v = inputEl.value;
        inputEl.value = v.slice(0, start) + v.slice(end);
        inputEl.focus();
        try { inputEl.setSelectionRange(start, start); } catch (e) {}
        showToast("Teks terpilih dihapus.", "info");
      } else {
        if (!inputEl.value) return;
        if (!confirm("Hapus seluruh teks di kotak perintah?")) return;
        inputEl.value = "";
        showToast("Seluruh teks perintah dihapus.", "info");
      }
    };

    w.grokAssistClearLog = () => {
      if (!requireAdminPrivilege("Grok Assist Hapus Log")) return;
      const logEl = document.getElementById("grok-assist-log");
      if (logEl) logEl.textContent = "Log dibersihkan. Siap menerima perintah admin.";
      showToast("Log Grok dibersihkan.", "info");
    };

    w.grokAssistLoadLastCommand = () => {
      if (!requireAdminPrivilege("Grok Assist Edit")) return;
      try {
        const hist = JSON.parse(localStorage.getItem("GROK_ASSIST_HISTORY") || "[]");
        const inputEl = document.getElementById("grok-assist-input") as HTMLTextAreaElement | null;
        if (inputEl && hist[0]) {
          inputEl.value = hist[0];
          inputEl.focus();
          showToast("Perintah terakhir dimuat ke kotak teks (siap diedit).", "success");
        } else {
          showToast("Belum ada riwayat perintah.", "warning");
        }
      } catch (e) {
        showToast("Gagal memuat riwayat.", "error");
      }
    };

    w.grokAssistCopyLog = async () => {
      const logEl = document.getElementById("grok-assist-log");
      const t = logEl?.textContent || "";
      try {
        await navigator.clipboard.writeText(t);
        showToast("Log disalin ke clipboard.", "success");
      } catch (e) {
        showToast("Gagal menyalin log.", "error");
      }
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
          ${imgUrl ? `<img loading="lazy" decoding="async" src="${imgUrl}" alt="Foto Absensi" class="w-full rounded-2xl border border-amber-400/40 shadow-lg" />` : `<div class="p-6 text-center text-xs text-zinc-400 bg-zinc-950 rounded-2xl">Tidak ada lampiran foto pada sesi ini.</div>`}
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
          rec.photoOut = ""; rec._photoOutDeleted = true;
          rec.authMarkerOut = "";
        } else {
          rec.photoIn = ""; rec._photoInDeleted = true;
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
      const rec = st.records.find((r: any) => r.id === recId);
      // Tandai ID yang dihapus agar notifikasi & suara di server karyawan tidak muncul lagi
      if (!st.deletedRecordIds) st.deletedRecordIds = [];
      if (rec && !st.deletedRecordIds.includes(recId)) st.deletedRecordIds.push(recId);
      // Bersihkan kunci notifikasi suara agar tidak terulang
      try {
        ["IZIN_DISETUJUI", "IZIN_DITOLAK", "IZIN"].forEach((stt) => {
          sessionStorage.removeItem(`IZIN_NOTIFIED_${recId}_${stt}`);
        });
      } catch (e) {}
      // Hentikan suara yang sedang berjalan agar notifikasi langsung diam
      try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch (e) {}
      st.records = st.records.filter((r: any) => r.id !== recId);
      const removedLate = (st.lateAlerts || []).filter((a: any) => a.recId === recId);
      if (!st.deletedLateAlertIds) st.deletedLateAlertIds = [];
      removedLate.forEach((a: any) => {
        if (a?.id && !st.deletedLateAlertIds.includes(a.id)) st.deletedLateAlertIds.push(a.id);
      });
      st.lateAlerts = (st.lateAlerts || []).filter((a: any) => a.recId !== recId);
      saveState(st, true, true, true);
      try { pushStateToCloud(st, true); } catch (e) {}
      renderAll();
      updateEmployeeAbsenButtons();
      updateAdminAbsenButtons();
      showToast("Data dihapus permanen. Notifikasi & tombol absen ikut reset.", "info");
    };

    w.deleteSelectedRecords = () => {
      if (!requireAdminPrivilege("Hapus Data Terpilih")) return;
      const cbs = document.querySelectorAll(".rec-select-cb:checked");
      if (!cbs.length) { showToast("Centang dulu data yang ingin dihapus.", "warning"); return; }
      const st = getState();
      if (!st.deletedRecordIds) st.deletedRecordIds = [];
      const ids: string[] = [];
      cbs.forEach((cb: any) => { if (cb.dataset.recId) ids.push(cb.dataset.recId); });
      ids.forEach((id) => {
        if (!st.deletedRecordIds.includes(id)) st.deletedRecordIds.push(id);
        try { ["IZIN_DISETUJUI","IZIN_DITOLAK","IZIN"].forEach((stt) => sessionStorage.removeItem(`IZIN_NOTIFIED_${id}_${stt}`)); } catch (e) {}
      });
      st.records = st.records.filter((r: any) => !ids.includes(r.id));
      const removedLate = (st.lateAlerts || []).filter((a: any) => ids.includes(a.recId));
      if (!st.deletedLateAlertIds) st.deletedLateAlertIds = [];
      removedLate.forEach((a: any) => {
        if (a?.id && !st.deletedLateAlertIds.includes(a.id)) st.deletedLateAlertIds.push(a.id);
      });
      st.lateAlerts = (st.lateAlerts || []).filter((a: any) => !ids.includes(a.recId));
      saveState(st, true, true, true);
      try { pushStateToCloud(st, true); } catch (e) {}
      renderAll();
      updateEmployeeAbsenButtons();
      updateAdminAbsenButtons();
      showToast(`✓ ${ids.length} data terpilih dihapus permanen. Notifikasi & tombol ikut bersih.`, "info");
    };

    w.toggleSelectAllRecords = () => {
      const master = document.getElementById("rec-select-all") as HTMLInputElement | null;
      const checked = !!master?.checked;
      document.querySelectorAll(".rec-select-cb").forEach((cb: any) => { cb.checked = checked; });
    };

    w.filterPhotoGallery = (mode: string) => {
      (window as any)._photoFilterMode = mode;
      renderAll();
    };

    w.deleteSelectedPhotos = () => {
      if (!requireAdminPrivilege("Hapus Foto")) return;
      const cbs = document.querySelectorAll(".photo-select-cb:checked");
      if (!cbs.length) { showToast("Centang foto yang ingin dihapus.", "warning"); return; }
      const st = getState();
      cbs.forEach((cb: any) => {
        const recId = cb.dataset.recId;
        const side = cb.dataset.side;
        const rec = st.records.find((r: any) => r.id === recId);
        if (rec) {
          if (side === "in") { rec.photoIn = ""; rec._photoInDeleted = true; }
          if (side === "out") { rec.photoOut = ""; rec._photoOutDeleted = true; }
          if (side === "izin") rec.izinPhoto = "";
        }
      });
      saveState(st, true, true, true);
      renderAll();
      showToast("Foto terpilih dihapus.", "info");
    };

    w.downloadSelectedPhotos = () => {
      const cbs = document.querySelectorAll(".photo-select-cb:checked");
      if (!cbs.length) { showToast("Centang foto yang ingin diunduh.", "warning"); return; }
      let count = 0;
      cbs.forEach((cb: any) => {
        const src = cb.dataset.src;
        if (src && src.length > 20) {
          const a = document.createElement("a");
          a.href = src;
          a.download = `Foto_${cb.dataset.side || "absen"}_${Date.now()}.jpg`;
          a.click();
          count++;
        }
      });
      showToast(`✓ ${count} foto diunduh.`, "success");
    };

    w.resetRankingPeriod = () => {
      if (!requireAdminPrivilege("Reset Penilaian")) return;
      const st = getState();
      st.rankingResetAt = Date.now();
      saveState(st, true, true, true);
      renderAll();
      showToast("Periode penilaian direset. Hitung ulang dari hari ini.", "info");
    };

    function computeEmployeeRanking(st: any) {
      const now = Date.now();
      const resetAt = st.rankingResetAt || (now - 30 * 24 * 3600 * 1000);
      const days30 = 30 * 24 * 3600 * 1000;
      if (now - resetAt > days30) st.rankingResetAt = now;
      const cutoff = st.rankingResetAt || (now - days30);
      const scores: Record<string, { name: string; onTime: number; late: number; total: number }> = {};
      (st.records || []).forEach((r: any) => {
        const recTime = new Date(r.dateKey).getTime();
        if (recTime < cutoff) return;
        const stt = String(r.status || "").toUpperCase();
        if (stt === "IZIN" || stt.includes("IZIN") || stt === "SAKIT" || stt === "CUTI") return;
        if (!scores[r.empId]) scores[r.empId] = { name: r.empName, onTime: 0, late: 0, total: 0 };
        scores[r.empId].total++;
        if (stt === "TELAT" || (r.lateMinutes || 0) > 0) scores[r.empId].late++;
        else scores[r.empId].onTime++;
      });
      return Object.entries(scores)
        .map(([id, s]) => ({ id, ...s, score: s.total ? Math.round((s.onTime / s.total) * 100) : 0 }))
        .sort((a, b) => b.score - a.score);
    }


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
      const st = getState();
      const empFilter = (document.getElementById("report-filter-emp") as HTMLSelectElement | null)?.value || "ALL";
      const selectedEmp = st.employees.find((e: any) => e.id === empFilter);
      const periodEl = document.getElementById("report-filter-period") as HTMLSelectElement | null;
      const periodLabel = periodEl?.options[periodEl.selectedIndex]?.text || "Harian";
      const hourlyRate = Number(st.settings.hourlyRate) || 0;

      const photoCell = (dataUrl: string, label: string) => {
        if (!dataUrl || dataUrl.length < 20) return `<td style="text-align:center;color:#94a3b8;font-size:11px;">-</td>`;
        const isPdf = String(dataUrl).startsWith("data:application/pdf");
        if (isPdf) return `<td style="text-align:center;font-size:10px;color:#0a1f4d;">PDF</td>`;
        return `<td style="text-align:center;padding:4px;"><img loading="lazy" decoding="async" src="${dataUrl}" style="width:48px;height:48px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0;" alt="${label}" /></td>`;
      };

      const tableRows = rows.map((r: any) => {
        const pay = computeSalaryBreakdown(r, hourlyRate);
        const stt = String(r.status || "").toUpperCase();
        const isLate = stt === "TELAT";
        const isIzin = stt.includes("IZIN") || stt === "SAKIT" || stt === "CUTI";
        const latePhoto = isLate && r.photoIn ? r.photoIn : "";
        const izinPhoto = isIzin ? (r.izinPhoto || r.photoIn || "") : "";
        return `<tr>
          <td style="padding:6px 8px;border:1px solid #e2e8f0;font-size:12px;">${formatShortDateSlash(r.dateKey)}</td>
          <td style="padding:6px 8px;border:1px solid #e2e8f0;font-size:12px;">${escapeHtml(r.dayName || "-")}</td>
          <td style="padding:6px 8px;border:1px solid #e2e8f0;font-size:12px;font-weight:700;">${escapeHtml(r.empName)}</td>
          <td style="padding:6px 8px;border:1px solid #e2e8f0;font-size:11px;font-family:monospace;">${escapeHtml(r.timeIn || "-")}</td>
          <td style="padding:6px 8px;border:1px solid #e2e8f0;font-size:11px;font-family:monospace;">${escapeHtml(r.timeOut || "-")}</td>
          <td style="padding:6px 8px;border:1px solid #e2e8f0;font-size:12px;">${pay.paidText}</td>
          <td style="padding:6px 8px;border:1px solid #e2e8f0;font-size:12px;">${pay.regularText}</td>
          <td style="padding:6px 8px;border:1px solid #e2e8f0;font-size:12px;color:#dc2626;">${r.lateMinutes || 0}m</td>
          <td style="padding:6px 8px;border:1px solid #e2e8f0;font-size:12px;font-weight:700;">${escapeHtml(stt)}</td>
          ${photoCell(r.photoIn, "Masuk")}
          ${photoCell(r.photoOut, "Keluar")}
          ${photoCell(latePhoto, "Telat")}
          ${photoCell(izinPhoto, "Izin")}
        </tr>`;
      }).join("");

      const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Timesheet MURINDA</title>
<style>
  body{font-family:Arial,sans-serif;margin:0;padding:16px;background:#fff;}
  .header{background:#0a1f4d;color:#fff;padding:16px 20px;display:flex;align-items:center;gap:16px;border-radius:8px 8px 0 0;}
  .header img{height:56px;object-fit:contain;}
  .header h1{margin:0;font-size:18px;}
  .header p{margin:4px 0 0;font-size:12px;color:#cbd5e1;}
  .info{background:#f1f5f9;padding:8px 16px;font-size:12px;color:#0f172a;}
  table{width:100%;border-collapse:collapse;margin-top:0;}
  th{background:#0a1f4d;color:#fff;padding:8px;font-size:11px;text-align:left;border:1px solid #0a1f4d;}
  tr:nth-child(even){background:#f8fafc;}
  .footer{background:#0a1f4d;color:#eab308;padding:8px 16px;font-size:11px;border-radius:0 0 8px 8px;}
</style></head>
<body>
  <div class="header">
    <img loading="lazy" decoding="async" src="${MURINDA_LOGO_DATAURL}" alt="MURINDA" />
    <div>
      <h1>Timesheet Absensi Security Dormitory Batang</h1>
      <p>Periode: ${periodLabel} &nbsp;•&nbsp; Anggota: ${selectedEmp ? escapeHtml(selectedEmp.name) : "Semua"} &nbsp;•&nbsp; Kode: ${selectedEmp ? escapeHtml(selectedEmp.id) : "ALL"}</p>
    </div>
  </div>
  <div class="info">Dicetak: ${formatFullIndoDate(new Date())} ${formatClockWib(new Date())}</div>
  <table>
    <thead>
      <tr>
        <th>TANGGAL</th><th>HARI</th><th>ANGGOTA</th><th>JAM MASUK</th><th>KELUAR</th>
        <th>JAM GAJI</th><th>JAM REG</th><th>TELAT</th><th>STATUS</th>
        <th>FOTO MASUK</th><th>FOTO KELUAR</th><th>FOTO TELAT</th><th>FOTO IZIN/CUTI</th>
      </tr>
    </thead>
    <tbody>${tableRows || `<tr><td colspan="13" style="padding:20px;text-align:center;color:#94a3b8;">Belum ada data</td></tr>`}</tbody>
  </table>
  <div class="footer">Fast Absensi Pro - MFR {authenticator} · Data sesuai filter aktif · Foto masuk/keluar/telat/izin tertampil otomatis</div>
</body></html>`;

      if (format === "csv") {
        const header = ["TANGGAL","HARI","ANGGOTA","KODE","JAM MASUK","KELUAR","JAM GAJI","JAM REG","TELAT","STATUS","FOTO MASUK","FOTO KELUAR","FOTO TELAT","FOTO IZIN"];
        const lines = [header.join(","), ...rows.map((r: any) => {
          const pay = computeSalaryBreakdown(r, hourlyRate);
          const stt = String(r.status || "").toUpperCase();
          const hasIn = r.photoIn && r.photoIn.length > 20 ? "ADA" : "-";
          const hasOut = r.photoOut && r.photoOut.length > 20 ? "ADA" : "-";
          const hasLate = (stt === "TELAT" && r.photoIn) ? "ADA" : "-";
          const hasIzin = (stt.includes("IZIN") || stt === "SAKIT" || stt === "CUTI") && (r.izinPhoto || r.photoIn) ? "ADA" : "-";
          return [formatShortDateSlash(r.dateKey), r.dayName, `"${r.empName}"`, r.empId, r.timeIn, r.timeOut, pay.paidText, pay.regularText, `${r.lateMinutes || 0}m`, stt, hasIn, hasOut, hasLate, hasIzin].join(",");
        })];
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" }));
        a.download = `Timesheet_MURINDA_${getTodayDateKey()}.csv`;
        a.click();
        showToast("✓ CSV rapi diunduh (kolom foto: ADA/-).", "success");
        return;
      }

      const ext = format === "pdf" ? "html" : "xls";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8;" }));
      a.download = `Timesheet_MURINDA_${getTodayDateKey()}.${ext}`;
      a.click();
      if (format === "pdf") {
        showToast("✓ File HTML diunduh. Buka di browser → Print → Save as PDF (foto sudah tertampil).", "success");
      } else {
        showToast("✓ Excel diunduh. Buka di Excel — foto & kolom sudah rapi, siap kirim.", "success");
      }
    };

    w.previewReportAsImage = async () => {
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

      // Top header bar (navy matching logo)
      c.fillStyle = "#0a1f4d";
      c.fillRect(0, 0, canvas.width, 110);
      // Gold accent line
      c.fillStyle = "#eab308";
      c.fillRect(0, 110, canvas.width, 4);

      // Draw original MURINDA logo image (locked, not redrawn)
      const logoImg = new Image();
      logoImg.src = MURINDA_LOGO_DATAURL;
      await new Promise<void>((resolve) => {
        if (logoImg.complete) resolve();
        else { logoImg.onload = () => resolve(); logoImg.onerror = () => resolve(); }
      });
      if (logoImg.width) {
        const logoW = 320;
        const logoH = Math.round(logoW * (logoImg.height / logoImg.width));
        c.drawImage(logoImg, 24, 14, logoW, logoH);
      }

      // Title on the right of logo
      c.fillStyle = "#ffffff";
      c.font = "bold 20px Arial, sans-serif";
      c.fillText("Timesheet Absensi Security Dormitory Batang", 370, 48);
      c.font = "13px Arial, sans-serif";
      c.fillStyle = "#cbd5e1";
      c.fillText(`Periode: ${periodLabel}  •  Anggota: ${selectedEmp ? selectedEmp.name : "Semua"}  •  Kode: ${selectedEmp ? selectedEmp.id : "ALL"}`, 370, 74);

      // Info strip
      c.fillStyle = "#f1f5f9";
      c.fillRect(0, 105, canvas.width, 36);
      c.fillStyle = "#0f172a";
      c.font = "bold 12px Arial, sans-serif";
      c.fillText(`Dicetak: ${formatFullIndoDate(new Date())}  ${formatClockWib(new Date())}`, 30, 128);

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
      c.fillText("Fast Absensi Pro - MFR {authenticator} · Data sesuai filter aktif · Foto masuk/keluar/telat/izin tertampil otomatis", 30, canvas.height - 10);

      const url = canvas.toDataURL("image/png");
      const body = document.getElementById("inspect-modal-body");
      if (body) {
        body.innerHTML = `
          <div class="space-y-2">
            <img loading="lazy" decoding="async" src="${url}" class="w-full rounded-2xl border border-amber-400/40 bg-white" />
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
        const hasOut = r.timeOut && r.timeOut !== "-";
        // MASUK = 1 hanya jika sudah absen masuk DAN belum absen keluar
        return hasIn && !hasOut;
      }).length;
      const countTelat = rows.filter((r: any) => String(r.status || "").toUpperCase() === "TELAT" && !(r.timeOut && r.timeOut !== "-")).length;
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
          ? `<tr><td colspan="12" class="p-4 text-center text-zinc-400">Belum ada data presensi pada filter yang dipilih.</td></tr>`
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
                <td class="p-2.5 text-center"><input type="checkbox" class="rec-select-cb" data-rec-id="${r.id}" /></td>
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
                  <button type="button" onclick="viewAttendanceRevision('${r.id}')" class="px-2 py-1 rounded bg-sky-500/20 text-sky-200 border border-sky-400/40 font-bold text-[10px]">Lihat</button>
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
      const filterMode = (window as any)._photoFilterMode || "ALL";
      const photoRecs = st.records.filter((r: any) => {
        if (!r.photoIn && !r.photoOut && !r.izinPhoto) return false;
        if (filterMode === "MASUK") return !!r.photoIn;
        if (filterMode === "KELUAR") return !!r.photoOut;
        if (filterMode === "TELAT") return String(r.status || "").toUpperCase() === "TELAT" && !!r.photoIn;
        return true;
      });
      if (galleryCount) galleryCount.textContent = `${photoRecs.length} FOTO`;
      if (galleryEl) {
        galleryEl.innerHTML = photoRecs.length === 0
          ? `<p class="col-span-full text-center text-[11px] text-zinc-400 py-3">Belum ada foto pada filter ini.</p>`
          : photoRecs.slice(0, 16).map((r: any) => {
              const side = r.photoIn ? "in" : (r.photoOut ? "out" : "izin");
              const thumb = r.photoIn || r.photoOut || r.izinPhoto;
              const label = side === "in" ? "MASUK" : (side === "out" ? "KELUAR" : "IZIN");
              return `
                <div class="rounded-2xl bg-zinc-950/90 border border-amber-400/25 overflow-hidden text-[10px] relative">
                  <input type="checkbox" class="photo-select-cb absolute top-1.5 left-1.5 w-4 h-4" data-rec-id="${r.id}" data-side="${side}" data-src="${thumb}" />
                  <img loading="lazy" decoding="async" src="${thumb}" alt="Bukti" onClick="inspectPhotoRecord('${r.id}','${side}')" class="w-full h-28 object-cover cursor-pointer" />
                  <div class="p-2 space-y-0.5">
                    <p class="font-black text-amber-100 truncate">${escapeHtml(r.empName)}</p>
                    <p class="text-zinc-400 font-mono text-[9px]">${formatShortDateSlash(r.dateKey)} • ${label}</p>
                    <div class="flex gap-1 pt-0.5">
                      <button type="button" onclick="inspectPhotoRecord('${r.id}','${side}')" class="flex-1 py-1 rounded bg-sky-500/20 border border-sky-400/35 text-sky-200 font-bold text-[9px]">Lihat</button>
                      <button type="button" onclick="editAttendanceRecord('${r.id}')" class="px-1.5 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold text-[9px]">Edit</button>
                      <button type="button" onclick="clearSinglePhotoSide('${r.id}','${side}')" class="px-1.5 py-1 rounded bg-rose-950 border border-rose-500/40 text-rose-300 font-bold text-[9px]">Hapus</button>
                    </div>
                  </div>
                </div>`;
            }).join("");
      }

      const rankEl = document.getElementById("admin-ranking-list");
      if (rankEl && typeof computeEmployeeRanking === "function") {
        const ranking = computeEmployeeRanking(st);
        if (!ranking.length) {
          rankEl.innerHTML = `<p class="text-center text-zinc-400 py-2">Belum ada data penilaian 30 hari.</p>`;
        } else {
          const best = ranking[0];
          const worst = ranking[ranking.length - 1];
          rankEl.innerHTML = `
            <div class="rounded-lg bg-emerald-950/50 border border-emerald-400/30 px-2 py-1.5 flex justify-between"><span class="text-emerald-300 font-black">Paling Rajin</span><span class="text-emerald-100">${escapeHtml(best.name)} (${best.score}%)</span></div>
            <div class="rounded-lg bg-rose-950/50 border border-rose-400/30 px-2 py-1.5 flex justify-between"><span class="text-rose-300 font-black">Paling Malas</span><span class="text-rose-100">${escapeHtml(worst.name)} (${worst.score}%)</span></div>
            ${ranking.map((r: any, i: number) => `<div class="flex justify-between px-1 text-zinc-300"><span>${i + 1}. ${escapeHtml(r.name)}</span><span class="font-mono">${r.onTime}/${r.total} tepat • ${r.score}%</span></div>`).join("")}
          `;
        }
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
        const deletedLate = new Set((st.deletedLateAlertIds || []).map(String));
        const monthAlerts = (st.lateAlerts || []).filter((a: any) => {
          if (!a || !a.id || deletedLate.has(String(a.id))) return false;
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
                  : `<img loading="lazy" decoding="async" src="${r.izinPhoto}" alt="Lampiran" class="w-full max-h-36 object-contain rounded-lg border border-amber-400/20 bg-black/40" />`) : ""}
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
                  : `<img loading="lazy" decoding="async" src="${b.dataUrl}" alt="${escapeHtml(b.title)}" onClick="inspectDepartureBoard('${b.id}')" class="w-full max-h-72 object-contain bg-black/50 rounded-xl border border-amber-400/25 cursor-pointer" />`}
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
                  : `<img loading="lazy" decoding="async" src="${b.dataUrl}" alt="${escapeHtml(b.title)}" onClick="inspectDepartureBoard('${b.id}')" class="w-full max-h-72 object-contain bg-black/50 rounded-xl border border-amber-400/25 cursor-pointer" />`}
              </div>`).join("");
      }
    };

    let _renderAllRaf = 0;
    function renderAll() {
      // coalescing rAF: scroll / buka-tutup menu tetap mulus, state terakhir tetap ter-render
      if (_renderAllRaf) cancelAnimationFrame(_renderAllRaf);
      _renderAllRaf = requestAnimationFrame(() => {
        _renderAllRaf = 0;
        try { renderAllNow(); } catch (e) { console.error(e); }
      });
    }
    function renderAllNow() {
      const st = getState();
      const customApk = st.settings.customApkLogo;
      [{ id: "login-brand-logo", uid: "login" }, { id: "emp-login-mini-logo", uid: "emp-mini" }, { id: "emp-header-brand-logo", uid: "emp" }, { id: "admin-header-brand-logo", uid: "adm" }, { id: "cam-apk-stamp-preview", uid: "cam-apk" }].forEach((t) => {
        const el = document.getElementById(t.id);
        if (el) el.innerHTML = customApk ? `<img loading="lazy" decoding="async" src="${customApk}" class="w-full h-full object-cover" />` : getFastAbsensiApkLogoSvg(t.uid);
      });

      const customComp = st.settings.customCompanyLogo;
      const compHtml = customComp
        ? `<img loading="lazy" decoding="async" src="${customComp}" class="h-full w-auto object-contain" />`
        : `<img loading="lazy" decoding="async" src="${MURINDA_LOGO_DATAURL}" class="h-full w-auto object-contain" alt="MURINDA" />`;
      ["emp-company-logo-box", "admin-company-logo-box", "kop-company-logo-box", "cam-company-stamp-preview"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = compHtml;
      });

      const masterBtn = document.getElementById("btn-system-master-lock");
      if (masterBtn) {
        masterBtn.textContent = st.settings.systemMasterLock ? "🔒 TERKUNCI · BUKA" : "🔓 TERBUKA · KUNCI";
        masterBtn.className = st.settings.systemMasterLock
          ? "px-2.5 py-2 rounded-xl bg-amber-400/15 border border-amber-400/45 text-amber-200 text-[11px] font-black"
          : "px-2.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[11px] font-black";
      }

      const radInp = document.getElementById("set-gps-radius") as HTMLInputElement | null;
      const coolInp = document.getElementById("set-cooldown-hours") as HTMLInputElement | null;
      const tolInp = document.getElementById("set-late-tolerance") as HTMLInputElement | null;
      const rateInp = document.getElementById("set-hourly-rate") as HTMLInputElement | null;
      const mailInp = document.getElementById("set-admin-email") as HTMLInputElement | null;
      const cloudInp = document.getElementById("cloud-worker-url") as HTMLInputElement | null;
      if (radInp && document.activeElement !== radInp) radInp.value = String(st.settings.gpsRadiusMeters ?? 150);
      if (coolInp && document.activeElement !== coolInp) coolInp.value = String(st.settings.cooldownHours ?? 6);
      if (tolInp && document.activeElement !== tolInp) tolInp.value = String(st.settings.lateToleranceMinutes ?? 15);
      if (rateInp && document.activeElement !== rateInp) rateInp.value = String(st.settings.hourlyRate ?? 0);
      if (mailInp && document.activeElement !== mailInp) mailInp.value = String(st.settings.adminEmail || "");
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
          empList.innerHTML = employeeListUnlocked ? st.employees.map((e: any) => `
            <div class="rounded-2xl bg-zinc-950/90 border border-amber-400/25 p-2.5 space-y-2 text-xs">
              <div class="space-y-1">
                <input id="edit-emp-name-${e.id}" type="text" value="${escapeHtml(e.name)}" class="w-full px-2 py-1.5 rounded bg-zinc-900 border border-amber-400/25 text-xs font-bold text-amber-100" />
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-mono text-[10px] text-zinc-400 truncate">${escapeHtml(e.id)}</span>
                  <input id="edit-emp-pin-${e.id}" type="text" value="${escapeHtml(e.pin)}" placeholder="PIN" class="w-16 px-2 py-0.5 rounded bg-zinc-900 border border-amber-400/25 text-[10px] font-mono text-amber-200" />
                  <input id="edit-emp-wa-${e.id}" type="text" value="${escapeHtml(e.wa || "")}" placeholder="No WA" class="w-28 px-2 py-0.5 rounded bg-zinc-900 border border-amber-400/25 text-[10px] font-mono text-zinc-200" />
                </div>
              </div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <button type="button" onclick="focusEmployeeInlineEdit('${e.id}')" class="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[10px] font-black">Edit</button>
                <button type="button" onclick="saveEmployeeInlineEdit('${e.id}')" class="px-2.5 py-1 rounded-lg gold-btn text-[10px] font-black">Simpan</button>
                <button type="button" onclick="deleteEmployeeAccount('${e.id}')" class="px-2.5 py-1 rounded-lg bg-rose-700 text-white text-[10px] font-black">Hapus</button>
                <button type="button" onclick="showEmployeeLoginQr('${e.id}')" class="px-2.5 py-1 rounded-lg bg-fuchsia-700 text-white text-[10px] font-black">QR Login</button>
              </div>
            </div>`).join("") : "";
          document.getElementById("admin-employee-list-wrap")?.classList.toggle("hidden", !employeeListUnlocked);
          const lockButton = document.getElementById("admin-employee-list-lock");
          if (lockButton) {
            lockButton.textContent = employeeListUnlocked ? "🔓 Kunci Daftar Karyawan" : "🔒 Buka Daftar Karyawan";
            lockButton.setAttribute("aria-expanded", String(employeeListUnlocked));
          }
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
            const deletedIds = new Set(st.deletedRecordIds || []);
            const myIzin = (st.records || []).filter((r: any) => {
              if (r.empId !== emp.id) return false;
              if (deletedIds.has(r.id)) return false;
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
                    ${r.izinPhoto ? `<img loading="lazy" decoding="async" src="${r.izinPhoto}" class="max-h-24 rounded-lg border border-white/10 object-contain" alt="Lampiran" />` : ""}
                  </div>`;
              }).join("");

              // Notifikasi suara hanya untuk record yang masih ada dan belum dihapus admin
              myIzin.forEach((r: any) => {
                if (deletedIds.has(r.id)) return;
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
    
      showAppUpdateBanners();
      updateEmployeeAbsenButtons();
      try {
        const code = SERVER_SYNC_CODE;
        const a = document.getElementById("server-sync-code-admin");
        const b = document.getElementById("server-sync-code-emp");
        const c = document.getElementById("login-server-sync-code");
        if (a) a.textContent = code;
        if (b) b.textContent = code;
        if (c) c.textContent = code;
        const masterBtn = document.getElementById("btn-system-master-lock");
        if (masterBtn) {
          masterBtn.textContent = "🔓 BEBAS EDIT";
          masterBtn.className = "px-2.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[11px] font-black cursor-pointer";
        }
      } catch (e) {}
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

    // Sinkronkan secara berkala hanya selama sesi login aktif.
    const syncPoller = setInterval(() => {
      if (getActiveSession()) pullStateFromCloud().catch(() => {});
    }, 5000);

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
    migrateLocalStateIfNeeded();
    restoreFromIndexedDbVault();
    migrateLocalStateIfNeeded();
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
                <p className="text-[11px] font-mono font-bold tracking-[0.26em] text-amber-200/85 uppercase mt-1">{APP_VERSION}</p>
                <div className="mt-2 flex flex-col items-center gap-1.5 w-full max-w-sm">
                  <span id="login-server-sync-code" className="px-3 py-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/45 text-fuchsia-100 text-[10px] font-black font-mono tracking-wide">{SERVER_SYNC_CODE}</span>
                  <button type="button" onClick={() => (window as any).requestWindowsFullscreen?.(false)} className="px-3 py-1.5 rounded-full bg-black/50 border border-amber-400/40 text-amber-100 text-[10px] font-black cursor-pointer">⛶ Full Screen HP</button>
                </div>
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
                  <input id="emp-login-id" type="text" name="employee-id" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder="CONTOH: AP-SCRTY-MPI.22112026.0001" onInput={(e) => { const t = e.currentTarget; t.value = t.value.toUpperCase(); }} className="w-full px-3.5 py-3.5 rounded-2xl bg-[#070a12] border border-slate-400/35 text-xs sm:text-sm font-mono font-bold text-slate-100 placeholder-slate-500 uppercase" required />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="emp-login-pin" className="block text-xs font-bold text-slate-100 select-none">Kode PIN (Dibuat Admin)</label>
                  <div className="relative">
                    <input id="emp-login-pin" type="password" name="employee-pin" autoComplete="new-password" inputMode="numeric" maxLength={10} placeholder="Masukkan PIN akun Anda" className="w-full px-3.5 py-3.5 pr-11 rounded-2xl bg-[#070a12] border border-slate-400/35 text-sm font-mono font-bold text-center text-slate-100 placeholder-slate-500" required />
                    <button type="button" onClick={() => (window as any).toggleInputVisibility?.("emp-login-pin")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 cursor-pointer">
                      <i data-lucide="eye" className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <button type="submit" className="w-full py-3.5 rounded-2xl silver-btn font-black text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer">
                  <span>Masuk Server Karyawan (Mode Terbatas)</span>
                </button>
                <button type="button" onClick={() => (window as any).openQrLoginScanner?.()} className="w-full py-3 rounded-2xl bg-fuchsia-700 hover:bg-fuchsia-600 text-white font-black text-sm cursor-pointer">
                  Login via QR Code (Kamera)
                </button>
                <p className="text-[10px] text-zinc-400 text-center">QR dibuat Admin (tombol QR Login per karyawan). Otomatis mengisi ID &amp; PIN terbaru.</p>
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
                  <input id="admin-login-pin" type="password" inputMode="text" autoComplete="current-password" maxLength={64} placeholder="Masukkan PIN Admin" className="w-full px-4 py-3.5 pr-11 rounded-2xl bg-[#07090f] border border-amber-400/40 text-sm sm:text-base font-mono font-bold text-center text-amber-100 placeholder-zinc-400" required />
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
        <section id="employee-dashboard" className="dashboard-obsidian-bg min-h-screen hidden pb-24 overflow-x-hidden">
          <div className="w-full max-w-xl md:max-w-4xl lg:max-w-6xl mx-auto p-3.5 sm:p-5 space-y-4">
            <header className="obsidian-silver-gold-card rounded-3xl p-3.5 sm:p-5 space-y-3 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div id="emp-header-brand-logo" className="w-14 h-14 rounded-2xl overflow-hidden border border-amber-400/50 shrink-0 shadow-lg" />
                  <div className="min-w-0 leading-tight">
                    <h1 className="text-base sm:text-lg font-black gold-text truncate">Fast Absensi Pro</h1>
                    <p className="text-[11px] font-mono font-bold text-amber-200/90 mt-0.5">{APP_VERSION}</p>
                    <div className="flex items-center gap-1.5 flex-wrap mt-1">
                      <span className="px-2 py-0.5 rounded-full bg-slate-200/15 border border-slate-300/45 text-slate-100 text-[9px] font-black">KARYAWAN</span>
                      <span id="emp-realtime-sync-indicator" className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-black">● SYNC</span>
                      <span id="server-sync-code-emp" className="px-2 py-0.5 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200 text-[9px] font-black font-mono">SYNC-CODE</span>
                    </div>
                  </div>
                </div>
                <div className="w-full sm:w-auto flex items-center justify-end gap-2 pt-2 sm:pt-0 border-t border-amber-400/15 sm:border-0 shrink-0">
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
                  <div id="emp-company-logo-box" className="h-9 max-w-[145px] px-2.5 rounded-xl bg-[#071538] border border-amber-400/35 flex items-center justify-center overflow-hidden shrink-0" />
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


            <div id="emp-system-update-banner" className="hidden rounded-2xl bg-sky-950/85 border border-sky-400/40 p-3 text-xs">
              <p className="font-black text-sky-200">Pembaruan Aplikasi Tersedia</p>
              <p data-update-notes className="text-sky-100/90 mt-1 text-[11px]">Versi baru tersedia. Ketuk Install / Update untuk memasang pembaruan.</p>
              <div className="flex flex-wrap gap-2 mt-2">
                <button type="button" onClick={() => (window as any).installAppUpdate?.()} className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-[10px] font-black cursor-pointer">Install / Update</button>
                <button type="button" onClick={() => (window as any).dismissAppUpdateBanner?.()} className="px-3 py-1.5 rounded-lg bg-zinc-800 border border-zinc-500/40 text-zinc-200 text-[10px] font-bold cursor-pointer">Nanti</button>
              </div>
            </div>

            <div id="emp-sync-status-banner" className="hidden rounded-2xl bg-rose-950/80 border border-rose-400/40 px-3.5 py-2.5 text-[11px] text-rose-200 font-bold" />

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              {/* KOLOM KIRI KARYAWAN */}
              <div className="md:col-span-6 space-y-4">
                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
                  <h3 className="text-xs font-black uppercase text-amber-300">1. Jadwal Shift Mingguan Anda</h3>
                  <div id="emp-weekly-schedule-grid" className="grid grid-cols-7 gap-1.5 text-center" />
                </div>

                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden.5">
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
                  <p id="emp-absen-cooldown-info" className="text-[10px] text-zinc-400">Siap absen.</p>
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" id="btn-emp-absen-masuk" onClick={() => (window as any).openAttendanceCamera?.("MASUK")} className="py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 font-black text-xs sm:text-sm uppercase cursor-pointer">ABSEN MASUK</button>
                    <button type="button" id="btn-emp-absen-keluar" onClick={() => (window as any).openAttendanceCamera?.("KELUAR")} className="py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 font-black text-xs sm:text-sm uppercase cursor-pointer">ABSEN KELUAR</button>
                  </div>
                  <button type="button" onClick={() => (window as any).submitQrFallbackAttendance?.()} className="w-full py-2.5 rounded-xl bg-zinc-950 border border-amber-400/30 text-amber-200 text-xs font-bold cursor-pointer">Absen Mode QR Cadangan (Jika Diaktifkan Admin)</button>
                </div>

                {/* PAPAN HUKUMAN & PATROLI UNTUK KARYAWAN */}
                <div className="space-y-4">
                  <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
                    <h3 className="text-xs font-black uppercase text-amber-300">Papan Hukuman Push Up &amp; Lari</h3>
                    <div id="emp-hukuman-list" className="text-xs"></div>
                  </div>
                  <div className="obsidian-silver-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
                    <h3 className="text-xs font-black uppercase text-amber-300">Laporan Patroli Terlambat</h3>
                    <div id="emp-patroli-list" className="text-xs"></div>
                  </div>
                </div>

                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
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

                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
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
        <section id="admin-dashboard" className="dashboard-obsidian-bg min-h-screen hidden pb-24 overflow-x-hidden">
          <div className="w-full max-w-2xl md:max-w-5xl lg:max-w-7xl mx-auto p-3.5 sm:p-5 space-y-4">
            <header className="gold-4k-card rounded-3xl p-3.5 sm:p-5 space-y-3 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div id="admin-header-brand-logo" onClick={() => (window as any).handleLogoFrameClick?.()} className="w-14 h-14 rounded-2xl overflow-hidden border border-amber-300/60 shrink-0 cursor-pointer" />
                  <div className="min-w-0 leading-tight">
                    <h1 className="text-base sm:text-lg font-black gold-text truncate">Fast Absensi Pro</h1>
                    <p className="text-[11px] font-mono font-bold text-amber-200/90 mt-0.5">{APP_VERSION}</p>
                    <div className="flex items-center gap-1.5 flex-wrap mt-1">
                      <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-zinc-950 text-[9px] font-black">SERVER ADMIN</span>
                      <span id="realtime-sync-indicator" className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-black">● SYNC</span>
                      <span id="server-sync-code-admin" className="px-2 py-0.5 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200 text-[9px] font-black font-mono">SYNC-CODE</span>
                    </div>
                  </div>
                </div>
                <div className="w-full sm:w-auto flex items-center justify-end gap-1.5 flex-wrap pt-2 sm:pt-0 border-t border-amber-400/20 sm:border-0 shrink-0">
                  <span id="admin-device-profile-badge" className="hidden sm:inline-block px-2.5 py-2 rounded-xl bg-zinc-950 border border-amber-400/35 text-[10px] font-mono text-amber-200">ADAPTIVE</span>
                  <button type="button" id="btn-fs-admin" onClick={() => (window as any).toggleWindowsFullscreen?.()} className="px-2.5 py-2 rounded-xl bg-sky-950/85 border border-sky-400/45 text-sky-200 text-[11px] font-black cursor-pointer">⛶ Full Screen</button>
                  <button type="button" id="btn-system-master-lock" onClick={() => (window as any).toggleSystemMasterLock?.()} className="px-2.5 py-2 rounded-xl bg-amber-400/15 border border-amber-400/45 text-amber-200 text-[11px] font-black cursor-pointer">🔒 TERKUNCI</button>
                  <button type="button" onClick={() => (window as any).logoutUser?.()} className="px-3 py-2 rounded-xl bg-rose-950/85 border border-rose-500/45 text-rose-200 text-xs font-extrabold cursor-pointer">Keluar</button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-zinc-950/90 border border-amber-400/35 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold">
                  <span id="admin-live-date">-</span>
                  <span id="admin-live-clock" className="font-mono text-amber-300">-</span>
                </div>

                <div className="rounded-2xl bg-zinc-950/90 border border-amber-400/30 px-3 py-2 flex items-center justify-between gap-2">
                  <div id="admin-company-logo-box" className="h-9 max-w-[135px] px-2.5 rounded-xl bg-[#071538] border border-amber-400/40 flex items-center justify-center overflow-hidden shrink-0" />
                  <div className="flex gap-1.5">
                    <input type="file" id="company-logo-input" accept="image/*,.pdf" className="hidden" onChange={(e) => (window as any).handleCompanyLogoUpload?.(e)} />
                    <button type="button" onClick={() => document.getElementById("company-logo-input")?.click()} className="px-2.5 py-1.5 rounded-xl gold-btn text-[11px] font-black cursor-pointer">Ganti</button>
                    <button type="button" onClick={() => (window as any).resetCompanyLogo?.()} className="px-2.5 py-1.5 rounded-xl bg-rose-950 border border-rose-500/40 text-rose-200 text-[11px] font-extrabold cursor-pointer">Hapus</button>
                  </div>
                </div>

              <div id="system-update-banner" className="hidden rounded-2xl bg-emerald-950/80 border border-emerald-400/40 p-3 text-xs">
                <p className="font-black text-emerald-300">Pembaruan Sistem Tersedia (Admin)</p>
                <p data-update-notes className="text-emerald-100/90 mt-1 text-[11px]">Fitur baru telah ditambahkan.</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  <button type="button" onClick={() => (window as any).installAppUpdate?.()} className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-[10px] font-black cursor-pointer">Install / Update</button>
                  <button type="button" onClick={() => (window as any).dismissAppUpdateBanner?.()} className="px-3 py-1.5 rounded-lg bg-zinc-800 border border-zinc-500/40 text-zinc-200 text-[10px] font-bold cursor-pointer">Nanti</button>
                </div>
              </div>
              <div id="admin-sync-status-banner" className="hidden rounded-xl bg-rose-950/70 border border-rose-400/40 px-3 py-2 text-[11px] text-rose-200 font-bold" />
              {/* Tombol Hapus Data Server Lama & Kode Baru — HANYA di Dashboard Admin setelah PIN */}
              <div className="rounded-2xl bg-rose-950/40 border border-rose-500/40 p-3 text-xs">
                <p className="font-black text-rose-300">Manajemen Server Admin</p>
                <p className="text-rose-100/80 mt-1 text-[11px]">Hanya Admin yang bisa melakukan ini. Data & foto tidak dihapus otomatis.</p>
                <button
                  type="button"
                  id="btn-admin-only-reset-server"
                  onClick={() => (window as any).forceUpgradeToNewServer?.()}
                  className="mt-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer"
                >
                  Hapus Data Server Lama & Kode Baru
                </button>
              </div>

              </div>

              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => (window as any).syncAllData?.(true)} className="py-2.5 px-2 rounded-2xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-[11px] font-extrabold cursor-pointer">Live Sync</button>
                <button type="button" onClick={() => (window as any).openModal?.("modal-cloud-infra")} className="py-2.5 px-2 rounded-2xl bg-amber-950/60 border border-amber-400/40 text-amber-200 text-[11px] font-extrabold cursor-pointer">Cloud &amp; R2</button>
              </div>
            </header>

            <AdminServiceMonitor />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* KOLOM KIRI ADMIN (5 KOLOM DI DESKTOP / FULL DI HP & TABLET) */}
              <div className="lg:col-span-5 space-y-4">
                {/* 1. PANEL ABSENSI ADMIN (MASUK & KELUAR) */}
                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-black uppercase text-amber-300">1. Panel Absensi Admin (Masuk &amp; Keluar)</h2>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => (window as any).testAllVoices?.()} className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/40 text-[10px] font-extrabold text-fuchsia-200 cursor-pointer">Test Audio</button>
                      <button type="button" onClick={() => (window as any).showToast?.("Suara otomatis aktif saat Absen Masuk, Absen Keluar, dan Terlambat.", "info")} className="px-2 py-1 rounded-lg bg-amber-400/15 border border-amber-400/35 text-[10px] font-extrabold text-amber-200 cursor-pointer">Panduan</button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button type="button" id="btn-admin-absen-masuk" onClick={() => (window as any).openAdminCameraForSelected?.("MASUK")} className="py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 font-black text-xs uppercase cursor-pointer">Absen Masuk</button>
                    <button type="button" id="btn-admin-absen-keluar" onClick={() => (window as any).openAdminCameraForSelected?.("KELUAR")} className="py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 font-black text-xs uppercase cursor-pointer">Absen Keluar</button>
                  </div>
                  <div className="rounded-xl bg-zinc-950/90 border border-emerald-500/30 px-3 py-2 flex items-center justify-between text-[10px]">
                    <span id="admin-gps-summary" className="font-mono text-zinc-300 truncate">GPS: -6.9148609, 109.7446830 (0m)</span>
                    <button type="button" onClick={() => (window as any).refreshGpsPosition?.(true)} className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black shrink-0 cursor-pointer">Cek GPS</button>
                  </div>
                  <select id="admin-quick-emp-select" onChange={() => (window as any).__updateAdminAbsenButtons?.()} className="w-full px-3 py-2.5 rounded-xl text-xs font-bold" />
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => (window as any).adminEditSelectedEmpRecord?.()} className="py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-extrabold cursor-pointer">Edit Data Terpilih</button>
                    <button type="button" onClick={() => (window as any).adminDeleteSelectedEmpRecord?.()} className="py-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-extrabold cursor-pointer">Hapus Data Terpilih</button>
                  </div>
                </div>

                {/* 2. GALERI BUKTI FOTO ABSENSI & GPS MAPS */}
                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase text-amber-300">2. Galeri Bukti Foto Absensi &amp; GPS Maps</h3>
                    <span id="admin-photo-count" className="px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-[10px] font-black text-amber-200">0 FOTO</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <button type="button" onClick={() => (window as any).filterPhotoGallery?.("ALL")} className="px-2 py-1 rounded bg-zinc-800 text-zinc-200 font-bold">Semua</button>
                    <button type="button" onClick={() => (window as any).filterPhotoGallery?.("MASUK")} className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-200 font-bold">Masuk</button>
                    <button type="button" onClick={() => (window as any).filterPhotoGallery?.("KELUAR")} className="px-2 py-1 rounded bg-rose-500/20 text-rose-200 font-bold">Keluar</button>
                    <button type="button" onClick={() => (window as any).filterPhotoGallery?.("TELAT")} className="px-2 py-1 rounded bg-amber-500/20 text-amber-200 font-bold">Telat</button>
                    <button type="button" onClick={() => (window as any).deleteSelectedPhotos?.()} className="px-2 py-1 rounded bg-rose-700 text-white font-bold">Hapus Centang</button>
                    <button type="button" onClick={() => (window as any).downloadSelectedPhotos?.()} className="px-2 py-1 rounded bg-sky-600 text-white font-bold">Download Centang</button>
                  </div>
                  <div id="admin-photo-gallery" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5" />
                </div>

                <div className="obsidian-gold-card rounded-3xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase text-amber-300">Penilaian Rajin / Malas (30 Hari)</h3>
                    <button type="button" onClick={() => (window as any).resetRankingPeriod?.()} className="px-2 py-1 rounded bg-zinc-800 text-[10px] text-zinc-200 font-bold">Reset Periode</button>
                  </div>
                  <div id="admin-ranking-list" className="space-y-1.5 text-[11px]" />
                  <p className="text-[9px] text-zinc-500">Dihitung dari ketepatan jam masuk. Reset otomatis setiap 30 hari.</p>
                </div>

                {/* 3. MONITOR BUG SERVER & AUTO-HEAL ENGINE */}
                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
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
                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="text-xs font-black uppercase text-rose-300">4. Riwayat Notifikasi Keterlambatan Masuk</h3>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-zinc-400">Hapus = permanen di server</span>
                      <button type="button" onClick={() => (window as any).clearAllLateAlertsPermanent?.()} className="px-2.5 py-1 rounded-lg bg-rose-700/80 border border-rose-400/50 text-rose-50 text-[10px] font-black cursor-pointer">Hapus Semua Permanen</button>
                    </div>
                  </div>
                  <div id="admin-late-alerts-list" className="space-y-2" />
                </div>

                {/* GROK ASSIST — Panel perintah admin (konfirmasi wajib untuk aksi ubah data) */}
                                <div id="admin-grok-assist-panel" className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden border border-violet-500/40">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-xs font-black uppercase text-violet-300 tracking-wide">Grok Assist · Monitor &amp; Full Akses</h3>
                      <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">Ketik perintah natural. Grok mengenali sinonim (cek error, sync, hapus telat…). Ubah data = konfirmasi admin.</p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-200 text-[9px] font-black">ADMIN</span>
                  </div>

                  <textarea id="grok-assist-input" rows={3} placeholder="Contoh: cek error server · sync turso · hapus semua telat · monitor bug · cooldown 0" className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-violet-400/35 text-[12px] text-zinc-100 placeholder-zinc-500 font-mono leading-relaxed" />

                  <div className="grid grid-cols-5 gap-1.5">
                    <button type="button" onClick={() => (window as any).grokAssistEditInput?.()} className="py-2 rounded-lg bg-amber-600/90 text-white text-[10px] font-black cursor-pointer">Edit</button>
                    <button type="button" onClick={() => (window as any).grokAssistLoadLastCommand?.()} className="py-2 rounded-lg bg-sky-700/90 text-white text-[10px] font-black cursor-pointer">Terakhir</button>
                    <button type="button" onClick={() => (window as any).grokAssistDeleteInput?.()} className="py-2 rounded-lg bg-rose-700/90 text-white text-[10px] font-black cursor-pointer">Hapus</button>
                    <button type="button" onClick={() => (window as any).grokAssistClearInput?.()} className="py-2 rounded-lg bg-zinc-700 text-zinc-100 text-[10px] font-bold cursor-pointer">Clear</button>
                    <button type="button" onClick={() => (window as any).runGrokAssistCommand?.()} className="py-2 rounded-lg bg-violet-600 text-white text-[10px] font-black cursor-pointer">▶ Go</button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button type="button" onClick={() => (window as any).runGrokAssistCommand?.("monitor bug error")} className="py-2 rounded-lg bg-zinc-900 border border-violet-400/30 text-violet-100 text-[9px] font-bold cursor-pointer">Monitor Error</button>
                    <button type="button" onClick={() => (window as any).runGrokAssistCommand?.("diagnosa")} className="py-2 rounded-lg bg-zinc-900 border border-zinc-500/40 text-zinc-100 text-[9px] font-bold cursor-pointer">Diagnosa</button>
                    <button type="button" onClick={() => (window as any).runGrokAssistCommand?.("sync turso")} className="py-2 rounded-lg bg-emerald-950 border border-emerald-400/40 text-emerald-100 text-[9px] font-bold cursor-pointer">Sync Turso</button>
                    <button type="button" onClick={() => (window as any).runGrokAssistCommand?.("daftar karyawan")} className="py-2 rounded-lg bg-zinc-900 border border-zinc-500/40 text-zinc-100 text-[9px] font-bold cursor-pointer">Karyawan</button>
                    <button type="button" onClick={() => (window as any).runGrokAssistCommand?.("hapus semua telat")} className="py-2 rounded-lg bg-rose-950 border border-rose-400/40 text-rose-100 text-[9px] font-bold cursor-pointer">Hapus Telat</button>
                    <button type="button" onClick={() => (window as any).runGrokAssistCommand?.("hapus bug")} className="py-2 rounded-lg bg-rose-950/70 border border-rose-400/30 text-rose-100 text-[9px] font-bold cursor-pointer">Hapus Bug</button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-violet-200/80">Log monitor</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => (window as any).grokAssistCopyLog?.()} className="px-2 py-1 rounded-md bg-zinc-800 text-zinc-200 text-[9px] font-bold cursor-pointer">Salin</button>
                      <button type="button" onClick={() => (window as any).grokAssistClearLog?.()} className="px-2 py-1 rounded-md bg-rose-900/50 text-rose-100 text-[9px] font-bold cursor-pointer">Hapus Log</button>
                    </div>
                  </div>
                  <pre id="grok-assist-log" className="max-h-44 overflow-auto rounded-xl bg-black/60 border border-violet-500/20 p-2.5 text-[10px] text-violet-100/90 whitespace-pre-wrap font-mono">Siap memantau. Ketik perintah atau tekan Monitor Error.</pre>
                </div>

{/* 4c. PAPAN HUKUMAN PUSH UP & LARI */}
                <div id="admin-hukuman-panel" className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-xs font-black uppercase text-amber-300">Papan Hukuman Push Up &amp; Lari</h3>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => (window as any).openHukumanForm?.()} className="gold-btn px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer">+ Tambah</button>
                      <button type="button" onClick={() => (window as any).downloadHukumanJPG?.()} className="silver-btn px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer">Download JPG</button>
                    </div>
                  </div>
                  <div id="admin-hukuman-list" className="space-y-2 text-xs"></div>
                </div>

                {/* 4d. LAPORAN PATROLI TERLAMBAT */}
                <div id="admin-patroli-panel" className="obsidian-silver-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-xs font-black uppercase text-amber-300">Laporan Patroli Terlambat</h3>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => (window as any).openPatroliForm?.()} className="gold-btn px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer">+ Tambah</button>
                      <button type="button" onClick={() => (window as any).downloadPatroliJPG?.()} className="silver-btn px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer">Download JPG</button>
                    </div>
                  </div>
                  <div id="admin-patroli-list" className="space-y-2 text-xs"></div>
                </div>

                {/* 4b. KONFIRMASI IZIN / CUTI KARYAWAN */}
                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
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
                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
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
                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden">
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button type="button" onClick={() => (window as any).applyManualShiftSchedule?.()} className="w-full py-2.5 rounded-xl gold-btn text-xs font-black cursor-pointer">Kunci Jadwal Shift</button>
                      <button type="button" onClick={() => (window as any).applyOfficialDormitorySchedule?.()} className="w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-xs font-black cursor-pointer">Terapkan Jadwal Resmi Dokumen</button>
                    </div>
                    <p className="text-[10px] text-zinc-400">Klik sel Sen–Min di tabel untuk putar kode <b>P → S → M → P/M → OFF</b>. Perubahan sync real-time ke dashboard karyawan.</p>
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
                <div className="obsidian-gold-card rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden.5">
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
                        <label className="block text-[10px] text-zinc-400 mb-1">Cooldown Absen (Dinonaktifkan)</label>
                        <input id="set-cooldown-hours" type="number" defaultValue={0} disabled className="w-full px-3 py-2 rounded-xl text-xs font-mono opacity-50" />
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
                    <div className="rounded-2xl bg-zinc-950/90 border border-amber-400/25 p-3 space-y-2">
                      <p className="text-[11px] font-bold text-amber-200">Ganti PIN Admin</p>
                      <input id="admin-pin-current" type="password" autoComplete="current-password" maxLength={64} placeholder="PIN admin saat ini" className="w-full px-3 py-2 rounded-xl text-xs" />
                      <input id="admin-pin-new" type="password" autoComplete="new-password" minLength={16} maxLength={64} placeholder="PIN baru (16–64 karakter)" className="w-full px-3 py-2 rounded-xl text-xs" />
                      <input id="admin-pin-confirm" type="password" autoComplete="new-password" minLength={16} maxLength={64} placeholder="Ulangi PIN baru" className="w-full px-3 py-2 rounded-xl text-xs" />
                      <p className="text-[10px] text-zinc-400">PIN baru disimpan sebagai verifier di server, bukan di page.tsx. PIN awal tetap memakai secret Production Cloudflare.</p>
                      <button type="button" onClick={() => (window as any).changeAdminPin?.()} className="w-full py-2.5 rounded-xl gold-btn text-xs font-black cursor-pointer">Simpan PIN Admin Baru</button>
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
                  <button
                    type="button"
                    id="admin-employee-list-lock"
                    aria-expanded="false"
                    onClick={() => (window as any).toggleAdminEmployeeListLock?.()}
                    className="w-full py-2.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 text-xs font-black"
                  >
                    🔒 Buka Daftar Karyawan
                  </button>
                  <div id="admin-employee-list-wrap" className="hidden">
                    <div id="admin-employees-list" className="space-y-2" />
                  </div>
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
                  <div id="kop-company-logo-box" className="h-12 inline-flex items-center px-2 rounded-lg bg-[#0a1f4d] border border-amber-400/30 overflow-hidden" />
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
                  <button type="button" onClick={() => (window as any).deleteSelectedRecords?.()} className="py-1.5 px-2.5 rounded-lg bg-rose-700 text-white text-[10px] font-black cursor-pointer">Hapus yang Dicentang</button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-amber-400/35">
                <table className="w-full text-left text-[10px] sm:text-xs whitespace-nowrap">
                  <thead className="bg-amber-400/20 text-amber-200 uppercase font-extrabold">
                    <tr><th className="p-2.5 text-center"><input type="checkbox" id="rec-select-all" onChange={() => (window as any).toggleSelectAllRecords?.()} /></th><th className="p-2.5">Tanggal</th><th className="p-2.5">Hari</th><th className="p-2.5">Anggota</th><th className="p-2.5">Masuk</th><th className="p-2.5">Keluar</th><th className="p-2.5" title="Jam kerja setelah potongan telat">Gaji</th><th className="p-2.5" title="Jam sesuai jadwal shift">Reg</th><th className="p-2.5">Telat</th><th className="p-2.5">Status</th><th className="p-2.5">Mode</th><th className="p-2.5 text-right">Aksi</th></tr>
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
      
        {/* MODAL QR LOGIN KARYAWAN (DARI ADMIN) */}
        <div id="modal-login-qr" className="fixed inset-0 z-[96] bg-black/90 hidden items-center justify-center p-3">
          <div className="gold-4k-card w-full max-w-sm rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black gold-text">QR Login Karyawan</h3>
              <button type="button" onClick={() => (window as any).closeLoginQrModal?.()} className="p-2 rounded-xl bg-zinc-900 text-zinc-300 cursor-pointer">✕</button>
            </div>
            <p id="login-qr-meta" className="text-[11px] text-zinc-300">-</p>
            <div className="flex justify-center bg-white rounded-2xl p-3">
              <img id="login-qr-image" alt="QR Login" className="w-56 h-56 object-contain" />
            </div>
            <p className="text-[9px] font-mono text-zinc-500 break-all" id="login-qr-raw"></p>
            <p className="text-[10px] text-zinc-400">Karyawan scan QR ini di halaman login (tombol Login via QR Code).</p>
          </div>
        </div>

        {/* MODAL SCAN QR UNTUK LOGIN */}
        <div id="modal-qr-scan" className="fixed inset-0 z-[96] bg-black/90 hidden items-center justify-center p-3">
          <div className="gold-4k-card w-full max-w-sm rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black gold-text">Scan QR Login</h3>
              <button type="button" onClick={() => (window as any).closeQrLoginScanner?.()} className="p-2 rounded-xl bg-zinc-900 text-zinc-300 cursor-pointer">✕</button>
            </div>
            <div className="relative rounded-2xl overflow-hidden bg-zinc-950 aspect-square border border-amber-400/35">
              <video id="qr-scan-video" autoPlay playsInline muted className="w-full h-full object-cover" />
            </div>
            <p id="qr-scan-status" className="text-[11px] text-amber-200">Menyiapkan kamera...</p>
            <div className="space-y-1.5">
              <label className="text-[10px] text-zinc-400">Atau tempel teks QR manual</label>
              <input id="qr-manual-payload" type="text" placeholder="FASTABSENSI|v1|ID|PIN|KODE" className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-400/30 text-[11px] font-mono text-zinc-100" />
              <button type="button" onClick={() => (window as any).submitManualQrPayload?.()} className="w-full py-2.5 rounded-xl gold-btn text-xs font-black cursor-pointer">Login dari Teks QR</button>
            </div>
          </div>
        </div>

        {/* MODAL ANIMASI SELAMAT DATANG SETELAH LOGIN KARYAWAN BERHASIL */}
        <div id="login-success-video-modal" className="fixed inset-0 z-[200] bg-black/95 hidden items-center justify-center">
          <video
            id="login-success-video"
            className="w-full h-full object-contain max-h-screen"
            playsInline
            preload="auto"
          >
            <source src="/login-success-animation.mp4" type="video/mp4" />
            Browser Anda tidak mendukung video.
          </video>
        </div>

      </div>
    </>
  );
}
