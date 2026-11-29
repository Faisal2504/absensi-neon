<!-- =========================================================================
     BLOK LENGKAP ADMIN MURINDA (TEMPEL TEPAT SEBELUM </body> DI HALAMAN ADMIN)
     - Input Manual Logo Murinda (PNG, JPG, JPEG, WEBP, GIF, SVG)
     - QR Code Dinamis Karyawan (Otomatis Update saat Data Karyawan Berubah)
     - Sinkronisasi Real-Time & Otomatis tanpa Mengubah Desain Dashboard
     ========================================================================= -->

<!-- 1. Wadah Input Logo Murinda (otomatis terpasang rapi tanpa merusak layout) -->
<div id="murinda-logo-slot" style="margin:8px 0;"></div>

<!-- 2. Wadah QR Code Dinamis Karyawan -->
<div id="murinda-qr-container" style="margin:8px 0;"></div>

<!-- 3. Memuat Mesin Utama (pastikan file murinda-sync.js ada di folder yang sama) -->
<script src="murinda-sync.js"></script>

<!-- 4. Penghubung Otomatis Admin (Logo, Data Karyawan, & QR Dinamis) -->
<script>
(function initMurindaAdminComplete() {
  'use strict';

  if (typeof window === 'undefined' || !window.MurindaApp) {
    console.warn('[MurindaAdmin] Pastikan file murinda-sync.js sudah di-upload sejajar di GitHub.');
    return;
  }

  var App = window.MurindaApp;

  // A. Aktifkan input upload manual logo Murinda (PNG, JPG, dll.)
  App.pasangInputLogo('murinda-logo-slot');

  // B. Otomatis tandai tag <img> logo yang sudah ada di halaman agar ikut ter-update
  //    tanpa mengubah ukuran, class, maupun CSS asli dashboard Anda
  var semuaGambar = document.querySelectorAll('img');
  for (var i = 0; i < semuaGambar.length; i++) {
    var img = semuaGambar[i];
    var altText = (img.getAttribute('alt') || '').toLowerCase();
    var srcText = (img.getAttribute('src') || '').toLowerCase();
    if (altText.indexOf('murinda') !== -1 || srcText.indexOf('murinda') !== -1 || srcText.indexOf('logo') !== -1) {
      img.setAttribute('data-murinda-logo', 'true');
    }
  }

  // Terapkan ulang logo tersimpan ke semua gambar yang baru ditandai
  try {
    var logoTersimpan = localStorage.getItem('murinda_logo_v1');
    if (logoTersimpan) {
      App.terapkanLogo(logoTersimpan);
    }
  } catch (_) {}

  // C. Fungsi Lengkap untuk Menyimpan/Mengubah Data Karyawan & Memperbarui QR Dinamis
  window.simpanDanUpdateQrKaryawan = function (dataKaryawan, opsi) {
    if (!dataKaryawan || typeof dataKaryawan !== 'object') return null;
    var cfg = opsi || {};
    var targetWadah =
      cfg.container ||
      document.getElementById('murinda-qr-container') ||
      document.querySelector('[data-murinda-qr]');

    // Simpan & sinkronkan ke penyimpanan lokal + API server/Neon
    var daftarTerbaru = App.simpanKaryawan(dataKaryawan);
    var karyawanAktif = dataKaryawan;

    for (var j = 0; j < daftarTerbaru.length; j++) {
      if (
        String(daftarTerbaru[j].id) === String(dataKaryawan.id) ||
        (dataKaryawan.nik && String(daftarTerbaru[j].nik) === String(dataKaryawan.nik))
      ) {
        karyawanAktif = daftarTerbaru[j];
        break;
      }
    }

    // URL halaman login/aplikasi karyawan (otomatis mendeteksi domain Vercel Anda)
    var urlKaryawan =
      cfg.halamanKaryawan ||
      (window.location.origin + '/index.html');

    // Render ulang QR dinamis sesuai data terbaru karyawan
    if (targetWadah) {
      targetWadah.setAttribute('data-active-emp-id', String(karyawanAktif.id || karyawanAktif.nik || ''));
      App.tampilkanQr(targetWadah, karyawanAktif, Number(cfg.ukuran) || 150, urlKaryawan);
    }

    return karyawanAktif;
  };

  // D. Sinkronisasi Real-Time: Jika data karyawan berubah dari server/tab lain,
  //    QR Code di layar admin otomatis ikut diperbarui tanpa refresh halaman
  App.onUpdate(function (event) {
    if (!event || event.type !== 'EMP') return;
    var daftar = Array.isArray(event.payload) ? event.payload : [];
    if (daftar.length === 0) return;

    var wadah =
      document.getElementById('murinda-qr-container') ||
      document.querySelector('[data-murinda-qr]');
    if (!wadah) return;

    var idAktif = wadah.getAttribute('data-active-emp-id');
    var targetEmp = null;

    if (idAktif) {
      for (var k = 0; k < daftar.length; k++) {
        if (String(daftar[k].id) === String(idAktif) || String(daftar[k].nik) === String(idAktif)) {
          targetEmp = daftar[k];
          break;
        }
      }
    }
    if (!targetEmp) {
      targetEmp = daftar[daftar.length - 1];
    }

    if (targetEmp) {
      App.tampilkanQr(
        wadah,
        targetEmp,
        150,
        window.location.origin + '/index.html'
      );
    }
  });
})();
</script>
