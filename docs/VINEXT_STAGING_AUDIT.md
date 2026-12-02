# Vinext staging audit — FAST ABSENSI PRO MFR

Tanggal: 2026-12-02  
Branch audit: `workers-staging-prep`  
Basis: source statis dari branch persiapan dan hasil `vinext check` yang dilaporkan pengguna. Tidak ada build, runtime test, koneksi database, atau deployment yang dijalankan dalam audit ini.

## 1. Hasil compatibility scanner

Laporan scanner yang diberikan pengguna:
- Overall: 94% compatible
- Imports: `next/server` — 1/1 fully supported (4 files)
- Libraries: Tailwind CSS dan lucide-react — compatible
- Project structure: App Router, 3 pages, 1 layout, 4 route handlers
- Webpack: partial support; alias/extension/MDX options may carry over, other loaders/plugins ignored
- Scanner reported 0 issues. Ini bukan jaminan runtime atau keamanan.

## 2. Konfigurasi yang ditemukan

### `next.config.mjs`
Satu-satunya konfigurasi Webpack yang ditemukan:
```js
webpack: (config, { isServer }) => {
  if (isServer) {
    config.resolve.alias = {
      ...config.resolve.alias,
      async_hooks: "node:async_hooks",
    };
  }
  return config;
}
```
Tidak terlihat custom loader atau plugin Webpack lain pada file ini. Vinext melaporkan alias sebagai partial/carry-over; perlu uji apakah alias `async_hooks` server-only tetap berfungsi di bundler target. Jangan hapus alias sebelum pengujian.

### `package.json`
- Next.js 14.2.18, React 18.3.1
- `@libsql/client`, `@aws-sdk/client-s3`, Tailwind, lucide-react
- Scripts masih memakai Next.js dan `@cloudflare/next-on-pages`
- Belum ada Vite/Vinext sebagai dependensi proyek pada file ini.

### `wrangler.toml`
Masih konfigurasi Cloudflare Pages lama dengan `pages_build_output_dir = ".vercel/output/static"`. Ini bukan konfigurasi Workers/Vinext. Jangan menggantinya sebelum rancangan build dan runtime tervalidasi.

### Konfigurasi lain
- `tsconfig.json` memakai alias TypeScript `@/*` ke root; Vite config perlu menyelaraskan alias ini.
- `postcss.config.mjs` menggunakan Tailwind dan Autoprefixer.
- `tailwind.config.ts` memindai app/components/pages.
- Tidak ditemukan `middleware.ts` pada path root branch yang diperiksa.

## 3. Temuan API, database, dan penyimpanan

### `app/api/absen/route.ts`
- Mengimpor `@/lib/db` dan `next/server`.
- Menjalankan GET seluruh pasangan key/value jika parameter key tidak diberikan.
- POST menerima bulk/key-value dan DELETE menghapus berdasarkan key.
- Tidak terlihat autentikasi/otorisasi pada handler ini. Jangan mengekspos endpoint ini ke publik atau menganggapnya aman untuk data produksi.

### `app/api/all-in/route.ts`
- Menggunakan `@libsql/client/web`, runtime edge, dan variabel environment Turso.
- GET mengembalikan daftar employee dari tabel `allin_employees`, termasuk kolom `pin_code` karena query `SELECT *`. Ini berisiko mengungkap PIN.
- Handler membuat tabel dan menyisipkan data admin default saat request; jangan pernah mengarahkan pengujian ke database produksi.
- Action handler dan skema `allin_*` terpisah dari kontrak frontend utama; jangan mengganti endpoint tanpa rekonsiliasi kontrak.

### `lib/db.ts`
- Menggunakan `@libsql/client/web`; membutuhkan `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN`.
- `ensureTable()` membuat tabel `absensi_store` bila belum ada. Pengujian runtime wajib menggunakan database staging kosong/terpisah.

### `lib/tigris.ts`
- AWS SDK S3 client dibuat server-side; env vars endpoint, bucket, access key, secret key.
- Validasi prefix `attendance/` dan batas ukuran 10 MiB.
- Adapter belum terlihat terhubung ke route/UI pada audit terbatas ini.
- Credentials harus tetap sebagai secrets server-side, bukan source code atau browser env.

## 4. PWA dan browser APIs

- `app/layout.tsx` mendaftarkan `/sw.js` di browser.
- `public/sw.js` hanya mencoba network-first fetch untuk GET dan fallback ke cache; tidak ada aturan eksplisit yang memblokir cache API. Perlu audit/perbaikan sebelum uji data sensitif agar response API, PIN, sesi, selfie, dan data pribadi tidak tersimpan di cache.
- `app/page.tsx` adalah Client Component besar dan menggunakan browser features/localStorage, kamera/geolocation/barcode/face detection (berdasarkan tipe dan source yang diperiksa). Ini perlu diuji pada browser dan Workers runtime; scanner statis tidak menguji ketersediaan API browser.
- Service worker, kamera, geolocation, offline queue, dan upload perlu regression test terpisah.

## 5. Rekomendasi migrasi aman

1. Jangan jalankan `vinext init` otomatis pada branch aktif; buat perubahan kecil yang dapat ditinjau.
2. Siapkan konfigurasi Vite/Vinext hanya di branch `workers-staging-prep`, dengan alias `@/` dan server-only alias `async_hooks` yang setara.
3. Pertahankan file Next config dan Wrangler lama sebagai referensi/rollback sampai build staging lolos.
4. Audit semua imports dari `next/*`, route handlers, Node APIs, file upload, dan dependensi S3/Turso.
5. Tambahkan pengujian kontrak API dan perbaiki kebocoran PIN serta otorisasi sebelum data riil dipakai.
6. Gunakan database dan bucket staging terpisah; tidak menjalankan migrasi skema ke database produksi.
7. Jalankan build, preview Workers, dan regression tests tanpa deployment produksi. Deployment staging hanya setelah konfigurasi dan batas data disetujui secara terpisah.

## 6. Batas audit

Audit ini tidak menjalankan perintah aplikasi, tidak membaca/menulis database, tidak mengakses secrets, tidak mengubah konfigurasi Cloudflare, dan tidak melakukan deployment. Temuan perlu diverifikasi lagi melalui build dan test runtime staging.
