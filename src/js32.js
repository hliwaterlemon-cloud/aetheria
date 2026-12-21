// ================= MISSILE ARSENAL: hover-jet missile racks + a missile shop =================
// The Micro-Missile Pod (Weapons) unlocks the rack; the Missiles page in the shop sells more warheads.
// R in a hover jet switches type; right-click fires from the jet's hardpoints (or the shoulder on foot).
const MSL = [
  { id: 'micro', name: 'Micro-Missile', short: 'MICRO', col: '#ff8a5c', cost: 2600, cd: 2, spd: 95, dmg: 130, rad: 14, pv: 0.3, homing: true, scale: 1, guide: 'Homing', fx: 'Standard blast', desc: 'The starter warhead: a homing missile with a 14 m blast. Comes with the Micro-Missile Pod.' },
  { id: 'swarm', name: 'Swarm Rack', short: 'SWARM', col: '#ffd36b', cost: 6500, cd: 4, n: 6, spd: 115, dmg: 55, rad: 8, pv: 0.08, homing: true, scale: 0.7, guide: 'Homing ×6', fx: 'Six mini-missiles at once', desc: 'Empties every hardpoint at once: six mini-missiles fan out and chase different drones.' },
  { id: 'ion', name: 'Ion Pulse', short: 'ION', col: '#5ee7ff', cost: 8000, cd: 6, spd: 100, dmg: 50, rad: 28, stun: 4, pv: 0.15, homing: true, scale: 1, guide: 'Homing', fx: 'Stuns drones for 4 s', desc: 'An electric blue burst that knocks out every drone within 28 m. They spin and drift, helpless, for 4 seconds.' },
  { id: 'lancer', name: 'Lancer Spike', short: 'LANCER', col: '#c6ff4d', cost: 11000, cd: 3, spd: 240, dmg: 420, rad: 6, pv: 0.4, homing: false, scale: 0.85, life: 5, guide: 'Unguided', fx: 'Hypersonic, huge hit', desc: 'Hypersonic and dead straight — no homing, so aim it yourself. Hits harder than anything its size.' },
  { id: 'cluster', name: 'Cluster Bomb', short: 'CLUSTER', col: '#ff5a76', cost: 14000, cd: 5, spd: 90, dmg: 110, rad: 12, sub: 8, pv: 0.25, homing: true, scale: 1.1, guide: 'Homing', fx: 'Splits into 8 bomblets', desc: 'Bursts on impact into eight bomblets that scatter and pepper the whole area.' },
  { id: 'hellfire', name: 'Hellfire Heavy', short: 'HELLFIRE', col: '#ff9a2e', cost: 18000, cd: 5.5, spd: 70, dmg: 340, rad: 26, pv: 0.45, homing: true, scale: 1.3, life: 7, guide: 'Homing', fx: 'Heavy 26 m blast', desc: 'A slow, heavy warhead with a 26 m blast that clears whole drone packs.' },
  { id: 'nova', name: 'Nova Torpedo', short: 'NOVA', col: '#b48cff', cost: 32000, cd: 12, spd: 60, dmg: 700, rad: 48, pv: 0.5, homing: true, scale: 1.6, life: 8, guide: 'Homing', fx: 'City-block blast', desc: 'The big one. A purple torpedo whose 48 m blast flattens everything around it. Long reload.' },
];
const MSLD = Object.fromEntries(MSL.map(t => [t.id, t]));
function cleanMis(m) {
  const o = { own: {}, eq: 'micro', slots: null, sel: 0 };
  if (isObj(m)) {
    if (isObj(m.own)) for (const t of MSL) if (m.own[t.id]) o.own[t.id] = 1;
    if (typeof m.eq === 'string' && MSLD[m.eq]) o.eq = m.eq;
    if (Array.isArray(m.slots)) o.slots = [0, 1, 2, 3].map(i => typeof m.slots[i] === 'string' && MSLD[m.slots[i]] ? m.slots[i] : null);
    o.sel = clamp(m.sel | 0, 0, 3);
  }
  return o;
}
// keep the raw save until every missile module has loaded (later modules add more types)
const MIS_RAW = isObj(G.mis) ? JSON.parse(JSON.stringify(G.mis)) : null;
G.mis = cleanMis(MIS_RAW);
const mslOwns = (id) => id === 'micro' ? up('missile') > 0 : up('missile') > 0 && !!G.mis.own[id];
const mslOwned = () => MSL.filter(t => mslOwns(t.id));
function mslCur() { const t = MSLD[G.mis.eq]; return t && mslOwns(t.id) ? t : MSL[0]; }
const _applySaveM = applySave; applySave = function (obj) { _applySaveM(obj); G.mis = cleanMis(obj.g.mis); saveGame(); };
const _mergeSaveM = mergeSave; mergeSave = function (obj) {
  _mergeSaveM(obj); const o = cleanMis(obj.g.mis); for (const id in o.own) G.mis.own[id] = 1; saveGame();
};
function mslEquip(id, quiet) {
  if (!mslOwns(id)) return; G.mis.eq = id; saveGame(); const t = MSLD[id];
  if (!quiet) { toast(`Missile: ${t.name}`, 'gold'); AU.zap(700, 0.05, 0.05, 'triangle'); }
  mslPaint();
}
function mslCycle() {
  const own = mslOwned(); if (!own.length) { toast('No missiles yet — buy the Micro-Missile Pod in the shop (B → Missiles)', 'red'); return; }
  if (own.length < 2) { toast('Buy more missile types in the shop (B → Missiles) to switch', 'gold'); return; }
  const i = own.findIndex(t => t.id === mslCur().id); mslEquip(own[(i + 1) % own.length].id);
}
function mslBuy(id) {
  const t = MSLD[id]; if (!t) return;
  if (id === 'micro') { buy('missile'); if (up('missile')) mslEquip('micro', true); renderShop(); return; }
  if (!up('missile')) { toast('Buy the Micro-Missile Pod first — it fits the missile rack', 'red'); return; }
  if (G.mis.own[id] || G.credits < t.cost) return;
  G.credits -= t.cost; G.mis.own[id] = 1; G.mis.eq = id;
  toast(`${t.name} bought · equipped (R in a hover jet switches type)`, 'gold'); AU.chime(700, 1050); saveGame(); mslPaint(); renderShop();
}

