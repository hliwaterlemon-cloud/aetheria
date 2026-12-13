// ================= HUB: wardrobe & emotes · crews & districts · events, season pass, daily rewards, achievements =================
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayIndex = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
const seasonId = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const SEASON_NAMES = ['Neon Frost', 'Aurora Bloom', 'Skyfire', 'Verdant Rise', 'Solar Tide', 'Prism Storm', 'Ember Night', 'Tidal Echo', 'Harvest Glow', 'Lumen Fall', 'Starfall', 'Crystal Dawn'];
const seasonName = () => SEASON_NAMES[new Date().getMonth()];

// ---------------- save data ----------------
G.look = isObj(G.look) ? G.look : {};
G.look = Object.assign({ suit: 'white', visor: 'cyan', hat: 'none', back: 'pack', trail: 'cyan', car: 'stock', jet: 'stock' }, G.look);
G.owned = Array.isArray(G.owned) ? G.owned : [];
G.crew = isObj(G.crew) && G.crew.name ? { name: String(G.crew.name).slice(0, 20), col: /^#[0-9a-f]{6}$/i.test(G.crew.col) ? G.crew.col : '#5ee7ff' } : null;
G.turf = isObj(G.turf) ? G.turf : {};
G.season = isObj(G.season) && G.season.id === seasonId() ? G.season : { id: seasonId(), xp: 0, tier: 0 };
G.daily = isObj(G.daily) ? G.daily : { last: '', streak: 0 };
G.ach = isObj(G.ach) ? G.ach : {};
G.arenaWins = G.arenaWins | 0;

// ---------------- WARDROBE ----------------
const COSM = [
  // suits
  ...[['white', 'Arctic White', '#eef3f8', {}], ['graphite', 'Graphite', '#3a414c', {}], ['azure', 'Azure', '#4f8fd8', {}], ['crimson', 'Crimson', '#c23a54', { lvl: 3 }], ['jade', 'Jade', '#2e9e6b', { lvl: 5 }], ['sun', 'Sunburst', '#f0b429', { cr: 4000 }], ['violet', 'Violet', '#7a4fd0', { cr: 6000 }], ['rose', 'Rose Gold', '#e8a39a', { lvl: 10 }], ['obsidian', 'Obsidian', '#111318', { arena: 1 }], ['chrome', 'Chrome', '#c9d2dc', { season: 10 }], ['aurora', 'Aurora', '#5ee7c0', { season: 20 }], ['royal', 'Royal Gold', '#d4a73a', { season: 30 }]]
    .map(([id, name, col, req]) => ({ slot: 'suit', id, name, col, req })),
  // visors
  ...[['cyan', 'Cyan', [0.5, 2.6, 3.4], {}], ['gold', 'Gold', [3.2, 2.3, 0.6], {}], ['magenta', 'Magenta', [3.0, 0.6, 2.4], { lvl: 2 }], ['lime', 'Lime', [1.4, 3.2, 0.6], { cr: 2500 }], ['red', 'Red Alert', [3.4, 0.5, 0.4], { arena: 1 }], ['white', 'Pure White', [3, 3, 3], { season: 5 }], ['void', 'Void', [0.6, 0.4, 3.4], { ach: 'kills500' }]]
    .map(([id, name, glow, req]) => ({ slot: 'visor', id, name, glow, req })),
  // helmet add-ons
  ...[['none', 'None', {}], ['antenna', 'Antenna', {}], ['halo', 'Halo', { lvl: 8 }], ['horns', 'Horns', { cr: 5000 }], ['crown', 'Crown', { arena: 3 }], ['ears', 'Cat Ears', { season: 3 }], ['fin', 'Mohawk Fin', { season: 15 }], ['tophat', 'Top Hat', { cr: 12000 }]]
    .map(([id, name, req]) => ({ slot: 'hat', id, name, req })),
  // back
  ...[['pack', 'Jet Pack', {}], ['wings', 'Light Wings', { lvl: 12 }], ['cape', 'Cape', { cr: 9000 }], ['halo-ring', 'Orbit Ring', { season: 25 }]]
    .map(([id, name, req]) => ({ slot: 'back', id, name, req })),
  // jet trail
  ...[['cyan', 'Cyan', [1.6, 2.4, 3.6], {}], ['gold', 'Gold', [3.6, 2.4, 0.8], { lvl: 4 }], ['magenta', 'Magenta', [3.4, 0.8, 2.8], { cr: 3000 }], ['green', 'Toxic', [1.0, 3.6, 0.8], { season: 8 }], ['rainbow', 'Rainbow', null, { season: 18 }], ['fire', 'Fire', [3.6, 1.2, 0.3], { ach: 'stunt' }]]
    .map(([id, name, col, req]) => ({ slot: 'trail', id, name, col, req })),
  // vehicle paints
  ...[['stock', 'Stock', null, {}], ['pearl', 'Pearl', '#f6f4ef', {}], ['midnight', 'Midnight', '#141a26', { cr: 2000 }], ['racing', 'Racing Red', '#d42a3a', { cr: 2500 }], ['lime', 'Electric Lime', '#a8e63a', { lvl: 6 }], ['ocean', 'Ocean', '#1f6fb5', { cr: 2500 }], ['gold', 'Liquid Gold', '#d4a73a', { season: 12 }], ['crew', 'Crew Colours', 'crew', { crew: 1 }]]
    .flatMap(([id, name, col, req]) => [{ slot: 'car', id, name, col, req }, { slot: 'jet', id, name, col, req }]),
];
const EMOTES = [
  { id: 1, key: 'Digit5', name: 'Wave', req: {} }, { id: 2, key: 'Digit6', name: 'Cheer', req: {} },
  { id: 3, key: 'Digit7', name: 'Dance', req: { lvl: 3 } }, { id: 4, key: 'Digit8', name: 'Sit', req: {} },
  { id: 5, key: 'Digit9', name: 'Salute', req: { season: 6 } }, { id: 6, key: 'Digit0', name: 'Flex', req: { arena: 1 } },
];
const cosm = (slot, id) => COSM.find(c => c.slot === slot && c.id === id) || COSM.find(c => c.slot === slot);
function reqText(r) { if (r.shop) return 'Item Shop'; if (r.story) return `Story chapter ${r.story}`; if (r.lvl) return `Aether level ${r.lvl}`; if (r.cr) return `${r.cr.toLocaleString()} CR`; if (r.arena) return `Win ${r.arena} arena round${r.arena > 1 ? 's' : ''}`; if (r.season) return `Season pass tier ${r.season}`; if (r.ach) return `Achievement: ${(ACH.find(a => a.id === r.ach) || { n: r.ach }).n}`; if (r.crew) return 'Join or found a crew'; return 'Free'; }
function unlocked(slot, id, r) {
  if (G.owned.includes(`${slot}:${id}`)) return true;
  if (r.cr || r.shop) return false;
  if (r.lvl) return (G.lvl || 1) >= r.lvl; if (r.arena) return G.arenaWins >= r.arena; if (r.season) return G.season.tier >= r.season || G.owned.includes(`${slot}:${id}`);
  if (r.ach) return !!G.ach[r.ach]; if (r.crew) return !!G.crew; if (r.story) return (G.story | 0) >= r.story; return true;
}
const lookCode = () => [G.look.suit, G.look.visor, G.look.hat, G.look.back, G.look.trail].join('.');
function applyLook(m, code) {
  if (!m || !m.suit) return; const [su, vi, ha, ba, tr] = String(code || '').split('.');
  const S = cosm('suit', su), V = cosm('visor', vi), Tr = cosm('trail', tr);
  m.suit.color.set(S.col); m.glow.color.setRGB(...V.glow);
  if (m.extras) { m.g.remove(m.extras); m.extras.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  const ex = new THREE.Group(); ex.position.y = 0.09; m.extras = ex; m.g.add(ex);
  const gl = new THREE.MeshBasicMaterial({ color: new THREE.Color(...V.glow) }), dk = m.dark, st = new THREE.MeshStandardMaterial({ color: S.col, roughness: 0.3, metalness: 0.4 });
  const add = (geo, mat, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; ex.add(o); return o; };
  const hat = cosm('hat', ha).id;
  if (hat === 'antenna') { add(new THREE.CylinderGeometry(0.012, 0.012, 0.35), dk, 0.08, 2.0, -0.02); add(new THREE.SphereGeometry(0.04, 10, 8), gl, 0.08, 2.18, -0.02); }
  if (hat === 'halo') add(new THREE.TorusGeometry(0.2, 0.025, 8, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.8, 1.2) }), 0, 2.05, 0);
  if (hat === 'horns') for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.05, 0.24, 10), dk, s * 0.14, 1.9, 0, 0, -s * 0.5);
  if (hat === 'crown') { add(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xd4a73a, metalness: 1, roughness: 0.25, side: THREE.DoubleSide }), 0, 1.92, 0); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; add(new THREE.ConeGeometry(0.03, 0.1, 6), new THREE.MeshStandardMaterial({ color: 0xd4a73a, metalness: 1, roughness: 0.25 }), Math.cos(a) * 0.16, 2.0, Math.sin(a) * 0.16); } }
  if (hat === 'ears') for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.07, 0.14, 4), st, s * 0.12, 1.88, 0, 0, -s * 0.25);
  if (hat === 'fin') add(new THREE.BoxGeometry(0.03, 0.14, 0.36), gl, 0, 1.88, -0.03);
  if (hat === 'tophat') { add(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 18), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6 }), 0, 1.98, 0); add(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 20), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6 }), 0, 1.86, 0); }
  const back = cosm('back', ba).id;
  if (m.pack) m.pack.visible = back === 'pack' || back === 'halo-ring';
  if (back === 'wings') for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.75, 0.04, 0.32), new THREE.MeshBasicMaterial({ color: new THREE.Color(...V.glow), transparent: true, opacity: 0.75 }), s * 0.45, 1.35, -0.32, 0, s * 0.35);
  if (back === 'cape') add(new THREE.BoxGeometry(0.55, 0.85, 0.03), new THREE.MeshStandardMaterial({ color: new THREE.Color(S.col).multiplyScalar(0.6), roughness: 0.8 }), 0, 1.05, -0.33, 0.12);
  if (back === 'halo-ring') add(new THREE.TorusGeometry(0.42, 0.02, 8, 40), gl, 0, 1.25, -0.42);
  m.trail = Tr; for (const f of m.flames) if (Tr.col) f.material.color.setRGB(...Tr.col);
}
// rainbow trails + remote looks/emotes
setInterval(() => {
  const t = performance.now() / 1000;
  const doTrail = (m) => { if (m && m.trail && m.trail.id === 'rainbow') for (const f of m.flames) f.material.color.setHSL((t * 0.5) % 1, 1, 0.6).multiplyScalar(2.6); };
  doTrail(PM); for (const p of MP.players.values()) doTrail(p.model);
}, 60);
function paintVehicle(v) {
  if (!v || !v.m || !v.m.body) return; const which = v.kind === 'jet' ? 'jet' : 'car'; const c = cosm(which, G.look[which]); if (!c.col) return;
  const col = c.col === 'crew' ? (G.crew ? G.crew.col : '#5ee7ff') : c.col;
  v.m.body.traverse(o => { if (o.material && o.material.isMeshPhysicalMaterial && o.material.clearcoat > 0.5 && o.material.color) o.material.color.set(col); });
}
let lastVeh = null; setInterval(() => { if (P.veh !== lastVeh) { lastVeh = P.veh; if (P.veh) paintVehicle(P.veh); } }, 300);

