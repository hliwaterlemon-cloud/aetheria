// ================= BUILD MODE (C on foot): walls, floors, ramps, blocks, glass, lights =================
// Snap-to-grid building anywhere in the city. Builds are solid, saved per city size, and shared live with
// everyone in your multiplayer room. In Sky Royale, building uses materials from chests and pieces can be shot down.
const PIECES = [
  { id: 'wall', n: 'Wall', key: 'Digit1', cost: 20 }, { id: 'floor', n: 'Floor', key: 'Digit2', cost: 20 },
  { id: 'ramp', n: 'Ramp', key: 'Digit3', cost: 30 }, { id: 'block', n: 'Block', key: 'Digit4', cost: 10 },
  { id: 'glass', n: 'Glass', key: 'Digit5', cost: 30 }, { id: 'light', n: 'Light', key: 'Digit6', cost: 15 },
];
const BMATS = [
  { n: 'Concrete', c: 0xb9bec6, r: 0.85, m: 0.05 }, { n: 'White', c: 0xf2f4f6, r: 0.5, m: 0.05 }, { n: 'Wood', c: 0x9a6a3e, r: 0.8, m: 0 },
  { n: 'Brick', c: 0xa24a36, r: 0.9, m: 0 }, { n: 'Steel', c: 0x6c7a8a, r: 0.3, m: 0.9 }, { n: 'Gold', c: 0xd4a73a, r: 0.25, m: 1 },
  { n: 'Obsidian', c: 0x16181e, r: 0.3, m: 0.4 }, { n: 'Neon Cyan', c: 0x5ee7ff, r: 0.4, m: 0, e: [0.3, 1.6, 2.2] },
  { n: 'Neon Pink', c: 0xff4fd8, r: 0.4, m: 0, e: [2.0, 0.4, 1.6] }, { n: 'Leaf', c: 0x3f8a33, r: 0.9, m: 0 },
];
const BMAT_CACHE = BMATS.map(b => { const mt = new THREE.MeshStandardMaterial({ color: b.c, roughness: b.r, metalness: b.m }); if (b.e) { mt.emissive = new THREE.Color(...b.e); mt.emissiveIntensity = 1; } return mt; });
const BGLASS = new THREE.MeshPhysicalMaterial({ color: 0xbfe9ff, roughness: 0.05, metalness: 0, transmission: 0.6, transparent: true, opacity: 0.35, depthWrite: false });
const BLIGHT = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 3.1, 2.4) });
const BGEO = { box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0) };
const BM = { on: false, sel: 0, mat: 0, rot: 0, ghost: null, gok: false, gspot: null, mine: [], remote: new Map(), seq: 0, latch: false, sentTo: new Set() };
G.builds = isObj(G.builds) ? G.builds : {};
const myBuilds = () => (G.builds[S.city] = Array.isArray(G.builds[S.city]) ? G.builds[S.city] : []);
const BMAX = 500;
// geometry of a piece: list of collider boxes (local AABBs) + a mesh
function pieceBoxes(pc) {
  const { p, x, y, z, r } = pc, q = (r | 0) % 2 === 1, out = [];
  if (p === 'wall' || p === 'glass') out.push(q ? [x - 0.15, y, z - 2, x + 0.15, y + 4, z + 2] : [x - 2, y, z - 0.15, x + 2, y + 4, z + 0.15]);
  else if (p === 'floor') out.push([x - 2, y, z - 2, x + 2, y + 0.3, z + 2]);
  else if (p === 'block') out.push([x - 1, y, z - 1, x + 1, y + 2, z + 1]);
  else if (p === 'light') out.push([x - 0.5, y, z - 0.5, x + 0.5, y + 1, z + 0.5]);
  else if (p === 'ramp') {
    const dir = [[0, 1], [1, 0], [0, -1], [-1, 0]][(r | 0) % 4];
    for (let k = 0; k < 8; k++) {
      const a = -2 + k * 0.5, b = a + 0.5, top = y + (k + 1) * 0.5;
      if (dir[1] === 1) out.push([x - 2, y, z + a, x + 2, top, z + b]); else if (dir[1] === -1) out.push([x - 2, y, z - b, x + 2, top, z - a]);
      else if (dir[0] === 1) out.push([x + a, y, z - 2, x + b, top, z + 2]); else out.push([x - b, y, z - 2, x - a, top, z + 2]);
    }
  }
  return out;
}
function pieceMesh(pc, ghost) {
  const g = new THREE.Group(), { p, x, y, z, r } = pc;
  const mat = ghost ? null : p === 'glass' ? BGLASS : p === 'light' ? BLIGHT : BMAT_CACHE[pc.m | 0] || BMAT_CACHE[0];
  const add = (w, h, d, px, py, pz, rx = 0) => { const m = new THREE.Mesh(BGEO.box, mat || ghostMat); m.scale.set(w, h, d); m.position.set(px, py, pz); m.rotation.x = rx; m.castShadow = !ghost && p !== 'glass'; m.receiveShadow = !ghost; g.add(m); return m; };
  if (p === 'ramp') {
    const len = Math.hypot(4, 4), s = new THREE.Group(); s.position.set(x, y, z); s.rotation.y = [0, Math.PI / 2, Math.PI, -Math.PI / 2][(r | 0) % 4];
    const m = new THREE.Mesh(BGEO.box, mat || ghostMat); m.scale.set(4, 0.3, len); m.position.set(0, 2 - 0.15, 0); m.rotation.x = -Math.PI / 4; m.castShadow = !ghost; m.receiveShadow = !ghost; s.add(m); g.add(s);
  } else {
    for (const b of pieceBoxes(pc)) add(b[3] - b[0], b[4] - b[1], b[5] - b[2], (b[0] + b[3]) / 2, b[1], (b[2] + b[5]) / 2);
    if (p === 'light' && !ghost) { const l = new THREE.PointLight(0xffe2b0, 2.2, 22, 2); l.position.set(x, y + 1.2, z); g.add(l); }
  }
  scene.add(g); return g;
}
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x5eff9a, transparent: true, opacity: 0.35, depthWrite: false });
const arrowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.6, 0.6) });
function placePiece(pc, owner, royale) {
  const boxes = pieceBoxes(pc), cols = boxes.map(b => { addRuntimeCol(b[0], b[1], b[2], b[3], b[4], b[5]); return COLS.length - 1; });
  const rec = { pc, owner, royale: !!royale, cols, g: pieceMesh(pc), hp: 150 };
  return rec;
}
function unplace(rec) {
  for (const k of rec.cols) COLS[k] = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9];
  scene.remove(rec.g); rec.g.traverse(o => { if (o.isPointLight) o.dispose(); });
}
const keyOf = (pc) => `${pc.p}:${pc.x}:${pc.y}:${pc.z}:${pc.r | 0}`;
// ghost / aim
function ghostSpotBM() {
  const chest = P.pos.clone().setY(P.pos.y + 1.4); const dir = tmpV2.subVectors(aimPoint, chest); let d = dir.length();
  const pt = chest.clone().addScaledVector(dir.normalize(), Math.min(d, 9));
  const p = PIECES[BM.sel].id, g = p === 'block' ? 2 : p === 'light' ? 1 : 4;
  const face = ((Math.round(camS.yaw / (Math.PI / 2)) % 4) + 4) % 4, rot = (face + BM.rot) % 4;
  let x = Math.floor(pt.x / g) * g + g / 2, z = Math.floor(pt.z / g) * g + g / 2;
  if (p === 'wall' || p === 'glass') { // walls sit on grid lines facing you
    const q = rot % 2 === 1;
    if (q) { x = Math.round(pt.x / 4) * 4; z = Math.floor(pt.z / 4) * 4 + 2; } else { z = Math.round(pt.z / 4) * 4; x = Math.floor(pt.x / 4) * 4 + 2; }
  }
  const y = Math.max(0, Math.round(surfaceBelow(x, pt.y + 1.2, z) * 2) / 2);
  return { p, x, y, z, r: rot, m: BM.mat };
}
function canPlace(pc) {
  if (Math.abs(pc.x) > LAND - 5 || Math.abs(pc.z) > LAND - 5 || pc.y > 900) return false;
  if (IN.active || AR.cur) return false;
  // don't trap yourself
  for (const b of pieceBoxes(pc)) { if (P.pos.x + 0.4 > b[0] && P.pos.x - 0.4 < b[3] && P.pos.z + 0.4 > b[2] && P.pos.z - 0.4 < b[5] && P.pos.y + 1.7 > b[1] && P.pos.y < b[4] - 0.1) return false; }
  const k = keyOf(pc); if (BM.mine.some(r => keyOf(r.pc) === k)) return false;
  return true;
}
function updateGhost() {
  if (!BM.on) { if (BM.ghost) { scene.remove(BM.ghost); BM.ghost = null; } return; }
  const pc = ghostSpotBM(), k = keyOf(pc) + ':' + BM.sel;
  if (BM.ghostKey !== k) {
    if (BM.ghost) scene.remove(BM.ghost); BM.ghost = pieceMesh(pc, true); BM.ghostKey = k;
    if (pc.p === 'ramp' || pc.p === 'wall' || pc.p === 'glass') {
      const ar = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 4), arrowMat); ar.rotation.x = Math.PI / 2;
      const hold = new THREE.Group(); hold.add(ar); hold.position.set(pc.x, pc.y + (pc.p === 'ramp' ? 2.6 : 4.6), pc.z); hold.rotation.y = [0, Math.PI / 2, Math.PI, -Math.PI / 2][pc.r % 4];
      if (pc.p !== 'ramp') { hold.rotation.y += 0; }
      BM.ghost.add(hold);
    }
    renderBuildHud();
  }
  BM.gspot = pc; BM.gok = canPlace(pc);
  ghostMat.color.set(BM.gok ? 0x5eff9a : 0xff5a76);
}
function buildCost() { return RY.on ? 10 : PIECES[BM.sel].cost; }
function doPlace() {
  const pc = BM.gspot; if (!pc || !BM.gok) { AU.zap(160, 0.08, 0.05, 'square'); return; }
  if (RY.on) { if (RY.mats < 10) { toast('Out of build materials — open chests', 'red'); return; } RY.mats -= 10; }
  else { if (myBuilds().length >= BMAX) { toast(`Build limit reached (${BMAX} pieces) — remove some first`, 'red'); return; } if (G.credits < buildCost()) { toast(`Need ${buildCost()} CR`, 'red'); return; } G.credits -= buildCost(); }
  const clean = { p: pc.p, x: pc.x, y: pc.y, z: pc.z, r: pc.r | 0, m: pc.m | 0 };
  const rec = placePiece(clean, myId(), RY.on); BM.mine.push(rec);
  if (!RY.on) { myBuilds().push(clean); saveGame(); }
  if (mpOn()) send({ t: 'bld', id: myId(), o: 'add', pc: clean, ry: RY.on ? RY.id : 0 });
  AU.zap(700, 0.05, 0.05, 'triangle'); emit(new THREE.Vector3(pc.x, pc.y + 1, pc.z), 10, COL.cyan, 6, 0.3, 1, 2);
  if (RY.on) renderRoyaleHud(); renderBuildHud();
}
function doRemove() {
  // remove the closest own piece along the aim ray
  const o = camera.position, d = camera.getWorldDirection(new THREE.Vector3()); let best = null, bt = 14 + camS.dist;
  for (const rec of BM.mine) for (const b of pieceBoxes(rec.pc)) { const t = rayBox(o, d, b); if (t !== null && t < bt) { bt = t; best = rec; } }
  if (!best) { toast('Aim at one of your pieces to remove it', ''); return; }
  removeMine(best, true);
}
function removeMine(rec, refund) {
  unplace(rec); BM.mine.splice(BM.mine.indexOf(rec), 1);
  if (!rec.royale) { const L = myBuilds(), k = keyOf(rec.pc), i = L.findIndex(q => keyOf(q) === k); if (i >= 0) L.splice(i, 1); if (refund) { const pce = PIECES.find(x => x.id === rec.pc.p); G.credits += pce ? pce.cost : 0; } saveGame(); }
  else if (refund) RY.mats += 5;
  if (mpOn()) send({ t: 'bld', id: myId(), o: 'del', k: keyOf(rec.pc) });
  AU.zap(300, 0.06, 0.05, 'square'); renderBuildHud();
}
function rayBox(o, d, b) {
  let tmin = 0, tmax = 1e9;
  for (const [oi, di, lo, hi] of [[o.x, d.x, b[0], b[3]], [o.y, d.y, b[1], b[4]], [o.z, d.z, b[2], b[5]]]) {
    if (Math.abs(di) < 1e-9) { if (oi < lo || oi > hi) return null; continue; }
    let t1 = (lo - oi) / di, t2 = (hi - oi) / di; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return null;
  }
  return tmin;
}
// royale: bots shoot through cover by destroying it
function bmDamageAlong(a, b, dmg) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length(); d.normalize(); let best = null, bt = L;
  const all = [...BM.mine, ...[].concat(...[...BM.remote.values()])];
  for (const rec of all) { if (!rec.royale) continue; for (const bx of pieceBoxes(rec.pc)) { const t = rayBox(a, d, bx); if (t !== null && t < bt) { bt = t; best = rec; } } }
  if (!best) return;
  best.hp -= dmg; emit(a.clone().addScaledVector(d, bt), 6, COL.spark, 6, 0.3, 1, 2);
  if (best.hp <= 0) { if (best.owner === myId()) removeMine(best, false); else { unplace(best); const L2 = BM.remote.get(best.owner); if (L2) L2.splice(L2.indexOf(best), 1); } explode(a.clone().addScaledVector(d, bt), 0.3); }
}
function bmClearRoyale() { for (const rec of BM.mine.slice()) if (rec.royale) { unplace(rec); BM.mine.splice(BM.mine.indexOf(rec), 1); } for (const L of BM.remote.values()) for (const rec of L.slice()) if (rec.royale) { unplace(rec); L.splice(L.indexOf(rec), 1); } }
// load saved builds for this city
function loadBuilds() { for (const rec of BM.mine.slice()) unplace(rec); BM.mine = []; for (const pc of myBuilds()) BM.mine.push(placePiece(pc, myId(), false)); }
// HUD + toggling
const bmHud = document.createElement('div'); bmHud.id = 'bmHud'; bmHud.className = 'hidden'; $('hud').appendChild(bmHud);
function renderBuildHud() {
  if (!BM.on) { bmHud.classList.add('hidden'); return; }
  bmHud.innerHTML = `<div class="bm-t">BUILD MODE <small>${RY.on ? `${RY.mats} materials · 10 per piece` : `${G.credits.toLocaleString()} CR · ${myBuilds().length}/${BMAX} pieces`}</small></div>
  <div class="bm-row">${PIECES.map((p, i) => `<div class="bm-p ${i === BM.sel ? 'on' : ''}"><kbd>${i + 1}</kbd><b>${p.n}</b><small>${RY.on ? 10 : p.cost}${RY.on ? '' : ' CR'}</small></div>`).join('')}</div>
  <div class="bm-k">${['wall', 'glass', 'ramp'].includes(PIECES[BM.sel].id) ? `Faces where you look · <b>R</b> turns it (now ${['straight', 'right', 'back', 'left'][BM.rot]}) · ` : 'No turning needed for this piece · '}Click place · Right-click remove · [ ] material: <b style="color:#${BMATS[BM.mat].c.toString(16).padStart(6, '0')}">${BMATS[BM.mat].n}</b> · C or Delete exit</div>`;
  bmHud.classList.remove('hidden');
}
function setBuild(on) {
  if (on && (P.mode !== 'foot' || IN.active || AR.cur || P.dead)) { toast(AR.cur ? 'No building in arenas' : IN.active ? 'No building indoors' : 'Build mode works on foot', 'red'); return; }
  BM.on = on; BM.ghostKey = null; if (!on) updateGhost(); renderBuildHud();
  if (on) toast('Build mode: click to place, right-click to remove, 1–6 choose a piece', '');
}
addEventListener('keydown', (e) => {
  if (!running || paused) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.code === 'KeyC' && P.mode === 'foot' && !e.repeat) { e.stopImmediatePropagation(); setBuild(!BM.on); return; }
  if (!BM.on) return;
  const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  const i = PIECES.findIndex(p => p.key === e.code); if (i >= 0) { stop(); BM.sel = i; BM.ghostKey = null; renderBuildHud(); return; }
  if (e.code === 'KeyR') { stop(); BM.rot = (BM.rot + 1) % 4; BM.ghostKey = null; renderBuildHud(); AU.zap(900, 0.04, 0.04, 'triangle'); return; }
  if (e.code === 'BracketRight' || e.code === 'BracketLeft') { stop(); BM.mat = (BM.mat + (e.code === 'BracketRight' ? 1 : BMATS.length - 1)) % BMATS.length; renderBuildHud(); return; }
  if (e.code === 'Escape' || e.code === 'Delete') { stop(); setBuild(false); }
}, true);
renderer.domElement.addEventListener('mousedown', (e) => {
  if (!BM.on || !running || paused || !document.pointerLockElement) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (e.button === 0) doPlace(); else if (e.button === 2) doRemove();
}, true);
const _updateFiringBM = updateFiring;
updateFiring = function (dt) {
  if (BM.on && (P.mode !== 'foot' || P.dead || IN.active || AR.cur)) setBuild(false);
  updateGhost();
  if (BM.on) { if (mouseDown && TOUCH.on) { if (!BM.latch) { BM.latch = true; doPlace(); } } else BM.latch = false; if (!TOUCH.on) mouseDown = false; return; }
  return _updateFiringBM(dt);
};
// multiplayer: share builds
const _onMsgBM = onMsg;
onMsg = function (m, c) {
  if (m && (m.t === 'bld' || m.t === 'blds')) {
    if (MP.role === 'host' && c) { m.id = c.peer; send(m, c.peer); }
    if (m.id === myId()) return;
    const L = BM.remote.get(m.id) || []; BM.remote.set(m.id, L);
    const ok = (pc) => isObj(pc) && PIECES.some(x => x.id === pc.p) && [pc.x, pc.y, pc.z].every(Number.isFinite) && Math.abs(pc.x) < 20000 && Math.abs(pc.z) < 20000 && pc.y >= -5 && pc.y < 2000;
    if (m.t === 'blds' && Array.isArray(m.list)) { for (const rec of L.splice(0)) unplace(rec); for (const pc of m.list.slice(0, BMAX)) if (ok(pc)) L.push(placePiece({ p: pc.p, x: +pc.x, y: +pc.y, z: +pc.z, r: pc.r | 0, m: clamp(pc.m | 0, 0, BMATS.length - 1) }, m.id, false)); }
    if (m.t === 'bld' && m.o === 'add' && ok(m.pc) && L.length < BMAX + 100) L.push(placePiece({ p: m.pc.p, x: +m.pc.x, y: +m.pc.y, z: +m.pc.z, r: m.pc.r | 0, m: clamp(m.pc.m | 0, 0, BMATS.length - 1) }, m.id, !!m.ry));
    if (m.t === 'bld' && m.o === 'del') { const i = L.findIndex(r => keyOf(r.pc) === m.k); if (i >= 0) { unplace(L[i]); L.splice(i, 1); } }
    return;
  }
  return _onMsgBM(m, c);
};
setInterval(() => { // send my builds to anyone new in the room
  if (!mpOn() || !running) return;
  let fresh = false; for (const id of MP.players.keys()) if (!BM.sentTo.has(id)) { BM.sentTo.add(id); fresh = true; }
  if (fresh && myBuilds().length) send({ t: 'blds', id: myId(), list: myBuilds() });
}, 2000);
const _dropPlayerBM = dropPlayer;
dropPlayer = function (id) { const L = BM.remote.get(id); if (L) { for (const rec of L) unplace(rec); BM.remote.delete(id); } BM.sentTo.delete(id); return _dropPlayerBM(id); };
const _startGameBM = startGame;
startGame = function () { _startGameBM(); try { loadBuilds(); } catch (e) { console.error('builds', e); } };
KB.KeyC = ['ability', { f: 'Build', j: 'Down' }, { f: 'Build mode: place walls, floors, ramps, blocks, glass and lights anywhere (1–6 choose, R rotate, [ ] material).', j: 'Fly the hover jet downward.' }, 'fj'];
Object.assign(window.__AETH, { startGame, BM, setBuild, doPlace, doRemove, PIECES, loadBuilds, bmDamageAlong });
