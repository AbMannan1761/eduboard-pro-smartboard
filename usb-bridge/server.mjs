import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = 4789;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

function getLocalIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    for (const a of addrs) {
      if (a.family === 'IPv4' && !a.internal) {
        const isUsb = /usb|rndis|tether|ethernet/i.test(name) || a.address.startsWith('192.168.42.');
        ips.push({ name, address: a.address, isUsb });
      }
    }
  }
  // Prefer USB Tethering interfaces first!
  ips.sort((a, b) => Number(b.isUsb) - Number(a.isUsb));
  return ips;
}

// Optional: if ADB is installed, auto-forward port 4789 over USB cable
exec(`adb reverse tcp:${PORT} tcp:${PORT}`, (err) => {
  if (!err) {
    console.log(`[ADB] USB Reverse Port Forwarding active on port ${PORT}!`);
  }
});

const server = http.createServer((req, res) => {
  // CORS headers so Vercel / GitHub Pages can query http://127.0.0.1:4789/info
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (urlObj.pathname === '/info') {
    const ips = getLocalIPs();
    const preferredIp = ips[0]?.address || '127.0.0.1';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        port: PORT,
        preferredIp,
        ips,
        padUrl: `http://${preferredIp}:${PORT}/?writingpad=usb-direct&usb=1`,
      })
    );
    return;
  }

  // Serve built SmartBoard dist/ so Tablet can open the Writing Pad directly over USB/LAN with zero internet!
  if (fs.existsSync(DIST_DIR)) {
    let reqPath = urlObj.pathname === '/' ? '/index.html' : urlObj.pathname;
    const fullPath = path.join(DIST_DIR, reqPath);
    const targetFile = fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()
      ? fullPath
      : path.join(DIST_DIR, 'index.html');
    const ext = path.extname(targetFile);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(targetFile).pipe(res);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('EduBoard Pro USB Direct Bridge is running on port ' + PORT);
});

const wss = new WebSocketServer({ server });
const hosts = new Set();
const clients = new Set();

wss.on('connection', (ws, req) => {
  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const role = urlObj.searchParams.get('role') || 'client';

  if (role === 'host') {
    hosts.add(ws);
    console.log(`[USB Bridge] Laptop Host connected (hosts=${hosts.size}, tablets=${clients.size})`);
    if (clients.size > 0) {
      ws.send(JSON.stringify({ type: 'hello' }));
    }
  } else {
    clients.add(ws);
    console.log(`[USB Bridge] Tablet Client connected (hosts=${hosts.size}, tablets=${clients.size})`);
    for (const h of hosts) {
      if (h.readyState === 1) h.send(JSON.stringify({ type: 'hello' }));
    }
  }

  ws.on('message', (data) => {
    const str = data.toString();
    const targets = role === 'host' ? clients : hosts;
    for (const t of targets) {
      if (t.readyState === 1) {
        t.send(str);
      }
    }
  });

  ws.on('close', () => {
    hosts.delete(ws);
    clients.delete(ws);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIPs();
  console.log('\n=======================================================');
  console.log('  EduBoard Pro — USB Direct Writing Pad Bridge (2ms)');
  console.log('=======================================================');
  console.log(`  Status: RUNNING on port ${PORT}`);
  if (ips.length > 0) {
    console.log(`  Tablet USB/LAN URL: http://${ips[0].address}:${PORT}/?writingpad=usb-direct&usb=1`);
  }
  console.log('  Keep this window open while writing with USB Direct!');
  console.log('=======================================================\n');
});
