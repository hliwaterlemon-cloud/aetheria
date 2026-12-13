// ================= BUILDING INTERIORS =================
// Every building gets a glowing door. Press F at a door to go inside a procedurally furnished interior
// (lobby + elevator to any floor or the roof). Interiors are built on demand far outside the city
// (x/z ≈ 40 km) where the camera's far plane hides the city, so they cost almost nothing to render.
const IBASE = 40000;
const BT = {
  office: { name: 'Offices', col: '#5ee7ff', wall: 0xe9edf1, floor: 0x3b3f46, accent: [0.4, 2.2, 3.2] },
  apartment: { name: 'Residences', col: '#ffd36b', wall: 0xf1e7da, floor: 0x6b4a32, accent: [3.2, 2.2, 0.8] },
  hotel: { name: 'Hotel', col: '#ff9ad5', wall: 0xeadfe6, floor: 0x4a2a36, accent: [3.0, 1.2, 2.4] },
  shop: { name: 'Mall', col: '#c6ff4d', wall: 0xf4f6f2, floor: 0xd8d6cf, accent: [1.8, 3.2, 0.6] },
  cafe: { name: 'Café', col: '#ffa94d', wall: 0xe8dccb, floor: 0x5a3b24, accent: [3.2, 1.6, 0.5] },
  lab: { name: 'Labs', col: '#b48cff', wall: 0xe6e9f2, floor: 0x2a2f3a, accent: [2.0, 1.0, 3.4] },
};
const NAME_A = ['Helix', 'Nova', 'Lumen', 'Cascade', 'Aurora', 'Quanta', 'Verdant', 'Solace', 'Zenith', 'Halcyon', 'Prism', 'Orchid', 'Meridian', 'Celest', 'Vireo', 'Arc', 'Tidal', 'Ember', 'Nimbus', 'Sable', 'Opal', 'Iris', 'Kepler', 'Lyra'];
const NAME_B = { office: ['Tower', 'Exchange', 'Center', 'Works', 'House'], apartment: ['Residences', 'Heights', 'Gardens', 'Lofts', 'Court'], hotel: ['Grand Hotel', 'Suites', 'Inn', 'Palace'], shop: ['Mall', 'Galleria', 'Arcade', 'Market'], cafe: ['Café', 'Roastery', 'Tea House', 'Bistro'], lab: ['Labs', 'Institute', 'Research', 'Dynamics'] };
const hsh = (n) => { n = (n ^ 61) ^ (n >>> 16); n = Math.imul(n, 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
let DOORS = [], DGRID = new Map();
const dKey = (x, z) => `${Math.floor(x / 50)},${Math.floor(z / 50)}`;

function doorInfo(bid) {
  const f = footprints[bid];
  const r = hsh(bid * 7 + 3), r2 = hsh(bid * 13 + 5);
  let type;
  if (f.spire) type = 'office';
  else if (f.h > 160) type = r < 0.45 ? 'office' : r < 0.7 ? 'hotel' : 'apartment';
  else if (f.h > 60) type = r < 0.35 ? 'apartment' : r < 0.6 ? 'office' : r < 0.75 ? 'hotel' : r < 0.88 ? 'lab' : 'shop';
  else type = r < 0.3 ? 'shop' : r < 0.55 ? 'cafe' : r < 0.75 ? 'apartment' : r < 0.9 ? 'lab' : 'office';
  const name = f.spire ? 'Aether Spire' : `${NAME_A[Math.floor(r2 * NAME_A.length)]} ${NAME_B[type][Math.floor(hsh(bid * 17 + 1) * NAME_B[type].length)]}`;
  const floors = Math.max(2, Math.floor(f.h / 4.2));
  return { type, name, floors };
}
function buildDoors() {
  DOORS = []; DGRID = new Map();
  const items = { frame: [], glass: [], sign: [], canopy: [] };
  const lim = LAND - 6;
  footprints.forEach((f, bid) => {
    const ex = f.ex || f.w / 2, ez = f.ez || f.d / 2;
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
    const start = Math.floor(hsh(bid * 31 + 9) * 4);
    for (let q = 0; q < 4; q++) {
      const [nx, nz] = dirs[(start + q) % 4]; const e = nx ? ex : ez;
      const ok = (s) => { const px = f.x + nx * (e + s), pz = f.z + nz * (e + s); return Math.abs(px) < lim && Math.abs(pz) < lim && !pointInCols(px, 1.0, pz, 0.6); };
      if (!(ok(2.5) && ok(6) && ok(10))) continue;
      const dx = f.x + nx * (e + 0.06), dz = f.z + nz * (e + 0.06), ry = Math.atan2(nx, nz);
      const info = doorInfo(bid);
      const d = { bid, x: dx, z: dz, nx, nz, ry, ...info, h: f.h, ex, ez, round: !!f.round };
      DOORS.push(d); const k = dKey(dx, dz); if (!DGRID.has(k)) DGRID.set(k, []); DGRID.get(k).push(d);
      const tx = Math.cos(ry), tz = -Math.sin(ry); // tangent along the wall
      const ac = new THREE.Color(...BT[info.type].accent);
      const W2 = 1.45, HH = 3.3;
      items.frame.push({ x: dx + tx * W2, y: 0, z: dz + tz * W2, sx: 0.22, sy: HH, sz: 0.22, r: ry, c: ac });
      items.frame.push({ x: dx - tx * W2, y: 0, z: dz - tz * W2, sx: 0.22, sy: HH, sz: 0.22, r: ry, c: ac });
      items.frame.push({ x: dx, y: HH, z: dz, sx: W2 * 2 + 0.22, sy: 0.22, sz: 0.22, r: ry, c: ac });
      items.glass.push({ x: dx, y: 0, z: dz, sx: W2 * 2, sy: HH, sz: 0.08, r: ry, c: new THREE.Color(0.05, 0.12, 0.16) });
      items.canopy.push({ x: dx + nx * 1.1, y: HH + 0.35, z: dz + nz * 1.1, sx: W2 * 2 + 1.6, sy: 0.18, sz: 2.4, r: ry, c: new THREE.Color(0.75, 0.78, 0.8) });
      items.sign.push({ x: dx + nx * 2.25, y: HH + 0.22, z: dz + nz * 2.25, sx: W2 * 2 + 1.6, sy: 0.12, sz: 0.12, r: ry, c: ac });
      break;
    }
  });
  // make every building name unique: repeats get a numeral (Celest Residences II, III, …)
  const seen = new Map();
  for (const d of DOORS) { const n = (seen.get(d.name) || 0) + 1; seen.set(d.name, n); if (n > 1) d.name = `${d.name} ${ROMAN(n)}`; }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const glowM = glowMaterial();
  const glassM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.85, emissive: 0x0a2230, emissiveIntensity: 0.6 });
  const canM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.6 });
  instChunked(box, glowM, items.frame, false, false);
  instChunked(box, glowM, items.sign, false, false);
  instChunked(box, glassM, items.glass, false, true);
  instChunked(box, canM, items.canopy, true, true);
}
function nearDoor(x, z, maxD = 2.6) {
  let best = null, bd = maxD;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const arr = DGRID.get(`${Math.floor(x / 50) + i},${Math.floor(z / 50) + j}`); if (!arr) continue;
    for (const d of arr) { const dd = Math.hypot(d.x + d.nx * 0.6 - x, d.z + d.nz * 0.6 - z); if (dd < bd) { bd = dd; best = d; } }
  }
  return best;
}
const doorOf = (bid) => DOORS.find(d => d.bid === bid);

// ---------------- interior state ----------------
const IN = { active: false, door: null, floor: 0, group: null, cols: [], inter: [], O: new THREE.Vector3(), W: 20, D: 20, H: 4.2, outPos: new THREE.Vector3(), saved: null, looted: new Map(), skyTex: null, objs: [], t: 0, tvT: 0 };

