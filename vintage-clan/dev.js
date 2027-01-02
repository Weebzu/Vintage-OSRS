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

// Dev only: MOCK_NAMES=1 npm run dev  fills in made-up names on the live diary overview, so the hover lists and the Master box
// can be tried before the real API change is deployed. Nothing is changed if the live API already sends them.
function withMockNames(d) {
  const made = (n, label) => Array.from({ length: n }, (_, i) => `${label} ${i + 1}`);
  (d.activities || []).forEach((a) => { if (!a.names) a.names = (a.holders || []).map((n, i) => made(n, `Member ${(d.tiers || [])[i] || i + 1}`)); });
  if (!d.masters) d.masters = made(Math.min((d.team || [0]).slice(-1)[0] || 0, (d.solo || [0]).slice(-1)[0] || 0), 'Master member');
  return d;
}

function proxy(req, res) {
  // If the connection to the live site drops, end this one request quietly instead of crashing the server.
  const fail = () => {
    if (!res.headersSent) { res.writeHead(502); res.end('Could not reach the live site'); }
    else res.destroy();
  };
  const mock = process.env.MOCK_NAMES && req.url.startsWith('/api/diary?action=overview');
  const upstream = https.request({ host: LIVE, path: req.url, method: req.method, headers: { ...req.headers, host: LIVE, ...(mock ? { 'accept-encoding': 'identity' } : {}) } }, (live) => {
    if (mock) {   // read the whole answer, add the made-up names, send it on
      let raw = '';
      live.on('data', (chunk) => { raw += chunk; });
      live.on('end', () => {
        let out = raw;
        try { out = JSON.stringify(withMockNames(JSON.parse(raw))); } catch {}
        const headers = { ...live.headers };
        delete headers['content-length'];
        res.writeHead(live.statusCode, headers);
        res.end(out);
      });
      live.on('error', fail);
      return;
    }
    res.writeHead(live.statusCode, live.headers);
    live.on('error', fail);
    live.pipe(res);
  });
  upstream.setTimeout(15000, () => upstream.destroy(new Error('timeout')));
  upstream.on('error', fail);
  res.on('error', () => upstream.destroy());
  req.on('error', () => upstream.destroy());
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