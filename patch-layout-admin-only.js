const fs = require('fs');
const path = require('path');

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.local-backup' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, exts, out);
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

function backupFile(filePath) {
  const backupPath = path.join('.local-backup', filePath);
  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  fs.copyFileSync(filePath, backupPath);
}

// 1. Deteksi variabel state/role admin di app/ClientPage.tsx
const clientPagePath = 'app/ClientPage.tsx';
let adminExpr = 'isAdmin';
if (fs.existsSync(clientPagePath)) {
  const src = fs.readFileSync(clientPagePath, 'utf8');
  const candidates = [
    /const\s+\[(isAdmin|isAdminMode|isAdminLoggedIn|isAdminAuthenticated|adminAuthenticated)\s*,/,
    /const\s+(isAdmin|isAdminMode|isAdminLoggedIn|isAdminServer)\s*=/,
    /\b(role|userRole|serverMode)\s*===\s*['"]admin['"]/
  ];
  for (const rx of candidates) {
    const m = src.match(rx);
    if (m) {
      adminExpr = ['role', 'userRole', 'serverMode'].includes(m[1]) ? `${m[1]} === 'admin'` : m[1];
      break;
    }
  }
  console.log('Deteksi kondisi admin:', adminExpr);
}

// 2. Sembunyikan Papan Jadwal Keberangkatan dari server/tampilan karyawan (khusus Admin)
const codeFiles = walkFiles('.', ['.tsx', '.ts']);
let patchedScheduleCount = 0;

for (const file of codeFiles) {
  let content = fs.readFileSync(file, 'utf8');
  if (!content.includes('Papan Jadwal Keberangkatan')) continue;

  const targetIdx = content.indexOf('Papan Jadwal Keberangkatan');
  const prefixWindow = content.slice(Math.max(0, targetIdx - 500), targetIdx);

  // Lewati jika sudah dibungkus kondisi admin
  if (/isAdmin|role\s*===\s*['"]admin['"]|serverMode\s*===\s*['"]admin['"]/.test(prefixWindow)) {
    console.log('Sudah dibatasi admin di:', file);
    continue;
  }

  // Cari pembuka <div / <section terdekat yang menjadi kartu Papan Jadwal Keberangkatan
  let openIdx = -1;
  let depth = 0;
  const tagRegex = /<\/?(div|section)\b[^>]*>/g;
  const tags = [];
  let match;
  while ((match = tagRegex.exec(content)) !== null) {
    tags.push({
      tag: match[0],
      name: match[1],
      isClose: match[0].startsWith('</'),
      isSelfClose: match[0].endsWith('/>'),
      start: match.index,
      end: match.index + match[0].length
    });
  }

  // Mundur dari targetIdx untuk menemukan kartu pembungkus luar
  const beforeTags = tags.filter((t) => t.start < targetIdx);
  for (let i = beforeTags.length - 1; i >= 0; i--) {
    const t = beforeTags[i];
    if (t.isSelfClose) continue;
    if (t.isClose) depth++;
    else {
      if (depth === 0 && /rounded|border|card|bg-/.test(t.tag)) {
        openIdx = t.start;
        // Naik 1 tingkat lagi jika ada wrapper kartu luar langsung di atasnya
        if (i > 0 && !beforeTags[i - 1].isClose && !beforeTags[i - 1].isSelfClose && /rounded-2xl|rounded-3xl|border/.test(beforeTags[i - 1].tag)) {
          openIdx = beforeTags[i - 1].start;
        }
        break;
      }
      if (depth > 0) depth--;
    }
  }

  if (openIdx !== -1) {
    let closeEnd = -1;
    let d = 0;
    for (const t of tags) {
      if (t.start < openIdx || t.isSelfClose) continue;
      if (!t.isClose) d++;
      else {
        d--;
        if (d === 0) {
          closeEnd = t.end;
          break;
        }
      }
    }

    if (closeEnd !== -1) {
      backupFile(file);
      const block = content.slice(openIdx, closeEnd);
      const wrapped = `{/* Papan Jadwal Keberangkatan khusus Admin */}\n{${adminExpr} && (\n${block}\n)}`;
      content = content.slice(0, openIdx) + wrapped + content.slice(closeEnd);
      fs.writeFileSync(file, content, 'utf8');
      patchedScheduleCount++;
      console.log('Berhasil membatasi Papan Jadwal Keberangkatan khusus Admin pada:', file);
    }
  }
}

// 3. Rapikan tata letak banner & cegah geser horizontal di app/ClientPage.tsx
if (fs.existsSync(clientPagePath)) {
  let ui = fs.readFileSync(clientPagePath, 'utf8');
  const orig = ui;

  // Pastikan tombol Full Screen & Keluar memakai flex-wrap yang rapi
  ui = ui.replace(/Keluar Full Screen/g, 'Keluar Full Screen');
  // Hilangkan lebar minimum tetap yang menyebabkan kartu kanan terpotong di layar HP
  ui = ui.replace(/\bmin-w-\[(?:3[6-9]\d|[4-9]\d\d|\d{4,})px\]/g, 'min-w-0 w-full');
  // Pastikan elemen MURINDA & Sync Real-Time tidak meluber
  ui = ui.replace(/(MURINDA[\s\S]{0,400}?Sync Real-Time)/g, (seg) =>
    seg.replace(/\bwhitespace-nowrap\b/g, 'whitespace-nowrap shrink-0')
  );

  if (ui !== orig) {
    backupFile(clientPagePath);
    fs.writeFileSync(clientPagePath, ui, 'utf8');
    console.log('Berhasil merapikan kelas responsif di app/ClientPage.tsx');
  }
}

// 4. Tambahkan aturan CSS global agar semua banner & kartu presisi di mobile maupun desktop
const cssPath = 'app/globals.css';
if (fs.existsSync(cssPath)) {
  let css = fs.readFileSync(cssPath, 'utf8');
  const marker = '/* === RESPONSIVE BANNER & ADMIN-ONLY LAYOUT FIX === */';
  if (!css.includes(marker)) {
    backupFile(cssPath);
    css += `

${marker}
html, body {
  max-width: 100vw;
  overflow-x: hidden !important;
}

*, *::before, *::after {
  box-sizing: border-box;
}

/* Mencegah kartu & banner meluber ke kanan di layar HP */
main, main > div, [class*="max-w-"] {
  max-width: 100% !important;
}

/* Ruang aman bawah agar tombol melayang Refresh URL & Server tidak menutupi konten */
body {
  padding-bottom: 5.5rem;
}

/* Merapikan teks judul banner agar membungkus rapi tanpa terpotong */
h1, h2, h3, .banner-title {
  overflow-wrap: break-word;
  word-break: break-word;
}
`;
    fs.writeFileSync(cssPath, css, 'utf8');
    console.log('Berhasil memperbarui app/globals.css');
  }
}

console.log('Selesai. Total panel jadwal dipindah ke admin:', patchedScheduleCount);