// shared geometries / materials for furniture (created once)
const IG = { box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 20).translate(0, 0.5, 0), sph: new THREE.SphereGeometry(0.5, 16, 12).translate(0, 0.5, 0) };
const IM = {
  std: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.05 }),
  shiny: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.7 }),
  glow: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  glass: new THREE.MeshStandardMaterial({ color: 0xa8dcff, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.32, depthWrite: false, emissive: 0x0a2a3a, emissiveIntensity: 0.35 }),
};
function skylineTex(night) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  if (night) { g.addColorStop(0, '#050a18'); g.addColorStop(0.6, '#13213d'); g.addColorStop(1, '#2a2a40'); }
  else { g.addColorStop(0, '#4f8fd8'); g.addColorStop(0.6, '#a8d2f2'); g.addColorStop(1, '#e8f2f6'); }
  x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  let s = 12345; const rr = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let layer = 0; layer < 3; layer++) {
    const shade = night ? ['#0d1426', '#0a0f1d', '#070b15'][layer] : ['#9fb4c6', '#7f97ab', '#5f778c'][layer];
    for (let bx = -20; bx < 1024;) {
      const w = 24 + rr() * 70, h = 80 + rr() * (180 + layer * 60) + layer * 40; const y = 512 - h;
      x.fillStyle = shade; x.fillRect(bx, y, w, h);
      if (night || layer === 2) for (let wy = y + 8; wy < 500; wy += 9) for (let wx = bx + 4; wx < bx + w - 4; wx += 7) if (rr() < (night ? 0.32 : 0.08)) { x.fillStyle = night ? (rr() < 0.7 ? '#ffd9a0' : '#a8e4ff') : '#cfe6f4'; x.fillRect(wx, wy, 3, 4); }
      if (rr() < 0.25) { x.fillStyle = night ? '#5ee7ff' : '#ffffff'; x.fillRect(bx, y, w, 2); }
      bx += w + rr() * 8;
    }
  }
  if (!night) { x.fillStyle = 'rgba(80,140,60,0.9)'; for (let i = 0; i < 60; i++) { x.beginPath(); x.arc(rr() * 1024, 500 + rr() * 14, 10 + rr() * 16, 0, TAU); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
const SKY = { day: null, night: null };
function textPlane(lines, w, h, opts = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * 128); c.height = Math.round(h * 128); const x = c.getContext('2d');
  x.fillStyle = opts.bg || 'rgba(6,16,26,0.92)'; x.fillRect(0, 0, c.width, c.height);
  if (opts.border) { x.strokeStyle = opts.border; x.lineWidth = 10; x.strokeRect(5, 5, c.width - 10, c.height - 10); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((ln, i) => { const big = i === 0; x.font = `${big ? 800 : 600} ${Math.round(c.height / (n + 1) * (big ? 0.62 : 0.42))}px Orbitron, Arial, sans-serif`; x.fillStyle = big ? (opts.col || '#5ee7ff') : '#eaf6ff'; x.fillText(ln, c.width / 2, c.height * (i + 0.75) / (n + 0.5)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: !!opts.transparent }));
  return m;
}

// ---------------- floor builder ----------------
function interiorOrigin(bid, floor) { const idx = (bid * 131 + floor * 7919) % 4096; return new THREE.Vector3(IBASE + (idx % 64) * 220, 0, IBASE + Math.floor(idx / 64) * 220); }
function clearInterior() {
  if (!IN.group) return;
  const shared = new Set(Object.values(IM)), sg = new Set(Object.values(IG));
  IN.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.material && !shared.has(o.material)) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.geometry && !sg.has(o.geometry) && !o.isInstancedMesh) o.geometry.dispose(); });
  scene.remove(IN.group); IN.group = null; IN.cols = []; IN.inter = []; IN.objs = []; IN.doors = []; IN.bedSpot = null; IN.trophySpot = null; IN.saleSpot = null;
}
function buildFloor(door, floor) {
  clearInterior();
  const bid = door.bid, type = door.type, T = BT[type], O = interiorOrigin(bid, floor); IN.O.copy(O);
  const lobby = floor === 0;
  const apt = type === 'apartment' && !lobby;
  const W = clamp(door.ex * 2 * 0.9, 18, apt ? 28 : 46), D = clamp(door.ez * 2 * 0.9, 18, apt ? 26 : 46), H = lobby ? 6.6 : 4.2;
  IN.W = W; IN.D = D; IN.H = H; IN.doors = []; IN.bedSpot = null; IN.trophySpot = null; IN.saleSpot = null;
  const grp = new THREE.Group(); IN.group = grp; scene.add(grp);
  let s = (bid * 977 + floor * 131 + 7) % 2147483647 || 1; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const L = { std: [], shiny: [], glow: [], cyl: [], sph: [], glass: [] };
  const C3 = (h) => new THREE.Color(h);
  const HDR = (a, k = 1) => new THREE.Color(a[0] * k, a[1] * k, a[2] * k);
  // add helpers — local coords (room centre at 0,0; front wall at z=-D/2, back wall at z=+D/2)
  const solid = (x, y, z, sx, sy, sz) => IN.cols.push([O.x + x - sx / 2, y, O.z + z - sz / 2, O.x + x + sx / 2, y + sy, O.z + z + sz / 2]);
  const bx = (x, y, z, sx, sy, sz, c, opt = {}) => { (opt.list ? L[opt.list] : L.std).push({ x: O.x + x, y, z: O.z + z, sx, sy, sz, r: opt.r || 0, c: c instanceof THREE.Color ? c : C3(c) }); if (opt.solid) { const q = Math.abs(Math.sin(opt.r || 0)) > 0.5; solid(x, y, z, q ? sz : sx, sy, q ? sx : sz); } };
  const gl = (x, y, z, sx, sy, sz, c, r = 0) => L.glow.push({ x: O.x + x, y, z: O.z + z, sx, sy, sz, r, c });
  const cy = (x, y, z, d, h, c, solidR) => { L.cyl.push({ x: O.x + x, y, z: O.z + z, sx: d, sy: h, sz: d, r: 0, c: c instanceof THREE.Color ? c : C3(c) }); if (solidR) solid(x, y, z, d * 0.8, h, d * 0.8); };
  const sp = (x, y, z, d, c, hgt) => L.sph.push({ x: O.x + x, y, z: O.z + z, sx: d, sy: hgt || d, sz: d, r: 0, c: c instanceof THREE.Color ? c : C3(c) });
  const inter = (x, z, label, act, y = 0, r = 2.2) => IN.inter.push({ x: O.x + x, y, z: O.z + z, label, act, r });
  const plant = (x, z, k = 1) => { cy(x, 0, z, 0.9 * k, 0.8 * k, 0xd9d4cc, true); sp(x, 0.7 * k, z, 1.3 * k, 0x2f6b2a, 1.5 * k); sp(x + 0.25 * k, 1.3 * k, z - 0.15 * k, 0.9 * k, 0x3f8a33); };
  const chair = (x, z, ry, c = 0x2b2f36) => { bx(x, 0.45, z, 0.55, 0.08, 0.55, c, { r: ry }); bx(x - Math.sin(ry) * 0.26, 0.45, z - Math.cos(ry) * 0.26, 0.55, 0.55, 0.08, c, { r: ry }); cy(x, 0, z, 0.08, 0.45, 0x888888); };
  const sofa = (x, z, ry, len, c) => { const r = ry, sx = Math.abs(Math.sin(r)) > 0.5; bx(x, 0, z, len, 0.45, 0.9, c, { r, solid: true }); bx(x - Math.sin(r) * 0.38, 0.45, z - Math.cos(r) * 0.38, len, 0.5, 0.18, c, { r }); };
  const lightPanel = (x, z, w = 2.4, d = 0.7) => gl(x, H - 0.06, z, w, 0.05, d, new THREE.Color(2.6, 2.5, 2.2));
  const wallC = C3(T.wall), floorC = C3(T.floor);

  // ---- shell: floor, ceiling, walls with window bands and a skyline outside ----
  bx(0, -0.2, 0, W + 1.4, 0.2, D + 1.4, floorC);
  bx(0, H, 0, W + 1.4, 0.25, D + 1.4, C3(0xf2f2f0));
  solid(0, H, 0, W + 2, 1, D + 2);
  const winLo = lobby ? 0.4 : 0.9, winHi = H - 0.5;
  const wall = (x, z, len, rotY, windows, doorGap) => {
    // a wall along local X (rotated by rotY). Builds lower sill, upper lintel and mullions, or a solid wall.
    const ax = Math.cos(rotY), az = -Math.sin(rotY);
    const seg = (a, b, y0, y1, c) => { const m = (a + b) / 2, l = b - a; if (l <= 0.01) return; bx(x + ax * m, y0, z + az * m, l, y1 - y0, 0.35, c, { r: rotY }); };
    const half = len / 2;
    const gaps = doorGap ? [[-doorGap / 2, doorGap / 2]] : [];
    const parts = []; let cur = -half; for (const g of gaps) { parts.push([cur, g[0]]); cur = g[1]; } parts.push([cur, half]);
    // collision for the whole wall except the door gap
    for (const [a, b] of parts) { const m = (a + b) / 2, l = b - a; if (l > 0.01) solid(x + ax * m, 0, z + az * m, Math.abs(ax) * l + Math.abs(az) * 0.6, H, Math.abs(az) * l + Math.abs(ax) * 0.6); }
    for (const [a, b] of parts) {
      if (!windows) { seg(a, b, 0, H, wallC); continue; }
      seg(a, b, 0, winLo, wallC); seg(a, b, winHi, H, wallC);
      for (let u = a; u <= b + 0.01; u += 3) bx(x + ax * u, winLo, z + az * u, 0.14, winHi - winLo, 0.3, C3(0x6b7480), { r: rotY, list: 'shiny' });
      const m = (a + b) / 2, l = b - a;
      L.glass.push({ x: O.x + x + ax * m, y: winLo, z: O.z + z + az * m, sx: l, sy: winHi - winLo, sz: 0.05, r: rotY, c: C3(0xffffff) });
      bx(x + ax * m, 1.0, z + az * m, l, 0.07, 0.12, C3(0x8a96a4), { r: rotY, list: 'shiny' }); // handrail: shows the glass is a wall
    }
    if (windows) {
      // skyline seen through the glass
      const nx = Math.sin(rotY), nz = Math.cos(rotY); // inward normal for walls built facing in
      const tex = U.night.value > 0.5 ? SKY.night : SKY.day; const t2 = tex.clone(); t2.needsUpdate = true; t2.repeat.set(len / 40, 1); t2.offset.set(R(), Math.min(0.3, floor * 0.004) * -1);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(len + 8, (winHi - winLo) + 6), new THREE.MeshBasicMaterial({ map: t2, color: new THREE.Color(1.25, 1.25, 1.25) }));
      pl.position.set(O.x + x - nx * 3.2, (winLo + winHi) / 2, O.z + z - nz * 3.2); pl.rotation.y = rotY; grp.add(pl);
    }
  };
  // front (z=-D/2, faces +z), back (z=+D/2, faces -z), left (x=-W/2, faces +x), right (x=+W/2, faces -x)
  wall(0, -D / 2, W, 0, true, lobby ? 3.2 : 0);
  wall(0, D / 2, W, Math.PI, !lobby && type !== 'hotel' && type !== 'apartment', 0);
  wall(-W / 2, 0, D, Math.PI / 2, true, 0);
  wall(W / 2, 0, D, -Math.PI / 2, true, 0);
  // baseboard glow strip
  gl(0, 0.02, -D / 2 + 0.2, W, 0.04, 0.04, HDR(T.accent, 0.5)); gl(0, 0.02, D / 2 - 0.2, W, 0.04, 0.04, HDR(T.accent, 0.5));
  for (let x = -W / 2 + 3; x < W / 2 - 2; x += 5) for (let z = -D / 2 + 3; z < D / 2 - 2; z += 5) lightPanel(x, z);

  // ---- elevator bank on the back wall ----
  const ex0 = lobby ? 0 : -W / 2 + 3.5;
  const nEl = lobby ? 3 : 1;
  for (let k = 0; k < nEl; k++) {
    const x = ex0 + (k - (nEl - 1) / 2) * 3;
    bx(x, 0, D / 2 - 0.3, 2.3, 3, 0.2, C3(0xb8c0c8), { list: 'shiny' });
    gl(x, 3.05, D / 2 - 0.35, 2.5, 0.12, 0.08, HDR(T.accent, 0.8));
    gl(x - 1.35, 1.3, D / 2 - 0.35, 0.12, 0.22, 0.05, new THREE.Color(3, 2.6, 1.2));
  }
  inter(ex0, D / 2 - 1.4, `Elevator · choose a floor`, () => openElevator());
  const fl = textPlane([lobby ? door.name.toUpperCase() : `FLOOR ${floor}`, lobby ? `${T.name} · ${door.floors} floors` : `${door.name}`], lobby ? 6 : 3.4, lobby ? 1.3 : 0.9, { col: T.col, border: T.col });
  fl.position.set(O.x + (lobby ? 0 : ex0), lobby ? 4.4 : 3.55, O.z + D / 2 - 0.42); fl.rotation.y = Math.PI; grp.add(fl);

  if (lobby) {
    // exit door in the front wall
    gl(-1.7, 0, -D / 2 + 0.05, 0.16, 3.4, 0.2, HDR(T.accent, 1)); gl(1.7, 0, -D / 2 + 0.05, 0.16, 3.4, 0.2, HDR(T.accent, 1)); gl(0, 3.4, -D / 2 + 0.05, 3.6, 0.16, 0.2, HDR(T.accent, 1));
    solid(0, 0, -D / 2 - 0.1, 3.4, H, 0.5);
    // closed glass doors in the gap (press F to go out)
    for (const sx of [-0.8, 0.8]) { L.glass.push({ x: O.x + sx, y: 0, z: O.z - D / 2 + 0.02, sx: 1.55, sy: 3.3, sz: 0.06, r: 0, c: C3(0xffffff) }); bx(sx * 0.15 + (sx > 0 ? 0.12 : -0.12), 0.9, -D / 2 + 0.1, 0.06, 0.9, 0.08, C3(0xc0c8d0), { list: 'shiny' }); }
    bx(0, 3.3, -D / 2 + 0.05, 3.4, H - 3.3, 0.35, wallC);
    inter(0, -D / 2 + 1.2, `Exit to the street`, () => exitBuilding(false));
    bx(0, 0.005, -D / 2 + 3, 3, 0.02, 4, C3(0x2a2f38));
    // reception
    const rz = D / 2 - 6;
    bx(-W / 4, 0, rz, 5, 1.1, 1.2, C3(0xf4f4f2), { solid: true }); gl(-W / 4, 0.9, rz - 0.62, 5, 0.06, 0.04, HDR(T.accent, 1));
    bx(-W / 4, 1.1, rz, 5.2, 0.08, 1.4, C3(0x2a2a2e), { list: 'shiny' });
    gl(-W / 4 + 1.2, 1.2, rz + 0.1, 0.6, 0.4, 0.05, new THREE.Color(0.3, 0.8, 2.4));
    // lounge
    bx(W / 5, 0.005, -D / 8, 6, 0.02, 4.5, C3(type === 'hotel' ? 0x6b2a3a : 0x3a4a5a));
    sofa(W / 5, -D / 8 - 1.8, 0, 3.6, C3(0x3d5a7a)); sofa(W / 5, -D / 8 + 1.8, Math.PI, 3.6, C3(0x3d5a7a));
    bx(W / 5, 0, -D / 8, 1.8, 0.42, 0.9, C3(0x2a2420), { solid: true });
    for (const [px, pz] of [[-W / 2 + 1.6, -D / 2 + 1.6], [W / 2 - 1.6, -D / 2 + 1.6], [-W / 2 + 1.6, D / 2 - 1.8], [W / 2 - 1.6, D / 2 - 1.8]]) plant(px, pz, 1.2);
    if (W > 26) for (const px of [-W / 4, W / 4]) for (const pz of [-D / 5, D / 5]) { cy(px, 0, pz, 1.1, H, 0xf0f0ee, true); gl(px, H - 0.5, pz, 1.2, 0.08, 1.2, HDR(T.accent, 0.6)); }
    if (type === 'shop') { for (let k = 0; k < 4; k++) { const x = -W / 2 + 4 + k * (W - 8) / 3; bx(x, 0, -D / 2 + 6, 2.6, 1.0, 1.2, C3(0xffffff), { solid: true }); for (let q = 0; q < 5; q++) gl(x - 1 + q * 0.5, 1.02, -D / 2 + 6, 0.3, 0.3, 0.3, new THREE.Color(...[[3, 0.8, 0.6], [0.6, 3, 1], [0.8, 1.4, 3], [3, 2.4, 0.5]][q % 4])); } }
    if (type === 'cafe') { bx(-W / 2 + 2.5, 0, 0, 1.4, 1.1, D * 0.45, C3(0x6b4a32), { solid: true }); gl(-W / 2 + 0.4, 2.2, 0, 0.05, 1.2, 3, new THREE.Color(2.6, 1.8, 0.8)); for (let k = 0; k < 4; k++) { const x = 1 + (k % 2) * 4, z = -3 + Math.floor(k / 2) * 5; cy(x, 0, z, 1.0, 0.75, 0x2a2420, true); chair(x - 0.9, z, Math.PI / 2); chair(x + 0.9, z, -Math.PI / 2); } }
    if (type === 'lab') { for (const gx of [-1.2, 1.2]) bx(gx, 0, -D / 2 + 5, 0.3, 1.1, 1.6, C3(0x8a929c), { list: 'shiny', solid: true }); sp(0, 2.2, 0, 2, new THREE.Color(0.6, 0.4, 2.4)); gl(0, 2.0, 0, 0.12, 0.6, 0.12, new THREE.Color(1.5, 0.8, 3)); }
    if (type === 'hotel') { for (let k = 0; k < 3; k++) sp(-2 + k * 2, H - 1.2, 0, 0.9, new THREE.Color(3, 2.6, 1.6)); bx(3, 0, D / 2 - 4, 1.6, 1.2, 0.9, C3(0xc9a24a), { list: 'shiny', solid: true }); }
    if (type === 'apartment') { for (let k = 0; k < 6; k++) bx(W / 2 - 0.5, 1 + Math.floor(k / 3) * 0.6, -2 + (k % 3) * 0.7, 0.2, 0.5, 0.6, C3(0x9aa4ae), { list: 'shiny' }); }
  } else {
    try { furnishFloor(door, floor, { bx, gl, cy, sp, plant, chair, sofa, inter, solid, R, W, D, H, T, HDR, C3, O, grp }); } catch (e) { console.error('furnish', e); }
  }

  // ---- loot caches on upper floors ----
  const lk = `${bid}:${floor}`, lastT = IN.looted.get(lk) || -1e9;
  if (!lobby && performance.now() - lastT > 15 * 60e3) {
    const n = 2 + Math.floor(R() * 2);
    for (let k = 0; k < n; k++) {
      const [x, z] = freeSpot((R() - 0.5) * (W - 6), (R() - 0.5) * (D - 8), R);
      if (IN.cols.some(c => O.x + x > c[0] - 0.8 && O.x + x < c[3] + 0.8 && O.z + z > c[2] - 0.8 && O.z + z < c[5] + 0.8 && c[1] < 1)) continue;
      const o = { kind: 'cache', x: O.x + x, z: O.z + z, got: false };
      bx(x, 0, z, 0.8, 0.55, 0.6, C3(0x1c2a36), { list: 'shiny' });
      const g = new THREE.Mesh(IG.box, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.6, 3.4) })); g.scale.set(0.84, 0.06, 0.64); g.position.set(O.x + x, 0.5, O.z + z); grp.add(g); o.mesh = g;
      IN.objs.push(o);
      inter(x, z, 'Open data cache', () => { if (o.got) return; o.got = true; g.visible = false; IN.looted.set(lk, performance.now()); const v = (180 + floor * 6) * (1 + rank() * 0.05) * (1 + 0.1 * Math.min(G.lvl || 1, 50)); earn(v, 'Data cache'); AU.chime(1320, 1760); emit(new THREE.Vector3(o.x, 0.8, o.z), 30, COL.cyan, 6, 0.6, 1.1); }, 0, 1.8);
    }
  }
  // ---- indoor contract objectives ----
  const st = mission && mission.steps[mission.idx];
  if (st && st.k === 'indoor' && st.bid === bid && st.floor === floor && !st.done) {
    for (let k = st.got; k < st.n; k++) {
      const [x, z] = freeSpot((k - (st.n - 1) / 2) * 4 + (R() - 0.5), (R() - 0.2) * (D / 2 - 4), R);
      const g = new THREE.Mesh(IG.sph, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.4, 0.6) })); g.scale.setScalar(0.55); g.position.set(O.x + x, 1.0, O.z + z); grp.add(g);
      const beam = new THREE.Mesh(IG.cyl, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.3), transparent: true, opacity: 0.25, depthWrite: false })); beam.scale.set(0.5, H, 0.5); beam.position.set(O.x + x, 0, O.z + z); grp.add(beam);
      const o = { kind: 'obj', mesh: g, beam, got: false }; IN.objs.push(o);
      inter(x, z, st.item || 'Collect the objective', () => { if (o.got) return; o.got = true; g.visible = beam.visible = false; st.got++; AU.chime(1500, 2000); toast(`${st.item || 'Objective'} ${st.got} / ${st.n}`, 'gold'); if (st.got >= st.n) st.done = true; }, 0, 1.8);
    }
  }
  // ---- your home ----
  if (G.home && G.home.bid === bid && G.home.floor === floor) try { decorateHome({ bx, gl, cy, sp, inter, W, D, H, T, HDR, C3, O, grp }); } catch (e) { console.error('home', e); }

  // instanced meshes for this floor
  const mk = (geo, mat, list, recv = true) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length); const o = new THREE.Object3D(); list.forEach((it, i) => { o.position.set(it.x, it.y, it.z); o.rotation.set(0, it.r || 0, 0); o.scale.set(it.sx, it.sy, it.sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, it.c); }); m.instanceColor.needsUpdate = true; m.receiveShadow = recv; m.castShadow = false; m.computeBoundingSphere(); grp.add(m); };
  IN.vis = [...L.std, ...L.shiny, ...L.glow, ...L.cyl, ...L.sph, ...L.glass];
  mk(IG.box, IM.std, L.std); mk(IG.box, IM.shiny, L.shiny); mk(IG.box, IM.glow, L.glow, false); mk(IG.cyl, IM.std, L.cyl); mk(IG.sph, IM.std, L.sph.filter(q => q.c.r <= 1 && q.c.g <= 1 && q.c.b <= 1)); mk(IG.sph, IM.glow, L.sph.filter(q => q.c.r > 1 || q.c.g > 1 || q.c.b > 1), false); mk(IG.box, IM.glass, L.glass, false);
  // lights
  const hemiI = new THREE.HemisphereLight(0xfff4e6, 0x404650, 1.15); hemiI.position.set(O.x, H, O.z); grp.add(hemiI);
  const nL = W * D > 900 ? 4 : 2;
  for (let k = 0; k < nL; k++) { const pl = new THREE.PointLight(new THREE.Color(1, 0.95, 0.86), lobby ? 60 : 30, Math.max(W, D) * 0.9, 1.6); pl.position.set(O.x + (k % 2 ? 1 : -1) * W / 4, H - 0.6, O.z + (k < 2 ? -1 : 1) * D / 4 * (nL > 2 ? 1 : 0)); grp.add(pl); }
  IN.floor = floor;
  updateInLabel();
}

