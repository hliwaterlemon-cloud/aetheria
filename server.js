// AETHERIA on Render: serves the game (public/) AND relays multiplayer rooms over WebSockets (/ws).
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function serveStatic(req, res) {
  let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  // RELAY_URL (optional): run multiplayer rooms on a separate relay close to the players (e.g. a Render service in
  // Singapore). Accounts, cloud saves and leaderboards stay on this server, next to the database.
  if (p === '/config.js' && process.env.RELAY_URL) {
    const body = `// AETHERIA on Render: accounts use this site; multiplayer rooms use the nearby relay.\nwindow.AETH_SERVER = window.location.origin;\nwindow.AETH_RELAY = ${JSON.stringify(process.env.RELAY_URL)};\n`;
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : body); return true;
  }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return true; }
  let st; try { st = fs.statSync(file); } catch { return false; }
  if (!st.isFile()) return false;
  const ext = path.extname(file).toLowerCase();
  // Saving bandwidth (the free plan includes only 5 GB a month for the whole account):
  // the browser revalidates with an ETag and gets "304 Not Modified" when nothing changed, and text files are gzipped.
  const etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  const cache = p.startsWith('/vendor/') ? 'public, max-age=31536000, immutable' : 'no-cache';
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, 'Cache-Control': cache }); res.end(); return true; }
  const gz = /\.(html|js|css|json|svg|txt)$/.test(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (gz) {
    let z = GZ.get(file); if (!z || z.etag !== etag) { z = { etag, buf: zlib.gzipSync(fs.readFileSync(file), { level: 9 }) }; GZ.set(file, z); }
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Encoding': 'gzip', 'Content-Length': z.buf.length, ETag: etag, 'Cache-Control': cache, Vary: 'Accept-Encoding' });
    BW.add(z.buf.length); res.end(req.method === 'HEAD' ? undefined : z.buf); return true;
  }
  res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Length': st.size, ETag: etag, 'Cache-Control': cache });
  if (req.method === 'HEAD') { res.end(); return true; }
  BW.add(st.size); fs.createReadStream(file).pipe(res); return true;
}
const GZ = new Map();

const PORT = process.env.PORT || 10000;
const MAX_PER_ROOM = 16;
const ROOM_RE = /^[A-Z0-9]{5}$/;
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean); // optional lock-down
const rooms = new Map(); // code -> { code, host, members: Map<id, ws>, created }
let seq = 0;
const started = Date.now();

const send = (ws, m) => { if (ws && ws.readyState === 1) { const s = JSON.stringify(m); BW.add(s.length); ws.send(s); } };

// ---- Monthly data budget. Render's free plan includes 5 GB of outbound data a month for the WHOLE account; going over
// shuts every free service down until next month. This server counts what it sends (game files + relayed messages),
// saves the count every minute, and once the month's budget (BW_BUDGET_GB, default 3.5) is used it stops relaying
// game traffic. Players on the same network keep playing over their direct link; everyone sees a notice.
const BW = {
  month: new Date().toISOString().slice(0, 7), bytes: 0, dirty: false, over: false, budget: (+process.env.BW_BUDGET_GB || 3.5) * 1e9,
  add(n) { const mo = new Date().toISOString().slice(0, 7); if (mo !== this.month) { this.month = mo; this.bytes = 0; this.over = false; } this.bytes += n; this.dirty = true; if (!this.over && this.bytes > this.budget) { this.over = true; console.log('data budget reached for', this.month); } },
};
setTimeout(async () => { try { const v = await KV.get('bw:' + BW.month); if (v && +v.bytes > BW.bytes) { BW.bytes = +v.bytes; BW.over = BW.bytes > BW.budget; } } catch (e) { } }, 3000);
setInterval(async () => { if (!BW.dirty) return; BW.dirty = false; try { await KV.set('bw:' + BW.month, { bytes: Math.round(BW.bytes) }); } catch (e) { } }, 60000);
const countPlayers = () => { let n = 0; for (const r of rooms.values()) n += r.members.size; return n; };

