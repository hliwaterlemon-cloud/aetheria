// ================= ARENAS + PRACTICE DRONES =================
// Four floating sky arenas (760 m up) for multiplayer clashes: free-for-all, first to 10 knockouts.
// Inside an arena PvP is always on between players in that arena (even if the room has PvP off),
// knockouts are free (no medical fee) and you respawn on a spawn pad with brief spawn protection.
// P spawns practice drones anywhere: no bounty, no salvage, no stats, and they can't knock you out.

// ---- ground under a point (roofs count) — used by car stunts ----
function surfaceBelow(x, y, z) {
  let t = (Math.abs(x) < LAND - 1.5 && Math.abs(z) < LAND - 1.5) ? 0 : -1.2;
  const i = Math.floor((x + GRID_O) / GRID_C), j = Math.floor((z + GRID_O) / GRID_C);
  if (i < 0 || j < 0 || i >= GRID_N || j >= GRID_N) return t;
  for (const k of GRID[j * GRID_N + i]) { const c = COLS[k]; if (x > c[0] && x < c[3] && z > c[2] && z < c[5] && c[4] <= y + 0.3 && c[4] > t) t = c[4]; }
  return t;
}

// ---- PvP rules ----
function pvpWith(p) { return MP.pvp || !!(AR.cur && p && p.s && +p.s.ar === AR.cur.id); }
function pvpWithId(id) { return pvpWith(MP.players.get(id)); }

