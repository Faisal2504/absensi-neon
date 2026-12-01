# Inventaris kontrak API — Fast Absensi Pro MFR

Branch: `cloudflare-preparation`  
Status: pemeriksaan source statis; belum ada request produksi yang dijalankan.

## Endpoint yang ditemukan

### Frontend utama

`app/page.tsx` mengirim request ke `/api/absen` dan memakai beberapa action berbasis JSON. Hasil pencarian source menemukan action berikut:

- `AI_GEMINI_SYNC_SCHEDULE`
- `SAVE_COMPANY_LOGO`
- `DELETE_COMPANY_LOGO`
- `SAVE_SYSTEM_RULES`
- `SET_EMPLOYEE_QR_MODE`
- `SUBMIT_PUNCH`
- `VERIFY_LOGIN`
- `SAVE_EMPLOYEE`
- `DELETE_SCHEDULE_POSTER`
- `SAVE_SCHEDULE_POSTER`
- `UPDATE_ENTRY`
- `DELETE_ENTRY`
- `DELETE_EMPLOYEE`
- `SAVE_LOCATION`
- `SAVE_QR`

Frontend juga memiliki request GET ke `/api/absen?t=...` untuk mengambil data aplikasi. Ada mekanisme queue offline yang mengirim `SUBMIT_PUNCH`.

### Backend `app/api/absen/route.ts`

- GET: membaca satu `key` atau seluruh isi `absensi_store`.
- POST: menerima `key/value` atau object `bulk`.
- DELETE: menghapus satu record berdasarkan `key`.
- Tidak ada dispatcher `action` untuk daftar action frontend di atas pada file route ini.

### Backend `app/api/all-in/route.ts`

Action yang terlihat di route:
- `SAVE_EMPLOYEE`
- `DELETE_EMPLOYEE`
- `IMPORT_EMPLOYEES`
- `RECORD_PUNCH`
- `EDIT_ATTENDANCE`
- `DELETE_ATTENDANCE`
- `SAVE_SETTINGS`

GET mengembalikan settings, employees, dan attendance dari tabel `allin_*`. Action route ini tidak sama dengan seluruh action frontend utama dan memakai skema data tersendiri.

## Kesimpulan teknis

1. Ada ketidakcocokan kontrak API yang nyata antara halaman utama dan route `/api/absen`.
2. Route `/api/all-in` tampak seperti implementasi terpisah/versi lain; belum terbukti sebagai backend pengganti halaman utama.
3. Mengubah URL frontend ke `/api/all-in` tanpa pemetaan akan menghilangkan atau merusak fitur yang tidak memiliki padanan action dan skema.
4. Belum ada dasar aman untuk mengubah tabel atau melakukan migrasi database.

## Tindakan aman berikutnya

- Telusuri helper request dan bentuk payload/response untuk setiap action frontend.
- Telusuri halaman Admin dan Karyawan untuk melihat apakah menggunakan endpoint tambahan.
- Tentukan satu kontrak API kanonis dan buat adapter kompatibilitas.
- Tulis test untuk login, simpan/ubah/hapus karyawan, absensi online/offline, lokasi, QR, jadwal, poster, logo, aturan sistem, dan sinkronisasi.
- Jalankan semua test terhadap database staging terpisah; jangan gunakan database produksi untuk eksperimen.
