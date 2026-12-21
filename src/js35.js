// ================= SECRETS: hidden easter eggs around the city =================
// Nothing on the map points to them. Walk up and press F (or fly through the sky ones).
const EGG_TOTAL_BONUS = 25000;
G.secrets = isObj(G.secrets) ? G.secrets : {};
const _applySaveEgg = applySave; applySave = function (obj) { _applySaveEgg(obj); G.secrets = isObj(obj.g.secrets) ? Object.fromEntries(Object.keys(obj.g.secrets).map(k => [k, 1])) : {}; saveGame(); renderEggCount(); };
const _mergeSaveEgg = mergeSave; mergeSave = function (obj) { _mergeSaveEgg(obj); if (isObj(obj.g.secrets)) for (const k in obj.g.secrets) G.secrets[k] = 1; saveGame(); renderEggCount(); };

function eggTex(lines, w, h, bg, fg, font = 'bold 40px Orbitron') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => { x.font = l.f || font; x.fillText(l.t, w / 2, h * (i + 1) / (lines.length + 1)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const eM = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.1 }, o));
const eGlow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
function eBox(g, w, h, d, m, x, y, z) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; }
function eSph(g, r, m, x, y, z, sx = 1, sy = 1, sz = 1) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; }

// ---- the models ----
const EGG_MODELS = {
  duck() {
    const g = new THREE.Group(), gold = eM(0xffc83a, { metalness: 0.9, roughness: 0.2, emissive: 0x553300, emissiveIntensity: 0.4 });
    eSph(g, 1, gold, 0, 0.9, 0, 1.25, 0.9, 1); eSph(g, 0.62, gold, 0, 1.85, 0.75);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 12).rotateX(Math.PI / 2), eM(0xff7a1a, { metalness: 0.5 })); beak.position.set(0, 1.78, 1.45); g.add(beak);
    eSph(g, 0.09, eM(0x111111), 0.28, 2.0, 1.2); eSph(g, 0.09, eM(0x111111), -0.28, 2.0, 1.2);
    eSph(g, 0.35, gold, 0, 1.1, -1.2, 1, 0.6, 1);
    g.scale.setScalar(1.4); return g;
  },
  door404() {
    const g = new THREE.Group(), frame = eM(0x2a3440, { metalness: 0.6 });
    eBox(g, 0.25, 3.2, 0.4, frame, -0.9, 1.6, 0); eBox(g, 0.25, 3.2, 0.4, frame, 0.9, 1.6, 0); eBox(g, 2.05, 0.25, 0.4, frame, 0, 3.25, 0);
    const tex = eggTex([{ t: '404', f: 'bold 120px Orbitron' }, { t: 'NOT FOUND', f: 'bold 34px Orbitron' }], 256, 384, '#101c28', '#5ee7ff');
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.55, 3, 0.12), [eM(0x101c28), eM(0x101c28), eM(0x101c28), eM(0x101c28), new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshBasicMaterial({ map: tex })]);
    door.position.set(0, 1.5, 0); g.add(door);
    eSph(g, 0.07, eM(0xffd36b, { metalness: 1 }), 0.6, 1.4, 0.1); return g;
  },
  cat() {
    const g = new THREE.Group(), wood = eM(0x7a5233), fur = eM(0xf08a2c, { roughness: 0.9 }), dark = eM(0x2a1a10);
    eBox(g, 2.4, 0.12, 0.7, wood, 0, 0.55, 0); eBox(g, 0.12, 0.55, 0.6, dark, -1.05, 0.27, 0); eBox(g, 0.12, 0.55, 0.6, dark, 1.05, 0.27, 0); eBox(g, 2.4, 0.5, 0.1, wood, 0, 0.95, -0.32);
    const c = new THREE.Group(); c.position.set(0.3, 0.62, 0.05); g.add(c);
    eSph(c, 0.3, fur, 0, 0.16, 0, 1.4, 0.6, 0.85); eSph(c, 0.2, fur, 0.42, 0.18, 0.08);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 8), fur); e.position.set(0.44, 0.38, 0.08 + s * 0.11); c.add(e); }
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 16, Math.PI * 1.2), fur); tail.position.set(-0.35, 0.08, 0.12); tail.rotation.x = Math.PI / 2; c.add(tail);
    g.userData.zzz = true; return g;
  },
  vending() {
    const g = new THREE.Group();
    eBox(g, 1.3, 2.2, 0.9, eM(0xb8202e, { metalness: 0.4 }), 0, 1.1, 0);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.5), new THREE.MeshBasicMaterial({ map: eggTex([{ t: 'OUT OF', f: 'bold 44px Orbitron' }, { t: 'ORDER', f: 'bold 44px Orbitron' }, { t: 'since 2077', f: '600 28px Rajdhani' }], 256, 360, '#1a0a0e', '#ff5a76') }));
    front.position.set(-0.08, 1.3, 0.46); g.add(front);
    eBox(g, 0.18, 0.5, 0.05, eM(0x222222), 0.52, 1.3, 0.46); eBox(g, 0.9, 0.2, 0.05, eM(0x111111), -0.08, 0.35, 0.46); return g;
  },
  ufo() {
    const g = new THREE.Group(), hull = eM(0xb9c4cf, { metalness: 0.9, roughness: 0.25 });
    eSph(g, 9, hull, 0, 0, 0, 1, 0.22, 1); eSph(g, 3.6, new THREE.MeshStandardMaterial({ color: 0x9ff7c8, transparent: true, opacity: 0.55, roughness: 0.05, emissive: 0x2aff9a, emissiveIntensity: 0.4 }), 0, 1.6, 0, 1, 0.8, 1);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; eSph(g, 0.45, eGlow(0.6, 3.2, 1.4), Math.cos(a) * 8, -0.3, Math.sin(a) * 8); }
    const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 1), transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = -31; g.add(beam); g.userData.spin = 0.6; return g;
  },
  sign() {
    const g = new THREE.Group(), wood = eM(0x5a3a22);
    eBox(g, 0.25, 3.6, 0.25, wood, 0, 1.8, 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 0.15), [wood, wood, wood, wood, new THREE.MeshBasicMaterial({ map: eggTex([{ t: 'HERE BE DRAGONS', f: 'bold 46px Orbitron' }, { t: 'turn back, traveller', f: 'italic 600 38px Rajdhani' }], 512, 240, '#3b2716', '#ffd9a0') }), wood]);
    b.position.set(0, 3.1, 0.15); b.rotation.z = 0.06; g.add(b); return g;
  },
  plaque() {
    const g = new THREE.Group();
    eBox(g, 1.8, 1.1, 0.6, eM(0x8d969e, { roughness: 0.9 }), 0, 0.55, 0);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshStandardMaterial({ map: eggTex([{ t: 'AETHERIA', f: 'bold 54px Orbitron' }, { t: 'dreamed up by', f: '600 30px Rajdhani' }, { t: 'hliwaterlemon-cloud', f: 'bold 34px Rajdhani' }], 512, 256, '#6b4a1c', '#ffe2a0'), metalness: 0.8, roughness: 0.3 }));
    p.position.set(0, 0.62, 0.31); p.rotation.x = -0.12; g.add(p); return g;
  },
  booth() {
    const g = new THREE.Group(), red = eM(0xc41e2a, { metalness: 0.3 }), glass = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.3, roughness: 0.05 });
    eBox(g, 1.2, 0.15, 1.2, red, 0, 0.07, 0); eBox(g, 1.25, 0.3, 1.25, red, 0, 2.75, 0);
    for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) eBox(g, 0.1, 2.6, 0.1, red, x, 1.35, z);
    eBox(g, 1.0, 2.4, 0.03, glass, 0, 1.35, 0.55); eBox(g, 1.0, 2.4, 0.03, glass, 0, 1.35, -0.55); eBox(g, 0.03, 2.4, 1.0, glass, 0.55, 1.35, 0);
    eBox(g, 0.35, 0.5, 0.2, eM(0x111111), -0.4, 1.5, 0);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.22), new THREE.MeshBasicMaterial({ map: eggTex([{ t: 'TELEPHONE', f: 'bold 40px Orbitron' }], 256, 56, '#111', '#fff6d0') }));
    top.position.set(0, 2.75, 0.64); g.add(top); return g;
  },
  island() {
    const g = new THREE.Group(), rock = eM(0x6d6259, { roughness: 0.95 }), grass = eM(0x5bbf4a, { roughness: 0.9 });
    const r = new THREE.Mesh(new THREE.ConeGeometry(14, 22, 9), rock); r.rotation.x = Math.PI; r.position.y = -11; g.add(r);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(14.2, 14, 1.2, 18), grass); g.add(t);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 9, 8), eM(0x8a6640)); trunk.position.set(-4, 5, -3); trunk.rotation.z = 0.15; g.add(trunk);
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 1.2), eM(0x2f9a3a)); l.position.set(-4.7, 9.6, -3); l.rotation.y = i / 6 * Math.PI * 2; l.rotation.z = -0.35; l.translateX(2.3); g.add(l); }
    const chest = new THREE.Group(); chest.position.set(3, 0.6, 2); g.add(chest);
    eBox(chest, 1.6, 0.9, 1, eM(0x7a4a22), 0, 0.45, 0); eBox(chest, 1.65, 0.35, 1.05, eM(0x8f5a2a), 0, 1.05, 0); eBox(chest, 0.3, 0.3, 0.05, eM(0xffd36b, { metalness: 1 }), 0, 0.8, 0.53);
    return g;
  },
};