// ---------------- storage: Postgres when DATABASE_URL is set, otherwise a JSON file ----------------
// (Render's free web services have a temporary disk: without a database, accounts and cloud saves
//  are wiped whenever the server restarts or redeploys.)
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const KV = (() => {
  if (process.env.DATABASE_URL) {
    let pool, ready;
    const init = () => ready || (ready = (async () => {
      const { Pool } = require('pg');
      pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false }, max: 5 });
      await pool.query('CREATE TABLE IF NOT EXISTS aeth_kv (k TEXT PRIMARY KEY, v JSONB NOT NULL, t TIMESTAMPTZ NOT NULL DEFAULT now())');
    })());
    return {
      kind: 'postgres',
      async get(k) { await init(); const r = await pool.query('SELECT v FROM aeth_kv WHERE k=$1', [k]); return r.rows[0] ? r.rows[0].v : null; },
      async set(k, v) { await init(); await pool.query('INSERT INTO aeth_kv (k,v,t) VALUES ($1,$2,now()) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v, t=now()', [k, JSON.stringify(v)]); },
      async del(k) { await init(); await pool.query('DELETE FROM aeth_kv WHERE k=$1', [k]); },
    };
  }
  const file = path.join(DATA_DIR, 'store.json');
  let db = {}; try { db = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { }
  let timer = null;
  const flush = () => { timer = null; try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(file + '.tmp', JSON.stringify(db)); fs.renameSync(file + '.tmp', file); } catch (e) { console.error('store write failed', e.message); } };
  return {
    kind: 'file',
    async get(k) { return k in db ? JSON.parse(JSON.stringify(db[k])) : null; },
    async set(k, v) { db[k] = v; if (!timer) timer = setTimeout(flush, 1500); },
    async del(k) { delete db[k]; if (!timer) timer = setTimeout(flush, 1500); },
  };
})();

