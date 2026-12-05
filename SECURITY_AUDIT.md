# Audit Keamanan Fast Absensi Pro
Tanggal audit: 2026-12-05
Branch: audit/perbaikan-keamanan-2026-12-05
Status: audit kode; belum ada perubahan produksi atau migrasi database.

## Ringkasan
Audit terhadap branch ini menemukan masalah keamanan kritis pada API. Jangan menganggap deployment saat ini aman hanya karena kredensial Turso tersedia. Akses ke database dan otorisasi pengguna adalah dua hal yang berbeda.

## Temuan terverifikasi

### Kritis — `app/api/sync/route.ts`
- GET mengembalikan `state` penuh tanpa memeriksa sesi pengguna. Data karyawan, pengaturan, dan riwayat yang ada di state dapat terbaca publik.
- POST menerima `state`, `forceReplace`, dan `updatedBy` dari request tanpa autentikasi/otorisasi. Pengirim dapat memanipulasi data dan metadata perubahan.
- Penulisan Turso/D1/Neon ditangani dengan `.catch(() => null)`; hasil kegagalan tidak dipastikan sebelum respons `ok: true` diberikan.
- Pembacaan menggunakan `Promise.any()`, sehingga database tercepat menang, bukan sumber data dengan versi paling baru. Ini berisiko mengembalikan data lama saat beberapa database berbeda isi.
- Memori proses dipakai sebagai fallback. Memori instance Cloudflare tidak persisten dan tidak boleh dianggap sebagai penyimpanan utama.

### Kritis — `app/api/all-in/route.ts`
- GET mengembalikan pengaturan, daftar karyawan, dan absensi tanpa autentikasi.
- POST menyediakan aksi pengelolaan karyawan, impor, edit/hapus absensi, dan pengaturan tanpa autentikasi/otorisasi yang terlihat.
- Skema menyimpan `pin_code` sebagai teks biasa dan pembuatan tabel menyisipkan akun admin awal dengan PIN default. Ini harus dimigrasikan dengan rencana kompatibilitas, bukan sekadar mengganti skema secara langsung.
- Endpoint absensi menerima identitas, waktu, dan jarak dari klien. Nilai tersebut tidak boleh dianggap bukti yang tepercaya tanpa validasi server.

### Tinggi — `app/page.tsx`
- Konfigurasi admin/PIN terdapat di bundle halaman klien. Setiap nilai rahasia yang dikirim ke browser dapat dibaca pengguna.
- Login sisi klien bukan kontrol akses API. Menyembunyikan dashboard tidak mencegah pemanggilan endpoint secara langsung.
- Perlu menelusuri semua pemanggil API dan alur login sebelum memindahkan autentikasi ke server agar tidak memutus login pengguna yang sah.

### Tinggi — `components/TurboSyncEngine.tsx`
- Sinkronisasi GET berjalan setiap 500 ms. Ini dapat menghasilkan sekitar 172.800 permintaan per hari per perangkat yang terus aktif, sebelum menghitung POST dan perangkat lain.
- Error jaringan ditelan tanpa status yang dapat dilihat pengguna, sehingga kegagalan sinkronisasi dapat tidak disadari.

### Sedang — `lib/db.ts` dan `wrangler.toml`
- `lib/db.ts` menggunakan `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN`; keberadaan kode koneksi tidak membuktikan secret tersedia di runtime deployment.
- `wrangler.toml` hanya mendeklarasikan `nodejs_compat`; konfigurasi secret harus dikelola sebagai environment variables/secrets pada Cloudflare, bukan ditulis ke repositori.

## Urutan remediasi yang aman
1. Petakan semua pemanggil `/api/sync` dan `/api/all-in`, termasuk alur login karyawan/admin dan mode offline.
2. Implementasikan login server-side, cookie sesi HttpOnly/Secure/SameSite, rotasi sesi, masa berlaku, dan logout. Simpan hash PIN menggunakan algoritma password hashing yang sesuai; jangan menaruh PIN atau token di source/bundle browser.
3. Terapkan otorisasi per aksi: data absensi yang memang perlu dikirim oleh karyawan harus dibatasi pada identitas dan aksi miliknya; pengelolaan pegawai, pengaturan, edit/hapus, dan full-state replacement khusus admin.
4. Lindungi GET dari kebocoran data dan minimalkan kolom yang dikembalikan. Jangan mengirim `pin_code` ke browser.
5. Tetapkan Turso sebagai satu-satunya sumber utama. Nonaktifkan pembacaan multi-database yang memilih hasil tercepat. D1/Neon hanya boleh menjadi backup jika ada proses replikasi dan pemulihan yang eksplisit serta teruji.
6. Pastikan transaksi berhasil sebelum mengembalikan sukses; tambahkan validasi skema, batas ukuran request, idempotensi, dan penanganan konflik versi.
7. Kurangi polling; gunakan interval adaptif, backoff saat error, dan sinkronisasi saat fokus/online.
8. Buat backup terjadwal terenkripsi dan uji pemulihan ke database terpisah sebelum mengandalkannya.

## Batasan dan perlindungan data
- Tidak ada PIN, token, atau kredensial yang disalin ke dokumen ini.
- Tidak ada tabel, data karyawan, maupun riwayat absensi yang diubah.
- Tidak ada secret Cloudflare yang dibaca atau diubah.
- Tidak ada deployment produksi yang dilakukan.
- Perbaikan autentikasi belum boleh diterapkan secara parsial: semua pemanggil lama harus diperbarui dan diuji bersama, atau pengguna sah dapat terkunci dari aplikasi.

## Kriteria sebelum pull request dinyatakan siap
- Build/lint lulus.
- API tanpa sesi mendapat 401/403 untuk data dan operasi terlindungi.
- Karyawan tidak dapat menjalankan aksi admin atau membaca data karyawan lain.
- Admin yang sah tetap dapat login dan melakukan semua fungsi yang diizinkan.
- PIN tidak muncul pada respons API atau bundle klien.
- Uji integrasi memastikan data lama dan riwayat absensi tetap utuh.
- Uji sinkronisasi membuktikan kegagalan database tidak pernah dilaporkan sebagai sukses.
- Backup dapat dipulihkan dan diverifikasi.