// ---- arena definitions ----
const AR = { list: [], cur: null, back: null, scores: {}, built: false, goal: 10, prot: 0 };
const ARENA_DEFS = [
  { id: 1, name: 'Neon Coliseum', col: '#5ee7ff', acc: [0.4, 2.4, 3.4], layout: 'coliseum' },
  { id: 2, name: 'Sky Garden', col: '#7dff8a', acc: [0.7, 3.2, 1.0], layout: 'garden' },
  { id: 3, name: 'Grid Foundry', col: '#ffa94d', acc: [3.4, 1.6, 0.4], layout: 'foundry' },
  { id: 4, name: 'Orbit Ring', col: '#b48cff', acc: [2.2, 1.0, 3.4], layout: 'orbit' },
];
const AY = 760, AS = 140; // platform top height, size
function addRuntimeCol(x0, y0, z0, x1, y1, z1) {
  const k = COLS.length; COLS.push([x0, y0, z0, x1, y1, z1]);
  const i0 = Math.max(0, Math.floor((x0 + GRID_O) / GRID_C)), i1 = Math.min(GRID_N - 1, Math.floor((x1 + GRID_O) / GRID_C));
  const j0 = Math.max(0, Math.floor((z0 + GRID_O) / GRID_C)), j1 = Math.min(GRID_N - 1, Math.floor((z1 + GRID_O) / GRID_C));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) GRID[j * GRID_N + i].push(k);
}
function buildArenas() {
  AR.list = []; const a = Math.min(LAND * 0.45, 900);
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const L = { solid: [], glow: [], field: [], green: [] };
  ARENA_DEFS.forEach((def, n) => {
    const cx = (n % 2 ? 1 : -1) * a, cz = (n < 2 ? -1 : 1) * a;
    const A = { ...def, x: cx, z: cz, y: AY, spawns: [] }; AR.list.push(A);
    const acc = new THREE.Color(...def.acc);
    const S = (x, y, z, sx, sy, sz, c = 0xc9d2dc, col = true) => { L.solid.push({ x: cx + x, y: AY + y, z: cz + z, sx, sy, sz, r: 0, c: new THREE.Color(c) }); if (col) addRuntimeCol(cx + x - sx / 2, AY + y, cz + z - sz / 2, cx + x + sx / 2, AY + y + sy, cz + z + sz / 2); };
    const Gl = (x, y, z, sx, sy, sz, k = 1) => L.glow.push({ x: cx + x, y: AY + y, z: cz + z, sx, sy, sz, r: 0, c: acc.clone().multiplyScalar(k) });
    const H = AS / 2;
    // platform (the orbit ring has a hole in the middle)
    if (def.layout === 'orbit') { const w = 45; S(0, -6, -H + w / 2, AS, 6, w, 0x39424f); S(0, -6, H - w / 2, AS, 6, w, 0x39424f); S(-H + w / 2, -6, 0, w, 6, AS - 2 * w, 0x39424f); S(H - w / 2, -6, 0, w, 6, AS - 2 * w, 0x39424f); for (const s of [-1, 1]) { Gl(0, -0.02, s * (H - w), AS - 2 * w + 2, 0.06, 0.4); Gl(s * (H - w), -0.02, 0, 0.4, 0.06, AS - 2 * w + 2); } }
    else S(0, -6, 0, AS, 6, AS, 0x39424f);
    // underside fins + rim lights
    S(0, -14, 0, AS * 0.6, 8, AS * 0.6, 0x2a3038, false);
    for (const s of [-1, 1]) { Gl(0, -0.4, s * H, AS + 1, 0.5, 0.5); Gl(s * H, -0.4, 0, 0.5, 0.5, AS + 1); }
    // force-field boundary (collides, translucent)
    const FH = 34;
    for (const s of [-1, 1]) { L.field.push({ x: cx, y: AY, z: cz + s * (H + 0.5), sx: AS + 2, sy: FH, sz: 0.3, r: 0, c: acc }); L.field.push({ x: cx + s * (H + 0.5), y: AY, z: cz, sx: 0.3, sy: FH, sz: AS + 2, r: 0, c: acc }); addRuntimeCol(cx - H - 2, AY, cz + s * (H + 0.5) - 1, cx + H + 2, AY + FH, cz + s * (H + 0.5) + 1); addRuntimeCol(cx + s * (H + 0.5) - 1, AY, cz - H - 2, cx + s * (H + 0.5) + 1, AY + FH, cz + H + 2); }
    addRuntimeCol(cx - H - 2, AY + FH, cz - H - 2, cx + H + 2, AY + FH + 2, cz + H + 2); // ceiling
    // layouts
    if (def.layout === 'coliseum') {
      for (let k = 0; k < 12; k++) { if (k % 3 === 1) continue; const t = k / 12 * TAU, r = 42; S(Math.cos(t) * r, 0, Math.sin(t) * r, 10, 4.5, 10, 0xdfe5ec); Gl(Math.cos(t) * r, 4.5, Math.sin(t) * r, 10.2, 0.2, 10.2); }
      S(0, 0, 0, 12, 10, 12, 0xb8c2cc); Gl(0, 10, 0, 12.4, 0.25, 12.4, 1.4); S(0, 10, 0, 6, 1, 6, 0x8892a0);
      for (const [x, z] of [[-20, -20], [20, 20], [-20, 20], [20, -20]]) S(x, 0, z, 3, 2.2, 6, 0x9aa4b0);
      A.spawns = [[-58, -58], [58, 58], [-58, 58], [58, -58], [0, -60], [0, 60], [-60, 0], [60, 0]];
    } else if (def.layout === 'garden') {
      for (const [x, z] of [[-40, -40], [40, 40], [-40, 40], [40, -40]]) { S(x, 0, z, 28, 6, 28, 0xd9d2c4); Gl(x, 6, z, 28.3, 0.2, 28.3); L.green.push({ x: cx + x, y: AY + 6, z: cz + z, sx: 26, sy: 0.4, sz: 26, r: 0, c: new THREE.Color(0x3f8a33) }); }
      for (let k = 0; k < 14; k++) { const x = ((k * 37) % 100) - 50, z = ((k * 53) % 100) - 50; if (Math.abs(x) > 26 && Math.abs(z) > 26) continue; L.green.push({ x: cx + x, y: AY, z: cz + z, sx: 8, sy: 1.4, sz: 2, r: 0, c: new THREE.Color(0x2f6b2a) }); addRuntimeCol(cx + x - 4, AY, cz + z - 1, cx + x + 4, AY + 1.4, cz + z + 1); }
      S(0, 0, 0, 4, 7, 4, 0x6b4a32); L.green.push({ x: cx, y: AY + 6, z: cz, sx: 14, sy: 8, sz: 14, r: 0, c: new THREE.Color(0x3f8a33) });
      A.spawns = [[-40, -40], [40, 40], [-40, 40], [40, -40], [0, -60], [0, 60], [-60, 0], [60, 0]].map(([x, z], i) => i < 4 ? [x, z, 6.4] : [x, z]);
    } else if (def.layout === 'foundry') {
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (!i && !j) continue; const x = i * 22, z = j * 22; S(x, 0, z, 5, 11, 5, 0x7a8492); Gl(x, 11, z, 5.2, 0.25, 5.2); }
      for (let i = -2; i <= 1; i++) { S(i * 22 + 11, 9, 0, 17, 0.8, 4, 0xa9b2bc); S(0, 9, i * 22 + 11, 4, 0.8, 17, 0xa9b2bc); }
      S(0, 0, 0, 10, 3, 10, 0x5a6470); Gl(0, 3, 0, 10.3, 0.2, 10.3, 1.6);
      A.spawns = [[-60, -60], [60, 60], [-60, 60], [60, -60], [-60, 0], [60, 0], [0, -60], [0, 60]];
    } else {
      for (let k = 0; k < 6; k++) { const t = k / 6 * TAU; S(Math.cos(t) * 50, 0, Math.sin(t) * 50, 7, 3 + (k % 2) * 3, 7, 0xd0c8e0); Gl(Math.cos(t) * 50, 3 + (k % 2) * 3, Math.sin(t) * 50, 7.2, 0.2, 7.2); }
      for (const [x, z, y] of [[0, 0, 4], [12, -10, 9], [-12, 10, 14]]) { S(x, y, z, 9, 1.2, 9, 0xbfb6d6); Gl(x, y, z, 9.3, 0.2, 9.3, 1.4); }
      A.spawns = [[-60, -60], [60, 60], [-60, 60], [60, -60], [0, -58], [0, 58], [-58, 0], [58, 0]];
    }
    for (const sp of A.spawns) { Gl(sp[0] - 1.6, (sp[2] || 0) + 0.02, sp[1], 0.2, 0.05, 3.4, 0.7); Gl(sp[0] + 1.6, (sp[2] || 0) + 0.02, sp[1], 0.2, 0.05, 3.4, 0.7); Gl(sp[0], (sp[2] || 0) + 0.02, sp[1] - 1.6, 3.4, 0.05, 0.2, 0.7); Gl(sp[0], (sp[2] || 0) + 0.02, sp[1] + 1.6, 3.4, 0.05, 0.2, 0.7); }
    // name sign
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const x = c.getContext('2d');
    x.fillStyle = 'rgba(4,12,22,0.85)'; x.fillRect(0, 0, 1024, 160); x.strokeStyle = def.col; x.lineWidth = 8; x.strokeRect(4, 4, 1016, 152);
    x.font = '800 78px Orbitron, Arial'; x.fillStyle = def.col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(def.name.toUpperCase(), 512, 84);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 6.25), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide })); m.position.set(cx, AY + FH + 6, cz + s * (H - 1)); scene.add(m); }
  });
  MARK = new Int32Array(COLS.length);
  const mk = (geo, mat, list, sh = true) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length); const o = new THREE.Object3D(); list.forEach((it, i) => { o.position.set(it.x, it.y, it.z); o.scale.set(it.sx, it.sy, it.sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, it.c); }); m.instanceColor.needsUpdate = true; m.castShadow = sh; m.receiveShadow = sh; m.computeBoundingSphere(); scene.add(m); return m; };
  mk(box, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.45 }), L.solid);
  mk(box, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), L.green);
  mk(box, new THREE.MeshBasicMaterial({ color: 0xffffff }), L.glow, false);
  AR.field = mk(box, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), L.field, false);
  AR.built = true;
}

