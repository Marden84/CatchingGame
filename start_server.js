/**
 * start_server.js — Lokaler HTTP-Server (Node.js)
 * Starten mit: node start_server.js
 */

const http = require('http');
const fs   = require('fs');
const path = require('path');
const os   = require('os');

const PORT = 8080;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css',
  '.js':   'application/javascript',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.txt':  'text/plain',
  '.ico':  'image/x-icon',
};

function getLocalIp() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return '127.0.0.1';
}

const server = http.createServer((req, res) => {
  let urlPath = req.url.split('?')[0];
  if (urlPath === '/') urlPath = '/index.html';

  const filePath = path.join(ROOT, urlPath);
  const ext      = path.extname(filePath).toLowerCase();
  const mime     = MIME[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('404 Not Found: ' + urlPath);
      return;
    }
    res.writeHead(200, { 'Content-Type': mime });
    res.end(data);
  });
});

const localIp = getLocalIp();

server.listen(PORT, () => {
  const sep = '='.repeat(54);
  console.log(`\n${sep}`);
  console.log(`  🎯  Catcher Game — lokaler Server`);
  console.log(sep);
  console.log(`  Am PC öffnen:     http://localhost:${PORT}`);
  console.log(`  Auf dem Handy:    http://${localIp}:${PORT}`);
  console.log(`\n  ➡  Im Spiel auf "📱 Play on Phone" klicken`);
  console.log(`     und den QR-Code mit dem Handy scannen.`);
  console.log(`\n  Beide Geräte müssen im selben WLAN sein!`);
  console.log(`${sep}`);
  console.log(`  Server läuft... Ctrl+C zum Beenden.\n`);

  // Browser öffnen
  const { exec } = require('child_process');
  exec(`start http://localhost:${PORT}`);
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\n⚠️  Port ${PORT} ist bereits belegt.`);
    console.error(`   Schliesse anderen Server oder ändere PORT in dieser Datei.\n`);
    process.exit(1);
  }
});