// ---------------- EMOTES ----------------
const EMO = { cur: null, t: 0 };
function playEmote(e) {
  if (P.mode !== 'foot' || P.dead) { toast('Emotes work on foot', 'red'); return; }
  if (!unlocked('emote', e.id, e.req)) { toast(`${e.name} emote: ${reqText(e.req)}`, 'red'); return; }
  EMO.cur = e; EMO.t = 0;
}
function poseEmote(m, id, t) {
  if (!m || !id) return;
  if (id === 1) { m.armR.rotation.x = -2.6; m.armR.rotation.z = 0.35 + Math.sin(t * 9) * 0.35; }
  if (id === 2) { m.armL.rotation.x = m.armR.rotation.x = -2.9; m.armL.rotation.z = -0.25; m.armR.rotation.z = 0.25; m.g.position.y += Math.abs(Math.sin(t * 6)) * 0.25; }
  if (id === 3) { m.armL.rotation.x = Math.sin(t * 8) * 1.4 - 0.6; m.armR.rotation.x = -Math.sin(t * 8) * 1.4 - 0.6; m.legL.rotation.x = Math.sin(t * 8) * 0.5; m.legR.rotation.x = -Math.sin(t * 8) * 0.5; m.g.rotation.y += Math.sin(t * 4) * 0.5; m.g.position.y += Math.abs(Math.sin(t * 8)) * 0.12; }
  if (id === 4) { m.legL.rotation.x = m.legR.rotation.x = -1.45; m.g.position.y -= 0.5; m.armL.rotation.x = m.armR.rotation.x = -0.6; }
  if (id === 5) { m.armR.rotation.x = -2.2; m.armR.rotation.z = -0.9; }
  if (id === 6) { m.armL.rotation.x = m.armR.rotation.x = -1.6; m.armL.rotation.z = -1.2; m.armR.rotation.z = 1.2; }
}
const _updateFootE = updateFoot;
updateFoot = function (dt) {
  if (PM) { PM.armL.rotation.z = PM.armR.rotation.z = 0; }
  _updateFootE(dt);
  if (!EMO.cur) return;
  EMO.t += dt;
  const moving = keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || keys.Space || mouseDown;
  if (moving || P.mode !== 'foot' || (EMO.cur.id !== 3 && EMO.cur.id !== 4 && EMO.t > 4) || EMO.t > 12) { EMO.cur = null; return; }
  poseEmote(PM, EMO.cur.id, EMO.t);
};
const _updateRemotesE = updateRemotes;
updateRemotes = function (dt) {
  for (const p of MP.players.values()) if (p.model) { p.model.armL.rotation.z = p.model.armR.rotation.z = 0; }
  _updateRemotesE(dt);
  const t = performance.now() / 1000;
  for (const p of MP.players.values()) {
    if (!p.s || !p.model) continue;
    if (p.s.lk && p.s.lk !== p.lk) { p.lk = p.s.lk; applyLook(p.model, p.lk); }
    if (p.s.em && p.s.m === 'f') poseEmote(p.model, p.s.em, t);
  }
};

