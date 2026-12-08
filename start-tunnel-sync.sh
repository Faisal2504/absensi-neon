#!/data/data/com.termux/files/usr/bin/bash
set -a; [ -f .env.local ] && . ./.env.local; set +a

pkill -f "next start" 2>/dev/null || true
pkill -f "cloudflared tunnel" 2>/dev/null || true

[ -d .next ] || npm run build
nohup npx next start -p 3000 > next.log 2>&1 &
sleep 3

rm -f tunnel.log
nohup cloudflared tunnel --url http://localhost:3000 > tunnel.log 2>&1 &

echo "Menunggu URL Cloudflare Tunnel..."
TUNNEL_URL=""
for i in $(seq 1 20); do
  TUNNEL_URL=$(grep -oE 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' tunnel.log 2>/dev/null | head -n 1)
  [ -n "$TUNNEL_URL" ] && break
  sleep 1
done

if [ -z "$TUNNEL_URL" ]; then
  echo "Gagal mendapatkan URL tunnel. Cek log: cat tunnel.log"
  exit 1
fi

./broadcast-turso.sh "$TUNNEL_URL"
echo "=========================================="
echo "SERVER AKTIF : $TUNNEL_URL"
echo "HALAMAN ABSEN: $TUNNEL_URL/karyawan"
echo "=========================================="
