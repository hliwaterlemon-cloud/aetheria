// ================= AI PILOTS (bots) + SKY ROYALE (battle royale) + ARENA BOTS =================
// Bots are humanoid pilots that run, strafe, take cover and shoot. They live in the `drones` array (flagged
// .bot) so every player weapon, device and homing system can hit them, but they run their own AI here.
const BOT_NAMES = ['Nova', 'Vex', 'Kairo', 'Zephyr', 'Lumen', 'Ryx', 'Orion', 'Sable', 'Juno', 'Talon', 'Echo', 'Pixel', 'Blaze', 'Mako', 'Ion', 'Quill', 'Riven', 'Sol', 'Vega', 'Wren', 'Axel', 'Cobalt', 'Drift', 'Flux', 'Halo', 'Jett', 'Kite', 'Onyx', 'Pulse', 'Rook', 'Skye', 'Tempo'];
const TIERS = [
  { n: 'Common', col: '#c9d2dc', m: 0.8 }, { n: 'Uncommon', col: '#7dff8a', m: 0.95 }, { n: 'Rare', col: '#5ec8ff', m: 1.1 },
  { n: 'Epic', col: '#b48cff', m: 1.3 }, { n: 'Legendary', col: '#ffc24f', m: 1.55 },
];
const BOTS = []; let botSeq = 0;
const tracers = [];
const tracerMat = (col) => new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.9 });
function tracer(a, b, col) {
  const g = new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
  const l = new THREE.Line(g, tracerMat(col)); scene.add(l); tracers.push({ l, t: 0.12 });
}
function randomLook() {
  const pick = (sl) => { const a = COSM.filter(c => c.slot === sl); return a[Math.floor(Math.random() * a.length)].id; };
  return [pick('suit'), pick('visor'), Math.random() < 0.5 ? 'none' : pick('hat'), Math.random() < 0.6 ? 'pack' : pick('back'), pick('trail')].join('.');
}
function spawnBot(x, y, z, o = {}) {
  const m = makePlayerModel(); applyLook(m, randomLook()); m.g.position.set(x, y, z);
  const b = Object.assign(m, {
    bot: true, kind: 'bot', id: 'bot' + (++botSeq), name: o.name || BOT_NAMES[botSeq % BOT_NAMES.length] + (botSeq > BOT_NAMES.length ? botSeq : ''),
    pos: m.g.position, hp: 100, maxHp: 100, armor: o.armor || 0, vy: 0, yaw: Math.random() * TAU, t: Math.random() * 5, fire: mr(1, 2.5), phase: 0,
    tier: o.tier || 0, mode: o.mode || 'royale', ar: o.ar || 0, skill: o.skill || mr(0.25, 0.5), strafe: Math.random() < 0.5 ? -1 : 1, goal: null, stuck: 0, kills: 0,
    rotors: [], ring: { rotation: {} }, vel: new THREE.Vector3(), frozen: 0, stun: 0, dead: false,
  });
  const tag = document.createElement('div'); tag.className = 'ntag bottag'; $('hud').appendChild(tag); b.tag = tag;
  BOTS.push(b); drones.push(b); return b;
}
function removeBot(b) {
  b.dead = true; scene.remove(b.g); b.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); b.tag.remove();
  const i = drones.indexOf(b); if (i >= 0) drones.splice(i, 1); const j = BOTS.indexOf(b); if (j >= 0) BOTS.splice(j, 1);
}
function clearBots() { for (const b of BOTS.slice()) removeBot(b); }
const botName = (id) => { const b = BOTS.find(x => x.id === id) || BOT_GRAVE.get(id); return b ? b.name : null; };
const BOT_GRAVE = new Map();
const _nameOfB = nameOf; nameOf = function (id) { return botName(id) || _nameOfB(id); };
function chestOf(e) { return e === 'me' ? P.pos.clone().setY(P.pos.y + 1.2) : e.pos.clone().setY(e.pos.y + 1.2); }
function lineClear(a, b) {
  const d = tmpV2.subVectors(b, a), L = d.length(), n = Math.ceil(L / 2.5);
  for (let k = 1; k < n; k++) { const t = k / n; if (pointInCols(a.x + d.x * t, a.y + d.y * t, a.z + d.z * t)) return false; }
  return true;
}
function botDamage(b, dmg, by, p) {
  if (b.dead || b.hp <= 0) return;
  if (by === myId() && RY.on) dmg *= TIERS[RY.tier].m;
  if (b.armor > 0) { const a = Math.min(b.armor, dmg); b.armor -= a; dmg -= a; }
  b.hp -= dmg; b.lastBy = by; b.hurtT = 0.15;
  if (by === myId()) {
    dmgNumber((p || b.pos).clone().setY(b.pos.y + 2.2), dmg, dmg > 40, null);
    $('cross').classList.add('hit'); setTimeout(() => $('cross').classList.remove('hit'), 90); AU.zap(320, 0.06, 0.06, 'square');
  }
  emit(b.pos.clone().setY(b.pos.y + 1.2), 10, COL.spark, 10, 0.35, 1.1, 6);
  if (b.hp <= 0) botDown(b, by);
}
function botDown(b, by) {
  const pos = b.pos.clone(); explode(pos.clone().setY(pos.y + 1), 0.5);
  BOT_GRAVE.set(b.id, { name: b.name }); removeBot(b);
  const killer = by === myId() ? (MP.name || 'You') : by === 'storm' ? 'The storm' : (botName(by) || nameOf(by));
  feedLine(`<b>${escH(killer)}</b> <i>⨯</i> ${escH(b.name)}`);
  if (by === myId()) {
    killMark.classList.remove('on'); void killMark.offsetWidth; killMark.classList.add('on');
    camS.fovKick = Math.max(camS.fovKick, 3); AU.zap(1400, 0.05, 0.07, 'triangle');
  } else { const kb = BOTS.find(x => x.id === by); if (kb) kb.kills++; }
  if (b.mode === 'royale') royaleBotOut(b, by, pos);
  else if (b.mode === 'arena') { if (AR.cur) arenaKill(b.ar, by, b.id); setTimeout(() => { if (AR.cur && AR.cur.id === b.ar && ARB.on) spawnArenaBot(b.name); }, 3000); }
}
const _hitDroneB = hitDrone;
hitDrone = function (d, dmg, p) { if (d && d.bot) return botDamage(d, dmg, myId(), p); return _hitDroneB(d, dmg, p); };
// keep bots out of the flying-drone AI, run our own
const _updateDronesB = updateDrones;
updateDrones = function (dt) {
  if (BOTS.length) { for (const b of BOTS) { const i = drones.indexOf(b); if (i >= 0) drones.splice(i, 1); } }
  _updateDronesB(dt);
  for (const b of BOTS) if (!b.dead) drones.push(b);
  updateBots(dt);
  for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.t -= dt; t.l.material.opacity = Math.max(0, t.t / 0.12); if (t.t <= 0) { scene.remove(t.l); t.l.geometry.dispose(); t.l.material.dispose(); tracers.splice(i, 1); } }
};
let lastBotShooter = null;
function botTargets(b) {
  const out = [];
  if (!P.dead && (b.mode === 'royale' ? RY.on && RY.alive : AR.cur && AR.cur.id === b.ar)) out.push('me');
  for (const o of BOTS) if (o !== b && !o.dead && o.mode === b.mode && o.ar === b.ar) out.push(o);
  return out;
}
const posOf = (e) => e === 'me' ? P.pos : e.pos;
function groundAt(x, y, z) { return surfaceBelow(x, y + 0.6, z); }
function updateBots(dt) {
  if (!BOTS.length) return;
  const camPos = camera.position;
  for (const b of BOTS.slice()) {
    if (b.dead) continue;
    b.t += dt; b.hurtT = Math.max(0, (b.hurtT || 0) - dt);
    const p = b.pos;
    // gravity / ground
    const gy = groundAt(p.x, p.y, p.z);
    if (p.y > gy + 0.05) { b.vy -= 25 * dt; p.y = Math.max(gy, p.y + b.vy * dt); } else { p.y = gy; b.vy = 0; }
    if (b.mode === 'arena' && p.y < AY - 45) { b.hp = 0; botDown(b, b.lastBy || b.id); continue; }
    if (b.frozen > 0) { b.frozen -= dt; continue; }
    if (b.stun > 0) { b.stun -= dt; b.g.rotation.z = Math.sin(b.t * 20) * 0.2; continue; } else b.g.rotation.z = 0;
    // pick a target every so often
    b.retarget = (b.retarget || 0) - dt;
    if (b.retarget <= 0 || (b.target && b.target !== 'me' && b.target.dead)) {
      b.retarget = mr(1.5, 3); let best = null, bd = b.mode === 'arena' ? 200 : 120;
      for (const e of botTargets(b)) { const d = posOf(e).distanceTo(p) * (e === 'me' ? 0.85 : 1); if (d < bd) { bd = d; best = e; } }
      b.target = best;
    }
    // where to go
    let gx, gz, run = 6.2;
    const safe = b.mode === 'royale' && RY.on ? RY : null;
    const outside = safe && Math.hypot(p.x - safe.c.x, p.z - safe.c.z) > safe.r - 8;
    if (outside) { gx = safe.c.x; gz = safe.c.z; run = 8.5; }
    else if (b.target) {
      const tp = posOf(b.target), dx = tp.x - p.x, dz = tp.z - p.z, d = Math.hypot(dx, dz) || 1;
      const want = b.mode === 'arena' ? 18 : 26;
      const ax = dx / d, az = dz / d, sx = -az * b.strafe, sz = ax * b.strafe;
      const k = d > want + 8 ? 1 : d < want - 8 ? -0.8 : 0;
      gx = p.x + ax * k * 10 + sx * 6; gz = p.z + az * k * 10 + sz * 6;
      if (Math.random() < dt * 0.4) b.strafe *= -1;
    } else {
      if (!b.goal || Math.hypot(b.goal.x - p.x, b.goal.z - p.z) < 4 || b.stuck > 2) { b.goal = randomBotGoal(b); b.stuck = 0; }
      gx = b.goal.x; gz = b.goal.z; run = 5;
    }
    let dx = gx - p.x, dz = gz - p.z; const dl = Math.hypot(dx, dz);
    let moving = dl > 1;
    if (moving) {
      dx /= dl; dz /= dl;
      let ok = false;
      for (const rot of [0, 0.7, -0.7, 1.5, -1.5, 2.4, -2.4]) {
        const c = Math.cos(rot), s = Math.sin(rot), rx = dx * c - dz * s, rz = dx * s + dz * c;
        const nx = p.x + rx * run * dt, nz = p.z + rz * run * dt;
        if (b.mode === 'arena' && AR.cur && Math.hypot(nx - AR.cur.x, nz - AR.cur.z) > AS * 0.5 - 3) continue;
        const ng = groundAt(nx, p.y, nz);
        if (ng > p.y + 0.55 || pointInCols(nx, p.y + 1.0, nz, 0.35)) continue;
        p.x = nx; p.z = nz; b.yaw = dampAng(b.yaw, Math.atan2(rx, rz), 10, dt); ok = true; break;
      }
      if (!ok) { b.stuck += dt; moving = false; if (b.vy === 0 && Math.random() < dt * 2) b.vy = 9; }
    }
    // face the target when shooting
    if (b.target) { const tp = posOf(b.target); b.yaw = dampAng(b.yaw, Math.atan2(tp.x - p.x, tp.z - p.z), 8, dt); }
    b.g.rotation.y = b.yaw;
    b.phase += dt * (moving ? run * 1.6 : 0); const sw = moving ? Math.sin(b.phase) * 0.8 : 0;
    b.legL.rotation.x = sw; b.legR.rotation.x = -sw; b.armL.rotation.x = -sw * 0.6; b.armR.rotation.x = b.target ? -Math.PI / 2 : sw * 0.6;
    // shoot
    b.fire -= dt;
    if (b.target && b.fire <= 0) {
      b.fire = mr(0.45, 0.9) / (1 + b.tier * 0.12);
      const from = chestOf(b).addScaledVector(new THREE.Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw)), 0.8), to = chestOf(b.target);
      const dist = from.distanceTo(to);
      if (dist < 140) {
        if (!lineClear(from, to)) { if (typeof bmDamageAlong === 'function') bmDamageAlong(from, to, 12 + b.tier * 3); else b.fire += 0.6; }
        else if (b.target === 'me') {
          const lead = P.mode === 'foot' ? P.vel : P.veh ? P.veh.vel : new THREE.Vector3();
          const miss = (1 - b.skill) * clamp(dist / 30, 0.6, 3);
          const aim = to.clone().addScaledVector(lead, dist / 170 * 0.5).add(new THREE.Vector3(mr(-miss, miss), mr(-miss * 0.6, miss * 0.6), mr(-miss, miss)));
          fireBolt(from, aim.sub(from), true, (b.mode === 'arena' ? 7 : 6) * (1 + 0.15 * b.tier), 170, { owner: b.id });
          lastBotShooter = { id: b.id, t: performance.now() };
          AU.zap(560, 0.08, 0.04 * clamp(1 - dist / 140, 0, 1), 'sawtooth');
        } else {
          const hit = Math.random() < b.skill * clamp(1.4 - dist / 100, 0.2, 1);
          const end = hit ? to : to.clone().add(new THREE.Vector3(mr(-3, 3), mr(-1, 2), mr(-3, 3)));
          if (from.distanceTo(camPos) < 260) tracer(from, end, TIERS[b.tier].col);
          if (hit) botDamage(b.target, 14 + 3 * b.tier, b.id);
        }
      }
    }
    // name tag
    const head = tmpV2.copy(p); head.y += 2.3; const d = head.distanceTo(camPos); const v = head.project(camera);
    if (v.z > 1 || d > 160) { b.tag.style.display = 'none'; continue; }
    b.tag.style.display = 'block'; b.tag.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px'; b.tag.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
    const html = `${escH(b.name)}<b><i style="width:${clamp(b.hp, 0, 100)}%"></i></b>${b.armor > 0 ? `<b class="ar"><i style="width:${clamp(b.armor * 2, 0, 100)}%"></i></b>` : ''}`;
    if (b.tag._h !== html) { b.tag.innerHTML = html; b.tag._h = html; }
  }
}
function randomBotGoal(b) {
  if (b.mode === 'arena' && AR.cur) { const a = Math.random() * TAU, r = Math.random() * AS * 0.4; return { x: AR.cur.x + Math.cos(a) * r, z: AR.cur.z + Math.sin(a) * r }; }
  if (RY.on) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * Math.max(10, RY.r * 0.8); return { x: RY.c.x + Math.cos(a) * r, z: RY.c.z + Math.sin(a) * r }; }
  return { x: b.pos.x + mr(-40, 40), z: b.pos.z + mr(-40, 40) };
}
// bot kills of the player
const _killPlayerB = killPlayer;
killPlayer = function () {
  const shooter = lastBotShooter && performance.now() - lastBotShooter.t < 4000 ? lastBotShooter.id : null;
  if (RY.on && RY.alive) { royalePlayerOut(shooter); return; }
  if (AR.cur && shooter && ARB.on) { const n = botName(shooter); arenaKill(AR.cur.id, shooter, myId()); if (n) feedLine(`<b>${escH(n)}</b> <i>⨯</i> ${escH(MP.name || 'You')}`); const kb = BOTS.find(x => x.id === shooter); if (kb) kb.kills++; }
  return _killPlayerB();
};