// ---------------- CREWS & DISTRICTS ----------------
const RIVALS = [{ name: 'Neon Syndicate', col: '#ff4fd8' }, { name: 'Verdant Collective', col: '#4fe08a' }, { name: 'Aurum Guild', col: '#ffc24f' }];
const DIST = ['North-West', 'North', 'North-East', 'West', 'Downtown', 'East', 'South-West', 'South', 'South-East'];
const distAt = (x, z) => { const i = x < -HALF / 3 ? 0 : x > HALF / 3 ? 2 : 1, j = z < -HALF / 3 ? 0 : z > HALF / 3 ? 2 : 1; return j * 3 + i; };
const distCenter = (d) => ({ x: ((d % 3) - 1) * HALF * 2 / 3, z: (Math.floor(d / 3) - 1) * HALF * 2 / 3 });
const MPT = { turf: {} };                                         // room-wide territory in multiplayer (host-synced)
const TURF = () => mpOn() ? MPT.turf : G.turf;
function crewKey(c) { return c ? c.name : ''; }
function controller(d) {
  const t = TURF()[d] || {}; let best = null, bv = 99;
  for (const k in t) if (t[k] > bv) { bv = t[k]; best = k; }
  return best;
}
function crewColor(name) { if (G.crew && name === G.crew.name) return G.crew.col; const r = RIVALS.find(x => x.name === name); if (r) return r.col; for (const p of MP.players.values()) if (p.s && p.s.cr === name) return p.s.cc || '#ffffff'; return '#cccccc'; }
const turfMul = () => { if (!G.crew) return 1; const c = curPos(); return controller(distAt(c.x, c.z)) === G.crew.name ? 1.15 : 1; };
function addInfluence(v, x, z, why) {
  if (!G.crew) return;
  v *= EVM.inf; const d = distAt(x, z), k = G.crew.name;
  const t = TURF(); t[d] = t[d] || {}; const before = controller(d);
  t[d][k] = Math.min(1000, (t[d][k] || 0) + v);
  if (mpOn()) send({ t: 'turf', d, k, c: G.crew.col, v });
  const after = controller(d);
  if (after === k && before !== k) { toast(`${G.crew.name} now controls ${DIST[d]}! +15% contract pay there`, 'gold'); AU.chime(660, 990); seasonXP(200); }
}
function droneKilledHook(d) { const p = d.g.position; addInfluence(d.kind === 'golden' ? 20 : d.kind === 'elite' ? 6 : 3, p.x, p.z); seasonXP(d.kind === 'golden' ? 60 : 8); }
const _completeMissionC = completeMission;
completeMission = function () { const p = curPos(); _completeMissionC(); addInfluence(25, p.x, p.z); seasonXP(120); };
// rival crews push back (solo only), your influence fades slowly, territory income
setInterval(() => {
  if (!running || mpOn()) return;
  const t = G.turf;
  for (let d = 0; d < 9; d++) {
    t[d] = t[d] || {};
    for (const r of RIVALS) { const home = RIVALS.indexOf(r); const bias = (d % 3 === home || Math.floor(d / 3) === home) ? 1.6 : 0.7; t[d][r.name] = Math.min(800, (t[d][r.name] || 60) + Math.random() * 6 * bias - 1); }
    if (G.crew && t[d][G.crew.name]) t[d][G.crew.name] = Math.max(0, t[d][G.crew.name] * 0.995);
  }
}, 30000);
let turfIncT = 0;
setInterval(() => {
  if (!running || paused || !G.crew) return; turfIncT += 5; if (turfIncT < 300) return; turfIncT = 0;
  const n = DIST.filter((_, d) => controller(d) === G.crew.name).length; if (n) earn(250 * n, '', 'gold', `Territory income · ${n} district${n > 1 ? 's' : ''} · +${(250 * n).toLocaleString()} CR`);
}, 5000);
// entering a district
let lastDist = -1;
setInterval(() => { if (!running || paused || IN.active) return; const c = curPos(); const d = distAt(c.x, c.z); if (d === lastDist) return; lastDist = d; const o = controller(d); toast(`${DIST[d]} district · ${o ? `controlled by ${o}` : 'unclaimed'}`, ''); }, 1000);
// multiplayer: host relays territory
const _onMsgC = onMsg;
onMsg = function (m, c) {
  if (m && m.t === 'turf' && typeof m.k === 'string' && m.d >= 0 && m.d < 9) { const t = MPT.turf; t[m.d] = t[m.d] || {}; t[m.d][m.k.slice(0, 20)] = Math.min(1000, (t[m.d][m.k.slice(0, 20)] || 0) + clamp(+m.v || 0, 0, 60)); if (MP.role === 'host') send(m, c && c.peer); return; }
  if (m && m.t === 'turfsync' && isObj(m.turf)) { MPT.turf = m.turf; return; }
  return _onMsgC(m, c);
};
setInterval(() => { if (mpOn() && MP.role === 'host') send({ t: 'turfsync', turf: MPT.turf }); }, 5000);
// map overlay: tint districts by controller
const _drawBigMapC = drawBigMap;
drawBigMap = function () {
  _drawBigMapC.apply(this, arguments);
  const cv = $('bigmapC'); if (!cv) return; const c = cv.getContext('2d'), Wd = cv.width, sc = Wd / MAPW;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.translate(Wd / 2, Wd / 2); c.scale(sc, sc);
  c.globalAlpha = 0.16;
  for (let d = 0; d < 9; d++) { const o = controller(d); if (!o) continue; const cc = distCenter(d), s = HALF * 2 / 3; c.fillStyle = crewColor(o); c.fillRect(cc.x - s / 2, cc.z - s / 2, s, s); }
  c.globalAlpha = 0.9; c.font = `700 ${Math.round(34 / sc)}px Rajdhani`; c.textAlign = 'center';
  for (let d = 0; d < 9; d++) { const o = controller(d), cc = distCenter(d); c.fillStyle = o ? crewColor(o) : 'rgba(255,255,255,.7)'; c.fillText(`${DIST[d].toUpperCase()}${o ? ' · ' + o : ''}`, cc.x, cc.z - HALF / 3 + 44 / sc); }
  c.restore();
};

