// statuspage: tiny zero-dep uptime checker. checks status AND body.
const http = require('http'), fs = require('fs'), path = require('path');
const HOST = process.env.NEXTWEB_HOST || '127.0.0.1';
const PORT = parseInt(process.env.NEXTWEB_PORT || '3000', 10);
const DATA = process.env.NEXTWEB_DATA_DIR || __dirname;
const LOG = path.join(DATA, 'checks.jsonl');
const EVERY = parseInt(process.env.CHECK_EVERY_MS || '5000', 10);
const self = 'http://' + HOST + ':' + PORT;
const targets = [
  { name: 'liar (200, broken inside)', url: self + '/liar', expect: '"ok":true' },
  { name: 'self', url: self + '/healthz', expect: '"ok":true' },
];
let last = [];
let total = 0;
try { total = fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean).length; } catch {}
function check(t) {
  return new Promise((done) => {
    const t0 = Date.now();
    const req = http.get(t.url, { timeout: 2000 }, (res) => {
      let body = '';
      res.on('data', (d) => (body += d));
      res.on('end', () => done({ name: t.name, status: res.statusCode, byStatus: res.statusCode === 200 ? 'UP' : 'DOWN',
        byBody: res.statusCode === 200 && body.includes(t.expect) ? 'UP' : 'DOWN', ms: Date.now() - t0 }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (e) => done({ name: t.name, status: 0, byStatus: 'DOWN', byBody: 'DOWN', err: e.message, ms: Date.now() - t0 }));
  });
}
async function round() {
  last = await Promise.all(targets.map(check));
  const at = new Date().toISOString();
  for (const r of last) { fs.appendFileSync(LOG, JSON.stringify({ at, ...r }) + '\n'); total++; }
}
const server = http.createServer((req, res) => {
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (req.url === '/liar') return json({ ok: false, db: 'down' });
  if (req.url === '/healthz') return json({ ok: true, pid: process.pid, uptime_s: Math.round(process.uptime()), checks_logged: total });
  if (req.url === '/api') return json({ targets: last, checks_logged: total });
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end('<h1>status</h1><table>' + last.map((r) => '<tr><td>' + r.name + '</td><td>code says ' + r.byStatus + '</td><td>body says ' + r.byBody + '</td></tr>').join('') + '</table>');
});
let timer;
process.on('SIGTERM', () => { clearInterval(timer); console.log('[statuspage] SIGTERM'); server.close(); process.exit(0); });
server.listen(PORT, HOST, () => { console.log('[statuspage] listening ' + HOST + ':' + PORT + ' data ' + DATA); round(); timer = setInterval(round, EVERY); });
