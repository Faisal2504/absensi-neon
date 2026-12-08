const http = require('http');
const fs = require('fs');
const path = require('path');

const port = 3000;
const publicDir = path.join(__dirname, 'public');
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
};

function kirimNotifikasiBug(sumber, pesan) {
  const apiKey = process.env.RESEND_API_KEY;
  const adminEmail = process.env.ADMIN_EMAIL || 'muhammadfaisal250497@gmail.com';
  if (!apiKey) return;
  const payload = JSON.stringify({
    from: 'Fast Absensi Pro <onboarding@resend.dev>',
    to: [adminEmail],
    subject: `[Bug Server - ${sumber}] Fast Absensi Pro`,
    text: `Terjadi kendala pada ${sumber}:\n\n${pesan}`
  });
  const req = http.request('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  }, (res) => res.resume());
  req.on('error', () => {});
  req.write(payload);
  req.end();
}

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  kirimNotifikasiBug('server-termux', err.stack || err.message);
});

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  if (cleanUrl !== '/') {
    const filePath = path.join(publicDir, cleanUrl);
    if (filePath.startsWith(publicDir) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
      return fs.createReadStream(filePath).pipe(res);
    }
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="manifest" href="/manifest.json"><title>Fast Absensi Pro MFR</title></head><body style="font-family:sans-serif;background:#0b0f19;color:#f8fafc;padding:24px"><h1>Fast Absensi Pro MFR</h1><p>Server aktif di Termux dan terhubung ke Cloudflare Tunnel.</p><p>Admin: ${process.env.ADMIN_EMAIL || 'muhammadfaisal250497@gmail.com'}</p></body></html>`);
});

server.listen(port, '127.0.0.1', () => {
  console.log('Server aktif di http://127.0.0.1:' + port);
});