// ---------------- EVENTS ----------------
const EVENTS = [
  { id: 'golden', name: 'Golden Rush', desc: 'Golden drones appear far more often and bounties pay 50% more.', set: () => { EVM.golden = 1; EVM.bounty = 1.5; } },
  { id: 'xp', name: 'Double XP Day', desc: 'Every source of Aether XP is doubled.', set: () => { EVM.xp = 2; } },
  { id: 'turf', name: 'Turf War', desc: 'All crew influence counts double — take over the city!', set: () => { EVM.inf = 2; } },
  { id: 'stunt', name: 'Stunt Festival', desc: 'Drifts, big air, near misses and skims pay double.', set: () => { EVM.stunt = 2; } },
  { id: 'contract', name: 'Contract Bonanza', desc: 'Every contract pays 25% more.', set: () => { EVM.contract = 1.25; } },
  { id: 'swarm', name: 'Drone Swarm', desc: 'Swarms of rogue drones attack the city every 8 minutes. Bounties +25%.', set: () => { EVM.bounty = 1.25; EVM.swarm = 1; } },
];
const todayEvent = () => EVENTS[((dayIndex() % EVENTS.length) + EVENTS.length) % EVENTS.length];
const tomorrowEvent = () => EVENTS[(((dayIndex() + 1) % EVENTS.length) + EVENTS.length) % EVENTS.length];
function applyEvent() { Object.assign(EVM, { xp: 1, stunt: 1, contract: 1, bounty: 1, inf: 1, golden: 0, swarm: 0 }); todayEvent().set(); }
applyEvent(); setInterval(applyEvent, 60000);
const _gainXPE = gainXP; gainXP = function (x) { return _gainXPE(x * EVM.xp); };
setInterval(() => { // golden rush: extra golden drones
  if (!running || paused || !EVM.golden || AR.cur || IN.active || drones.some(d => d.kind === 'golden')) return;
  const p = curPos(), a = Math.random() * TAU; spawnDrone(p.x + Math.cos(a) * 200, mr(70, 110), p.z + Math.sin(a) * 200, { golden: true, life: 80 }); toast('Golden Rush: a golden drone is nearby!', 'gold');
}, 25000);
let swarmT = 240;
setInterval(() => { // drone swarm event
  if (!running || paused || !EVM.swarm || AR.cur || IN.active) return; swarmT -= 5; if (swarmT > 0) return; swarmT = 480;
  const p = curPos(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; spawnDrone(p.x + Math.cos(a) * 160, mr(30, 70), p.z + Math.sin(a) * 160, { elite: i % 3 === 0 }); }
  toast('DRONE SWARM INBOUND — 9 rogue drones are closing in!', 'red'); AU.zap(180, 0.6, 0.2, 'sawtooth');
}, 5000);

