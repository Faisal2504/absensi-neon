export function initServerV2Guard(deps: {
  getState: () => any;
  renderAll?: () => any;
  storagePrimaryKey: string;
  storageMirrorKey: string;
}) {
  if (typeof window === "undefined" || (window as any).__mfrV2GuardActive) return;
  (window as any).__mfrV2GuardActive = true;

  const CODE_KEY = "MFR_SERVER_CODE_ACTIVE";
  const DEFAULT_CODE = "MFR-V2-2026";
  const origSetItem = Storage.prototype.setItem;
  (window as any).__mfrOrigSetItem = origSetItem;

  // 1. Cegah QuotaExceededError di localStorage HP dengan memangkas base64 foto raksasa
  Storage.prototype.setItem = function (key: string, value: string) {
    let safeVal = value;
    try {
      if (this === window.localStorage && safeVal && safeVal.length > 350000 && safeVal.includes("data:image/")) {
        const obj = JSON.parse(safeVal);
        if (Array.isArray(obj?.records)) {
          obj.records = obj.records.slice(-120).map((r: any, idx: number, arr: any[]) => {
            if (idx < arr.length - 10) {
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
    } catch (_) {
      try {
        for (let i = window.localStorage.length - 1; i >= 0; i--) {
          const k = window.localStorage.key(i);
          if (k && k !== CODE_KEY && k !== deps.storagePrimaryKey) window.localStorage.removeItem(k);
        }
        origSetItem.call(this, key, safeVal);
      } catch (__) {}
    }
  };

  const wipeAllLegacyBrowserData = async (newCode: string) => {
    try {
      const keepKeys = new Set([CODE_KEY]);
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && !keepKeys.has(k)) localStorage.removeItem(k);
      }
      sessionStorage.clear();
      if ("caches" in window) {
        const cKeys = await caches.keys();
        await Promise.all(cKeys.map((k) => caches.delete(k)));
      }
      if ("indexedDB" in window && typeof indexedDB.databases === "function") {
        const dbs = await indexedDB.databases();
        for (const db of dbs) {
          if (db.name) indexedDB.deleteDatabase(db.name);
        }
      }
    } catch (_) {}
    origSetItem.call(localStorage, CODE_KEY, newCode);
  };

  const pullFreshV2 = async () => {
    try {
      const res = await fetch(`/api/sync?since=0&mode=full&_t=${Date.now()}`);
      const data = await res.json().catch(() => null);
      if (!data?.ok || !data?.state) return;
      const serverCode = String(data.serverCode || DEFAULT_CODE);
      const localCode = localStorage.getItem(CODE_KEY) || "";
      if (localCode !== serverCode) {
        await wipeAllLegacyBrowserData(serverCode);
      }
      const raw = JSON.stringify(data.state);
      origSetItem.call(localStorage, deps.storagePrimaryKey, raw);
      origSetItem.call(localStorage, deps.storageMirrorKey, raw);
      renderServerBadge(serverCode);
      if (deps.renderAll) {
        try { deps.renderAll(); } catch (_) {}
      }
    } catch (_) {}
  };

  // 2. Pastikan setiap klik Absen Masuk / Keluar langsung masuk ke Riwayat & Turso V2
  const todayWib = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const timeWib = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(11, 16);

  document.addEventListener(
    "click",
    (ev) => {
      const target = ev.target as HTMLElement | null;
      const btn = target?.closest("button") as HTMLButtonElement | null;
      if (!btn) return;
      const txt = (btn.textContent || "").trim();
      const isMasuk = /absen masuk|check.?in/i.test(txt);
      const isKeluar = /absen keluar|check.?out/i.test(txt);
      if (!isMasuk && !isKeluar) return;

      setTimeout(async () => {
        try {
          const st = deps.getState ? deps.getState() : { employees: [], records: [] };
          const sel = document.querySelector("select") as HTMLSelectElement | null;
          const empId = sel?.value || st.employees?.[0]?.id || "";
          const emp = (st.employees || []).find((e: any) => String(e.id) === String(empId)) || st.employees?.[0];
          if (!emp) return;

          const dKey = todayWib();
          const tNow = timeWib();
          const recId = `rec_${emp.id}_${dKey}`;
          const existing = (st.records || []).find(
            (r: any) => String(r.id) === recId || (String(r.empId) === String(emp.id) && String(r.dateKey) === dKey)
          );
          const photoEl = document.querySelector('img[src^="data:image/"]') as HTMLImageElement | null;
          const photoSrc = photoEl?.src || "";

          const rec = {
            ...(existing || {}),
            id: existing?.id || recId,
            empId: String(emp.id),
            empName: String(emp.name || "Karyawan"),
            dateKey: dKey,
            timeIn: isMasuk ? (existing?.timeIn || tNow) : (existing?.timeIn || tNow),
            timeOut: isKeluar ? tNow : (existing?.timeOut || ""),
            photoIn: isMasuk && photoSrc ? photoSrc : (existing?.photoIn || ""),
            photoOut: isKeluar && photoSrc ? photoSrc : (existing?.photoOut || ""),
            status: isKeluar ? "Selesai" : "Hadir",
            timestamp: Date.now(),
            updatedAt: Date.now(),
          };

          const upRes = await fetch("/api/absen", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ record: rec, role: "karyawan" }),
          });
          const upData = await upRes.json().catch(() => null);
          if (upData?.ok && Array.isArray(upData.records)) {
            const nextState = { ...st, records: upData.records };
            const raw = JSON.stringify(nextState);
            origSetItem.call(localStorage, deps.storagePrimaryKey, raw);
            origSetItem.call(localStorage, deps.storageMirrorKey, raw);
            if (deps.renderAll) {
              try { deps.renderAll(); } catch (_) {}
            }
          }
        } catch (_) {}
      }, 350);
    },
    true
  );

  // 3. Tampilkan Badge Kode Server Baru + Tombol Hapus Data Server Lama di Admin
  const renderServerBadge = (code: string) => {
    let bar = document.getElementById("mfr-server-v2-badge");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "mfr-server-v2-badge";
      bar.style.cssText =
        "position:sticky;top:0;z-index:9990;background:linear-gradient(90deg,#0f0c20,#1c1638);border-bottom:1px solid rgba(245,197,66,0.4);padding:6px 12px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;font-size:11px;color:#fde68a;";
      document.body.insertBefore(bar, document.body.firstChild);
    }
    const isAdmin = /PIN Admin|Kelola Karyawan|Galeri Bukti Foto/i.test(document.body?.innerText || "");
    bar.innerHTML = `
      <div>🟢 <strong>SERVER BARU AKTIF:</strong> <code style="background:#261f47;padding:2px 6px;border-radius:5px;color:#6ee7b7;font-weight:800;">${code}</code></div>
      ${
        isAdmin
          ? `<button type="button" id="mfr-btn-wipe-old-srv" style="background:#dc2626;color:#fff;border:none;border-radius:6px;padding:4px 9px;font-size:10px;font-weight:800;cursor:pointer;">🗑 Hapus Data Server Lama & Kode Baru</button>`
          : `<span style="color:#9ca3af;">Terhubung Real-Time ke Admin</span>`
      }
    `;
    const wipeBtn = document.getElementById("mfr-btn-wipe-old-srv");
    if (wipeBtn) {
      wipeBtn.onclick = async () => {
        if (!window.confirm("Hapus PERMANEN semua data absensi lama & terbitkan Kode Server baru untuk semua perangkat?")) return;
        const st = deps.getState ? deps.getState() : {};
        const newCode = `MFR-V2-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const r = await fetch("/api/server-reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ serverCode: newCode, employees: st.employees || [], settings: st.settings || {} }),
        });
        const j = await r.json().catch(() => null);
        if (j?.ok) {
          await wipeAllLegacyBrowserData(j.serverCode);
          window.location.reload();
        }
      };
    }
  };

  setTimeout(pullFreshV2, 150);
  setInterval(() => {
    if (document.visibilityState === "visible" && navigator.onLine) pullFreshV2();
  }, 3000);
}
