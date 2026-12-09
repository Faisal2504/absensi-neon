import { renderMpiQrCanvas, parseScheduleTextFlexible, ParsedScheduleRow } from "./mpi-qr-engine";

export function initMpiScheduleAndQrEngine(deps: {
  getState: () => any;
  saveState?: (...args: any[]) => any;
  renderAll?: () => any;
  storagePrimaryKey?: string;
  storageMirrorKey?: string;
}) {
  if (typeof window === "undefined" || (window as any).__mfrMpiEngineReady) return;
  (window as any).__mfrMpiEngineReady = true;

  const P_KEY = deps.storagePrimaryKey || "absensi_neon_state_v1";
  const M_KEY = deps.storageMirrorKey || "absensi_neon_state_mirror_v1";

  const todayWib = () => {
    const d = new Date(Date.now() + 7 * 3600 * 1000);
    return d.toISOString().slice(0, 10);
  };

  const nowTimeWib = () => {
    const d = new Date(Date.now() + 7 * 3600 * 1000);
    return d.toISOString().slice(11, 16);
  };

  const esc = (s: any) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const persistAndBroadcastAdmin = async (nextState: any) => {
    const raw = JSON.stringify(nextState);
    try {
      const orig = (window as any).__mfrOrigSetItem || Storage.prototype.setItem;
      orig.call(window.localStorage, P_KEY, raw);
      orig.call(window.localStorage, M_KEY, raw);
    } catch (_) {
      try {
        localStorage.setItem(P_KEY, raw);
        localStorage.setItem(M_KEY, raw);
      } catch (__) {}
    }
    if (deps.saveState) {
      try { deps.saveState(nextState, true, false, true); } catch (_) {}
    }
    if (deps.renderAll) {
      try { deps.renderAll(); } catch (_) {}
    }
    await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: nextState, role: "admin" }),
    }).catch(() => {});
  };

  const applyScheduleRowsToAllPanels = async (rows: ParsedScheduleRow[], globalAnnouncement?: string) => {
    if (!rows.length && !globalAnnouncement) return 0;
    const st = deps.getState ? deps.getState() : { employees: [], departureBoards: [], settings: {} };
    const emps = Array.isArray(st.employees) ? [...st.employees] : [];
    const boards = Array.isArray(st.departureBoards) ? [...st.departureBoards] : [];
    const defDate = todayWib();

    for (const row of rows) {
      const targetName = row.empName.toLowerCase();
      let empIdx = emps.findIndex(
        (e: any) =>
          (row.empId && String(e?.id || e?.nik || "").toLowerCase() === row.empId.toLowerCase()) ||
          (targetName && String(e?.name || "").toLowerCase() === targetName)
      );
      if (empIdx < 0 && targetName) {
        empIdx = emps.findIndex((e: any) => String(e?.name || "").toLowerCase().includes(targetName));
      }
      if (empIdx < 0 && row.empName) {
        emps.push({
          id: row.empId || "emp_" + Date.now() + "_" + Math.floor(Math.random() * 999),
          name: row.empName,
          role: "Karyawan",
        });
        empIdx = emps.length - 1;
      }

      if (empIdx >= 0) {
        const cur = { ...emps[empIdx] };
        const dKey = row.dateKey || defDate;
        const schedMap = { ...(cur.scheduleByDate || {}) };
        schedMap[dKey] = {
          shift: row.shift,
          timeIn: row.timeIn,
          timeOut: row.timeOut,
          route: row.route,
          announcement: row.announcement || globalAnnouncement || "",
        };
        emps[empIdx] = {
          ...cur,
          shift: row.shift,
          shiftName: row.shift,
          shiftStart: row.timeIn,
          shiftEnd: row.timeOut,
          timeIn: row.timeIn,
          timeOut: row.timeOut,
          departureTime: row.timeIn,
          route: row.route || cur.route || "",
          announcement: row.announcement || globalAnnouncement || cur.announcement || "",
          scheduleByDate: schedMap,
        };
      }

      const matchedEmp = empIdx >= 0 ? emps[empIdx] : null;
      const bEmpId = String(matchedEmp?.id || row.empId || row.empName);
      const bEmpName = String(matchedEmp?.name || row.empName);
      const bDate = row.dateKey || defDate;
      const bIdx = boards.findIndex(
        (b: any) => String(b?.empId || b?.empName) === bEmpId && String(b?.dateKey || b?.date || bDate) === bDate
      );
      const boardItem = {
        id: bIdx >= 0 ? boards[bIdx].id : "brd_" + bEmpId + "_" + bDate,
        empId: bEmpId,
        empName: bEmpName,
        dateKey: bDate,
        date: bDate,
        shift: row.shift,
        departureTime: row.timeIn,
        timeIn: row.timeIn,
        timeOut: row.timeOut,
        route: row.route || "Operasional Utama",
        announcement: row.announcement || globalAnnouncement || "",
        updatedAt: Date.now(),
      };
      if (bIdx >= 0) boards[bIdx] = { ...boards[bIdx], ...boardItem };
      else boards.push(boardItem);
    }

    const nextSettings = {
      ...(st.settings || {}),
      ...(globalAnnouncement !== undefined ? { boardAnnouncement: globalAnnouncement } : {}),
    };

    const nextState = {
      ...st,
      employees: emps,
      departureBoards: boards,
      departureBoardsUpdatedAt: Date.now(),
      settings: nextSettings,
    };

    await persistAndBroadcastAdmin(nextState);
    renderAdminMpiHub();
    return rows.length;
  };

  const getQrToken = (st: any) => {
    const tok = String(st?.settings?.mpiQrToken || "MPI-2026-MASTER").trim();
    return tok || "MPI-2026-MASTER";
  };

  const buildMpiQrPayload = (st: any) => {
    const tok = getQrToken(st);
    return `MPI-ABSEN|v1|${tok}`;
  };

  const submitQrAttendanceForEmployee = async (empId: string, rawCode: string) => {
    const st = deps.getState ? deps.getState() : { employees: [], records: [], settings: {} };
    const expectedToken = getQrToken(st);
    const clean = String(rawCode || "").trim();
    const valid =
      clean.includes("MPI-ABSEN") ||
      clean.toUpperCase() === expectedToken.toUpperCase() ||
      clean.toUpperCase().startsWith("MPI-");
    if (!valid) {
      return { ok: false, msg: "Kode QR tidak valid. Pastikan memindai MPI QR Code dari Admin." };
    }

    const emp = (st.employees || []).find((e: any) => String(e?.id) === String(empId)) || (st.employees || [])[0];
    if (!emp) return { ok: false, msg: "Pilih nama karyawan terlebih dahulu." };

    const dKey = todayWib();
    const tNow = nowTimeWib();
    const recId = `rec_${emp.id}_${dKey}`;
    const existing = (st.records || []).find(
      (r: any) => String(r?.id) === recId || (String(r?.empId) === String(emp.id) && String(r?.dateKey) === dKey)
    );

    const isCheckOut = Boolean(existing && existing.timeIn && !existing.timeOut);
    const updatedRec = {
      ...(existing || {}),
      id: existing?.id || recId,
      empId: String(emp.id),
      empName: String(emp.name || "Karyawan"),
      dateKey: dKey,
      timeIn: isCheckOut ? existing.timeIn : tNow,
      timeOut: isCheckOut ? tNow : existing?.timeOut || "",
      status: "Hadir (MPI QR)",
      method: "MPI_QR_CODE",
      qrVerified: true,
      note: isCheckOut ? "Absen Keluar via MPI QR Code" : "Absen Masuk via MPI QR Code",
      timestamp: Date.now(),
      updatedAt: Date.now(),
    };

    const nextRecords = existing
      ? (st.records || []).map((r: any) => (String(r?.id) === String(updatedRec.id) ? updatedRec : r))
      : [...(st.records || []), updatedRec];

    const nextState = { ...st, records: nextRecords };
    const raw = JSON.stringify(nextState);
    try {
      const orig = (window as any).__mfrOrigSetItem || Storage.prototype.setItem;
      orig.call(window.localStorage, P_KEY, raw);
      orig.call(window.localStorage, M_KEY, raw);
    } catch (_) {}

    if (typeof (window as any).pushEmployeeAttendanceRealtime === "function") {
      await (window as any).pushEmployeeAttendanceRealtime(updatedRec);
    } else {
      await fetch("/api/absen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ record: updatedRec, role: "karyawan" }),
      }).catch(() => {});
    }
    if (deps.renderAll) {
      try { deps.renderAll(); } catch (_) {}
    }
    return {
      ok: true,
      msg: `${isCheckOut ? "Absen Keluar" : "Absen Masuk"} (${updatedRec.empName}) pukul ${tNow} berhasil via MPI QR Code!`,
    };
  };

  function renderAdminMpiHub() {
    const isAdmin =
      Boolean(document.querySelector('[id*="admin-panel"], [id*="admin-dashboard"]')) ||
      /PIN Admin|Kelola Karyawan|Galeri Bukti Foto/i.test(document.body?.innerText || "");
    if (!isAdmin) return;

    const anchor =
      (document.querySelector('[id*="departure"], [id*="jadwal"], [id*="shift"]') as HTMLElement) ||
      (Array.from(document.querySelectorAll("h2,h3,div")).find((el) =>
        /Papan Jadwal|Editor Jadwal|Kelola Karyawan/i.test(el.textContent || "")
      ) as HTMLElement);
    if (!anchor || !anchor.parentElement) return;

    let hub = document.getElementById("mfr-mpi-admin-hub");
    if (!hub) {
      hub = document.createElement("div");
      hub.id = "mfr-mpi-admin-hub";
      hub.style.cssText =
        "margin:14px 0;background:#131024;border:1.5px solid rgba(245,197,66,0.45);border-radius:16px;padding:14px;color:#fff;";
      anchor.parentElement.insertBefore(hub, anchor.nextSibling);
    }

    const st = deps.getState ? deps.getState() : { employees: [], departureBoards: [], settings: {} };
    const qrOn = st?.settings?.qrAttendanceEnabled !== false;
    const token = getQrToken(st);
    const annText = String(st?.settings?.boardAnnouncement || "");
    const emps = Array.isArray(st.employees) ? st.employees : [];
    const boards = Array.isArray(st.departureBoards) ? st.departureBoards : [];

    const empRowsHtml = emps
      .map((e: any) => {
        const b = boards.find((x: any) => String(x?.empId) === String(e.id));
        const shiftVal = b?.shift || e.shift || "Pagi";
        const inVal = b?.timeIn || e.timeIn || e.shiftStart || "08:00";
        const outVal = b?.timeOut || e.timeOut || e.shiftEnd || "17:00";
        const routeVal = b?.route || e.route || "";
        return `<div data-mpi-emp-row="${esc(e.id)}" style="display:grid;grid-template-columns:1.2fr 0.9fr 0.8fr 0.8fr 1fr auto;gap:6px;align-items:center;background:#1b1733;padding:7px;border-radius:10px;margin-bottom:6px;font-size:11px;">
          <strong style="color:#fde68a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(e.name)}</strong>
          <input data-f="shift" value="${esc(shiftVal)}" placeholder="Shift" style="background:#0f0d1d;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:6px;padding:5px;width:100%;" />
          <input data-f="in" value="${esc(inVal)}" placeholder="08:00" style="background:#0f0d1d;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:6px;padding:5px;width:100%;" />
          <input data-f="out" value="${esc(outVal)}" placeholder="17:00" style="background:#0f0d1d;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:6px;padding:5px;width:100%;" />
          <input data-f="route" value="${esc(routeVal)}" placeholder="Rute/Tujuan" style="background:#0f0d1d;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:6px;padding:5px;width:100%;" />
          <button type="button" data-mpi-save-emp="${esc(e.id)}" style="background:#059669;color:#fff;border:none;border-radius:6px;padding:6px 8px;font-weight:700;cursor:pointer;">Simpan</button>
        </div>`;
      })
      .join("");

    hub.innerHTML = `
      {/* Papan Jadwal Keberangkatan khusus Admin */}
{role === 'admin' && (
<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,0.12);">
        <div>
          <div style="font-size:15px;font-weight:800;color:#f5c542;">📋 Papan Jadwal Keberangkatan, Pengumuman & MPI QR Code</div>
          <div style="font-size:11px;color:#9ca3af;">Sinkron dinamis 2 arah: Import File ↔ Editor Shift Manual ↔ Saklar QR ↔ Server Karyawan</div>
        </div>
        <button type="button" id="mfr-saklar-qr-btn" style="padding:8px 14px;border-radius:999px;font-size:12px;font-weight:800;border:1.5px solid ${qrOn ? "#10b981" : "#6b7280"};background:${qrOn ? "rgba(16,185,129,0.2)" : "#1f2937"};color:${qrOn ? "#6ee7b7" : "#d1d5db"};cursor:pointer;">
          🔘 Saklar QR: ${qrOn ? "ON (AKTIF)" : "OFF (CADANGAN)"}
        </button>
      </div>
)}

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:12px;">
        <div style="background:#0f0d1d;border:1px solid rgba(245,197,66,0.3);border-radius:12px;padding:12px;text-align:center;">
          <div style="font-size:13px;font-weight:800;color:#fde68a;margin-bottom:8px;">📲 MPI QR Code (Absen Karyawan)</div>
          <canvas id="mfr-mpi-qr-canvas" style="max-width:220px;width:100%;height:auto;border-radius:12px;margin:0 auto;display:block;"></canvas>
          <div style="display:flex;gap:6px;margin-top:10px;">
            <button type="button" id="mfr-dl-mpi-qr" style="flex:1;background:linear-gradient(135deg,#f5c542,#d97706);color:#111;border:none;border-radius:9px;padding:9px;font-size:12px;font-weight:800;cursor:pointer;">⬇ Download MPI QR Code</button>
            <button type="button" id="mfr-regen-mpi-qr" style="background:#26213d;color:#e5e7eb;border:1px solid rgba(255,255,255,0.2);border-radius:9px;padding:9px 10px;font-size:11px;font-weight:700;cursor:pointer;">🔄 Token</button>
          </div>
        </div>

        <div style="background:#0f0d1d;border:1px solid rgba(255,255,255,0.14);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:13px;font-weight:800;color:#93c5fd;">📂 Import Jadwal dari File & Pengumuman</div>
          <div style="font-size:11px;color:#9ca3af;">Format kolom fleksibel: <code>Nama, Shift, Masuk, Pulang, Rute, Pengumuman</code> (.csv / .txt / .json)</div>
          <input type="file" id="mfr-sched-file-inp" accept=".csv,.txt,.json,.tsv" style="background:#19162b;color:#fff;padding:7px;border-radius:8px;font-size:11px;border:1px dashed rgba(245,197,66,0.45);" />
          <textarea id="mfr-board-ann-inp" rows="2" placeholder="Tulis pengumuman papan keberangkatan untuk semua karyawan..." style="background:#19162b;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:7px;font-size:12px;">${esc(annText)}</textarea>
          <button type="button" id="mfr-save-ann-btn" style="background:#1d4ed8;color:#fff;border:none;border-radius:8px;padding:8px;font-size:12px;font-weight:700;cursor:pointer;">📢 Perbarui Pengumuman & Papan Keberangkatan</button>
        </div>
      </div>

      <div style="background:#0f0d1d;border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:10px;">
        <div style="font-size:12px;font-weight:800;color:#fde68a;margin-bottom:8px;">🛠 Editor Jadwal Shift Manual Per Karyawan (Otomatis Sinkron ke Papan Keberangkatan)</div>
        <div style="max-height:240px;overflow-y:auto;">${empRowsHtml || '<div style="font-size:11px;color:#9ca3af;">Belum ada data karyawan.</div>'}</div>
      </div>
    `;

    const cv = document.getElementById("mfr-mpi-qr-canvas") as HTMLCanvasElement | null;
    if (cv) renderMpiQrCanvas(cv, buildMpiQrPayload(st), token);

    const dlBtn = document.getElementById("mfr-dl-mpi-qr");
    if (dlBtn && cv) {
      dlBtn.onclick = () => {
        const a = document.createElement("a");
        a.href = cv.toDataURL("image/png");
        a.download = "MPI-QR-Code.png";
        a.click();
      };
    }

    const regenBtn = document.getElementById("mfr-regen-mpi-qr");
    if (regenBtn) {
      regenBtn.onclick = async () => {
        const cur = deps.getState();
        const newTok = "MPI-" + Math.random().toString(36).slice(2, 7).toUpperCase();
        await persistAndBroadcastAdmin({
          ...cur,
          settings: { ...(cur.settings || {}), mpiQrToken: newTok },
        });
        renderAdminMpiHub();
      };
    }

    const swBtn = document.getElementById("mfr-saklar-qr-btn");
    if (swBtn) {
      swBtn.onclick = async () => {
        const cur = deps.getState();
        const nextVal = !(cur?.settings?.qrAttendanceEnabled !== false);
        await persistAndBroadcastAdmin({
          ...cur,
          settings: { ...(cur.settings || {}), qrAttendanceEnabled: nextVal },
        });
        renderAdminMpiHub();
      };
    }

    const fileInp = document.getElementById("mfr-sched-file-inp") as HTMLInputElement | null;
    if (fileInp) {
      fileInp.onchange = async () => {
        const file = fileInp.files?.[0];
        if (!file) return;
        const text = await file.text();
        const parsed = parseScheduleTextFlexible(text, todayWib());
        const ann = (document.getElementById("mfr-board-ann-inp") as HTMLTextAreaElement)?.value;
        const cnt = await applyScheduleRowsToAllPanels(parsed, ann);
        alert(`✓ ${cnt} jadwal karyawan dari file "${file.name}" berhasil diterapkan ke Papan Keberangkatan & Editor Shift!`);
      };
    }

    const annBtn = document.getElementById("mfr-save-ann-btn");
    if (annBtn) {
      annBtn.onclick = async () => {
        const cur = deps.getState();
        const ann = (document.getElementById("mfr-board-ann-inp") as HTMLTextAreaElement)?.value || "";
        await persistAndBroadcastAdmin({
          ...cur,
          departureBoardsUpdatedAt: Date.now(),
          settings: { ...(cur.settings || {}), boardAnnouncement: ann },
        });
        alert("✓ Pengumuman papan keberangkatan berhasil disinkronkan ke semua karyawan!");
      };
    }

    hub.querySelectorAll("[data-mpi-save-emp]").forEach((btn: any) => {
      btn.onclick = async () => {
        const empId = btn.getAttribute("data-mpi-save-emp");
        const rowEl = hub!.querySelector(`[data-mpi-emp-row="${empId}"]`);
        if (!rowEl) return;
        const cur = deps.getState();
        const emp = (cur.employees || []).find((x: any) => String(x.id) === String(empId));
        const shift = (rowEl.querySelector('[data-f="shift"]') as HTMLInputElement)?.value || "Pagi";
        const timeIn = (rowEl.querySelector('[data-f="in"]') as HTMLInputElement)?.value || "08:00";
        const timeOut = (rowEl.querySelector('[data-f="out"]') as HTMLInputElement)?.value || "17:00";
        const route = (rowEl.querySelector('[data-f="route"]') as HTMLInputElement)?.value || "";
        await applyScheduleRowsToAllPanels([
          {
            empId: String(empId),
            empName: String(emp?.name || ""),
            dateKey: todayWib(),
            shift,
            timeIn,
            timeOut,
            route,
            announcement: String(cur?.settings?.boardAnnouncement || ""),
          },
        ]);
        btn.textContent = "✓ Tersimpan";
        setTimeout(() => { btn.textContent = "Simpan"; }, 1500);
      };
    });
  }

  function renderEmployeeQrAndBoard() {
    const isAdmin = /PIN Admin|Kelola Karyawan|Galeri Bukti Foto/i.test(document.body?.innerText || "");
    if (isAdmin) return;

    const absenPanel =
      (document.querySelector('[id*="absen"], [id*="karyawan"]') as HTMLElement) ||
      (document.querySelector("main, .container, body > div") as HTMLElement);
    if (!absenPanel) return;

    const st = deps.getState ? deps.getState() : { employees: [], departureBoards: [], settings: {} };
    const qrOn = st?.settings?.qrAttendanceEnabled !== false;
    const emps = Array.isArray(st.employees) ? st.employees : [];
    const boards = Array.isArray(st.departureBoards) ? st.departureBoards : [];
    const ann = String(st?.settings?.boardAnnouncement || "").trim();

    let box = document.getElementById("mfr-emp-qr-board-box");
    if (!box) {
      box = document.createElement("div");
      box.id = "mfr-emp-qr-board-box";
      box.style.cssText =
        "margin:12px 0;background:#131024;border:1.5px solid rgba(245,197,66,0.4);border-radius:16px;padding:12px;color:#fff;";
      absenPanel.appendChild(box);
    }

    const empSel = document.querySelector("select") as HTMLSelectElement | null;
    const activeEmpId = empSel?.value || (emps[0]?.id ? String(emps[0].id) : "");
    const activeEmp = emps.find((e: any) => String(e.id) === activeEmpId) || emps[0];
    const activeBoard = boards.find((b: any) => String(b?.empId) === String(activeEmp?.id));

    const shiftInfo = activeBoard || activeEmp;
    const empOpts = emps
      .map((e: any) => `<option value="${esc(e.id)}" ${String(e.id) === String(activeEmp?.id) ? "selected" : ""}>${esc(e.name)}</option>`)
      .join("");

    box.innerHTML = `
      ${ann ? `<div style="background:rgba(245,197,66,0.16);border-left:4px solid #f5c542;padding:8px 10px;border-radius:8px;font-size:12px;color:#fde68a;margin-bottom:10px;">📢 <strong>Pengumuman:</strong> ${esc(ann)}</div>` : ""}
      ${shiftInfo ? `<div style="background:#1b1733;border-radius:10px;padding:9px 10px;margin-bottom:10px;font-size:12px;">
        <div style="font-weight:800;color:#fde68a;">🗓 Jadwal Anda (${esc(shiftInfo.empName || shiftInfo.name || "")})</div>
        <div style="color:#d1d5db;margin-top:3px;">Shift: <strong>${esc(shiftInfo.shift || "Pagi")}</strong> • Masuk/Berangkat: <strong style="color:#34d399;">${esc(shiftInfo.timeIn || shiftInfo.departureTime || "08:00")}</strong> • Pulang: <strong>${esc(shiftInfo.timeOut || "17:00")}</strong>${shiftInfo.route ? ` • Rute: <strong style="color:#93c5fd;">${esc(shiftInfo.route)}</strong>` : ""}</div>
      </div>` : ""}
      <div style="background:#0f0d1d;border:1px solid rgba(16,185,129,0.35);border-radius:12px;padding:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:13px;font-weight:800;color:#6ee7b7;">📲 Absen via MPI QR Code ${qrOn ? "(Aktif)" : "(Mode Cadangan Foto)"}</span>
        </div>
        <select id="mfr-qr-emp-pick" style="width:100%;background:#19162b;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:7px;font-size:12px;margin-bottom:8px;">${empOpts}</select>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
          <button type="button" id="mfr-scan-cam-btn" style="background:#059669;color:#fff;border:none;border-radius:8px;padding:8px;font-size:11px;font-weight:800;cursor:pointer;">📷 Scan Kamera QR</button>
          <label style="background:#1d4ed8;color:#fff;border-radius:8px;padding:8px;font-size:11px;font-weight:800;text-align:center;cursor:pointer;">
            🖼 Upload Gambar QR
            <input type="file" id="mfr-scan-img-inp" accept="image/*" style="display:none;" />
          </label>
        </div>
        <video id="mfr-qr-video" playsinline style="display:none;width:100%;max-height:200px;border-radius:10px;background:#000;margin-bottom:8px;"></video>
        <div style="display:flex;gap:6px;">
          <input id="mfr-qr-manual-code" placeholder="Atau ketik Kode Cadangan MPI-..." style="flex:1;background:#19162b;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:7px;font-size:12px;" />
          <button type="button" id="mfr-qr-submit-code" style="background:linear-gradient(135deg,#f5c542,#d97706);color:#111;border:none;border-radius:8px;padding:7px 12px;font-size:12px;font-weight:800;cursor:pointer;">Absen QR</button>
        </div>
        <div id="mfr-qr-status-msg" style="font-size:11px;color:#fde68a;margin-top:6px;"></div>
      </div>
    `;

    const msgEl = document.getElementById("mfr-qr-status-msg");
    const getPickedEmp = () => (document.getElementById("mfr-qr-emp-pick") as HTMLSelectElement)?.value || activeEmpId;

    const subBtn = document.getElementById("mfr-qr-submit-code");
    if (subBtn) {
      subBtn.onclick = async () => {
        const code = (document.getElementById("mfr-qr-manual-code") as HTMLInputElement)?.value || "";
        const res = await submitQrAttendanceForEmployee(getPickedEmp(), code);
        if (msgEl) msgEl.textContent = res.msg;
      };
    }

    const imgInp = document.getElementById("mfr-scan-img-inp") as HTMLInputElement | null;
    if (imgInp) {
      imgInp.onchange = async () => {
        const f = imgInp.files?.[0];
        if (!f) return;
        const BD = (window as any).BarcodeDetector;
        if (!BD) {
          if (msgEl) msgEl.textContent = "Browser tidak mendukung baca gambar QR otomatis, silakan masukkan Kode Cadangan MPI di bawah gambar QR.";
          return;
        }
        try {
          const bmp = await createImageBitmap(f);
          const det = new BD({ formats: ["qr_code"] });
          const codes = await det.detect(bmp);
          if (codes?.[0]?.rawValue) {
            const res = await submitQrAttendanceForEmployee(getPickedEmp(), codes[0].rawValue);
            if (msgEl) msgEl.textContent = res.msg;
          } else if (msgEl) {
            msgEl.textContent = "QR tidak terbaca pada gambar. Coba gambar MPI QR Code yang lebih jelas.";
          }
        } catch (_) {
          if (msgEl) msgEl.textContent = "Gagal membaca gambar QR.";
        }
      };
    }

    const camBtn = document.getElementById("mfr-scan-cam-btn");
    if (camBtn) {
      camBtn.onclick = async () => {
        const video = document.getElementById("mfr-qr-video") as HTMLVideoElement | null;
        const BD = (window as any).BarcodeDetector;
        if (!video || !BD || !navigator.mediaDevices?.getUserMedia) {
          if (msgEl) msgEl.textContent = "Kamera QR tidak tersedia di browser ini. Gunakan Upload Gambar QR atau ketik Kode Cadangan MPI.";
          return;
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
          video.style.display = "block";
          video.srcObject = stream;
          await video.play();
          const det = new BD({ formats: ["qr_code"] });
          const timer = setInterval(async () => {
            try {
              const found = await det.detect(video);
              if (found?.[0]?.rawValue) {
                clearInterval(timer);
                stream.getTracks().forEach((t) => t.stop());
                video.style.display = "none";
                const res = await submitQrAttendanceForEmployee(getPickedEmp(), found[0].rawValue);
                if (msgEl) msgEl.textContent = res.msg;
              }
            } catch (_) {}
          }, 500);
        } catch (_) {
          if (msgEl) msgEl.textContent = "Izin kamera ditolak/bermasalah. Gunakan Upload Gambar QR atau Kode Cadangan MPI.";
        }
      };
    }
  }

  setTimeout(() => {
    renderAdminMpiHub();
    renderEmployeeQrAndBoard();
  }, 800);
  setInterval(() => {
    if (document.visibilityState === "visible") {
      if (!document.getElementById("mfr-mpi-admin-hub")) renderAdminMpiHub();
      if (!document.getElementById("mfr-emp-qr-board-box")) renderEmployeeQrAndBoard();
    }
  }, 3000);
}
