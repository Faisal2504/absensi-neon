const fs = require('fs');

const file = 'app/ClientPage.tsx';
let src = fs.readFileSync(file, 'utf8');
const original = src;

// 1. Hapus kartu "3. Papan Jadwal Keberangkatan & Pengumuman" dari #employee-dashboard
const empBoardCardRegex = /\s*<div className="obsidian-gold-card rounded-3xl p-4 space-y-3">\s*<div className="flex items-center justify-between gap-2">\s*<h3[^>]*>3\. Papan Jadwal Keberangkatan &amp; Pengumuman<\/h3>\s*<span id="emp-boards-count"[^>]*>[^<]*<\/span>\s*<\/div>\s*<div id="emp-boards-list"[^>]*\/>\s*<\/div>/;
if (empBoardCardRegex.test(src)) {
  src = src.replace(empBoardCardRegex, '');
  console.log('✓ Papan Jadwal Keberangkatan dihapus dari dashboard karyawan.');
} else {
  console.log('! Blok emp-boards-list tidak ditemukan atau sudah dihapus.');
}

// 2. Pastikan fungsi render papan jadwal tidak mengisi elemen karyawan lagi
src = src.replace(
  /const empBoardsEl\s*=\s*document\.getElementById\(["']emp-boards-list["']\);/g,
  'const empBoardsEl = null;'
);

// 3. Pindahkan #emp-sync-status-banner ke area banner atas (tepat di bawah #emp-system-update-banner)
const empSyncBannerRegex = /\s*<div id="emp-sync-status-banner"[^>]*\/>/;
if (empSyncBannerRegex.test(src) && src.includes('id="emp-system-update-banner"')) {
  src = src.replace(empSyncBannerRegex, '');
  src = src.replace(
    /(<div id="emp-system-update-banner"[\s\S]*?<\/div>\s*<\/div>)/,
    '$1\n\n            <div id="emp-sync-status-banner" className="hidden rounded-2xl bg-rose-950/80 border border-rose-400/40 px-3.5 py-2.5 text-[11px] text-rose-200 font-bold" />'
  );
  console.log('✓ Banner status sync karyawan dipindahkan ke area banner atas.');
}

// 4. Rapikan Header & Banner Dashboard Karyawan agar simetris di layar HP & Desktop
src = src.replace(
  '<section id="employee-dashboard" className="dashboard-obsidian-bg min-h-screen hidden pb-12">',
  '<section id="employee-dashboard" className="dashboard-obsidian-bg min-h-screen hidden pb-24 overflow-x-hidden">'
);

src = src.replace(
  '<header className="obsidian-silver-gold-card rounded-3xl p-4 sm:p-5 space-y-3">',
  '<header className="obsidian-silver-gold-card rounded-3xl p-3.5 sm:p-5 space-y-3 overflow-hidden">'
);

src = src.replace(
  '<div className="flex items-center gap-1.5 shrink-0">\n                  <span id="emp-device-profile-badge"',
  '<div className="w-full sm:w-auto flex items-center justify-end gap-2 pt-2 sm:pt-0 border-t border-amber-400/15 sm:border-0 shrink-0">\n                  <span id="emp-device-profile-badge"'
);

src = src.replace(
  '<div id="emp-company-logo-box" className="h-9 px-2 rounded-xl bg-[#071538] border border-amber-400/35 flex items-center" />',
  '<div id="emp-company-logo-box" className="h-9 max-w-[145px] px-2.5 rounded-xl bg-[#071538] border border-amber-400/35 flex items-center justify-center overflow-hidden shrink-0" />'
);

// 5. Rapikan Header & Banner Dashboard Admin agar simetris di layar HP & Desktop
src = src.replace(
  '<section id="admin-dashboard" className="dashboard-obsidian-bg min-h-screen hidden pb-14">',
  '<section id="admin-dashboard" className="dashboard-obsidian-bg min-h-screen hidden pb-24 overflow-x-hidden">'
);

src = src.replace(
  '<header className="gold-4k-card rounded-3xl p-4 sm:p-5 space-y-3">',
  '<header className="gold-4k-card rounded-3xl p-3.5 sm:p-5 space-y-3 overflow-hidden">'
);

src = src.replace(
  '<div className="flex items-center gap-1.5 flex-wrap shrink-0">\n                  <span id="admin-device-profile-badge"',
  '<div className="w-full sm:w-auto flex items-center justify-end gap-1.5 flex-wrap pt-2 sm:pt-0 border-t border-amber-400/20 sm:border-0 shrink-0">\n                  <span id="admin-device-profile-badge"'
);

src = src.replace(
  '<div id="admin-company-logo-box" className="h-9 px-2 rounded-xl bg-[#071538] border border-amber-400/40 flex items-center" />',
  '<div id="admin-company-logo-box" className="h-9 max-w-[135px] px-2.5 rounded-xl bg-[#071538] border border-amber-400/40 flex items-center justify-center overflow-hidden shrink-0" />'
);

// 6. Cegah kartu & sub-banner meluber ke kanan di seluruh layar HP
src = src.replace(
  /className="(obsidian-gold-card|obsidian-silver-gold-card|gold-4k-card) rounded-3xl p-4 space-y-3/g,
  'className="$1 rounded-3xl p-3.5 sm:p-4 space-y-3 w-full max-w-full overflow-hidden'
);

if (src === original) {
  console.error('✗ Tidak ada perubahan yang cocok pada app/ClientPage.tsx');
  process.exit(1);
}

fs.writeFileSync(file, src, 'utf8');
console.log('✓ app/ClientPage.tsx berhasil diperbarui.');

// 7. Pastikan CSS global mengunci lebar layar & memberi ruang aman tombol melayang bawah
const cssFile = 'app/globals.css';
if (fs.existsSync(cssFile)) {
  let css = fs.readFileSync(cssFile, 'utf8');
  const tag = '/* === BANNER & MOBILE OVERFLOW GUARD === */';
  if (!css.includes(tag)) {
    css += `

${tag}
html, body {
  max-width: 100vw;
  overflow-x: hidden !important;
}
#employee-dashboard, #admin-dashboard {
  width: 100%;
  max-width: 100vw;
  overflow-x: hidden !important;
  padding-bottom: 6rem !important;
}
#employee-dashboard header, #admin-dashboard header,
#employee-dashboard .obsidian-gold-card, #employee-dashboard .obsidian-silver-gold-card,
#admin-dashboard .obsidian-gold-card, #admin-dashboard .gold-4k-card {
  max-width: 100% !important;
  box-sizing: border-box;
}
#admin-boards-list *, #emp-weekly-schedule-grid * {
  min-width: 0;
}
`;
    fs.writeFileSync(cssFile, css, 'utf8');
    console.log('✓ app/globals.css berhasil diperbarui.');
  }
}