// ---- the secrets ----
const SECRETS = [
  { id: 'duck', name: 'The Golden Duck', air: true, r: 9, cr: 5000, text: 'A golden rubber duck sits on the very top of the Spire. Nobody knows how it got up here. Quack.', sfx: () => { AU.zap(520, 0.12, 0.12, 'square'); setTimeout(() => AU.zap(440, 0.14, 0.12, 'square'), 140); } },
  { id: 'door404', name: 'Door 404', r: 2.6, cr: 1500, label: 'Open the door', text: 'You open the door. There is nothing behind it. This door was not found.', sfx: () => AU.zap(200, 0.3, 0.1, 'sawtooth') },
  { id: 'cat', name: 'The Park Cat', r: 2.6, cr: 1000, label: 'Pet the cat', text: 'The cat opens one eye, looks at you, and goes back to sleep. Typical.', sfx: () => { for (let i = 0; i < 6; i++) setTimeout(() => AU.zap(48 + Math.random() * 6, 0.09, 0.08, 'sawtooth'), i * 95); } },
  { id: 'vending', name: 'Rooftop Vending Machine', r: 2.6, cr: 2500, label: 'Kick the vending machine', text: 'OUT OF ORDER since 2077. You kick it anyway — a dusty can of Aether Cola drops out.', sfx: () => { AU.noise(0.25, 0.3, 300, 'lowpass'); setTimeout(() => AU.zap(900, 0.08, 0.08, 'triangle'), 300); } },
  { id: 'ufo', name: 'Close Encounter', air: true, r: 16, cr: 6000, text: '“We come in peace. Also, your parking is terrible.” The saucer hums and ignores you.', sfx: () => { for (let i = 0; i < 5; i++) setTimeout(() => AU.zap(300 + i * 160, 0.25, 0.07, 'sine'), i * 120); } },
  { id: 'sign', name: 'Edge of the World', r: 3, cr: 1500, label: 'Read the sign', text: 'HERE BE DRAGONS. Turn back, traveller. (There are no dragons. Probably.)', sfx: () => AU.noise(0.5, 0.15, 500, 'lowpass') },
  { id: 'plaque', name: 'The Founder’s Plaque', r: 2.6, cr: 2000, label: 'Read the plaque', text: 'AETHERIA — dreamed up by hliwaterlemon-cloud. Thanks for exploring every corner.', sfx: () => AU.chime(660, 990) },
  { id: 'booth', name: 'Wrong Number', r: 2.6, cr: 2000, label: 'Answer the phone', text: '“Hello? Is this the pizza place?” …Click. Wrong number. Who even put a phone box up here?', sfx: () => AU.zap(1200, 0.05, 0.05, 'square') },
  { id: 'island', name: 'Secret Garden', air: true, r: 18, cr: 10000, text: 'A tiny floating island hidden above the clouds, with one palm tree and a treasure chest. It is full of credits.', sfx: () => AU.chime(780, 1170) },
  { id: 'konami', name: 'Old-School Cheat', cr: 3000, text: '↑ ↑ ↓ ↓ ← → ← → B A — the city remembers. Rainbow mode for 60 seconds!', sfx: () => { for (let i = 0; i < 8; i++) setTimeout(() => AU.zap(400 + i * 120, 0.06, 0.06, 'square'), i * 70); } },
  { id: 'knock', name: 'Nosy Neighbour', cr: 2000, text: 'You knocked five times. A voice shouts: “I SAID SOMEONE LIVES HERE! GO AWAY!”', sfx: () => AU.noise(0.4, 0.3, 700, 'bandpass') },
];
const SECRETD = Object.fromEntries(SECRETS.map(e => [e.id, e]));
const eggFound = () => SECRETS.filter(e => G.secrets[e.id]).length;

