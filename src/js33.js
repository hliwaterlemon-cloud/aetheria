// ================= MORE MISSILES: special warheads (zones, chains, splits, airstrikes) =================
const R0 = (m) => (n) => Math.round(n * m);
MSL.push(
  { id: 'starburst', name: 'Starburst', short: 'STARBURST', col: '#ff6bd6', cost: 9000, cd: 3.5, spd: 100, dmg: 60, rad: 8, pv: 0.12, homing: true, scale: 0.9, guide: 'Homing', fx: 'Firework of 16 sparks', dtxt: (m) => `${R0(m)(60)} + 16×${R0(m)(40)}`, desc: 'Pops like a giant firework: sixteen bright sparks fly out in every direction and burst on whatever they touch.' },
  { id: 'cryo', name: 'Cryo Shell', short: 'CRYO', col: '#a8f0ff', cost: 12000, cd: 6, spd: 105, dmg: 40, rad: 22, pv: 0.18, homing: true, scale: 1, guide: 'Homing', fx: 'Freezes 6 s · +50% damage taken', desc: 'Freezes every drone within 22 m solid for 6 seconds. Frozen drones take 50% more damage from everything — follow up fast.' },
  { id: 'arc', name: 'Arc Chainer', short: 'ARC', col: '#7cc4ff', cost: 15000, cd: 4, spd: 130, dmg: 170, rad: 5, pv: 0.3, homing: true, scale: 0.9, guide: 'Homing', fx: 'Lightning jumps 7 drones', dtxt: (m) => `${R0(m)(170)} → 7 jumps`, desc: 'Hits one drone, then lightning jumps to the next nearest one, up to seven times. Brilliant against spread-out packs.' },
  { id: 'mirv', name: 'MIRV Splitter', short: 'MIRV', col: '#ffe14d', cost: 20000, cd: 6, spd: 85, dmg: 60, rad: 8, pv: 0.12, homing: true, scale: 1.25, guide: 'Splits, then homing', fx: 'Splits into 5 seekers mid-air', dtxt: (m) => `5×${R0(m)(140)}`, desc: 'Flies for half a second, then splits into five homing missiles that pick their own targets.' },
  { id: 'inferno', name: 'Inferno', short: 'INFERNO', col: '#ff6a1f', cost: 22000, cd: 7, spd: 90, dmg: 120, rad: 16, pv: 0.25, homing: true, scale: 1.1, guide: 'Homing', fx: 'Fire cloud burns for 5 s', dtxt: (m) => `${R0(m)(120)} + ${R0(m)(140)}/s for 5 s`, desc: 'Leaves a roaring 16 m cloud of fire that keeps burning anything inside it for five seconds.' },
  { id: 'gravity', name: 'Gravity Well', short: 'GRAVITY', col: '#9b6bff', cost: 28000, cd: 9, spd: 80, dmg: 380, rad: 20, pv: 0.35, homing: true, scale: 1.2, guide: 'Homing', fx: 'Black hole pulls drones in', dtxt: (m) => `pull 2.5 s → ${R0(m)(380)}`, desc: 'Opens a small black hole that drags every drone within 45 m into one spot for 2.5 seconds — then it collapses in a huge blast.' },
  { id: 'rain', name: 'Orbital Rain', short: 'ORBITAL', col: '#ff3b3b', cost: 45000, cd: 15, spd: 110, dmg: 100, rad: 10, pv: 0.4, homing: true, scale: 1.35, guide: 'Homing marker', fx: '12-missile airstrike from the sky', dtxt: (m) => `12×${R0(m)(160)} from above`, desc: 'A marker missile. Where it lands, twelve missiles scream down from orbit over two seconds and carpet the area.' },
);
MSL.sort((a, b) => a.cost - b.cost);
for (const t of MSL) MSLD[t.id] = t;
G.mis = cleanMis(MIS_RAW);

// frozen drones take more damage
const _hitDroneFrz = hitDrone;
hitDrone = function (d, dmg, p) { if (d && d.frozen && U.time.value < d.frozen) dmg *= 1.5; return _hitDroneFrz(d, dmg, p); };

