// ================= CREATOR: home decorating + course builder (shareable codes) =================
G.decor = Array.isArray(G.decor) ? G.decor.filter(d => d && typeof d.t === 'string').slice(0, 80) : [];
G.courses = Array.isArray(G.courses) ? G.courses.filter(c => c && Array.isArray(c.p)).slice(0, 30) : [];

// ---------------- decorations ----------------
const DECO = [
  { id: 'plant', n: 'Potted Plant', cr: 300 }, { id: 'palm', n: 'Tall Palm', cr: 600 }, { id: 'lamp', n: 'Floor Lamp', cr: 400 },
  { id: 'chair', n: 'Lounge Chair', cr: 700 }, { id: 'bean', n: 'Beanbag', cr: 350 }, { id: 'rug', n: 'Round Rug', cr: 250 },
  { id: 'table', n: 'Coffee Table', cr: 450 }, { id: 'shelf', n: 'Bookshelf', cr: 650 }, { id: 'tv', n: 'Big Screen', cr: 1500 },
  { id: 'gaming', n: 'Gaming Setup', cr: 3500 }, { id: 'aqua', n: 'Aquarium', cr: 2800 }, { id: 'statue', n: 'Sculpture', cr: 2200 },
  { id: 'neon', n: 'Neon Sign', cr: 1200 }, { id: 'piano', n: 'Grand Piano', cr: 9000 }, { id: 'arcade', n: 'Arcade Cabinet', cr: 4000 },
  { id: 'globe', n: 'Holo Globe', cr: 6000 }, { id: 'trophy', n: 'Trophy Case', cr: 2500 }, { id: 'sofa', n: 'Corner Sofa', cr: 1800 },
];
function buildDeco(t, col) {
  const g = new THREE.Group(), M = (c, r = 0.6, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), Gl = (r, gg, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gg, b) });
  const B = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(IG.box, mat); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const Cy = (r, h, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(IG.cyl, mat); m.scale.set(r * 2, h, r * 2); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const Sp = (r, mat, x = 0, y = 0, z = 0, sy = 1) => { const m = new THREE.Mesh(IG.sph, mat); m.scale.set(r * 2, r * 2 * sy, r * 2); m.position.set(x, y - r * sy, z); g.add(m); return m; };
  let size = [0.8, 0.8];
  switch (t) {
    case 'plant': Cy(0.3, 0.5, M(0xd9d4cc)); Sp(0.45, M(0x2f6b2a, 0.9), 0, 1.25, 0, 1.2); size = [0.7, 0.7]; break;
    case 'palm': Cy(0.3, 0.45, M(0xd9d4cc)); Cy(0.07, 1.9, M(0x6b4a32), 0, 0.4); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; const l = B(1.1, 0.04, 0.28, M(0x3f8a33, 0.9), Math.cos(a) * 0.45, 2.2, Math.sin(a) * 0.45); l.rotation.y = -a; l.rotation.z = -0.35; } size = [0.7, 0.7]; break;
    case 'lamp': Cy(0.2, 0.04, M(0x2a2a2e)); Cy(0.025, 1.6, M(0x2a2a2e)); Sp(0.22, Gl(3, 2.4, 1.4), 0, 1.85); size = [0.5, 0.5]; break;
    case 'chair': B(0.8, 0.4, 0.8, M(col || 0x5a7a6a)); B(0.8, 0.5, 0.15, M(col || 0x5a7a6a), 0, 0.4, -0.33); B(0.12, 0.25, 0.8, M(col || 0x5a7a6a), -0.4, 0.4); B(0.12, 0.25, 0.8, M(col || 0x5a7a6a), 0.4, 0.4); break;
    case 'bean': Sp(0.5, M(col || 0xc23a54, 0.95), 0, 0.6, 0, 0.6); break;
    case 'rug': Cy(1.1, 0.015, M(col || 0x7a3a3a, 0.95)); Cy(0.8, 0.02, M(0xd8c8a8, 0.95)); size = [0, 0]; break;
    case 'table': B(1.2, 0.06, 0.7, M(0x3a2a20, 0.4), 0, 0.38); for (const [x, z] of [[-0.5, -0.28], [0.5, -0.28], [-0.5, 0.28], [0.5, 0.28]]) B(0.05, 0.38, 0.05, M(0x2a2a2e), x, 0, z); size = [1.2, 0.7]; break;
    case 'shelf': B(1.4, 2.0, 0.4, M(0x4a3424)); for (let q = 0; q < 4; q++) B(1.3, 0.3, 0.35, M(new THREE.Color().setHSL(Math.random(), 0.5, 0.45).getHex()), 0, 0.25 + q * 0.45); size = [1.4, 0.4]; break;
    case 'tv': B(0.12, 0.6, 0.12, M(0x2a2a2e)); B(2.4, 1.35, 0.06, M(0x0a0c10, 0.2, 0.6), 0, 0.6); B(2.3, 1.25, 0.02, Gl(0.6, 1.0, 2.2), 0, 0.65, 0.035); size = [2.4, 0.3]; break;
    case 'gaming': B(1.6, 0.05, 0.75, M(0x15181c, 0.3), 0, 0.74); B(0.06, 0.74, 0.7, M(0x15181c), -0.75); B(0.06, 0.74, 0.7, M(0x15181c), 0.75); for (const x of [-0.45, 0.45]) { B(0.6, 0.38, 0.03, M(0x0a0c10), x, 0.95, -0.2); B(0.56, 0.34, 0.01, Gl(0.4, 1.4, 3), x, 0.97, -0.18); } B(0.35, 0.5, 0.45, M(0x15181c), 0.95, 0, 0); B(0.02, 0.4, 0.4, Gl(3, 0.6, 2.6), 0.77, 0.05, 0); B(0.6, 0.5, 0.6, M(0xc23a54), 0, 0, 0.75); B(0.6, 0.7, 0.1, M(0xc23a54), 0, 0.5, 1.02); size = [1.8, 1.6]; break;
    case 'aqua': B(1.6, 0.6, 0.6, M(0x2a2a2e)); const w = B(1.55, 0.9, 0.55, new THREE.MeshStandardMaterial({ color: 0x3fa8e0, transparent: true, opacity: 0.45, roughness: 0.05 }), 0, 0.6); w.castShadow = false; for (let k = 0; k < 5; k++) Sp(0.05, Gl(3, 1.5 + Math.random(), 0.4), mr(-0.6, 0.6), 0.8 + Math.random() * 0.5, mr(-0.15, 0.15), 0.6); B(1.5, 0.02, 0.5, Gl(0.4, 1.8, 2.6), 0, 1.48); size = [1.6, 0.6]; break;
    case 'statue': Cy(0.35, 0.9, M(0xeeeeee, 0.3)); Sp(0.3, M(0xd4a73a, 0.2, 1), 0, 1.6); const tor = new THREE.Mesh(new THREE.TorusKnotGeometry(0.25, 0.07, 64, 8), M(0xd4a73a, 0.2, 1)); tor.position.y = 1.25; g.add(tor); size = [0.7, 0.7]; break;
    case 'neon': B(1.6, 0.6, 0.06, M(0x0a0c10), 0, 1.4); B(1.4, 0.08, 0.02, Gl(3.4, 0.6, 2.6), 0, 1.7, 0.04); B(1.4, 0.08, 0.02, Gl(0.4, 2.6, 3.4), 0, 1.5, 0.04); B(0.08, 0.4, 0.02, Gl(3.2, 2.4, 0.6), -0.6, 1.45, 0.04); size = [1.6, 0.2]; break;
    case 'piano': B(1.5, 0.3, 1.9, M(0x0a0a0c, 0.15, 0.3), 0, 0.7); for (const [x, z] of [[-0.6, -0.8], [0.6, -0.8], [0, 0.8]]) Cy(0.05, 0.7, M(0x0a0a0c), x, 0, z); B(1.4, 0.06, 0.25, M(0xf6f6f2), 0, 0.82, -1.0); B(1.3, 0.8, 0.04, M(0x0a0a0c, 0.15, 0.3), 0, 1.0, 0.3).rotation.x = -0.5; size = [1.6, 2.2]; break;
    case 'arcade': B(0.75, 1.8, 0.75, M(col || 0x6b4fa0, 0.4)); B(0.6, 0.45, 0.02, Gl(0.6, 2.4, 3), 0, 1.15, 0.38); B(0.7, 0.12, 0.3, M(0x15181c), 0, 0.95, 0.45); B(0.7, 0.2, 0.02, Gl(3, 2.2, 0.5), 0, 1.65, 0.38); size = [0.8, 0.9]; break;
    case 'globe': Cy(0.3, 0.7, M(0x2a2a2e, 0.3, 0.6)); Sp(0.45, Gl(0.4, 1.6, 2.8), 0, 1.6); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.02, 8, 48), Gl(3, 2.4, 0.8)); ring.position.y = 1.15; ring.rotation.x = 1.2; g.add(ring); size = [0.7, 0.7]; break;
    case 'trophy': B(1.0, 1.9, 0.45, new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.25 })); for (let q = 0; q < 3; q++) { Cy(0.08, 0.25, M(0xd4a73a, 0.2, 1), -0.25 + q * 0.25, 0.3 + q * 0.5); } B(0.98, 0.04, 0.43, Gl(3, 2.5, 1.5), 0, 1.86); size = [1.0, 0.5]; break;
    case 'sofa': B(2.4, 0.42, 0.9, M(col || 0x3d5a7a)); B(2.4, 0.5, 0.18, M(col || 0x3d5a7a), 0, 0.42, -0.36); B(0.9, 0.42, 1.6, M(col || 0x3d5a7a), 0.75, 0, 1.2); size = [2.4, 2.4]; break;
  }
  g.userData.size = size; return g;
}
const _decorateHomeD = decorateHome;
decorateHome = function (K) {
  _decorateHomeD(K);
  IN.decoMeshes = [];
  for (const d of G.decor) placeDecoMesh(d);
};
function placeDecoMesh(d) {
  const g = buildDeco(d.t, d.c); g.position.set(IN.O.x + d.x, 0, IN.O.z + d.z); g.rotation.y = d.r || 0; IN.group.add(g); IN.decoMeshes.push({ d, g });
  const [w, dd] = g.userData.size; if (w > 0) { const q = Math.abs(Math.sin(d.r || 0)) > 0.5, sx = q ? dd : w, sz = q ? w : dd; d._col = [IN.O.x + d.x - sx / 2, 0, IN.O.z + d.z - sz / 2, IN.O.x + d.x + sx / 2, 1.6, IN.O.z + d.z + sz / 2]; IN.cols.push(d._col); }
}
const DC = { on: false, sel: 'plant', ghost: null, rot: 0 };
const atHome = () => IN.active && G.home && IN.door && IN.door.bid === G.home.bid && IN.floor === G.home.floor;
function startDecorate() {
  if (!atHome()) { toast('Go to your home first (pause menu → GO HOME), then open the Creator', 'red'); return; }
  closePanel('hub'); DC.on = true; DC.rot = 0; makeGhost(); renderCrHud();
}
function stopDecorate() { DC.on = false; if (DC.ghost) { IN.group && IN.group.remove(DC.ghost); DC.ghost = null; } renderCrHud(); }
function makeGhost() { if (DC.ghost && DC.ghost.parent) DC.ghost.parent.remove(DC.ghost); DC.ghost = buildDeco(DC.sel); DC.ghost.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.5; o.material.depthWrite = false; } o.castShadow = false; }); IN.group.add(DC.ghost); }
function ghostSpot() { const fx = Math.sin(camS.yaw), fz = Math.cos(camS.yaw); const x = Math.round((P.pos.x + fx * 2.6 - IN.O.x) * 4) / 4, z = Math.round((P.pos.z + fz * 2.6 - IN.O.z) * 4) / 4; return { x: clamp(x, -IN.W / 2 + 0.8, IN.W / 2 - 0.8), z: clamp(z, -IN.D / 2 + 0.8, IN.D / 2 - 0.8) }; }
setInterval(() => {
  if (!DC.on) return; if (!atHome()) { stopDecorate(); return; }
  const s = ghostSpot(); if (DC.ghost) { DC.ghost.position.set(IN.O.x + s.x, 0, IN.O.z + s.z); DC.ghost.rotation.y = DC.rot; }
}, 40);
function placeDeco() {
  const it = DECO.find(d => d.id === DC.sel); if (G.credits < it.cr) { toast(`${it.n} costs ${it.cr.toLocaleString()} CR`, 'red'); return; }
  if (G.decor.length >= 80) { toast('Your home is full (80 items)', 'red'); return; }
  const s = ghostSpot(); const d = { t: DC.sel, x: s.x, z: s.z, r: DC.rot }; G.credits -= it.cr; G.decor.push(d); placeDecoMesh(d); saveGame(); AU.zap(900, 0.08, 0.05, 'triangle'); toast(`Placed ${it.n} · −${it.cr.toLocaleString()} CR`, '');
}
function removeNearestDeco() {
  const s = ghostSpot(); let best = -1, bd = 2.5; IN.decoMeshes.forEach((m, i) => { const dd = Math.hypot(m.d.x - s.x, m.d.z - s.z); if (dd < bd) { bd = dd; best = i; } });
  if (best < 0) { toast('Point at an item to remove it', ''); return; }
  const m = IN.decoMeshes[best]; IN.group.remove(m.g); const ci = IN.cols.indexOf(m.d._col); if (ci >= 0) IN.cols.splice(ci, 1); IN.decoMeshes.splice(best, 1); const gi = G.decor.indexOf(m.d); if (gi >= 0) G.decor.splice(gi, 1);
  const it = DECO.find(x => x.id === m.d.t); const back = Math.round((it ? it.cr : 0) * 0.5); G.credits += back; saveGame(); toast(`Removed · refunded ${back.toLocaleString()} CR`, '');
}

