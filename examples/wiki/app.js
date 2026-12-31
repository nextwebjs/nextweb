// wiki: zero-dependency Node markdown wiki. pages live as <slug>.md in NEXTWEB_DATA_DIR/pages.
const http = require('http');
const fs = require('fs');
const path = require('path');

const HOST = process.env.NEXTWEB_HOST || '127.0.0.1';
const PORT = parseInt(process.env.NEXTWEB_PORT || '3000', 10);
const DATA = process.env.NEXTWEB_DATA_DIR || __dirname;
const DIR = path.join(DATA, 'pages');
const MAX = 65536;
fs.mkdirSync(DIR, { recursive: true });
const started = Date.now();

const slugify = (s) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const file = (slug) => path.join(DIR, slug + '.md');
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function pages() {
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.md')).map((f) => {
    const slug = f.slice(0, -3);
    return { slug, bytes: fs.statSync(path.join(DIR, f)).size, saved: fs.statSync(path.join(DIR, f)).mtime.toISOString() };
  }).sort((a, b) => (a.slug < b.slug ? -1 : 1));
}
function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, name, label) => {
      const slug = slugify(name);
      const exists = fs.existsSync(file(slug));
      return '<a class="' + (exists ? 'wiki' : 'missing') + '" href="/w/' + slug + (exists ? '' : '/edit') + '">' + (label || esc(name)) + '</a>';
    })
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
}
function render(md) {
  const out = []; let list = false; let code = false; const buf = [];
  for (const line of md.split(/\r?\n/)) {
    if (line.startsWith('```')) {
      if (code) { out.push('<pre>' + esc(buf.join('\n')) + '</pre>'); buf.length = 0; }
      code = !code; continue;
    }
    if (code) { buf.push(line); continue; }
    const li = line.match(/^[-*] (.*)$/);
    if (li) { if (!list) { out.push('<ul>'); list = true; } out.push('<li>' + inline(li[1]) + '</li>'); continue; }
    if (list) { out.push('</ul>'); list = false; }
    const h = line.match(/^(#{1,3}) (.*)$/);
    if (h) { out.push('<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>'); continue; }
    if (line.trim()) out.push('<p>' + inline(line) + '</p>');
  }
  if (code && buf.length) out.push('<pre>' + esc(buf.join('\n')) + '</pre>');
  if (list) out.push('</ul>');
  return out.join('\n');
}
const page = (title, body) => '<!doctype html><meta charset=utf-8><title>' + esc(title) + '</title><nav><a href="/">wiki</a></nav>' + body;
function readBody(req, cb) {
  let n = 0; const chunks = [];
  req.on('data', (d) => { n += d.length; if (n <= MAX) chunks.push(d); });
  req.on('end', () => cb(n > MAX ? null : Buffer.concat(chunks).toString('utf8')));
}
function send(res, code, type, body, headers) { res.writeHead(code, Object.assign({ 'content-type': type }, headers || {})); res.end(body); }

http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/healthz') return send(res, 200, 'application/json', JSON.stringify({ ok: true, pages: pages().length, pid: process.pid, uptime_s: Math.round((Date.now() - started) / 1000) }));
  if (req.method === 'GET' && u === '/') {
    const items = pages().map((p) => '<li><a href="/w/' + p.slug + '">' + p.slug + '</a> ' + p.bytes + ' B</li>').join('');
    return send(res, 200, 'text/html; charset=utf-8', page('wiki', '<h1>wiki</h1><form method=get onsubmit="location.href=\'/w/\'+encodeURIComponent(this.n.value)+\'/edit\';return false"><input name=n placeholder="new page"><button>create</button></form><ul>' + items + '</ul>'));
  }
  if (req.method === 'GET' && u === '/api') return send(res, 200, 'application/json', JSON.stringify(pages()));
  const m = u.match(/^\/w\/([^/]+)(\/edit|\/raw)?$/);
  if (m) {
    const slug = slugify(m[1]);
    if (!slug) return send(res, 400, 'text/plain', 'bad page name\n');
    const f = file(slug);
    if (req.method === 'GET' && m[2] === '/edit') {
      const src = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
      return send(res, 200, 'text/html; charset=utf-8', page('edit ' + slug, '<h1>edit ' + esc(slug) + '</h1><form method=post action="/w/' + slug + '"><textarea name=body rows=12 cols=70>' + esc(src) + '</textarea><br><button>save</button></form>'));
    }
    if (req.method === 'GET' && m[2] === '/raw') {
      if (!fs.existsSync(f)) return send(res, 404, 'text/plain', 'no such page\n');
      return send(res, 200, 'text/markdown; charset=utf-8', fs.readFileSync(f));
    }
    if (req.method === 'GET') {
      if (!fs.existsSync(f)) return send(res, 404, 'text/html; charset=utf-8', page('missing', '<h1>' + esc(slug) + '</h1><p>no such page. <a href="/w/' + slug + '/edit">create it</a></p>'));
      const src = fs.readFileSync(f, 'utf8');
      return send(res, 200, 'text/html; charset=utf-8', page(slug, render(src) + '<p><a href="/w/' + slug + '/edit">edit</a> · <a href="/w/' + slug + '/raw">raw</a></p>'));
    }
    if (req.method === 'POST') {
      return readBody(req, (text) => {
        if (text === null) return send(res, 413, 'text/plain', 'page too big\n');
        const form = (req.headers['content-type'] || '').includes('application/x-www-form-urlencoded');
        const body = form ? (new URLSearchParams(text).get('body') || '') : text;
        if (!body.trim()) return send(res, 400, 'text/plain', 'empty page\n');
        const existed = fs.existsSync(f);
        fs.writeFileSync(f, body);
        if (form) return send(res, 303, 'text/plain', '', { location: '/w/' + slug });
        return send(res, existed ? 200 : 201, 'application/json', JSON.stringify({ slug, url: '/w/' + slug, bytes: Buffer.byteLength(body), created: !existed }));
      });
    }
  }
  send(res, 404, 'text/plain', 'not found\n');
}).listen(PORT, HOST, () => {
  console.log('wiki started on ' + HOST + ':' + PORT + ' data ' + DIR + ' node ' + process.version + ' pid ' + process.pid);
});