// ---- join / leave ----
function arenaPlayers(id) { const out = []; if (AR.cur && AR.cur.id === id) out.push({ id: myId(), name: MP.role ? MP.name : 'You', col: MP.col || '#5ee7ff', me: true }); for (const p of MP.players.values()) if (p.s && +p.s.ar === id) out.push({ id: p.info.id || p.id, name: p.info.name, col: p.info.col }); return out; }
function arenaSpawn(A) {
  const sp = A.spawns[Math.floor(Math.random() * A.spawns.length)];
  P.pos.set(A.x + sp[0], AY + (sp[2] || 0) + 0.2, A.z + sp[1]); P.vel.set(0, 0, 0);
  camS.yaw = Math.atan2(A.x - P.pos.x, A.z - P.pos.z); P.yaw = camS.yaw;
  P.hp = maxHp(); P.fuel = maxFuel(); P.shieldT = Math.max(P.shieldT, 2.5); AR.prot = 2.5;
}
function joinArena(id) {
  const A = AR.list.find(a => a.id === id); if (!A) return;
  if (IN.active) { toast('Leave the building first', 'red'); return; }
  if (P.dead) return;
  if (P.mode !== 'foot') exitVehicle(true);
  if (!AR.cur) AR.back = curPos().clone();
  AR.cur = A;
  for (const d of drones.slice()) if (!d.mission && !d.practice) removeDrone(d);
  arenaSpawn(A);
  closePanel('arena');
  const rivals = arenaPlayers(id).filter(p => !p.me).length;
  toast(`${A.name} · free-for-all, first to ${AR.goal} knockouts${rivals ? ` · ${rivals} rival${rivals > 1 ? 's' : ''} here` : ' · no rivals yet — press P for practice drones'}`, 'gold');
  AU.zap(400, 0.4, 0.1, 'sine'); renderArenaHud();
}
function leaveArena(quiet) {
  if (!AR.cur) return;
  AR.cur = null; P.pos.copy(AR.back || respawnPoint()); P.vel.set(0, 0, 0);
  for (const d of drones.slice()) if (d.practice) removeDrone(d);
  if (!quiet) toast('Left the arena', ''); renderArenaHud();
}