// ---- places (worked out from the generated city, so they fit every city size) ----
const EG = { placed: false, objs: [], near: null, rain: 0, knocks: {}, konami: [] };
function eggPlace() {
  if (EG.placed || !footprints.length) return; EG.placed = true;
  const c = N / 2, spire = footprints.find(f => f.spire);
  const put = (id, x, y, z, ry = 0) => { const e = SECRETD[id], g = EGG_MODELS[id](); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); e.pos = new THREE.Vector3(x, y, z); e.obj = g; EG.objs.push(e); };
  // 1. golden duck on the summit of the Spire
  if (spire) { const x = spire.x + 9, z = spire.z + 4; put('duck', x, surfaceBelow(x, spire.h + 200, z) + 0.2, z, 0.8); }
  // 2. a lonely door standing in a plaza
  const plaza = (() => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (blockType[j * N + i] === 2 && Math.abs(i - c) + Math.abs(j - c) > 1) return [i, j]; return [c - 1, c - 1]; })();
  { const x = bc(plaza[0]) + 26, z = bc(plaza[1]) - 26; put('door404', x, surfaceBelow(x, 30, z), z, 0.4); }
  // 3. cat asleep on a park bench, beside a park path
  const park = (() => { let best = null; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (blockType[j * N + i] === 1) { const d = Math.abs(i - c) + Math.abs(j - c); if (!best || d > best[2]) best = [i, j, d]; } return best || [c, c - 1]; })();
  { const x = bc(park[0]) + 11, z = bc(park[1]) + 2.4; put('cat', x, surfaceBelow(x, 30, z), z, Math.PI); }
  // 4/8. vending machine and phone box on two mid-height flat rooftops
  const roofs = footprints.filter(f => !f.round && !f.spire && f.h > 35 && f.h < 110 && f.w > 14 && f.d > 14).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  const roofTop = (f) => surfaceBelow(f.x, f.h + 60, f.z);
  if (roofs.length) { const f = roofs[Math.floor(roofs.length * 0.3)]; put('vending', f.x + 1.5, roofTop(f), f.z, 2.2); }
  if (roofs.length > 1) { const f = roofs[Math.floor(roofs.length * 0.75)]; put('booth', f.x - 1, roofTop(f), f.z + 1, -0.6); }
  // 5. UFO parked high over a corner of the city
  put('ufo', -HALF * 0.82, 560, HALF * 0.78);
  // 6. warning sign out at the far edge of the promenade
  { const x = HALF + R / 2 + PROM * 0.62, z = -HALF * 0.55; put('sign', x, surfaceBelow(x, 30, z), z, -Math.PI / 2); }
  // 7. founder's plaque tucked by the base of the Spire
  if (spire) { const x = spire.x + 33, z = spire.z + 33; put('plaque', x, surfaceBelow(x, 4, z), z, Math.PI / 4); }
  // 9. floating island above the clouds
  put('island', HALF * 0.9, 820, -HALF * 0.92, 0.3);
}

