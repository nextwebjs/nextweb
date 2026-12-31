// chatroom: zero-dependency Node websocket chat room (RFC 6455 handshake + text frames)
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const HOST = process.env.NEXTWEB_HOST || '127.0.0.1';
const PORT = parseInt(process.env.NEXTWEB_PORT || '3000', 10);
const DATA = process.env.NEXTWEB_DATA_DIR || __dirname;
const HIST = path.join(DATA, 'history.jsonl');
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const started = Date.now();
const clients = new Map();
let nextId = 1, msgs = loadHistory().reduce((m, r) => Math.max(m, r.id || 0), 0);

function loadHistory() {
  try { return fs.readFileSync(HIST, 'utf8').split('\n').filter(Boolean).map(JSON.parse); } catch (e) { return []; }
}
function frame(str, opcode = 0x1) {
  const p = Buffer.from(str); const len = p.length;
  let h;
  if (len < 126) { h = Buffer.from([0x80 | opcode, len]); }
  else if (len < 65536) { h = Buffer.alloc(4); h[0] = 0x80 | opcode; h[1] = 126; h.writeUInt16BE(len, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x80 | opcode; h[1] = 127; h.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([h, p]);
}
function broadcast(obj) { const f = frame(JSON.stringify(obj)); for (const c of clients.values()) { try { c.sock.write(f); } catch (e) {} } }

const PAGE = '<!doctype html><meta charset=utf-8><title>chatroom</title><h1>chatroom</h1><div id=log></div><form id=f><input id=n placeholder=nick size=8><input id=m placeholder=message autofocus><button>send</button></form><script>const L=document.getElementById("log");const ws=new WebSocket((location.protocol==="https:"?"wss://":"ws://")+location.host+"/ws");ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.type==="history"){d.items.forEach(add)}else add(d)};function add(d){const p=document.createElement("div");p.textContent=(d.nick?d.nick+": ":"* ")+(d.text||d.type);L.appendChild(p)}document.getElementById("f").onsubmit=e=>{e.preventDefault();const m=document.getElementById("m");ws.send(JSON.stringify({nick:document.getElementById("n").value||"anon",text:m.value}));m.value=""};<\/script>';

const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u === '/healthz') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, clients: clients.size, messages: msgs, history: loadHistory().length, pid: process.pid, uptime_s: Math.round((Date.now() - started) / 1000) })); }
  if (u === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(PAGE); }
  res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found');
});

server.on('upgrade', (req, sock) => {
  if (req.url.split('?')[0] !== '/ws' || (req.headers.upgrade || '').toLowerCase() !== 'websocket') { sock.destroy(); return; }
  const key = req.headers['sec-websocket-key'];
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const id = nextId++;
  clients.set(id, { sock, nick: null });
  sock.write(frame(JSON.stringify({ type: 'history', items: loadHistory().slice(-20) })));
  broadcast({ type: 'join', id, clients: clients.size });
  let buf = Buffer.alloc(0);
  sock.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const opcode = buf[0] & 0x0f; const masked = (buf[1] & 0x80) !== 0; let len = buf[1] & 0x7f; let off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      const ml = masked ? 4 : 0;
      if (buf.length < off + ml + len) return;
      let payload = buf.subarray(off + ml, off + ml + len);
      if (masked) { const mask = buf.subarray(off, off + 4); payload = Buffer.from(payload); for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4]; }
      buf = buf.subarray(off + ml + len);
      if (opcode === 0x8) { try { sock.end(frame('', 0x8)); } catch (e) {} return; }
      if (opcode === 0x9) { sock.write(frame(payload.toString(), 0xa)); continue; }
      if (opcode === 0x1) {
        let m; try { m = JSON.parse(payload.toString()); } catch (e) { m = { text: payload.toString() }; }
        const c = clients.get(id); if (c && m.nick) c.nick = String(m.nick).slice(0, 32);
        const rec = { type: 'msg', id: ++msgs, nick: (c && c.nick) || 'anon', text: String(m.text || '').slice(0, 2000), at: new Date().toISOString() };
        try { fs.appendFileSync(HIST, JSON.stringify(rec) + '\n'); } catch (e) { console.error('[chatroom] history write failed', e.message); }
        broadcast(rec);
      }
    }
  });
  const gone = () => { if (clients.delete(id)) broadcast({ type: 'leave', id, clients: clients.size }); };
  sock.on('close', gone); sock.on('error', gone);
});

function shutdown(sig) {
  console.log('[chatroom] ' + sig + ': closing ' + clients.size + ' websocket client(s)');
  for (const c of clients.values()) { try { c.sock.end(Buffer.concat([Buffer.from([0x88, 0x02]), Buffer.from([0x03, 0xe9])])); } catch (e) {} }
  server.close(() => { console.log('[chatroom] closed cleanly'); process.exit(0); });
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
server.listen(PORT, HOST, () => console.log('[chatroom] listening on ' + HOST + ':' + PORT + ' (node ' + process.version + ', data ' + DATA + ')'));
