// Local preview: serves public/ from this computer and forwards /api requests
// to the live site, so pages show real data without any secret keys.
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const LIVE = 'vintageosrs.com';
const PUBLIC = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain',
};

function proxy(req, res) {
  const upstream = https.request({ host: LIVE, path: req.url, method: req.method, headers: { ...req.headers, host: LIVE } }, (live) => {
    res.writeHead(live.statusCode, live.headers);
    live.pipe(res);
  });
  upstream.on('error', () => { res.writeHead(502); res.end('Could not reach the live site'); });
  req.pipe(upstream);
}

function serve(req, res) {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.join(PUBLIC, url.endsWith('/') ? url + 'index.html' : path.extname(url) ? url : url + '.html');
  if (url === '/setups') { res.writeHead(302, { Location: '/setups/' }); return res.end(); }
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  const page = !path.extname(url) && url.startsWith('/guides/') ? path.join(PUBLIC, 'guides.html')
    : !path.extname(url) && url.startsWith('/player') ? path.join(PUBLIC, 'player.html')
    : file;
  fs.readFile(page, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(page)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}

http.createServer((req, res) => (req.url.startsWith('/api/') ? proxy(req, res) : serve(req, res)))
  .listen(PORT, () => console.log(`Vintage running at http://localhost:${PORT} (data from ${LIVE})`));