// ---------------- accounts, cloud saves, leaderboards ----------------
const USER_RE = /^[A-Za-z0-9_]{3,16}$/;
const BOARDS = ['earned', 'level', 'kills', 'arena', 'stunt', 'season'];
const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 32).toString('hex');
const hits = new Map(); // ip -> {t, n}
function limited(req, max = 20) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const now = Date.now(), h = hits.get(ip) || { t: now, n: 0 };
  if (now - h.t > 60000) { h.t = now; h.n = 0; }
  h.n++; hits.set(ip, h); return h.n > max;
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (now - h.t > 120000) hits.delete(k); }, 60000);
function body(req, max = 700 * 1024) {
  return new Promise((ok, bad) => {
    let n = 0; const parts = [];
    req.on('data', (c) => { n += c.length; if (n > max) { bad(Object.assign(new Error('too large'), { code: 413 })); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { ok(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch { bad(Object.assign(new Error('bad json'), { code: 400 })); } });
    req.on('error', bad);
  });
}
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
async function authUser(req) {
  const m = /^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization || ''); if (!m) return null;
  const t = await KV.get('tok:' + m[1]); if (!t || t.exp < Date.now()) return null;
  return t.user;
}
async function newToken(user) { const tok = crypto.randomBytes(24).toString('hex'); await KV.set('tok:' + tok, { user, exp: Date.now() + 1000 * 60 * 60 * 24 * 60 }); return tok; }
async function api(req, res, url) {
  const route = url.pathname;
  if (route === '/api/rooms' && req.method === 'GET') {
    const list = [...rooms.values()].filter(r => r.meta && r.meta.pub).map(r => ({ code: r.code, name: r.meta.name, city: r.meta.city, pvp: !!r.meta.pvp, players: r.members.size, max: MAX_PER_ROOM, age: Math.round((Date.now() - r.created) / 1000) }))
      .sort((a, b) => b.players - a.players).slice(0, 50);
    return json(res, 200, { rooms: list });
  }
  if (route === '/api/register' && req.method === 'POST') {
    if (limited(req, 10)) return json(res, 429, { error: 'Too many tries — wait a minute.' });
    const b = await body(req, 4096); const user = String(b.user || ''), pw = String(b.pass || '');
    if (!USER_RE.test(user)) return json(res, 400, { error: 'Names are 3–16 letters, numbers or _' });
    if (pw.length < 6 || pw.length > 100) return json(res, 400, { error: 'Passwords need 6–100 characters' });
    const key = 'u:' + user.toLowerCase();
    if (await KV.get(key)) return json(res, 409, { error: 'That name is taken' });
    const salt = crypto.randomBytes(16).toString('hex');
    await KV.set(key, { name: user, salt, hash: hashPw(pw, salt), created: Date.now() });
    return json(res, 200, { ok: true, user, token: await newToken(user.toLowerCase()), storage: KV.kind });
  }
  if (route === '/api/login' && req.method === 'POST') {
    if (limited(req, 15)) return json(res, 429, { error: 'Too many tries — wait a minute.' });
    const b = await body(req, 4096); const user = String(b.user || '').toLowerCase(); const u = USER_RE.test(user) ? await KV.get('u:' + user) : null;
    if (!u || !crypto.timingSafeEqual(Buffer.from(hashPw(String(b.pass || ''), u.salt), 'hex'), Buffer.from(u.hash, 'hex'))) return json(res, 401, { error: 'Wrong name or password' });
    const save = await KV.get('save:' + user);
    return json(res, 200, { ok: true, user: u.name, token: await newToken(user), saveT: save ? save.t : 0, storage: KV.kind });
  }
  if (route === '/api/logout' && req.method === 'POST') {
    const m = /^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization || ''); if (m) await KV.del('tok:' + m[1]);
    return json(res, 200, { ok: true });
  }
  if (route === '/api/save') {
    const user = await authUser(req); if (!user) return json(res, 401, { error: 'Please log in again' });
    if (req.method === 'GET') { const s = await KV.get('save:' + user); return json(res, 200, s || { t: 0, code: null }); }
    if (req.method === 'PUT') {
      if (limited(req, 30)) return json(res, 429, { error: 'Slow down' });
      const b = await body(req); const code = String(b.code || '');
      if (!/^AETH[12]-[A-Za-z0-9_-]+-[0-9A-Z]{6}$/.test(code) || code.length > 650000) return json(res, 400, { error: 'Not a save code' });
      const t = Date.now(); await KV.set('save:' + user, { t, code, sum: String(b.sum || '').slice(0, 200) });
      // leaderboards
      const u = await KV.get('u:' + user); const sc = b.scores || {};
      for (const k of BOARDS) {
        const v = Math.max(0, Math.min(1e13, Math.floor(+sc[k] || 0))); if (!v) continue;
        const board = (await KV.get('lb:' + k)) || {}; board[user] = { n: u ? u.name : user, v, t };
        const top = Object.entries(board).sort((a, b) => b[1].v - a[1].v).slice(0, 200); await KV.set('lb:' + k, Object.fromEntries(top));
      }
      return json(res, 200, { ok: true, t });
    }
  }
  if (route === '/api/leaderboard' && req.method === 'GET') {
    const k = url.searchParams.get('board'); if (!BOARDS.includes(k)) return json(res, 400, { error: 'Unknown board' });
    const board = (await KV.get('lb:' + k)) || {};
    return json(res, 200, { board: k, top: Object.values(board).sort((a, b) => b.v - a.v).slice(0, 25) });
  }
  return json(res, 404, { error: 'Not found' });
}

const PAGE = () => `<!doctype html><meta charset="utf-8"><title>AETHERIA server</title>
<style>body{font:16px system-ui;background:#04101a;color:#eaf6ff;display:grid;place-items:center;height:100vh;margin:0}
div{max-width:560px;padding:28px;border:1px solid #2a5a70;border-radius:14px;background:#08202e}b{color:#5ee7ff}code{background:#02121c;padding:2px 6px;border-radius:5px}</style>
<div><h2>AETHERIA multiplayer server <b>online</b></h2>
<p>${rooms.size} room(s) · ${countPlayers()} pilot(s) · up ${Math.round((Date.now() - started) / 60000)} min · accounts stored in ${KV.kind === 'postgres' ? 'Postgres' : 'a temporary file'}</p>
<p>The game is served at <a style="color:#5ee7ff" href="/">/</a> and uses this server for multiplayer automatically.</p></div>`;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  if (req.url.startsWith('/health')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, name: 'aetheria', rooms: rooms.size, players: countPlayers(), api: 1, storage: KV.kind, maxPlayers: MAX_PER_ROOM, dataThisMonthMB: Math.round(BW.bytes / 1e6), dataBudgetMB: Math.round(BW.budget / 1e6), relayPaused: BW.over }));
    return;
  }
  if (req.url.startsWith('/api/')) {
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    api(req, res, new URL(req.url, 'http://x')).catch((e) => { console.error('api', e.message); json(res, e.code === 413 ? 413 : e.code === 400 ? 400 : 500, { error: e.code === 413 ? 'Too large' : e.code === 400 ? 'Bad request' : 'Server error' }); });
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
  // flood guard per socket: guests 200 messages a second, the host (who forwards for others) 2000
  const now = Date.now();
  if (now - ws.win > 1000) { ws.win = now; ws.count = 0; }
  const hostNow = ws.room && rooms.get(ws.room) && rooms.get(ws.room).host === ws;
  if (++ws.count > (hostNow ? 2000 : 200)) return;
  let m; try { m = JSON.parse(raw); } catch { return; }
  if (!m || typeof m.op !== 'string') return;
  // over the month's data budget: only WebRTC set-up (so direct links still form) and room control get through
  if (BW.over && (m.op === 'to' || m.op === 'all') && !(m.data && m.data.__rtc)) {
    if (!ws.bwWarned) { ws.bwWarned = true; send(ws, { op: 'notice', code: 'bw', msg: 'This month\'s free server data is used up. Players on the same Wi-Fi keep playing over the direct link; others can play solo until next month.' }); }
    return;
  }
  switch (m.op) {
    case 'host': {
      const code = String(m.room || '').toUpperCase();
      if (!ROOM_RE.test(code)) return send(ws, { op: 'error', code: 'bad-room', msg: 'Invalid room code' });
      if (rooms.has(code)) return send(ws, { op: 'error', code: 'taken', msg: 'Room code taken' });
      leave(ws);
      const mt = m.meta && typeof m.meta === 'object' ? m.meta : {};
      const meta = { pub: !!mt.pub, name: String(mt.name || 'AETHERIA room').replace(/[<>&"`]/g, '').slice(0, 32), city: String(mt.city || '').replace(/[^a-z]/g, '').slice(0, 10), pvp: !!mt.pvp };
      rooms.set(code, { code, host: ws, members: new Map([[ws.id, ws]]), created: now, meta });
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
      if (m.data && m.data.t === 's' && Array.isArray(m.data.p)) ws.pos = m.data.p;
      return send(target, { op: 'data', from: ws.id, data: m.data });
    }
    case 'all': {
      // fan-out: one message from any player goes to everyone else in the room (except 'skip': players who already
      // got it over a direct link). Saves the host forwarding every update and halves the trips through the server.
      const room = rooms.get(ws.room); if (!room || !m.data || typeof m.data !== 'object') return;
      const skip = new Set(Array.isArray(m.skip) ? m.skip.slice(0, 32) : []), fromHost = room.host === ws, d = m.data;
      let far = false;
      if (d.t === 's' && Array.isArray(d.p)) { ws.pos = d.p; ws.sN = (ws.sN || 0) + 1; }
      const out = JSON.stringify({ op: 'data', from: ws.id, b: 1, h: fromHost ? 1 : 0, data: d });
      for (const r of room.members.values()) {
        if (r === ws || skip.has(r.id) || r.readyState !== 1) continue;
        // players far apart (over 600 m) get every 3rd position update: they can't see the detail anyway
        if (d.t === 's' && ws.pos && r.pos) { const dx = ws.pos[0] - r.pos[0], dz = ws.pos[2] - r.pos[2]; far = dx * dx + dz * dz > 360000; if (far && ws.sN % 3) continue; }
        BW.add(out.length); r.send(out);
      }
      return;
    }
    case 'kick': {
      const room = rooms.get(ws.room); if (!room || room.host !== ws) return;
      const t = room.members.get(m.id); if (t && t !== ws) { room.members.delete(t.id); t.room = null; send(t, { op: 'host-left' }); }
      return;
    }
    case 'meta': { const room = rooms.get(ws.room); if (room && room.host === ws && m.meta && typeof m.meta === 'object') room.meta.pub = !!m.meta.pub; return; }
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
