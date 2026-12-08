export function initSeparatedPhotoGallery(deps: {
  getState: () => any;
  saveState?: (...args: any[]) => any;
  renderAll?: () => any;
}) {
  if (typeof window === "undefined" || (window as any)._mfrSepGalReady) return;
  (window as any)._mfrSepGalReady = true;

  const selectedKeys = new Set<string>();
  let filterEmp = "ALL";
  let filterSide = "ALL";
  let filterDate = "";

  const esc = (s: any) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  function extractGps(r: any, side: string) {
    if (!r) return { label: "", mapUrl: "" };
    let lat: any = null;
    let lng: any = null;
    let loc = "";
    let directUrl = "";
    if (side === "in") {
      lat = r.latIn ?? r.inLat ?? r.gpsInLat ?? r.gpsIn?.lat ?? r.lat ?? r.latitude;
      lng = r.lngIn ?? r.inLng ?? r.gpsInLng ?? r.gpsIn?.lng ?? r.lng ?? r.longitude;
      loc = String(r.locIn || r.locationIn || r.addressIn || r.location || "").trim();
      directUrl = String(r.mapUrlIn || r.gpsInUrl || r.mapsUrlIn || "").trim();
    } else if (side === "out") {
      lat = r.latOut ?? r.outLat ?? r.gpsOutLat ?? r.gpsOut?.lat;
      lng = r.lngOut ?? r.outLng ?? r.gpsOutLng ?? r.gpsOut?.lng;
      loc = String(r.locOut || r.locationOut || r.addressOut || "").trim();
      directUrl = String(r.mapUrlOut || r.gpsOutUrl || r.mapsUrlOut || "").trim();
    } else {
      lat = r.latIzin ?? r.lat ?? r.latitude;
      lng = r.lngIzin ?? r.lng ?? r.longitude;
      loc = String(r.izinReason || r.reason || r.location || "").trim();
    }
    const nLat = Number(lat);
    const nLng = Number(lng);
    const okCoord =
      Number.isFinite(nLat) &&
      Number.isFinite(nLng) &&
      (Math.abs(nLat) > 0.0001 || Math.abs(nLng) > 0.0001);
    const mapUrl = directUrl || (okCoord ? `https://www.google.com/maps?q=${nLat},${nLng}` : "");
    const coordStr = okCoord ? `${nLat.toFixed(5)}, ${nLng.toFixed(5)}` : "";
    return { label: [coordStr, loc].filter(Boolean).join(" • "), mapUrl };
  }

  function collectItems() {
    const st = deps.getState ? deps.getState() : { records: [], employees: [], deletedPhotoKeys: [] };
    const delKeys = new Set<string>((st.deletedPhotoKeys || []).map(String));
    const empMap: { [id: string]: any } = {};
    for (const e of st.employees || []) {
      if (e?.id) empMap[String(e.id)] = e;
    }
    const items: any[] = [];
    for (const r of st.records || []) {
      if (!r?.id) continue;
      const recId = String(r.id);
      const empId = String(r.empId || r.employeeId || "unknown");
      const empObj = empMap[empId] || {};
      const empName = String(r.empName || empObj.name || `Karyawan ${empId}`);
      const empRole = String(empObj.role || empObj.position || r.role || "").trim();
      const dateKey = String(r.dateKey || r.date || "").trim();
      const defs = [
        { side: "in", field: "photoIn", time: r.timeIn || "-" },
        { side: "out", field: "photoOut", time: r.timeOut || "-" },
        { side: "izin", field: "izinPhoto", time: r.timeIn || "Izin" },
      ];
      for (const d of defs) {
        const key = `${recId}:${d.side}`;
        const url = typeof r[d.field] === "string" ? r[d.field].trim() : "";
        if (!url || delKeys.has(key)) continue;
        const gps = extractGps(r, d.side);
        items.push({
          key,
          recordId: recId,
          side: d.side,
          empId,
          empName,
          empRole,
          dateKey,
          time: String(d.time || "-"),
          url,
          fileId: String(r[`${d.field}FileId`] || ""),
          gpsLabel: gps.label,
          mapUrl: gps.mapUrl,
          ts: Number(r.timestamp || r.updatedAt || 0),
        });
      }
    }
    items.sort((a: any, b: any) => b.ts - a.ts || b.dateKey.localeCompare(a.dateKey));
    return items;
  }

  async function purgeOne(item: any) {
    if (typeof (window as any).purgePhotoPermanently === "function") {
      await (window as any).purgePhotoPermanently({
        recordId: item.recordId,
        side: item.side,
        photoUrl: item.url,
        fileId: item.fileId,
      });
    } else {
      await fetch("/api/photo-purge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recordId: item.recordId,
          side: item.side,
          photoUrl: item.url,
          fileId: item.fileId,
        }),
      }).catch(() => {});
    }
  }

}
