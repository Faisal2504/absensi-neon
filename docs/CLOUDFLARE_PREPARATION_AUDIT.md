# Audit persiapan Cloudflare — Fast Absensi Pro MFR

Tanggal pemeriksaan: 2026-12-02  
Branch kerja: `cloudflare-preparation`  
Branch produksi: `main` (tidak diubah)

## Batas aman

- Audit ini hanya membaca source code dan menambahkan dokumen ini ke branch `cloudflare-preparation`.
- Tidak ada deployment yang dijalankan.
- Tidak ada query tulis, migrasi, pembuatan tabel, penghapusan, atau perubahan data pada Turso.
- Tidak ada perubahan pada branch `main` maupun konfigurasi Vercel.
- Jangan memasukkan nilai rahasia ke Git. `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN` harus disetel sebagai secret/environment variable pada layanan hosting.

## Temuan dari source code

### 1. Stack aplikasi

- `package.json` menunjukkan Next.js `14.2.18`, React 18, dan `@libsql/client`.
- Script build Cloudflare saat ini menggunakan `@cloudflare/next-on-pages` versi `1.13.4`.
- `wrangler.toml` mengatur `pages_build_output_dir = ".vercel/output/static"` dan compatibility date `2024-09-23`.
- Ini merupakan jalur Cloudflare Pages berbasis adapter lama. Perlu uji kompatibilitas dan rencana migrasi adapter sebelum mengubah konfigurasi. Jangan mengganti adapter secara otomatis tanpa build test.

### 2. Database

- `lib/db.ts` menggunakan `@libsql/client/web` dan membaca `TURSO_DATABASE_URL` serta `TURSO_AUTH_TOKEN`.
- Helper `ensureTable()` membuat tabel `absensi_store` jika belum ada.
- `app/api/all-in/route.ts` menggunakan skema tabel terpisah: `allin_settings`, `allin_employees`, dan `allin_attendance`.
- Kedua jalur tersebut berpotensi menunjuk database Turso yang sama bila environment variable-nya sama, tetapi memakai struktur data yang berbeda. Jangan menjalankan migrasi atau menggabungkan tabel sebelum pemetaan dan backup tervalidasi.

### 3. Ketidaksesuaian kontrak API yang perlu diselesaikan

- Halaman utama `app/page.tsx` mengirim action seperti `VERIFY_LOGIN`, `SUBMIT_PUNCH`, `SAVE_EMPLOYEE`, dan `SAVE_LOCATION` ke endpoint `/api/absen`.
- `app/api/absen/route.ts` saat ini menerima format `key`, `value`, atau `bulk`; route tersebut tidak mengimplementasikan action di atas.
- `app/api/all-in/route.ts` mengimplementasikan sebagian action, tetapi memakai nama dan payload berbeda (misalnya `RECORD_PUNCH`, bukan `SUBMIT_PUNCH`).
- Karena itu, jangan sekadar mengganti URL endpoint: perlu matriks pemetaan seluruh action, payload, response, serta skema data agar absensi offline, jadwal, GPS, foto, QR, laporan, dan sinkronisasi tidak rusak.

### 4. Temuan keamanan yang harus ditangani sebelum produksi

- GET pada `/api/all-in` mengambil seluruh kolom karyawan dari `allin_employees`, termasuk `pin_code`.
- Kode route menyimpan PIN sebagai teks biasa dan mempunyai nilai PIN awal/default.
- Endpoint tulis pada route ini belum menunjukkan pemeriksaan sesi/otorisasi Admin yang memadai.
- Sebelum publikasi, perlu autentikasi server-side, hash PIN dengan mekanisme yang sesuai, pembatasan akses per role, validasi input, serta penghapusan PIN dari respons GET. Perlu tinjauan seluruh endpoint, bukan hanya route ini.

### 5. PWA

- `public/manifest.json` sudah mendefinisikan nama aplikasi, mode standalone, dan ikon.
- `public/sw.js` sudah ada, tetapi perlu pengujian perilaku cache/offline dan strategi update versi sebelum dianggap siap untuk PWA Builder.
- Pastikan file ikon yang dirujuk benar-benar tersedia di folder `public` dan menghasilkan HTTP 200 pada deployment.

## Urutan pekerjaan yang disarankan

1. Inventarisasi semua pemanggilan API di frontend dan semua route backend.
2. Buat matriks kontrak API dan pemetaan ke tabel Turso tanpa menulis ke database.
3. Rancang perbaikan autentikasi dan otorisasi; jangan mempertahankan PIN plaintext.
4. Buat pengujian lokal/build untuk adapter Cloudflare yang dipilih.
5. Uji dengan database staging terpisah atau salinan yang telah dianonimkan.
6. Setelah lolos, buat Pull Request untuk ditinjau; jangan merge atau deploy produksi tanpa persetujuan eksplisit.
7. Setelah domain HTTPS dan PWA tervalidasi, lanjutkan proses APK melalui PWA Builder.

## Status

Audit awal selesai. Belum ada perbaikan runtime atau deployment. Langkah aman berikutnya adalah inventarisasi lengkap action API dan skema data sebelum menulis perubahan aplikasi.
