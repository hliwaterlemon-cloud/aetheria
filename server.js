// AETHERIA on Render: serves the game (public/) AND relays multiplayer rooms over WebSockets (/ws).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function serveStatic(req, res) {
  let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return true; }
  let st; try { st = fs.statSync(file); } catch { return false; }
  if (!st.isFile()) return false;
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': p.startsWith('/vendor/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
  if (req.method === 'HEAD') { res.end(); return true; }
  fs.createReadStream(file).pipe(res); return true;
}

const PORT = process.env.PORT || 10000;
const MAX_PER_ROOM = 8;
const ROOM_RE = /^[A-Z0-9]{5}$/;
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean); // optional lock-down
const rooms = new Map(); // code -> { code, host, members: Map<id, ws>, created }
let seq = 0;
const started = Date.now();

const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const countPlayers = () => { let n = 0; for (const r of rooms.values()) n += r.members.size; return n; };

const PAGE = () => `<!doctype html><meta charset="utf-8"><title>AETHERIA server</title>
<style>body{font:16px system-ui;background:#04101a;color:#eaf6ff;display:grid;place-items:center;height:100vh;margin:0}
div{max-width:560px;padding:28px;border:1px solid #2a5a70;border-radius:14px;background:#08202e}b{color:#5ee7ff}code{background:#02121c;padding:2px 6px;border-radius:5px}</style>
<div><h2>AETHERIA multiplayer server <b>online</b></h2>
<p>${rooms.size} room(s) · ${countPlayers()} pilot(s) · up ${Math.round((Date.now() - started) / 60000)} min</p>
<p>The game is served at <a style="color:#5ee7ff" href="/">/</a> and uses this server for multiplayer automatically.</p></div>`;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  if (req.url.startsWith('/health')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, name: 'aetheria', rooms: rooms.size, players: countPlayers() }));
    return;
  }
  if (req.url.startsWith('/status')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(PAGE()); return; }
  if (serveStatic(req, res)) return;
  if (fs.existsSync(path.join(PUBLIC, 'index.html')) && !path.extname(req.url.split('?')[0])) { req.url = '/'; if (serveStatic(req, res)) return; }
  res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found');
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });

function leave(ws) {
  const room = rooms.get(ws.room); ws.room = null;
  if (!room) return;
  room.members.delete(ws.id);
  if (room.host === ws) {
    for (const m of room.members.values()) { send(m, { op: 'host-left' }); m.room = null; }
    rooms.delete(room.code);
  } else send(room.host, { op: 'peer-close', id: ws.id });
}

function handle(ws, raw) {
  // simple flood guard: 200 messages per second per socket
  const now = Date.now();
  if (now - ws.win > 1000) { ws.win = now; ws.count = 0; }
  if (++ws.count > 200) return;
  let m; try { m = JSON.parse(raw); } catch { return; }
  if (!m || typeof m.op !== 'string') return;
  switch (m.op) {
    case 'host': {
      const code = String(m.room || '').toUpperCase();
      if (!ROOM_RE.test(code)) return send(ws, { op: 'error', code: 'bad-room', msg: 'Invalid room code' });
      if (rooms.has(code)) return send(ws, { op: 'error', code: 'taken', msg: 'Room code taken' });
      leave(ws);
      rooms.set(code, { code, host: ws, members: new Map([[ws.id, ws]]), created: now });
      ws.room = code;
      return send(ws, { op: 'hosted', room: code, id: ws.id });
    }
    case 'join': {
      const code = String(m.room || '').toUpperCase(); const room = rooms.get(code);
      if (!room) return send(ws, { op: 'error', code: 'no-room', msg: 'No room with that code' });
      if (room.members.size >= MAX_PER_ROOM) return send(ws, { op: 'error', code: 'full', msg: 'Room is full' });
      leave(ws);
      room.members.set(ws.id, ws); ws.room = code;
      send(ws, { op: 'joined', room: code, id: ws.id, hostId: room.host.id });
      return send(room.host, { op: 'peer-open', id: ws.id });
    }
    case 'to': {
      const room = rooms.get(ws.room); if (!room) return;
      const target = room.members.get(m.to); if (!target || target === ws) return;
      if (ws !== room.host && target !== room.host) return; // guests may only talk to the host (host relays)
      return send(target, { op: 'data', from: ws.id, data: m.data });
    }
    case 'kick': {
      const room = rooms.get(ws.room); if (!room || room.host !== ws) return;
      const t = room.members.get(m.id); if (t && t !== ws) { room.members.delete(t.id); t.room = null; send(t, { op: 'host-left' }); }
      return;
    }
    case 'leave': return leave(ws);
  }
}

wss.on('connection', (ws, req) => {
  const origin = req.headers.origin || '';
  if (ALLOWED.length && !ALLOWED.includes(origin)) { ws.close(1008, 'origin not allowed'); return; }
  ws.id = 'p' + (++seq).toString(36) + Math.random().toString(36).slice(2, 7);
  ws.room = null; ws.alive = true; ws.win = Date.now(); ws.count = 0;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (raw) => handle(ws, raw));
  ws.on('close', () => leave(ws));
  ws.on('error', () => { });
  send(ws, { op: 'hello', id: ws.id });
});

// drop dead connections every 25 s (also keeps proxies from idling sockets out)
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch { } }
}, 25000);

server.listen(PORT, () => console.log(`AETHERIA relay listening on :${PORT}`));
