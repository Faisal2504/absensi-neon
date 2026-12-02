# Vinext staging preparation — dependency gate

Tanggal: 2026-12-02  
Branch: `workers-staging-prep`

## File yang disiapkan

- `vite.config.ts`: konfigurasi awal Vite dengan plugin `vinext()`.
- `next.config.mjs`: sengaja tidak diubah.
- `wrangler.toml`: sengaja tidak diubah.
- Script dan dependency `package.json`: sengaja belum diubah.

## Dependency compatibility gate

Source Vinext saat ini menyatakan peer dependencies:
- `vite: ^8.0.0`
- `react: ^19.3.1`
- `react-dom: ^19.3.1`
- `@vitejs/plugin-react: ^5.1.4 || ^6.0.0`
- `@vitejs/plugin-rsc: ^0.5.37` (optional peer)
- `react-server-dom-webpack: ^19.3.1` (optional peer)

Repo staging yang diaudit masih menggunakan:
- `next: 14.2.18`
- `react: ^18.3.1`
- `react-dom: ^18.3.1`

Artinya, memasang Vinext/Vite terbaru langsung tanpa menyelesaikan versi React/RSC berpotensi menghasilkan peer dependency conflict atau runtime yang tidak cocok. Karena itu dependency dan lockfile tidak diubah dalam commit ini. Jangan memakai `--force` atau `--legacy-peer-deps` untuk melewati konflik.

## Konfigurasi Webpack lama

`next.config.mjs` memiliki alias `async_hooks: node:async_hooks` khusus server. Scanner Vinext menandai konfigurasi Webpack sebagai partial. Pencarian kode tidak menemukan import literal `async_hooks` di source yang diperiksa, tetapi dependency transitif masih harus diuji. Jangan menghapus alias dari file Next lama.

## Langkah berikutnya sebelum instalasi

1. Tentukan strategi upgrade framework/React di branch staging (React 19 + versi Next yang cocok sebagai jembatan, atau uji Vinext dengan matriks versi yang secara resmi didukung).
2. Pilih versi Vite/Vinext yang peer dependencies-nya cocok, lalu perbarui `package.json` dan buat lockfile hanya pada branch staging.
3. Jalankan install bersih dan build Vinext tanpa Cloudflare plugin terlebih dahulu.
4. Audit route handlers, libSQL/Turso, AWS S3/Tigris SDK, browser APIs, service worker, dan kontrak API.
5. Setelah build Node/Vite lulus, baru tambahkan integrasi Cloudflare Vite plugin dan konfigurasi Workers secara terpisah.
6. Semua pengujian memakai database/bucket staging kosong dan kredensial staging. Jangan mengarahkan ke database atau bucket produksi.

## Status

Konfigurasi awal sudah dibuat, tetapi belum executable sampai dependency gate diselesaikan. Belum ada instalasi paket, perubahan database, akses secrets, atau deployment.
