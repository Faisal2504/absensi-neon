-- Skema resmi Fast Absensi Pro MFR (Turso / libSQL)
-- Jalankan sekali di Turso shell jika tabel rusak:
--   DROP TABLE IF EXISTS app_state;
--   lalu jalankan isi file ini.

CREATE TABLE IF NOT EXISTS app_state (
  id TEXT PRIMARY KEY NOT NULL,
  data TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL DEFAULT 0
);

-- Migrasi jika tabel lama pakai nama kolom berbeda
-- (API juga auto-migrate saat runtime)

CREATE INDEX IF NOT EXISTS idx_app_state_updated ON app_state(updated_at);
