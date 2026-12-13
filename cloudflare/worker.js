// AETHERIA on Cloudflare Workers (free plan): serves the game from ./cf-public and runs the multiplayer relay,
// accounts, cloud saves, leaderboards and the public room list inside one Durable Object ("Hub").
// Same protocol and API as server.js (the Render version), so the game client needs no changes.
import { DurableObject } from 'cloudflare:workers';

const MAX_PER_ROOM = 8;
const ROOM_RE = /^[A-Z0-9]{5}$/;
const USER_RE = /^[A-Za-z0-9_]{3,16}$/;
const BOARDS = ['earned', 'level', 'kills', 'arena', 'stunt', 'season'];
const json = (obj, code = 200, extra = {}) => new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', ...extra } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/ws' || url.pathname.startsWith('/api/') || url.pathname === '/health' || url.pathname === '/status') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS' } });
      const hub = env.HUB.get(env.HUB.idFromName('hub'));
      return hub.fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
};

// ---- password hashing (PBKDF2-SHA256, WebCrypto) ----
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const rand = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
async function hashPw(pw, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(String(pw)), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256));
}
function sameHex(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rooms = new Map();   // code -> { code, host, members: Map<id, ws>, created, meta }
    this.socks = new Map();   // ws -> { id, room, win, count }
    this.seq = 0; this.started = Date.now(); this.hits = new Map();
    this.pinger = null;
  }
  // ---------------- HTTP ----------------
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      const pair = new WebSocketPair(); const [client, ws] = Object.values(pair);
      ws.accept(); this.open(ws);
      return new Response(null, { status: 101, webSocket: client });
    }
    if (url.pathname === '/health') return json({ ok: true, name: 'aetheria', rooms: this.rooms.size, players: this.count(), api: 1, storage: 'cloudflare' });
    if (url.pathname === '/status') return new Response(`<!doctype html><meta charset=utf-8><title>AETHERIA server</title><body style="font:16px system-ui;background:#06101a;color:#eaf6ff;padding:30px"><h1>AETHERIA server</h1><p>${this.rooms.size} room(s) · ${this.count()} pilot(s) · up ${Math.round((Date.now() - this.started) / 60000)} min · accounts stored in Cloudflare</p>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    try { return await this.api(req, url); }
    catch (e) { return json({ error: e.code === 413 ? 'Too large' : e.code === 400 ? 'Bad request' : 'Server error' }, e.code === 413 ? 413 : e.code === 400 ? 400 : 500); }
  }
  count() { let n = 0; for (const r of this.rooms.values()) n += r.members.size; return n; }
  limited(req, max) {
    const ip = req.headers.get('CF-Connecting-IP') || 'x', now = Date.now(), h = this.hits.get(ip) || { t: now, n: 0 };
    if (now - h.t > 60000) { h.t = now; h.n = 0; } h.n++; this.hits.set(ip, h);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (now - v.t > 120000) this.hits.delete(k);
    return h.n > max;
  }
  async body(req, max = 700 * 1024) {
    const txt = await req.text(); if (txt.length > max) throw Object.assign(new Error('too large'), { code: 413 });
    try { return txt ? JSON.parse(txt) : {}; } catch { throw Object.assign(new Error('bad json'), { code: 400 }); }
  }
  async authUser(req) {
    const m = /^Bearer ([a-f0-9]{48})$/.exec(req.headers.get('Authorization') || ''); if (!m) return null;
    const t = await this.ctx.storage.get('tok:' + m[1]); if (!t || t.exp < Date.now()) return null; return t.user;
  }
  async newToken(user) { const tok = rand(24); await this.ctx.storage.put('tok:' + tok, { user, exp: Date.now() + 1000 * 60 * 60 * 24 * 60 }); return tok; }
  async api(req, url) {
    const route = url.pathname, S = this.ctx.storage;
    if (route === '/api/rooms' && req.method === 'GET') {
      const list = [...this.rooms.values()].filter(r => r.meta && r.meta.pub).map(r => ({ code: r.code, name: r.meta.name, city: r.meta.city, pvp: !!r.meta.pvp, players: r.members.size, max: MAX_PER_ROOM, age: Math.round((Date.now() - r.created) / 1000) })).sort((a, b) => b.players - a.players).slice(0, 50);
      return json({ rooms: list });
    }
    if (route === '/api/register' && req.method === 'POST') {
      if (this.limited(req, 10)) return json({ error: 'Too many tries — wait a minute.' }, 429);
      const b = await this.body(req, 4096); const user = String(b.user || ''), pw = String(b.pass || '');
      if (!USER_RE.test(user)) return json({ error: 'Names are 3–16 letters, numbers or _' }, 400);
      if (pw.length < 6 || pw.length > 100) return json({ error: 'Passwords need 6–100 characters' }, 400);
      const key = 'u:' + user.toLowerCase(); if (await S.get(key)) return json({ error: 'That name is taken' }, 409);
      const salt = rand(16); await S.put(key, { name: user, salt, hash: await hashPw(pw, salt), created: Date.now() });
      return json({ ok: true, user, token: await this.newToken(user.toLowerCase()), storage: 'cloudflare' });
    }
    if (route === '/api/login' && req.method === 'POST') {
      if (this.limited(req, 15)) return json({ error: 'Too many tries — wait a minute.' }, 429);
      const b = await this.body(req, 4096); const user = String(b.user || '').toLowerCase(); const u = USER_RE.test(user) ? await S.get('u:' + user) : null;
      if (!u || !sameHex(await hashPw(String(b.pass || ''), u.salt), u.hash)) return json({ error: 'Wrong name or password' }, 401);
      const save = await S.get('save:' + user);
      return json({ ok: true, user: u.name, token: await this.newToken(user), saveT: save ? save.t : 0, storage: 'cloudflare' });
    }
    if (route === '/api/logout' && req.method === 'POST') {
      const m = /^Bearer ([a-f0-9]{48})$/.exec(req.headers.get('Authorization') || ''); if (m) await S.delete('tok:' + m[1]);
      return json({ ok: true });
    }
    if (route === '/api/save') {
      const user = await this.authUser(req); if (!user) return json({ error: 'Please log in again' }, 401);
      if (req.method === 'GET') return json((await S.get('save:' + user)) || { t: 0, code: null });
      if (req.method === 'PUT') {
        if (this.limited(req, 30)) return json({ error: 'Slow down' }, 429);
        const b = await this.body(req); const code = String(b.code || '');
        if (!/^AETH[12]-[A-Za-z0-9_-]+-[0-9A-Z]{6}$/.test(code) || code.length > 650000) return json({ error: 'Not a save code' }, 400);
        const t = Date.now(); await S.put('save:' + user, { t, code, sum: String(b.sum || '').slice(0, 200) });
        const u = await S.get('u:' + user); const sc = b.scores || {};
        for (const k of BOARDS) {
          const v = Math.max(0, Math.min(1e13, Math.floor(+sc[k] || 0))); if (!v) continue;
          const board = (await S.get('lb:' + k)) || {}; board[user] = { n: u ? u.name : user, v, t };
          await S.put('lb:' + k, Object.fromEntries(Object.entries(board).sort((a, c) => c[1].v - a[1].v).slice(0, 200)));
        }
        return json({ ok: true, t });
      }
    }
    if (route === '/api/leaderboard' && req.method === 'GET') {
      const k = url.searchParams.get('board'); if (!BOARDS.includes(k)) return json({ error: 'Unknown board' }, 400);
      const board = (await S.get('lb:' + k)) || {};
      return json({ board: k, top: Object.values(board).sort((a, c) => c.v - a.v).slice(0, 25) });
    }
    return json({ error: 'Not found' }, 404);
  }
  // ---------------- multiplayer relay ----------------
  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch { } }
  open(ws) {
    const s = { id: 'p' + (++this.seq).toString(36) + Math.random().toString(36).slice(2, 7), room: null, win: Date.now(), count: 0 };
    this.socks.set(ws, s);
    ws.addEventListener('message', (ev) => this.handle(ws, ev.data));
    ws.addEventListener('close', () => { this.leave(ws); this.socks.delete(ws); });
    ws.addEventListener('error', () => { this.leave(ws); this.socks.delete(ws); });
    this.send(ws, { op: 'hello', id: s.id });
    // keep idle connections from timing out
    if (!this.pinger) this.pinger = setInterval(() => { if (!this.socks.size) { clearInterval(this.pinger); this.pinger = null; return; } for (const w of this.socks.keys()) this.send(w, { op: 'ping' }); }, 30000);
  }
  leave(ws) {
    const s = this.socks.get(ws); if (!s) return; const room = this.rooms.get(s.room); s.room = null; if (!room) return;
    room.members.delete(s.id);
    if (room.host === ws) { for (const m of room.members.values()) { this.send(m, { op: 'host-left' }); const ms = this.socks.get(m); if (ms) ms.room = null; } this.rooms.delete(room.code); }
    else this.send(room.host, { op: 'peer-close', id: s.id });
  }
  handle(ws, raw) {
    const s = this.socks.get(ws); if (!s || typeof raw !== 'string' || raw.length > 32768) return;
    const now = Date.now(); if (now - s.win > 1000) { s.win = now; s.count = 0; } if (++s.count > 200) return;
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m.op !== 'string') return;
    switch (m.op) {
      case 'host': {
        const code = String(m.room || '').toUpperCase();
        if (!ROOM_RE.test(code)) return this.send(ws, { op: 'error', code: 'bad-room', msg: 'Invalid room code' });
        if (this.rooms.has(code)) return this.send(ws, { op: 'error', code: 'taken', msg: 'Room code taken' });
        this.leave(ws);
        const mt = m.meta && typeof m.meta === 'object' ? m.meta : {};
        const meta = { pub: !!mt.pub, name: String(mt.name || 'AETHERIA room').replace(/[<>&"`]/g, '').slice(0, 32), city: String(mt.city || '').replace(/[^a-z]/g, '').slice(0, 10), pvp: !!mt.pvp };
        this.rooms.set(code, { code, host: ws, members: new Map([[s.id, ws]]), created: now, meta }); s.room = code;
        return this.send(ws, { op: 'hosted', room: code, id: s.id });
      }
      case 'join': {
        const code = String(m.room || '').toUpperCase(), room = this.rooms.get(code);
        if (!room) return this.send(ws, { op: 'error', code: 'no-room', msg: 'No room with that code' });
        if (room.members.size >= MAX_PER_ROOM) return this.send(ws, { op: 'error', code: 'full', msg: 'Room is full' });
        this.leave(ws); room.members.set(s.id, ws); s.room = code;
        this.send(ws, { op: 'joined', room: code, id: s.id, hostId: this.socks.get(room.host).id });
        return this.send(room.host, { op: 'peer-open', id: s.id });
      }
      case 'to': {
        const room = this.rooms.get(s.room); if (!room) return;
        const target = room.members.get(m.to); if (!target || target === ws) return;
        if (ws !== room.host && target !== room.host) return;
        return this.send(target, { op: 'data', from: s.id, data: m.data });
      }
      case 'kick': {
        const room = this.rooms.get(s.room); if (!room || room.host !== ws) return;
        const t = room.members.get(m.id); if (t && t !== ws) { room.members.delete(m.id); const ts = this.socks.get(t); if (ts) ts.room = null; this.send(t, { op: 'host-left' }); }
        return;
      }
      case 'meta': { const room = this.rooms.get(s.room); if (room && room.host === ws && m.meta && typeof m.meta === 'object') room.meta.pub = !!m.meta.pub; return; }
      case 'leave': return this.leave(ws);
    }
  }
}
