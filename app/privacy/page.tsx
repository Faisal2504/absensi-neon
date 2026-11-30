export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-800 px-5 py-10">
      <div className="max-w-2xl mx-auto bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-4">
        <h1 className="text-xl font-bold text-slate-900">
          Kebijakan Privasi — FAST ABSENSI PRO
        </h1>
        <p className="text-xs text-slate-500">Versi Aplikasi: V.1.0.0.25.04.97</p>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-semibold text-slate-900">1. Data yang Dikumpulkan</h2>
          <p>
            Aplikasi ini digunakan untuk pencatatan kehadiran internal karyawan
            dan mengumpulkan data berikut saat proses absensi:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Identitas karyawan (Nama, ID Karyawan, Departemen, dan Jadwal Shift).</li>
            <li>Titik koordinat lokasi (GPS) untuk memverifikasi radius area kerja.</li>
            <li>Foto selfie dan pemindaian kode QR sebagai bukti kehadiran.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-semibold text-slate-900">2. Penggunaan & Penyimpanan Data</h2>
          <p>
            Seluruh data hanya digunakan untuk keperluan rekapitulasi kehadiran
            operasional perusahaan dan tidak dibagikan maupun dijual kepada pihak
            ketiga mana pun.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-semibold text-slate-900">3. Penghapusan Data</h2>
          <p>
            Karyawan dapat mengajukan pembaruan atau penghapusan data kehadiran
            melalui Administrator Operasional perusahaan.
          </p>
        </section>
      </div>
    </main>
  );
}