// ---------------- SEASON PASS ----------------
const S_TIERS = 30, S_PER = 900;
const S_REWARD = (t) => { const c = COSM.find(x => x.req.season === t && x.slot !== 'jet'); if (c) return { cos: c }; const e = EMOTES.find(x => x.req.season === t); if (e) return { emote: e }; return t % 5 === 0 ? { mp: 2 } : { cr: 600 + t * 120 }; };
function seasonXP(x) {
  if (G.season.id !== seasonId()) G.season = { id: seasonId(), xp: 0, tier: 0 };
  G.season.xp += x;
  while (G.season.tier < S_TIERS && G.season.xp >= (G.season.tier + 1) * S_PER) {
    G.season.tier++; const r = S_REWARD(G.season.tier);
    if (r.cr) { G.credits += r.cr; G.stats.earned += r.cr; }
    if (r.mp) G.mp += r.mp;
    if (r.cos) { if (!G.owned.includes(`${r.cos.slot}:${r.cos.id}`)) G.owned.push(`${r.cos.slot}:${r.cos.id}`); if (r.cos.slot === 'car') G.owned.push(`jet:${r.cos.id}`); }
    if (r.emote) G.owned.push(`emote:${r.emote.id}`);
    toast(`SEASON ${seasonName().toUpperCase()} · TIER ${G.season.tier} · ${r.cr ? `+${r.cr.toLocaleString()} CR` : r.mp ? `+${r.mp} MP` : r.cos ? `unlocked ${r.cos.name} (${r.cos.slot})` : `unlocked the ${r.emote.name} emote`}`, 'gold');
    AU.chime(990, 1480);
  }
  saveGame();
}
const _ascGainS = gainXP; gainXP = function (x) { _ascGainS(x); if (x > 0) seasonXP(Math.min(x, 400) * 0.15); };