// ---- lingering effects (fire clouds, black holes, airstrikes, lightning) ----
const MZ = [];
const _mzGeo = { ball: new THREE.SphereGeometry(1, 24, 16), ring: new THREE.TorusGeometry(1, 0.08, 8, 48) };
const mslMult = () => 1 + 0.4 * up('dmg');
const enemyNear = (p, r, skip) => drones.filter(d => !(d.ally > 0) && !(skip && skip.has(d)) && d.g.position.distanceTo(p) < r);
function mzLine(pts, col) {
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: new THREE.Color(col).multiplyScalar(4), transparent: true, depthWrite: false }));
  l.frustumCulled = false; scene.add(l); MZ.push({ kind: 'line', obj: l, t: 0, dur: 0.35 });
}
function boltPath(a, b) {
  const pts = [a.clone()], n = 7;
  for (let i = 1; i < n; i++) pts.push(a.clone().lerp(b, i / n).add(new THREE.Vector3(mr(-1.4, 1.4), mr(-1.4, 1.4), mr(-1.4, 1.4))));
  pts.push(b.clone()); return pts;
}
const SPECIAL = {
  starburst(p, k) {
    explode(p.clone(), 0.5); hitArea(p, 8, 60);
    const cols = ['#ff6bd6', '#ffd36b', '#5ee7ff', '#c6ff4d', '#ff5a76', '#b48cff'];
    for (let i = 0; i < 16; i++) {
      const dir = new THREE.Vector3(mr(-1, 1), mr(-0.6, 1), mr(-1, 1)).normalize();
      const b = mslSpawn(p.clone(), dir, k.t, { spd: mr(30, 48), homing: false, life: mr(0.45, 0.8), sub: true, dmg: 40, rad: 6, pv: 0.05 });
      if (b) b.col = new THREE.Color(cols[i % cols.length]).multiplyScalar(3);
    }
    for (let i = 0; i < 4; i++) setTimeout(() => AU.zap(1400 + Math.random() * 900, 0.04, 0.05, 'square'), 120 + i * 90);
  },
  cryo(p) {
    emit(p, 90, new THREE.Color(1.8, 2.8, 3.4), 26, 0.9, 2.2, 1); emit(p, 40, COL.white, 12, 0.6, 1.4, 0);
    flashLight.position.copy(p); flashLight.intensity = 2500; AU.zap(1600, 0.35, 0.12, 'sine');
    const until = U.time.value + 6;
    for (const d of enemyNear(p, 22)) { if (!d.bot) { d.frozen = until; d.stun = Math.max(d.stun || 0, 6); d.vel.set(0, 0, 0); } hitDrone(d, 40 * mslMult(), d.g.position.clone()); }
  },
  arc(p) {
    emit(p, 30, COL.cyan, 14, 0.4, 1.6, 0); AU.zap(240, 0.3, 0.18, 'sawtooth');
    const hit = new Set(); let from = p.clone(), dmg = 170 * mslMult();
    for (let j = 0; j < 8; j++) {
      const c = enemyNear(from, j ? 32 : 9, hit).sort((a, b) => a.g.position.distanceTo(from) - b.g.position.distanceTo(from))[0];
      if (!c) break; hit.add(c);
      const to = c.g.position.clone(); mzLine(boltPath(from, to), '#7cc4ff'); emit(to, 14, COL.cyan, 10, 0.3, 1.4, 0);
      hitDrone(c, dmg, to); dmg *= 0.88; from = to;
    }
  },
  mirv(p, k) { mirvSplit(p, new THREE.Vector3(0, 1, 0), k.t, true); },
  inferno(p) {
    explode(p.clone(), 0.9); hitArea(p, 16, 120);
    MZ.push({ kind: 'fire', p: p.clone(), r: 16, t: 0, dur: 5, tick: 0 });
  },
  gravity(p) {
    const g = new THREE.Group(); g.position.copy(p);
    const ball = new THREE.Mesh(_mzGeo.ball, new THREE.MeshBasicMaterial({ color: 0x000000 }));
    const ring = new THREE.Mesh(_mzGeo.ring, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.7, 3.6) }));
    const ring2 = ring.clone(); ring2.rotation.x = Math.PI / 2; g.add(ball, ring, ring2); scene.add(g);
    MZ.push({ kind: 'hole', p: p.clone(), obj: g, ball, ring, ring2, t: 0, dur: 2.5 });
    AU.noise(2.4, 0.3, 300, 'lowpass');
  },
  rain(p) {
    explode(p.clone(), 0.6); emit(p, 40, COL.red, 6, 2.2, 2.6, -3);
    toast('Orbital strike inbound!', 'red');
    MZ.push({ kind: 'rain', p: p.clone(), t: 0, dur: 2.4, left: 12, next: 0.35 });
  },
};
function mirvSplit(p, fw, t, wide) {
  emit(p, 30, COL.gold, 12, 0.4, 1.6, 0); AU.noise(0.3, 0.2, 3000, 'bandpass');
  if (wide) explode(p.clone(), 0.5);
  for (let j = 0; j < 5; j++) {
    const dir = wide ? new THREE.Vector3(Math.cos(j * 1.257), 0.5, Math.sin(j * 1.257)).normalize() : fw.clone().add(new THREE.Vector3(mr(-0.45, 0.45), mr(-0.2, 0.35), mr(-0.45, 0.45))).normalize();
    mslSpawn(p.clone().addScaledVector(dir, 1.5), dir, t, { spd: 120, homing: true, life: 4, sub: true, dmg: 140, rad: 9, pv: 0.12 });
  }
}
function hitArea(p, r, base) { for (const d of enemyNear(p, r)) hitDrone(d, base * mslMult() * (1 - d.g.position.distanceTo(p) / (r * 1.45)), d.g.position.clone()); }
const _missileBoomSp = missileBoom;
missileBoom = function (p) {
  const k = MSL_OF.get(p);
  if (!k || k.sub || !SPECIAL[k.t.id]) return _missileBoomSp(p);
  MSL_OF.delete(p); SPECIAL[k.t.id](p, k);
};
function mzTick(dt) {
  dt = Math.min(dt || 0.016, 0.1);
  // MIRV: split half a second after launch
  for (let i = BL.length - 1; i >= 0; i--) {
    const b = BL[i]; if (b.mk !== 'mirv' || b.split) continue;
    b.age = (b.age || 0) + dt; const k = MSL_OF.get(b.p); if (!k || k.sub || b.age < 0.35) continue;
    b.split = true; BL.splice(i, 1); MSL_OF.delete(b.p);
    mirvSplit(b.p, b.v.clone().normalize(), k.t, false);
  }
  for (let i = MZ.length - 1; i >= 0; i--) {
    const z = MZ[i]; z.t += dt; const done = z.t >= z.dur;
    if (z.kind === 'line') { z.obj.material.opacity = Math.max(0, 1 - z.t / z.dur); }
    else if (z.kind === 'fire') {
      for (let n = 0; n < 4; n++) { const q = z.p.clone().add(new THREE.Vector3(mr(-1, 1), mr(-0.6, 1), mr(-1, 1)).multiplyScalar(z.r * 0.8)); emit(q, 1, Math.random() < 0.7 ? COL.fire : COL.red, 3, 0.9, 2.6, -5); }
      z.tick -= dt; if (z.tick <= 0) { z.tick = 0.25; for (const d of enemyNear(z.p, z.r)) hitDrone(d, 35 * mslMult(), d.g.position.clone()); }
    } else if (z.kind === 'hole') {
      const s = Math.min(1, z.t * 3) * (done ? 0 : 3.2); z.ball.scale.setScalar(s); z.ring.scale.setScalar(s * 2.2); z.ring2.scale.setScalar(s * 1.6);
      z.ring.rotation.z += dt * 6; z.ring2.rotation.y += dt * 9;
      const q = z.p.clone().add(new THREE.Vector3(mr(-1, 1), mr(-1, 1), mr(-1, 1)).normalize().multiplyScalar(14));
      emit(q, 2, new THREE.Color(1.4, 0.6, 3.2), 0, 0.5, 1.6, 0);
      for (const d of enemyNear(z.p, 45)) {
        if (d.bot) continue; const to = z.p.clone().sub(d.g.position); const l = to.length();
        d.stun = Math.max(d.stun || 0, 0.2); d.vel.addScaledVector(to.normalize(), Math.min(90, 900 / Math.max(l, 3)) * dt * 6); d.vel.multiplyScalar(Math.exp(-2 * dt));
      }
      if (done) { scene.remove(z.obj); z.ball.material.dispose(); z.ring.material.dispose(); explode(z.p.clone(), 1.8); emit(z.p, 80, new THREE.Color(1.6, 0.7, 3.6), 30, 1, 3, 0); hitArea(z.p, 20, 380); camS.shake = Math.max(camS.shake, 0.7); }
    } else if (z.kind === 'rain') {
      z.next -= dt;
      while (z.left > 0 && z.next <= 0) {
        z.next += 0.17; z.left--;
        const tgt = z.p.clone().add(new THREE.Vector3(mr(-22, 22), 0, mr(-22, 22)));
        const from = tgt.clone().add(new THREE.Vector3(mr(-8, 8), 140, mr(-8, 8)));
        const b = mslSpawn(from, tgt.clone().sub(from), MSLD.rain, { spd: 150, homing: false, life: 3, sub: true, dmg: 160, rad: 11, pv: 0.12 });
        if (b) b.col = new THREE.Color(3.4, 0.5, 0.4);
      }
      if (z.left <= 0) z.t = Math.max(z.t, z.dur);
    }
    if (done || (z.kind === 'rain' && z.left <= 0)) {
      if (z.kind === 'line') { scene.remove(z.obj); z.obj.geometry.dispose(); z.obj.material.dispose(); }
      MZ.splice(i, 1);
    }
  }
  // frost on frozen drones
  if (Math.random() < 0.5) for (const d of drones) if (d.frozen && U.time.value < d.frozen) emit(d.g.position, 1, new THREE.Color(1.8, 2.8, 3.4), 2, 0.5, 1.4, 1);
}
const _updateHUDSp = updateHUD;
updateHUD = function (dt) { _updateHUDSp(dt); try { mzTick(dt); } catch (e) { console.error(e); } };
Object.assign(window.__AETH, { MZ, SPECIAL, BL });