// ---- finding ----
const eggBanner = document.createElement('div'); eggBanner.id = 'eggBanner'; document.body.appendChild(eggBanner);
const eggPr = document.createElement('div'); eggPr.id = 'eggPrompt'; eggPr.className = 'hidden'; document.body.appendChild(eggPr);
const eggCss = document.createElement('style');
eggCss.textContent = `#eggPrompt{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:10px 18px 10px 10px;border-radius:14px;background:rgba(20,14,4,.8);border:1px solid rgba(255,211,107,.6);font:600 17px Rajdhani;color:#fff4d8;pointer-events:none;z-index:6;backdrop-filter:blur(6px);white-space:nowrap}
#eggPrompt b{font:900 16px Orbitron;color:#1c1202;background:#ffd36b;border-radius:8px;padding:5px 11px}#eggPrompt.hidden{display:none}
#eggBanner{position:fixed;left:50%;top:88px;transform:translate(-50%,-30px);opacity:0;pointer-events:none;z-index:30;min-width:340px;max-width:560px;padding:16px 24px 18px;border-radius:18px;text-align:center;background:linear-gradient(160deg,rgba(40,28,6,.92),rgba(10,14,22,.92));border:1px solid rgba(255,211,107,.7);box-shadow:0 0 40px rgba(255,190,60,.35);transition:opacity .35s,transform .35s;color:#fff4d8}
#eggBanner.on{opacity:1;transform:translate(-50%,0)}#eggBanner .et{font:800 12px Orbitron;letter-spacing:.3em;color:#ffd36b}#eggBanner h3{margin:6px 0 6px;font:900 24px Orbitron}#eggBanner p{margin:0;font:500 17px Rajdhani;opacity:.92}#eggBanner .er{margin-top:8px;font:800 14px Orbitron;color:#ffd36b}
#eggCount{font:700 14px Orbitron;letter-spacing:.12em;color:#ffd36b;margin:-4px 0 10px;text-align:center}`;
document.head.appendChild(eggCss);
let eggBannerT = 0;
function showEggBanner(e, fresh) {
  const n = eggFound();
  eggBanner.innerHTML = `<div class="et">${fresh ? `SECRET FOUND · ${n} / ${SECRETS.length}` : 'SECRET · ALREADY FOUND'}</div><h3>${e.name}</h3><p>${e.text}</p>${fresh ? `<div class="er">+${e.cr.toLocaleString()} CR</div>` : ''}`;
  eggBanner.classList.add('on'); clearTimeout(eggBannerT); eggBannerT = setTimeout(() => eggBanner.classList.remove('on'), 6500);
}
function findEgg(id) {
  const e = SECRETD[id]; if (!e) return; const fresh = !G.secrets[id];
  e.sfx && e.sfx();
  if (fresh) {
    G.secrets[id] = 1; earn(e.cr, 'secret', 'gold', false); emit((e.pos || P.pos).clone().setY((e.pos || P.pos).y + 1.5), 36, COL.gold, 6, 0.8, 0.7, 1);
    saveGame(); renderEggCount();
    if (eggFound() === SECRETS.length) setTimeout(() => {
      earn(EGG_TOTAL_BONUS, 'secret', 'gold', false); saveGame(); AU.chime(880, 1320);
      eggBanner.innerHTML = `<div class="et">ALL ${SECRETS.length} SECRETS FOUND</div><h3>Secret Keeper</h3><p>You found every hidden thing in AETHERIA. The city tips its hat to you.</p><div class="er">+${EGG_TOTAL_BONUS.toLocaleString()} CR</div>`;
      eggBanner.classList.add('on'); clearTimeout(eggBannerT); eggBannerT = setTimeout(() => eggBanner.classList.remove('on'), 8000);
    }, 7000);
  }
  showEggBanner(e, fresh);
  if (id === 'konami') EG.rain = 60;
}
function renderEggCount() { const el = $('eggCount'); if (el) el.textContent = `SECRETS FOUND · ${eggFound()} / ${SECRETS.length}`; }
{ const h = document.querySelector('#pause .card h1'); if (h) { const d = document.createElement('div'); d.id = 'eggCount'; h.after(d); renderEggCount(); } }

