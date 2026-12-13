// ================= ADDRESS SEARCH (I) =================
// Every building gets a street address. Search by name, address or kind of place, see what it is,
// set a waypoint (beacon + map marker + HUD arrow) or pay a sky-taxi to travel there instantly.
const AVE = ['Aurora', 'Helix', 'Lumen', 'Cascade', 'Nova', 'Orchid', 'Zenith', 'Meridian', 'Prism', 'Halcyon', 'Tidal', 'Solace', 'Kepler', 'Lyra', 'Vireo', 'Ember', 'Iris', 'Opal', 'Celest', 'Nimbus'];
const AVE_SUF = ['Avenue', 'Boulevard', 'Way', 'Parkway', 'Promenade'];
const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const aveName = (i) => `${AVE[i % AVE.length]} ${AVE_SUF[Math.floor(i / AVE.length) % AVE_SUF.length]}`;
function addressOf(x, z, nx, nz) {
  if (nx) { const ai = Math.round((x + HALF) / B), j = clamp(Math.floor((z + HALF) / B), 0, N - 1), w = ((z + HALF) - j * B) / B; return `${(j + 1) * 100 + Math.floor(clamp(w, 0, 0.99) * 48) * 2 + (nx > 0 ? 2 : 1)} ${aveName(ai)}`; }
  const si = Math.round((z + HALF) / B), i = clamp(Math.floor((x + HALF) / B), 0, N - 1), w = ((x + HALF) - i * B) / B; return `${(i + 1) * 100 + Math.floor(clamp(w, 0, 0.99) * 48) * 2 + (nz > 0 ? 2 : 1)} ${ordinal(si + 1)} Street`;
}
const district = (x, z) => { const ns = z < -HALF / 3 ? 'North' : z > HALF / 3 ? 'South' : '', ew = x < -HALF / 3 ? 'West' : x > HALF / 3 ? 'East' : ''; return [ns, ew].filter(Boolean).join('-') || 'Downtown'; };
const TYPE_DESC = {
  office: 'Office tower. Upper floors are open-plan offices with data caches to loot; the lobby elevator reaches every floor and the roof.',
  apartment: 'Residential tower. Every upper floor is an apartment you can buy as your home — rest for a bonus, trophy wall, respawn point.',
  hotel: 'Hotel. Suites and corridors on every floor, with data caches to find; a quick way up to the rooftop.',
  shop: 'Shopping mall. Glowing product shelves and checkouts on every floor; caches on upper floors.',
  cafe: 'Café. Counter, tables and plants — a cosy stop with caches upstairs.',
  lab: 'Research labs. Benches, server racks and containment tubes; caches on upper floors.',
};
let PLACES = [];
function buildPlaces() {
  PLACES = DOORS.map(d => ({ kind: d.type, name: d.name, addr: addressOf(d.x, d.z, d.nx, d.nz), x: d.x + d.nx * 2.5, y: 0, z: d.z + d.nz * 2.5, door: d, floors: d.floors, h: d.h, dist: district(d.x, d.z) }));
  for (const d of PLACES) if (d.door.spire) { d.kind = 'landmark'; d.landmark = 'spire'; }
  const sp = spawnPoint();
  PLACES.push({ kind: 'landmark', name: 'Central Plaza', addr: 'City centre', x: sp.x, y: 0, z: sp.z, desc: 'Where you arrive in AETHERIA and reboot after a knockout. Fountains, gardens and the start of most journeys.', dist: 'Downtown' });
  gateObjs.forEach((g, i) => PLACES.push({ kind: 'transit', name: `${gateName(g)[0]}${gateName(g).slice(1).toLowerCase()} teleport`, addr: addressOf(g.x, g.z, 0, 1), x: g.x, y: 0, z: g.z, desc: 'Teleport gate. Walk, drive or fly through it to jump to another gate across the city.', dist: district(g.x, g.z) }));
  pads.forEach((p, i) => { if (p.y < 5) return; PLACES.push({ kind: 'transit', name: `Skyport ${i + 1}`, addr: `Rooftop, ${addressOf(p.x, p.z, 0, 1)}`, x: p.x, y: p.y + 0.2, z: p.z, desc: `Rooftop landing pad ${Math.round(p.y)} m up. Hover jets park here.`, dist: district(p.x, p.z) }); });
  for (const A of AR.list) PLACES.push({ kind: 'arena', name: A.name, addr: `${AY} m above ${district(A.x, A.z)}`, x: A.x, y: AY, z: A.z, arena: A, desc: 'Sky Arena: free-for-all PvP, first to 10 knockouts wins 2,500 CR. Practice drones (P) when nobody else is there.', dist: district(A.x, A.z) });
}
const KIND_LABEL = { office: 'Offices', apartment: 'Residences', hotel: 'Hotel', shop: 'Mall', cafe: 'Café', lab: 'Labs', landmark: 'Landmark', transit: 'Transit', arena: 'Arena' };
const KIND_COL = { office: '#5ee7ff', apartment: '#ffd36b', hotel: '#ff9ad5', shop: '#c6ff4d', cafe: '#ffa94d', lab: '#b48cff', landmark: '#ffffff', transit: '#9ad8ff', arena: '#ff5a76' };
function placeDesc(p) {
  if (p.desc) return p.desc;
  if (p.landmark === 'spire') return 'The Aether Spire: the tallest structure in the city with a sky deck at 560 m and the space tether above. Its lobby elevator reaches the roof.';
  let s = TYPE_DESC[p.kind] || '';
  if (p.kind === 'apartment') { const lo = homePrice(p.door, 1), hi = homePrice(p.door, p.floors - 1); s += ` Homes from ${lo.toLocaleString()} CR (floor 1) to ${hi.toLocaleString()} CR (floor ${p.floors - 1}).`; }
  return s;
}

