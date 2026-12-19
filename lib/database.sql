CREATE TABLE IF NOT EXISTS app_state (
  id TEXT PRIMARY KEY NOT NULL,
  data TEXT NOT NULL DEFAULT '{}',
  rev INTEGER NOT NULL DEFAULT 1,
  server_code TEXT NOT NULL DEFAULT 'MFR-BUILD-01',
  canonical_url TEXT NOT NULL DEFAULT 'https://absensi-neon.pages.dev',
  updated_at INTEGER NOT NULL DEFAULT 0
);

-- Jika tabel lama sudah ada tetapi kolom belum lengkap, jalankan satu per satu
-- (abaikan error jika kolom sudah tersedia):
-- ALTER TABLE app_state ADD COLUMN rev INTEGER NOT NULL DEFAULT 1;
-- ALTER TABLE app_state ADD COLUMN server_code TEXT NOT NULL DEFAULT 'MFR-BUILD-01';
-- ALTER TABLE app_state ADD COLUMN canonical_url TEXT NOT NULL DEFAULT 'https://absensi-neon.pages.dev';
-- ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_app_state_updated ON app_state(updated_at);

