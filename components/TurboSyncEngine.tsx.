"use client";

import React, { useEffect, useRef, useState } from "react";

// Samakan versi ini dengan SERVER_APP_PACKAGE.version di app/api/sync/route.ts
export const CLIENT_APP_VERSION = "V.1.0.2.25.04.98";

interface TurboSyncProps {
  onApplyRemoteState?: (remoteState: any) => void;
}

export default function TurboSyncEngine({ onApplyRemoteState }: TurboSyncProps) {
  const [appUpdateNotice, setAppUpdateNotice] = useState<{
    packageName: string;
    version: string;
    releaseNotes: string;
  } | null>(null);

  const [liveChangeBanner, setLiveChangeBanner] = useState<{
    title: string;
    updatedBy: string;
    timestamp: number;
  } | null>(null);

  const lastVersionRef = useRef<number>(0);
  const lastChangeTsRef = useRef<number>(0);
  const isBusyRef = useRef<boolean>(false);

  const handleClearCacheAndReload = async () => {
    try {
      if ("caches" in window) {
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map((key) => caches.delete(key)));
      }
      if ("serviceWorker" in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((reg) => reg.update()));
      }
    } catch (e) {}
    window.location.reload();
  };

  useEffect(() => {
    // 1. Intercept fetch('/api/sync') bawaan page.tsx agar otomatis menyertakan nama perubahan & anti-cache
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (urlStr.includes("/api/sync") && init?.method?.toUpperCase() === "POST" && typeof init.body === "string") {
        try {
          const parsedBody = JSON.parse(init.body);
          if (!parsedBody.changeTitle) {
            const isBannerEmpty =
              parsedBody?.state?.settings &&
              (parsedBody.state.settings.bannerImage === "" || parsedBody.state.settings.bannerImage === null);
            parsedBody.changeTitle = parsedBody.forceReplace
              ? isBannerEmpty
                ? "Pembaruan Pengaturan & Banner Dashboard Admin"
                : "Pembaruan Data Jadwal / Pengaturan Admin"
              : "Data Absensi & Foto Karyawan";
          }
          init = {
            ...init,
            keepalive: true,
            headers: {
              ...(init.headers || {}),
              "Content-Type": "application/json",
              "Cache-Control": "no-store"
            },
            body: JSON.stringify(parsedBody)
          };
        } catch (e) {}
      }
      return originalFetch(input, init);
    };

    // 2. Polling Real-Time Kilat 500ms (0.5 detik) dari Turso + D1 + Neon
    const runFastSync = async () => {
      if (isBusyRef.current) return;
      isBusyRef.current = true;
      try {
        const res = await originalFetch(`/api/sync?v=${lastVersionRef.current}&t=${Date.now()}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-store" }
        });
        const json = await res.json();
        if (!json?.ok) return;

        // Deteksi pembaruan paket koding aplikasi baru dari server
        if (json.appPackage?.version && json.appPackage.version !== CLIENT_APP_VERSION) {
          setAppUpdateNotice({
            packageName: json.appPackage.packageName || "Paket Pembaruan Fast Absensi Pro",
            version: json.appPackage.version,
            releaseNotes: json.appPackage.releaseNotes || "Pembaruan sistem tersedia. Klik Update agar terhindar dari bug."
          });
        }

        // Jika ada perubahan data baru di server (Admin edit/hapus banner, jadwal, atau Karyawan absen)
        if (!json.unchanged && json.state) {
          if (json.version) lastVersionRef.current = Number(json.version);

          // Sinkronkan langsung ke localStorage agar banner yang dihapus tidak pernah balik lagi
          if (json.state.settings) {
            try {
              const prevRaw = localStorage.getItem("fast_absensi_settings");
              const prevObj = prevRaw ? JSON.parse(prevRaw) : {};
              const mergedSettings = {
                ...prevObj,
                ...json.state.settings,
                bannerImage: json.state.settings.bannerImage ?? "",
                customAppLogo: json.state.settings.customAppLogo ?? "",
                customCompanyLogo: json.state.settings.customCompanyLogo ?? ""
              };
              localStorage.setItem("fast_absensi_settings", JSON.stringify(mergedSettings));
              json.state.settings = mergedSettings;
            } catch (e) {}
          }

          if (typeof onApplyRemoteState === "function") {
            onApplyRemoteState(json.state);
          }

          // Tampilkan notifikasi nama perubahan data secara real-time
          if (json.changeMeta?.timestamp && json.changeMeta.timestamp > lastChangeTsRef.current) {
            if (lastChangeTsRef.current > 0) {
              setLiveChangeBanner({
                title: json.changeMeta.title,
                updatedBy: json.changeMeta.updatedBy,
                timestamp: json.changeMeta.timestamp
              });
              setTimeout(() => setLiveChangeBanner(null), 6000);
            }
            lastChangeTsRef.current = Number(json.changeMeta.timestamp);
          }
        }
      } catch (e) {
      } finally {
        isBusyRef.current = false;
      }
    };

    runFastSync();
    const fastInterval = setInterval(runFastSync, 500);
    window.addEventListener("focus", runFastSync);
    window.addEventListener("online", runFastSync);

    return () => {
      window.fetch = originalFetch;
      clearInterval(fastInterval);
      window.removeEventListener("focus", runFastSync);
      window.removeEventListener("online", runFastSync);
    };
  }, [onApplyRemoteState]);

  if (!appUpdateNotice && !liveChangeBanner) return null;

  return (
    <div className="fixed top-3 left-1/2 z-[9999] w-[94%] max-w-lg -translate-x-1/2 space-y-2 pointer-events-auto">
      {/* NOTIFIKASI PAKET PEMBARUAN APLIKASI */}
      {appUpdateNotice && (
        <div className="rounded-2xl border border-amber-400/80 bg-zinc-950/95 p-3.5 text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                ⚡ PAKET PEMBARUAN APLIKASI • {appUpdateNotice.version}
              </div>
              <div className="text-xs font-bold text-white mt-0.5">{appUpdateNotice.packageName}</div>
              <p className="text-[11px] text-zinc-300 mt-0.5 leading-snug">{appUpdateNotice.releaseNotes}</p>
            </div>
            <button
              onClick={handleClearCacheAndReload}
              className="shrink-0 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-3.5 py-2 text-[11px] font-black text-black shadow-lg active:scale-95"
            >
              UPDATE SEKARANG
            </button>
          </div>
        </div>
      )}

      {/* NOTIFIKASI NAMA PERUBAHAN DATA REAL-TIME */}
      {liveChangeBanner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-400/60 bg-emerald-950/95 px-3.5 py-2.5 text-xs text-emerald-100 shadow-xl backdrop-blur-md">
          <div className="pr-2">
            <span className="font-extrabold text-emerald-300">
              ⚡ UPDATE SERVER ({liveChangeBanner.updatedBy}):{" "}
            </span>
            <span className="font-medium">{liveChangeBanner.title}</span>
          </div>
          <button
            onClick={() => setLiveChangeBanner(null)}
            className="text-emerald-300 hover:text-white font-bold px-1"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
