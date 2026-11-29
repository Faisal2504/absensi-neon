CREATE TABLE IF NOT EXISTS karyawan (
  id_karyawan VARCHAR(50) PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  pin VARCHAR(20) NOT NULL,
  role VARCHAR(20) DEFAULT 'karyawan',
  departemen VARCHAR(100) DEFAULT 'Security Dormitory Batang',
  shift_jam VARCHAR(20) DEFAULT '07:00'
);

ALTER TABLE karyawan
  ADD COLUMN IF NOT EXISTS departemen VARCHAR(100) DEFAULT 'Security Dormitory Batang';

ALTER TABLE karyawan
  ADD COLUMN IF NOT EXISTS shift_jam VARCHAR(20) DEFAULT '07:00';

CREATE TABLE IF NOT EXISTS jadwal_keberangkatan (
  id_karyawan VARCHAR(50) NOT NULL,
  nama VARCHAR(100) NOT NULL,
  tanggal DATE NOT NULL,
  jam_berangkat VARCHAR(10) NOT NULL,
  jam_pulang VARCHAR(10) DEFAULT '17:00',
  toleransi_menit INT DEFAULT 10,
  lat DOUBLE PRECISION DEFAULT -6.914744,
  lng DOUBLE PRECISION DEFAULT 109.712890,
  radius_meter INT DEFAULT 150,
  PRIMARY KEY (id_karyawan, tanggal)
);

CREATE TABLE IF NOT EXISTS log_absensi (
  id_log VARCHAR(100) PRIMARY KEY,
  tanggal DATE NOT NULL,
  id_karyawan VARCHAR(50) NOT NULL,
  nama VARCHAR(100) NOT NULL,
  jenis VARCHAR(20) NOT NULL,
  waktu_scan VARCHAR(10) NOT NULL,
  jadwal_berangkat VARCHAR(10) NOT NULL,
  telat_menit INT DEFAULT 0,
  status VARCHAR(30) NOT NULL,
  koordinat_gps VARCHAR(60),
  jarak_meter INT DEFAULT 0,
  mode_rekam VARCHAR(20) DEFAULT 'Online',
  qr_id VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sinkronisasi / Upsert data Admin, Manager, dan Karyawan ke database server
INSERT INTO karyawan (id_karyawan, nama, pin, role, departemen, shift_jam)
VALUES
  ('ADM-001', 'Admin Operasional', '0000', 'admin', 'Administrator', '07:00'),
  ('MGR-001', 'Manager Operasional', '2026', 'manager', 'Manajemen', '07:00'),
  ('AP-SCRTY-MPI.22112026.0001', 'ANGGAR PERMADI', '1001', 'karyawan', 'Security Dormitory Batang', '07:00'),
  ('DDS-SCRTY-MPI.22112026.0002', 'DANAR SETIAN SUGIYANTO', '0002', 'karyawan', 'Security Dormitory Batang', '15:00'),
  ('JRA-SCRTY-MPI.22112026.0003', 'JULDA REKSA ADI', '0003', 'karyawan', 'Security Dormitory Batang', '23:00'),
  ('LJ-SCRTY-MPI.22112026.0004', 'LATIF JUNIYANTON', '0004', 'karyawan', 'Security Dormitory Batang', '07:00'),
  ('KRY-001', 'Budi Santoso', '1234', 'karyawan', 'Operasional', '07:00')
ON CONFLICT (id_karyawan) DO UPDATE SET
  nama = EXCLUDED.nama,
  pin = EXCLUDED.pin,
  role = EXCLUDED.role,
  departemen = EXCLUDED.departemen,
  shift_jam = EXCLUDED.shift_jam;

-- Sinkronisasi jadwal keberangkatan hari ini ke database server
INSERT INTO jadwal_keberangkatan (
  id_karyawan,
  nama,
  tanggal,
  jam_berangkat,
  jam_pulang,
  toleransi_menit,
  lat,
  lng,
  radius_meter
)
SELECT
  k.id_karyawan,
  k.nama,
  CURRENT_DATE,
  k.shift_jam,
  '17:00',
  10,
  -6.914744,
  109.712890,
  150
FROM karyawan k
WHERE k.role = 'karyawan'
ON CONFLICT (id_karyawan, tanggal) DO UPDATE SET
  nama = EXCLUDED.nama,
  jam_berangkat = EXCLUDED.jam_berangkat;
