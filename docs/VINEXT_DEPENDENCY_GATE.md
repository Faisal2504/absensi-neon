# Vinext staging preparation — dependency gate

Tanggal: 2026-12-02  
Branch: `workers-staging-prep`

## File yang disiapkan

- `vite.config.ts`: konfigurasi awal Vite dengan plugin `vinext()`.
- `next.config.mjs`: sengaja tidak diubah.
- `wrangler.toml`: sengaja tidak diubah.
- Script dan dependency `package.json`: sengaja belum diubah.

## Hasil verifikasi versi

Package Vinext resmi yang diperiksa: `vinext@1.4.7`.

Peer dependencies yang dinyatakan package tersebut:
- `vite: ^8.0.0`
- `react: ^19.3.1`
- `react-dom: ^19.3.1`
- `@vitejs/plugin-react: ^5.1.4 || ^6.0.0`
- `@vitejs/plugin-rsc: ^0.5.37` (optional peer)
- `react-server-dom-webpack: ^19.3.1` (optional peer)
- Node.js `>=22`

Repo aplikasi pada branch staging masih menggunakan:
- `next: 14.2.18`
- `react: ^18.3.1`
- `react-dom: ^18.3.1`

Jadi dependency aplikasi saat ini tidak cocok langsung dengan Vinext terbaru. Jangan memasang Vinext/Vite terbaru dengan `--force` atau `--legacy-peer-deps`.

## Strategi migrasi yang dipilih untuk staging

1. Pertahankan `main` dan deployment Vercel produksi apa adanya.
2. Pada branch staging saja, buat jalur kompatibilitas framework yang memakai React 19.3.1 dan Next.js 15.x sebagai jembatan untuk membandingkan perilaku aplikasi lama dengan React 19. Next.js 15 adalah jalur Maintenance LTS menurut kebijakan dukungan resmi yang diperiksa; masa pembaruan keamanan 15.x dinyatakan sampai 31 Januari 2027.
3. Sebelum perubahan dependency, audit source untuk API React/Next yang berpotensi berubah, lalu tentukan patch Next 15 dan versi paket pendamping yang tepat. Jangan menjalankan codemod massal tanpa review diff.
4. Buat commit dependency React/Next yang terisolasi pada branch staging, install bersih, jalankan typecheck, lint, dan `next build`. Jika gagal, perbaiki hanya di branch staging atau revert commit staging.
5. Setelah jalur Next + React 19 lolos, tambahkan Vinext 1.4.7 dan Vite 8, lalu jalankan build Vinext terpisah dan bandingkan route, autentikasi, mutation, serta API. Jangan menghapus toolchain Next sebelum hasil perbandingan lulus.
6. Setelah build Node/Vite lulus, baru evaluasi integrasi `@cloudflare/vite-plugin` dan konfigurasi Workers sebagai tahap terpisah.

Catatan: Next.js 14.x sudah berada pada daftar versi yang tidak didukung menurut kebijakan dukungan Next.js yang diperiksa. Ini bukan alasan untuk menyentuh produksi secara langsung; upgrade framework produksi tetap di luar lingkup pekerjaan ini.

## Temuan audit source awal (branch staging)

- `app/page.tsx` adalah client component besar dan memakai React hooks standar: `useState`, `useEffect`, `useRef`, `useMemo`, dan `useCallback`. Pemindaian awal tidak menemukan import `next/*`, Server Actions, `useFormState`, `useActionState`, atau `Suspense` pada file tersebut.
- File tersebut memakai browser APIs/localStorage secara luas. Build server perlu memastikan semua akses browser tetap berada di fungsi/effect/event yang hanya berjalan di browser.
- Fungsi pembentuk QR menyertakan PIN karyawan dalam payload QR. Kode juga membentuk URL QR ke layanan pihak ketiga dengan data payload di query string. Jangan gunakan data karyawan/PIN nyata saat pengujian; ubah desain QR agar tidak mengungkap PIN sebelum fitur ini dipakai produksi.
- `app/api/all-in/route.ts` saat ini memilih seluruh kolom karyawan dan mengembalikan hasilnya ke client; kolom `pin_code` termasuk di dalamnya. Ada pula kredensial admin default pada inisialisasi tabel. Ini temuan keamanan yang harus diperbaiki sebelum data nyata digunakan.
- `app/api/absen/route.ts` menyediakan pembacaan seluruh key/value serta operasi tulis/hapus tanpa pemeriksaan autentikasi/otorisasi yang tampak pada route tersebut. Jangan arahkan route ini ke database produksi atau gunakan dengan data nyata sebelum kontrol akses dirancang dan diuji.
- Kontrak UI dan route perlu direkonsiliasi: UI mengirim banyak action ke `/api/absen`, sedangkan route yang diperiksa hanya menangani operasi key/value/bulk generik.
- `public/sw.js` saat ini melakukan fetch GET umum dan fallback cache, tanpa pengecualian eksplisit untuk API. Saat ini tidak ada cache-put di handler itu, tetapi kebijakan service worker tetap perlu diuji dan dikunci agar respons API privat tidak pernah disimpan di cache.
- Temuan ini berasal dari pemeriksaan source, bukan penetration test atau runtime test.

Temuan keamanan tersebut lebih penting daripada mempercepat upgrade dependency. Migrasi framework tidak boleh dianggap memperbaiki masalah autentikasi, PIN, atau API secara otomatis.

## Konfigurasi Webpack lama

`next.config.mjs` memiliki alias `async_hooks: node:async_hooks` khusus server. Scanner Vinext menandai konfigurasi Webpack sebagai partial. Pencarian kode tidak menemukan import literal `async_hooks` di source yang diperiksa, tetapi dependency transitif masih harus diuji. Jangan menghapus alias dari file Next lama.

## Batas keamanan dan data

- Jangan mengubah branch `main`, pengaturan Vercel produksi, domain/DNS, atau deployment produksi.
- Jangan mengubah schema, kredensial, atau isi database Turso produksi.
- Semua tes memakai database dan bucket staging yang terpisah serta data uji.
- Jangan memasukkan secret ke Git, file konfigurasi, browser env, atau chat.
- Jangan cache endpoint API privat, PIN, token autentikasi, selfie, atau data absensi.
- Jangan deploy ke Workers sampai build, pengujian fungsional, dan audit keamanan staging selesai.

## Status

Konfigurasi awal dan dokumen dependency gate sudah dibuat. Matriks dependency Vinext terbaru sudah diverifikasi dari manifest paket resmi. Audit source menemukan isu keamanan dan ketidakcocokan kontrak API. Mitigasi service worker sudah diterapkan; rencana perbaikan API terperinci ada di \`docs/API_SECURITY_REMEDIATION_PLAN.md\`. Belum ada dependency yang dipasang atau diperbarui, belum ada perubahan database/secrets, dan belum ada deployment. Tahap selanjutnya adalah audit lengkap kontrak API dan menyiapkan upgrade React 19 yang terisolasi di branch ini.
