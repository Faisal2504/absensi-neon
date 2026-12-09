export function initServerV2Guard(deps: {
  getState: () => any;
  renderAll?: () => any;
  storagePrimaryKey: string;
  storageMirrorKey: string;
}) {
  if (typeof window === "undefined" || (window as any).__mfrV2GuardActive) return;
  (window as any).__mfrV2GuardActive = true;

  const CODE_KEY = "MFR_SERVER_CODE_ACTIVE";
  const origSetItem = Storage.prototype.setItem;
  (window as any).__mfrOrigSetItem = origSetItem;

  // 1. Cegah memori penuh di Android/Windows/PC tanpa menghapus catatan absen
  Storage.prototype.setItem = function (key: string, value: string) {
    let safeVal = value;
    try {
      if (this === window.localStorage && safeVal && safeVal.length > 400000 && safeVal.includes("data:image/")) {
        const obj = JSON.parse(safeVal);
        if (Array.isArray(obj?.records)) {
          obj.records = obj.records.map((r: any, idx: number, arr: any[]) => {
            if (idx < arr.length - 15) {
              const copy = { ...r };
              for (const f of ["photoIn", "photoOut", "izinPhoto"]) {
                if (typeof copy[f] === "string" && copy[f].startsWith("data:image/")) copy[f] = "";
              }
              return copy;
            }
            return r;
          });
          safeVal = JSON.stringify(obj);
        }
      }
    } catch (_) {}
    try {
      origSetItem.call(this, key, safeVal);
    } catch (_) {}
  };

  // Deteksi apakah benar-benar SUDAH MASUK ke dalam dasbor Admin (bukan halaman login)
  const isInsideAuthenticatedAdmin = () => {
    const loginInput = document.querySelector('input[type="password"], input[placeholder*="PIN Admin" i]') as HTMLElement | null;
    if (loginInput && loginInput.offsetParent !== null) return false;
    const bodyTxt = document.body?.innerText || "";
    const hasAdminTools = /Kelola Karyawan|Galeri Bukti Foto|Pengaturan Kantor|Export Laporan|Keluar Admin/i.test(bodyTxt);
    return hasAdminTools;
  };

  const isInsideEmployeePanel = () => {
    const loginInput = document.querySelector('input[type="password"], input[placeholder*="PIN Admin" i]') as HTMLElement | null;
    if (loginInput && loginInput.offsetParent !== null) return false;
    if (isInsideAuthenticatedAdmin()) return false;
    const bodyTxt = document.body?.innerText || "";
    return /Absen Masuk|Absen Keluar|Riwayat Presensi/i.test(bodyTxt);
  };

  let _activeServerCode = localStorage.getItem(CODE_KEY) || "MFR-CODE-LIVE";
  let _reloadingCode = false;

  const renderRoleScopedServerBar = () => {
    // Hapus banner lama jika ada
    const oldBar = document.getElementById("mfr-server-v2-badge");
    if (oldBar) oldBar.remove();

    // JANGAN TAMPILKAN APA PUN DI HALAMAN LOGIN
    if (!isInsideAuthenticatedAdmin() && !isInsideEmployeePanel()) {
      const adminCard = document.getElementById("mfr-admin-inside-server-bar");
      if (adminCard) adminCard.remove();
      const empCard = document.getElementById("mfr-emp-inside-server-bar");
      if (empCard) empCard.remove();
      return;
    }

    // 1. Jika di DALAM SERVER ADMIN (setelah login PIN)
    if (isInsideAuthenticatedAdmin()) {
      const empCard = document.getElementById("mfr-emp-inside-server-bar");
      if (empCard) empCard.remove();

      const targetContainer =
        (document.querySelector('[id*="admin-dashboard"], [id*="admin-panel"], main') as HTMLElement) ||
        document.body;
      let bar = document.getElementById("mfr-admin-inside-server-bar");
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "mfr-admin-inside-server-bar";
        bar.style.cssText =
          "margin:8px 0 12px 0;background:linear-gradient(90deg,#120e26,#1e183d);border:1.5px solid rgba(245,197,66,0.45);border-radius:12px;padding:9px 12px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;font-size:11px;color:#fde68a;";
        targetContainer.insertBefore(bar, targetContainer.firstChild);
      }
      bar.innerHTML = `
        <div>🟢 <strong>KODE SERVER AKTIF (ADMIN):</strong> <code style="background:#261f47;padding:2px 7px;border-radius:6px;color:#6ee7b7;font-weight:800;">${_activeServerCode}</code> <span style="color:#9ca3af;">• Always-On Android / Windows / PC</span></div>
        <div style="display:flex;gap:6px;align-items:center;">
          <button type="button" id="mfr-btn-sync-now-admin" style="background:#059669;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:10px;font-weight:800;cursor:pointer;">🔄 Sinkronkan Semua Perangkat</button>
          <button type="button" id="mfr-btn-wipe-old-srv" style="background:#991b1b;color:#fff;border:1px solid rgba(248,113,113,0.4);border-radius:6px;padding:5px 9px;font-size:10px;font-weight:700;cursor:pointer;">🗑 Reset Data Permanen (Admin)</button>
        </div>
      `;

      const syncBtn = document.getElementById("mfr-btn-sync-now-admin");
      if (syncBtn) {
        syncBtn.onclick = async () => {
          const st = deps.getState ? deps.getState() : {};
          await fetch("/api/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ state: st, role: "admin" }),
          }).catch(() => {});
          await pullCrossDeviceRealtime(true);
          syncBtn.textContent = "✓ Tersinkron";
          setTimeout(() => { syncBtn.textContent = "🔄 Sinkronkan Semua Perangkat"; }, 1500);
        };
      }

      const wipeBtn = document.getElementById("mfr-btn-wipe-old-srv");
      if (wipeBtn) {
        wipeBtn.onclick = async () => {
          if (!window.confirm("PERINGATAN ADMIN: Hapus permanen seluruh riwayat absensi lama?")) return;
          if (!window.confirm("Konfirmasi kedua: Data yang dihapus tidak bisa dikembalikan. Lanjutkan?")) return;
          const st = deps.getState ? deps.getState() : {};
          await fetch("/api/server-reset", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ employees: st.employees || [], settings: st.settings || {} }),
          });
          await pullCrossDeviceRealtime(true);
        };
      }
      return;
    }

    // 2. Jika di DALAM SERVER KARYAWAN (Hanya info kode koding aktif, TANPA tombol reset/hapus)
    if (isInsideEmployeePanel()) {
      const adminCard = document.getElementById("mfr-admin-inside-server-bar");
      if (adminCard) adminCard.remove();

      const targetContainer =
        (document.querySelector('[id*="karyawan"], [id*="absen"], main') as HTMLElement) ||
        document.body;
      let bar = document.getElementById("mfr-emp-inside-server-bar");
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "mfr-emp-inside-server-bar";
        bar.style.cssText =
          "margin:6px 0 10px 0;background:#120e26;border:1px solid rgba(110,231,183,0.35);border-radius:10px;padding:6px 10px;display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#d1d5db;";
        targetContainer.insertBefore(bar, targetContainer.firstChild);
      }
      bar.innerHTML = `
        <span>🟢 Terhubung Server Admin: <code style="color:#6ee7b7;font-weight:800;">${_activeServerCode}</code></span>
        <span style="color:#fde68a;font-size:10px;">Always-On Real-Time</span>
      `;
    }
  };

  // 3. Sinkronisasi Lintas Perangkat (Android, Windows, PC) tanpa mengunci perangkat
  const pullCrossDeviceRealtime = async (forceFull = false) => {
    if (!navigator.onLine || _reloadingCode) return;
    try {
      const res = await fetch(`/api/sync?since=${forceFull ? 0 : 0}&mode=full&_t=${Date.now()}`);
      const data = await res.json().catch(() => null);
      if (!data?.ok || !data?.state) return;

      const serverCode = String(data.serverCode || _activeServerCode);
      const prevCode = localStorage.getItem(CODE_KEY) || "";

      // Jika Admin baru saja mendorong koding baru dari Termux, otomatis segarkan cache tanpa menghapus data
      if (prevCode && prevCode !== serverCode) {
        _reloadingCode = true;
        origSetItem.call(localStorage, CODE_KEY, serverCode);
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        const raw = JSON.stringify(data.state);
        origSetItem.call(localStorage, deps.storagePrimaryKey, raw);
        origSetItem.call(localStorage, deps.storageMirrorKey, raw);
        window.location.reload();
        return;
      }

      _activeServerCode = serverCode;
      origSetItem.call(localStorage, CODE_KEY, serverCode);

      // Gabungkan seluruh data & foto lama maupun baru dari Turso ke perangkat (Android/Windows/PC)
      const localRaw = localStorage.getItem(deps.storagePrimaryKey);
      const localObj = localRaw ? JSON.parse(localRaw) : {};
      const delSet = new Set<string>((data.state.deletedRecordIds || []).map(String));
      const recMap = new Map<string, any>();

      for (const r of (Array.isArray(localObj.records) ? localObj.records : [])) {
        if (r?.id && !delSet.has(String(r.id))) recMap.set(String(r.id), r);
      }
      for (const r of (Array.isArray(data.state.records) ? data.state.records : [])) {
        if (r?.id && !delSet.has(String(r.id))) {
          const prev = recMap.get(String(r.id));
          recMap.set(String(r.id), prev ? { ...prev, ...r } : r);
        }
      }

      const mergedState = {
        ...localObj,
        ...data.state,
        settings: {
          ...(localObj.settings || {}),
          ...(data.state.settings || {}),
          cooldownHours: 0,
          systemMasterLock: false,
        },
        records: Array.from(recMap.values()),
      };

      const serialized = JSON.stringify(mergedState);
      origSetItem.call(localStorage, deps.storagePrimaryKey, serialized);
      origSetItem.call(localStorage, deps.storageMirrorKey, serialized);
      renderRoleScopedServerBar();
      if (deps.renderAll) {
        try { deps.renderAll(); } catch (_) {}
      }
    } catch (_) {}
  };

  setTimeout(() => {
    renderRoleScopedServerBar();
    pullCrossDeviceRealtime(true);
  }, 250);

  setInterval(() => {
    renderRoleScopedServerBar();
    if (document.visibilityState === "visible") pullCrossDeviceRealtime(false);
  }, 15000); // Kurangi polling penuh dari tiap 2,5 detik menjadi tiap 15 detik.
}
