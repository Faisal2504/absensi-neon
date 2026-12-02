# Arsitektur target Cloudflare + Turso + Tigris
## FAST ABSENSI PRO MFR

Status: rancangan aman; belum membuat resource Cloudflare/Turso dan belum mengubah runtime aplikasi.

## Keputusan arsitektur

- **Cloudflare Workers**: target aplikasi Next.js/API. Buat project/service baru dengan nama terpisah, misalnya `fast-absensi-pro-mfr-staging`. Jangan menghubungkan deployment Vercel yang ada ke project ini dan jangan mengganti domain produksi.
- **Turso**: pertahankan kompatibilitas `@libsql/client`. Buat database staging baru di akun Turso milik pengguna; jangan gunakan database produksi untuk test. Simpan URL dan token hanya sebagai Worker secrets.
- **Tigris Object Storage**: gunakan bucket privat untuk file biner. Rekomendasi bucket terpisah: `fast-absensi-staging` untuk uji dan `fast-absensi-production` setelah staging lolos. Jangan aktifkan public bucket/custom domain untuk foto absensi.
- **Penyimpanan metadata**: simpan object key, jenis file, ukuran, MIME, pemilik, dan timestamp di Turso; file sebenarnya berada di Tigris. Jangan simpan base64 foto besar dalam tabel.
- **Akses Tigris**: browser tidak menerima kredensial Tigris. Upload/download lewat endpoint server yang memeriksa sesi, role, kepemilikan, ukuran, MIME, dan izin akses. Untuk upload besar, gunakan URL sementara yang ditandatangani hanya jika alur signing dan validasi sudah diuji.
- **Secrets**: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, dan secret signing/session disimpan sebagai Worker secrets, bukan file repository, `.env` yang ter-commit, atau frontend variables.
- **PWA/offline**: cache hanya shell/static assets yang aman. Jangan cache respons pribadi absensi, PIN, token, selfie, atau endpoint API sensitif di service worker.

## Isolasi dan perlindungan data

1. Staging menggunakan database Turso dan bucket Tigris yang berbeda dari produksi.
2. Uji dengan data dummy atau salinan yang dianonimkan. Jangan menyalin PIN, selfie, atau data pribadi nyata ke staging.
3. Sebelum migrasi produksi, buat backup Turso yang dapat dipulihkan dan verifikasi restore pada database kosong.
4. Setiap migrasi skema harus berupa langkah terukur, terdokumentasi, dan dapat diulang; tidak boleh menjalankan DDL/DML pada database lama selama persiapan.
5. Tetapkan retensi foto absensi dan mekanisme penghapusan sesuai kebijakan pemilik aplikasi.
6. Tambahkan batas ukuran upload, daftar MIME yang diizinkan, pemeriksaan ekstensi dan konten, nama object acak, serta rate limit pada endpoint upload.
7. Jangan mengirim PIN atau data autentikasi dalam GET response/log. PIN harus di-hash di server dan diverifikasi dengan perbandingan aman.

## Model data file yang disarankan

Tabel metadata file (nama final ditentukan setelah skema yang ada diaudit):
- `id`: ID acak.
- `object_key`: key internal Tigris, bukan URL publik.
- `category`: misalnya `attendance_selfie`, `company_logo`, `schedule_poster`.
- `content_type`, `size_bytes`, `checksum`.
- `owner_employee_id` atau relasi record absensi bila relevan.
- `created_at`, `deleted_at`.

Jangan menambahkan tabel ini ke database aktif sebelum skema staging dan migrasi disetujui.

## Tahap implementasi

### Tahap A — aman, tanpa resource cloud
- Audit route dan kontrak API yang dipakai halaman utama.
- Tentukan versi adapter Next.js/Workers yang kompatibel dengan Next.js 14.2.18.
- Siapkan konfigurasi server-side Tigris credentials dan nama secret dalam dokumentasi, tanpa nilai rahasia.
- Tambahkan test untuk alur file dan API.

### Tahap B — staging
- Pengguna membuat database Turso staging dan bucket Tigris staging melalui dashboard akun sendiri.
- Pasang server-side Tigris credentials dan Worker secrets pada project staging.
- Terapkan adapter Cloudflare pada branch kerja saja.
- Uji build, deploy preview, login, absensi, offline sync, foto, QR, jadwal, laporan, dan restore.

### Tahap C — produksi (persetujuan terpisah)
- Backup/restore rehearsal database.
- Tinjau keamanan dan privasi.
- Persetujuan eksplisit sebelum membuat/mengubah resource produksi, migrasi data, mengubah DNS/domain, atau mengarahkan pengguna.
- Vercel dan database lama dipertahankan sebagai fallback sampai pengguna menyetujui perpindahan.

## Batasan biaya dan ketersediaan

Tidak ada layanan cloud yang dapat dijanjikan gratis tanpa batas atau lifetime. Tigris, Workers, dan Turso memiliki kuota, batas teknis, serta kemungkinan biaya sesuai penggunaan dan paket akun. Aktifkan billing/spending alert sesuai opsi akun, ukur penggunaan staging, lalu tentukan kapasitas produksi berdasarkan jumlah pengguna, foto per hari, ukuran foto, retensi, dan frekuensi laporan.

## Hal yang belum boleh dilakukan

- Jangan deploy ke production.
- Jangan mengubah branch `main`, konfigurasi Vercel, DNS, atau domain aktif.
- Jangan menghubungkan staging ke database Turso lama.
- Jangan menghapus atau memindahkan file/data lama.
- Jangan menyimpan credential atau token di Git.
- Jangan menyatakan migrasi berhasil sebelum backup, restore, dan uji fungsional terbukti.