// ================= ARENA BOTS =================
const ARB = { on: false };
function spawnArenaBot(name) {
  const A = AR.cur; if (!A) return;
  const sp = A.spawns[Math.floor(Math.random() * A.spawns.length)];
  return spawnBot(A.x + sp[0], AY + (sp[2] || 0) + 0.2, A.z + sp[1], { mode: 'arena', ar: A.id, name, tier: 2, skill: mr(0.35, 0.6) });
}
function playArenaBots(id, n = 5) {
  if (mpOn() && arenaPlayers(id).some(p => !p.me)) { toast('Other players are in that arena — bots are for empty arenas', 'red'); return; }
  joinArena(id); if (!AR.cur) return;
  clearBots(); ARB.on = true; AR.scores[id] = {};
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5).slice(0, n); for (const nm of names) spawnArenaBot(nm);
  toast(`${n} AI pilots joined ${AR.cur.name} — first to ${AR.goal} knockouts wins`, 'gold'); renderArenaHud();
}
const _leaveArenaB = leaveArena;
leaveArena = function (quiet) { if (ARB.on) { ARB.on = false; clearBots(); } return _leaveArenaB(quiet); };
const _arenaPlayersB = arenaPlayers;
arenaPlayers = function (id) { const out = _arenaPlayersB(id); if (ARB.on && AR.cur && AR.cur.id === id) for (const b of BOTS) if (b.mode === 'arena') out.push({ id: b.id, name: b.name, col: '#ffb36b', me: false }); return out; };