// ---------------- course builder ----------------
const CB = { mode: null, pts: [], course: null, idx: 0, t0: 0, rings: [], name: '' };
const ringGeo = new THREE.TorusGeometry(5, 0.35, 10, 48);
function clearRings() { for (const r of CB.rings) { scene.remove(r); r.material.dispose(); } CB.rings = []; }
function drawRings(pts, active = -1) {
  clearRings();
  pts.forEach((p, i) => { const col = i === active ? new THREE.Color(3.2, 2.4, 0.6) : i === pts.length - 1 ? new THREE.Color(0.6, 3.2, 1.0) : new THREE.Color(0.4, 2.2, 3.2); const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: i < active ? 0.12 : 0.85 })); m.position.set(p[0], p[1], p[2]); m.rotation.y = p[3] || 0; scene.add(m); CB.rings.push(m); });
}
function startBuild() {
  if (IN.active || AR.cur) { toast('Build courses outside, in the city', 'red'); return; }
  closePanel('hub'); stopRace(true); CB.mode = 'build'; CB.pts = []; drawRings([]); renderCrHud();
  toast('Course builder: drive, fly or run the route and press Enter to drop each checkpoint. Backspace removes the last. O to save.', 'gold');
}
function dropPoint() { const c = curPos(); const yaw = P.mode === 'foot' ? camS.yaw : P.veh.yaw; if (CB.pts.length >= 60) { toast('Max 60 checkpoints', 'red'); return; } CB.pts.push([Math.round(c.x * 10) / 10, Math.round((c.y + 2.5) * 10) / 10, Math.round(c.z * 10) / 10, Math.round(yaw * 100) / 100]); drawRings(CB.pts); AU.zap(1100, 0.06, 0.05); renderCrHud(); }
function saveCourse(name) {
  if (CB.pts.length < 2) { toast('A course needs at least 2 checkpoints', 'red'); return false; }
  const c = { name: (name || `Course ${G.courses.length + 1}`).replace(/[<>&"`]/g, '').slice(0, 30), city: S.city, p: CB.pts.slice(), best: 0, by: MP.name || 'You', own: true };
  G.courses.push(c); CB.mode = null; clearRings(); saveGame(); renderCrHud(); toast(`Saved “${c.name}” — share its code from the Creator tab`, 'gold'); return true;
}
const courseCode = (c) => 'AC1-' + btoa(unescape(encodeURIComponent(JSON.stringify({ n: c.name, c: c.city, b: c.by, p: c.p })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function readCourse(code) {
  try { const s = String(code).trim().replace(/^AC1-/, '').replace(/-/g, '+').replace(/_/g, '/'); const o = JSON.parse(decodeURIComponent(escape(atob(s + '==='.slice((s.length + 3) % 4))))); if (!Array.isArray(o.p) || o.p.length < 2 || o.p.length > 60) return null;
    return { name: String(o.n || 'Shared course').replace(/[<>&"`]/g, '').slice(0, 30), city: CITY_SIZES[o.c] ? o.c : S.city, by: String(o.b || 'Someone').slice(0, 20), p: o.p.map(q => [+q[0] || 0, +q[1] || 0, +q[2] || 0, +q[3] || 0]), best: 0 }; } catch (e) { return null; }
}
function playCourse(c) {
  if (c.city !== S.city) { toast(`This course was built in the ${c.city.toUpperCase()} city size — switch city size on the title screen`, 'red'); return; }
  if (IN.active || AR.cur) { toast('Courses run outside in the city', 'red'); return; }
  closePanel('hub'); CB.mode = 'ready'; CB.course = c; CB.idx = 0; drawRings(c.p, 0); renderCrHud();
  toast(`${c.name}: go through the gold ring to start the clock`, 'gold');
}
function stopRace(quiet) { if (CB.mode === 'ready' || CB.mode === 'race') { CB.mode = null; clearRings(); if (!quiet) toast('Course cancelled', ''); renderCrHud(); } }
setInterval(() => {
  if (!running || paused || !(CB.mode === 'ready' || CB.mode === 'race')) return;
  const c = curPos(), p = CB.course.p[CB.idx];
  if (Math.hypot(c.x - p[0], (c.y + 1) - p[1], c.z - p[2]) < 6.5) {
    if (CB.mode === 'ready') { CB.mode = 'race'; CB.t0 = performance.now(); toast('GO!', 'gold'); }
    CB.idx++; AU.chime(900 + CB.idx * 40, 1300 + CB.idx * 40);
    if (CB.idx >= CB.course.p.length) {
      const t = (performance.now() - CB.t0) / 1000, c2 = CB.course, pb = !c2.best || t < c2.best;
      const reward = Math.round((80 + c2.p.length * 15) * (pb ? 2 : 1)); if (pb) c2.best = Math.round(t * 100) / 100;
      earn(reward, '', 'gold', `FINISH · ${c2.name} · ${t.toFixed(2)} s${pb ? ' · NEW BEST!' : ` (best ${c2.best} s)`} · +${reward} CR`); seasonXP(80);
      CB.mode = null; clearRings(); saveGame(); renderCrHud(); return;
    }
    drawRings(CB.course.p, CB.idx);
  }
  renderCrHud();
}, 50);
const crHud = document.createElement('div'); crHud.id = 'crHud'; crHud.className = 'hidden'; $('hud').appendChild(crHud);
function renderCrHud() {
  let h = '';
  if (DC.on) { const it = DECO.find(d => d.id === DC.sel); h = `<b>DECORATING</b><span>${it.n} · ${it.cr.toLocaleString()} CR</span><small>[ ] change item · R rotate · Enter place · Backspace remove · Delete done (or Pause → Stop decorating)</small>`; }
  else if (CB.mode === 'build') h = `<b>COURSE BUILDER</b><span>${CB.pts.length} checkpoint${CB.pts.length === 1 ? '' : 's'}</span><small>Enter drop checkpoint · Backspace undo · O save · Delete discard (or Pause → Save / Discard)</small>`;
  else if (CB.mode === 'ready' || CB.mode === 'race') h = `<b>${escH(CB.course.name)}</b><span>${CB.mode === 'race' ? ((performance.now() - CB.t0) / 1000).toFixed(2) + ' s' : 'Go through the gold ring'} · ${CB.idx}/${CB.course.p.length}</span><small>${CB.course.best ? `Best ${CB.course.best} s · ` : ''}Delete cancel (or Pause → Cancel race)</small>`;
  crHud.innerHTML = h; crHud.classList.toggle('hidden', !h);
}
addEventListener('keydown', (e) => {
  if (!running || paused) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (DC.on) {
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.code === 'BracketRight' || e.code === 'BracketLeft') { stop(); const i = DECO.findIndex(d => d.id === DC.sel); DC.sel = DECO[(i + (e.code === 'BracketRight' ? 1 : DECO.length - 1)) % DECO.length].id; makeGhost(); renderCrHud(); }
    else if (e.code === 'KeyR') { stop(); DC.rot = (DC.rot + Math.PI / 2) % TAU; }
    else if (e.code === 'Enter') { stop(); placeDeco(); }
    else if (e.code === 'Backspace') { stop(); removeNearestDeco(); }
    else if (e.code === 'Delete') { stop(); stopDecorate(); }
    return;
  }
  if (CB.mode === 'build') {
    if (e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); dropPoint(); }
    else if (e.code === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); CB.pts.pop(); drawRings(CB.pts); renderCrHud(); }
    else if (e.code === 'Delete') { e.preventDefault(); e.stopImmediatePropagation(); CB.mode = null; clearRings(); renderCrHud(); toast('Course discarded', ''); }
    else if (e.code === 'KeyO') { e.preventDefault(); e.stopImmediatePropagation(); HUB.tab = 'create'; openPanel('hub'); }
    return;
  }
  if ((CB.mode === 'ready' || CB.mode === 'race') && e.code === 'Delete') { e.preventDefault(); e.stopImmediatePropagation(); stopRace(); }
}, true);

// ---------------- Creator tab (inside the Hub) ----------------
function renderCreatorTab() {
  const home = atHome();
  return `<div class="cr-grid"><div class="cr-card"><h3>DECORATE YOUR HOME</h3><p>Buy furniture and place it anywhere in your apartment: plants, lamps, a gaming setup, an aquarium, a grand piano, arcade cabinets and more (${DECO.length} items). Removing an item refunds half.</p>
    <div class="cr-items">${DECO.map(d => `<span class="cr-it">${d.n}<small>${d.cr.toLocaleString()}</small></span>`).join('')}</div>
    <button class="btn big" id="crDeco" ${home ? '' : 'disabled'}>${home ? 'START DECORATING' : G.home ? 'GO HOME FIRST (PAUSE → GO HOME)' : 'BUY A HOME FIRST (ANY RESIDENCES TOWER)'}</button>${G.decor.length ? `<div class="note">${G.decor.length} item${G.decor.length > 1 ? 's' : ''} placed</div>` : ''}</div>
    <div class="cr-card"><h3>COURSE BUILDER</h3><p>Make a race or parkour route anywhere in the city — on foot, by car or by jet. Drop checkpoints as you go, save it, then share the code so friends can race it and beat your time.</p>
    ${CB.mode === 'build' ? `<div class="hb-form"><input id="crName" maxlength="30" placeholder="Course name"><button class="btn" id="crSave">SAVE (${CB.pts.length} checkpoints)</button></div>` : `<button class="btn big" id="crNew">BUILD A NEW COURSE</button>`}
    <div class="hb-form" style="margin-top:10px"><input id="crCode" placeholder="Paste a course code (AC1-…)"><button class="btn" id="crLoad">ADD</button></div>
    <div class="cr-list">${G.courses.length ? G.courses.map((c, i) => `<div class="cr-row"><b>${escH(c.name)}</b><small>${c.p.length} checkpoints · ${c.city} city · by ${escH(c.by || 'You')}${c.best ? ` · best ${c.best} s` : ''}</small><span><button class="btn" data-cp="${i}">PLAY</button><button class="btn ghost" data-cc="${i}">COPY CODE</button><button class="btn ghost" data-cd="${i}">✕</button></span></div>`).join('') : '<div class="note">No courses yet.</div>'}</div>
    <textarea id="crOut" readonly class="hidden"></textarea></div></div>`;
}
function bindCreatorTab() {
  const d = $('crDeco'); if (d) d.onclick = () => startDecorate();
  const n = $('crNew'); if (n) n.onclick = () => startBuild();
  const sv = $('crSave'); if (sv) sv.onclick = () => { if (saveCourse($('crName').value)) renderHub(); };
  $('crLoad').onclick = () => { const c = readCourse($('crCode').value); if (!c) { toast('That course code is not valid', 'red'); return; } G.courses.push(c); saveGame(); toast(`Added “${c.name}” by ${c.by}`, 'gold'); renderHub(); };
  document.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => playCourse(G.courses[+b.dataset.cp]));
  document.querySelectorAll('[data-cd]').forEach(b => b.onclick = () => { G.courses.splice(+b.dataset.cd, 1); saveGame(); renderHub(); });
  document.querySelectorAll('[data-cc]').forEach(b => b.onclick = async () => { const code = courseCode(G.courses[+b.dataset.cc]); const t = $('crOut'); t.value = code; t.classList.remove('hidden'); t.select(); try { await navigator.clipboard.writeText(code); toast('Course code copied — send it to a friend', 'gold'); } catch (e) { toast('Copy the code from the box below', ''); } });
}
KB.BracketLeft = ['menu', 'Prev item', 'Decorating: previous furniture item.', 'f']; KB.BracketRight = ['menu', 'Next item', 'Decorating: next furniture item.', 'f'];
Object.assign(window.__AETH, { DC, CB, startDecorate, placeDeco, startBuild, dropPoint, saveCourse, courseCode, readCourse, playCourse, DECO });

// ---------------- save codes carry the new progress ----------------
function hubFromSave(g, merge) {
  const str = (v, n) => String(v == null ? '' : v).replace(/[<>&"`]/g, '').slice(0, n);
  const okId = (k) => typeof k === 'string' && /^(suit|visor|hat|back|trail|car|jet|emote):[\w-]{1,20}$/.test(k);
  const owned = Array.isArray(g.owned) ? g.owned.filter(okId) : [];
  G.owned = merge ? [...new Set([...G.owned, ...owned])] : owned;
  if (!merge && isObj(g.look)) for (const sl of ['suit', 'visor', 'hat', 'back', 'trail', 'car', 'jet']) if (COSM.some(c => c.slot === sl && c.id === g.look[sl])) G.look[sl] = g.look[sl];
  const crew = isObj(g.crew) && g.crew.name ? { name: str(g.crew.name, 20), col: /^#[0-9a-f]{6}$/i.test(g.crew.col) ? g.crew.col : '#5ee7ff' } : null;
  if (!merge || !G.crew) G.crew = crew;
  if (isObj(g.turf)) { const t = {}; for (let d = 0; d < 9; d++) if (isObj(g.turf[d])) { t[d] = {}; for (const k in g.turf[d]) t[d][str(k, 20)] = clamp(+g.turf[d][k] || 0, 0, 1000); } if (!merge) G.turf = t; else for (const d in t) { G.turf[d] = G.turf[d] || {}; for (const k in t[d]) G.turf[d][k] = Math.max(G.turf[d][k] || 0, t[d][k]); } }
  if (isObj(g.season) && g.season.id === seasonId()) { const xp = Math.max(0, +g.season.xp || 0), tier = clamp(+g.season.tier | 0, 0, S_TIERS); if (!merge) G.season = { id: seasonId(), xp, tier }; else if (xp > G.season.xp) G.season = { id: seasonId(), xp, tier: Math.max(tier, G.season.tier) }; }
  if (isObj(g.daily) && typeof g.daily.last === 'string') { const d = { last: g.daily.last.slice(0, 10), streak: Math.max(0, +g.daily.streak | 0) }; if (!merge || d.streak > G.daily.streak) G.daily = d; }
  if (isObj(g.ach)) for (const a of ACH) if (g.ach[a.id] && !G.ach[a.id]) G.ach[a.id] = +g.ach[a.id] || Date.now();
  if (!merge) G.ach = Object.fromEntries(ACH.filter(a => isObj(g.ach) && g.ach[a.id]).map(a => [a.id, +g.ach[a.id] || Date.now()]));
  G.arenaWins = merge ? G.arenaWins + Math.max(0, +g.arenaWins | 0) : Math.max(0, +g.arenaWins | 0);
  const decor = Array.isArray(g.decor) ? g.decor.filter(d => isObj(d) && DECO.some(x => x.id === d.t)).slice(0, 80).map(d => ({ t: d.t, x: clamp(+d.x || 0, -40, 40), z: clamp(+d.z || 0, -40, 40), r: +d.r || 0 })) : [];
  if (!merge || !G.decor.length) G.decor = decor;
  const courses = Array.isArray(g.courses) ? g.courses.map(c => isObj(c) && Array.isArray(c.p) ? readCourse(courseCode({ name: c.name, city: c.city, by: c.by, p: c.p })) : null).filter(Boolean).map((c, i) => Object.assign(c, { best: Math.max(0, +g.courses[i]?.best || 0) })) : [];
  if (!merge) G.courses = courses.slice(0, 30); else for (const c of courses) if (G.courses.length < 30 && !G.courses.some(x => x.name === c.name && x.p.length === c.p.length)) G.courses.push(c);
  saveGame(); if (running) applyLook(PM, lookCode());
}
const _applySaveH = applySave; applySave = function (obj) { _applySaveH(obj); try { hubFromSave(obj.g, false); } catch (e) { console.error(e); } };
const _mergeSaveH = mergeSave; mergeSave = function (obj) { _mergeSaveH(obj); try { hubFromSave(obj.g, true); } catch (e) { console.error(e); } };

// ---- the pause menu offers a way out of building, racing and decorating (Esc opens pause, so it can't do both) ----
function modeBar() {
  const card = $('pause') && $('pause').querySelector('.card'); if (!card) return;
  let bar = $('modeBar'); if (!bar) { bar = document.createElement('div'); bar.id = 'modeBar'; card.insertBefore(bar, card.children[1] || null); }
  const btn = (id, txt, ghost) => `<button class="btn ${ghost ? 'ghost' : ''}" id="${id}">${txt}</button>`;
  let h = '';
  if (CB.mode === 'build') h = `<b>COURSE BUILDER · ${CB.pts.length} checkpoint${CB.pts.length === 1 ? '' : 's'}</b>${btn('mbSave', 'SAVE COURSE')}${btn('mbDiscard', 'DISCARD COURSE', 1)}`;
  else if (CB.mode === 'ready' || CB.mode === 'race') h = `<b>RACING · ${escH(CB.course.name)}</b>${btn('mbCancel', 'CANCEL RACE', 1)}`;
  else if (DC.on) h = `<b>DECORATING YOUR HOME</b>${btn('mbDeco', 'STOP DECORATING')}`;
  else if (typeof BM !== 'undefined' && BM.on) h = `<b>BUILD MODE</b>${btn('mbBuild', 'EXIT BUILD MODE')}`;
  bar.innerHTML = h; bar.classList.toggle('hidden', !h);
  const resume = () => { closePanel('pause'); };
  if ($('mbSave')) $('mbSave').onclick = () => { if (CB.pts.length < 2) { toast('A course needs at least 2 checkpoints — or discard it', 'red'); return; } saveCourse(`Course ${G.courses.length + 1}`); resume(); };
  if ($('mbDiscard')) $('mbDiscard').onclick = () => { CB.mode = null; clearRings(); renderCrHud(); toast('Course discarded', ''); resume(); };
  if ($('mbCancel')) $('mbCancel').onclick = () => { stopRace(); resume(); };
  if ($('mbDeco')) $('mbDeco').onclick = () => { stopDecorate(); resume(); };
  if ($('mbBuild')) $('mbBuild').onclick = () => { setBuild(false); resume(); };
}
const _openPanelMB = openPanel; openPanel = function (id) { _openPanelMB(id); if (id === 'pause') modeBar(); };