function furnishFloor(door, floor, K) {
  const { bx, gl, cy, sp, plant, chair, sofa, inter, solid, R, W, D, H, T, HDR, C3 } = K;
  const type = door.type;
  bx(0, 0.005, 0, W - 3, 0.02, D - 3, C3(type === 'office' ? 0x4a5058 : type === 'lab' ? 0x3a404c : type === 'hotel' ? 0x5a2e3c : 0x8a6a4c));
  if (type === 'office') {
    const cols = Math.max(2, Math.floor((W - 8) / 4)), rows = Math.max(2, Math.floor((D - 10) / 3.6));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = -W / 2 + 5 + i * 4, z = -D / 2 + 4 + j * 3.6;
      bx(x, 0, z, 2.2, 0.75, 1.1, C3(0xe8e6e2), { solid: true }); bx(x, 0.75, z + 0.3, 0.9, 0.5, 0.06, C3(0x15181c));
      gl(x, 0.82, z + 0.26, 0.82, 0.38, 0.02, new THREE.Color(0.3 + R() * 0.6, 0.8, 2.4));
      chair(x, z - 0.9, 0);
      if (R() < 0.3) cy(x + 0.8, 0.75, z - 0.2, 0.12, 0.14, 0xffffff);
    }
    // meeting room
    const mx = W / 2 - 5;
    { const gw = new THREE.Mesh(IG.box, IM.glass); gw.position.set(K.O.x + mx - 3.4, 0, K.O.z); gw.scale.set(0.08, H - 0.1, 8); K.grp.add(gw); }
    for (const zz of [-4, 0, 4]) bx(mx - 3.4, 0, zz, 0.14, H - 0.1, 0.14, C3(0x6b7480), { list: 'shiny' });
    bx(mx - 3.4, H - 0.35, 0, 0.16, 0.25, 8.1, C3(0x6b7480), { list: 'shiny' }); bx(mx - 3.4, 0.9, 0, 0.1, 0.06, 8, C3(0x9fd8ff), { list: 'shiny' });
    solid(mx - 3.4, 0, 0, 0.2, H, 8);
    bx(mx, 0, 0, 1.6, 0.75, 4.5, C3(0x2a2420), { solid: true }); for (let k = 0; k < 3; k++) { chair(mx - 1.2, -1.5 + k * 1.5, Math.PI / 2); chair(mx + 1.2, -1.5 + k * 1.5, -Math.PI / 2); }
    gl(W / 2 - 0.35, 1.2, 0, 0.05, 1.6, 3.2, new THREE.Color(0.4, 1.2, 2.6));
    bx(-W / 2 + 1.2, 0, D / 2 - 3, 0.6, 1.2, 0.6, C3(0xdfe6ea)); sp(-W / 2 + 1.2, 1.2, D / 2 - 3, 0.5, 0x9fd8ff);
    plant(W / 2 - 1.5, -D / 2 + 1.5, 1.1); plant(-W / 2 + 1.5, -D / 2 + 1.5, 1.1);
  } else if (type === 'apartment') {
    furnishApartment(door, floor, K);
    // apartments for sale → buy a home
    if (type === 'apartment' && !(G.home && G.home.bid === door.bid && G.home.floor === floor)) {
      const price = homePrice(door, floor);
      const kx = IN.saleSpot ? IN.saleSpot.x : 2, kz = IN.saleSpot ? IN.saleSpot.z : -D / 2 + 2.2;
      bx(kx, 0, kz, 0.6, 1.1, 0.4, C3(0x2a2f36), { solid: true });
      const sgn = textPlane(['FOR SALE', `${price.toLocaleString()} CR`], 1.6, 0.8, { col: '#ffd36b', border: '#ffd36b' }); sgn.position.set(K.O.x + kx, 1.75, K.O.z + kz); K.grp.add(sgn);
      inter(kx, kz + (IN.saleSpot ? 0.8 : 0.9), `Buy this apartment as your home · ${price.toLocaleString()} CR`, () => buyHome(door, floor, price));
    }
  } else if (type === 'hotel') {
    for (let u = 0; u < 2; u++) {
      const ox = u ? W / 4 : -W / 4, uw = W / 2;
      bx(ox - uw / 4, 0.005, -D / 6, 4.5, 0.02, 3.5, C3(0xc9b38a));
      sofa(ox - uw / 4, -D / 6 - 1.6, 0, 3.2, C3(0x7a3a4a));
      bx(ox - uw / 4, 0, -D / 6, 1.4, 0.4, 0.8, C3(0x3a2a20), { solid: true });
      bx(ox - uw / 4, 0.9, -D / 6 + 2.6, 2.6, 1.4, 0.08, C3(0x0a0c10)); gl(ox - uw / 4, 0.98, -D / 6 + 2.55, 2.4, 1.24, 0.02, new THREE.Color(0.6, 1.0, 2.2));
      const bz = D / 2 - 4;
      bx(ox + uw / 5, 0, bz, 2.2, 0.55, 2.6, C3(0xf2f0ea), { solid: true }); bx(ox + uw / 5, 0.55, bz + 1.0, 2.0, 0.2, 0.5, C3(0xffffff)); bx(ox + uw / 5, 0.5, bz - 0.4, 2.24, 0.12, 1.6, C3(0x8a3a52));
      bx(ox + uw / 5, 0, bz + 1.4, 2.4, 1.3, 0.12, C3(0x4a3424));
      for (const sx of [-1.6, 1.6]) { bx(ox + uw / 5 + sx, 0, bz + 1.0, 0.6, 0.55, 0.5, C3(0x4a3424), { solid: true }); sp(ox + uw / 5 + sx, 0.6, bz + 1.0, 0.32, new THREE.Color(3, 2.3, 1.2)); }
      plant(ox + uw / 2 - 1.4, -D / 2 + 1.4);
    }
    for (let k = -2; k <= 2; k++) { const x = k * 3.4; bx(x, 0, D / 2 - 0.25, 1.1, 2.3, 0.1, C3(0x4a2a36)); gl(x + 0.4, 1.1, D / 2 - 0.32, 0.08, 0.08, 0.02, new THREE.Color(0.3, 3, 1)); }
  } else if (type === 'shop') {
    for (let j = 0; j < Math.floor((D - 8) / 4); j++) for (let i = 0; i < 3; i++) {
      const x = -W / 3 + i * W / 3, z = -D / 2 + 5 + j * 4;
      bx(x, 0, z, W / 4, 1.6, 0.8, C3(0xf6f6f4), { solid: true });
      for (let q = 0; q < 6; q++) gl(x - W / 8 + 0.6 + q * (W / 4 - 1.2) / 5, 0.5 + (q % 3) * 0.45, z - 0.42, 0.35, 0.3, 0.12, new THREE.Color(...[[3, 0.8, 0.6], [0.6, 3, 1], [0.8, 1.4, 3], [3, 2.4, 0.5], [2.6, 0.8, 2.6]][(i + j + q) % 5]));
    }
    bx(W / 2 - 3, 0, D / 2 - 4, 3.5, 1.0, 1.0, C3(0x2a2f36), { solid: true }); gl(W / 2 - 3, 1.02, D / 2 - 4, 0.5, 0.3, 0.05, new THREE.Color(0.4, 2.6, 1));
    for (let k = 0; k < 3; k++) { cy(-W / 2 + 2, 0, -D / 2 + 3 + k * 2, 0.5, 1.4, 0xf0f0f0, true); sp(-W / 2 + 2, 1.4, -D / 2 + 3 + k * 2, 0.4, 0xf0f0f0); }
  } else if (type === 'cafe') {
    bx(-W / 2 + 2, 0, 0, 1.4, 1.1, D * 0.5, C3(0x6b4a32), { solid: true });
    for (let k = 0; k < 4; k++) sp(-W / 2 + 2, H - 1.2, -D / 6 + k * D / 9, 0.5, new THREE.Color(3, 2, 0.9));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = -W / 6 + i * W / 4, z = -D / 3 + j * D / 3.5; cy(x, 0, z, 1.0, 0.75, 0x3a2a20, true); chair(x - 0.9, z, Math.PI / 2, 0x6b4a32); chair(x + 0.9, z, -Math.PI / 2, 0x6b4a32); }
    for (let k = 0; k < 5; k++) plant(W / 2 - 1.4, -D / 2 + 2 + k * (D - 4) / 4, 1.1);
  } else { // lab
    for (let i = 0; i < 3; i++) for (let j = 0; j < Math.max(2, Math.floor((D - 10) / 4)); j++) {
      const x = -W / 3 + i * W / 3, z = -D / 2 + 5 + j * 4;
      bx(x, 0, z, W / 4.5, 0.9, 1.2, C3(0xeaeef4), { solid: true });
      for (let q = 0; q < 4; q++) { const c = [[0.5, 3, 1.2], [2.6, 0.6, 2.4], [0.6, 1.6, 3.2], [3, 2.2, 0.5]][(i + q) % 4]; cy(x - 1.2 + q * 0.8, 0.9, z, 0.18, 0.32, new THREE.Color(0.9, 0.95, 1)); sp(x - 1.2 + q * 0.8, 0.98, z, 0.14, new THREE.Color(...c)); }
    }
    for (let k = 0; k < 4; k++) { const z = -D / 2 + 3 + k * 1.4; bx(W / 2 - 1, 0, z, 0.9, 2.2, 1.2, C3(0x1a1d24), { solid: true }); for (let q = 0; q < 6; q++) gl(W / 2 - 1.47, 0.3 + q * 0.32, z, 0.02, 0.05, 0.9, new THREE.Color(0.3, 2.8, 1.2)); }
    cy(0, 0, D / 4, 1.6, 2.8, new THREE.Color(0.85, 0.9, 1), true); sp(0, 1.0, D / 4, 1.1, new THREE.Color(0.4, 2.8, 2.2));
  }
}