// ================= SKY ROYALE =================
const RY = { on: false, id: 0, alive: false, c: { x: 0, z: 0 }, r0: 400, r: 400, from: 400, to: 400, phase: 0, pt: 0, stage: 'wait', tier: 0, armor: 0, mats: 0, kills: 0, chests: [], orbs: [], storm: null, ring: null, back: null, left: 0, mp: false, dmg: 1, t0: 0, drop: false };
const RY_PHASES = [{ wait: 50, shrink: 45, to: 0.62, dmg: 1 }, { wait: 40, shrink: 40, to: 0.38, dmg: 2 }, { wait: 35, shrink: 35, to: 0.2, dmg: 4 }, { wait: 25, shrink: 30, to: 0.08, dmg: 7 }, { wait: 20, shrink: 30, to: 0.0, dmg: 10 }];
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function groundSpot(rnd, cx, cz, R) {
  for (let k = 0; k < 40; k++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * R, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > LAND - 20 || Math.abs(z) > LAND - 20) continue;
    if (surfaceBelow(x, 600, z) < 0.6 && !pointInCols(x, 1, z, 1.2)) return { x, z };
  }
  return { x: cx, z: cz };
}
function makeStorm() {
  const geo = new THREE.CylinderGeometry(1, 1, 900, 96, 1, true).translate(0, 300, 0);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.25, 1.6), transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
  const nextGeo = new THREE.RingGeometry(0.995, 1, 128).rotateX(-Math.PI / 2);
  const next = new THREE.Mesh(nextGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); next.position.y = 0.4; next.frustumCulled = false; scene.add(next);
  return { m, next };
}
function makeChest(x, z) {
  const g = new THREE.Group(); g.position.set(x, surfaceBelow(x, 50, z), z);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.9).translate(0, 0.4, 0), new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.6, metalness: 0.3 }));
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.14, 0.96).translate(0, 0.82, 0), new THREE.MeshStandardMaterial({ color: 0xd4a73a, roughness: 0.25, metalness: 1 }));
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 7, 16, 1, true).translate(0, 3.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.4, 0.6), transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  g.add(box, trim, glow); scene.add(g); return { g, open: false };
}
function lootRoll(bonus = 0) { const r = Math.random() * 100 - bonus; return r < 6 ? 4 : r < 20 ? 3 : r < 42 ? 2 : r < 72 ? 1 : 0; }
function giveLoot(tier, from) {
  const bits = [];
  if (tier > RY.tier) { RY.tier = tier; bits.push(`${TIERS[tier].n} blaster`); }
  const heal = Math.min(maxHp() - P.hp, 35); if (heal > 1) { P.hp += heal; bits.push(`+${Math.round(heal)} health`); }
  const ar = Math.min(50 - RY.armor, 25); if (ar > 0) { RY.armor += ar; bits.push(`+${ar} armor`); }
  const mats = 30 + Math.floor(Math.random() * 30); RY.mats += mats; bits.push(`+${mats} build materials`);
  toast(`${from}: ${bits.join(' · ')}`, tier >= 3 ? 'gold' : ''); AU.chime(700 + tier * 140, 1050 + tier * 160);
  renderRoyaleHud();
}
function royaleBotOut(b, by, pos) {
  RY.left = BOTS.filter(x => x.mode === 'royale').length + (RY.alive ? 1 : 0) + rivalsAlive();
  if (by === myId()) {
    RY.kills++; earn(120, '', 'gold', `Elimination · ${b.name} · +120 CR`);
  }
  // drop a loot orb
  const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(TIERS[b.tier].col).multiplyScalar(2.2) }));
  g.position.copy(pos).setY(pos.y + 0.8); scene.add(g); RY.orbs.push({ g, tier: b.tier, name: b.name });
  renderRoyaleHud(); checkRoyaleWin();
}
function rivalsAlive() { if (!RY.mp) return 0; let n = 0; for (const p of MP.players.values()) if (p.s && +p.s.ry === RY.id && !p.s.d) n++; return n; }
function checkRoyaleWin() {
  if (!RY.on || !RY.alive) return;
  const others = BOTS.filter(x => x.mode === 'royale').length + rivalsAlive();
  if (others === 0) royaleWin();
}
function startRoyale(opt = {}) {
  if (RY.on) return;
  if (IN.active) { toast('Leave the building first', 'red'); return; }
  if (AR.cur) leaveArena(true);
  if (P.mode !== 'foot') exitVehicle(true);
  if (P.dead) return;
  closePanel('arena');
  const seed = opt.seed || Math.floor(Math.random() * 1e9), rnd = seeded(seed);
  RY.on = true; RY.id = opt.id || (Math.floor(Math.random() * 9e5) + 1e5); RY.mp = !!opt.mp; RY.alive = true;
  RY.r0 = RY.r = RY.from = RY.to = Math.min(HALF * 0.72, 430);
  const cp = groundSpot(rnd, 0, 0, HALF * 0.25); RY.c = { x: cp.x, z: cp.z }; RY.next = { ...RY.c };
  RY.phase = 0; RY.pt = 0; RY.stage = 'wait'; RY.needNext = true; RY.tier = 0; RY.armor = 0; RY.mats = 60; RY.kills = 0; RY.back = curPos().clone(); RY.t0 = performance.now();
  for (const d of drones.slice()) if (!d.mission && !d.bot) removeDrone(d);
  RY.storm = makeStorm(); updateStormMesh();
  RY.chests = []; for (let k = 0; k < 44; k++) { const s = groundSpot(rnd, RY.c.x, RY.c.z, RY.r0 * 0.92); RY.chests.push(makeChest(s.x, s.z)); }
  clearBots();
  const nBots = RY.mp ? 0 : (opt.bots ?? 24);
  for (let k = 0; k < nBots; k++) { const s = groundSpot(Math.random, RY.c.x, RY.c.z, RY.r0 * 0.85); spawnBot(s.x, surfaceBelow(s.x, 600, s.z), s.z, { mode: 'royale', tier: lootRoll(-10), armor: Math.random() < 0.3 ? 25 : 0, skill: mr(0.2, 0.5), name: BOT_NAMES[k % BOT_NAMES.length] }); }
  // drop in from the sky
  const a = Math.random() * TAU; P.pos.set(RY.c.x + Math.cos(a) * RY.r0 * 0.5, 260, RY.c.z + Math.sin(a) * RY.r0 * 0.5); P.vel.set(0, 0, 0);
  P.hp = maxHp(); P.fuel = maxFuel(); RY.drop = true; camS.yaw = Math.atan2(RY.c.x - P.pos.x, RY.c.z - P.pos.z);
  RY.left = nBots + 1 + rivalsAlive();
  toast(`SKY ROYALE · ${RY.left} pilots · glide down, loot the gold chests, stay out of the storm. Last one standing wins!`, 'gold');
  AU.chime(520, 780); setTimeout(() => AU.chime(780, 1170), 200);
  renderRoyaleHud();
}
function updateStormMesh() { if (!RY.storm) return; const s = RY.storm; s.m.position.set(RY.c.x, 0, RY.c.z); s.m.scale.set(Math.max(RY.r, 0.5), 1, Math.max(RY.r, 0.5)); s.next.position.set(RY.next.x, 0.4, RY.next.z); s.next.scale.setScalar(Math.max(RY.to, 0.5)); s.next.visible = RY.stage === 'wait' && RY.phase < RY_PHASES.length; }
function endRoyale() {
  RY.on = false; RY.alive = false; clearBots();
  if (RY.storm) { for (const m of [RY.storm.m, RY.storm.next]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } RY.storm = null; }
  for (const c of RY.chests) { scene.remove(c.g); c.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } RY.chests = [];
  for (const o of RY.orbs) { scene.remove(o.g); o.g.geometry.dispose(); } RY.orbs = [];
  if (typeof bmClearRoyale === 'function') bmClearRoyale();
  renderRoyaleHud();
}
function royaleResult(place, won) {
  const total = RY.mp ? Math.max(place, 2) : 25;
  const pay = Math.round((won ? 3000 : Math.max(150, 1600 - place * 60)) + RY.kills * 150);
  if (pay > 0) earn(pay, '', 'gold', `${won ? 'SKY CHAMPION' : `Placed #${place}`} · ${RY.kills} elimination${RY.kills === 1 ? '' : 's'} · +${pay.toLocaleString()} CR`);
  seasonXP(won ? 900 : 120 + RY.kills * 60 + Math.max(0, 25 - place) * 15);
  if (won) { G.royaleWins = (G.royaleWins | 0) + 1; }
  G.royaleBest = Math.min(G.royaleBest || 99, place); saveGame();
  const el = $('ryResult'); el.innerHTML = `<div class="ry-big" style="color:${won ? '#ffd36b' : '#eaf6ff'}">${won ? '#1 · SKY CHAMPION' : `#${place}`}</div><div class="ry-sub">${won ? 'Last pilot standing!' : 'Eliminated'} · ${RY.kills} elimination${RY.kills === 1 ? '' : 's'} · ${TIERS[RY.tier].n} blaster</div><div class="ry-sub">+${pay.toLocaleString()} CR · ${won ? 'Royale wins: ' + G.royaleWins : 'Best: #' + G.royaleBest}</div>`;
  el.classList.remove('hidden'); setTimeout(() => el.classList.add('hidden'), 6500);
  if (won) { for (let k = 0; k < 6; k++) setTimeout(() => { explode(P.pos.clone().add(new THREE.Vector3(mr(-20, 20), mr(25, 45), mr(-20, 20))), 0.6); AU.chime(880 + k * 60, 1320); }, k * 400); }
}
function royalePlayerOut(by) {
  const place = RY.left;
  RY.alive = false; P.dead = true; P.hp = 0;
  explode(P.pos.clone().setY(P.pos.y + 1), 0.6);
  const n = by ? (botName(by) || nameOf(by)) : 'the storm';
  feedLine(`<b>${escH(n)}</b> <i>⨯</i> ${escH(MP.name || 'You')}`);
  if (RY.mp) send({ t: 'ryout', id: myId(), ry: RY.id, by });
  mpOnDeath();
  royaleResult(place, false);
  setTimeout(() => { endRoyale(); P.dead = false; P.hp = maxHp(); P.pos.copy(RY.back || respawnPoint()); P.vel.set(0, 0, 0); }, 4500);
}
function royaleWin() {
  RY.alive = false; royaleResult(1, true);
  if (RY.mp) send({ t: 'ryout', id: myId(), ry: RY.id, win: 1 });
  setTimeout(() => { endRoyale(); P.pos.copy(RY.back || respawnPoint()); P.vel.set(0, 0, 0); P.hp = maxHp(); }, 7000);
}
function leaveRoyale() { if (!RY.on) return; if (RY.alive) { RY.alive = false; if (RY.mp) send({ t: 'ryout', id: myId(), ry: RY.id }); } endRoyale(); P.pos.copy(RY.back || respawnPoint()); P.vel.set(0, 0, 0); P.hp = maxHp(); toast('Left Sky Royale', ''); }
// main royale tick
let ryTick = 0;
setInterval(() => {
  if (!running || paused || !RY.on) return;
  const dt = 0.1;
  // storm phases
  const ph = RY_PHASES[RY.phase];
  if (ph) {
    RY.pt += dt;
    if (RY.stage === 'wait') {
      if (RY.needNext) { RY.needNext = false; RY.from = RY.r; RY.to = RY.r0 * ph.to; const rnd = Math.random, a = rnd() * TAU, m = Math.max(0, RY.from - RY.to) * Math.sqrt(rnd()) * 0.9; RY.next = { x: RY.c.x + Math.cos(a) * m, z: RY.c.z + Math.sin(a) * m }; RY.prevC = { ...RY.c }; }
      if (RY.pt >= ph.wait) { RY.stage = 'shrink'; RY.pt = 0; toast('The storm is closing in!', 'red'); AU.zap(140, 1.2, 0.12, 'sawtooth'); }
    } else {
      const k = Math.min(1, RY.pt / ph.shrink);
      RY.r = RY.from + (RY.to - RY.from) * k; RY.c = { x: RY.prevC.x + (RY.next.x - RY.prevC.x) * k, z: RY.prevC.z + (RY.next.z - RY.prevC.z) * k };
      if (k >= 1) { RY.dmg = ph.dmg; RY.phase++; RY.stage = 'wait'; RY.pt = 0; RY.needNext = true; }
    }
    if (RY.stage === 'shrink') RY.dmg = ph.dmg;
  }
  updateStormMesh();
  // storm damage
  const pp = curPos(), out = Math.hypot(pp.x - RY.c.x, pp.z - RY.c.z) > RY.r;
  RY.outside = out && RY.alive;
  if (RY.alive && !P.dead && out) { P.hp -= RY.dmg * dt * 2; hurtFx = Math.max(hurtFx, 0.25); if (P.hp <= 0) { P.hp = 0; royalePlayerOut(null); } }
  for (const b of BOTS.slice()) if (b.mode === 'royale' && Math.hypot(b.pos.x - RY.c.x, b.pos.z - RY.c.z) > RY.r) { b.hp -= RY.dmg * dt * 2; if (b.hp <= 0) botDown(b, 'storm'); }
  // chests & orbs
  if (RY.alive) {
    for (const c of RY.chests) if (!c.open && c.g.position.distanceTo(P.pos) < 2.8) { c.open = true; c.g.children[2].visible = false; c.g.children[1].position.y = 0.25; c.g.children[1].rotation.x = -1; giveLoot(lootRoll(), 'Chest'); }
    for (let i = RY.orbs.length - 1; i >= 0; i--) { const o = RY.orbs[i]; o.g.rotation.y += 0.2; if (o.g.position.distanceTo(P.pos) < 2.6) { scene.remove(o.g); o.g.geometry.dispose(); RY.orbs.splice(i, 1); giveLoot(o.tier, `${o.name}'s loot`); } }
  }
  // gliding down
  if (RY.drop && P.mode === 'foot') { if (P.onGround) RY.drop = false; else if (P.vel.y < -14) P.vel.y = -14; }
  // no drones, no vehicles, devices off
  if (P.mode !== 'foot') exitVehicle(true);
  for (const d of drones.slice()) if (!d.bot && !d.mission && !d.practice) removeDrone(d);
  RY.left = BOTS.filter(x => x.mode === 'royale').length + (RY.alive ? 1 : 0) + rivalsAlive();
  if (++ryTick % 10 === 0) { renderRoyaleHud(); checkRoyaleWin(); }
}, 100);
// armor soaks damage first; storm can't be blocked by the shield bubble
const _hurtPlayerR = hurtPlayer;
hurtPlayer = function (dmg, from) {
  if (RY.on && RY.alive && RY.armor > 0 && P.shieldT <= 0 && !P.dead) { const a = Math.min(RY.armor, dmg); RY.armor -= a; dmg -= a; if (a > 0) emit(P.pos.clone().setY(P.pos.y + 1.2), 8, COL.cyan, 8, 0.3, 1, 4); if (dmg <= 0) { renderRoyaleHud(); return; } }
  return _hurtPlayerR(dmg, from);
};
const _activateSlotR = activateSlot;
activateSlot = function (i) { if (RY.on) { toast('Devices are off in Sky Royale — loot chests for better blasters', 'red'); return; } return _activateSlotR(i); };
const _summonCarR = summonCar; summonCar = function () { if (RY.on) { toast('No vehicles in Sky Royale', 'red'); return; } return _summonCarR(); };
const _summonJetR = summonJet; summonJet = function () { if (RY.on) { toast('No vehicles in Sky Royale', 'red'); return; } return _summonJetR(); };
// map: storm circle + chests
const _drawMarkersR = drawMarkers;
drawMarkers = function (c, scl, big) {
  _drawMarkersR(c, scl, big);
  if (!RY.on) return;
  c.save(); c.lineWidth = 3 / scl; c.strokeStyle = 'rgba(200,90,255,.95)'; c.beginPath(); c.arc(RY.c.x, RY.c.z, Math.max(RY.r, 1), 0, TAU); c.stroke();
  if (RY.stage === 'wait' && RY.phase < RY_PHASES.length) { c.setLineDash([10 / scl, 8 / scl]); c.strokeStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(RY.next.x, RY.next.z, Math.max(RY.to, 1), 0, TAU); c.stroke(); c.setLineDash([]); }
  c.fillStyle = '#ffc24f'; for (const ch of RY.chests) if (!ch.open) { const s = (big ? 5 : 4) / scl; c.fillRect(ch.g.position.x - s / 2, ch.g.position.z - s / 2, s, s); }
  c.restore();
};
// HUD
const ryHud = document.createElement('div'); ryHud.id = 'ryHud'; ryHud.className = 'hidden'; $('hud').appendChild(ryHud);
const ryRes = document.createElement('div'); ryRes.id = 'ryResult'; ryRes.className = 'hidden'; $('hud').appendChild(ryRes);
function renderRoyaleHud() {
  if (!RY.on) { ryHud.classList.add('hidden'); return; }
  const ph = RY_PHASES[RY.phase]; const secs = ph ? Math.max(0, Math.ceil((RY.stage === 'wait' ? ph.wait : ph.shrink) - RY.pt)) : 0;
  const t = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  ryHud.innerHTML = `<div class="ry-t">SKY ROYALE</div><div class="ry-row"><span><b>${RY.left}</b> LEFT</span><span><b>${RY.kills}</b> ELIMS</span><span style="color:${TIERS[RY.tier].col}"><b>${TIERS[RY.tier].n.toUpperCase()}</b> BLASTER</span><span><b>${RY.mats}</b> MATS</span></div>
  <div class="ry-row s"><span>${ph ? (RY.stage === 'wait' ? `Storm shrinks in <b>${t}</b>` : `Storm closing · <b>${t}</b>`) : 'Final circle'}</span>${RY.armor > 0 ? `<span>Armor <b>${Math.round(RY.armor)}</b></span>` : ''}${RY.outside ? '<span class="warn">IN THE STORM — GET TO THE CIRCLE</span>' : ''}</div>`;
  ryHud.classList.remove('hidden');
}
setInterval(() => { if (RY.on) renderRoyaleHud(); }, 1000);
// multiplayer room matches: whoever starts it invites the room; anyone who accepts within 20 s joins
const _onMsgR = onMsg;
onMsg = function (m, c) {
  if (m && (m.t === 'ryinv' || m.t === 'ryout')) {
    if (MP.role === 'host' && c) { m.id = c.peer; send(m, c.peer); }
    if (m.t === 'ryinv' && running && !RY.on && m.id !== myId()) { RY.invite = { id: +m.ry, seed: +m.seed, by: m.id, until: performance.now() + 20000 }; toast(`${nameOf(m.id)} started a Sky Royale match — press Y within 20 s to join`, 'gold'); }
    if (m.t === 'ryout' && RY.on && +m.ry === RY.id && m.id !== myId()) { if (!m.win) feedLine(`<b>${escH(m.by ? (botName(m.by) || nameOf(m.by)) : 'The storm')}</b> <i>⨯</i> ${escH(nameOf(m.id))}`); setTimeout(checkRoyaleWin, 300); }
    return;
  }
  return _onMsgR(m, c);
};
function startRoomRoyale() {
  if (!mpOn()) { startRoyale(); return; }
  const id = Math.floor(Math.random() * 9e5) + 1e5, seed = Math.floor(Math.random() * 1e9);
  send({ t: 'ryinv', id: myId(), ry: id, seed });
  toast('Invited everyone in the room — the match starts in 15 s', 'gold');
  RY.pending = { id, seed }; setTimeout(() => { if (RY.pending && RY.pending.id === id) { RY.pending = null; startRoyale({ id, seed, mp: true }); } }, 15000);
}
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyY' || !running || paused || e.repeat) return;
  if (RY.invite && performance.now() < RY.invite.until && !RY.on) { e.stopImmediatePropagation(); const iv = RY.invite; RY.invite = null; const wait = Math.max(0, 15000 - (20000 - (iv.until - performance.now()))); toast(`Joining the match in ${Math.ceil(wait / 1000)} s…`, 'gold'); setTimeout(() => startRoyale({ id: iv.id, seed: iv.seed, mp: true }), wait); return; }
  if (RY.on) { e.stopImmediatePropagation(); leaveRoyale(); }
}, true);
const _pvpWithR = pvpWith;
pvpWith = function (p) { return _pvpWithR(p) || !!(RY.on && RY.alive && p && p.s && +p.s.ry === RY.id && !p.s.d); };
// the arena menu (Y) gets Sky Royale + "vs bots" buttons
function decorateArenaPanel() {
  const body = $('arenaBody'); if (!body || body.querySelector('.ry-card')) return;
  const card = document.createElement('div'); card.className = 'ry-card';
  card.innerHTML = `<div><b>SKY ROYALE</b><span>Battle royale: drop into the city, loot gold chests for better blasters (Common → Legendary), build cover, and outlast the shrinking storm. Last pilot standing wins 3,000 CR.</span></div>
    <div class="ry-btns"><button class="btn" id="ryBots">PLAY · 24 AI PILOTS</button>${mpOn() ? '<button class="btn ghost" id="ryRoom">START ROOM MATCH</button>' : ''}</div>`;
  body.prepend(card);
  $('ryBots').onclick = () => startRoyale();
  if ($('ryRoom')) $('ryRoom').onclick = () => { closePanel('arena'); startRoomRoyale(); };
  body.querySelectorAll('.ar-card').forEach((el, i) => {
    const A = AR.list[i]; if (!A || el.querySelector('.ar-bots')) return;
    const b = document.createElement('button'); b.className = 'btn ghost ar-bots'; b.textContent = 'VS 5 BOTS';
    b.onclick = (e) => { e.stopPropagation(); closePanel('arena'); playArenaBots(A.id); };
    (el.querySelector('.ar-f') || el).appendChild(b);
  });
}
const _openPanelR = openPanel; openPanel = function (id) { _openPanelR(id); if (id === 'arena') decorateArenaPanel(); };
new MutationObserver(() => { if (!$('arena').classList.contains('hidden')) decorateArenaPanel(); }).observe($('arenaBody'), { childList: true });
// achievements + season hooks
ACH.push({ id: 'royale1', n: 'Sky Champion', d: 'Win a Sky Royale match', f: () => (G.royaleWins | 0) >= 1 }, { id: 'royale5', n: 'Storm Chaser', d: 'Win 5 Sky Royale matches', f: () => (G.royaleWins | 0) >= 5 });
Object.assign(window.__AETH, { BOTS, RY, ARB, startRoyale, leaveRoyale, playArenaBots, spawnBot, clearBots, botDamage, startRoomRoyale, TIERS });
