
// ================= MULTIPLAYER (relay server on Render, or peer-to-peer via PeerJS) =================
const MP_COLS = ['#5ee7ff', '#ff5a76', '#ffd36b', '#7dff8a', '#b48cff', '#ff9a4d', '#f4f7fa', '#4dffc3'];
const MP_PREFIX = 'aetheria-mp-v1-';
const mpSaved = loadJSON('aeth_mp', {});
const MP = { role: null, peer: null, conns: new Map(), hostConn: null, room: null, city: null, joined: false, pvp: false, players: new Map(), sendT: 0, worldT: 0, kills: 0, deaths: 0,
  name: (mpSaved.name || 'Pilot' + Math.floor(Math.random() * 900 + 100)).slice(0, 16), col: mpSaved.col || mpick(MP_COLS), lastHitBy: null, lastHitT: -99 };
const mpOn = () => !!MP.role && (MP.role === 'host' ? !!(MP.peer && MP.peer.open) : MP.joined);
const inPreview = () => /claude|anthropic/i.test(location.hostname);
// ---- relay server address: in-game field (saved in this browser) > config.js > none (PeerJS fallback)
function normServer(u) { u = String(u || '').trim().replace(/\/+$/, ''); if (!u) return ''; if (!/^(https?|wss?):\/\//i.test(u)) u = 'https://' + u; return u; }
// Multiplayer rooms can run on a separate relay close to the players (window.AETH_RELAY, e.g. Render Singapore);
// accounts, cloud saves and leaderboards stay on the site's own server next to the database (acctServer).
function mpServer() { return normServer(mpSaved.server || window.AETH_RELAY || window.AETH_SERVER || ''); }
function acctServer() { return normServer(mpSaved.server || window.AETH_SERVER || ''); }
if (window.AETH_RELAY) { try { fetch(normServer(window.AETH_RELAY) + '/health', { mode: 'no-cors' }).catch(() => { }); } catch (e) { } } // wake the relay early
function wsUrl(u) { return u.replace(/^http/i, 'ws').replace(/\/ws$/, '') + '/ws'; }
const mpAvailable = () => !inPreview() && (mpServer() ? typeof WebSocket === 'function' : (typeof window.Peer === 'function' && typeof window.RTCPeerConnection === 'function'));
const unavailableMsg = () => inPreview() ? 'Multiplayer is blocked inside the Claude preview. Play from your Netlify site.' : 'No multiplayer server set and peer-to-peer is unavailable in this browser. Paste your Render server URL above.';
function peerOpts() {
  const q = new URLSearchParams(location.search).get('peer');
  if (!q) return { debug: 1 };
  const [host, port, path, sec] = q.split(':');
  return { debug: 1, host, port: +port || 443, path: path ? '/' + path : '/', secure: sec ? sec === '1' : (+port === 443) };
}

// ---- Relay transport: mimics the PeerJS API (peer.on / conn.on / conn.send) over one WebSocket
function makeRelay(url) {
  const H = {}; const on = (h) => (ev, fn) => ((h[ev] = h[ev] || []).push(fn));
  const emit = (h, ev, a) => (h[ev] || []).forEach(f => { try { f(a); } catch (e) { console.error(e); } });
  const conns = new Map(); let ws;
  const peer = { id: null, open: false, relay: true, on: on(H), destroy() { try { ws && ws.close(); } catch (e) { } peer.open = false; }, reconnect() { } };
  peer._tx = (m) => tx(m);
  const tx = (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  function makeConn(id) {
    const h = {}; const c = { peer: id, open: true, on: on(h), _emit: (ev, a) => emit(h, ev, a),
      send: (data) => { if (!rtcSend(c, data)) tx({ op: 'to', to: id, data }); },
      close() { c.open = false; rtcClose(c); if (peer.isHost) tx({ op: 'kick', id }); else peer.destroy(); } };
    c._sig = (rtc) => tx({ op: 'to', to: id, data: { __rtc: rtc } });   // WebRTC set-up messages travel via the relay
    conns.set(id, c); return c;
  }
  peer.start = () => {
    try { ws = new WebSocket(wsUrl(url)); } catch (e) { setTimeout(() => emit(H, 'error', { type: 'network', message: e.message })); return; }
    ws.onopen = () => emit(H, 'socket', null);
    ws.onerror = () => { if (!peer.open) emit(H, 'error', { type: 'network' }); };
    ws.onclose = () => { const was = peer.open; peer.open = false; for (const c of conns.values()) { rtcClose(c); c.open = false; c._emit('close'); } conns.clear(); if (was) emit(H, 'closed', null); };
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      switch (m.op) {
        case 'hello': peer.id = m.id; break;
        case 'hosted': peer.open = true; peer.isHost = true; emit(H, 'open', m.room); break;
        case 'joined': { peer.open = true; const c = makeConn(m.hostId); emit(H, 'joined', c); c._emit('open'); break; }
        case 'peer-open': { const c = makeConn(m.id); emit(H, 'connection', c); c._emit('open'); setTimeout(() => rtcStart(c), 400); break; }  // host offers a direct link
        case 'peer-close': { const c = conns.get(m.id); if (c) { rtcClose(c); c.open = false; conns.delete(m.id); c._emit('close'); } break; }
        case 'host-left': for (const c of conns.values()) { rtcClose(c); c.open = false; c._emit('close'); } conns.clear(); break;
        case 'data': {
          if (m.b && m.data) {   // sent to the whole room through the server ('all')
            const c = conns.get(m.from) || (!peer.isHost && conns.values().next().value); if (!c) break;
            if (!m.h) m.data.id = m.from;   // a guest can only speak for itself
            m.data.__b = 1; c._emit('data', m.data); break;
          }
          const c = conns.get(m.from); if (!c) break; if (m.data && m.data.__rtc) rtcSignal(c, m.data.__rtc); else c._emit('data', m.data); break;
        }
        case 'notice': toast(m.msg || 'Server notice', 'red'); addChat(null, m.msg || 'Server notice'); break;
        case 'error': emit(H, 'error', { type: m.code || 'server-error', message: m.msg }); break;
      }
    };
  };
  peer.host = (code) => { peer.on('socket', () => tx({ op: 'host', room: code, meta: roomMeta() })); peer.start(); };
  peer.join = (code) => { peer.on('socket', () => tx({ op: 'join', room: code })); peer.start(); };
  return peer;
}
// ---- Direct link: when both players can reach each other (same Wi-Fi, or a network that allows it), game traffic
// goes straight between the two computers over WebRTC instead of through the relay server. The relay only
// introduces them (offer/answer/candidates) and stays as the fallback if the direct link can't be made or drops.
// Two channels: 'u' (unordered, no retries) for the 20/s position updates, 'r' (reliable) for everything else.
const RTC_ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];
const rtcLog = (c, ev) => { (MP.rtcLog = MP.rtcLog || []).push(`${c.peer}: ${ev}`); if (MP.rtcLog.length > 40) MP.rtcLog.shift(); };   // shown in the Report a problem panel
function rtcStart(c) {
  rtcLog(c, 'start ' + (c.pc ? 'has-pc ' : '') + (c.open ? '' : 'closed'));
  if (typeof RTCPeerConnection !== 'function' || c.pc || !c.open || S.noDirect) return;
  c.rtcInit = true; c.rtcTries = (c.rtcTries || 0) + 1;
  const pc = rtcPc(c);
  rtcWire(c, pc.createDataChannel('r')); rtcWire(c, pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 }));
  pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => c._sig({ sdp: pc.localDescription })).catch(() => rtcClose(c));
}
function rtcPc(c) {
  const pc = new RTCPeerConnection({ iceServers: RTC_ICE }); c.pc = pc; c.dcs = {};
  pc.onicecandidate = (e) => { if (e.candidate) c._sig({ cand: e.candidate }); };
  pc.ondatachannel = (e) => rtcWire(c, e.channel);
  pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) rtcClose(c); };
  c.rtcT = setTimeout(() => { if (!c.direct) rtcClose(c); }, 25000);   // no direct link in 25 s: stay on the relay (the host retries)
  return pc;
}
function rtcWire(c, dc) {
  c.dcs[dc.label] = dc;
  dc.onopen = () => { if (c.dcs.r && c.dcs.u && c.dcs.r.readyState === 'open' && c.dcs.u.readyState === 'open' && !c.direct) { c.direct = true; clearTimeout(c.rtcT); toast('Direct link to your friend: game traffic skips the server now', 'gold'); updateMpHud(); } };
  dc.onmessage = (e) => { let d; try { d = JSON.parse(e.data); } catch (x) { return; } c._emit('data', d); };
  dc.onclose = () => { if (c.direct) { c.direct = false; toast('Direct link lost: back on the server', ''); updateMpHud(); } };
}
async function rtcSignal(c, r) {
  rtcLog(c, 'sig ' + (r.sdp ? r.sdp.type : 'cand'));
  try {
    if (r.sdp) {
      if (r.sdp.type === 'offer') { if (S.noDirect || typeof RTCPeerConnection !== 'function') return; rtcClose(c); const pc = rtcPc(c); await pc.setRemoteDescription(r.sdp); await pc.setLocalDescription(await pc.createAnswer()); c._sig({ sdp: pc.localDescription }); (c.qc || []).forEach(q => pc.addIceCandidate(q).catch(() => { })); c.qc = []; }
      else if (!c.pc) { if (c.rtcInit && c.open && !c.direct) { c.rtcTries = 0; rtcStart(c); } }   // answer came after we gave up: offer again
      else if (c.pc) { await c.pc.setRemoteDescription(r.sdp); (c.qc || []).forEach(q => c.pc.addIceCandidate(q).catch(() => { })); c.qc = []; }
    } else if (r.cand) { if (c.pc && c.pc.remoteDescription) c.pc.addIceCandidate(r.cand).catch(() => { }); else (c.qc = c.qc || []).push(r.cand); }
  } catch (e) { rtcLog(c, 'error ' + e.message); rtcClose(c); }
}
function rtcSend(c, data) {
  if (!c.direct) return false;
  const dc = data && data.t === 's' ? c.dcs.u : c.dcs.r; if (!dc || dc.readyState !== 'open') return false;
  try { dc.send(JSON.stringify(data)); return true; } catch (e) { return false; }
}
function rtcClose(c) {
  if (c.pc) rtcLog(c, 'close ' + c.pc.connectionState); clearTimeout(c.rtcT); clearTimeout(c.retryT); const was = c.direct; c.direct = false; try { c.pc && c.pc.close(); } catch (e) { } c.pc = null; c.dcs = {}; if (was) updateMpHud();
  // the host tries again a few times (a player who just joined may still be loading the city)
  if (c.rtcInit && c.open && (c.rtcTries || 0) < 4) c.retryT = setTimeout(() => { if (c.open && !c.pc && !c.direct) rtcStart(c); }, 6000);
}
const mpDirect = () => !!((MP.hostConn && MP.hostConn.direct) || [...MP.conns.values()].some(c => c.direct));
async function wakeServer(u, onWait) {
  const t0 = performance.now(); const slow = setTimeout(() => onWait && onWait(), 2500);
  try { const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 75000); const r = await fetch(u + '/health', { signal: ctl.signal, cache: 'no-store' }); clearTimeout(to); const j = await r.json(); return { ok: !!j.ok, ms: Math.round(performance.now() - t0), info: j }; }
  catch (e) { return { ok: false, err: e.name === 'AbortError' ? 'timed out' : 'unreachable' }; }
  finally { clearTimeout(slow); }
}
function roomCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
function mpStatus(t, col) { $('mpStatus').textContent = t; $('mpStatus').style.color = col || ''; }
const myId = () => (MP.peer && MP.peer.id) || 'local';
const myInfo = () => ({ id: myId(), name: MP.name, col: MP.col });
const cleanName = (n) => String(n || 'Pilot').replace(/[<>&"'`]/g, '').slice(0, 16) || 'Pilot';
const cleanCol = (c) => MP_COLS.includes(c) ? c : '#5ee7ff';
function saveMpPrefs() { saveJSON('aeth_mp', { name: MP.name, col: MP.col, server: mpSaved.server || '' }); }

// ---------- session control
async function hostGame(retry = 0) {
  if (!mpAvailable()) { mpStatus(unavailableMsg(), '#ff8a9e'); return; }
  mpLeave(true);
  const code = roomCode(); MP.role = 'host'; MP.room = code; MP.pvp = $('mpPvp').checked; MP.city = S.city;
  const srv = mpServer();
  const live = () => { mpStatus(running ? `Room ${code} is live — share the code with friends.` : `Room ${code} is live. Share the code, then press ENTER THE CITY.`, '#7dff8a'); lockCity(true); renderMp(); toast(`Hosting room ${code}`, 'gold'); };
  if (srv) {
    mpStatus('Contacting server…');
    const w = await wakeServer(srv, () => mpStatus('Waking up the server (Render free plan can take up to a minute)…', '#ffd36b'));
    if (MP.role !== 'host' || MP.room !== code) return;
    if (!w.ok) { mpStatus(`Server ${w.err || 'error'} — check the URL in Server settings.`, '#ff8a9e'); MP.role = null; renderMp(); return; }
    const peer = makeRelay(srv); MP.peer = peer;
    peer.on('open', live);
    peer.on('connection', hostConn);
    peer.on('error', (e) => { if (e.type === 'taken' && retry < 5) { MP.role = null; hostGame(retry + 1); return; } mpStatus(netErr(e), '#ff8a9e'); });
    peer.on('closed', () => { if (MP.role === 'host') { toast('Lost connection to the multiplayer server', 'red'); mpStatus('Disconnected from server.', '#ff8a9e'); mpReset(); renderMp(); } });
    peer.host(code);
  } else {
    mpStatus('Opening room (peer-to-peer)…');
    let peer; try { peer = new Peer(MP_PREFIX + code, peerOpts()); } catch (e) { mpStatus('Could not start networking: ' + e.message, '#ff8a9e'); MP.role = null; return; }
    MP.peer = peer;
    peer.on('open', live);
    peer.on('connection', hostConn);
    peer.on('error', (e) => { if (e.type === 'unavailable-id') { MP.role = null; hostGame(); return; } mpStatus(netErr(e), '#ff8a9e'); });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
  }
  renderMp();
}
function netErr(e) {
  const t = e && e.type;
  if (t === 'peer-unavailable' || t === 'no-room') return 'No open room with that code. Check it with the host.';
  if (t === 'full') return 'That room is full (8 pilots).';
  if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return 'Cannot reach the multiplayer server. Check your connection and the server URL.';
  if (t === 'browser-incompatible') return 'This browser does not support WebRTC multiplayer.';
  return 'Network error: ' + ((e && e.message) || t || 'unknown');
}
function hostConn(c) {
  c.on('open', () => {
    if (MP.conns.size >= 15) { c.send({ t: 'full' }); setTimeout(() => c.close(), 400); return; }
    MP.conns.set(c.peer, c);
    c.send({ t: 'welcome', city: MP.city, hour: W.hour, weather: W.target, pvp: MP.pvp, host: myId(), players: [...MP.players.values()].map(p => p.info).concat([myInfo()]) });
  });
  c.on('data', (m) => onMsg(m, c));
  c.on('close', () => { if (MP.conns.delete(c.peer)) { const p = MP.players.get(c.peer); if (p) { toast(`${p.info.name} left`); addChat(null, `${p.info.name} left the session`); } dropPlayer(c.peer); send({ t: 'leave', id: c.peer }); renderMp(); } });
  c.on('error', () => { });
}
function wireClientConn(c) {
  MP.hostConn = c;
  c.on('open', () => c.send({ t: 'hello', info: myInfo() }));
  c.on('data', (m) => onMsg(m, c));
  c.on('close', () => { if (MP.joined) { toast('The host ended the session — you are now playing solo', 'red'); addChat(null, 'Session ended'); } mpReset(); renderMp(); });
  c.on('error', () => { });
}
async function joinGame() {
  if (!mpAvailable()) { mpStatus(unavailableMsg(), '#ff8a9e'); return; }
  const code = $('mpCode').value.trim().toUpperCase();
  if (!/^[A-Z0-9]{5}$/.test(code)) { mpStatus('Enter the 5-character room code from the host.', '#ff8a9e'); return; }
  if (running) { mpStatus('To join a room, reload the page and join from the title screen so your city matches the host.', '#ffd36b'); return; }
  mpLeave(true); MP.role = 'client'; MP.room = code;
  const srv = mpServer();
  if (srv) {
    mpStatus('Contacting server…');
    const w = await wakeServer(srv, () => mpStatus('Waking up the server (Render free plan can take up to a minute)…', '#ffd36b'));
    if (MP.role !== 'client' || MP.room !== code) return;
    if (!w.ok) { mpStatus(`Server ${w.err || 'error'} — check the URL in Server settings.`, '#ff8a9e'); MP.role = null; renderMp(); return; }
    mpStatus('Joining room…');
    const peer = makeRelay(srv); MP.peer = peer;
    peer.on('joined', wireClientConn);
    peer.on('error', (e) => { mpStatus(netErr(e), '#ff8a9e'); if (!MP.joined) { mpReset(); renderMp(); } });
    peer.join(code);
  } else {
    mpStatus('Connecting (peer-to-peer)…');
    let peer; try { peer = new Peer(undefined, peerOpts()); } catch (e) { mpStatus('Could not start networking: ' + e.message, '#ff8a9e'); MP.role = null; return; }
    MP.peer = peer;
    peer.on('open', () => {
      const c = peer.connect(MP_PREFIX + code, { reliable: true, serialization: 'json' }); wireClientConn(c);
      setTimeout(() => { if (MP.role === 'client' && !MP.joined) mpStatus('Still connecting… peer-to-peer may be blocked on this network. Setting up a Render server fixes this.', '#ffd36b'); }, 9000);
    });
    peer.on('error', (e) => { mpStatus(netErr(e), '#ff8a9e'); if (!MP.joined) mpReset(); });
  }
  renderMp();
}
async function testServer() {
  const u = normServer($('mpServer').value); mpSaved.server = u; saveMpPrefs(); renderMp();
  if (!u) { $('mpSrvMsg').textContent = window.AETH_SERVER ? 'Using the server from config.js.' : 'No server — using peer-to-peer.'; return; }
  if (inPreview()) { $('mpSrvMsg').textContent = 'Saved. (Cannot test inside the Claude preview.)'; return; }
  $('mpSrvMsg').style.color = '#ffd36b'; $('mpSrvMsg').textContent = 'Testing…';
  const w = await wakeServer(u, () => { $('mpSrvMsg').textContent = 'Waking the server (up to a minute on Render free)…'; });
  $('mpSrvMsg').style.color = w.ok ? '#7dff8a' : '#ff8a9e';
  $('mpSrvMsg').textContent = w.ok ? `Online · ${w.ms} ms · ${w.info.rooms || 0} room(s) · ${w.info.players || 0} pilot(s)` : `Not reachable (${w.err}). Check the URL.`;
}
function mpReset() { for (const id of [...MP.players.keys()]) dropPlayer(id); MP.conns.clear(); MP.hostConn = null; MP.joined = false; MP.role = null; MP.room = null; if (!running) lockCity(false); }
function mpLeave(quiet) {
  if (!MP.peer) { mpReset(); return; }
  try { send({ t: 'leave', id: myId() }); } catch (e) { }
  const p = MP.peer; MP.peer = null; mpReset(); setTimeout(() => { try { p.destroy(); } catch (e) { } }, 200);
  if (!quiet) { mpStatus('Left the session.'); toast('Left multiplayer session'); }
  renderMp();
}
function lockCity(on) { const r = $('cityRow'); if (!r) return; r.style.pointerEvents = on ? 'none' : ''; r.style.opacity = on ? 0.45 : ''; }

// ---------- messaging
// Frequent messages (positions, shots) go over direct links where they exist; everyone else gets ONE copy through the
// server's fan-out ('all') instead of the host forwarding a copy per player. Other messages go the old way via the host.
const MP_FAST = new Set(['s', 'shot']);
function send(m, except) {
  const relay = MP.peer && MP.peer.relay && MP.peer._tx;
  if (MP.role === 'host') {
    if (relay && MP_FAST.has(m.t)) {
      const skip = []; let rest = 0;
      for (const [id, c] of MP.conns) { if (id === except || !c.open) { skip.push(id); continue; } if (c.direct) { skip.push(id); try { c.send(m); } catch (e) { } } else rest++; }
      if (rest) MP.peer._tx({ op: 'all', data: m, skip });
      return;
    }
    for (const [id, c] of MP.conns) if (id !== except && c.open) { try { c.send(m); } catch (e) { } }
  } else if (MP.role === 'client' && MP.hostConn && MP.hostConn.open) {
    if (relay && MP_FAST.has(m.t) && !MP.hostConn.direct) { MP.peer._tx({ op: 'all', data: m }); return; }
    try { MP.hostConn.send(m); } catch (e) { }
  }
}
function onMsg(m, c) {
  if (!m || typeof m !== 'object') return;
  if (MP.role === 'host') {
    if (['s', 'shot', 'chat', 'kill'].includes(m.t) && !m.__b) { m.id = c.peer; send(m, c.peer); }
    // a hit from one guest on another guest: pass it to that guest only
    if (m.t === 'hit' && !m.__b && m.to !== myId()) { m.id = c.peer; const t = MP.conns.get(m.to); if (t && t.open) { try { t.send(m); } catch (e) { } } }
    if (m.t === 'hello') { const info = { id: c.peer, name: cleanName(m.info && m.info.name), col: cleanCol(m.info && m.info.col) }; ensurePlayer(info); send({ t: 'join', info }, c.peer); toast(`${info.name} joined`, 'gold'); addChat(null, `${info.name} joined the city`); renderMp(); return; }
  }
  switch (m.t) {
    case 'welcome':
      MP.joined = true; MP.pvp = !!m.pvp; S.city = CITY_SIZES[m.city] ? m.city : 'large'; W.hour = +m.hour || 12; if (WX[m.weather]) W.target = m.weather;
      for (const info of m.players || []) if (info.id !== myId()) ensurePlayer({ id: info.id, name: cleanName(info.name), col: cleanCol(info.col) });
      mpStatus(`Joined room ${MP.room}. Entering the city…`, '#7dff8a'); lockCity(true); renderMp();
      if (!running) { closePanel('mp'); setTimeout(() => $('playBtn').onclick(), 200); }
      break;
    case 'join': if (m.info && m.info.id !== myId()) { ensurePlayer({ id: m.info.id, name: cleanName(m.info.name), col: cleanCol(m.info.col) }); toast(`${cleanName(m.info.name)} joined`, 'gold'); renderMp(); } break;
    case 'leave': { const p = MP.players.get(m.id); if (p) { toast(`${p.info.name} left`); dropPlayer(m.id); renderMp(); } break; }
    case 's': if (m.id && m.id !== myId()) { const p = ensurePlayer({ id: m.id, name: cleanName(m.n || '...'), col: cleanCol(m.c) }); if (m.n) p.info.name = cleanName(m.n); if (m.c) p.info.col = cleanCol(m.c); p.s = m; p.last = performance.now(); (p.vel || (p.vel = new THREE.Vector3())).set(Array.isArray(m.v) ? +m.v[0] || 0 : 0, Array.isArray(m.v) ? +m.v[1] || 0 : 0, Array.isArray(m.v) ? +m.v[2] || 0 : 0); } break;
    case 'hit': if (m.to === myId() && m.id !== myId()) pvpTakeHit(m); break;
    case 'shot': if (running && m.id !== myId() && Array.isArray(m.f) && Array.isArray(m.d)) { const f = new THREE.Vector3(...m.f), d = new THREE.Vector3(...m.d); if (f.distanceTo(curPos()) < 900) fireBolt(f, d, false, pvpShotDmg(m), +m.v || 230, { remote: true, owner: m.id, missile: !!m.mi, visual: !!m.h }); } break;
    case 'chat': if (m.id !== myId()) { const p = MP.players.get(m.id); addChat(p ? p.info : { name: '?', col: '#fff' }, String(m.x || '').slice(0, 120)); AU.zap(1400, 0.05, 0.03, 'sine'); } break;
    case 'kill': {
      const v = m.id === myId() ? MP.name : (MP.players.get(m.id) || { info: { name: '?' } }).info.name;
      const k = m.by === myId() ? MP.name : (MP.players.get(m.by) || { info: { name: '?' } }).info.name;
      if (m.by === myId()) { MP.kills++; toast(`You knocked out ${v}`, 'gold'); } else addChat(null, `${k} knocked out ${v}`);
      const kp = MP.players.get(m.by); if (kp) kp.kills = (kp.kills || 0) + 1;
      if (m.ar) arenaKill(+m.ar, m.by, m.id);
      break;
    }
    case 'world': if (MP.role === 'client') { if (Math.abs(angDiff(W.hour / 24 * TAU, m.hour / 24 * TAU)) > 0.02) W.hour = m.hour; if (WX[m.weather]) W.target = m.weather; MP.pvp = !!m.pvp; if (m.ars && typeof m.ars === 'object') arenaSync(m.ars); } break;
    case 'full': mpStatus('That room is full (8 pilots).', '#ff8a9e'); mpLeave(true); break;
  }
}
function sendShot(from, dir, speed, missile, pct) { if (!mpOn()) return; const r = (v) => Math.round(v * 100) / 100; send({ t: 'shot', id: myId(), f: [r(from.x), r(from.y), r(from.z)], d: [r(dir.x), r(dir.y), r(dir.z)], v: Math.round(speed), mi: missile ? 1 : 0, p: Math.round((pct || 0.06) * 1000) / 1000, h: 1 }); }  // h: this shooter decides hits itself
// PvP damage is a share of the target's max health (not a flat number), so upgrades, armor and Vitality can't make anyone unkillable.
// The shooter sends how hard the shot hits (6% of max health, more with Plasma Coil and crits); the receiver caps it.
function pvpShotDmg(m) { const pct = m.mi ? 0.3 : clamp(Number.isFinite(+m.p) ? +m.p : 0.06, 0.01, 0.2); return maxHp() * pct; }
const pvpPct = (spreadShot, crit) => 0.06 * (1 + 0.05 * up('dmg')) * (spreadShot ? 0.6 : 1) * (crit ? 2 : 1);
function mpOnDeath() { MP.deaths++; if (mpOn() && MP.lastHitBy && U.time.value - MP.lastHitT < 4) { send({ t: 'kill', id: myId(), by: MP.lastHitBy, ar: AR.cur ? AR.cur.id : 0 }); if (AR.cur) arenaKill(AR.cur.id, MP.lastHitBy, myId()); } MP.lastHitBy = null; }
function mpRemoteHit(a, b) { for (const [id, p] of MP.players) if (p.s && !p.s.d && pvpWith(p) && segDist(a, b, p.pos.clone().setY(p.pos.y + (p.s.m === 'f' ? 1 : 0))) < (p.s.m === 'f' ? 1.1 : 2.6) + Math.min(2.5, (p.s.sp || 0) * 0.02)) return Object.assign(p, { id }); return null; }

// ---------- remote players
function ensurePlayer(info) {
  let p = MP.players.get(info.id); if (p) return p;
  const col = new THREE.Color(info.col || '#5ee7ff');
  const model = makePlayerModel(col.clone().lerp(new THREE.Color(1, 1, 1), 0.35).getHex()); model.g.visible = false;
  const tag = document.createElement('div'); tag.className = 'ntag'; $('hud').appendChild(tag);
  p = { info: { id: info.id, name: cleanName(info.name), col: cleanCol(info.col) }, model, car: null, jet: null, tag, pos: new THREE.Vector3(), yaw: 0, phase: 0, s: null, last: performance.now(), kills: 0 };
  MP.players.set(info.id, p); return p;
}
function dropPlayer(id) {
  const p = MP.players.get(id); if (!p) return;
  for (const m of [p.model, p.car, p.jet]) if (m) { scene.remove(m.g); m.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  p.tag.remove(); MP.players.delete(id);
}
function updateRemotes(dt) {
  const now = performance.now();
  for (const [id, p] of MP.players) {
    if (now - p.last > 12000 && MP.role) { toast(`${p.info.name} timed out`); dropPlayer(id); renderMp(); continue; }
    const s = p.s; if (!s || !Array.isArray(s.p)) { p.tag.style.display = 'none'; continue; }
    const tgt = tmpV.set(s.p[0], s.p[1], s.p[2]);
    if (p.vel) tgt.addScaledVector(p.vel, Math.min(0.3, (now - p.last) / 1000 + 0.04));  // predict ahead by the time since the update arrived
    if (p.pos.distanceTo(tgt) > 40 + (s.sp || 0) * 0.3 || p.pos.lengthSq() === 0) p.pos.copy(tgt); else p.pos.lerp(tgt, 1 - Math.exp(-22 * dt));
    p.yaw = dampAng(p.yaw, s.y || 0, 14, dt);
    const mode = s.m;
    if (mode === 'c' && !p.car) p.car = makeCarModel(new THREE.Color(p.info.col).getHex());
    if (mode === 'j' && !p.jet) p.jet = makeJetModel(new THREE.Color(p.info.col).getHex());
    p.model.g.visible = mode === 'f' && !s.d; if (p.car) p.car.g.visible = mode === 'c'; if (p.jet) p.jet.g.visible = mode === 'j';
    if (mode === 'f') {
      const m = p.model; m.g.position.copy(p.pos); m.g.rotation.y = p.yaw;
      p.phase += dt * (s.sp || 0) * 1.5; const sw = s.g ? Math.sin(p.phase) * clamp((s.sp || 0) / 6, 0, 1.2) * 0.75 : 0.35;
      m.legL.rotation.x = sw; m.legR.rotation.x = s.g ? -sw : -0.2; m.armL.rotation.x = -sw * 0.8; m.armR.rotation.x = s.a ? -Math.PI / 2 : sw * 0.8;
      for (const f of m.flames) { f.visible = !!s.th; f.scale.y = 0.7 + Math.random() * 0.6; }
      m.shield.visible = !!s.sh; if (s.sh) m.shield.material.uniforms.uA.value = 0.8;
      if (s.th && Math.random() < 0.5) emit(p.pos.clone().add(new THREE.Vector3(-Math.sin(p.yaw) * 0.35, 0.6, -Math.cos(p.yaw) * 0.35)), 1, COL.cyan, 6, 0.35, 0.9, -8);
    } else if (mode === 'c' && p.car) {
      p.car.g.position.copy(p.pos); p.car.g.rotation.y = p.yaw; for (const w of p.car.wheels) w.children[0].rotation.x += (s.sp || 0) * dt / 0.42;
    } else if (mode === 'j' && p.jet) {
      const g = p.jet.g; g.position.copy(p.pos); g.rotation.order = 'YXZ'; g.rotation.y = p.yaw; g.rotation.x = -(s.pi || 0); g.rotation.z = s.r || 0;
      for (const f of p.jet.flames) f.scale.set(1, 1, 0.4 + Math.min(1.4, (s.sp || 0) / 80));
    }
    // name tag
    const head = tmpV2.copy(p.pos); head.y += mode === 'f' ? 2.3 : mode === 'c' ? 2.6 : 3.4;
    const d = head.distanceTo(camera.position); const v = head.project(camera);
    if (v.z > 1 || d > 900 || s.d) { p.tag.style.display = 'none'; continue; }
    p.tag.style.display = 'block'; p.tag.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px'; p.tag.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
    p.tag.style.color = p.info.col; p.tag.style.opacity = d > 400 ? 0.6 : 1;
    const html = `${p.info.name}${d > 60 ? ` · ${Math.round(d)}m` : ''}<b><i style="width:${clamp(s.hp || 0, 0, 200) / 2}%"></i></b>`;
    if (p.tag._h !== html) { p.tag.innerHTML = html; p.tag._h = html; }
  }
}
function mpTick(dt) {
  if (!mpOn()) return;
  MP.sendT -= dt;
  if (MP.sendT <= 0) {
    MP.sendT = MP.pvp || AR.cur ? 1 / 20 : 1 / 15; MP.sentN = (MP.sentN || 0) + 1;
    const v = P.veh, p = curPos(), r = (x) => Math.round(x * 100) / 100, vv = P.mode === 'foot' ? P.vel : v.vel, full = MP.sentN % 20 === 1;
    send({ t: 's', id: myId(), n: full ? MP.name : undefined, c: full ? MP.col : undefined, v: [r(vv.x), r(vv.y), r(vv.z)], m: P.mode[0], p: [r(p.x), r(p.y), r(p.z)], y: r(P.mode === 'foot' ? P.yaw : v.yaw), pi: v ? r(v.pitch || 0) : 0, r: v ? r(v.roll || 0) : 0,
      g: P.onGround ? 1 : 0, th: PM.flames[0].visible ? 1 : 0, sp: r(P.mode === 'foot' ? Math.hypot(P.vel.x, P.vel.z) : v.vel.length()), hp: Math.round(P.hp), sh: P.shieldT > 0 ? 1 : 0, d: P.dead ? 1 : 0, a: (mouseDown || P.aimT > 0) ? 1 : 0, k: MP.kills, ar: AR.cur ? AR.cur.id : 0, lk: lookCode(), em: EMO.cur ? EMO.cur.id : 0, ry: RY.on && RY.alive ? RY.id : 0, pt: petCode(), cr: G.crew ? G.crew.name.slice(0, 20) : '', cc: G.crew ? G.crew.col : '' });
  }
  if (MP.role === 'host') { MP.worldT -= dt; if (MP.worldT <= 0) { MP.worldT = 3; send({ t: 'world', hour: W.hour, weather: W.target, pvp: MP.pvp, ars: AR.scores }); } }
}

// ---------- chat, scoreboard, HUD
function addChat(info, text) {
  const d = document.createElement('div'); d.className = 'cmsg';
  if (info) { const b = document.createElement('b'); b.style.color = info.col; b.textContent = info.name; d.appendChild(b); d.appendChild(document.createTextNode(text)); }
  else { d.textContent = text; d.style.opacity = 0.8; d.style.fontStyle = 'italic'; }
  const log = $('chatLog'); log.appendChild(d); while (log.children.length > 7) log.removeChild(log.firstChild);
  setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 1000); }, 14000);
}
function openChat() { const i = $('chatIn'); i.classList.remove('hidden'); for (const k in keys) keys[k] = false; mouseDown = false; setTimeout(() => i.focus(), 0); }
function closeChat() { const i = $('chatIn'); i.value = ''; i.classList.add('hidden'); i.blur(); }
$('chatIn').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.code === 'Enter') { const x = $('chatIn').value.trim().slice(0, 120); if (x) { addChat({ name: MP.name, col: MP.col }, x); send({ t: 'chat', id: myId(), x }); } closeChat(); }
  else if (e.code === 'Escape') closeChat();
});
function renderBoard() {
  const rows = [{ name: MP.name + ' (you)', col: MP.col, k: MP.kills, mode: P.mode, hp: P.hp }].concat([...MP.players.values()].map(p => ({ name: p.info.name, col: p.info.col, k: p.s ? p.s.k || 0 : 0, mode: p.s ? ({ f: 'foot', c: 'car', j: 'jet' })[p.s.m] : '—', hp: p.s ? p.s.hp : 0 })));
  $('board').innerHTML = `<div class="orb" style="font-size:14px;letter-spacing:.14em;margin-bottom:8px">ROOM ${MP.room || '—'} · ${rows.length} PILOT${rows.length > 1 ? 'S' : ''}${MP.pvp ? ' · PVP ON' : ''}</div><table><tr><th>PILOT</th><th>MODE</th><th>HP</th><th>KO</th></tr>${rows.map(r => `<tr><td style="color:${r.col}">${r.name}</td><td>${String(r.mode).toUpperCase()}</td><td>${Math.round(r.hp)}</td><td>${r.k}</td></tr>`).join('')}</table>`;
}
function updateMpHud() {
  const el = $('mpInfo');
  if (!MP.role) { el.textContent = ''; return; }
  el.textContent = mpOn() ? `ONLINE · ROOM ${MP.room} · ${MP.players.size + 1} PILOT${MP.players.size ? 'S' : ''}${MP.pvp ? ' · PVP' : ''}${mpDirect() ? ' · DIRECT LINK' : ''} · ENTER CHAT · TAB PLAYERS` : `CONNECTING · ROOM ${MP.room}`;
}
function renderMp() {
  $('mpName').value = MP.name;
  if (document.activeElement !== $('mpServer')) $('mpServer').value = mpSaved.server || '';
  $('mpServer').placeholder = window.AETH_SERVER ? `Default: ${window.AETH_SERVER}` : 'https://your-server.onrender.com';
  $('mpMode').textContent = mpServer() ? (mpServer() === location.origin ? 'Mode: relay server (this site)' : `Mode: relay server (${mpServer().replace(/^https?:\/\//, '')})`) : 'Mode: peer-to-peer (no server set)';
  $('mpCols').innerHTML = MP_COLS.map(c => `<div class="swatch ${c === MP.col ? 'on' : ''}" data-col="${c}" style="background:${c};color:${c}"></div>`).join('');
  $('mpCols').querySelectorAll('[data-col]').forEach(s => s.onclick = () => { MP.col = s.dataset.col; saveMpPrefs(); renderMp(); });
  $('mpRoom').textContent = MP.role === 'host' && MP.peer && MP.peer.open ? MP.room : '';
  $('mpHost').textContent = MP.role === 'host' ? 'NEW ROOM' : 'HOST ROOM';
  $('mpJoin').disabled = running; $('mpCode').disabled = running;
  $('mpLeave').style.display = MP.role ? '' : 'none';
  const list = MP.role ? [{ name: MP.name + ' (you)', col: MP.col }].concat([...MP.players.values()].map(p => p.info)) : [];
  $('mpList').innerHTML = list.map(p => `<span class="mpp" style="color:${p.col}"><i></i><span style="color:#eaf6ff">${p.name}</span></span>`).join('');
  if (!mpAvailable() && !$('mpStatus').textContent) mpStatus(unavailableMsg(), '#ffd36b');
}
$('mpName').oninput = () => { MP.name = cleanName($('mpName').value.trim()) ; saveMpPrefs(); };
$('mpHost').onclick = () => hostGame(); $('mpJoin').onclick = () => joinGame(); $('mpSrvSave').onclick = testServer; $('mpServer').addEventListener('keydown', (e) => { if (e.code === 'Enter') testServer(); });
$('mpLeave').onclick = () => mpLeave(false);
$('mpClose').onclick = () => closePanel('mp');
$('mpBtnT').onclick = () => { openPanel('mp'); renderMp(); };
$('mpBtn').onclick = () => { openPanel('mp'); renderMp(); };
$('mpCode').addEventListener('keydown', (e) => { if (e.code === 'Enter') joinGame(); });
addEventListener('keydown', (e) => {
  if (!running || paused || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) return;
  if (e.code === 'Enter' && mpOn()) { e.preventDefault(); openChat(); }
  if (e.code === 'Tab' && MP.role) { e.preventDefault(); renderBoard(); $('board').classList.remove('hidden'); }
});
addEventListener('keyup', (e) => { if (e.code === 'Tab') $('board').classList.add('hidden'); });
addEventListener('beforeunload', () => { try { if (MP.peer) MP.peer.destroy(); } catch (e) { } });
Object.assign(window.__AETH, { MP, hostGame, joinGame, mpLeave, mpTick, updateRemotes, sendShot, BL, mpSaved, pvpShotDmg, pvpPct, get onMsg() { return onMsg; } });
