function gfMul(a: number, b: number): number {
  let r = 0;
  for (let i = 0; i < 8; i++) {
    if (b & 1) r ^= a;
    const hi = a & 0x80;
    a = (a << 1) & 0xff;
    if (hi) a ^= 0x11d;
    b >>= 1;
  }
  return r;
}

function rsEncode(data: number[], ecLen: number): number[] {
  let gen = [1];
  let alpha = 1;
  for (let i = 0; i < ecLen; i++) {
    const nxt = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      nxt[j] ^= gen[j];
      nxt[j + 1] ^= gfMul(gen[j], alpha);
    }
    gen = nxt;
    alpha = gfMul(alpha, 2);
  }
  const rem = new Array(ecLen).fill(0);
  for (const b of data) {
    const f = b ^ rem[0];
    rem.shift();
    rem.push(0);
    for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], f);
  }
  return rem;
}

function getFormatBitsL0(): number {
  const d = (1 << 3) | 0;
  let r = d << 10;
  for (let i = 14; i >= 10; i--) {
    if ((r >> i) & 1) r ^= 0x537 << (i - 10);
  }
  return ((d << 10) | r) ^ 0x5412;
}

export function buildQrMatrixV4(text: string): number[][] {
  const size = 33;
  const grid: number[][] = Array.from({ length: size }, () => new Array(size).fill(-1));
  const func: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));

  const setFn = (r: number, c: number, v: number) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      grid[r][c] = v;
      func[r][c] = true;
    }
  };

  const placeFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onRing = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFn(r0 + dr, c0 + dc, inBox && (onRing || inCore) ? 1 : 0);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const v = Math.max(Math.abs(dr), Math.abs(dc)) === 1 ? 0 : 1;
      setFn(26 + dr, 26 + dc, v);
    }
  }

  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0 ? 1 : 0);
    setFn(i, 6, i % 2 === 0 ? 1 : 0);
  }
  setFn(size - 8, 8, 1);

  for (let i = 0; i < 9; i++) {
    if (!func[8][i]) setFn(8, i, 0);
    if (!func[i][8]) setFn(i, 8, 0);
  }
  for (let i = 0; i < 8; i++) {
    setFn(8, size - 1 - i, 0);
    setFn(size - 1 - i, 8, 0);
  }

  const bytes = Array.from(new TextEncoder().encode(text)).slice(0, 78);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, 640 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let cw = 0;
    for (let b = 0; b < 8; b++) cw = (cw << 1) | bits[i + b];
    codewords.push(cw);
  }
  const pads = [0xec, 0x11];
  let pi = 0;
  while (codewords.length < 80) {
    codewords.push(pads[pi % 2]);
    pi++;
  }

  const allCw = codewords.concat(rsEncode(codewords, 20));
  const bitStream: number[] = [];
  for (const cw of allCw) {
    for (let i = 7; i >= 0; i--) bitStream.push((cw >> i) & 1);
  }

  let bi = 0;
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!func[r][c]) {
          const bit = bi < bitStream.length ? bitStream[bi++] : 0;
          const masked = (r + c) % 2 === 0 ? bit ^ 1 : bit;
          grid[r][c] = masked;
        }
      }
    }
    up = !up;
  }

  const fmt = getFormatBitsL0();
  for (let i = 0; i < 6; i++) setFn(8, i, (fmt >> (14 - i)) & 1);
  setFn(8, 7, (fmt >> 8) & 1);
  setFn(8, 8, (fmt >> 7) & 1);
  setFn(7, 8, (fmt >> 6) & 1);
  for (let i = 0; i < 6; i++) setFn(5 - i, 8, (fmt >> i) & 1);
  for (let i = 0; i < 7; i++) setFn(size - 1 - i, 8, (fmt >> (14 - i)) & 1);
  for (let i = 0; i < 8; i++) setFn(8, size - 8 + i, (fmt >> (7 - i)) & 1);

  return grid;
}

export function renderMpiQrCanvas(canvas: HTMLCanvasElement, payload: string, shortCode: string) {
  const mat = buildQrMatrixV4(payload);
  const mod = 8;
  const pad = 28;
  const qrPx = mat.length * mod;
  const boxW = qrPx + pad * 2;
  const w = boxW + 48;
  const h = boxW + 146;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#0e0c1d";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#f5c542";
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  ctx.fillStyle = "#f5c542";
  ctx.font = "bold 22px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MPI QR Code", w / 2, 42);

  ctx.fillStyle = "#d1d5db";
  ctx.font = "12px sans-serif";
  ctx.fillText("FAST ABSENSI PRO • SCAN MASUK / KELUAR", w / 2, 63);

  const bx = 24;
  const by = 78;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(bx, by, boxW, boxW);

  ctx.fillStyle = "#09090b";
  for (let r = 0; r < mat.length; r++) {
    for (let c = 0; c < mat.length; c++) {
      if (mat[r][c] === 1) {
        ctx.fillRect(bx + pad + c * mod, by + pad + r * mod, mod, mod);
      }
    }
  }

  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 13px monospace";
  ctx.fillText("KODE CADANGAN: " + shortCode, w / 2, by + boxW + 26);
  ctx.fillStyle = "#9ca3af";
  ctx.font = "11px sans-serif";
  ctx.fillText("Gunakan saat kamera / foto absensi bermasalah", w / 2, by + boxW + 46);
}