function freeSpot(x, z, R) {
  const O = IN.O, ok = (a, b) => Math.abs(a) < IN.W / 2 - 1.2 && Math.abs(b) < IN.D / 2 - 1.2 && !IN.cols.some(c => c[1] < 1.5 && c[4] > 0.2 && O.x + a > c[0] - 0.8 && O.x + a < c[3] + 0.8 && O.z + b > c[2] - 0.8 && O.z + b < c[5] + 0.8);
  if (ok(x, z)) return [x, z];
  for (let i = 0; i < 40; i++) { const a = (R() - 0.5) * (IN.W - 3), b = (R() - 0.5) * (IN.D - 3); if (ok(a, b)) return [a, b]; }
  return [x, z];
}
// ---- swinging doors (F to open / close) ----
function addDoor(K, hx, hz, alongX, len, swing, open, col) {
  const { O, grp } = K;
  const g = new THREE.Group(); g.position.set(O.x + hx, 0, O.z + hz);
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.05 });
  const leaf = new THREE.Mesh(IG.box, mat); leaf.scale.set(len - 0.06, 2.12, 0.05); leaf.position.set((len - 0.06) / 2 + 0.03, 0, 0); g.add(leaf);
  const knob = new THREE.Mesh(IG.sph, new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 0.25, metalness: 0.9 })); knob.scale.setScalar(0.08); knob.position.set(len - 0.18, 0.98, 0.07); g.add(knob);
  const knob2 = knob.clone(); knob2.position.z = -0.07; g.add(knob2);
  const base = alongX ? 0 : -Math.PI / 2;
  const d = { g, base, swing, open, a: base + (open ? swing * Math.PI * 0.48 : 0), col: null, cx: hx + (alongX ? len / 2 : 0), cz: hz + (alongX ? 0 : len / 2), alongX, len };
  g.rotation.y = d.a; grp.add(g);
  const colBox = alongX ? [O.x + hx, 0, O.z + hz - 0.12, O.x + hx + len, 2.15, O.z + hz + 0.12] : [O.x + hx - 0.12, 0, O.z + hz, O.x + hx + 0.12, 2.15, O.z + hz + len];
  d.setOpen = (v) => { d.open = v; const i = IN.cols.indexOf(colBox); if (v && i >= 0) IN.cols.splice(i, 1); if (!v && i < 0) IN.cols.push(colBox); AU.zap(v ? 260 : 200, 0.12, 0.05, 'triangle'); };
  if (!open) IN.cols.push(colBox);
  IN.doors.push(d);
  IN.inter.push({ x: O.x + d.cx, y: 0, z: O.z + d.cz, r: 1.6, get label() { return d.open ? 'Close door' : 'Open door'; }, act: () => d.setOpen(!d.open) });
  return d;
}
setInterval(() => { if (!IN.active || !IN.doors) return; for (const d of IN.doors) { const t = d.base + (d.open ? d.swing * Math.PI * 0.48 : 0); d.a += (t - d.a) * 0.25; d.g.rotation.y = d.a; } }, 30);
// partition wall along X (at z) or along Z (at x), with doorways: [{c, w, door:{swing, open, col}}]
function pwall(K, alongX, at, from, to, gaps, col) {
  const { bx, C3, H } = K; const T = 0.16, top = 2.2, trim = C3(0x7a5a3c);
  const parts = []; let cur = from; for (const g of gaps.slice().sort((a, b) => a.c - b.c)) { parts.push([cur, g.c - g.w / 2]); cur = g.c + g.w / 2; } parts.push([cur, to]);
  const put = (a, b, y0, y1, c, solid) => { const m = (a + b) / 2, l = b - a; if (l <= 0.01) return; if (alongX) bx(m, y0, at, l, y1 - y0, T, c, { solid }); else bx(at, y0, m, T, y1 - y0, l, c, { solid }); };
  for (const [a, b] of parts) put(a, b, 0, H, col, true);
  for (const g of gaps) {
    const a = g.c - g.w / 2, b = g.c + g.w / 2;
    put(a, b, top, H, col, true);
    // frame trims
    if (alongX) { bx(a - 0.04, 0, at, 0.08, top, T + 0.06, trim); bx(b + 0.04, 0, at, 0.08, top, T + 0.06, trim); bx(g.c, top - 0.08, at, g.w + 0.16, 0.08, T + 0.06, trim); }
    else { bx(at, 0, a - 0.04, T + 0.06, top, 0.08, trim); bx(at, 0, b + 0.04, T + 0.06, top, 0.08, trim); bx(at, top - 0.08, g.c, T + 0.06, 0.08, g.w + 0.16, trim); }
    if (g.door) { if (alongX) addDoor(K, a, at, true, g.w, g.door.swing, g.door.open, g.door.col); else addDoor(K, at, a, false, g.w, g.door.swing, g.door.open, g.door.col); }
  }
}
function furnishApartment(door, floor, K) {
  // Real floor plan: a shared corridor along the back (elevator + neighbours' doors), then your unit:
  // front door → foyer, bathroom (door), bedroom (door), and an open kitchen / dining / living space by the windows.
  const { bx, gl, cy, sp, plant, chair, sofa, inter, R, W, D, H, C3 } = K;
  const zb = D / 2 - 3.2;                                            // corridor wall
  const bd = clamp((zb + D / 2) * 0.4, 6, 9), zp = zb - bd;           // back zone of the unit: foyer | bathroom | bedroom
  const fw = clamp(W * 0.28, 6, 8), bw = clamp(W * 0.2, 3.6, 5);
  const x1 = -W / 2 + fw, x2 = x1 + bw;
  const wallCol = C3(0xefe6d8), doorCol = C3(R() < 0.5 ? 0xf6f3ee : 0x6b4a32), letter = String.fromCharCode(65 + Math.floor(R() * 3));
  const owned = G.home && G.home.bid === door.bid && G.home.floor === floor;
  // corridor
  bx(0, 0.005, (zb + D / 2) / 2, W - 0.6, 0.02, D / 2 - zb - 0.3, C3(0x4a4f5a));
  for (let x = -W / 2 + 2; x < W / 2 - 1; x += 4) gl(x, H - 0.06, (zb + D / 2) / 2, 1.2, 0.05, 0.5, new THREE.Color(2.4, 2.3, 2.1));
  const doorX = (-W / 2 + x1) / 2 + 0.6;
  pwall(K, true, zb, -W / 2 + 0.2, W / 2 - 0.2, [{ c: doorX, w: 1.0, door: { swing: 1, open: false, col: C3(0x3a2a20) } }], C3(0xd9d4cc));
  const plate = textPlane([owned ? 'HOME' : `${floor}${letter}`], 0.7, 0.3, { col: owned ? '#ffd36b' : '#eaf6ff' }); plate.position.set(IN.O.x + doorX, 2.4, IN.O.z + zb + 0.1); K.grp.add(plate);
  gl(doorX + 0.75, 1.3, zb + 0.1, 0.08, 0.12, 0.03, new THREE.Color(0.3, 3, 1));
  // neighbours' doors on the corridor's back wall (locked)
  let n = 0;
  for (let x = -W / 2 + 7.5; x < W / 2 - 1.5; x += 4.5) {
    bx(x, 0, D / 2 - 0.22, 1.05, 2.15, 0.08, C3(0x3a2a20)); bx(x + 0.38, 1.0, D / 2 - 0.28, 0.06, 0.06, 0.06, C3(0xd8c08a), { list: 'shiny' });
    const nm = `${floor}${String.fromCharCode(66 + n++)}`; const pl = textPlane([nm], 0.6, 0.26, { col: '#eaf6ff' }); pl.position.set(IN.O.x + x, 2.35, IN.O.z + D / 2 - 0.3); pl.rotation.y = Math.PI; K.grp.add(pl);
    inter(x, D / 2 - 1.1, `Apartment ${nm}`, () => toast(`Apartment ${nm} is private — someone lives here`, ''), 0, 1.2);
  }
  // floors: wood in the living space, tiles in the bathroom, carpet in the bedroom
  bx(0, 0.005, (zp - D / 2) / 2, W - 0.6, 0.02, zp + D / 2 - 0.3, C3(0x9a7350));
  bx((-W / 2 + x1) / 2, 0.006, (zp + zb) / 2, fw - 0.4, 0.02, bd - 0.3, C3(0x8a6a4c));
  bx((x1 + x2) / 2, 0.006, (zp + zb) / 2, bw - 0.3, 0.02, bd - 0.3, C3(0xdfe6ea));
  bx((x2 + W / 2) / 2, 0.006, (zp + zb) / 2, W / 2 - x2 - 0.4, 0.02, bd - 0.3, C3(0x6a6f80));
  // inner walls + doors
  pwall(K, true, zp, -W / 2 + 0.2, W / 2 - 0.2, [
    { c: (-W / 2 + x1) / 2 + 0.6, w: 1.5 },                                               // foyer → living (archway)
    { c: x2 + 1.4, w: 0.95, door: { swing: -1, open: true, col: doorCol } },              // bedroom
  ], wallCol);
  pwall(K, false, x1, zp, zb, [{ c: zp + bd * 0.4, w: 0.9, door: { swing: 1, open: false, col: doorCol } }], wallCol); // bathroom (from the foyer)
  pwall(K, false, x2, zp, zb, [], wallCol);
  // ---- foyer ----
  bx(-W / 2 + 0.45, 0, zp + bd * 0.55, 0.45, 0.85, 1.4, C3(0x4a3424), { solid: true }); gl(-W / 2 + 0.24, 1.35, zp + bd * 0.55, 0.04, 1.0, 0.75, new THREE.Color(0.9, 1.0, 1.1));
  cy(x1 - 0.5, 0, zb - 0.6, 0.35, 1.8, 0x3a2a20, true); sp(x1 - 0.5, 1.75, zb - 0.6, 0.35, 0x4a3424);
  bx((-W / 2 + x1) / 2 + 0.6, 0.012, zb - 1.4, 1.6, 0.01, 1.0, C3(0x7a3a3a));
  // ---- bathroom ----
  const b0 = x1 + 0.2, b1 = x2 - 0.2, bt = zb - 0.2;
  bx(b0 + 0.45, 0, bt - 0.45, 0.5, 0.42, 0.65, C3(0xffffff), { solid: true }); bx(b0 + 0.45, 0.42, bt - 0.2, 0.5, 0.45, 0.18, C3(0xffffff));
  bx(b1 - 0.32, 0, zp + 1.2, 0.55, 0.85, 1.1, C3(0xeaeef2), { solid: true }); bx(b1 - 0.32, 0.85, zp + 1.2, 0.58, 0.05, 1.15, C3(0x2a2a2e), { list: 'shiny' });
  gl(b1 - 0.06, 1.55, zp + 1.2, 0.03, 0.9, 0.9, new THREE.Color(1.6, 1.8, 2.0));
  const sx0 = b1 - 0.55; bx(sx0, 0, bt - 0.55, 1.0, 0.08, 1.0, C3(0xcfd8de));
  IN.cols.push([IN.O.x + sx0 - 0.5, 0, IN.O.z + bt - 1.08, IN.O.x + sx0 + 0.5, 2.0, IN.O.z + bt - 1.04]);
  { const gs = new THREE.Mesh(IG.box, IM.glass); gs.position.set(IN.O.x + sx0, 0, IN.O.z + bt - 1.06); gs.scale.set(1.0, 2.0, 0.03); K.grp.add(gs); }
  cy(sx0, 1.95, bt - 0.5, 0.25, 0.04, 0xc0c8d0);
  // ---- bedroom ----
  const bcx = (x2 + W / 2) / 2 + 0.4, bh = zb - 0.2;
  bx(bcx, 0, bh - 1.3, 2.0, 0.55, 2.3, C3(0xf2f0ea), { solid: true }); bx(bcx, 0.55, bh - 0.45, 1.8, 0.18, 0.42, C3(0xffffff)); bx(bcx, 0.5, bh - 1.6, 2.04, 0.12, 1.4, C3(0x3a5a8a));
  bx(bcx, 0, bh - 0.08, 2.3, 1.25, 0.08, C3(0x4a3424));
  for (const s2 of [-1.45, 1.45]) { bx(bcx + s2, 0, bh - 0.32, 0.5, 0.55, 0.42, C3(0x4a3424), { solid: true }); sp(bcx + s2, 0.6, bh - 0.32, 0.28, new THREE.Color(3, 2.3, 1.2)); }
  bx(x2 + 0.42, 0, zp + bd * 0.62, 0.6, 2.1, Math.min(1.8, bd * 0.4), C3(0xe6ded2), { solid: true });
  bx(W / 2 - 0.55, 0, zp + 1.25, 0.6, 0.75, 1.15, C3(0x6b4a32), { solid: true }); chair(W / 2 - 1.2, zp + 1.25, -Math.PI / 2);
  bx(bcx, 0.012, bh - 2.1, 2.8, 0.01, 1.6, C3(0xc9b38a));
  IN.bedSpot = { x: bcx, z: bh - 2.9 };
  // ---- open plan: kitchen (left) · dining · living (right) ----
  const fz = -D / 2, depth = zp - fz;                                   // front space depth
  const kLen = Math.min(5.5, depth * 0.5), kz1 = zp - 0.35;
  bx(-W / 2 + 0.72, 0, kz1 - kLen / 2, 1.0, 0.92, kLen, C3(0xf4f4f2), { solid: true }); bx(-W / 2 + 0.72, 0.92, kz1 - kLen / 2, 1.05, 0.05, kLen + 0.05, C3(0x2a2a2e), { list: 'shiny' });
  bx(-W / 2 + 0.6, 1.5, kz1 - kLen / 2, 0.55, 0.7, kLen, C3(0xe6e6e2)); gl(-W / 2 + 0.9, 1.46, kz1 - kLen / 2, 0.02, 0.03, kLen - 0.2, new THREE.Color(2.4, 2.1, 1.6));
  bx(-W / 2 + 0.72, 0, kz1 - kLen - 0.55, 1.0, 2.05, 0.95, C3(0xd8dde2), { list: 'shiny', solid: true });
  cy(-W / 2 + 0.72, 0.97, kz1 - kLen * 0.35, 0.36, 0.02, 0x15181c);
  const ix = -W / 2 + 3.0, il = Math.min(2.4, kLen - 1);
  bx(ix, 0, kz1 - kLen / 2, 0.95, 0.92, il, C3(0x3a2a20), { solid: true }); bx(ix, 0.92, kz1 - kLen / 2, 1.05, 0.05, il + 0.1, C3(0xeeeeee), { list: 'shiny' });
  for (let k = 0; k < 3; k++) { cy(ix + 0.85, 0, kz1 - kLen / 2 - 0.75 + k * 0.75, 0.38, 0.68, 0x2a2a2e); sp(ix, 2.6, kz1 - kLen / 2 - 0.75 + k * 0.75, 0.26, new THREE.Color(3, 2.2, 1.0)); }
  const dx = -W / 2 + 3.0, dz = fz + 2.4;
  bx(dx, 0, dz, 1.0, 0.76, 2.0, C3(0x6b4a32), { solid: true }); for (const s2 of [-0.55, 0.55]) { chair(dx - 0.85, dz + s2, Math.PI / 2); chair(dx + 0.85, dz + s2, -Math.PI / 2); }
  sp(dx, 2.4, dz, 0.5, new THREE.Color(3, 2.4, 1.3));
  const lx = Math.min(W / 4 + 0.8, W / 2 - 3.2), lz = zp - Math.min(4.2, depth * 0.55);
  bx(lx, 0.012, lz + 1.4, 4.2, 0.01, 3.0, C3(0xd8c8a8));
  sofa(lx, lz, 0, 3.2, C3(0x5a7a6a)); bx(lx + 2.0, 0, lz + 0.95, 0.85, 0.45, 1.8, C3(0x5a7a6a), { solid: true });
  bx(lx, 0, lz + 1.55, 1.3, 0.4, 0.75, C3(0x3a2a20), { solid: true });
  bx(lx, 0, zp - 0.33, 2.4, 0.45, 0.42, C3(0x2a2420), { solid: true });
  bx(lx, 0.95, zp - 0.12, 2.4, 1.35, 0.05, C3(0x0a0c10)); gl(lx, 1.02, zp - 0.15, 2.26, 1.21, 0.02, new THREE.Color(0.6, 1.0, 2.2));
  bx(W / 2 - 0.42, 0, fz + 3.0, 0.42, 2.1, 2.0, C3(0x4a3424), { solid: true }); for (let q = 0; q < 4; q++) bx(W / 2 - 0.42, 0.3 + q * 0.48, fz + 3.0, 0.38, 0.3, 1.8, new THREE.Color(0.3 + R() * 0.5, 0.25 + R() * 0.4, 0.2 + R() * 0.4));
  cy(lx - 2.2, 0, lz - 0.3, 0.3, 1.6, 0x2a2a2e); sp(lx - 2.2, 1.55, lz - 0.3, 0.45, new THREE.Color(2.8, 2.3, 1.5));
  plant(W / 2 - 1.1, fz + 1.1, 1.0); plant(x1 - 0.9, zp - 0.9, 0.85);
  IN.trophySpot = { x: W / 2 - 0.25, z: fz + 5.6, ry: -Math.PI / 2, ix: W / 2 - 1.5, iz: fz + 5.6 };
  IN.saleSpot = { x: doorX + 1.6, z: zb + 0.6 };
}
function homePrice(door, floor) { return Math.round((20000 + floor * 650 + door.h * 45) / 500) * 500; }
function buyHome(door, floor, price) {
  if (G.credits < price) { toast(`Need ${price.toLocaleString()} CR for this apartment`, 'red'); return; }
  const had = !!G.home; G.credits -= price; G.home = { bid: door.bid, floor, name: door.name };
  toast(`${had ? 'Moved into' : 'Welcome home!'} ${door.name}, floor ${floor}. Rest in your bed for a bonus, and use GO HOME in the pause menu.`, 'gold');
  AU.chime(660, 990); setTimeout(() => AU.chime(990, 1480), 160); saveGame(); buildFloor(door, floor); P.vel.set(0, 0, 0);
}
function decorateHome(K) {
  const { bx, gl, inter, W, D, H, HDR, C3, O, grp, T } = K;
  const ban = textPlane(['HOME', `${G.home.name || ''} · floor ${G.home.floor}`], 3.4, 0.9, { col: '#ffd36b', border: '#ffd36b' }); ban.position.set(O.x, H - 0.8, O.z - D / 2 + 0.3); grp.add(ban);
  // bed → rest
  const bz = IN.bedSpot ? IN.bedSpot.z : D / 2 - 4, bxp = IN.bedSpot ? IN.bedSpot.x : W / 5;
  inter(bxp, bz - (IN.bedSpot ? 0 : 2.2), 'Rest · full heal, then +10% credits & XP for 10 minutes', () => restAtHome());
  // trophy wall
  const s = G.stats;
  const tw = textPlane([`AETHER LV ${G.lvl || 1}`, `${G.done} contracts · ${s.kills} drones`, `${Math.round(s.earned).toLocaleString()} CR earned`, `${(G.dirsDone | 0)} directives · rank ${rankName()}`], 3.6, 2.2, { col: '#ffd36b', border: '#ffd36b' });
  const TS = IN.trophySpot || { x: -W / 2 + 0.25, z: -D / 6, ry: Math.PI / 2, ix: -W / 2 + 1.6, iz: -D / 6 };
  tw.position.set(O.x + TS.x, 1.9, O.z + TS.z); tw.rotation.y = TS.ry; grp.add(tw);
  inter(TS.ix, TS.iz, 'Trophy wall', () => toast(`Your stats: LV ${G.lvl || 1} · ${G.done} contracts · ${s.kills} drones · ${Math.round(s.earned).toLocaleString()} CR earned`, 'gold'), 0, 1.8);
}
function restAtHome() {
  const cd = num(G.restCd) - Date.now();
  P.hp = maxHp(); P.fuel = maxFuel();
  if (cd > 0) { toast(`Fully healed. The rest bonus recharges in ${Math.ceil(cd / 60000)} min`, ''); return; }
  G.restUntil = Date.now() + 10 * 60e3; G.restCd = Date.now() + 20 * 60e3; saveGame();
  toast('Well rested: +10% credits and XP for 10 minutes', 'gold'); AU.chime(520, 780);
}
function respawnPoint() {
  if (G.home) { const d = doorOf(G.home.bid); if (d) return new THREE.Vector3(d.x + d.nx * 2.5, 0, d.z + d.nz * 2.5); }
  return spawnPoint();
}