// ---------------- waypoint ----------------
const WP = { p: null, beam: null, ring: null };
function setWaypoint(p) {
  clearWaypoint(true); WP.p = p;
  const col = new THREE.Color(KIND_COL[p.kind] || '#ffd36b'); const hc = col.clone().multiplyScalar(2.2);
  WP.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 700, 12, 1, true), new THREE.MeshBasicMaterial({ color: hc, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  WP.beam.position.set(p.x, p.y + 350, p.z); scene.add(WP.beam);
  WP.ring = new THREE.Mesh(new THREE.TorusGeometry(4, 0.25, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: hc })); WP.ring.position.set(p.x, p.y + 0.3, p.z); scene.add(WP.ring);
  toast(`Waypoint set · ${p.name} · ${Math.round(Math.hypot(p.x - curPos().x, p.z - curPos().z))} m`, 'gold'); renderWp();
}
function clearWaypoint(quiet) {
  for (const m of [WP.beam, WP.ring]) if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
  WP.p = WP.beam = WP.ring = null; renderWp(); if (!quiet) toast('Waypoint cleared', '');
}
const wpEl = document.createElement('div'); wpEl.id = 'wpHud'; wpEl.className = 'hidden'; $('hud').appendChild(wpEl);
function renderWp() {
  if (!WP.p || IN.active) { wpEl.classList.add('hidden'); return; }
  const c = curPos(), dx = WP.p.x - c.x, dz = WP.p.z - c.z, d = Math.hypot(dx, dz);
  const yaw = P.mode === 'foot' ? camS.yaw : P.veh.yaw;
  const rel = Math.atan2(dx, dz) - yaw;
  wpEl.classList.remove('hidden');
  wpEl.innerHTML = `<i style="transform:rotate(${(-rel * 180 / Math.PI).toFixed(0)}deg);color:${KIND_COL[WP.p.kind]}">▲</i><b>${escH(WP.p.name)}</b><span>${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'}${WP.p.y > 5 ? ` · ${Math.round(WP.p.y - c.y)} m up` : ''}</span><em>I · search</em>`;
  if (d < 10 && Math.abs(WP.p.y - c.y) < 12) { toast(`Arrived at ${WP.p.name}`, 'gold'); AU.chime(990, 1320); clearWaypoint(true); }
  if (WP.ring) WP.ring.rotation.y += 0.05;
}
setInterval(() => { if (running) renderWp(); }, 120);
const _drawMarkers = drawMarkers;
drawMarkers = function (c, scl, big) {
  _drawMarkers(c, scl, big);
  if (!WP.p) return; const r = (px) => px / scl, s = r(big ? 11 : 8);
  c.save(); c.translate(WP.p.x, WP.p.z); c.rotate(Math.PI / 4); c.fillStyle = KIND_COL[WP.p.kind] || '#ffd36b'; c.strokeStyle = '#02121c'; c.lineWidth = r(2); c.fillRect(-s / 2, -s / 2, s, s); c.strokeRect(-s / 2, -s / 2, s, s); c.restore();
};

