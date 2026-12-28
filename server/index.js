// Ritmo server (Render) — plain Node, zero dependencies.
// Jobs: /health (keepalive/status), /api/poll?since=<ISO> polling relay
// (clients poll this to learn "something changed / server time" and to keep
// the free instance warm), and static hosting of the Expo web export (dist/)
// when present. Real data sync goes app <-> Supabase directly (RLS);
// this service never sees user data or keys.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 10000;
const DIST = path.join(__dirname, '..', 'dist');
const startedAt = new Date().toISOString();
let lastPollAt = null;
let pollCount = 0;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === '/health') {
    return json(res, 200, { ok: true, service: 'ritmo', startedAt, now: new Date().toISOString() });
  }

  if (url.pathname === '/api/poll') {
    // Polling relay: app calls every 15s while active (same cadence as the
    // Supabase pull). Returns server time + poll stats; `since` is echoed so
    // clients can use it as a watermark hint. No user data passes through.
    pollCount += 1;
    lastPollAt = new Date().toISOString();
    return json(res, 200, {
      ok: true,
      now: lastPollAt,
      since: url.searchParams.get('since') || null,
      pollIntervalSeconds: 15,
      pollCount,
    });
  }

  // Static web export with SPA fallback
  const safe = path.normalize(url.pathname).replace(/^(\.\.[/\\])+/, '');
  let file = path.join(DIST, safe === '/' ? 'index.html' : safe);
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST, 'index.html');
  }
  if (!fs.existsSync(file)) {
    return json(res, 200, {
      ok: true, service: 'ritmo',
      note: 'Web export not built yet. Run: npx expo export --platform web',
      health: '/health', poll: '/api/poll?since=<ISO>',
    });
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, () => console.log(`ritmo server on :${PORT} (poll every 15s, /health, /api/poll)`));