// ---- jet hardpoints: missiles you can see under the wings and belly ----
const MSL_HP = [[3.55, -0.33, -0.75], [-3.55, -0.33, -0.75], [0.72, -0.86, 0.35], [-0.72, -0.86, 0.35]];
const _mslGeo = {
  body: new THREE.CylinderGeometry(0.12, 0.12, 1.35, 12).rotateX(Math.PI / 2),
  nose: new THREE.ConeGeometry(0.12, 0.38, 12).rotateX(Math.PI / 2).translate(0, 0, 0.865),
  band: new THREE.CylinderGeometry(0.128, 0.128, 0.14, 12).rotateX(Math.PI / 2).translate(0, 0, 0.45),
  fin: new THREE.BoxGeometry(0.42, 0.025, 0.24).translate(0, 0, -0.56),
  glow: new THREE.CircleGeometry(0.09, 12).rotateY(Math.PI).translate(0, 0, -0.68),
  pylon: new THREE.BoxGeometry(0.07, 0.2, 0.7),
};
function mslRack(v) {
  if (v.m.rack) return v.m.rack;
  const r = { g: new THREE.Group(), hp: [], type: '' };
  r.mat = { body: new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 0.7, roughness: 0.28 }), tip: new THREE.MeshStandardMaterial({ color: 0xff8a5c, metalness: 0.3, roughness: 0.35, emissive: 0xff8a5c, emissiveIntensity: 0.35 }), dark: new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.7, roughness: 0.4 }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.4, 0.8) }) };
  for (const [x, y, z] of MSL_HP) {
    const h = new THREE.Group(); h.position.set(x, y, z);
    const py = new THREE.Mesh(_mslGeo.pylon, r.mat.dark); py.position.set(0, 0.17, 0); h.add(py);
    const m = new THREE.Group(); h.add(m);
    m.add(new THREE.Mesh(_mslGeo.body, r.mat.body), new THREE.Mesh(_mslGeo.nose, r.mat.tip), new THREE.Mesh(_mslGeo.band, r.mat.tip), new THREE.Mesh(_mslGeo.glow, r.mat.glow));
    const f1 = new THREE.Mesh(_mslGeo.fin, r.mat.dark), f2 = f1.clone(); f2.rotation.z = Math.PI / 2; m.add(f1, f2);
    m.traverse(o => { if (o.isMesh) o.castShadow = true; });
    r.g.add(h); r.hp.push({ h, m });
  }
  v.m.g.add(r.g); v.m.rack = r; return r;
}
const MSLS = { hidden: new Set(), next: 0, lastT: null };
function mslPaint() {
  for (const v of vehicles) if (v.m.rack) mslPaintRack(v.m.rack);
}
function mslPaintRack(r) {
  const t = mslCur(); if (r.type === t.id) return; r.type = t.id;
  const c = new THREE.Color(t.col); r.mat.tip.color.copy(c); r.mat.tip.emissive.copy(c);
  r.mat.glow.color.copy(c).multiplyScalar(2.6);
  for (const p of r.hp) p.m.scale.setScalar(t.scale);
}
function mslRackTick() {
  const own = up('missile') > 0, me = P.mode === 'jet' && P.veh;
  if (me && own) mslRack(P.veh);
  if ((P.missileCd || 0) <= 0) MSLS.hidden.clear();
  for (const v of vehicles) {
    const r = v.m.rack; if (!r) continue;
    r.g.visible = own; mslPaintRack(r);
    r.hp.forEach((p, i) => { p.m.visible = !(v === P.veh && MSLS.hidden.has(i)); });
  }
}

