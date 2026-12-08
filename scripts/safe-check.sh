#!/usr/bin/env bash
set -euo pipefail

required_vars=(
  TURSO_DATABASE_URL
  TURSO_AUTH_TOKEN
  TIDB_HOST
  TIDB_PORT
  TIDB_USER
  TIDB_PASSWORD
  TIDB_DATABASE
  IMAGEKIT_PUBLIC_KEY
  IMAGEKIT_PRIVATE_KEY
  IMAGEKIT_URL_ENDPOINT
  RESEND_API_KEY
  RESEND_FROM_EMAIL
  BUG_NOTIFY_TO_EMAIL
)

missing=0
for var in "${required_vars[@]}"; do
  if [ -z "${!var:-}" ]; then
    echo "ERROR: Variabel $var belum diatur."
    missing=1
  fi
done

if [ "$missing" -ne 0 ]; then
  exit 1
fi

echo "[OK] Semua environment variables Turso, TiDB, ImageKit, dan Resend tersedia."