// ---------------- DAILY REWARD ----------------
function checkDaily() {
  const k = todayKey(); if (G.daily.last === k) return;
  const y = new Date(Date.now() - 86400000); const yk = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  G.daily.streak = G.daily.last === yk ? G.daily.streak + 1 : 1; G.daily.last = k;
  const day = ((G.daily.streak - 1) % 7) + 1, cr = 400 * day + (day === 7 ? 3000 : 0);
  G.credits += cr; G.stats.earned += cr; if (day === 7) G.mp += 2; seasonXP(150); saveGame();
  setTimeout(() => toast(`DAILY REWARD · day ${G.daily.streak} streak · +${cr.toLocaleString()} CR${day === 7 ? ' · +2 MP' : ''} · today: ${todayEvent().name}`, 'gold'), 3500);
}

// ---------------- ACHIEVEMENTS ----------------
const ACH = [
  ['first', 'First Steps', 'Finish your first contract', () => G.done >= 1], ['c25', 'Contractor', 'Finish 25 contracts', () => G.done >= 25], ['c100', 'City Legend', 'Finish 100 contracts', () => G.done >= 100],
  ['kills50', 'Drone Hunter', 'Destroy 50 rogue drones', () => G.stats.kills >= 50], ['kills500', 'Exterminator', 'Destroy 500 rogue drones', () => G.stats.kills >= 500],
  ['gold5', 'Gold Digger', 'Shoot down 5 golden drones', () => G.stats.golden >= 5], ['stunt', 'Showboat', 'Earn 50,000 CR from stunts', () => G.stats.stunt >= 50000],
  ['rich', 'Millionaire', 'Earn 1,000,000 CR in total', () => G.stats.earned >= 1e6], ['home', 'Homeowner', 'Buy a home', () => !!G.home],
  ['crew', 'Crew Up', 'Found or join a crew', () => !!G.crew], ['turf1', 'On the Map', 'Control a district', () => G.crew && DIST.some((_, d) => controller(d) === G.crew.name)],
  ['turf5', 'Kingpin', 'Control 5 districts at once', () => G.crew && DIST.filter((_, d) => controller(d) === G.crew.name).length >= 5],
  ['arena1', 'Gladiator', 'Win an arena round', () => G.arenaWins >= 1], ['arena10', 'Champion', 'Win 10 arena rounds', () => G.arenaWins >= 10],
  ['lvl10', 'Ascendant', 'Reach Aether level 10', () => (G.lvl || 1) >= 10], ['lvl50', 'Transcendent', 'Reach Aether level 50', () => (G.lvl || 1) >= 50],
  ['dir20', 'Directed', 'Complete 20 directives', () => (G.dirsDone | 0) >= 20], ['season10', 'Season Regular', 'Reach season tier 10', () => G.season.tier >= 10],
  ['streak7', 'Every Day', 'Claim a 7-day login streak', () => G.daily.streak >= 7], ['course', 'Course Designer', 'Publish a course in the Creator', () => (G.courses || []).length >= 1],
  ['decor', 'Interior Designer', 'Place 10 decorations at home', () => (G.decor || []).length >= 10], ['props', 'Landlord', 'Own 4 properties', () => Object.keys(G.props).length >= 4],
  ['fly', 'Frequent Flyer', 'Fly 100 km', () => G.stats.fly >= 100000], ['drive', 'Road Warrior', 'Drive 100 km', () => G.stats.drive >= 100000],
].map(([id, n, d, f]) => ({ id, n, d, f }));
setInterval(() => {
  if (!running) return;
  for (const a of ACH) { if (G.ach[a.id]) continue; let ok = false; try { ok = a.f(); } catch (e) { } if (ok) { G.ach[a.id] = Date.now(); G.mp += 1; earn(1000, '', 'gold', `ACHIEVEMENT UNLOCKED · ${a.n} · +1,000 CR · +1 MP`); seasonXP(100); AU.chime(1320, 1760); } }
}, 2000);

// arena wins (for unlocks/achievements)
const _arenaKillH = arenaKill;
arenaKill = function (ar, by, victim) { const before = ((AR.scores[ar] || {})[by] | 0); _arenaKillH(ar, by, victim); if (by === myId() && before + 1 >= AR.goal && AR.cur && AR.cur.id === ar) { G.arenaWins++; seasonXP(400); saveGame(); } };