// ---- scoring (host is authoritative via its world message) ----
function nameOf(id) { if (id === myId()) return MP.name || 'You'; const p = MP.players.get(id); return p ? p.info.name : 'Someone'; }
function arenaKill(ar, by, victim) {
  if (!ar || !by || by === victim) return;
  const sc = AR.scores[ar] || (AR.scores[ar] = {}); sc[by] = (sc[by] | 0) + 1;
  const inThis = AR.cur && AR.cur.id === ar;
  if (by === myId() && inThis) earn(150, '', 'gold', `Arena knockout · ${nameOf(victim)} · +150 CR`);
  if (sc[by] >= AR.goal) {
    const A = AR.list.find(a => a.id === ar);
    if (inThis) {
      if (by === myId()) { earn(2500, '', 'gold', `YOU WON ${A ? A.name.toUpperCase() : 'THE ARENA'} · +2,500 CR`); AU.chime(880, 1320); setTimeout(() => AU.chime(1320, 1760), 180); }
      else toast(`${nameOf(by)} wins ${A ? A.name : 'the arena'}! New round starting`, 'gold');
      addChat(null, `${nameOf(by)} won ${A ? A.name : 'an arena'} (${AR.goal} knockouts)`);
    }
    AR.scores[ar] = {};
  }
  renderArenaHud();
}
function arenaSync(ars) {
  const out = {};
  for (const k in ars) { const v = ars[k]; if (!v || typeof v !== 'object') continue; const o = {}; for (const id in v) o[String(id).slice(0, 40)] = Math.max(0, Math.min(AR.goal, +v[id] | 0)); out[+k] = o; }
  AR.scores = out; renderArenaHud();
}