// ---------------- enter / exit ----------------
function enterBuilding(door, floor = 0) {
  if (P.mode !== 'foot' || P.dead) return;
  if (!IN.active) {
    IN.saved = { dist: camS.dist, fog: scene.fog.density };
    IN.outPos.set(door.x + door.nx * 2.2, 0, door.z + door.nz * 2.2);
  }
  IN.active = true; IN.door = door;
  fadeIO(() => {
    buildFloor(door, floor);
    placeAt(floor === 0 ? 'entrance' : 'elevator');
    camS.dist = Math.min(IN.saved.dist, 3.4);
    setWorldVisible(false);
    $('inLabel').classList.remove('hidden');
    if (floor === 0) toast(`${door.name} · ${BT[door.type].name}. Elevator at the back · F to interact`, '');
  });
}
function placeAt(where) {
  const O = IN.O;
  if (where === 'entrance') { P.pos.set(O.x, 0, O.z - IN.D / 2 + 2.2); camS.yaw = 0; }
  else { const ex0 = IN.floor === 0 ? 0 : -IN.W / 2 + 3.5; P.pos.set(O.x + ex0, 0, O.z + IN.D / 2 - 2.4); camS.yaw = Math.PI; }
  P.vel.set(0, 0, 0); P.yaw = camS.yaw; camS.pitch = -0.1;
}
function exitBuilding(toRoof) {
  if (!IN.active) return;
  const door = IN.door;
  fadeIO(() => {
    clearInterior(); IN.active = false; setWorldVisible(true); $('inLabel').classList.add('hidden');
    camS.dist = IN.saved ? IN.saved.dist : camS.dist;
    if (toRoof) { const f = footprints[door.bid]; const y = topAt(f.x, f.z); P.pos.set(f.x, y + 0.2, f.z); toast(`Rooftop of ${door.name} · ${Math.round(y)} m up`, ''); }
    else { P.pos.copy(IN.outPos); camS.yaw = door.ry; P.yaw = door.ry; }
    P.vel.set(0, 0, 0);
  });
}
let worldHidden = false;
function setWorldVisible(v) {
  worldHidden = !v;
  for (const o of [sky, cloudMesh, stars, moon]) if (o) o.visible = v;
  if (v && rainMesh) rainMesh.visible = true;
  const mw = $('mapWrap'); if (mw) mw.style.visibility = v ? '' : 'hidden';
}
let fading = false;
function fadeIO(fn) {
  const f = $('inFade'); if (fading) { fn(); return; } fading = true;
  f.classList.add('on');
  setTimeout(() => { try { fn(); } finally { setTimeout(() => { f.classList.remove('on'); fading = false; }, 60); } }, 220);
}
function updateInLabel() {
  if (!IN.door) return; const d = IN.door, T = BT[d.type];
  $('inLabel').innerHTML = `<b style="color:${T.col}">${d.name}</b><span>${T.name} · ${IN.floor === 0 ? 'Lobby' : 'Floor ' + IN.floor} of ${d.floors}${G.home && G.home.bid === d.bid && G.home.floor === IN.floor ? ' · YOUR HOME' : ''}</span>`;
}