let eggAirCd = 0;
setInterval(() => {
  if (!running) return;
  eggPlace();
  EG.near = null;
  if (paused || P.dead || (typeof IN !== 'undefined' && IN.active)) { eggPr.classList.add('hidden'); return; }
  const me = P.mode === 'foot' ? P.pos.clone().setY(P.pos.y + 1) : (P.veh ? P.veh.pos : P.pos);
  for (const e of EG.objs) {
    const d = e.pos.distanceTo(me);
    if (e.air) { if (d < e.r && performance.now() > eggAirCd && !G.secrets[e.id]) { eggAirCd = performance.now() + 3000; findEgg(e.id); } else if (d < e.r && P.mode === 'foot' && !EG.near) EG.near = e; }
    else if (P.mode === 'foot' && d < e.r) EG.near = e;
  }
  const pt = $('inPrompt');
  if (EG.near && (!pt || pt.classList.contains('hidden'))) { eggPr.innerHTML = `<b>F</b>${EG.near.label || 'Look closer'}`; eggPr.classList.remove('hidden'); }
  else { eggPr.classList.add('hidden'); if (pt && !pt.classList.contains('hidden')) EG.near = null; }
}, 100);
addEventListener('keydown', (e) => {
  if (!running || e.repeat) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  // Konami code works anywhere (B opens the shop on the way, so it's read before the pause check)
  const K = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
  EG.konami.push(e.code); if (EG.konami.length > K.length) EG.konami.shift();
  if (EG.konami.length === K.length && EG.konami.every((c, i) => c === K[i])) {
    EG.konami = []; if (!$('shop').classList.contains('hidden')) closePanel('shop'); findEgg('konami'); return;
  }
  if (paused) return;
  if (e.code === 'KeyF' && P.mode === 'foot' && !IN.active && !promptTarget) {
    const me = P.pos.clone().setY(P.pos.y + 1); let best = null, bd = 1e9;
    for (const o of EG.objs) { const d = o.pos.distanceTo(me); if (d < o.r && d < bd) { bd = d; best = o; } }
    EG.near = best; if (!best) return;
    const v = nearestVehicle(); if (v && v.pos.distanceTo(P.pos) < 2.0) return;
    e.stopImmediatePropagation(); e.preventDefault(); findEgg(EG.near.id); eggPr.classList.add('hidden');
  }
}, true);
// knocking on the same neighbour's door five times in a Residences corridor
const _toastEgg = toast;
toast = function (msg, cls) {
  const m = typeof msg === 'string' && /^Apartment (.+) is private — someone lives here$/.exec(msg);
  if (m) { const k = EG.knocks[m[1]] = (EG.knocks[m[1]] || 0) + 1; AU.zap(140, 0.06, 0.1, 'square'); if (k === 5) { EG.knocks[m[1]] = 0; findEgg('knock'); return; } if (k === 3) msg = `Apartment ${m[1]} is private — someone lives here. (They sound annoyed…)`; }
  return _toastEgg(msg, cls);
};