// ---- arena death: free respawn on a pad ----
const _killPlayer = killPlayer;
killPlayer = function () {
  if (!AR.cur) return _killPlayer();
  P.dead = true; P.hp = 0; mpOnDeath();
  explode(P.pos.clone().setY(P.pos.y + 1), 0.6);
  toast('Knocked out — respawning in 3 s (no fee in arenas)', 'red');
  setTimeout(() => { P.dead = false; if (AR.cur) arenaSpawn(AR.cur); else { P.hp = maxHp(); P.pos.copy(respawnPoint()); } }, 3000);
};

// ---- per-frame checks (fell off, protection, vehicles) ----
setInterval(() => {
  if (!running || !AR.cur) return;
  if (P.pos.y < AY - 45 && !P.dead) { arenaSpawn(AR.cur); toast('Out of bounds — back to a spawn pad', ''); }
  if (P.mode !== 'foot') exitVehicle(true);
  AR.prot = Math.max(0, AR.prot - 0.25);
  if (AR.field) AR.field.material.opacity = 0.06 + 0.03 * Math.sin(performance.now() * 0.003);
}, 250);
setInterval(renderArenaHud, 1000);

// ---- HUD + panel ----
const arHud = document.createElement('div'); arHud.id = 'arHud'; arHud.className = 'hidden'; $('hud').appendChild(arHud);
function renderArenaHud() {
  if (!AR.cur) { arHud.classList.add('hidden'); return; }
  const sc = AR.scores[AR.cur.id] || {}, me = myId();
  const ps = arenaPlayers(AR.cur.id).map(p => ({ ...p, k: sc[p.id] | 0 })).sort((a, b) => b.k - a.k);
  arHud.classList.remove('hidden');
  arHud.innerHTML = `<div class="ah-t" style="color:${AR.cur.col}">${AR.cur.name.toUpperCase()}</div><div class="ah-s">FREE-FOR-ALL · FIRST TO ${AR.goal} · <b>Y</b> TO LEAVE</div>
    <div class="ah-l">${ps.slice(0, 6).map(p => `<span class="${p.id === me || p.me ? 'me' : ''}"><i style="background:${p.col}"></i>${escH(p.name)} <b>${p.k}</b></span>`).join('')}</div>
    ${ps.length < 2 ? `<div class="ah-s">No rivals yet · <b>P</b> spawns practice drones (${drones.filter(d => d.practice).length}/${PRAC_MAX})</div>` : ''}`;
}
function renderArenaPanel() {
  const on = mpOn();
  $('arenaBody').innerHTML = `<p class="ar-note">${on ? `You're in room <b>${MP.room}</b>. Everyone in the same arena can hit each other — even if the room has PvP off. Knockouts in arenas are free: no medical fee, instant respawn.` : `You're playing solo. Arenas are made for multiplayer clashes (pause menu → MULTIPLAYER), but you can practise here against drones — press <b>P</b> inside.`}</p>
    <div class="ar-grid">${AR.list.map(A => { const ps = arenaPlayers(A.id), sc = AR.scores[A.id] || {}; const lead = ps.map(p => ({ ...p, k: sc[p.id] | 0 })).sort((a, b) => b.k - a.k)[0];
      return `<div class="ar-card ${AR.cur && AR.cur.id === A.id ? 'cur' : ''}" style="--ac:${A.col}"><div class="ar-n">${A.name}</div><div class="ar-m">${{ coliseum: 'Ring walls and a central tower', garden: 'Raised gardens and hedge cover', foundry: 'Pillar maze with sky walkways', orbit: 'A ring track around a deadly drop' }[A.layout]}</div>
      <div class="ar-p">${ps.length ? ps.map(p => `<span><i style="background:${p.col}"></i>${escH(p.name)}</span>`).join('') : '<em>Empty</em>'}</div>
      <div class="ar-f"><span>${lead && lead.k ? `Leader: ${escH(lead.name)} · ${lead.k}/${AR.goal}` : `First to ${AR.goal} knockouts`}</span>${AR.cur && AR.cur.id === A.id ? '<button class="btn" data-arl="1">LEAVE</button>' : `<button class="btn" data-arj="${A.id}">${AR.cur ? 'SWITCH' : 'JOIN'}</button>`}</div></div>`; }).join('')}</div>
    <div class="ar-foot"><span>Winner gets <b>2,500 CR</b> · every knockout <b>150 CR</b></span><button class="btn ghost" id="arClearP">REMOVE PRACTICE DRONES</button></div>`;
  $('arenaBody').querySelectorAll('[data-arj]').forEach(b => b.onclick = () => joinArena(+b.dataset.arj));
  $('arenaBody').querySelectorAll('[data-arl]').forEach(b => b.onclick = () => { leaveArena(); closePanel('arena'); });
  $('arClearP').onclick = () => { const n = drones.filter(d => d.practice).length; for (const d of drones.slice()) if (d.practice) removeDrone(d); toast(n ? `Removed ${n} practice drone${n > 1 ? 's' : ''}` : 'No practice drones out', ''); renderArenaPanel(); };
}
PANELS.push('arena');
const _openPanelA = openPanel;
openPanel = function (id) { _openPanelA(id); if (id === 'arena') renderArenaPanel(); };
$('arenaClose').onclick = () => closePanel('arena');
$('arenaBtn').onclick = () => openPanel('arena');