// ---------------- elevator ----------------
function elevatorFloors(d) {
  const n = d.floors, set = new Set([0]);
  if (n <= 18) for (let i = 1; i < n; i++) set.add(i);
  else { for (let i = 1; i <= 6; i++) set.add(i); for (let k = 1; k <= 9; k++) set.add(Math.round(6 + (n - 7) * k / 10)); set.add(n - 1); }
  if (G.home && G.home.bid === d.bid) set.add(G.home.floor);
  const st = mission && mission.steps[mission.idx]; if (st && st.k === 'indoor' && st.bid === d.bid) set.add(st.floor);
  return [...set].sort((a, b) => a - b);
}
function openElevator() {
  const d = IN.door; if (!d) return;
  const st = mission && mission.steps[mission.idx];
  const fl = elevatorFloors(d);
  $('elevBody').innerHTML = `<div class="ev-t"><b style="color:${BT[d.type].col}">${d.name}</b><span>${BT[d.type].name} · ${d.floors} floors · you are on ${IN.floor === 0 ? 'the lobby' : 'floor ' + IN.floor}</span></div>
    <div class="ev-grid">${fl.map(f => { const home = G.home && G.home.bid === d.bid && G.home.floor === f, job = st && st.k === 'indoor' && st.bid === d.bid && st.floor === f && !st.done;
      return `<button class="ev-b ${f === IN.floor ? 'cur' : ''} ${home ? 'home' : ''} ${job ? 'job' : ''}" data-ef="${f}">${f === 0 ? 'G' : f}<small>${f === 0 ? 'Lobby' : home ? 'Home' : job ? 'Contract' : d.type === 'apartment' ? 'Apartments' : BT[d.type].name}</small></button>`; }).join('')}
      <button class="ev-b roof" data-ef="roof">ROOF<small>${Math.round(d.h)} m</small></button></div>`;
  openPanel('elev');
  $('elevBody').querySelectorAll('[data-ef]').forEach(b => b.onclick = () => {
    const v = b.dataset.ef; closePanel('elev');
    if (v === 'roof') { exitBuilding(true); return; }
    const f = +v; if (f === IN.floor) return;
    AU.zap(500, 0.25, 0.08, 'sine');
    fadeIO(() => { buildFloor(IN.door, f); placeAt('elevator'); });
  });
}
$('elevClose').onclick = () => closePanel('elev');
PANELS.push('elev');

