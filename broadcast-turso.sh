#!/data/data/com.termux/files/usr/bin/bash
set -a
[ -f .env.local ] && . ./.env.local
set +a

DB_URL="${TURSO_DATABASE_URL:-$LIBSQL_DATABASE_URL}"
DB_TOKEN="${TURSO_AUTH_TOKEN:-$LIBSQL_AUTH_TOKEN}"

if [ -z "$DB_URL" ] || [ -z "$DB_TOKEN" ]; then
  echo "ERROR: TURSO_DATABASE_URL atau TURSO_AUTH_TOKEN belum tersimpan di .env.local"
  exit 1
fi

TARGET_URL="${1:-https://absensi-neon.pages.dev}"
VER="v-$(date +%Y%m%d-%H%M%S)"
HTTP_URL="$(echo "$DB_URL" | sed 's|^libsql://|https://|')/v2/pipeline"

curl -s -X POST "$HTTP_URL" \
  -H "Authorization: Bearer $DB_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"requests\":[{\"type\":\"execute\",\"stmt\":{\"sql\":\"CREATE TABLE IF NOT EXISTS app_server_registry (id TEXT PRIMARY KEY, active_url TEXT, admin_url TEXT, deploy_version TEXT, updated_at TEXT)\"}},{\"type\":\"execute\",\"stmt\":{\"sql\":\"INSERT INTO app_server_registry VALUES ('GLOBAL_PRIMARY',?,?,?,?) ON CONFLICT(id) DO UPDATE SET active_url=excluded.active_url, admin_url=excluded.admin_url, deploy_version=excluded.deploy_version, updated_at=excluded.updated_at\",\"args\":[{\"type\":\"text\",\"value\":\"$TARGET_URL\"},{\"type\":\"text\",\"value\":\"$TARGET_URL\"},{\"type\":\"text\",\"value\":\"$VER\"},{\"type\":\"text\",\"value\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}]}},{\"type\":\"close\"}]}"
echo ""
echo "Turso tersinkron -> $TARGET_URL ($VER)"
