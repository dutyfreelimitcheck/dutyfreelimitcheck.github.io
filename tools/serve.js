// Shows the site on this computer at http://localhost:4175/
// Use: node tools/serve.js
const http = require('http'), fs = require('fs'), path = require('path');
const site = require('./folder.js'), port = 4175;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
http.createServer((req, res) => {
  let name;
  try { name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) || 'index.html'; } catch { name = '.'; }
  const file = path.join(site, name), inside = path.relative(site, file);
  const hidden = inside.startsWith('..') || inside.split(path.sep).some(part => part.startsWith('.'));
  if (hidden || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
  const headers = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
  // Browsers ask for a film in pieces, so that you can move about in it
  const size = fs.statSync(file).size, piece = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if (!piece || +piece[1] >= size) { res.writeHead(200, { ...headers, 'Content-Length': size }); return fs.createReadStream(file).pipe(res); }
  const start = +piece[1], end = Math.min(piece[2] ? +piece[2] : size - 1, size - 1);
  res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
  fs.createReadStream(file, { start, end }).pipe(res);
}).listen(port, 'localhost', () => console.log(`http://localhost:${port}/`));
