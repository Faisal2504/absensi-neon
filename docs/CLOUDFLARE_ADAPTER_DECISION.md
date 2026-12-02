# Keputusan adapter Cloudflare untuk FAST ABSENSI PRO MFR

Tanggal: 2026-12-02  
Branch: `cloudflare-preparation`

## Kondisi aplikasi saat ini

- Aplikasi memakai Next.js 14.2.18 dan App Router.
- Konfigurasi lama memakai `@cloudflare/next-on-pages` dan output `.vercel/output/static`.
- Target yang diinginkan adalah Cloudflare Workers, bukan memindahkan atau mengubah deployment Vercel yang sudah ada.

## Rekomendasi teknis berdasarkan dokumentasi Cloudflare

Cloudflare saat ini merekomendasikan **vinext** sebagai jalur utama Next.js pada Workers. Panduan migrasi resmi menyebut vinext menargetkan Next.js 14+, tetapi statusnya masih beta dan meminta pemeriksaan kompatibilitas dengan `npx vinext check` sebelum migrasi. Karena itu, jangan langsung mengganti adapter di branch produksi.

**Rencana pilihan adapter:**
1. Jalankan pemeriksaan kompatibilitas vinext pada salinan branch kerja dan catat semua hasilnya.
2. Jika seluruh fitur yang dipakai aplikasi lolos (terutama App Router, route handlers, middleware/auth, runtime Node compatibility, upload file, dan PWA), siapkan perubahan vinext hanya pada branch `cloudflare-preparation`.
3. Jika ada gap kompatibilitas yang memblokir, gunakan adapter OpenNext Cloudflare sebagai jalur pemeliharaan/kompatibilitas sementara. Dokumentasi Cloudflare masih menyediakan OpenNext untuk aplikasi yang belum dapat pindah ke vinext.
4. Build dan preview lokal pada runtime Workers wajib lolos sebelum deploy staging.
5. Tidak ada deploy produksi, perubahan DNS, perubahan Vercel, atau migrasi database pada tahap ini.

Dokumentasi resmi yang menjadi dasar:
- https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- https://developers.cloudflare.com/workers/static-assets/migration-guides/vercel-to-workers/nextjs/
- https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/

## R2 dan secrets

- R2 harus dipasang sebagai binding Worker (contoh nama binding: `ATTENDANCE_FILES`), bukan memakai access key R2 dari browser.
- Bucket staging dibuat terpisah dari bucket produksi.
- `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, dan secret sesi ditempatkan sebagai Worker secrets.
- Nilai rahasia tidak boleh dimasukkan ke file konfigurasi atau Git.
- Route upload harus memverifikasi sesi dan role, membatasi ukuran dan MIME, membuat object key acak, serta menyimpan metadata di Turso.

Dokumentasi resmi:
- https://developers.cloudflare.com/workers/runtime-apis/bindings/
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/workers/tutorials/upload-assets-with-r2/

## Status

Keputusan ini adalah rencana implementasi, bukan hasil compatibility check. Belum ada paket yang ditambah/dihapus, belum ada konfigurasi runtime yang diganti, dan belum ada deployment.
