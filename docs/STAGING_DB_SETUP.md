# Panduan Menyiapkan Database Turso Staging

Dokumen ini menyiapkan database uji yang benar-benar terpisah dari database produksi FAST ABSENSI PRO MFR.

## Aturan keselamatan

- Buat database baru bernama `fast-absensi-staging` (atau nama staging lain yang jelas).
- Jangan memakai URL database produksi atau token produksi.
- Jangan menempelkan token, URL berisi kredensial, atau Secret Access Key ke chat, issue, commit, atau file proyek.
- Jangan mengubah environment Variables produksi di Vercel.
- Jangan menjalankan pengujian yang menulis data sebelum identitas database staging diverifikasi.
- Gunakan hanya data sintetis; jangan menyalin data karyawan, PIN, atau absensi produksi.
- Pembuatan database dan penyimpanan secret dilakukan oleh pemilik akun melalui dashboard/CLI provider. Dokumen ini tidak melakukan perubahan pada akun provider.

## 1. Buat database staging terpisah

Melalui dashboard Turso, buat database baru dengan nama seperti:

```text
fast-absensi-staging
```

Pastikan database tersebut merupakan database baru, bukan database produksi yang diganti namanya atau direplikasi untuk pengujian tulis.

Alternatif melalui Turso CLI, jika sudah terpasang dan akun telah login:

```bash
turso db create fast-absensi-staging
turso db show fast-absensi-staging --url
```

Periksa bahwa nama/hostname database yang tampil jelas mengarah ke database staging. Jangan lanjut bila identitasnya meragukan.

## 2. Buat token khusus staging

Buat database auth token untuk database `fast-absensi-staging` saja. Berikan hak minimum yang dibutuhkan untuk pengujian staging. Jangan gunakan token organisasi atau token database produksi.

Simpan token langsung ke secret manager yang sesuai. Jangan menaruh nilainya di source code, `.env` yang di-commit, log CI, screenshot, atau chat.

## 3. Siapkan environment staging secara terpisah

Runtime atau workflow staging nantinya memerlukan dua variabel:

- `TURSO_DATABASE_URL`: URL database staging.
- `TURSO_AUTH_TOKEN`: token khusus database staging.

Simpan sebagai secrets pada lingkungan staging yang terisolasi. Jika memakai GitHub Actions, gunakan Environment bernama `staging` dan batasi aksesnya. Jangan menambahkan atau mengganti secrets pada environment produksi. Jangan menganggap preview deployment Vercel otomatis aman: preview dapat mewarisi environment variables produksi jika tidak dipisahkan.

Belum ada secret yang perlu ditambahkan ke repository pada tahap dokumentasi ini.

## 4. Verifikasi sebelum pengujian

Sebelum menjalankan kode yang memanggil `getDb()`, `createSession()`, atau fungsi lain yang dapat membuat tabel/menulis data, verifikasikan seluruh hal berikut:

- [ ] Nama database adalah `fast-absensi-staging` atau nama staging yang disetujui.
- [ ] URL database staging bukan URL database produksi.
- [ ] Token dibuat khusus untuk database staging.
- [ ] Secret hanya tersedia pada runtime/environment staging.
- [ ] Tidak ada fallback ke URL/token produksi jika secret staging kosong.
- [ ] Pengujian memakai data sintetis.
- [ ] Ada prosedur menghapus dan membuat ulang database staging bila pengujian gagal.

Jika salah satu poin belum dapat dipastikan, hentikan pengujian. Jangan mencoba koneksi dengan kredensial produksi sebagai jalan pintas.

## 5. Urutan uji setelah staging terverifikasi

1. Uji koneksi baca sederhana dan pastikan identitas database yang tersambung.
2. Jalankan pemeriksaan skema hanya pada staging.
3. Buat fixture akun sintetis dengan PIN uji, bukan PIN karyawan sungguhan.
4. Uji pembuatan, pembacaan, kedaluwarsa, dan pencabutan sesi.
5. Uji validasi Origin/CSRF dan matriks izin ADMIN, MANAGER, serta STAFF.
6. Uji regresi antrean offline dan QR menggunakan token uji.
7. Catat hasil, log yang sudah disanitasi, dan status tiap pengujian.

## Status saat dokumen dibuat

- Panduan staging: disiapkan.
- Database staging: belum diverifikasi.
- Secrets staging: belum dikonfigurasi.
- Pengujian database/session: belum dijalankan.
- Database dan data produksi: tidak disentuh.

**Penting untuk implementasi berikutnya:** `lib/server-auth.ts` saat ini menggunakan `getDb()` bersama. Fungsi tersebut dapat membuat tabel `auth_sessions` pada database yang sedang dikonfigurasi. Karena itu, jangan panggil helper autentikasi sebelum runtime dipastikan memakai database staging. Untuk pengujian otomatis, lebih aman menggunakan injeksi koneksi database eksplisit daripada fallback ke konfigurasi aplikasi umum.
