// ================= PETS (hatch eggs, equip up to 3 companions with bonuses) + DAILY ITEM SHOP =================
const RAR = [
  { n: 'Common', col: '#c9d2dc' }, { n: 'Uncommon', col: '#7dff8a' }, { n: 'Rare', col: '#5ec8ff' },
  { n: 'Epic', col: '#b48cff' }, { n: 'Legendary', col: '#ffc24f' }, { n: 'Mythic', col: '#ff5ad8' },
];
const PETS = [
  { id: 'byte', n: 'Byte', r: 0, t: 'cube', c: '#9fd8ff', b: { cr: 2 } }, { id: 'puff', n: 'Puff', r: 0, t: 'slime', c: '#7dff8a', b: { xp: 2 } },
  { id: 'pip', n: 'Pip', r: 0, t: 'chick', c: '#ffe36b', b: { cr: 2 } }, { id: 'nib', n: 'Nib', r: 0, t: 'mouse', c: '#c9b8a8', b: { xp: 2 } },
  { id: 'fizz', n: 'Fizz', r: 1, t: 'jelly', c: '#ff8ad8', b: { cr: 4 } }, { id: 'hoot', n: 'Hoot', r: 1, t: 'owl', c: '#a87a52', b: { xp: 4 } },
  { id: 'sprocket', n: 'Sprocket', r: 1, t: 'ufo', c: '#c9d2dc', b: { cr: 3, xp: 2 } }, { id: 'ember', n: 'Ember', r: 2, t: 'fox', c: '#ff8a3d', b: { cr: 6 } },
  { id: 'glimmer', n: 'Glimmer', r: 2, t: 'orb', c: '#5ee7ff', b: { xp: 6 } }, { id: 'tumble', n: 'Tumble', r: 2, t: 'cat', c: '#8a8f98', b: { cr: 4, xp: 3 } },
  { id: 'nimbus', n: 'Nimbus', r: 3, t: 'cloud', c: '#f2f6ff', b: { cr: 8, xp: 4 } }, { id: 'volt', n: 'Volt', r: 3, t: 'cube', c: '#ffd36b', b: { cr: 10 } },
  { id: 'aqua', n: 'Aqua', r: 3, t: 'jelly', c: '#4fc3ff', b: { xp: 10 } }, { id: 'drako', n: 'Drako', r: 4, t: 'dragon', c: '#4fe08a', b: { cr: 14, xp: 6 } },
  { id: 'aurum', n: 'Aurum', r: 4, t: 'owl', c: '#d4a73a', b: { cr: 18 } }, { id: 'nova', n: 'Nova', r: 4, t: 'orb', c: '#ff5ad8', b: { xp: 18 } },
  { id: 'cosmo', n: 'Cosmo', r: 5, t: 'dragon', c: '#7a4fd0', b: { cr: 25, xp: 15 } }, { id: 'solaris', n: 'Solaris', r: 5, t: 'phoenix', c: '#ffb347', b: { cr: 30, xp: 20 } },
];
const EGGS = [
  { id: 'basic', n: 'City Egg', cr: 2500, col: '#c9d2dc', w: [52, 30, 13, 4.2, 0.75, 0.05] },
  { id: 'neon', n: 'Neon Egg', cr: 15000, col: '#5ee7ff', w: [20, 34, 28, 13, 4.6, 0.4] },
  { id: 'celestial', n: 'Celestial Egg', cr: 80000, col: '#ff5ad8', w: [0, 10, 34, 34, 19, 3] },
];
G.pets = Array.isArray(G.pets) ? G.pets.filter(p => isObj(p) && PETS.some(x => x.id === p.id)).slice(0, 80) : [];
G.petEq = Array.isArray(G.petEq) ? G.petEq.filter(u => G.pets.some(p => p.u === u)).slice(0, 3) : [];
const petDef = (id) => PETS.find(p => p.id === id);
function petBonus(k) { return Math.min(60, G.petEq.reduce((s, u) => { const p = G.pets.find(x => x.u === u); const d = p && petDef(p.id); return s + (d && d.b[k] || 0); }, 0)); }
const petCode = () => G.petEq.map(u => { const p = G.pets.find(x => x.u === u); return p ? p.id : ''; }).filter(Boolean).join(',');
// bonuses: credits and XP
const _earnP = earn;
earn = function (n, src, cls, msg, boosted) { const b = petBonus('cr'); if (b && n > 0) n = n * (1 + b / 100); return _earnP(n, src, cls, msg, boosted); };
const _gainXPP = gainXP; gainXP = function (x) { const b = petBonus('xp'); return _gainXPP(b ? x * (1 + b / 100) : x); };
// ---- pet models ----
function makePetModel(def) {
  const g = new THREE.Group(), col = new THREE.Color(def.c);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.45, metalness: 0.1 }, o));
  const body = M(col), dark = M(0x15181c), eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.6, 3) });
  const glowM = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.2) });
  const S = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o; };
  const Bx = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const C = (r, h, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o; };
  const eyes = (y, z, s = 0.06, dx = 0.11) => { S(s, eyeM, -dx, y, z); S(s, eyeM, dx, y, z); };
  const wings = [];
  switch (def.t) {
    case 'cube': Bx(0.42, 0.42, 0.42, body, 0, 0, 0); Bx(0.3, 0.12, 0.02, dark, 0, 0.05, 0.22); eyes(0.05, 0.235, 0.04, 0.07); C(0.03, 0.2, dark, 0, 0.3, 0); S(0.05, glowM, 0, 0.42, 0); break;
    case 'slime': S(0.28, M(col, { transparent: true, opacity: 0.85, roughness: 0.1 }), 0, 0, 0, 1, 0.75, 1); eyes(0.05, 0.22); break;
    case 'chick': S(0.22, body, 0, 0, 0); S(0.15, body, 0, 0.25, 0.05); C(0.05, 0.12, M(0xff8a3d), 0, 0.24, 0.22, Math.PI / 2); eyes(0.3, 0.17, 0.035, 0.07); break;
    case 'mouse': S(0.22, body, 0, 0, 0, 1, 0.85, 1.2); S(0.1, body, -0.15, 0.2, 0); S(0.1, body, 0.15, 0.2, 0); eyes(0.06, 0.24, 0.035, 0.08); S(0.04, M(0xff8ab0), 0, 0, 0.28); break;
    case 'jelly': S(0.26, M(col, { transparent: true, opacity: 0.75, emissive: col, emissiveIntensity: 0.4 }), 0, 0.05, 0, 1, 0.8, 1); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; const t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.01, 0.4), glowM); t.position.set(Math.cos(a) * 0.15, -0.25, Math.sin(a) * 0.15); g.add(t); } eyes(0.08, 0.22, 0.04, 0.08); break;
    case 'owl': S(0.26, body, 0, 0, 0, 1, 1.15, 1); S(0.09, M(0xffffff), -0.1, 0.12, 0.2); S(0.09, M(0xffffff), 0.1, 0.12, 0.2); S(0.045, dark, -0.1, 0.12, 0.28); S(0.045, dark, 0.1, 0.12, 0.28); C(0.04, 0.1, M(0xffb347), 0, 0.02, 0.27, Math.PI / 2); C(0.05, 0.14, body, -0.15, 0.32, 0, 0, 0.3); C(0.05, 0.14, body, 0.15, 0.32, 0, 0, -0.3); wings.push(Bx(0.05, 0.3, 0.2, body, -0.28, 0, 0), Bx(0.05, 0.3, 0.2, body, 0.28, 0, 0)); break;
    case 'ufo': S(0.3, M(0x9aa4ae, { metalness: 0.9, roughness: 0.2 }), 0, 0, 0, 1, 0.3, 1); S(0.15, M(col, { transparent: true, opacity: 0.6 }), 0, 0.08, 0); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; S(0.03, glowM, Math.cos(a) * 0.27, -0.02, Math.sin(a) * 0.27); } break;
    case 'fox': S(0.2, body, 0, 0, 0, 1, 0.9, 1.3); S(0.15, body, 0, 0.12, 0.22); C(0.06, 0.15, body, -0.08, 0.28, 0.2); C(0.06, 0.15, body, 0.08, 0.28, 0.2); C(0.05, 0.1, M(0xffffff), 0, 0.08, 0.38, Math.PI / 2); S(0.1, M(0xffffff), 0, 0.05, -0.35, 0.7, 0.7, 1.6); eyes(0.15, 0.34, 0.03, 0.06); break;
    case 'orb': S(0.22, glowM, 0, 0, 0); { const r = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.02, 8, 40), M(col, { emissive: col, emissiveIntensity: 1 })); r.rotation.x = 1.2; g.add(r); wings.push(r); } break;
    case 'cat': S(0.2, body, 0, 0, 0, 1, 0.9, 1.2); S(0.16, body, 0, 0.15, 0.18); C(0.06, 0.12, body, -0.09, 0.32, 0.18); C(0.06, 0.12, body, 0.09, 0.32, 0.18); eyes(0.18, 0.32, 0.035, 0.065); { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.4), body); t.position.set(0, 0.15, -0.3); t.rotation.x = -0.6; g.add(t); } break;
    case 'cloud': S(0.2, M(col), 0, 0, 0); S(0.15, M(col), -0.2, -0.03, 0); S(0.15, M(col), 0.2, -0.03, 0); S(0.13, M(col), 0, 0.12, 0); eyes(0.02, 0.19, 0.035, 0.07); break;
    case 'dragon': S(0.22, body, 0, 0, 0, 1, 0.9, 1.4); S(0.14, body, 0, 0.18, 0.28); C(0.04, 0.14, M(0xf2e8c9), -0.07, 0.33, 0.26, -0.4); C(0.04, 0.14, M(0xf2e8c9), 0.07, 0.33, 0.26, -0.4); eyes(0.22, 0.4, 0.03, 0.06); wings.push(Bx(0.5, 0.03, 0.25, M(col.clone().multiplyScalar(0.7)), -0.35, 0.1, 0), Bx(0.5, 0.03, 0.25, M(col.clone().multiplyScalar(0.7)), 0.35, 0.1, 0)); { const t = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 8), body); t.position.set(0, 0, -0.45); t.rotation.x = -Math.PI / 2; g.add(t); } break;
    case 'phoenix': S(0.2, M(col, { emissive: col, emissiveIntensity: 0.8 }), 0, 0, 0, 1, 1, 1.3); S(0.12, M(col, { emissive: col, emissiveIntensity: 0.8 }), 0, 0.16, 0.2); C(0.04, 0.1, M(0xffe36b), 0, 0.14, 0.33, Math.PI / 2); eyes(0.2, 0.3, 0.03, 0.06); wings.push(Bx(0.6, 0.03, 0.3, glowM, -0.4, 0.05, 0), Bx(0.6, 0.03, 0.3, glowM, 0.4, 0.05, 0)); for (let k = 0; k < 3; k++) C(0.04, 0.3, glowM, (k - 1) * 0.08, 0.05, -0.38, -Math.PI / 2); break;
  }
  if (def.r >= 4) { const halo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.015, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(RAR[def.r].col).multiplyScalar(2.4), transparent: true, opacity: 0.8 })); halo.position.y = -0.35; g.add(halo); }
  g.scale.setScalar(1.1); scene.add(g); return { g, wings, def };
}
const PET_RT = { mine: [], code: '' };
function syncMyPets() {
  const code = petCode(); if (PET_RT.code === code) return; PET_RT.code = code;
  for (const p of PET_RT.mine) { scene.remove(p.g); p.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  PET_RT.mine = code ? code.split(',').map(id => { const m = makePetModel(petDef(id)); m.g.position.copy(P.pos); return m; }) : [];
}
function stepPets(list, pos, yaw, dt, t, hidden) {
  list.forEach((pm, i) => {
    pm.g.visible = !hidden;
    const side = (i - (list.length - 1) / 2) * 1.3, back = 1.6 + (i === 1 ? 0.5 : 0);
    const tx = pos.x - Math.sin(yaw) * back + Math.cos(yaw) * side, tz = pos.z - Math.cos(yaw) * back - Math.sin(yaw) * side;
    const ty = pos.y + 1.6 + Math.sin(t * 3 + i) * 0.15 + (['chick', 'mouse', 'cat', 'fox', 'slime'].includes(pm.def.t) ? -1.2 : 0);
    const k = 1 - Math.exp(-6 * dt); pm.g.position.x += (tx - pm.g.position.x) * k; pm.g.position.z += (tz - pm.g.position.z) * k; pm.g.position.y += (Math.max(ty, pos.y + 0.25) - pm.g.position.y) * k;
    pm.g.rotation.y = dampAng(pm.g.rotation.y, Math.atan2(pos.x - pm.g.position.x, pos.z - pm.g.position.z) + Math.PI * 0, 6, dt);
    for (const w of pm.wings) { if (w.geometry.type === 'TorusGeometry') w.rotation.z += dt * 2; else w.rotation.z = Math.sin(t * 12) * 0.5 * Math.sign(w.position.x); }
  });
}
const REMOTE_PETS = new Map();
let petLast = performance.now();
setInterval(() => {
  if (!running) return;
  const now = performance.now(), dt = Math.min(0.1, (now - petLast) / 1000); petLast = now; const t = now / 1000;
  syncMyPets();
  const yaw = P.mode === 'foot' ? P.yaw : P.veh ? P.veh.yaw : 0;
  stepPets(PET_RT.mine, curPos(), yaw, dt, t, P.dead || P.mode === 'jet');
  for (const [id, p] of MP.players) {
    const code = p.s && typeof p.s.pt === 'string' ? p.s.pt.slice(0, 60) : '';
    let rp = REMOTE_PETS.get(id);
    if (!rp || rp.code !== code) { if (rp) for (const m of rp.list) scene.remove(m.g); rp = { code, list: code ? code.split(',').filter(petDef).slice(0, 3).map(x => makePetModel(petDef(x))) : [] }; REMOTE_PETS.set(id, rp); }
    stepPets(rp.list, p.pos, p.yaw, dt, t, !p.s || p.s.d || p.s.m === 'j');
  }
  for (const [id, rp] of REMOTE_PETS) if (!MP.players.has(id)) { for (const m of rp.list) scene.remove(m.g); REMOTE_PETS.delete(id); }
}, 33);
function hatch(egg) {
  if (G.credits < egg.cr) { toast(`The ${egg.n} costs ${egg.cr.toLocaleString()} CR`, 'red'); return null; }
  if (G.pets.length >= 80) { toast('Your pet inventory is full (80) — release some first', 'red'); return null; }
  G.credits -= egg.cr;
  let r = 0, roll = Math.random() * egg.w.reduce((a, b) => a + b, 0); for (let i = 0; i < egg.w.length; i++) { roll -= egg.w[i]; if (roll <= 0) { r = i; break; } }
  const pool = PETS.filter(p => p.r === r), def = pool[Math.floor(Math.random() * pool.length)];
  const pet = { u: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), id: def.id };
  G.pets.push(pet); if (G.petEq.length < 3) G.petEq.push(pet.u); saveGame();
  if (r >= 4) { feedLine(`<b>${escH(MP.name || 'You')}</b> hatched a <span style="color:${RAR[r].col}">${RAR[r].n} ${def.n}</span>!`); if (mpOn()) send({ t: 'chat', id: myId(), x: `hatched a ${RAR[r].n} ${def.n}!` }); }
  AU.chime(600 + r * 150, 900 + r * 200); seasonXP(40 + r * 40);
  return { pet, def };
}
// ---- Hub tabs: Pets + Item Shop ----
HUB_TABS.splice(1, 0, ['shop', 'Item Shop'], ['pets', 'Pets']);
const PETUI = { reveal: null };
function renderPetsTab() {
  const eq = G.petEq;
  let h = `<div class="pet-eggs">${EGGS.map(e => `<div class="pet-egg" style="--ec:${e.col}"><div class="egg-shape"></div><b>${e.n}</b><span>${e.cr.toLocaleString()} CR</span><small>${e.w.map((w, i) => w ? `<i style="color:${RAR[i].col}">${RAR[i].n} ${w}%</i>` : '').filter(Boolean).join(' · ')}</small><button class="btn" data-egg="${e.id}">HATCH</button></div>`).join('')}</div>`;
  if (PETUI.reveal) { const { def } = PETUI.reveal; h += `<div class="pet-reveal" style="--rc:${RAR[def.r].col}"><small>YOU HATCHED</small><b>${def.n}</b><span>${RAR[def.r].n} · ${bonusText(def)}</span></div>`; }
  h += `<h3>YOUR PETS <small>${G.pets.length}/80 · equip up to 3 · bonuses now: +${petBonus('cr')}% credits, +${petBonus('xp')}% XP (max 60% each)</small></h3>`;
  const sorted = G.pets.slice().sort((a, b) => petDef(b.id).r - petDef(a.id).r);
  h += sorted.length ? `<div class="pet-grid">${sorted.map(p => { const d = petDef(p.id), on = eq.includes(p.u); return `<div class="pet-card ${on ? 'on' : ''}" style="--rc:${RAR[d.r].col}"><b>${d.n}</b><span>${RAR[d.r].n}</span><small>${bonusText(d)}</small><div><button class="btn ${on ? '' : 'ghost'}" data-peq="${p.u}">${on ? 'UNEQUIP' : 'EQUIP'}</button><button class="btn ghost" data-prl="${p.u}" title="Release for ${releaseValue(d)} CR">✕</button></div></div>`; }).join('')}</div>` : '<div class="note">No pets yet — hatch an egg!</div>';
  return h + '<div class="note">Pets follow you around (friends see them in multiplayer). Releasing a pet gives back some credits.</div>';
}
const bonusText = (d) => [d.b.cr ? `+${d.b.cr}% credits` : '', d.b.xp ? `+${d.b.xp}% XP` : ''].filter(Boolean).join(' · ');
const releaseValue = (d) => [150, 400, 1200, 3500, 9000, 25000][d.r];
function bindPetsTab() {
  document.querySelectorAll('[data-egg]').forEach(b => b.onclick = () => { const e = EGGS.find(x => x.id === b.dataset.egg); const r = hatch(e); if (r) { PETUI.reveal = r; renderHub(); } });
  document.querySelectorAll('[data-peq]').forEach(b => b.onclick = () => { const u = b.dataset.peq, i = G.petEq.indexOf(u); if (i >= 0) G.petEq.splice(i, 1); else { if (G.petEq.length >= 3) G.petEq.shift(); G.petEq.push(u); } saveGame(); renderHub(); });
  document.querySelectorAll('[data-prl]').forEach(b => b.onclick = () => { const u = b.dataset.prl, p = G.pets.find(x => x.u === u); if (!p) return; const d = petDef(p.id); G.pets.splice(G.pets.indexOf(p), 1); const i = G.petEq.indexOf(u); if (i >= 0) G.petEq.splice(i, 1); G.credits += releaseValue(d); saveGame(); toast(`Released ${d.n} · +${releaseValue(d).toLocaleString()} CR`, ''); renderHub(); });
}
// ---- Item Shop: shop-only cosmetics, 6 rotate every day ----
const SHOP_ITEMS = [
  ['suit', 'galaxy', 'Galaxy', '#2a2f7a', 6000], ['suit', 'lava', 'Lava', '#c2401f', 5500], ['suit', 'mint', 'Mint', '#7fe0b8', 4000], ['suit', 'glacier', 'Glacier', '#bfe6ff', 4500],
  ['suit', 'toxic', 'Toxic', '#8fdc2a', 5000], ['suit', 'sakura', 'Sakura', '#f4a6c4', 5000], ['suit', 'carbon', 'Carbon', '#2b2e33', 6500], ['suit', 'sunset', 'Sunset', '#ff7a45', 5000],
  ['visor', 'prism', 'Prism', [3, 1.2, 3.2], 3500], ['visor', 'ember', 'Ember', [3.4, 1.3, 0.3], 3000], ['visor', 'aqua', 'Aqua', [0.3, 3, 2.6], 3000],
  ['hat', 'santa', 'Holiday Hat', null, 4500], ['hat', 'antlers', 'Antlers', null, 4500], ['hat', 'headphones', 'Headphones', null, 5000], ['hat', 'wizard', 'Wizard Hat', null, 6000], ['hat', 'propeller', 'Propeller Cap', null, 4000],
  ['back', 'katana', 'Katana', null, 7000], ['back', 'guitar', 'Neon Guitar', null, 7500], ['back', 'banner', 'Crew Banner', null, 5000],
  ['trail', 'snow', 'Snowfall', [3.2, 3.4, 3.6], 3500], ['trail', 'void', 'Void', [1.2, 0.3, 2.6], 4000], ['trail', 'sunset', 'Sunset', [3.6, 1.4, 0.8], 3500],
  ['car', 'galaxy', 'Galaxy Paint', '#2a2f7a', 4500], ['car', 'pinkchrome', 'Pink Chrome', '#ff6fcf', 5000], ['car', 'matte', 'Matte Black', '#1a1c20', 4000],
];
for (const [slot, id, name, val, price] of SHOP_ITEMS) {
  const it = { slot, id, name, req: { shop: price } };
  if (slot === 'suit' || slot === 'car') it.col = val; if (slot === 'visor') it.glow = val; if (slot === 'trail') it.col = val;
  COSM.push(it); if (slot === 'car') COSM.push({ ...it, slot: 'jet' });
}
function todaysShop() {
  const rnd = seeded(dayIndex() * 7919 + 13), pool = SHOP_ITEMS.slice(), out = [];
  while (out.length < 6 && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  // one shop-only item is always a holiday piece in December
  if (new Date().getMonth() === 11 && !out.some(x => ['santa', 'antlers', 'snow'].includes(x[1]))) out[5] = SHOP_ITEMS.find(x => x[1] === (dayIndex() % 2 ? 'santa' : 'antlers'));
  return out;
}
function renderShopTab() {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), left = Math.max(0, next - now);
  const hh = Math.floor(left / 3600000), mm = Math.floor(left % 3600000 / 60000);
  return `<h3>TODAY'S ITEM SHOP <small>new items in ${hh}h ${mm}m · shop items only show up here</small></h3><div class="shop-grid">${todaysShop().map(([slot, id, name, val, price]) => {
    const own = G.owned.includes(`${slot}:${id}`); const sw = slot === 'visor' || slot === 'trail' ? `rgb(${val.map(v => Math.min(255, v * 70)).join(',')})` : typeof val === 'string' ? val : '#5ee7ff';
    return `<div class="shop-card ${own ? 'own' : ''}" style="--sc:${sw}"><div class="shop-sw"></div><b>${name}</b><span>${{ suit: 'Suit', visor: 'Visor', hat: 'Helmet', back: 'Back', trail: 'Jet trail', car: 'Car & jet paint' }[slot]}</span>${own ? '<button class="btn ghost" disabled>OWNED</button>' : `<button class="btn" data-buy="${slot}:${id}">${price.toLocaleString()} CR</button>`}</div>`;
  }).join('')}</div><div class="note">Bought items go to your Wardrobe tab. Come back tomorrow for different items.</div>`;
}
function bindShopTab() {
  document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const [slot, id] = b.dataset.buy.split(':'), it = SHOP_ITEMS.find(x => x[0] === slot && x[1] === id); if (!it) return;
    if (G.credits < it[4]) { toast(`Need ${it[4].toLocaleString()} CR`, 'red'); return; }
    G.credits -= it[4]; G.owned.push(`${slot}:${id}`); if (slot === 'car') G.owned.push(`jet:${id}`);
    G.look[slot] = id; applyLook(PM, lookCode()); if (P.veh) paintVehicle(P.veh); saveGame();
    toast(`Bought ${it[2]} — equipped`, 'gold'); AU.chime(880, 1320); renderHub();
  });
}
const _renderHubP = renderHub;
renderHub = function () {
  _renderHubP();
  if (HUB.tab === 'pets') { $('hubBody').innerHTML = renderPetsTab(); bindPetsTab(); }
  if (HUB.tab === 'shop') { $('hubBody').innerHTML = renderShopTab(); bindShopTab(); }
};
// extra cosmetics geometry for the new hats/backs
const _applyLookP = applyLook;
applyLook = function (m, code) {
  _applyLookP(m, code); if (!m || !m.extras) return;
  const [, , ha, ba] = String(code || '').split('.'); const ex = m.extras;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; ex.add(o); return o; };
  const red = new THREE.MeshStandardMaterial({ color: 0xc8202e, roughness: 0.7 }), white = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.9 }), dk = m.dark;
  if (ha === 'santa') { add(new THREE.ConeGeometry(0.17, 0.4, 16), red, 0, 2.04, -0.03, -0.35); add(new THREE.TorusGeometry(0.16, 0.05, 8, 20).rotateX(Math.PI / 2), white, 0, 1.87, 0); add(new THREE.SphereGeometry(0.06, 10, 8), white, 0, 2.2, -0.13); }
  if (ha === 'antlers') { const br = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.8 }); for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.02, 0.025, 0.3), br, s * 0.12, 2.0, 0, 0, 0, -s * 0.4); add(new THREE.CylinderGeometry(0.015, 0.02, 0.14), br, s * 0.2, 2.08, 0.02, 0, 0, s * 0.6); } add(new THREE.SphereGeometry(0.04, 8, 6), red, 0, 1.6, 0.2); }
  if (ha === 'headphones') { add(new THREE.TorusGeometry(0.19, 0.025, 8, 24, Math.PI), dk, 0, 1.72, 0); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 14).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5ee7ff, emissive: 0x2a8aa0 }), s * 0.19, 1.62, 0); }
  if (ha === 'wizard') { const pu = new THREE.MeshStandardMaterial({ color: 0x3a2a8a, roughness: 0.7 }); add(new THREE.ConeGeometry(0.2, 0.55, 16), pu, 0, 2.12, 0, -0.15); add(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 24), pu, 0, 1.86, 0); add(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.8, 0.8) }), 0.08, 2.1, 0.15); }
  if (ha === 'propeller') { add(new THREE.SphereGeometry(0.18, 16, 8, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3d7ad8 }), 0, 1.84, 0); const pr = add(new THREE.BoxGeometry(0.4, 0.01, 0.05), new THREE.MeshStandardMaterial({ color: 0xffd36b }), 0, 2.04, 0); pr.userData.spin = 1; ex.userData.spin = pr; }
  if (ba === 'katana') { add(new THREE.BoxGeometry(0.04, 1.1, 0.08), new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 1, roughness: 0.2 }), 0.1, 1.25, -0.3, 0, 0, 0.6); add(new THREE.BoxGeometry(0.06, 0.25, 0.06), dk, -0.2, 0.85, -0.3, 0, 0, 0.6); }
  if (ba === 'guitar') { add(new THREE.BoxGeometry(0.35, 0.45, 0.06), new THREE.MeshStandardMaterial({ color: 0xff4fd8, emissive: 0x801a6a }), 0, 1.1, -0.32, 0, 0, 0.5); add(new THREE.BoxGeometry(0.05, 0.6, 0.04), dk, 0.2, 1.5, -0.32, 0, 0, 0.5); }
  if (ba === 'banner') { add(new THREE.CylinderGeometry(0.015, 0.015, 1.4), dk, 0.15, 1.6, -0.3); add(new THREE.BoxGeometry(0.4, 0.3, 0.01), new THREE.MeshStandardMaterial({ color: G.crew ? G.crew.col : '#5ee7ff', emissive: G.crew ? G.crew.col : '#5ee7ff', emissiveIntensity: 0.3 }), 0.36, 2.1, -0.3); }
};
setInterval(() => { if (PM && PM.extras && PM.extras.userData.spin) PM.extras.userData.spin.rotation.y += 0.5; }, 33);
ACH.push({ id: 'pet1', n: 'Pet Parent', d: 'Hatch your first pet', f: () => G.pets.length >= 1 }, { id: 'petleg', n: 'Legendary Tamer', d: 'Own a Legendary or Mythic pet', f: () => G.pets.some(p => petDef(p.id).r >= 4) }, { id: 'build50', n: 'Architect', d: 'Have 50 build pieces in one city', f: () => Object.values(G.builds || {}).some(l => Array.isArray(l) && l.length >= 50) });
// save codes carry pets, builds and royale stats
const _hubFromSaveP = hubFromSave;
hubFromSave = function (g, merge) {
  _hubFromSaveP(g, merge);
  const pets = Array.isArray(g.pets) ? g.pets.filter(p => isObj(p) && petDef(p.id) && typeof p.u === 'string').map(p => ({ u: p.u.slice(0, 20), id: p.id })) : [];
  if (!merge) { G.pets = pets.slice(0, 80); G.petEq = Array.isArray(g.petEq) ? g.petEq.filter(u => G.pets.some(p => p.u === u)).slice(0, 3) : []; }
  else for (const p of pets) if (G.pets.length < 80 && !G.pets.some(x => x.u === p.u)) G.pets.push(p);
  if (isObj(g.builds)) for (const k in g.builds) if (CITY_SIZES[k] && Array.isArray(g.builds[k])) { const clean = g.builds[k].filter(pc => isObj(pc) && PIECES.some(x => x.id === pc.p) && [pc.x, pc.y, pc.z].every(Number.isFinite)).slice(0, BMAX).map(pc => ({ p: pc.p, x: +pc.x, y: +pc.y, z: +pc.z, r: pc.r | 0, m: clamp(pc.m | 0, 0, BMATS.length - 1) })); if (!merge || !(G.builds[k] || []).length) G.builds[k] = clean; }
  G.royaleWins = merge ? Math.max(G.royaleWins | 0, g.royaleWins | 0) : Math.max(0, g.royaleWins | 0);
  if (Number.isFinite(+g.royaleBest)) G.royaleBest = merge ? Math.min(G.royaleBest || 99, +g.royaleBest) : +g.royaleBest;
  saveGame(); if (running) loadBuilds();
};
Object.assign(window.__AETH, { renderHub, applyLook, PETS, EGGS, hatch, petBonus, petCode, todaysShop, PET_RT });
