// example-shortener: zero-dep URL shortener. Links stored as JSON in NEXTWEB_DATA_DIR.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const HOST = process.env.NEXTWEB_HOST || '127.0.0.1';
const PORT = Number(process.env.NEXTWEB_PORT || 3000);
const DATA = process.env.NEXTWEB_DATA_DIR || path.join(__dirname, 'data');
const DB = path.join(DATA, 'links.json');
const MAX_BODY = 8192;
const RESERVED = new Set(['api', 'healthz', 'favicon.ico']);
fs.mkdirSync(DATA, { recursive: true });

let links = {};
try { links = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch (e) { links = {}; }
function save() { // write to a temp file then rename, so a crash never leaves half a file
  const tmp = DB + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(links, null, 1));
  fs.renameSync(tmp, DB);
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function send(res, code, body, type, extra) {
  res.writeHead(code, Object.assign({ 'content-type': type || 'text/plain; charset=utf-8' }, extra || {}));
  res.end(body);
}
const json = (res, code, obj) => send(res, code, JSON.stringify(obj), 'application/json');
function readBody(req, cb) {
  let size = 0, chunks = [], over = false;
  req.on('data', c => { size += c.length; if (size > MAX_BODY) over = true; else chunks.push(c); });
  req.on('end', () => cb(over, Buffer.concat(chunks).toString('utf8')));
}
function validUrl(u) {
  try { const x = new URL(u); return (x.protocol === 'http:' || x.protocol === 'https:') ? x.href : null; } catch (e) { return null; }
}
function newSlug() {
  for (let i = 0; i < 20; i++) { const s = crypto.randomBytes(4).toString('base64url').slice(0, 6); if (!links[s] && !RESERVED.has(s)) return s; }
  throw new Error('no free slug');
}
function create(fields) { // returns [status, payload]
  const url = validUrl((fields.url || '').trim());
  if (!url) return [400, { error: 'url must be http(s)' }];
  let slug = (fields.slug || '').trim();
  if (slug) {
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(slug) || RESERVED.has(slug.toLowerCase())) return [400, { error: 'bad slug' }];
    if (links[slug]) return [409, { error: 'slug taken', slug }];
  } else slug = newSlug();
  links[slug] = { url, hits: 0, created: new Date().toISOString(), last_hit: null };
  save();
  return [201, { slug, short: '/' + slug, url }];
}
function home() {
  const rows = Object.keys(links).sort().map(s => '<li><a href="/' + esc(s) + '+">' + esc(s) + '</a> -&gt; ' + esc(links[s].url) + ' (' + links[s].hits + ' hits)</li>').join('');
  return '<!doctype html><title>short</title><h1>short</h1><form method="post" action="/"><input name="url" placeholder="https://..."> <input name="slug" placeholder="custom (optional)"> <button>shorten</button></form><ul>' + rows + '</ul>';
}

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = decodeURIComponent(u.pathname);
  if (p === '/healthz') return json(res, 200, { ok: true, links: Object.keys(links).length, pid: process.pid, uptime_s: Math.round(process.uptime()) });
  if (p === '/' && req.method === 'GET') return send(res, 200, home(), 'text/html; charset=utf-8');
  if ((p === '/' || p === '/api/links') && req.method === 'POST') {
    return readBody(req, (over, raw) => {
      if (over) return json(res, 413, { error: 'body too big' });
      const isForm = (req.headers['content-type'] || '').startsWith('application/x-www-form-urlencoded');
      let fields;
      try { fields = isForm ? Object.fromEntries(new URLSearchParams(raw)) : JSON.parse(raw || '{}'); } catch (e) { return json(res, 400, { error: 'bad json' }); }
      const [code, out] = create(fields);
      if (isForm && code === 201) return send(res, 303, '', 'text/plain', { location: '/' + out.slug + '+' });
      return json(res, code, out);
    });
  }
  if (p === '/api/links' && req.method === 'GET') return json(res, 200, links);
  const m = /^\/([A-Za-z0-9_-]{1,32})(\+)?$/.exec(p);
  if (m && req.method === 'GET') {
    const l = links[m[1]];
    if (!l) return send(res, 404, 'no such link');
    if (m[2]) return send(res, 200, '<!doctype html><h1>' + esc(m[1]) + '</h1><p>-&gt; ' + esc(l.url) + '</p><p>' + l.hits + ' hits, created ' + esc(l.created) + ', last hit ' + esc(l.last_hit || 'never') + '</p>', 'text/html; charset=utf-8');
    l.hits++; l.last_hit = new Date().toISOString(); save();
    return send(res, 302, '', 'text/plain', { location: l.url });
  }
  send(res, 404, 'not found');
}).listen(PORT, HOST, () => console.log('--- ' + new Date().toISOString() + ' shortener started on ' + HOST + ':' + PORT + ', ' + Object.keys(links).length + ' links in ' + DB + ' ---'));
