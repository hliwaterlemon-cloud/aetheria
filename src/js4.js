
// ================= DEVICES (equippable active gadgets) =================
G.dev = G.dev || {};
G.loadout = Array.isArray(G.loadout) && G.loadout.length === 4 ? G.loadout : [null, null, null, null];
if (!Object.keys(G.dev).length) { G.dev.blink = 1; G.loadout[0] = 'blink'; G.devGift = true; }
const dl = (id) => G.dev[id] | 0;
const DV = { cd: {}, surge: 0, cloak: 0, cloakOn: false, lowgrav: 0, heal: 0, healRate: 0, sonar: 0, mines: [], jpads: [], domes: [], wells: [], turrets: [], grenades: [], strikes: [], arcs: [], anchor: null, portals: [], portalCd: 0, portalT: 0, padCd: 0 };
const devSpd = () => (DV.surge > 0 ? 1.75 : 1) * thrM();
const gravMul = () => DV.lowgrav > 0 ? 0.28 : 1;
const cloaked = () => DV.cloak > 0;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const chest = () => P.mode === 'foot' ? P.pos.clone().add(V3(0, 1.3, 0)) : P.veh.pos.clone();
const camDir = () => camera.getWorldDirection(V3());
const enemyDrones = () => drones.filter(d => !(d.ally > 0));
function softHit(d, amt) { if (d.hp <= 0) return; if (d.hp - amt <= 0) hitDrone(d, amt + 1, d.g.position.clone()); else d.hp -= amt; }
function nearestEnemy(p, r, skip) { let best = null, bd = r; for (const d of drones) { if (d.ally > 0 || (skip && skip.includes(d))) continue; const l = d.g.position.distanceTo(p); if (l < bd) { bd = l; best = d; } } return best; }
const gm = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
const addMesh = (geo, mat, p) => { const m = new THREE.Mesh(geo, mat); if (p) m.position.copy(p); scene.add(m); return m; };
const killMesh = (m) => { if (!m) return; scene.remove(m); m.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };
const ringFx = (p, color, maxR, dur = 0.6) => { const m = addMesh(new THREE.TorusGeometry(1, 0.08, 6, 64).rotateX(Math.PI / 2), gm(color, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), p); FXR.push({ m, t: 0, dur, maxR }); };
const FXR = [];
const SHARED_MATS = new Set(Object.values(MAT));
function setCloak(root, on, op) { root.traverse(o => { if (!o.isMesh || o === PM.shield || SHARED_MATS.has(o.material) || o.material.blending === THREE.AdditiveBlending || o.material.isShaderMaterial) return; const m = o.material; if (m.userData.t0 === undefined) { m.userData.t0 = m.transparent; m.userData.o0 = m.opacity; } m.transparent = on ? true : m.userData.t0; m.opacity = on ? op : m.userData.o0; }); }

const DEVICES = [
  { id: 'blink', name: 'Blink Drive', col: '#5ee7ff', base: 900, cd: [5, 4, 3], desc: 'Teleport instantly in the direction you are looking. Works on foot and in vehicles — stops before walls.', stats: l => [['Range', `${20 + 8 * l} m`]], use: useBlink },
  { id: 'surge', name: 'Overdrive Core', col: '#ffd36b', base: 1100, cd: [20, 17, 14], desc: 'Floods your suit and vehicle with power: 75% faster running, driving and flying.', stats: l => [['Duration', `${6 + 2 * l} s`], ['Speed', '+75%']], use: (l) => { DV.surge = 6 + 2 * l; AU.zap(140, 0.8, 0.12, 'sawtooth'); ringFx(chest(), new THREE.Color(3, 2.2, 0.6), 10); camS.fovKick = 12; } },
  { id: 'rocket', name: 'Rocket Boots', col: '#ff9a4d', base: 1000, cd: [6, 5, 4], desc: 'Instant vertical launch. On foot you rocket skyward; in a car you hop; in a jet you get a forward burst.', stats: l => [['Launch', `${36 + 8 * l} m/s`]], use: useRocket },
  { id: 'jumppad', name: 'Jump Pad Deployer', col: '#7dff8a', base: 1200, cd: [6, 5, 4], desc: 'Drop a portable grav-lift pad anywhere — streets, rooftops, even under your car.', stats: l => [['Pads at once', `${1 + l}`], ['Lifetime', '45 s'], ['Launch', `${55 + 10 * l} m/s`]], use: useJumpPad },
  { id: 'lowgrav', name: 'Anti-Grav Field', col: '#9ad8ff', base: 1400, cd: [22, 19, 16], desc: 'Bends local gravity to 28%. Moon-jumps on foot, floaty car jumps.', stats: l => [['Duration', `${8 + 3 * l} s`], ['Gravity', '28%']], use: (l) => { DV.lowgrav = 8 + 3 * l; AU.zap(90, 1, 0.12, 'sine'); ringFx(chest(), new THREE.Color(0.6, 2, 3.4), 14, 0.9); } },
  { id: 'recall', name: 'Chrono Anchor', col: '#c9a7ff', base: 1500, cd: [12, 10, 8], desc: 'Press once to drop an anchor. Press again within 30 s to snap back to it and heal.', stats: l => [['Anchor time', '30 s'], ['Heal on recall', `${10 + 10 * l}`]], use: useRecall },
  { id: 'portal', name: 'Portal Pair', col: '#ff8a3d', base: 2400, cd: [3, 2.5, 2], desc: 'Place an orange portal, then a blue one. Walk, drive or fly through either to come out of the other.', stats: l => [['Lifetime', `${60 + 30 * l} s`], ['Works with', 'foot · car · jet']], use: usePortal },
  { id: 'cloak', name: 'Phase Cloak', col: '#b6c2d0', base: 1800, cd: [24, 21, 18], desc: 'Bend light around you. Drones lose track of you and stop firing.', stats: l => [['Duration', `${6 + 2 * l} s`]], use: (l) => { DV.cloak = 6 + 2 * l; AU.zap(600, 0.6, 0.08, 'sine'); ringFx(chest(), new THREE.Color(1.5, 1.8, 2.2), 6); } },
  { id: 'nanoheal', name: 'Nanite Swarm', col: '#ff6b8a', base: 1000, cd: [22, 19, 16], desc: 'Releases repair nanites that rebuild your integrity over 3 seconds.', stats: l => [['Heal', `${40 + 20 * l} HP`]], use: (l) => { DV.heal = 3; DV.healRate = (40 + 20 * l) / 3; AU.chime(660, 880); } },
  { id: 'dome', name: 'Barrier Dome', col: '#5ec8ff', base: 2000, cd: [26, 23, 20], desc: 'Deploys a stationary energy dome that destroys incoming enemy bolts.', stats: l => [['Radius', `${9 + l} m`], ['Duration', `${10 + 3 * l} s`]], use: useDome },
  { id: 'tesla', name: 'Arc Coil', col: '#8fd0ff', base: 1600, cd: [9, 7.5, 6], desc: 'Chain lightning jumps from you to the nearest drone and onward to its neighbours.', stats: l => [['Targets', `${3 + l}`], ['Damage each', `${60 + 30 * l}`], ['Range', '75 m']], use: useTesla },
  { id: 'gravbomb', name: 'Singularity Grenade', col: '#a070ff', base: 2200, cd: [16, 14, 12], desc: 'Throws a micro black hole that drags nearby drones into a crushing vortex.', stats: l => [['Pull radius', '38 m'], ['Duration', `${3 + l} s`], ['Damage/s', `${25 + 15 * l}`]], use: (l) => throwGrenade('grav', l) },
  { id: 'cryo', name: 'Cryo Grenade', col: '#bff4ff', base: 1700, cd: [15, 13, 11], desc: 'Flash-freezes drones in the blast. Frozen drones stop firing, sink, and take double damage.', stats: l => [['Radius', `${18 + 4 * l} m`], ['Freeze', `${4 + l} s`], ['Damage taken', 'x2']], use: (l) => throwGrenade('cryo', l) },
  { id: 'mine', name: 'Sky Mine Layer', col: '#ff5a76', base: 1300, cd: [3, 2.5, 2], desc: 'Deploys floating proximity mines that detonate when a drone flies close.', stats: l => [['Mines at once', `${3 + l}`], ['Blast damage', `${150 + 50 * l}`], ['Trigger', '14 m']], use: useMine },
  { id: 'shock', name: 'Shockwave Ring', col: '#ffe36b', base: 1400, cd: [12, 10.5, 9], desc: 'A concussive ring that hurls drones away and stuns their systems.', stats: l => [['Radius', `${30 + 10 * l} m`], ['Stun', `${2 + l} s`], ['Damage', '30']], use: useShock },
  { id: 'orbital', name: 'Orbital Lance', col: '#ff4d4d', base: 4500, cd: [50, 42, 35], desc: 'Paints your aim point for a satellite. Two seconds later a sky-beam vaporises everything in the zone.', stats: l => [['Damage', `${400 + 150 * l}`], ['Radius', '24 m'], ['Delay', '2 s']], use: useOrbital },
  { id: 'hack', name: 'Drone Hijacker', col: '#4dffc3', base: 2600, cd: [30, 26, 22], desc: 'Hacks the nearest drone (not bosses) into an ally that hunts its friends, then self-destructs for the bounty.', stats: l => [['Control time', `${15 + 5 * l} s`], ['Range', '140 m']], use: useHack },
  { id: 'turret', name: 'Holo Turret', col: '#6bffea', base: 2800, cd: [30, 26, 22], desc: 'Deploys a stationary auto-turret with seeker bolts. Great for Hold the Line contracts.', stats: l => [['Turrets at once', l >= 3 ? '3' : '2'], ['Lifetime', `${25 + 10 * l} s`], ['Fire rate', '2.2/s']], use: useTurret },
  { id: 'tractor', name: 'Tractor Beam', col: '#ffd36b', base: 1200, cd: [30, 25, 20], desc: 'Yanks every data shard, salvage cube and landed supply pod in range straight to you.', stats: l => [['Range', `${150 + 50 * l} m`]], use: useTractor },
  { id: 'sonar', name: 'Recon Sonar', col: '#7dffb0', base: 900, cd: [20, 17, 14], desc: 'A city-wide ping that marks drones, pods, shards and salvage on your screen.', stats: l => [['Duration', `${10 + 3 * l} s`], ['Range', '800 m']], use: (l) => { DV.sonar = 10 + 3 * l; AU.zap(1200, 1.2, 0.08, 'sine'); ringFx(chest(), new THREE.Color(0.5, 3, 1.4), 120, 1.6); } },
];
const DEV = Object.fromEntries(DEVICES.map(d => [d.id, d]));
const devCost = (d) => Math.round(d.base * (dl(d.id) === 0 ? 1 : 0.9 * dl(d.id) + 0.4) / 50) * 50;

