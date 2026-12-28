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

  if (url.pathname === '/privacidade') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ritmo — Política de Privacidade</title><style>body{font-family:system-ui,sans-serif;background:#F6F5F2;color:#1c1c1e;max-width:680px;margin:40px auto;padding:0 20px;line-height:1.6}h1{font-size:28px}h2{font-size:18px;margin-top:28px}</style></head><body>
<h1>Ritmo — Política de Privacidade</h1>
<p>Última atualização: 27 de dezembro de 2026.</p>
<p>O Ritmo é um aplicativo de rotina compartilhada para duas pessoas: lembretes, listas de compras e organização do dia a dia.</p>
<h2>Dados que coletamos</h2>
<p>Ao entrar com sua conta Google, recebemos seu nome, e-mail e foto de perfil, usados apenas para identificar você dentro da sua casa compartilhada. Os dados que você cria no app (lembretes, itens de compra, despesas registradas) ficam armazenados no Supabase, com regras de acesso que limitam a leitura aos membros da sua casa. Dados marcados como privados só são visíveis para você.</p>
<h2>Como usamos</h2>
<p>Usamos seus dados somente para operar o aplicativo: sincronizar entre os aparelhos dos membros da casa e enviar notificações que você autorizar. Não vendemos dados, não exibimos anúncios e não compartilhamos suas informações com terceiros além dos provedores de infraestrutura (Supabase e Google para autenticação).</p>
<h2>Exclusão</h2>
<p>Você pode sair da casa compartilhada a qualquer momento pelo aplicativo e solicitar a exclusão dos seus dados pelo e-mail de contato abaixo.</p>
<h2>Contato</h2>
<p>gabs99716@gmail.com</p>
</body></html>`);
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