// ---------------- HUB PANEL (O) ----------------
const HUB = { tab: 'season' };
const HUB_TABS = [['season', 'Season & Events'], ['crew', 'Crew & Territory'], ['ward', 'Wardrobe'], ['ach', 'Achievements'], ['create', 'Creator']];
function renderHub() {
  $('hubTabs').innerHTML = HUB_TABS.map(([k, n]) => `<button class="chip ${HUB.tab === k ? 'on' : ''}" data-ht="${k}">${n}</button>`).join('');
  $('hubTabs').querySelectorAll('[data-ht]').forEach(b => b.onclick = () => { HUB.tab = b.dataset.ht; renderHub(); });
  const el = $('hubBody'); let h = '';
  if (HUB.tab === 'season') {
    const ev = todayEvent(), nx = tomorrowEvent(), tier = G.season.tier, into = G.season.xp - tier * S_PER;
    const left = (() => { const d = new Date(); const e = new Date(d.getFullYear(), d.getMonth() + 1, 1); return Math.ceil((e - d) / 86400000); })();
    h = `<div class="hb-ev"><div><small>TODAY'S EVENT</small><b>${ev.name}</b><p>${ev.desc}</p></div><div class="hb-next"><small>TOMORROW</small><b>${nx.name}</b></div></div>
    <div class="hb-daily">Daily reward streak: <b>${G.daily.streak} day${G.daily.streak === 1 ? '' : 's'}</b> · come back tomorrow for more (day 7 pays a bonus)</div>
    <h3>SEASON · ${seasonName().toUpperCase()} <small>${left} day${left === 1 ? '' : 's'} left · tier ${tier} / ${S_TIERS}</small></h3>
    <div class="hb-bar"><u style="width:${tier >= S_TIERS ? 100 : (into / S_PER * 100).toFixed(1)}%"></u></div><div class="note">${tier >= S_TIERS ? 'Season complete!' : `${Math.floor(into)} / ${S_PER} season XP to tier ${tier + 1}`} · season XP comes from contracts, drones, directives, arena wins, achievements and daily rewards. A new season starts every month.</div>
    <div class="hb-tiers">${Array.from({ length: S_TIERS }, (_, i) => { const t = i + 1, r = S_REWARD(t); return `<div class="hb-t ${t <= tier ? 'got' : ''} ${r.cos || r.emote ? 'rare' : ''}"><em>${t}</em><span>${r.cr ? r.cr.toLocaleString() + ' CR' : r.mp ? r.mp + ' MP' : r.cos ? r.cos.name : r.emote.name + ' emote'}</span><small>${r.cos ? r.cos.slot : r.emote ? 'emote' : ''}</small></div>`; }).join('')}</div>`;
  } else if (HUB.tab === 'crew') {
    const t = TURF();
    h = G.crew ? `<div class="hb-crew" style="--cc:${G.crew.col}"><b>${escH(G.crew.name)}</b><span>Your crew${mpOn() ? ' · everyone in this room shares the same territory map' : ' · rival crews: ' + RIVALS.map(r => `<i style="color:${r.col}">${r.name}</i>`).join(', ')}</span><button class="btn ghost" id="crewLeave">LEAVE CREW</button></div>`
      : `<div class="hb-crew new"><b>Start a crew</b><span>Crews fight for control of the city's 9 districts. Contracts (+25), drones (+3, golden +20) and arena wins all add influence where they happen. Control a district to earn +15% contract pay there and territory income every 5 minutes.</span>
         <div class="hb-form"><input id="crewName" maxlength="20" placeholder="Crew name (also join a friend's crew by typing its exact name)"><input id="crewCol" type="color" value="#5ee7ff"><button class="btn" id="crewMake">FOUND / JOIN</button></div></div>`;
    h += `<div class="hb-grid">${DIST.map((n, d) => { const o = controller(d), row = Object.entries(t[d] || {}).sort((a, b) => b[1] - a[1]).slice(0, 3); return `<div class="hb-d" style="--cc:${o ? crewColor(o) : '#556'}"><b>${n}</b><span>${o ? escH(o) : 'Unclaimed'}</span>${row.map(([k, v]) => `<div class="hb-i"><i style="width:${Math.min(100, v / 10)}%;background:${crewColor(k)}"></i><small>${escH(k)} · ${Math.round(v)}</small></div>`).join('')}</div>`; }).join('')}</div>
      <div class="note">A crew needs more than 100 influence and the most influence in a district to control it. ${mpOn() ? '' : 'Rival crews grow every 30 seconds, and your influence slowly fades, so keep fighting.'} Districts are tinted on the big map (M).</div>`;
  } else if (HUB.tab === 'ward') {
    const slots = [['suit', 'Suit'], ['visor', 'Visor'], ['hat', 'Helmet'], ['back', 'Back'], ['trail', 'Jet trail'], ['car', 'Car paint'], ['jet', 'Jet paint']];
    h = slots.map(([sl, name]) => `<h3>${name.toUpperCase()}</h3><div class="hb-ward">${COSM.filter(c => c.slot === sl).map(c => { const ok = unlocked(sl, c.id, c.req), on = G.look[sl] === c.id; const sw = c.col && c.col !== 'crew' ? `<i style="background:${c.col}"></i>` : c.glow ? `<i style="background:rgb(${c.glow.map(v => Math.min(255, v * 70)).join(',')})"></i>` : '';
      return `<button class="hb-c ${on ? 'on' : ''} ${ok ? '' : 'lock'}" data-cs="${sl}" data-ci="${c.id}">${sw}<b>${c.name}</b><small>${on ? 'EQUIPPED' : ok ? 'Owned' : reqText(c.req)}</small></button>`; }).join('')}</div>`).join('')
      + `<h3>EMOTES <small>Keys 5–0 on foot</small></h3><div class="hb-ward">${EMOTES.map(e => `<div class="hb-c ${unlocked('emote', e.id, e.req) ? '' : 'lock'}"><b>${e.name}</b><small>${unlocked('emote', e.id, e.req) ? 'Key ' + keyName(e.key) : reqText(e.req)}</small></div>`).join('')}</div>`;
  } else if (HUB.tab === 'ach') {
    const n = ACH.filter(a => G.ach[a.id]).length;
    h = `<h3>ACHIEVEMENTS <small>${n} / ${ACH.length} · each pays 1,000 CR and 1 MP</small></h3><div class="hb-ach">${ACH.map(a => `<div class="hb-a ${G.ach[a.id] ? 'got' : ''}"><b>${G.ach[a.id] ? '★' : '☆'} ${a.n}</b><small>${a.d}</small></div>`).join('')}</div>`;
  } else if (HUB.tab === 'create') h = renderCreatorTab();
  el.innerHTML = h;
  el.querySelectorAll('[data-cs]').forEach(b => b.onclick = () => {
    const sl = b.dataset.cs, id = b.dataset.ci, c = cosm(sl, id);
    if (!unlocked(sl, id, c.req)) { if (c.req.shop) { toast(`${c.name} is sold in the Item Shop on some days`, ''); return; } if (c.req.cr) { if (G.credits < c.req.cr) { toast(`Need ${c.req.cr.toLocaleString()} CR`, 'red'); return; } G.credits -= c.req.cr; G.owned.push(`${sl}:${id}`); toast(`Bought ${c.name}`, 'gold'); } else { toast(reqText(c.req), 'red'); return; } }
    G.look[sl] = id; applyLook(PM, lookCode()); if (P.veh) paintVehicle(P.veh); saveGame(); renderHub();
  });
  const cm = $('crewMake'); if (cm) cm.onclick = () => { const n = $('crewName').value.replace(/[<>&"`]/g, '').trim().slice(0, 20); if (n.length < 3) { toast('Crew names need at least 3 characters', 'red'); return; } if (RIVALS.some(r => r.name.toLowerCase() === n.toLowerCase())) { toast('That is a rival crew', 'red'); return; } G.crew = { name: n, col: $('crewCol').value }; saveGame(); toast(`Welcome to ${n}! Win contracts and fights to take districts.`, 'gold'); renderHub(); };
  const cl = $('crewLeave'); if (cl) cl.onclick = () => { G.crew = null; saveGame(); renderHub(); };
  if (HUB.tab === 'create') bindCreatorTab();
}
PANELS.push('hub');
const _openPanelH = openPanel;
openPanel = function (id) { _openPanelH(id); if (id === 'hub') renderHub(); };
$('hubClose').onclick = () => closePanel('hub');
$('hubBtn').onclick = () => openPanel('hub');
addEventListener('keydown', (e) => {
  if (!running || e.repeat) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.code === 'KeyO') { if (paused && $('hub').classList.contains('hidden')) return; togglePanel('hub'); return; }
  if (paused) return;
  const em = EMOTES.find(x => x.key === e.code); if (em) playEmote(em);
});
KB.KeyO = ['menu', 'Hub', 'Hub: season pass & daily events, crew & territory, wardrobe, achievements and the Creator.', 'fcjm'];
for (const e of EMOTES) KB[e.key] = ['menu', e.name, `Emote: ${e.name} (on foot). Moving cancels it.`, 'f'];

// ---------------- start-up ----------------
const _startGameH = startGame;
startGame = function () { _startGameH(); try { applyLook(PM, lookCode()); checkDaily(); setTimeout(() => toast(`Today's event: ${todayEvent().name} — ${todayEvent().desc}`, 'gold'), 7000); } catch (e) { console.error('hub', e); } };
Object.assign(window.__AETH, { startGame, renderHub, HUB, applyLook, lookCode, seasonXP, addInfluence, controller, todayEvent, EVM, ACH, COSM, playEmote, EMO, TURF });