// ---------------- sky-taxi ----------------
let taxiCd = 0;
const taxiFee = (p) => Math.max(50, Math.round(Math.hypot(p.x - curPos().x, p.z - curPos().z) * 0.4 / 10) * 10);
function travelTo(p) {
  if (!p) return;
  if (p.arena) { closePanel('addr'); joinArena(p.arena.id); return; }
  if (performance.now() < taxiCd) { toast(`Sky-taxi is on its way back — ${Math.ceil((taxiCd - performance.now()) / 1000)} s`, 'red'); return; }
  const fee = taxiFee(p); if (G.credits < fee) { toast(`Sky-taxi costs ${fee.toLocaleString()} CR`, 'red'); return; }
  if (P.dead) return;
  if (mission && mission.noTaxi) { toast('Not during this contract', 'red'); return; }
  closePanel('addr');
  G.credits -= fee; taxiCd = performance.now() + 8000; saveGame();
  fadeIO(() => {
    if (IN.active) { clearInterior(); IN.active = false; setWorldVisible(true); $('inLabel').classList.add('hidden'); camS.dist = IN.saved ? IN.saved.dist : camS.dist; }
    if (AR.cur) leaveArena(true);
    if (P.mode !== 'foot') exitVehicle(true);
    P.pos.set(p.x, p.y, p.z); P.vel.set(0, 0, 0);
    if (p.door) { camS.yaw = Math.atan2(-p.door.nx, -p.door.nz); P.yaw = camS.yaw; }
    toast(`Sky-taxi · ${p.name} · −${fee.toLocaleString()} CR`, '');
    if (WP.p === p) clearWaypoint(true);
  });
}

