// ================= ORBITAL LANCE IN SKY ARENAS =================
// In an arena the strike lands on the arena (not the city 760 m below), everyone in the arena sees the
// 2-second warning ring, and when the beam fires it hits players inside it (falloff toward the edge).
const ORB_R = 24;
const orbPvpDmg = (l, dist) => (110 + 25 * l) * (1 - 0.5 * clamp(dist / ORB_R, 0, 1));
function arenaStrike(x, y, z, l, owner, mine) {
  const g = new THREE.Group(); g.position.set(x, y + 0.3, z);
  const ring = new THREE.Mesh(new THREE.RingGeometry(ORB_R - 1, ORB_R, 64).rotateX(-Math.PI / 2), gm(new THREE.Color(4, 0.4, 0.4), { side: THREE.DoubleSide, transparent: true, depthWrite: false })); g.add(ring);
  const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 900, 6, 1, true).translate(0, 450, 0), gm(new THREE.Color(4, 0.6, 0.6), { transparent: true, opacity: 0.7, depthWrite: false })); g.add(laser);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(ORB_R - 1, 48).rotateX(-Math.PI / 2), gm(new THREE.Color(1.6, 0.15, 0.15), { transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })); g.add(fill);
  scene.add(g);
  // the existing strike system (js4) handles the countdown, beam and drone damage; we add the player hit
  const s = { g, p: g.position, t: 2, l, fired: false, beam: null, bt: 0, arena: true, owner };
  DV.strikes.push(s);
  if (!mine) { AU.zap(900, 1.2, 0.05, 'square'); }
  const me = curPos(); if (Math.hypot(me.x - x, me.z - z) < ORB_R + 6 && !mine) toast('ORBITAL LANCE INCOMING — get out of the red ring!', 'red');
  const tick = setInterval(() => {
    if (!s.fired) { if (!DV.strikes.includes(s)) clearInterval(tick); return; } clearInterval(tick);
    if (mine || !AR.cur || P.dead) return;
    if (!pvpWithId(owner)) return;
    const p = curPos(), d = Math.hypot(p.x - x, p.z - z);
    if (d > ORB_R || p.y < y - 3 || p.y > y + 60) return;
    if (AR.prot > 0) return;
    MP.lastHitBy = owner; MP.lastHitT = U.time.value;
    hurtPlayer(orbPvpDmg(l, d), p.clone());
    camS.shake = Math.max(camS.shake, 0.8);
  }, 50);
}
const _orbUse = DEV.orbital.use;
DEV.orbital.use = function (l) {
  if (!AR.cur) return _orbUse(l);
  const A = AR.cur, tg = aimPoint.clone();
  // keep the strike on this arena's platform
  const dx = tg.x - A.x, dz = tg.z - A.z, r = Math.hypot(dx, dz), maxR = AS * 0.5;
  if (r > maxR) { tg.x = A.x + dx / r * maxR; tg.z = A.z + dz / r * maxR; }
  const y = clamp(surfaceBelow(tg.x, Math.min(tg.y + 1, AY + 60), tg.z), AY - 2, AY + 60);
  arenaStrike(tg.x, Math.max(y, AY), tg.z, l, myId(), true);
  if (mpOn()) send({ t: 'orb', id: myId(), ar: A.id, l, p: [Math.round(tg.x * 10) / 10, Math.round(Math.max(y, AY) * 10) / 10, Math.round(tg.z * 10) / 10] });
  toast('Orbital Lance locked on the arena — 2 seconds', 'red'); AU.zap(900, 2, 0.08, 'square');
};
const _onMsgO = onMsg;
onMsg = function (m, c) {
  if (m && m.t === 'orb') {
    if (MP.role === 'host') { m.id = c.peer; send(m, c.peer); }
    if (running && m.id !== myId() && AR.cur && +m.ar === AR.cur.id && Array.isArray(m.p) && m.p.length === 3) {
      const [x, y, z] = m.p.map(Number); if ([x, y, z].every(Number.isFinite)) arenaStrike(x, y, z, clamp(+m.l | 0, 1, 3), m.id, false);
    }
    return;
  }
  return _onMsgO(m, c);
};
DEV.orbital.desc = 'Paints your aim point for a satellite. Two seconds later a sky-beam vaporises everything in the zone. Works in Sky Arenas too — there it hits other players caught in the red ring.';
Object.assign(window.__AETH, { arenaStrike, AR });
