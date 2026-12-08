#!/data/data/com.termux/files/usr/bin/bash
set -e

NEW_VER="build-$(date +%Y%m%d-%H%M%S)"
MAIN_URL="https://absensi-neon.pages.dev"

echo "1. Push perubahan ke GitHub (memicu build otomatis Cloudflare Pages)..."
git add .
git commit -m "Sync realtime & Smart Fast Recovery ($NEW_VER)" || true
git push origin main

echo "2. Siarkan versi & URL terbaru ke jalur publik Turso..."
curl -s -X POST "$MAIN_URL/api/sync" \
  -H "Content-Type: application/json" \
  -d "{\"active_url\":\"$MAIN_URL\",\"admin_url\":\"$MAIN_URL\",\"deploy_version\":\"$NEW_VER\"}"

echo ""
echo "Selesai! Semua perangkat karyawan & admin akan otomatis beralih ke versi $NEW_VER."