// ---------------- panel ----------------
const ADDR = { q: '', kind: 'all', sel: null, sort: 'near' };
const ADDR_KINDS = [['all', 'All'], ['apartment', 'Residences'], ['office', 'Offices'], ['hotel', 'Hotels'], ['shop', 'Malls'], ['cafe', 'Cafés'], ['lab', 'Labs'], ['landmark', 'Landmarks'], ['transit', 'Transit'], ['arena', 'Arenas'], ['special', 'Home & contract']];
function addrMatches() {
  const q = ADDR.q.toLowerCase().trim(), c = curPos();
  const st = mission && mission.steps[mission.idx];
  let list = PLACES;
  if (ADDR.kind === 'special') list = list.filter(p => p.door && ((G.home && G.home.bid === p.door.bid) || (st && st.k === 'indoor' && st.bid === p.door.bid)));
  else if (ADDR.kind !== 'all') list = list.filter(p => p.kind === ADDR.kind);
  if (q) { const words = q.split(/\s+/); list = list.filter(p => { const hay = `${p.name} ${p.addr} ${KIND_LABEL[p.kind]} ${p.dist}`.toLowerCase(); return words.every(w => hay.includes(w)); }); }
  const d2 = (p) => (p.x - c.x) ** 2 + (p.z - c.z) ** 2;
  list = list.slice().sort(ADDR.sort === 'near' ? (a, b) => d2(a) - d2(b) : ADDR.sort === 'tall' ? (a, b) => (b.h || b.y || 0) - (a.h || a.y || 0) : (a, b) => a.name.localeCompare(b.name));
  return list;
}
function renderAddr(keepFocus) {
  const all = addrMatches(), list = all.slice(0, 80), c = curPos();
  if (!ADDR.sel || !all.includes(ADDR.sel)) ADDR.sel = list[0] || null;
  $('addrKinds').innerHTML = ADDR_KINDS.map(([k, n]) => `<button class="chip ${ADDR.kind === k ? 'on' : ''}" data-ak="${k}">${n}</button>`).join('') + `<span style="flex:1"></span>${[['near', 'Nearest'], ['tall', 'Tallest'], ['az', 'A–Z']].map(([k, n]) => `<button class="chip ${ADDR.sort === k ? 'on' : ''}" data-as="${k}">${n}</button>`).join('')}`;
  $('addrCount').textContent = `${all.length.toLocaleString()} place${all.length === 1 ? '' : 's'}${all.length > 80 ? ' · showing 80 — type to narrow it down' : ''}`;
  const st = mission && mission.steps[mission.idx];
  $('addrList').innerHTML = list.length ? list.map((p, i) => {
    const d = Math.hypot(p.x - c.x, p.z - c.z), tag = p.door && G.home && G.home.bid === p.door.bid ? '<b class="atag home">HOME</b>' : p.door && st && st.k === 'indoor' && st.bid === p.door.bid ? '<b class="atag job">CONTRACT</b>' : '';
    return `<button class="arow ${p === ADDR.sel ? 'sel' : ''}" data-ai="${i}" style="--ac:${KIND_COL[p.kind]}"><i></i><span><b>${escH(p.name)}</b>${tag}<small>${escH(p.addr)} · ${KIND_LABEL[p.kind]}</small></span><em>${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'}</em></button>`;
  }).join('') : '<div class="note" style="padding:24px">No places match. Try a building name, a street (“Helix Avenue”, “5th Street”) or a kind (“café”, “labs”).</div>';
  const p = ADDR.sel;
  if (p) {
    const d = Math.hypot(p.x - c.x, p.z - c.z), dir = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((Math.atan2(p.x - c.x, -(p.z - c.z)) + TAU) % TAU) / (TAU / 8)) % 8];
    const isWp = WP.p === p;
    $('addrDetail').innerHTML = `<div class="ad-k" style="color:${KIND_COL[p.kind]}">${KIND_LABEL[p.kind].toUpperCase()}${p.dist ? ' · ' + p.dist.toUpperCase() : ''}</div><h2>${escH(p.name)}</h2><div class="ad-a">${escH(p.addr)}</div>
      <p>${placeDesc(p)}</p>
      <div class="dstats">${p.floors ? `<div><span>Floors</span><b>${p.floors}</b></div><div><span>Height</span><b>${Math.round(p.h)} m</b></div>` : ''}${p.y > 5 && !p.floors ? `<div><span>Altitude</span><b>${Math.round(p.y)} m</b></div>` : ''}<div><span>Distance</span><b>${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'} ${dir}</b></div>${!p.arena ? `<div><span>Sky-taxi</span><b>${taxiFee(p).toLocaleString()} CR</b></div>` : ''}</div>
      <div class="ad-b"><button class="btn big" id="addrWp">${isWp ? 'CLEAR WAYPOINT' : 'SET WAYPOINT'}</button><button class="btn" id="addrGo">${p.arena ? 'JOIN ARENA' : `TRAVEL NOW · ${taxiFee(p).toLocaleString()} CR`}</button></div>
      <div class="ad-n">The waypoint shows as a light beam, a diamond on the map and an arrow at the top of the screen. The sky-taxi drops you at the door instantly.</div>`;
    $('addrWp').onclick = () => { if (isWp) clearWaypoint(); else { setWaypoint(p); closePanel('addr'); } };
    $('addrGo').onclick = () => travelTo(p);
  } else $('addrDetail').innerHTML = '';
  $('addrKinds').querySelectorAll('[data-ak]').forEach(b => b.onclick = () => { ADDR.kind = b.dataset.ak; ADDR.sel = null; renderAddr(); });
  $('addrKinds').querySelectorAll('[data-as]').forEach(b => b.onclick = () => { ADDR.sort = b.dataset.as; ADDR.sel = null; renderAddr(); });
  $('addrList').querySelectorAll('[data-ai]').forEach(b => b.onclick = () => { ADDR.sel = list[+b.dataset.ai]; renderAddr(); });
  $('addrList').querySelectorAll('[data-ai]').forEach(b => b.ondblclick = () => { setWaypoint(list[+b.dataset.ai]); closePanel('addr'); });
}
$('addrQ').oninput = () => { ADDR.q = $('addrQ').value; ADDR.sel = null; renderAddr(true); };
$('addrQ').onkeydown = (e) => {
  e.stopPropagation();
  if (e.key === 'Enter' && ADDR.sel) { setWaypoint(ADDR.sel); closePanel('addr'); }
  else if (e.key === 'Escape') closePanel('addr');
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const l = addrMatches().slice(0, 80); const i = l.indexOf(ADDR.sel); ADDR.sel = l[clamp(i + (e.key === 'ArrowDown' ? 1 : -1), 0, l.length - 1)]; renderAddr(); const el = $('addrList').querySelector('.sel'); if (el) el.scrollIntoView({ block: 'nearest' }); }
};
PANELS.push('addr');
const _openPanelS = openPanel;
openPanel = function (id) { _openPanelS(id); if (id === 'addr') { if (!PLACES.length) buildPlaces(); renderAddr(); $('addrQ').focus(); $('addrQ').select(); setTimeout(() => $('addrQ').focus(), 30); } };
$('addrClose').onclick = () => closePanel('addr');
$('addrBtn').onclick = () => openPanel('addr');
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyI' || !running || e.repeat) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (paused && $('addr').classList.contains('hidden')) return;
  e.preventDefault(); togglePanel('addr');
});
const _startGameS = startGame;
startGame = function () { _startGameS(); try { buildPlaces(); } catch (e) { console.error('places', e); } };
Object.assign(window.__AETH, { startGame, PLACES: () => PLACES, setWaypoint, clearWaypoint, travelTo, addressOf, renderAddr, ADDR, WP });
