# Audit Kontrak API Absensi — Staging

Tanggal audit: 2026-12-02
Branch: `feature/fast-absensi-api-compatibility`

Dokumen ini mencatat kontrak yang benar-benar dipakai oleh `app/page.tsx` dan membandingkannya dengan implementasi `app/api/absen/route.ts`. Tujuannya mencegah perubahan backend yang memutus fitur atau mengubah data lama.

## Ringkasan kondisi

- Frontend mengharapkan respons sukses dengan bentuk `{ ok: true, dbConnected, ...state }`.
- Frontend memanggil API action-based melalui `POST /api/absen`.
- Backend saat ini hanya menyediakan penyimpanan key/value: `{ success: true, data }`, dengan `GET ?key=`, `POST { key, value }` atau `POST { bulk }`, dan `DELETE ?key=`.
- Karena kontraknya berbeda, route sekarang belum memenuhi kontrak frontend.
- Route saat ini belum memeriksa sesi atau role untuk operasi baca/tulis/hapus.
- Frontend saat ini memuat dan menyimpan PIN karyawan di browser; sebagian data karyawan juga mengandung `pin_code`. Ada fallback PIN bawaan pada proses hidrasi state. Semua ini harus dihapus bertahap setelah verifikasi login karyawan server-side tersedia, bukan dengan memutus login offline secara mendadak.

## Action yang ditemukan di frontend

| Action | Pemanggilan / maksud yang teridentifikasi |
|---|---|
| `AI_GEMINI_SYNC_SCHEDULE` | Sinkronisasi jadwal dengan layanan AI |
| `SAVE_COMPANY_LOGO` | Simpan logo perusahaan |
| `DELETE_COMPANY_LOGO` | Hapus logo perusahaan |
| `SAVE_SYSTEM_RULES` | Simpan aturan sistem absensi |
| `SET_EMPLOYEE_QR_MODE` | Atur mode QR per karyawan |
| `SUBMIT_PUNCH` | Kirim antrean absensi masuk/keluar; beberapa jalur mengirim array `punches` |
| `VERIFY_LOGIN` | Verifikasi ID/kode karyawan dan PIN |
| `SAVE_EMPLOYEE` | Tambah/perbarui data karyawan, jadwal, QR, dan PIN |
| `DELETE_SCHEDULE_POSTER` | Hapus poster jadwal |
| `SAVE_SCHEDULE_POSTER` | Simpan poster jadwal |
| `UPDATE_ENTRY` | Ubah catatan absensi |
| `DELETE_ENTRY` | Hapus/tandai hapus catatan absensi |
| `DELETE_EMPLOYEE` | Hapus karyawan |
| `SAVE_LOCATION` | Simpan lokasi/geofence |
| `SAVE_QR` | Simpan QR kantor |

Jumlah action unik yang ditemukan: **15**. Daftar ini berasal dari pemindaian literal action di file frontend; sebelum implementasi, payload untuk setiap jalur dan operasi tambahan non-action harus dipetakan lagi.

## Bentuk state server yang diharapkan frontend

Dari fungsi hidrasi `applyServerState`, frontend mengenali properti berikut:

- Koneksi: `dbConnected`
- QR: `officeQr`, `qrPerEmployee`, `qrNotifications`
- Aturan: `cooldownHours`, `lateToleranceMinutes`
- Branding: `companyLogo`
- Penghapusan: `deletedEntryUuids`
- Poster: `clearSchedulePoster`, `posterCleared`, `schedulePoster`
- Jadwal: `weeklySchedules`
- Data utama: `employees`, `locations`, `entries`
- Peta PIN: `pinMap` (saat ini dipakai frontend, tetapi tidak boleh lagi dikirim ke browser setelah migrasi keamanan)

Frontend juga menggabungkan data ini dengan cache lokal dan antrean offline. Karena itu, implementasi server perlu mempertahankan bentuk data kompatibel dan perilaku merge/dedup yang ada.

## Batas keamanan yang wajib

1. Jangan pernah mengembalikan `pinMap`, `pin_code`, hash PIN, token sesi, atau rahasia server pada GET state.
2. Verifikasi PIN karyawan hanya di server. Jangan menerima hasil verifikasi yang hanya berasal dari localStorage.
3. Simpan hash PIN karyawan dengan salt acak dan algoritma lambat yang sesuai; jangan menyimpan PIN teks biasa.
4. Sesi harus terikat ke identitas karyawan dan role, dengan masa berlaku, pencabutan, dan pembatasan percobaan login.
5. Admin/Manager/Karyawan harus memiliki izin berbeda per action. Jangan menganggap UI yang menyembunyikan tombol sebagai kontrol keamanan.
6. Semua mutasi harus memeriksa same-origin/CSRF, ukuran payload, bentuk data, dan role.
7. Sinkronisasi offline harus tetap bekerja melalui endpoint yang tervalidasi; jangan membuka kembali generic bulk-write tanpa otorisasi.
8. Jangan jalankan migrasi atau penulisan skema sebelum konfigurasi staging benar-benar diverifikasi terpisah dari produksi.

## Urutan implementasi aman

1. Tetapkan kontrak data dan role per action, termasuk bentuk request/response aktual dari semua pemanggilan.
2. Tambahkan endpoint login karyawan server-side dan sesi STAFF tanpa mengubah tabel/data lama.
3. Tambahkan lapisan otorisasi server untuk tiap action; pertahankan nama action dan respons kompatibel.
4. Ubah frontend agar tidak menyimpan PIN di localStorage dan tidak menerima PIN dari respons state.
5. Tambahkan migrasi PIN secara bertahap: hash PIN yang ada hanya di staging, verifikasi hasil, dan sediakan rollback. Jangan menghapus data PIN lama sebelum seluruh karyawan berhasil login dengan mekanisme baru.
6. Uji Admin, Manager, Karyawan, absensi online/offline, antrean retry, QR, jadwal, GPS, foto, laporan, impor/ekspor, dan sinkronisasi multi-perangkat.
7. Baru setelah semua tes staging lulus, ajukan perubahan produksi secara terpisah.

## Status pekerjaan

- Audit kode frontend/backend: selesai untuk pemetaan awal.
- Perubahan API action-based: belum dilakukan.
- Perubahan skema/database: belum dilakukan.
- Pengujian koneksi Turso staging: belum dilakukan.
- Deploy produksi: tidak dilakukan.