// ---------------- physics / camera overrides while inside ----------------
const _collide = collide;
collide = function (pos, vel, r, h) {
  if (!IN.active || pos !== P.pos) return _collide(pos, vel, r, h);
  let grounded = false, hit = false;
  for (const c of IN.cols) {
    if (pos.x + r <= c[0] || pos.x - r >= c[3] || pos.z + r <= c[2] || pos.z - r >= c[5] || pos.y + h <= c[1] || pos.y > c[4] + 0.02) continue;
    const dyT = c[4] - pos.y;
    if (dyT < Math.max(0.55, -vel.y * 0.05 + 0.3)) { pos.y = c[4]; if (vel.y < 0) vel.y = 0; grounded = true; continue; }
    const dxL = pos.x + r - c[0], dxR = c[3] - (pos.x - r), dzL = pos.z + r - c[2], dzR = c[5] - (pos.z - r), dyB = pos.y + h - c[1];
    const mh = Math.min(dxL, dxR, dzL, dzR);
    if (dyB < mh && vel.y > 0) { pos.y = c[1] - h; vel.y = 0; hit = true; continue; }
    if (mh === dxL) { pos.x -= dxL; if (vel.x > 0) vel.x = 0; } else if (mh === dxR) { pos.x += dxR; if (vel.x < 0) vel.x = 0; }
    else if (mh === dzL) { pos.z -= dzL; if (vel.z > 0) vel.z = 0; } else { pos.z += dzR; if (vel.z < 0) vel.z = 0; }
    hit = true;
  }
  if (pos.y <= 0) { pos.y = 0; if (vel.y < 0) vel.y = 0; grounded = true; }
  // never leave the room
  const O = IN.O; pos.x = clamp(pos.x, O.x - IN.W / 2 + 0.6, O.x + IN.W / 2 - 0.6); pos.z = clamp(pos.z, O.z - IN.D / 2 + 0.6, O.z + IN.D / 2 - 0.6);
  return { grounded, hit };
};
const _keepOnLand = keepOnLand;
keepOnLand = function (pos, vel) { if (IN.active && pos === P.pos) return; return _keepOnLand(pos, vel); };
const _pointInCols = pointInCols;
pointInCols = function (x, y, z, pad = 0) {
  if (!IN.active || Math.abs(x - IN.O.x) > 200) return _pointInCols(x, y, z, pad);
  if (y > IN.H - 0.15 || Math.abs(x - IN.O.x) > IN.W / 2 - 0.25 || Math.abs(z - IN.O.z) > IN.D / 2 - 0.25) return true;
  for (const c of IN.cols) if (c[1] < IN.H - 0.5 && x > c[0] - pad && x < c[3] + pad && z > c[2] - pad && z < c[5] + pad && y > c[1] - pad && y < c[4] + pad) return true;
  return false;
};
const _curPos = curPos;
curPos = function () { return IN.active ? IN.outPos : _curPos(); };
const _hurtPlayer = hurtPlayer;
hurtPlayer = function (dmg, from) { if (IN.active) return; return _hurtPlayer(dmg, from); };
const _activateSlot = activateSlot;
activateSlot = function (i) { if (IN.active) { toast('Devices are disabled indoors', 'red'); return; } return _activateSlot(i); };
const _fireMissile = fireMissile;
fireMissile = function () { if (IN.active) return; return _fireMissile(); };
const _updateEnv = updateEnv;
updateEnv = function (dt) {
  _updateEnv(dt);
  if (!IN.active) return;
  sun.intensity = 0; hemi.intensity = 0.12; scene.fog.density = 0;
  for (const o of [sky, cloudMesh, stars, moon, rainMesh]) if (o) o.visible = false;
};

