// pastebin: zero-dependency Node pastebin. pastes live in NEXTWEB_DATA_DIR.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const HOST = process.env.NEXTWEB_HOST || '127.0.0.1';
const PORT = parseInt(process.env.NEXTWEB_PORT || '3000', 10);
const DATA = process.env.NEXTWEB_DATA_DIR || __dirname;
const DIR = path.join(DATA, 'pastes');
const MAX = parseInt(process.env.MAX_PASTE_BYTES || '65536', 10);
fs.mkdirSync(DIR, { recursive: true });
const started = Date.now();

function list() {
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.txt')).map((f) => {
    const id = f.slice(0, -4);
    const st = fs.statSync(path.join(DIR, f));
    return { id, bytes: st.size, saved: st.mtime.toISOString() };
  }).sort((a, b) => (a.saved < b.saved ? 1 : -1));
}
function esc(s) { return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function page(title, body) {
  return '<!doctype html><meta charset=utf-8><title>' + esc(title) + '</title><h1>' + esc(title) + '</h1>' + body;
}
function readBody(req, cb) {
  let n = 0; const chunks = [];
  req.on('data', (d) => { n += d.length; if (n <= MAX) chunks.push(d); });
  req.on('end', () => cb(n > MAX ? null : Buffer.concat(chunks).toString('utf8')));
}
function save(text) {
  const id = crypto.randomBytes(4).toString('hex');
  fs.writeFileSync(path.join(DIR, id + '.txt'), text);
  return id;
}

const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, pastes: list().length, pid: process.pid, uptime_s: Math.round((Date.now() - started) / 1000) }));
  }
  if (req.method === 'POST' && (u === '/paste' || u === '/')) {
    return readBody(req, (text) => {
      if (text === null) { res.writeHead(413, { 'content-type': 'text/plain' }); return res.end('paste too big\n'); }
      if (!text.trim()) { res.writeHead(400, { 'content-type': 'text/plain' }); return res.end('empty paste\n'); }
      const id = save(text);
      const wantsHtml = (req.headers['content-type'] || '').includes('application/x-www-form-urlencoded');
      if (wantsHtml) {
        const body = new URLSearchParams(text).get('body') || '';
        if (!body.trim()) { res.writeHead(400, { 'content-type': 'text/plain' }); return res.end('empty paste\n'); }
        fs.writeFileSync(path.join(DIR, id + '.txt'), body);
        res.writeHead(303, { location: '/p/' + id });
        return res.end();
      }
      res.writeHead(201, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id, url: '/p/' + id, bytes: Buffer.byteLength(text) }));
    });
  }
  const m = u.match(/^\/p\/([0-9a-f]{8})$/);
  if (req.method === 'GET' && m) {
    const f = path.join(DIR, m[1] + '.txt');
    if (!fs.existsSync(f)) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('no such paste\n'); }
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    return res.end(fs.readFileSync(f));
  }
  if (req.method === 'GET' && u === '/api') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify(list()));
  }
  if (req.method === 'GET' && u === '/') {
    const items = list().map((p) => '<li><a href="/p/' + p.id + '">' + p.id + '</a> ' + p.bytes + ' B</li>').join('');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(page('pastebin', '<form method=post action=/><textarea name=body rows=6 cols=60></textarea><br><button>save</button></form><ul>' + items + '</ul>'));
  }
  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('not found\n');
});

server.listen(PORT, HOST, () => {
  console.log('pastebin started on ' + HOST + ':' + PORT + ' data ' + DIR + ' node ' + process.version + ' pid ' + process.pid);
});