// ---- little bits of life: bobbing duck, spinning UFO, snoring cat, ringing phone, rainbow mode ----
const _updateHUDEgg = updateHUD;
updateHUD = function (dt) {
  _updateHUDEgg(dt);
  if (!EG.placed) return;
  const t = performance.now() / 1000;
  for (const e of EG.objs) {
    const g = e.obj; if (!g) continue;
    if (e.id === 'duck') { g.position.y = e.pos.y + Math.sin(t * 2) * 0.15; g.rotation.y += dt * 0.6; }
    if (e.id === 'ufo') { g.rotation.y += dt * 0.6; g.position.y = e.pos.y + Math.sin(t * 0.8) * 3; }
    if (e.id === 'island') g.position.y = e.pos.y + Math.sin(t * 0.4) * 2;
  }
  const me = P.mode === 'foot' ? P.pos : (P.veh ? P.veh.pos : P.pos);
  const cat = SECRETD.cat, booth = SECRETD.booth;
  if (cat.pos && Math.random() < dt * 0.8 && cat.pos.distanceTo(me) < 30) emit(cat.pos.clone().add(new THREE.Vector3(0.6, 1.2, 0)), 1, COL.white, 0.6, 2, 1.1, -0.6);
  if (booth.pos && booth.pos.distanceTo(me) < 26 && !G.secrets.booth && (t % 4) < dt * 1.5) { AU.zap(1300, 0.05, 0.03, 'square'); setTimeout(() => AU.zap(1300, 0.05, 0.03, 'square'), 120); }
  if (EG.rain > 0) {
    EG.rain -= dt; const h = (t * 0.5) % 1, col = new THREE.Color().setHSL(h, 1, 0.6).multiplyScalar(2.5);
    emit((P.mode === 'foot' ? P.pos.clone().setY(P.pos.y + 1) : (P.veh ? P.veh.pos.clone() : P.pos.clone())), 2, col, 1.5, 1.2, 1.6, 0);
  }
};
Object.assign(window.__AETH, { SECRETS, EG, findEgg, eggPlace, toast });