// ---- practice drones ----
const PRAC_MAX = 10;
function spawnPractice(elite) {
  if (!running || P.dead) return;
  if (IN.active) { toast('Not available indoors', 'red'); return; }
  const n = drones.filter(d => d.practice).length;
  if (n >= PRAC_MAX) { toast(`Practice drone limit reached (${PRAC_MAX}) — destroy some or remove them in the Arena menu (Y)`, 'red'); return; }
  const p = curPos(), fx = Math.sin(camS.yaw), fz = Math.cos(camS.yaw);
  const d = spawnDrone(p.x + fx * 35 + mr(-8, 8), Math.max(p.y + 10, 12), p.z + fz * 35 + mr(-8, 8), { elite: !!elite });
  d.practice = true;
  d.g.traverse(o => { if (o.material && o.material.color && o.isMesh) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(0.4, 1.0, 0.6), 0.45); } });
  toast(`Practice ${elite ? 'elite ' : ''}drone ${n + 1}/${PRAC_MAX} · no bounty or salvage · it can't knock you out`, '');
  AU.zap(700, 0.15, 0.05, 'triangle'); renderArenaHud();
}
function practiceKilled() { const left = drones.filter(d => d.practice).length; toast(`Practice drone down · ${left} left`, ''); renderArenaHud(); }

// ---- keys: Y arena menu (leave when inside), P practice drone (Shift+P elite) ----
addEventListener('keydown', (e) => {
  if (!running || e.repeat) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.code === 'KeyY') { if (paused && $('arena').classList.contains('hidden')) return; if (AR.cur && !paused) { leaveArena(); return; } togglePanel('arena'); }
  else if (e.code === 'KeyP' && !paused) spawnPractice(e.shiftKey);
});
// vehicles can't be called into arenas
const _summonCar = summonCar; summonCar = function () { if (AR.cur) { toast('No vehicles in arenas', 'red'); return; } return _summonCar(); };
const _summonJet = summonJet; summonJet = function () { if (AR.cur) { toast('No vehicles in arenas', 'red'); return; } return _summonJet(); };
// build arenas after the city
const _startGameA = startGame;
startGame = function () { _startGameA(); try { buildArenas(); } catch (e) { console.error('arenas', e); } };
Object.assign(window.__AETH, { __kill: () => killPlayer(), startGame, AR, joinArena, leaveArena, arenaKill, spawnPractice, surfaceBelow, buildArenas });