// ---- firing ----
const MSL_OF = new WeakMap(); // bolt position vector -> warhead info (missileBoom only gets the position)
function mslLaunchPts(n) {
  if (P.mode === 'jet' && P.veh) {
    const r = mslRack(P.veh); P.veh.m.g.updateMatrixWorld(true);
    const out = [];
    for (let k = 0; k < n; k++) { const i = (MSLS.next + k) % r.hp.length; out.push({ i, p: r.hp[i].h.localToWorld(new THREE.Vector3(0, 0, 0.9)) }); }
    MSLS.next = (MSLS.next + n) % r.hp.length; return out;
  }
  const base = P.pos.clone().add(new THREE.Vector3(0, 1.9, 0));
  return Array.from({ length: n }, (_, k) => ({ i: -1, p: base.clone().add(new THREE.Vector3(mr(-0.4, 0.4), k ? mr(0, 0.5) : 0, mr(-0.4, 0.4))) }));
}
function mslSpawn(from, dir, t, o = {}) {
  const b = fireBolt(from, dir, false, 0, o.spd || t.spd, { missile: true, homing: o.homing !== undefined ? o.homing : t.homing, pv: t.pv });
  if (!b) return null;
  b.mk = t.id; b.mpv = o.pv || t.pv; b.col = new THREE.Color(t.col).multiplyScalar(2.4);
  b.life = o.life || t.life || 5;
  MSL_OF.set(b.p, { t, sub: !!o.sub, dmg: o.dmg || t.dmg, rad: o.rad || t.rad });
  return b;
}
fireMissile = function () {
  if (typeof IN !== 'undefined' && IN.active) return;
  if (!up('missile')) { toast('No missiles yet — buy the Micro-Missile Pod in the shop (B → Missiles)', 'red'); return; }
  if ((P.missileCd || 0) > 0 || P.dead || P.mode === 'car') return;
  const t = mslCur(); P.missileCd = P.missileCdMax = t.cd * cdF();
  const n = t.n || 1, pts = mslLaunchPts(n);
  const aim = aimPoint.clone();
  pts.forEach((pt, k) => {
    if (pt.i >= 0) MSLS.hidden.add(pt.i);
    const dir = aim.clone().sub(pt.p).normalize();
    if (n > 1) { dir.x += mr(-0.22, 0.22); dir.y += mr(0.02, 0.2); dir.z += mr(-0.22, 0.22); dir.normalize(); }
    else if (t.homing) dir.y += 0.05;
    mslSpawn(pt.p, dir, t);
    if (k < 2) sendShot(pt.p, dir, t.spd, true);
    emit(pt.p, 10, COL.fire, 6, 0.35, 1.3);
  });
  if (P.mode === 'jet' && n > 1) for (let k = 0; k < 4; k++) MSLS.hidden.add(k);
  AU.noise(0.6, t.id === 'nova' || t.id === 'hellfire' ? 0.35 : 0.2, t.id === 'lancer' ? 4200 : 2500, 'bandpass');
  if (t.id === 'lancer' || t.id === 'nova') camS.shake = Math.max(camS.shake, 0.25);
};
const _missileBoomM = missileBoom;
missileBoom = function (p) {
  const k = MSL_OF.get(p); if (!k) return _missileBoomM(p);
  MSL_OF.delete(p);
  const t = k.t, mult = 1 + 0.4 * up('dmg'), rad = k.rad, dmg = k.dmg * mult;
  if (t.id === 'ion' && !k.sub) {
    emit(p, 90, COL.cyan, 30, 0.7, 2.6, 0); emit(p, 40, COL.white, 16, 0.35, 1.4, 0);
    flashLight.position.copy(p); flashLight.intensity = 3000; AU.zap(180, 0.5, 0.25, 'sawtooth');
  } else explode(p.clone(), k.sub ? 0.35 : clamp(rad / 17, 0.5, 2.6));
  if (t.id === 'nova' && !k.sub) { emit(p, 120, new THREE.Color(1.6, 0.8, 3.2), 40, 1.2, 3.4, 2); camS.shake = Math.max(camS.shake, 1); }
  for (const d of drones.slice()) {
    if (d.ally > 0) continue; const l = d.g.position.distanceTo(p); if (l >= rad) continue;
    if (t.stun && !k.sub && !d.bot) { d.stun = Math.max(d.stun || 0, t.stun); d.vel.set(mr(-6, 6), mr(2, 6), mr(-6, 6)); }
    hitDrone(d, dmg * (1 - l / (rad * 1.45)), d.g.position.clone());
  }
  if (t.sub && !k.sub) {
    for (let i = 0; i < t.sub; i++) {
      const a = (i / t.sub) * Math.PI * 2 + mr(-0.3, 0.3);
      const dir = new THREE.Vector3(Math.cos(a), mr(0.35, 0.9), Math.sin(a));
      mslSpawn(p.clone().add(new THREE.Vector3(0, 0.6, 0)), dir, t, { spd: mr(26, 40), homing: false, life: mr(0.35, 0.75), sub: true, dmg: 70, rad: 9, pv: 0.08 });
    }
  }
};
// PvP: each warhead sends its own share of max HP (a bomblet or a swarm missile is a small hit, a Nova a big one)
pvpSendHit = function (p, b) {
  if (!mpOn() || !p || !p.id) return; PV.sent++;
  send({ t: 'hit', id: myId(), to: p.id, p: b.mk ? b.mpv : b.missile ? 0.3 : b.pv, mi: b.missile ? 1 : 0, ar: AR.cur ? AR.cur.id : 0 });
  $('cross').classList.add('hit'); setTimeout(() => $('cross').classList.remove('hit'), 90); AU.zap(320, 0.06, 0.06, 'square');
  if (p.tag) { p.tag.classList.add('hurt'); setTimeout(() => p.tag.classList.remove('hurt'), 150); }
};
pvpShotDmg = function (m) {
  if (m.mi) { const v = +m.p; return maxHp() * (Number.isFinite(v) ? clamp(v, 0.05, 0.5) : 0.3); }
  return maxHp() * clamp(Number.isFinite(+m.p) ? +m.p : 0.06, 0.01, 0.2);
};
// R in a hover jet switches missile type (it's Car Jump in a car)
const _carJumpM = carJump;
carJump = function () { if (P.mode === 'jet') return mslCycle(); return _carJumpM(); };
KB.KeyR = ['vehicle', { c: 'Car jump', j: 'Missile type' }, { c: 'Hop your car into the air (Car Jump Jets, shop).', j: 'Switch which missile the hover jet fires (buy types in the shop, B → Missiles).' }, 'cj'];

