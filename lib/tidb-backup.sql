-- Fast Absensi Pro MFR: TiDB backup snapshot table
-- This table stores the app_state JSON snapshot. It does not alter Turso.
CREATE TABLE IF NOT EXISTS fast_absensi_state_backup (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  state_json LONGTEXT NOT NULL,
  updated_at BIGINT NOT NULL,
  source VARCHAR(24) NOT NULL DEFAULT 'turso'
);