// ---------------- per-frame: doors, prompts, interaction ----------------
let promptTarget = null;
function interiorTick() {
  promptTarget = null;
  if (!running || paused || P.dead) { $('inPrompt').classList.add('hidden'); return; }
  if (IN.active) {
    mouseDown = false; P.aimT = 0;
    let best = null, bd = 1e9;
    for (const it of IN.inter) { const d = Math.hypot(it.x - P.pos.x, it.z - P.pos.z); if (d < it.r && d < bd) { bd = d; best = it; } }
    for (const o of IN.objs) if (o.kind === 'obj' && !o.got && o.mesh) { o.mesh.position.y = 1.0 + Math.sin(performance.now() * 0.004) * 0.15; }
    if (best) promptTarget = { label: best.label, act: best.act };
  } else if (P.mode === 'foot' && DOORS.length) {
    const d = nearDoor(P.pos.x, P.pos.z);
    if (d && Math.abs(P.pos.y) < 2) { const st = mission && mission.steps[mission.idx]; const job = st && st.k === 'indoor' && st.bid === d.bid; promptTarget = { label: `Enter ${d.name} · ${BT[d.type].name}${job ? ' · CONTRACT TARGET' : ''}${G.home && G.home.bid === d.bid ? ' · YOUR HOME' : ''}`, act: () => enterBuilding(d, 0) }; }
  }
  const el = $('inPrompt');
  if (promptTarget) { el.innerHTML = `<b>F</b>${promptTarget.label}`; el.classList.remove('hidden'); } else el.classList.add('hidden');
}
setInterval(interiorTick, 100);
// F (and blocked keys indoors) are handled before the main key handler
addEventListener('keydown', (e) => {
  if (!running || paused || e.repeat) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.code === 'KeyF' && promptTarget) {
    if (!IN.active) { const v = nearestVehicle(); if (v && v.pos.distanceTo(P.pos) < 2.0) return; }
    e.stopImmediatePropagation(); e.preventDefault(); promptTarget.act(); interiorTick(); return;
  }
  if (IN.active && ['KeyE', 'KeyH', 'KeyV', 'KeyZ', 'KeyR', 'KeyF', 'KeyT'].includes(e.code)) {
    e.stopImmediatePropagation(); if (e.code !== 'KeyF') toast('Not available indoors', 'red');
  }
}, true);

// ---------------- indoor contracts ----------------
function sIndoor(door, floor, label, n = 1, item) { return { k: 'indoor', p: P3(door.x + door.nx * 2, 0, door.z + door.nz * 2), bid: door.bid, floor, label: `${label} · ${door.name}, floor ${floor}`, n, got: 0, done: false, item }; }
function pickDoor(a, b, minFloors = 4, from = curPos()) {
  const c = DOORS.filter(d => d.floors >= minFloors && !d.spire).filter(d => { const q = Math.hypot(d.x - from.x, d.z - from.z); return q >= a && q <= b; });
  return c.length ? mpick(c) : (DOORS.length ? mpick(DOORS) : null);
}
const fpick = (d, lo = 0.2, hi = 0.9) => Math.max(1, Math.min(d.floors - 1, Math.round(d.floors * (lo + Math.random() * (hi - lo)))));
TPL.push(
  { id: 'heist', name: 'Data Heist', cat: 'tech', req: 'any', gen() { const d = pickDoor(150, 700); if (!d) return null; const f = fpick(d); const dd = pathLen([P3(d.x, 0, d.z)]); return C({ steps: [sIndoor(d, f, 'Recover the data core', 1, 'Data core')], time: est(dd, 'any') + 150, base: 900 + dd * 0.6 + f * 6, desc: `Ride the elevator in ${d.name} to floor ${f} and grab the data core before anyone notices.` }); } },
  { id: 'reboot', name: 'Server Reboot', cat: 'tech', req: 'any', gen() { const d = pickDoor(150, 800); if (!d) return null; const f = fpick(d); const dd = pathLen([P3(d.x, 0, d.z)]); return C({ steps: [sIndoor(d, f, 'Reboot 3 server nodes', 3, 'Server node')], time: est(dd, 'any') + 170, base: 1100 + dd * 0.6 + f * 6, desc: `Three server nodes on floor ${f} of ${d.name} crashed. Reboot all of them.` }); } },
  { id: 'courier', name: 'Indoor Courier', cat: 'logistics', req: 'any', gen() { const a = pickDoor(100, 500, 3); if (!a) return null; const b = pickDoor(300, 900, 3, P3(a.x, 0, a.z)) || a; const fa = fpick(a), fb = fpick(b); const dd = pathLen([P3(a.x, 0, a.z), P3(b.x, 0, b.z)]); return C({ steps: [sIndoor(a, fa, 'Pick up the parcel', 1, 'Parcel'), sIndoor(b, fb, 'Deliver the parcel', 1, 'Parcel drop')], time: est(dd, 'any') + 240, base: 1300 + dd * 0.65, desc: `Collect a parcel from ${a.name} (floor ${fa}) and hand it over in ${b.name} (floor ${fb}).` }); } },
  { id: 'penthouse', name: 'Penthouse Delivery', cat: 'transport', req: 'any', gen() { const d = pickDoor(200, 900, 30); if (!d) return null; const f = d.floors - 1; const dd = pathLen([P3(d.x, 0, d.z)]); return C({ steps: [sIndoor(d, f, 'Deliver to the penthouse', 1, 'Penthouse drop')], time: est(dd, 'any') + 140, base: 1000 + dd * 0.6 + f * 5, desc: `A VIP is waiting on the top floor (${f}) of ${d.name}.` }); } },
  { id: 'inspect', name: 'Building Inspection', cat: 'security', req: 'any', gen() { const d = pickDoor(150, 700, 6); if (!d) return null; const f = fpick(d, 0.1, 0.5); const dd = pathLen([P3(d.x, 0, d.z)]); return C({ steps: [sIndoor(d, f, 'Check 4 security sensors', 4, 'Sensor')], time: est(dd, 'any') + 200, base: 1150 + dd * 0.6, desc: `Walk floor ${f} of ${d.name} and check all four security sensors.` }); } },
);

// ---------------- hooks into game start / panels ----------------
const _startGame = startGame;
startGame = function () { _startGame(); try { buildDoors(); } catch (e) { console.error('doors', e); } };
$('homeBtn').onclick = () => {
  if (!G.home) { toast('You don\'t own a home yet — buy an apartment in any Residences building', 'red'); return; }
  const d = doorOf(G.home.bid); if (!d) { toast('Your home is in a different city size', 'red'); return; }
  closePanel('pause'); if (IN.active) { clearInterior(); IN.active = false; }
  if (P.mode !== 'foot') exitVehicle(true);
  enterBuilding(d, G.home.floor);
};
SKY.day = skylineTex(false); SKY.night = skylineTex(true);
Object.assign(window.__AETH, { camera, composer, interiorTick, get promptTarget() { return promptTarget; }, startGame, IN, DOORS: () => DOORS, enterBuilding, exitBuilding, buildFloor, nearDoor, openElevator, buyHome, respawnPoint, doorOf });
