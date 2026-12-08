#!/data/data/com.termux/files/usr/bin/bash
set -e
VER="v-$(date +%Y%m%d-%H%M%S)"
URL="https://absensi-neon.pages.dev"
git add .
git commit -m "Smart Fast Recovery & Vault Safe $VER" || true
git push origin main
echo "Menunggu 15 detik sebelum broadcast..."
sleep 15
curl -s -X POST "$URL/api/server-registry" -H "Content-Type: application/json" -d "{\"active_url\":\"$URL\",\"admin_url\":\"$URL\",\"deploy_version\":\"$VER\"}"
echo ""