function activateSlot(i) {
  const id = G.loadout[i]; if (!id) { toast(`Slot ${i + 1} is empty — equip a device in the Armory (B)`, 'red'); return; }
  const d = DEV[id], l = dl(id); if (!d || !l || P.dead) return;
  if ((DV.cd[id] || 0) > 0) { AU.zap(180, 0.06, 0.04, 'square'); return; }
  const r = d.use(l);
  if (r !== false) DV.cd[id] = d.cd[l - 1] * cdF();
  renderHotbar();
}

// ---- individual device logic
function useBlink(l) {
  const dir = camDir(); const range = 20 + 8 * l;
  const o = chest(); let t = rayCols(o, dir, range * (P.mode === 'foot' ? 1 : 1.6)); t = Math.max(0, t - (P.mode === 'foot' ? 1.5 : 4));
  for (let k = 0; k < 24; k++) emit(o.clone().addScaledVector(dir, t * k / 24), 2, COL.cyan, 2, 0.5, 1.2);
  if (P.mode === 'foot') { P.pos.copy(o.addScaledVector(dir, t)).add(V3(0, -1.3, 0)); if (P.pos.y < 0) P.pos.y = 0; P.vel.multiplyScalar(0.3); }
  else { P.veh.pos.addScaledVector(dir, t); if (P.veh.pos.y < 0.2) P.veh.pos.y = 0.2; }
  camS.fovKick = 22; AU.zap(1800, 0.25, 0.1, 'sine'); AU.noise(0.3, 0.15, 4000, 'highpass');
}
function useRocket(l) {
  if (P.mode === 'foot') { P.vel.y = 36 + 8 * l; P.vel.x += Math.sin(camS.yaw) * 8; P.vel.z += Math.cos(camS.yaw) * 8; P.onGround = false; }
  else if (P.mode === 'car') P.veh.vel.y = 22 + 5 * l;
  else P.veh.vel.addScaledVector(camDir(), 60 + 15 * l);
  emit(curPos().clone(), 50, COL.fire, 12, 0.8, 2, -6); AU.noise(0.8, 0.35, 900, 'lowpass'); camS.shake = 0.3;
}
function useJumpPad(l) {
  const p = curPos(); const y = P.mode === 'foot' ? p.y : Math.max(0, topAt(p.x, p.z));
  const g = new THREE.Group(); g.position.set(p.x, y + 0.08, p.z);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 0.25, 32), gm(new THREE.Color(0.6, 3, 1.4))));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 30, 24, 1, true).translate(0, 15, 0), beamMat.clone()); beam.material.uniforms.uTime = U.time; beam.material.uniforms.uCol = { value: new THREE.Color(0.6, 3, 1.4) }; g.add(beam);
  scene.add(g); DV.jpads.push({ g, p: g.position, t: 45, l });
  while (DV.jpads.length > 1 + l) killMesh(DV.jpads.shift().g);
  AU.chime(500, 750); emit(g.position.clone(), 30, new THREE.Color(0.6, 3, 1.4), 6, 0.6, 1.4);
}
function useRecall(l) {
  if (!DV.anchor) {
    const p = curPos().clone(); const g = addMesh(new THREE.CylinderGeometry(0.6, 0.6, 40, 16, 1, true).translate(0, 20, 0), gm(new THREE.Color(2.4, 1.6, 3.4), { transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), p);
    DV.anchor = { p, g, t: 30 }; toast('Chrono anchor set — press again within 30 s to snap back'); AU.zap(400, 0.4, 0.1, 'sine'); return false;
  }
  const a = DV.anchor; emit(curPos().clone(), 40, new THREE.Color(2.4, 1.6, 3.4), 10, 0.6, 1.6);
  if (P.mode === 'foot') { P.pos.copy(a.p); P.vel.set(0, 0, 0); } else { P.veh.pos.copy(a.p); P.veh.vel.set(0, 0, 0); }
  P.hp = Math.min(maxHp(), P.hp + 10 + 10 * l); killMesh(a.g); DV.anchor = null; camS.fovKick = 18; AU.zap(150, 0.6, 0.15, 'sine'); AU.chime(1200, 600);
}
function makePortalMesh(color) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.32, 12, 64), gm(color)); ring.position.y = 3.6; g.add(ring);
  const disk = new THREE.Mesh(new THREE.CircleGeometry(3, 48), swirlMat); disk.position.y = 3.6; g.add(disk);
  scene.add(g); return g;
}
function usePortal(l) {
  if (DV.portals.length >= 2) { for (const q of DV.portals) killMesh(q.g); DV.portals = []; }
  const p = curPos(); const yaw = camS.yaw;
  const pos = V3(p.x + Math.sin(yaw) * 4, P.mode === 'foot' ? p.y : Math.max(p.y - 3, 0), p.z + Math.cos(yaw) * 4);
  const first = DV.portals.length === 0;
  const g = makePortalMesh(first ? new THREE.Color(4, 1.6, 0.3) : new THREE.Color(0.4, 1.8, 4)); g.position.copy(pos); g.rotation.y = yaw;
  DV.portals.push({ g, p: pos, yaw }); DV.portalT = 60 + 30 * l; DV.portalCd = 1.5;
  AU.zap(first ? 500 : 800, 0.4, 0.1, 'sine');
  toast(first ? 'Orange portal placed — place the blue one somewhere else' : 'Portal link established');
  return !first;
}
function useDome(l) {
  const p = curPos().clone(); const r = 9 + l;
  const m = addMesh(new THREE.SphereGeometry(r, 40, 20, 0, TAU, 0, Math.PI / 2), PM.shield.material.clone(), p);
  m.material.uniforms.uTime = U.time; m.material.uniforms.uA = { value: 1 }; m.material.side = THREE.DoubleSide;
  DV.domes.push({ m, p, r, t: 10 + 3 * l }); while (DV.domes.length > 2) killMesh(DV.domes.shift().m);
  AU.zap(220, 0.8, 0.12, 'sine');
}
function boltBlocked(p) { for (const d of DV.domes) if (p.distanceTo(d.p) < d.r && p.y >= d.p.y - 1) return true; return false; }
function useTesla(l) {
  let src = chest(); const hit = []; const dmg = 60 + 30 * l;
  for (let k = 0; k < 3 + l; k++) {
    const t = nearestEnemy(src, k === 0 ? 75 : 45, hit); if (!t) break;
    hit.push(t); DV.arcs.push({ a: src.clone(), b: t.g.position.clone(), t: 0.35 });
    src = t.g.position.clone(); hitDrone(t, dmg, src.clone());
  }
  if (!hit.length) { toast('Arc Coil: no drones within 75 m', 'red'); return false; }
  AU.noise(0.4, 0.3, 5000, 'highpass'); AU.zap(2400, 0.3, 0.08, 'sawtooth');
}
function throwGrenade(kind, l) {
  const o = chest(); const dir = camDir();
  const col = kind === 'grav' ? new THREE.Color(2.4, 1.2, 4) : new THREE.Color(1.6, 3.4, 4);
  const m = addMesh(new THREE.SphereGeometry(0.35, 16, 10), gm(col), o);
  const v = dir.multiplyScalar(36).add(V3(0, 7, 0)); if (P.mode === 'foot') v.add(P.vel); else v.add(P.veh.vel);
  DV.grenades.push({ kind, l, m, p: m.position, v, t: 1.6 }); AU.zap(300, 0.15, 0.06, 'triangle');
}
function detonate(g) {
  const p = g.p.clone(); killMesh(g.m);
  if (g.kind === 'grav') {
    const grp = new THREE.Group(); grp.position.copy(p);
    grp.add(new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })));
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(4, 0.25, 8, 64), gm(new THREE.Color(2.6, 1.0, 4), { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); grp.add(r1);
    const r2 = r1.clone(); r2.rotation.x = Math.PI / 2; grp.add(r2); scene.add(grp);
    DV.wells.push({ g: grp, p, t: 3 + g.l, dmg: 25 + 15 * g.l }); AU.zap(60, 2, 0.25, 'sine'); AU.noise(1.5, 0.3, 300);
  } else {
    const r = 18 + 4 * g.l; ringFx(p, new THREE.Color(1.6, 3.4, 4), r, 0.5); emit(p, 120, new THREE.Color(1.8, 3.2, 3.8), 22, 0.9, 1.6, 2);
    for (const d of drones) if (!(d.ally > 0) && d.g.position.distanceTo(p) < r) {
      d.frozen = 4 + g.l; d.vel.set(0, 0, 0);
      if (!d.ice) { d.ice = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), new THREE.MeshStandardMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.2, flatShading: true })); d.g.add(d.ice); }
      d.ice.visible = true;
    }
    AU.noise(0.7, 0.4, 6000, 'highpass'); AU.zap(1600, 0.5, 0.1, 'triangle');
  }
}
function useMine(l) {
  const p = chest(); p.y += P.mode === 'foot' ? 1.2 : 0;
  const g = new THREE.Group(); g.position.copy(p);
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 0), MAT.darkMetal));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 6, 32), gm(new THREE.Color(4, 0.4, 0.5))); g.add(ring); scene.add(g);
  DV.mines.push({ g, ring, p: g.position, t: 60, l }); while (DV.mines.length > 3 + l) killMesh(DV.mines.shift().g);
  AU.zap(700, 0.08, 0.06, 'square');
}
function useShock(l) {
  const c = chest(), r = 30 + 10 * l; ringFx(c, new THREE.Color(3.4, 3, 0.8), r, 0.5); emit(c, 60, COL.gold, 30, 0.5, 1.4);
  for (const d of enemyDrones()) { const to = d.g.position.clone().sub(c); const dist = to.length(); if (dist < r) { d.vel.copy(to.normalize().multiplyScalar(70)); d.vel.y += 15; d.stun = 2 + l; softHit(d, 30); } }
  AU.noise(0.6, 0.5, 500, 'lowpass'); camS.shake = 0.5;
}
function useOrbital(l) {
  const tg = aimPoint.clone(); const gy = Math.max(0, topAt(tg.x, tg.z)); if (tg.y > gy + 60) tg.y = gy;
  const g = new THREE.Group(); g.position.set(tg.x, gy + 0.3, tg.z);
  const ring = new THREE.Mesh(new THREE.RingGeometry(23, 24, 64).rotateX(-Math.PI / 2), gm(new THREE.Color(4, 0.4, 0.4), { side: THREE.DoubleSide, transparent: true, depthWrite: false })); g.add(ring);
  const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 900, 6, 1, true).translate(0, 450, 0), gm(new THREE.Color(4, 0.6, 0.6), { transparent: true, opacity: 0.7, depthWrite: false })); g.add(laser);
  scene.add(g); DV.strikes.push({ g, p: g.position, t: 2, l, fired: false, beam: null, bt: 0 });
  toast('Orbital Lance locked — 2 seconds', 'red'); AU.zap(900, 2, 0.08, 'square');
}
function useHack(l) {
  let best = null, bd = 140; const c = chest();
  for (const d of drones) { if (d.ally > 0 || d.kind === 'boss') continue; const dd = d.g.position.distanceTo(c); if (dd < bd) { bd = dd; best = d; } }
  if (!best) { toast('Drone Hijacker: no hackable drone within 140 m', 'red'); return false; }
  best.ally = 15 + 5 * l; best.allyFire = 0.5; best.ring.material = gm(new THREE.Color(0.4, 3.4, 2.4)); best.flee = false;
  DV.arcs.push({ a: c, b: best.g.position.clone(), t: 0.5 }); toast('Drone hijacked — it now fights for you'); AU.chime(400, 1200);
}
function useTurret(l) {
  const p = curPos(); const y = P.mode === 'foot' ? p.y : Math.max(0, topAt(p.x, p.z));
  const g = new THREE.Group(); g.position.set(p.x + Math.sin(camS.yaw) * 2, y, p.z + Math.cos(camS.yaw) * 2);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 1.2, 16).translate(0, 0.6, 0), MAT.darkMetal));
  const head = new THREE.Group(); head.position.y = 1.8; g.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), MAT.metal));
  head.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.6).translate(0, 0, 0.9), MAT.darkMetal));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 6, 32).rotateX(Math.PI / 2), gm(new THREE.Color(0.5, 3.4, 3))); halo.position.y = 1.25; g.add(halo);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g);
  DV.turrets.push({ g, head, p: g.position, t: 25 + 10 * l, cd: 0.3 }); while (DV.turrets.length > (l >= 3 ? 3 : 2)) killMesh(DV.turrets.shift().g);
  AU.chime(600, 900);
}
function useTractor(l) {
  const c = curPos(), R = 150 + 50 * l; let n = 0;
  for (const o of orbSpots) if (o.alive && Math.hypot(o.x - c.x, o.z - c.z, o.y - c.y) < R) { o.alive = false; o.t = 60; G.stats.shards++; n++; earn(25 + rank() * 2, '', '', false); emit(V3(o.x, o.y, o.z), 10, COL.gold, 6, 0.5, 1.2); }
  for (const s of SCRAP) if (s.p.distanceTo(c) < R) { s.p.set(c.x, c.y + 1, c.z); n++; }
  if (pod.active && pod.landed && pod.g.position.distanceTo(c) < R) { pod.g.position.set(c.x, c.y + 1.4, c.z); n++; }
  ringFx(c.clone().setY(c.y + 1), new THREE.Color(3.2, 2.4, 0.6), 40, 0.7);
  toast(n ? `Tractor Beam pulled in ${n} item${n > 1 ? 's' : ''}` : 'Tractor Beam: nothing in range'); AU.zap(300, 0.8, 0.1, 'triangle');
}