// ---- HUD ----
const _updateHUDM = updateHUD;
updateHUD = function (dt) {
  _updateHUDM(dt);
  mslRackTick();
  const t = mslCur(), el = $('abR');
  if (el) {
    if (el.dataset.t !== t.id) { el.dataset.t = t.id; el.innerHTML = `<b>R-CLICK</b>${t.short}<div class="cd"></div>`; el.style.color = up('missile') ? t.col : ''; el.title = t.name; }
    const cd = P.missileCd || 0, mx = P.missileCdMax || t.cd * cdF();
    el.querySelector('.cd').style.width = (cd > 0 ? (1 - cd / mx) * 100 : 100) + '%';
  }
  if (P.mode === 'jet' && up('missile')) {
    const pe = $('prompt'); if (pe && pe.innerHTML.includes('afterburner') && !pe.innerHTML.includes('missile')) pe.innerHTML += ` · <b>RMB</b> ${t.short.toLowerCase()} missile${mslOwned().length > 1 ? ' · <b>5-8</b> switch' : ''}`;
  }
};

// ---- shop: a Missiles page ----
ARM_CATS.splice(ARM_CATS.findIndex(c => c.id === 'weapons') + 1, 0, { id: 'missiles', name: 'Missiles', sub: 'Jet warheads · keys 5-8', col: '#ff8a5c', glyph: 'missile' });
const _armItemsM = armItems;
armItems = function (cat) {
  if (cat !== 'missiles') return _armItemsM(cat);
  return MSL.map(t => ({ kind: 'msl', id: t.id, name: t.name, desc: t.desc, col: t.col, glyph: 'missile', lv: mslOwns(t.id) ? 1 : 0, max: 1, cost: t.cost, owned: mslOwns(t.id), isNew: t.id !== 'micro' && !mslOwns(t.id) ? 1 : 0 }));
};
const _renderShopM = renderShop;
renderShop = function () {
  _renderShopM();
  const g = $('armGrid'); if (!g) return;
  const c = g.querySelector(`[data-ai="msl:${mslCur().id}"] .bdg`); if (c && up('missile')) { c.textContent = 'EQUIPPED'; c.className = 'bdg eq'; }
  if (!up('missile')) g.querySelectorAll('[data-ai^="msl:"]').forEach(e => { if (e.dataset.ai !== 'msl:micro') e.style.opacity = '0.6'; });
};
const _renderArmDetailM = renderArmDetail;
renderArmDetail = function () {
  const s = ARM.sel; if (!s || s.kind !== 'msl') return _renderArmDetailM();
  const t = MSLD[s.id], own = mslOwns(t.id), eq = own && mslCur().id === t.id, pod = up('missile') > 0;
  const mult = 1 + 0.4 * up('dmg');
  const rows = [['Damage', t.dtxt ? t.dtxt(mult) : `${Math.round(t.dmg * mult)}${t.n ? ' ×' + t.n : ''}${t.sub ? ' + ' + t.sub + '×' + Math.round(70 * mult) : ''}`], ['Blast radius', `${t.rad} m`], ['Reload', `${(t.cd * cdF()).toFixed(1)} s`], ['Speed', `${Math.round(t.spd * 3.6)} km/h`], ['Guidance', t.guide], ['Special', t.fx], ['Vs players', `${Math.round(t.pv * 100)}% HP per hit`]];
  const tag = eq ? 'EQUIPPED' : own ? 'OWNED' : !pod && t.id !== 'micro' ? 'NEEDS THE POD' : 'FOR SALE';
  let btn;
  if (eq) btn = '<button class="btn big dbuy" disabled>EQUIPPED</button>';
  else if (own) btn = '<button class="btn big dbuy" id="mslEq">EQUIP</button>';
  else if (!pod && t.id !== 'micro') btn = '<button class="btn big dbuy" disabled>BUY THE MICRO-MISSILE POD FIRST</button>';
  else btn = `<button class="btn big dbuy" id="mslBuy" ${G.credits < t.cost ? 'disabled' : ''}>BUY · ${t.cost.toLocaleString()} CR</button>`;
  $('armDetail').innerHTML = `<div class="dhero" style="--ac:${t.col}">${icon('missile', t.col, 120)}</div>
    <div class="dtag" style="color:${t.col}">JET MISSILE · ${tag}</div><h2 class="dname">${t.name}</h2><p class="ddesc">${t.desc}</p>
    <div class="dstats">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div>${btn}
    <p class="ddesc" style="opacity:.75;margin-top:10px">Fires from the hover jet's wing and belly racks with right-click (also works on foot). Put up to four in your missile rack below, then press <b>5-8</b> (or <b>R</b>) to switch — on foot or flying.</p>`;
  const b = $('mslBuy'); if (b) b.onclick = () => mslBuy(t.id);
  const e = $('mslEq'); if (e) e.onclick = () => { mslEquip(t.id); renderShop(); };
};

// ---- touch controls: missile button shows the type; a top button switches it ----
if (typeof MB !== 'undefined' && MB.defs) {
  const md = MB.defs.find(d => d.id === 'missile');
  if (md) { md.label = () => mslCur().short; md.cd = () => mbCd(P.missileCd, P.missileCdMax || mslCur().cd * cdF()); }
  const d = { id: 'mtype', where: 'top', fn: () => mslCycle(), label: () => 'MSL', show: (c) => c === 'jet' && mslOwned().length > 1 };
  const before = MB.els.get('view') || MB.els.get('bag');
  MB.defs.splice(Math.max(0, MB.defs.findIndex(x => x.id === (MB.els.get('view') ? 'view' : 'bag'))), 0, d);
  const b = mbButton(d); if (before) $('mbTop').insertBefore(b, before); else $('mbTop').appendChild(b);
}
Object.assign(window.__AETH, { MSL, mslEquip, mslBuy, mslCycle, mslCur, mslRack, fireMissile, missileBoom, MSLS, renderShop, renderArmDetail, armItems });