export interface ParsedScheduleRow {
  empId: string;
  empName: string;
  dateKey: string;
  shift: string;
  timeIn: string;
  timeOut: string;
  route: string;
  announcement: string;
}

export function parseScheduleTextFlexible(rawText: string, defaultDate: string): ParsedScheduleRow[] {
  const txt = String(rawText || "").trim();
  if (!txt) return [];
  const rows: ParsedScheduleRow[] = [];

  if (txt.startsWith("[") || txt.startsWith("{")) {
    try {
      const parsed = JSON.parse(txt);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.rows) ? parsed.rows : Array.isArray(parsed?.schedules) ? parsed.schedules : [];
      for (const item of arr) {
        if (!item || typeof item !== "object") continue;
        rows.push({
          empId: String(item.empId || item.id || item.nik || "").trim(),
          empName: String(item.empName || item.nama || item.karyawan || item.name || "").trim(),
          dateKey: String(item.dateKey || item.tanggal || item.date || defaultDate).trim(),
          shift: String(item.shift || item.jadwal || "Pagi").trim(),
          timeIn: String(item.timeIn || item.masuk || item.keberangkatan || item.start || "08:00").trim(),
          timeOut: String(item.timeOut || item.pulang || item.end || "17:00").trim(),
          route: String(item.route || item.rute || item.tujuan || item.armada || "").trim(),
          announcement: String(item.announcement || item.pengumuman || item.keterangan || "").trim(),
        });
      }
      return rows.filter((r) => r.empName || r.empId);
    } catch (_) {}
  }

  const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const sep = lines[0].includes("\t") ? "\t" : lines[0].includes(";") ? ";" : lines[0].includes("|") ? "|" : ",";
  const splitLine = (l: string) => l.split(sep).map((c) => c.replace(/^["']|["']$/g, "").trim());

  const firstCols = splitLine(lines[0]).map((h) => h.toLowerCase());
  const hasHeader = firstCols.some((h) => /nama|karyawan|name|shift|jadwal|tanggal|masuk|berangkat|rute|tujuan/.test(h));
  const idxOf = (re: RegExp) => firstCols.findIndex((h) => re.test(h));

  const iId = hasHeader ? idxOf(/^(id|empid|nik|kode)$/) : -1;
  const iName = hasHeader ? idxOf(/nama|karyawan|name|employee/) : 0;
  const iDate = hasHeader ? idxOf(/tanggal|tgl|date|hari/) : -1;
  const iShift = hasHeader ? idxOf(/shift|jadwal|status/) : 1;
  const iIn = hasHeader ? idxOf(/masuk|berangkat|keberangkatan|start|in/) : 2;
  const iOut = hasHeader ? idxOf(/pulang|selesai|end|out/) : 3;
  const iRoute = hasHeader ? idxOf(/rute|tujuan|armada|jalur|gate/) : 4;
  const iAnn = hasHeader ? idxOf(/pengumuman|keterangan|catatan|info|note/) : 5;

  const startIdx = hasHeader ? 1 : 0;
  for (let i = startIdx; i < lines.length; i++) {
    const cols = splitLine(lines[i]);
    if (cols.length === 0) continue;
    const empName = iName >= 0 ? cols[iName] || "" : cols[0] || "";
    const empId = iId >= 0 ? cols[iId] || "" : "";
    if (!empName && !empId) continue;
    rows.push({
      empId,
      empName,
      dateKey: (iDate >= 0 && cols[iDate]) ? cols[iDate] : defaultDate,
      shift: (iShift >= 0 && cols[iShift]) ? cols[iShift] : "Pagi",
      timeIn: (iIn >= 0 && cols[iIn]) ? cols[iIn] : "08:00",
      timeOut: (iOut >= 0 && cols[iOut]) ? cols[iOut] : "17:00",
      route: (iRoute >= 0 && cols[iRoute]) ? cols[iRoute] : "",
      announcement: (iAnn >= 0 && cols[iAnn]) ? cols[iAnn] : "",
    });
  }
  return rows;
}
