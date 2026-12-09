export const CANONICAL_APP_URL = "https://absensi-neon.pages.dev";

export function initCanonicalUrlAndDynamicSync(deps: {
  getState: () => any;
  renderAll?: () => any;
  storagePrimaryKey: string;
  storageMirrorKey: string;
}) {
  if (typeof window === "undefined" || (window as any).__mfrCanonicalSyncReady) return;
  (window as any).__mfrCanonicalSyncReady = true;

  const SEEN_BUILD_KEY = "MFR_LAST_SEEN_BUILD_ID";
  const SEEN_SRV_KEY = "MFR_LAST_SEEN_SERVER_CODE";
  let _isSyncing = false;

  const clearOldWorkersAndCaches = async () => {
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
      }
    } catch (_) {}
  };

  // Jika dibuka lewat URL preview lama (bukan domain utama absensi-neon.pages.dev dan bukan localhost), arahkan ke URL utama
  const enforceCanonicalHost = async () => {
    try {
      const host = window.location.hostname || "";
      const isLocal = host === "localhost" || host === "127.0.0.1";
      const isCanonical = host === "absensi-neon.pages.dev";
      if (!isLocal && !isCanonical && host.endsWith("absensi-neon.pages.dev")) {
        await clearOldWorkersAndCaches();
        const target = `${CANONICAL_APP_URL}${window.location.pathname || "/"}${window.location.search || ""}`;
        window.location.replace(target);
        return true;
      }
    } catch (_) {}
    return false;
  };

  const syncWithAdminAndCode = async () => {
    if (_isSyncing || !navigator.onLine) return;
    _isSyncing = true;
    try {
      const [verRes, syncRes] = await Promise.all([
        fetch(`/api/version?_t=${Date.now()}`, { cache: "no-store" }).catch(() => null),
        fetch(`/api/sync?since=0&mode=full&_t=${Date.now()}`, { cache: "no-store" }).catch(() => null),
      ]);

      const verData = verRes ? await verRes.json().catch(() => null) : null;
      const syncData = syncRes ? await syncRes.json().catch(() => null) : null;

      const latestBuild = String(verData?.buildId || "").trim();
      const latestServerCode = String(syncData?.serverCode || verData?.serverCode || "").trim();

      const prevBuild = localStorage.getItem(SEEN_BUILD_KEY) || "";
      const prevServer = localStorage.getItem(SEEN_SRV_KEY) || "";

      if (syncData?.ok && syncData?.state && typeof syncData.state === "object") {
        const origSet = (window as any).__mfrOrigSetItem || Storage.prototype.setItem;
        const localRaw = localStorage.getItem(deps.storagePrimaryKey);
        const localObj = localRaw ? JSON.parse(localRaw) : {};

        const delRecs = new Set<string>((syncData.state.deletedRecordIds || []).map(String));
        const delPhotos = new Set<string>((syncData.state.deletedPhotoKeys || []).map(String));
        const purgedUrls = new Set<string>((syncData.state.purgedPhotoUrls || []).map(String));

        const recMap = new Map<string, any>();
        for (const r of Array.isArray(localObj.records) ? localObj.records : []) {
          if (r?.id && !delRecs.has(String(r.id))) recMap.set(String(r.id), r);
        }
        for (const r of Array.isArray(syncData.state.records) ? syncData.state.records : []) {
          if (r?.id && !delRecs.has(String(r.id))) {
            const prev = recMap.get(String(r.id));
            const merged = prev ? { ...prev, ...r } : { ...r };
            for (const [f, s] of [
              ["photoIn", "in"],
              ["photoOut", "out"],
              ["izinPhoto", "izin"],
            ] as const) {
              const v = String(merged[f] || "");
              if (delPhotos.has(`${merged.id}:${s}`) || (v && purgedUrls.has(v))) {
                merged[f] = "";
                merged[`${f}FileId`] = "";
              }
            }
            recMap.set(String(merged.id), merged);
          }
        }

        const mergedState = {
          ...localObj,
          ...syncData.state,
          employees:
            Array.isArray(syncData.state.employees) && syncData.state.employees.length > 0
              ? syncData.state.employees
              : localObj.employees || [],
          departureBoards: Array.isArray(syncData.state.departureBoards)
            ? syncData.state.departureBoards
            : localObj.departureBoards || [],
          settings: {
            ...(localObj.settings || {}),
            ...(syncData.state.settings || {}),
            cooldownHours: 0,
            systemMasterLock: false,
          },
          records: Array.from(recMap.values()),
        };

        const serialized = JSON.stringify(mergedState);
        origSet.call(localStorage, deps.storagePrimaryKey, serialized);
        origSet.call(localStorage, deps.storageMirrorKey, serialized);

        if (deps.renderAll) {
          try {
            deps.renderAll();
          } catch (_) {}
        }
      }

      const codeChanged = Boolean(latestServerCode && prevServer && latestServerCode !== prevServer);
      const buildChanged = Boolean(latestBuild && prevBuild && latestBuild !== prevBuild);

      if (latestBuild) localStorage.setItem(SEEN_BUILD_KEY, latestBuild);
      if (latestServerCode) localStorage.setItem(SEEN_SRV_KEY, latestServerCode);

      if (codeChanged || buildChanged) {
        await clearOldWorkersAndCaches();
        window.location.reload();
      }
    } catch (_) {
    } finally {
      _isSyncing = false;
    }
  };

  enforceCanonicalHost().then((redirected) => {
    if (redirected) return;
    setTimeout(syncWithAdminAndCode, 200);
    setInterval(() => {
      if (document.visibilityState === "visible") syncWithAdminAndCode();
    }, 30000); // Kurangi request sinkronisasi berkala; sinkron tetap berjalan saat tab aktif kembali.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") syncWithAdminAndCode();
    });
    window.addEventListener("online", syncWithAdminAndCode);
  });
}