// ---- per-frame update
const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 12 * 2 * 3), 3));
const arcLines = new THREE.LineSegments(arcGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(2.4, 3.2, 4.5), transparent: true, depthWrite: false })); arcLines.frustumCulled = false; scene.add(arcLines);
const sonarPool = [];
function sonarMarker(i) { if (!sonarPool[i]) { const d = document.createElement('div'); d.className = 'sonar'; $('hud').appendChild(d); sonarPool[i] = d; } return sonarPool[i]; }
function updateGadgets(dt) {
  for (const k in DV.cd) if (DV.cd[k] > 0) DV.cd[k] -= dt;
  DV.surge = Math.max(0, DV.surge - dt); DV.lowgrav = Math.max(0, DV.lowgrav - dt); DV.cloak = Math.max(0, DV.cloak - dt); DV.sonar = Math.max(0, DV.sonar - dt);
  DV.padCd = Math.max(0, DV.padCd - dt); DV.portalCd = Math.max(0, DV.portalCd - dt);
  if (DV.heal > 0) { DV.heal -= dt; P.hp = Math.min(maxHp(), P.hp + DV.healRate * dt); if (Math.random() < 0.5) emit(chest().add(V3(mr(-1, 1), mr(-1, 1), mr(-1, 1))), 1, new THREE.Color(3.4, 0.8, 1.2), 2, 0.6, 0.9, -3); }
  if (DV.surge > 0 && Math.random() < 0.4) emit(curPos().clone().add(V3(0, 0.8, 0)), 1, COL.gold, 3, 0.4, 0.9);
  // cloak visuals
  const cl = cloaked(); if (cl !== DV.cloakOn) { DV.cloakOn = cl; setCloak(PM.g, cl, 0.14); for (const v of vehicles) if (v === P.veh || !cl) setCloak(v.m.g, cl && v === P.veh, 0.22); }
  // ring fx
  for (let i = FXR.length - 1; i >= 0; i--) { const f = FXR[i]; f.t += dt; const k = f.t / f.dur; f.m.scale.setScalar(1 + f.maxR * k); f.m.material.opacity = 1 - k; if (k >= 1) { killMesh(f.m); FXR.splice(i, 1); } }
  // grenades
  for (let i = DV.grenades.length - 1; i >= 0; i--) { const g = DV.grenades[i]; g.v.y -= 20 * dt; g.p.addScaledVector(g.v, dt); g.t -= dt; if (Math.random() < 0.6) emit(g.p, 1, g.kind === 'grav' ? new THREE.Color(2.4, 1.2, 4) : new THREE.Color(1.6, 3.4, 4), 1, 0.3, 0.8);
    const hitD = drones.some(d => !(d.ally > 0) && d.g.position.distanceTo(g.p) < 3);
    if (g.t <= 0 || g.p.y <= Math.max(0, topAt(g.p.x, g.p.z)) + 0.3 || pointInCols(g.p.x, g.p.y, g.p.z) || hitD) { DV.grenades.splice(i, 1); detonate(g); } }
  // singularities
  for (let i = DV.wells.length - 1; i >= 0; i--) { const w = DV.wells[i]; w.t -= dt; w.g.rotation.y += dt * 3; w.g.children[1].rotation.z += dt * 4; w.g.children[2].rotation.y += dt * 5; w.g.scale.setScalar(1 + Math.sin(U.time.value * 12) * 0.05);
    for (const d of enemyDrones()) { const to = w.p.clone().sub(d.g.position); const l = to.length(); if (l < 38) { d.vel.lerp(to.normalize().multiplyScalar(Math.min(45, l * 3)), 1 - Math.exp(-5 * dt)); d.g.position.addScaledVector(d.vel, dt * 0.5); softHit(d, w.dmg * dt); } }
    if (Math.random() < 0.8) { const a = V3(mr(-1, 1), mr(-1, 1), mr(-1, 1)).normalize().multiplyScalar(14); emit(w.p.clone().add(a), 1, new THREE.Color(2, 1, 3.6), 0, 0.3, 1.2); }
    if (w.t <= 0) { explode(w.p.clone(), 1.2); for (const d of enemyDrones()) if (d.g.position.distanceTo(w.p) < 14) softHit(d, 120); killMesh(w.g); DV.wells.splice(i, 1); } }
  // mines
  for (let i = DV.mines.length - 1; i >= 0; i--) { const m = DV.mines[i]; m.t -= dt; m.g.rotation.y += dt; m.ring.material.color.setRGB(4, 0.4, 0.5).multiplyScalar(0.5 + 0.5 * Math.abs(Math.sin(U.time.value * 5))); m.p.y += Math.sin(U.time.value * 2 + i) * 0.003;
    const trig = drones.some(d => !(d.ally > 0) && d.g.position.distanceTo(m.p) < 14);
    if (trig || m.t <= 0) { if (trig) { explode(m.p.clone(), 1.1); const dmg = 150 + 50 * m.l; for (const d of enemyDrones()) { const l = d.g.position.distanceTo(m.p); if (l < 17) softHit(d, dmg * (1 - l / 24)); } } killMesh(m.g); DV.mines.splice(i, 1); } }
  // jump pads
  for (let i = DV.jpads.length - 1; i >= 0; i--) { const j = DV.jpads[i]; j.t -= dt; if (j.t <= 0) { killMesh(j.g); DV.jpads.splice(i, 1); continue; }
    if (P.mode !== 'jet' && DV.padCd <= 0) { const p = curPos(), v = P.mode === 'foot' ? P.vel : P.veh.vel; if (Math.hypot(p.x - j.p.x, p.z - j.p.z) < 3.2 && Math.abs(p.y - j.p.y) < 2.5) { v.y = (P.mode === 'foot' ? 55 : 44) + 10 * j.l; DV.padCd = 0.6; AU.zap(200, 0.6, 0.12, 'sine'); emit(j.p.clone(), 30, new THREE.Color(0.6, 3, 1.4), 8, 0.8, 1.4, -10, 0.2); if (P.mode === 'foot') P.fuel = maxFuel(); } } }
  // domes
  for (let i = DV.domes.length - 1; i >= 0; i--) { const d = DV.domes[i]; d.t -= dt; d.m.material.uniforms.uA.value = Math.min(1, d.t) * 0.9; if (d.t <= 0) { killMesh(d.m); DV.domes.splice(i, 1); } }
  // turrets
  for (let i = DV.turrets.length - 1; i >= 0; i--) { const tu = DV.turrets[i]; tu.t -= dt; tu.cd -= dt; if (tu.t <= 0) { emit(tu.p.clone().add(V3(0, 1.5, 0)), 30, COL.cyan, 8, 0.5, 1.2); killMesh(tu.g); DV.turrets.splice(i, 1); continue; }
    const muzzle = tu.p.clone().add(V3(0, 1.8, 0)); const tg = nearestEnemy(muzzle, 130);
    if (tg) { tu.head.lookAt(tg.g.position); if (tu.cd <= 0) { tu.cd = 0.45; fireBolt(muzzle.clone().add(tg.g.position.clone().sub(muzzle).setLength(1.6)), tg.g.position.clone().sub(muzzle), false, 20 * (1 + 0.4 * up('dmg')), 260, { homing: true, buddy: true }); AU.zap(1700, 0.04, 0.025, 'square'); } }
    else tu.head.rotation.y += dt; }
  // orbital strikes
  for (let i = DV.strikes.length - 1; i >= 0; i--) { const s = DV.strikes[i]; s.t -= dt; s.g.children[0].material.opacity = 0.5 + 0.5 * Math.abs(Math.sin(U.time.value * (12 - s.t * 4)));
    if (!s.fired && s.t <= 0) { s.fired = true; s.g.children[1].visible = false; s.beam = addMesh(new THREE.CylinderGeometry(7, 9, 1200, 24, 1, true).translate(0, 600, 0), gm(new THREE.Color(4, 3.6, 3.8), { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), s.p); explode(s.p.clone(), 3); emit(s.p.clone(), 200, COL.white, 40, 1.2, 3, 3); camS.shake = 1.2; W.flash = 0.6;
      const dmg = 400 + 150 * s.l; for (const d of enemyDrones()) if (Math.hypot(d.g.position.x - s.p.x, d.g.position.z - s.p.z) < 24) softHit(d, dmg); AU.noise(2.5, 0.7, 2000, 'lowpass'); }
    if (s.fired) { s.bt += dt; s.beam.material.opacity = Math.max(0, 1 - s.bt / 0.8); s.beam.scale.set(1 + s.bt * 2, 1, 1 + s.bt * 2); if (s.bt > 0.8) { killMesh(s.beam); killMesh(s.g); DV.strikes.splice(i, 1); } } }
  // anchor
  if (DV.anchor) { DV.anchor.t -= dt; DV.anchor.g.material.opacity = 0.4 + 0.3 * Math.sin(U.time.value * 6); if (DV.anchor.t <= 0) { killMesh(DV.anchor.g); DV.anchor = null; toast('Chrono anchor expired'); } }
  // portals
  if (DV.portals.length) {
    for (const q of DV.portals) { q.g.children[1].rotation.z -= dt * 2; }
    if (DV.portals.length === 2) {
      DV.portalT -= dt; if (DV.portalT <= 0) { for (const q of DV.portals) killMesh(q.g); DV.portals = []; toast('Portals collapsed'); }
      else if (DV.portalCd <= 0) {
        const p = curPos();
        for (let k = 0; k < 2; k++) { const a = DV.portals[k], b = DV.portals[1 - k];
          if (Math.hypot(p.x - a.p.x, p.z - a.p.z) < 3.4 && p.y > a.p.y - 2 && p.y < a.p.y + 7.5) {
            const out = V3(b.p.x + Math.sin(b.yaw) * 4.5, b.p.y + (P.mode === 'jet' ? 3.6 : 0.2), b.p.z + Math.cos(b.yaw) * 4.5);
            const delta = b.yaw - a.yaw;
            if (P.mode === 'foot') { P.pos.copy(out); P.vel.applyAxisAngle(V3(0, 1, 0), delta); } else { P.veh.pos.copy(out); P.veh.vel.applyAxisAngle(V3(0, 1, 0), delta); P.veh.yaw += delta; }
            camS.yaw += delta; DV.portalCd = 1.2; camS.fovKick = 20; AU.zap(300, 0.5, 0.12, 'sine'); emit(out.clone().add(V3(0, 2, 0)), 50, k ? new THREE.Color(4, 1.6, 0.3) : new THREE.Color(0.4, 1.8, 4), 10, 0.6, 1.5); break; }
        }
      }
    }
  }
  // arcs
  const ap = arcGeo.attributes.position.array; let n = 0;
  for (let i = DV.arcs.length - 1; i >= 0; i--) { const a = DV.arcs[i]; a.t -= dt; if (a.t <= 0) { DV.arcs.splice(i, 1); continue; }
    let prev = a.a.clone(); for (let s = 1; s <= 12 && n < 16 * 12; s++) { const q = a.a.clone().lerp(a.b, s / 12); if (s < 12) q.add(V3(mr(-1.5, 1.5), mr(-1.5, 1.5), mr(-1.5, 1.5))); ap.set([prev.x, prev.y, prev.z, q.x, q.y, q.z], n * 6); n++; prev = q; } }
  arcGeo.setDrawRange(0, n * 2); arcGeo.attributes.position.needsUpdate = true; arcLines.visible = n > 0;
  // sonar markers
  let si = 0;
  if (DV.sonar > 0) {
    const c = curPos(); const items = [];
    for (const d of drones) items.push([d.g.position, d.kind === 'golden' ? '#ffd36b' : d.ally > 0 ? '#4dffc3' : '#ff5a76']);
    if (pod.active) items.push([pod.g.position, '#7dff8a']);
    for (const o of orbSpots) if (o.alive) items.push([V3(o.x, o.y, o.z), '#ffd36b']);
    for (const s of SCRAP) items.push([s.p, '#ffa24d']);
    for (const [p, col] of items) { if (si >= 60) break; if (p.distanceTo(c) > 800) continue; const v = tmpV.copy(p).project(camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue; const el = sonarMarker(si++); el.style.display = 'block'; el.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px'; el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px'; el.style.color = col; el.textContent = Math.round(p.distanceTo(c)) + 'm'; }
  }
  for (let i = si; i < sonarPool.length; i++) sonarPool[i].style.display = 'none';
  updateHotbarCd();
}
// hacked ally AI (called from updateDrones)
function allyAI(d, dt) {
  const p = d.g.position; d.ally -= dt;
  const tg = nearestEnemy(p, 220);
  const desired = tg ? tg.g.position.clone().add(V3(Math.cos(d.t) * 18, 8, Math.sin(d.t) * 18)) : curPos().clone().add(V3(Math.cos(d.t) * 10, 10, Math.sin(d.t) * 10));
  d.vel.addScaledVector(desired.sub(p).clampLength(0, 40).multiplyScalar(1.6), dt); d.vel.multiplyScalar(Math.exp(-1.6 * dt)); p.addScaledVector(d.vel, dt); if (p.y < 3) p.y = 3;
  if (tg) d.g.lookAt(tg.g.position); for (const r of d.rotors) r.rotation.y += dt * 40;
  d.allyFire -= dt; if (tg && d.allyFire <= 0) { d.allyFire = 0.7; fireBolt(p.clone().add(tg.g.position.clone().sub(p).setLength(2)), tg.g.position.clone().sub(p), false, 25, 220, { buddy: true }); }
  if (d.ally <= 0) { d.ally = 0; d.mission = d.mission; hitDrone(d, 99999, p.clone()); }
}

// ================= HOTBAR =================
function renderHotbar() {
  $('hotbar').innerHTML = G.loadout.map((id, i) => {
    const d = id && DEV[id]; const l = id ? dl(id) : 0;
    return `<div class="hs ${d ? '' : 'empty'}" data-hs="${i}" style="--ac:${d ? d.col : '#5ee7ff'}"><span class="hk">${i + 1}</span>${d ? `${icon(id, d.col)}<span class="hn">${d.name.split(' ')[0]}</span><span class="hl">${'I'.repeat(l)}</span>` : '<span class="hn">EMPTY</span>'}<i class="hcd"></i><span class="ht"></span></div>`;
  }).join('');
}
function updateHotbarCd() {
  const els = $('hotbar').children;
  G.loadout.forEach((id, i) => {
    const el = els[i]; if (!el || !id) return; const d = DEV[id], l = dl(id); const cd = DV.cd[id] || 0, max = d.cd[l - 1] * cdF();
    el.querySelector('.hcd').style.height = cd > 0 ? (cd / max * 100) + '%' : '0%';
    let act = 0; if (id === 'surge') act = DV.surge; else if (id === 'cloak') act = DV.cloak; else if (id === 'lowgrav') act = DV.lowgrav; else if (id === 'sonar') act = DV.sonar; else if (id === 'nanoheal') act = DV.heal;
    const tx = act > 0 ? act.toFixed(1) + 's' : cd > 0 ? Math.ceil(cd) + '' : id === 'recall' && DV.anchor ? 'RECALL' : id === 'portal' && DV.portals.length === 1 ? 'PLACE B' : '';
    el.querySelector('.ht').textContent = tx; el.classList.toggle('act', act > 0 || (id === 'recall' && !!DV.anchor) || (id === 'portal' && DV.portals.length === 1)); el.classList.toggle('cool', cd > 0);
  });
}

// ================= ICONS =================
const GLYPH = {
  blink: '<path d="M6 30h8M4 24h12M6 18h8"/><path d="M24 10l14 14-14 14"/><circle cx="22" cy="24" r="4" fill="currentColor"/>',
  surge: '<path d="M4 16h12M2 24h14M4 32h12"/><path d="M30 6l-8 18h10l-6 18 16-22H32l6-14z"/>',
  rocket: '<path d="M24 4c6 6 8 14 6 24H18c-2-10 0-18 6-24z"/><circle cx="24" cy="16" r="3"/><path d="M18 26l-6 6v5l7-3M30 26l6 6v5l-7-3M21 34l3 9 3-9"/>',
  jumppad: '<ellipse cx="24" cy="39" rx="16" ry="5"/><path d="M24 33V8M16 16l8-8 8 8M16 26l8-8 8 8"/>',
  lowgrav: '<circle cx="24" cy="16" r="9"/><path d="M8 42c5-7 27-7 32 0M24 27v8M18 33l6 6 6-6"/>',
  recall: '<circle cx="25" cy="26" r="15"/><path d="M25 16v10l7 5"/><path d="M5 10l5 7 7-3"/>',
  portal: '<ellipse cx="14" cy="24" rx="7" ry="15"/><ellipse cx="34" cy="24" rx="7" ry="15"/><path d="M17 24h14M27 20l4 4-4 4"/>',
  cloak: '<path d="M24 6c-9 0-14 7-14 16v20l5-4 4 4 5-4 5 4 4-4 5 4V22c0-9-5-16-14-16z" stroke-dasharray="3 3"/><circle cx="19" cy="22" r="2" fill="currentColor"/><circle cx="29" cy="22" r="2" fill="currentColor"/>',
  nanoheal: '<path d="M24 10v28M10 24h28" stroke-width="6"/><circle cx="9" cy="9" r="2"/><circle cx="39" cy="11" r="2"/><circle cx="37" cy="39" r="2"/><circle cx="10" cy="38" r="1.5"/>',
  dome: '<path d="M5 36a19 19 0 0 1 38 0z"/><path d="M5 36h38M14 22l10 14 10-14M24 17v19"/>',
  tesla: '<path d="M6 8l10 9-6 6 12 6-5 11"/><path d="M26 6l7 10-6 5 11 11"/><circle cx="17" cy="40" r="3" fill="currentColor"/><circle cx="38" cy="32" r="3" fill="currentColor"/>',
  gravbomb: '<circle cx="24" cy="24" r="6" fill="currentColor"/><ellipse cx="24" cy="24" rx="19" ry="7"/><ellipse cx="24" cy="24" rx="19" ry="7" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="19" ry="7" transform="rotate(-60 24 24)"/>',
  cryo: '<path d="M24 4v40M7 14l34 20M7 34l34-20"/><path d="M20 8l4 4 4-4M20 40l4-4 4 4M8 20l5-1-1-5M40 28l-5 1 1 5"/>',
  mine: '<circle cx="24" cy="25" r="11"/><path d="M24 6v7M24 37v6M5 25h7M36 25h7M11 12l5 5M37 12l-5 5"/><circle cx="24" cy="25" r="3" fill="currentColor"/>',
  shock: '<circle cx="24" cy="24" r="4" fill="currentColor"/><circle cx="24" cy="24" r="11"/><circle cx="24" cy="24" r="19" stroke-dasharray="4 4"/>',
  orbital: '<circle cx="24" cy="32" r="12"/><circle cx="24" cy="32" r="4"/><path d="M24 2v26M17 5l7 7 7-7"/>',
  hack: '<rect x="8" y="10" width="32" height="22" rx="3"/><path d="M16 18l-4 3 4 3M32 18l4 3-4 3M27 16l-6 10M17 40h14M24 32v8"/>',
  turret: '<path d="M11 42h26l-4-11H15z"/><circle cx="24" cy="24" r="7"/><path d="M29 21l14-7"/><path d="M8 14a20 20 0 0 1 10-8" stroke-dasharray="2 3"/>',
  tractor: '<path d="M24 3v11M16 7l8 8 8-8"/><path d="M10 22l14 22 14-22z"/><path d="M17 30h14" />',
  sonar: '<path d="M24 42L9 15a21 21 0 0 1 30 0z"/><path d="M24 42l-8-20a11 11 0 0 1 16 0z"/><circle cx="31" cy="19" r="2.5" fill="currentColor"/>',
  // upgrades
  grapple: '<path d="M24 4v18M14 30a10 10 0 0 0 20 0M24 22v20M14 30l-5-4M34 30l5-4"/><circle cx="24" cy="6" r="3"/>',
  fuel: '<path d="M24 6c8 10 12 16 12 22a12 12 0 0 1-24 0c0-6 4-12 12-22z"/><path d="M19 30a5 5 0 0 0 5 5"/>',
  thrust: '<path d="M24 4c5 8 9 13 9 20a9 9 0 0 1-18 0c0-7 4-12 9-20z"/><path d="M24 22c2 4 4 6 4 9a4 4 0 0 1-8 0c0-3 2-5 4-9z" fill="currentColor"/>',
  armor: '<path d="M24 4l16 6v12c0 10-7 18-16 22-9-4-16-12-16-22V10z"/>',
  shield: '<circle cx="24" cy="24" r="17"/><path d="M24 7v34M7 24h34" stroke-dasharray="3 4"/>',
  chrono: '<circle cx="24" cy="27" r="16"/><path d="M24 17v10h8M19 4h10M24 4v7"/>',
  boots: '<path d="M14 6h10v20l14 6v8H12z"/><path d="M10 45h30" stroke-dasharray="4 3"/>',
  spring: '<path d="M12 42h24M12 6h24M15 36l18-5-18-5 18-5-18-5 18-5"/>',
  regen: '<path d="M38 20A15 15 0 0 0 10 18M10 28a15 15 0 0 0 28 2"/><path d="M38 10v10H28M10 38V28h10"/>',
  glide: '<path d="M3 27c10-11 32-11 42 0-8-3-15-3-21 5-6-8-13-8-21-5z"/>',
  medkit: '<rect x="7" y="12" width="34" height="27" rx="4"/><path d="M24 18v15M16.5 25.5h15M18 12V8h12v4"/>',
  decoy: '<circle cx="17" cy="14" r="6"/><path d="M7 41c0-10 4-16 10-16s10 6 10 16"/><circle cx="32" cy="16" r="5" stroke-dasharray="3 2"/><path d="M26 41c0-8 2-13 6-13s8 5 8 13" stroke-dasharray="3 2"/>',
  cool: '<path d="M27 4 12 27h11l-3 17 16-24H25z"/>',
  dmg: '<circle cx="24" cy="24" r="18"/><path d="M8 24c4-11 8 11 12 0s8 11 12 0 6 8 8 0"/>',
  rate: '<path d="M7 12l12 12-12 12M21 12l12 12-12 12M35 12l8 12-8 12"/>',
  emp: '<path d="M24 5l4 12 12-4-8 11 8 10-12-4-4 12-4-12-12 4 8-10-8-11 12 4z"/>',
  spread: '<circle cx="12" cy="24" r="5"/><path d="M17 24h25M17 22L40 9M17 26l23 13"/>',
  rail: '<path d="M4 24h34M30 16l10 8-10 8M4 17h20M4 31h20"/>',
  homing: '<circle cx="31" cy="18" r="10"/><circle cx="31" cy="18" r="3" fill="currentColor"/><path d="M5 43c6-16 13-21 20-19"/>',
  crit: '<path d="M24 4l5 13 14 1-11 9 4 14-12-8-12 8 4-14L5 18l14-1z"/>',
  missile: '<path d="M8 20h24l9 4-9 4H8z"/><path d="M8 20l-4-6M8 28l-4 6M13 20l2-6h6M13 28l2 6h6"/>',
  buddy: '<circle cx="24" cy="20" r="7"/><ellipse cx="24" cy="20" rx="18" ry="5"/><path d="M24 27v9M17 40h14"/>',
  turbo: '<path d="M7 34a17 17 0 1 1 34 0"/><path d="M24 34l9-12"/><circle cx="24" cy="34" r="3" fill="currentColor"/><path d="M11 25l3 2M37 25l-3 2M24 17v4"/>',
  after: '<path d="M3 24h12M7 17h10M7 31h10"/><path d="M20 14h15l9 10-9 10H20z"/>',
  jet: '<path d="M24 4v36M24 16L5 28v4l19-6 19 6v-4zM17 40h14"/>',
  nitro: '<rect x="14" y="10" width="20" height="32" rx="8"/><path d="M20 4h8v6M18 20h12M18 28h12"/>',
  grip: '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="7"/><path d="M24 7v6M24 35v6M7 24h6M35 24h6M12 12l4 4M36 36l-4-4M36 12l-4 4M12 36l4-4"/>',
  carjump: '<path d="M7 37h34l-5-10H12z"/><circle cx="14" cy="39" r="3"/><circle cx="34" cy="39" r="3"/><path d="M24 22V5M17 12l7-7 7 7"/>',
  jetarmor: '<path d="M24 4l16 6v12c0 10-7 18-16 22-9-4-16-12-16-22V10z"/><path d="M15 22h18M24 13v20"/>',
  magnet: '<path d="M11 7v17a13 13 0 0 0 26 0V7h-8v17a5 5 0 0 1-10 0V7z"/><path d="M11 13h8M29 13h8"/>',
  salvage: '<circle cx="24" cy="24" r="7"/><circle cx="24" cy="24" r="14"/><path d="M24 3v7M24 38v7M3 24h7M38 24h7M9 9l5 5M34 34l5 5M39 9l-5 5M9 39l5-5"/>',
  bounty: '<circle cx="24" cy="24" r="14"/><circle cx="24" cy="24" r="3" fill="currentColor"/><path d="M24 3v12M24 33v12M3 24h12M33 24h12"/>',
  sponsor: '<path d="M14 6h20v10a10 10 0 0 1-20 0zM14 10H6c0 6 4 9 8 9M34 10h8c0 6-4 9-8 9M24 26v8M16 42h16l-2-8H18z"/>',
  negot: '<path d="M9 39L39 9"/><circle cx="14" cy="14" r="5"/><circle cx="34" cy="34" r="5"/>',
  timer: '<path d="M12 4h24M12 44h24M14 4c0 12 20 12 20 20S14 32 14 44M34 4c0 12-20 12-20 20s20 8 20 20"/>',
  uplink: '<path d="M9 39a16 16 0 0 1 0-23l23 23a16 16 0 0 1-23 0z"/><path d="M20 28l10-10M30 18l5-5M33 5a9 9 0 0 1 9 9"/>',
  insure: '<path d="M24 41S6 30 6 17a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 13-18 24-18 24z"/><path d="M17 22h14M24 15v14"/>',
  prop: '<path d="M8 44V14l13-8v38M21 44V18h18v26M13 18h4M13 26h4M13 34h4M26 24h8M26 32h8M26 40h8"/>',
  ring: '<circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="6"/>',
};
function icon(id, col, size = 48) { return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" stroke="${col || 'currentColor'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 6px ${col || 'transparent'})">${GLYPH[id] || GLYPH.ring}</svg>`; }

// ================= NEXUS ARMORY UI =================
const ARM_CATS = [
  { id: 'devices', name: 'Devices', sub: 'Active gadgets · keys 1–4', col: '#5ee7ff', glyph: 'blink' },
  { id: 'suit', name: 'Suit & Mobility', sub: 'Passive suit upgrades', col: '#9ad8ff', glyph: 'armor' },
  { id: 'weapons', name: 'Weapons', sub: 'Blaster & combat mods', col: '#ff5a76', glyph: 'crit' },
  { id: 'vehicles', name: 'Vehicles', sub: 'Car & hover jet', col: '#c6ff4d', glyph: 'jet' },
  { id: 'perks', name: 'Perks', sub: 'Economy boosters', col: '#ffd36b', glyph: 'bounty' },
  { id: 'props', name: 'Properties', sub: 'Passive income', col: '#b48cff', glyph: 'prop' },
];
const ARM = { cat: 'devices', sel: null, filter: 'all', q: '', pick: null };
const catCol = (c) => (ARM_CATS.find(x => x.id === c) || ARM_CATS[0]).col;
function armItems(cat) {
  if (cat === 'devices') return DEVICES.map(d => ({ kind: 'dev', id: d.id, name: d.name, desc: d.desc, col: d.col, lv: dl(d.id), max: 3, cost: devCost(d), owned: dl(d.id) > 0 }));
  if (cat === 'props') return PROPS.map(p => ({ kind: 'prop', id: p.id, name: p.name, desc: p.desc, col: '#b48cff', glyph: 'prop', lv: G.props[p.id] ? 1 : 0, max: 1, cost: p.cost, owned: !!G.props[p.id], inc: p.inc }));
  return SHOP.filter(s => s.cat === cat).map(s => ({ kind: 'upg', id: s.id, name: s.name, desc: s.desc, col: catCol(cat), lv: up(s.id), max: s.max, cost: cost(s), owned: up(s.id) > 0, isNew: s.isNew }));
}
const allArmItems = () => ARM_CATS.flatMap(c => armItems(c.id).map(it => Object.assign(it, { cat: c.id })));
function renderShop() {
  if (!$('armGrid')) return;
  $('armCred').innerHTML = `${G.credits.toLocaleString()} <small>CR</small>`;
  $('armInc').textContent = `+${propIncome().toLocaleString()} CR/min property income`;
  $('armNav').innerHTML = ARM_CATS.map(c => { const its = armItems(c.id); const own = its.filter(i => i.owned).length; return `<button class="anav ${ARM.cat === c.id && !ARM.q ? 'on' : ''}" data-ac="${c.id}" style="--ac:${c.col}">${icon(c.glyph, c.col, 28)}<span><b>${c.name}</b><small>${c.sub}</small></span><em>${own}/${its.length}</em></button>`; }).join('');
  $('armNav').querySelectorAll('[data-ac]').forEach(b => b.onclick = () => { ARM.cat = b.dataset.ac; ARM.q = ''; $('armSearch').value = ''; ARM.sel = null; renderShop(); });
  let items = ARM.q ? allArmItems().filter(i => (i.name + ' ' + i.desc).toLowerCase().includes(ARM.q.toLowerCase())) : armItems(ARM.cat).map(i => Object.assign(i, { cat: ARM.cat }));
  if (ARM.filter === 'owned') items = items.filter(i => i.owned);
  else if (ARM.filter === 'afford') items = items.filter(i => i.lv < i.max && G.credits >= i.cost);
  else if (ARM.filter === 'locked') items = items.filter(i => !i.owned);
  const ct = ARM_CATS.find(c => c.id === ARM.cat);
  $('armTitle').innerHTML = ARM.q ? `Search · “${ARM.q.replace(/[<>&"]/g, '')}”` : `${ct.name} <small>${ct.sub}</small>`;
  document.querySelectorAll('[data-af]').forEach(b => b.classList.toggle('on', b.dataset.af === ARM.filter));
  if (!ARM.sel || !items.some(i => i.id === ARM.sel.id && i.kind === ARM.sel.kind)) ARM.sel = items[0] ? { kind: items[0].kind, id: items[0].id } : null;
  $('armGrid').innerHTML = items.length ? items.map(i => {
    const eq = i.kind === 'dev' ? G.loadout.indexOf(i.id) : -1; const maxed = i.lv >= i.max; const can = G.credits >= i.cost;
    const badge = eq >= 0 ? `<b class="bdg eq">SLOT ${eq + 1}</b>` : maxed ? `<b class="bdg mx">${i.max > 1 ? 'MAXED' : 'OWNED'}</b>` : i.owned ? `<b class="bdg ow">${i.kind === 'dev' ? 'MK ' + ['I', 'II', 'III'][i.lv - 1] : 'LV ' + i.lv}</b>` : i.isNew ? '<b class="bdg nw">NEW</b>' : '';
    const pips = i.max > 1 ? `<div class="apips">${Array.from({ length: i.max }, (_, k) => `<i class="${k < i.lv ? 'f' : ''}"></i>`).join('')}</div>` : '';
    return `<div class="acard ${ARM.sel && ARM.sel.id === i.id && ARM.sel.kind === i.kind ? 'sel' : ''} ${i.owned ? 'own' : ''}" data-ai="${i.kind}:${i.id}" style="--ac:${i.col}">${badge}<div class="aic">${icon(i.glyph || i.id, i.col, 50)}</div><div class="anm">${i.name}</div>${pips}<div class="apr ${maxed ? 'mx' : can ? '' : 'no'}">${maxed ? '—' : `${i.cost.toLocaleString()} CR`}</div></div>`;
  }).join('') : '<div class="note" style="padding:30px">Nothing matches this filter.</div>';
  $('armGrid').querySelectorAll('[data-ai]').forEach(c => c.onclick = () => {
    const [kind, id] = c.dataset.ai.split(':');
    if (ARM.pick !== null && kind === 'dev' && dl(id)) { equipDevice(id, ARM.pick); ARM.pick = null; }
    ARM.sel = { kind, id }; renderShop();
  });
  renderArmDetail(); renderArmLoadout();
}
function renderArmDetail() {
  const el = $('armDetail'); const s = ARM.sel; if (!s) { el.innerHTML = ''; return; }
  let h = '';
  if (s.kind === 'dev') {
    const d = DEV[s.id], l = dl(s.id), maxed = l >= 3, c = devCost(d);
    const now = l ? d.stats(l) : null, nxt = !maxed ? d.stats(l + 1) : null;
    const rows = [['Cooldown', l ? `${d.cd[l - 1]} s` : '—', !maxed ? `${d.cd[l]} s` : null], ...d.stats(Math.max(1, l)).map((r, k) => [r[0], now ? now[k][1] : '—', nxt ? nxt[k][1] : null])];
    h = `<div class="dhero" style="--ac:${d.col}">${icon(s.id, d.col, 120)}</div>
      <div class="dtag" style="color:${d.col}">ACTIVE DEVICE · ${l ? 'MK ' + ['I', 'II', 'III'][l - 1] : 'NOT OWNED'}</div><h2 class="dname">${d.name}</h2><p class="ddesc">${d.desc}</p>
      <div class="dstats">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b>${r[2] && r[2] !== r[1] ? `<em>→ ${r[2]}</em>` : ''}</div>`).join('')}</div>
      <button class="btn big dbuy" id="armBuy" ${maxed || G.credits < c ? 'disabled' : ''}>${maxed ? 'FULLY UPGRADED' : `${l ? 'UPGRADE TO MK ' + ['I', 'II', 'III'][l] : 'BUY DEVICE'} · ${c.toLocaleString()} CR`}</button>
      ${l ? `<div class="dlabel">EQUIP TO SLOT</div><div class="dslots">${[0, 1, 2, 3].map(k => `<button class="btn ${G.loadout[k] === s.id ? 'on' : ''}" data-eq="${k}">${k + 1}<small>${G.loadout[k] ? DEV[G.loadout[k]].name.split(' ')[0] : 'empty'}</small></button>`).join('')}</div>` : ''}`;
  } else if (s.kind === 'upg') {
    const it = SHOP.find(x => x.id === s.id), l = up(s.id), maxed = l >= it.max, c = cost(it); const col = catCol(it.cat);
    h = `<div class="dhero" style="--ac:${col}">${icon(s.id, col, 120)}</div>
      <div class="dtag" style="color:${col}">PASSIVE UPGRADE · ${(ARM_CATS.find(x => x.id === it.cat) || {}).name || ''}</div><h2 class="dname">${it.name}</h2><p class="ddesc">${it.desc}</p>
      <div class="dstats"><div><span>Level</span><b>${l} / ${it.max}</b>${!maxed ? `<em>→ ${l + 1}</em>` : ''}</div><div><span>Next cost</span><b>${maxed ? '—' : c.toLocaleString() + ' CR'}</b></div></div>
      <button class="btn big dbuy" id="armBuy" ${maxed || G.credits < c ? 'disabled' : ''}>${maxed ? (it.max > 1 ? 'MAXED' : 'OWNED') : `${l ? 'UPGRADE' : 'BUY'} · ${c.toLocaleString()} CR`}</button>`;
  } else {
    const p = PROPS.find(x => x.id === s.id), own = !!G.props[s.id];
    h = `<div class="dhero" style="--ac:#b48cff">${icon('prop', '#b48cff', 120)}</div>
      <div class="dtag" style="color:#b48cff">PROPERTY · ${own ? 'OWNED' : 'FOR SALE'}</div><h2 class="dname">${p.name}</h2><p class="ddesc">${p.desc}</p>
      <div class="dstats"><div><span>Income</span><b>+${p.inc.toLocaleString()} CR/min</b></div><div><span>Pays back in</span><b>${Math.round(p.cost / p.inc)} min</b></div><div><span>Price</span><b>${p.cost.toLocaleString()} CR</b></div></div>
      <button class="btn big dbuy" id="armBuy" ${own || G.credits < p.cost ? 'disabled' : ''}>${own ? 'OWNED' : `BUY · ${p.cost.toLocaleString()} CR`}</button>`;
  }
  el.innerHTML = h;
  const b = $('armBuy'); if (b) b.onclick = () => { if (s.kind === 'dev') buyDevice(s.id); else if (s.kind === 'upg') buy(s.id); else buyProp(s.id); };
  el.querySelectorAll('[data-eq]').forEach(x => x.onclick = () => { equipDevice(s.id, +x.dataset.eq); renderShop(); });
}
function renderArmLoadout() {
  $('armLoad').innerHTML = '<div class="ltitle">LOADOUT<small>click a slot, then a device</small></div>' + G.loadout.map((id, k) => {
    const d = id && DEV[id];
    return `<div class="lslot ${ARM.pick === k ? 'pick' : ''} ${d ? '' : 'empty'}" data-ls="${k}" style="--ac:${d ? d.col : '#5ee7ff'}"><span class="lk">${k + 1}</span>${d ? icon(id, d.col, 30) : ''}<span class="ln">${d ? `${d.name}<small>MK ${['I', 'II', 'III'][dl(id) - 1]}</small>` : 'Empty slot'}</span>${d ? `<button class="lx" data-lx="${k}" title="Unequip">×</button>` : ''}</div>`;
  }).join('');
  $('armLoad').querySelectorAll('[data-ls]').forEach(e => e.onclick = (ev) => { if (ev.target.dataset.lx !== undefined) return; const k = +e.dataset.ls; ARM.pick = ARM.pick === k ? null : k; if (ARM.pick !== null) { ARM.cat = 'devices'; ARM.q = ''; } renderShop(); });
  $('armLoad').querySelectorAll('[data-lx]').forEach(e => e.onclick = () => { G.loadout[+e.dataset.lx] = null; saveGame(); renderHotbar(); renderShop(); });
}
function buyDevice(id) {
  const d = DEV[id], l = dl(id), c = devCost(d); if (l >= 3 || G.credits < c) return;
  G.credits -= c; G.dev[id] = l + 1;
  if (l === 0) { const e = G.loadout.indexOf(null); if (e >= 0) G.loadout[e] = id; toast(`${d.name} acquired${e >= 0 ? ` · equipped to slot ${e + 1}` : ' · equip it to a slot'}`, 'gold'); }
  else toast(`${d.name} upgraded to MK ${['I', 'II', 'III'][l]}`, 'gold');
  AU.chime(700, 1050); saveGame(); renderHotbar(); renderShop();
}
function equipDevice(id, slot) { const cur = G.loadout.indexOf(id); if (cur >= 0) G.loadout[cur] = G.loadout[slot]; G.loadout[slot] = id; saveGame(); renderHotbar(); AU.zap(900, 0.05, 0.05, 'triangle'); }
$('armSearch').oninput = () => { ARM.q = $('armSearch').value.trim(); ARM.sel = null; renderShop(); };
document.querySelectorAll('[data-af]').forEach(b => b.onclick = () => { ARM.filter = b.dataset.af; renderShop(); });
renderHotbar();
Object.assign(window.__AETH, { DV, DEVICES, activateSlot, buyDevice, equipDevice, renderShop, ARM });
