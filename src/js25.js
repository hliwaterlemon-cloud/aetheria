// ================= DEEPER GAMEPLAY =================
// 1) Story campaign "The Aether Conspiracy" (10 chapters on the contract board)
// 2) Smarter AI pilots: loot chests, take cover, heal, build walls, jump; bot difficulty setting
// 3) Building edits (doors, windows, arches, hatches, flipped ramps) and painting
// 4) Pets level up and get abilities by rarity (magnet, turret, regen, guard)

// ---------- 1) STORY ----------
G.story = G.story | 0;
const STORY = [
  { tpl: 'courier', t: 'A Simple Delivery', who: 'Mayor Ilse Vale', intro: 'Pilot, the city council needs someone it can trust. Take this sealed parcel across town. Do not open it.', outro: 'Delivered. Strange — the receiver said the parcel was empty. Someone swapped it on the way.' },
  { tpl: 'hack', t: 'The Swap', who: 'Kade, network tech', intro: 'The parcel was a decoy. The real cargo was a key code, uploaded to a public terminal. Hack it before Helix Corp wipes it.', outro: 'Got it. The code opens a vault on a Helix server. This is bigger than a lost parcel.' },
  { tpl: 'heist', t: 'Helix Vault', who: 'Kade, network tech', intro: 'Helix Corp builds every drone in AETHERIA. Use the code, grab the data, get out.', outro: 'The files say the "rogue" drones are not rogue at all. Helix is sending them on purpose.' },
  { tpl: 'chase', t: 'The Courier', who: 'Mayor Ilse Vale', intro: 'A Helix courier is carrying the drone control keys out of the city. Do not let them reach the edge.', outro: 'The courier dropped a map of signal towers. Helix is planning something across the whole city.' },
  { tpl: 'signal', t: 'Ghost Signal', who: 'Kade, network tech', intro: 'Those towers broadcast on a hidden band. Scan them and we can trace where the commands come from.', outro: 'Traced. The signal starts at the Central Spire, the tallest building in the city.' },
  { tpl: 'holdline', t: 'Hold the Relay', who: 'Commander Rho', intro: 'Helix knows we are on to them. They are sending drones at our relay. Hold it until the upload finishes.', outro: 'Upload complete. The council has seen the evidence. Helix CEO Damon Kreel has gone into hiding.' },
  { tpl: 'recon', t: 'Eyes on the Spire', who: 'Commander Rho', intro: 'Get above the Central Spire and scan it. We need to see what Kreel built up there.', outro: 'There is a control core at the top, and something big guarding it. Kreel calls it the Warden.' },
  { tpl: 'swarm', t: 'The Swarm', who: 'Mayor Ilse Vale', intro: 'Kreel has turned every drone loose on the city. Thin the swarm before people get hurt.', outro: 'The streets are safe for now. But the swarm will rebuild while the core is online.' },
  { tpl: 'gaterun', t: 'Through the Gates', who: 'Kade, network tech', intro: 'The core can only be reached through the teleport gates before they lock down. Go, go, go!', outro: 'You made it through. The core is open, and the Warden is waking up.' },
  { tpl: 'boss', t: 'Warden Prime', who: 'Damon Kreel', intro: 'You should have stayed a delivery pilot. The Warden protects my city now.', outro: 'The Warden is down and the core is offline. The drones go quiet across AETHERIA. The city is yours, pilot.' },
];
COSM.push({ slot: 'suit', id: 'aether', name: 'Aether Hero', col: '#7fe3ff', req: { story: 5 } }, { slot: 'visor', id: 'truth', name: 'Truthseeker', glow: [3.4, 2.6, 0.8], req: { story: 8 } }, { slot: 'hat', id: 'crown', name: 'Crown', req: { story: 10 } });
function storyCard() {
  const n = G.story;
  if (n >= STORY.length) return `<div class="story-card done"><div><small>STORY COMPLETE</small><b>The Aether Conspiracy</b><span>You saved AETHERIA. The Aether Hero suit, Truthseeker visor and Crown are yours.</span></div><button class="btn ghost" id="storyReplay">REPLAY FINALE</button></div>`;
  const c = STORY[n];
  return `<div class="story-card"><div><small>STORY · CHAPTER ${n + 1} OF ${STORY.length}</small><b>${c.t}</b><span>${c.intro}</span><i>${'●'.repeat(n)}${'○'.repeat(STORY.length - n)}</i></div><button class="btn" id="storyPlay">PLAY CHAPTER</button></div>`;
}
function startStory(ch) {
  if (mission) { toast('Finish or abandon your active contract first', 'red'); return; }
  const c = STORY[ch], t = TPL.find(x => x.id === c.tpl); if (!t) return;
  const k = genContract(t); if (!k) { toast('Could not start this chapter here — try again somewhere else', 'red'); return; }
  k.name = `Story ${ch + 1}: ${c.t}`; k.base = Math.round(k.base * 2 / 10) * 10; k.story = ch + 1; k.time = Math.round(k.time * 1.3);
  contracts.unshift(k); acceptContract(0); storyLine(c.who, c.intro);
}
const storyBox = document.createElement('div'); storyBox.id = 'storyBox'; storyBox.className = 'hidden'; $('hud').appendChild(storyBox);
let storyT = 0;
function storyLine(who, text) { storyBox.innerHTML = `<b>${who}</b><span>${text}</span>`; storyBox.classList.remove('hidden'); clearTimeout(storyT); storyT = setTimeout(() => storyBox.classList.add('hidden'), 9000); AU.chime(520, 780); }
const _completeMissionStory = completeMission;
completeMission = function () {
  const m = mission, ch = m && m.story;
  _completeMissionStory();
  if (ch) {
    const c = STORY[ch - 1]; setTimeout(() => storyLine(c.who, c.outro), 1200);
    if (ch > G.story) { G.story = ch; seasonXP(500); if (ch === 5) toast('Unlocked: Aether Hero suit', 'gold'); if (ch === 8) toast('Unlocked: Truthseeker visor', 'gold'); if (ch === 10) { toast('STORY COMPLETE · unlocked the Crown · +10,000 CR', 'gold'); earn(10000, '', 'gold', false); } saveGame(); }
  }
};
const _renderJobsStory = renderJobs;
renderJobs = function () {
  _renderJobsStory();
  if (jobTab !== 'board') return;
  $('jobItems').insertAdjacentHTML('afterbegin', storyCard());
  const p = $('storyPlay'); if (p) p.onclick = () => startStory(G.story);
  const r = $('storyReplay'); if (r) r.onclick = () => startStory(STORY.length - 1);
};
ACH.push({ id: 'story5', n: 'Whistleblower', d: 'Reach chapter 6 of the story', f: () => G.story >= 5 }, { id: 'story10', n: 'Hero of AETHERIA', d: 'Finish the story', f: () => G.story >= 10 });

// ---------- 2) SMARTER BOTS ----------
S.botLevel = S.botLevel || 'normal';
const BOT_LVL = { easy: { skill: 0.65, dmg: 0.7 }, normal: { skill: 1, dmg: 1 }, hard: { skill: 1.35, dmg: 1.25 } };
const _spawnBotD = spawnBot;
spawnBot = function (x, y, z, o = {}) {
  const b = _spawnBotD(x, y, z, o); const L = BOT_LVL[S.botLevel] || BOT_LVL.normal;
  b.skill = clamp(b.skill * L.skill, 0.1, 0.85); b.meds = o.mode === 'royale' ? 1 + (Math.random() < 0.5 ? 1 : 0) : 0; b.mats = o.mode === 'royale' ? 40 : 0; b.walls = 0; b.healing = 0; b.cover = null; b.underFire = 0;
  return b;
};
// incoming damage makes bots react
const _botDamageD = botDamage;
botDamage = function (b, dmg, by, p) { const alive = b && !b.dead; _botDamageD(b, dmg, by, p); if (alive && !b.dead) { b.underFire = 2.5; b.healing = 0; if (by && by !== 'storm' && (!b.target || Math.random() < 0.6)) b.target = by === myId() ? 'me' : (BOTS.find(x => x.id === by) || b.target); } };
// find a cover spot: a nearby solid box between the bot and its threat
function coverSpot(b, threat) {
  const p = b.pos, tp = threat === 'me' ? P.pos : threat.pos; let best = null, bd = 30;
  const near = []; nearCols(p.x, p.z, 25, near);
  for (const k of near) {
    const c = COLS[k]; if (c[0] > 1e8 || c[4] - c[1] < 1.6 || c[1] > p.y + 1) continue;
    const cx = (c[0] + c[3]) / 2, cz = (c[2] + c[5]) / 2, ax = cx - tp.x, az = cz - tp.z, al = Math.hypot(ax, az) || 1;
    const hx = (c[3] - c[0]) / 2 + 1.2, hz = (c[5] - c[2]) / 2 + 1.2;
    const sx = cx + ax / al * Math.min(hx, 6), sz = cz + az / al * Math.min(hz, 6);
    const d = Math.hypot(sx - p.x, sz - p.z); if (d < bd && !pointInCols(sx, p.y + 1, sz, 0.4)) { bd = d; best = { x: sx, z: sz }; }
  }
  return best;
}
// a royale bot drops a wall toward its threat (uses the build system)
function botWall(b) {
  if (!RY.on || b.mats < 10 || b.walls > 4) return;
  const tp = b.target === 'me' ? P.pos : b.target && b.target.pos; if (!tp) return;
  const dx = tp.x - b.pos.x, dz = tp.z - b.pos.z, d = Math.hypot(dx, dz) || 1, x = b.pos.x + dx / d * 2.4, z = b.pos.z + dz / d * 2.4;
  const r = Math.abs(dx) > Math.abs(dz) ? 1 : 0, pc = { p: 'wall', x: r ? Math.round(x / 4) * 4 : Math.floor(x / 4) * 4 + 2, y: Math.max(0, Math.round(b.pos.y * 2) / 2), z: r ? Math.floor(z / 4) * 4 + 2 : Math.round(z / 4) * 4, r, m: 0 };
  const rec = placePiece(pc, b.id, true); BOT_BUILDS.push(rec); b.mats -= 10; b.walls++;
  emit(new THREE.Vector3(pc.x, pc.y + 1, pc.z), 10, COL.cyan, 6, 0.3, 1, 2); AU.zap(700, 0.05, 0.03, 'triangle');
}
const BOT_BUILDS = [];
const _bmDamageAlongD = bmDamageAlong;
bmDamageAlong = function (a, b, dmg) {
  // bot walls can be shot down too (by bots and by the player via bolts hitting them — handled below)
  const d = new THREE.Vector3().subVectors(b, a), L = d.length(); d.normalize(); let best = null, bt = L;
  for (const rec of BOT_BUILDS) for (const bx of pieceBoxes(rec.pc)) { const t = rayBox(a, d, bx); if (t !== null && t < bt) { bt = t; best = rec; } }
  if (best) { best.hp -= dmg; if (best.hp <= 0) { unplace(best); BOT_BUILDS.splice(BOT_BUILDS.indexOf(best), 1); explode(a.clone().addScaledVector(d, bt), 0.3); } return; }
  return _bmDamageAlongD(a, b, dmg);
};
// player bolts chip away at royale build pieces (bots' and other players')
const _fireBoltD = fireBolt;
fireBolt = function (from, dir, enemy, dmg, speed, o = {}) {
  const r = _fireBoltD(from, dir, enemy, dmg, speed, o);
  if (RY.on && !enemy && !o.remote && (BOT_BUILDS.length || BM.remote.size)) { const to = from.clone().addScaledVector(dir.clone().normalize(), 120); if (!lineClear(from, to)) bmDamageAlong(from, to, Math.max(10, dmg)); }
  return r;
};
const _endRoyaleD = endRoyale;
endRoyale = function () { for (const rec of BOT_BUILDS) unplace(rec); BOT_BUILDS.length = 0; return _endRoyaleD(); };
// the extra brains run every 0.25 s
setInterval(() => {
  if (!running || paused || !BOTS.length) return;
  for (const b of BOTS) {
    if (b.dead) continue;
    b.underFire = Math.max(0, b.underFire - 0.25);
    // heal when hurt and nobody is close
    if (b.hp < 45 && b.meds > 0 && !b.healing && (!b.target || posOf(b.target).distanceTo(b.pos) > 35)) { b.healing = 3; b.meds--; }
    if (b.healing > 0) { b.healing -= 0.25; b.hp = Math.min(100, b.hp + 12); emit(b.pos.clone().setY(b.pos.y + 1.2), 3, COL.cyan, 3, 0.4, 0.8, 3); b.goal = null; }
    // royale: go loot the nearest chest when no enemy in sight
    if (b.mode === 'royale' && RY.on && !b.target && !b.healing) {
      let best = null, bd = 90; for (const c of RY.chests) { if (c.open) continue; const d = c.g.position.distanceTo(b.pos); if (d < bd) { bd = d; best = c; } }
      if (best) { b.goal = { x: best.g.position.x, z: best.g.position.z }; if (bd < 2.5) { best.open = true; best.g.children[2].visible = false; best.g.children[1].position.y = 0.25; best.g.children[1].rotation.x = -1; const t = lootRoll(); if (t > b.tier) b.tier = t; b.armor = Math.min(50, b.armor + 25); b.meds++; b.mats += 30; } }
    }
    // take cover when under fire and hurt
    if (b.underFire > 0 && b.hp < 70 && b.target && !b.cover) { b.cover = coverSpot(b, b.target); b.coverT = 3; }
    if (b.cover) { b.coverT -= 0.25; b.goal = b.cover; if (b.coverT <= 0 || Math.hypot(b.cover.x - b.pos.x, b.cover.z - b.pos.z) < 1.5 && b.coverT < 1.5) b.cover = null; }
    // royale: build a wall when getting shot in the open
    if (b.mode === 'royale' && b.underFire > 2 && !b.cover && Math.random() < 0.35) botWall(b);
    // hop now and then while fighting (harder to hit)
    if (b.target && b.vy === 0 && Math.random() < 0.04 * (S.botLevel === 'hard' ? 2 : 1)) b.vy = 8.5;
  }
}, 250);
// cover / heal goals override the chase logic inside updateBots: steer toward goal when set
const _randomBotGoalD = randomBotGoal;
randomBotGoal = function (b) { return b.cover || _randomBotGoalD(b); };
const _botTargetsD = botTargets;
botTargets = function (b) { if (b.cover || b.healing > 0) return []; return _botTargetsD(b); };
// difficulty setting in the Sky Royale card
const _decorateArenaPanelD = decorateArenaPanel;
decorateArenaPanel = function () {
  _decorateArenaPanelD();
  const card = document.querySelector('.ry-card'); if (!card || card.querySelector('.bot-lvl')) return;
  const d = document.createElement('div'); d.className = 'bot-lvl';
  d.innerHTML = 'AI pilots: ' + ['easy', 'normal', 'hard'].map(k => `<button class="chip ${S.botLevel === k ? 'on' : ''}" data-bl="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join(' ');
  card.appendChild(d); d.querySelectorAll('[data-bl]').forEach(x => x.onclick = () => { S.botLevel = x.dataset.bl; saveSettings(); d.querySelectorAll('[data-bl]').forEach(y => y.classList.toggle('on', y.dataset.bl === S.botLevel)); });
};

// ---------- 3) BUILD EDITS + PAINT ----------
// pieces get an edit variant `e`: walls 0 solid, 1 door, 2 window, 3 arch; floors 0 solid, 1 hatch; ramps flip with edit
const _pieceBoxesD = pieceBoxes;
pieceBoxes = function (pc) {
  const e = pc.e | 0; if (!e) return _pieceBoxesD(pc);
  const { p, x, y, z, r } = pc, q = (r | 0) % 2 === 1;
  if (p === 'wall' || p === 'glass') {
    // build in wall-local u (along the wall) and v (height), then map to world
    const segs = e === 1 ? [[-2, -0.65, 0, 4], [0.65, 2, 0, 4], [-0.65, 0.65, 2.6, 4]] : e === 2 ? [[-2, -0.7, 0, 4], [0.7, 2, 0, 4], [-0.7, 0.7, 0, 1.3], [-0.7, 0.7, 2.7, 4]] : [[-2, -1.3, 0, 4], [1.3, 2, 0, 4], [-1.3, 1.3, 3.1, 4]];
    return segs.map(([u0, u1, v0, v1]) => q ? [x - 0.15, y + v0, z + u0, x + 0.15, y + v1, z + u1] : [x + u0, y + v0, z - 0.15, x + u1, y + v1, z + 0.15]);
  }
  if (p === 'floor') return [[x - 2, y, z - 2, x - 0.6, y + 0.3, z + 2], [x + 0.6, y, z - 2, x + 2, y + 0.3, z + 2], [x - 0.6, y, z - 2, x + 0.6, y + 0.3, z - 0.6], [x - 0.6, y, z + 0.6, x + 0.6, y + 0.3, z + 2]];
  if (p === 'ramp') return _pieceBoxesD(Object.assign({}, pc, { r: ((pc.r | 0) + 2) % 4, e: 0 }));
  return _pieceBoxesD(pc);
};
const _pieceMeshD = pieceMesh;
pieceMesh = function (pc, ghost) { if (pc.p === 'ramp' && (pc.e | 0)) return _pieceMeshD(Object.assign({}, pc, { r: ((pc.r | 0) + 2) % 4, e: 0 }), ghost); return _pieceMeshD(pc, ghost); };
const EDITS = { wall: ['Solid', 'Door', 'Window', 'Arch'], glass: ['Solid', 'Door', 'Window', 'Arch'], floor: ['Solid', 'Hatch'], ramp: ['Up', 'Flipped'] };
function aimedOwnPiece() {
  const o = camera.position, d = camera.getWorldDirection(new THREE.Vector3()); let best = null, bt = 14 + camS.dist;
  for (const rec of BM.mine) for (const b of pieceBoxes(rec.pc)) { const t = rayBox(o, d, b); if (t !== null && t < bt) { bt = t; best = rec; } }
  return best;
}
function replacePiece(rec, change) {
  const old = Object.assign({}, rec.pc), pc = Object.assign({}, rec.pc, change);
  removeMine(rec, false); // removes + syncs a delete
  const nr = placePiece(pc, myId(), rec.royale); BM.mine.push(nr);
  if (!rec.royale) { myBuilds().push(pc); saveGame(); }
  if (mpOn()) send({ t: 'bld', id: myId(), o: 'add', pc, ry: rec.royale ? RY.id : 0 });
  void old; return nr;
}
function editPiece() {
  const rec = aimedOwnPiece(); if (!rec) { toast('Aim at one of your pieces to edit it', ''); return; }
  const list = EDITS[rec.pc.p]; if (!list) { toast('This piece has no edits', ''); return; }
  const e = ((rec.pc.e | 0) + 1) % list.length; replacePiece(rec, { e });
  toast(`${PIECES.find(x => x.id === rec.pc.p).n}: ${list[e]}`, ''); AU.zap(1000, 0.05, 0.04, 'triangle');
}
function paintPiece() {
  const rec = aimedOwnPiece(); if (!rec) { toast('Aim at one of your pieces to paint it', ''); return; }
  if (rec.pc.p === 'glass' || rec.pc.p === 'light') { toast('Glass and lights can\'t be painted', ''); return; }
  replacePiece(rec, { m: BM.mat }); toast(`Painted ${BMATS[BM.mat].n}`, ''); AU.zap(800, 0.05, 0.04, 'sine');
}
addEventListener('keydown', (e) => {
  if (!BM.on || !running || paused || e.repeat) return;
  if (e.code === 'KeyF') { e.preventDefault(); e.stopImmediatePropagation(); editPiece(); }
  if (e.code === 'KeyG') { e.preventDefault(); e.stopImmediatePropagation(); paintPiece(); }
}, true);
// saved/synced pieces keep their edit
const _renderBuildHudD = renderBuildHud;
renderBuildHud = function () { _renderBuildHudD(); if (BM.on) { const k = bmHud.querySelector('.bm-k'); if (k && !k.dataset.ed) { k.dataset.ed = 1; k.insertAdjacentHTML('beforeend', ' · <b>F</b> edit (door/window/arch) · <b>G</b> paint'); } } };

// ---------- 4) PET LEVELS + ABILITIES ----------
// equipped pets earn XP with you; each level adds +10% to their bonus (max level 10). Abilities by rarity:
// Rare+ magnet (pulls scrap and loot), Epic+ turret (zaps enemies), Legendary+ regen (heals out of combat), Mythic guard (blocks one hit every 30 s)
const PET_ABIL = [null, null, 'magnet', 'turret', 'regen', 'guard'];
const ABIL_TXT = { magnet: 'Magnet: pulls in scrap and loot', turret: 'Turret: zaps nearby enemies', regen: 'Regen: heals you out of combat', guard: 'Guard: blocks one hit every 30 s' };
const petLevel = (p) => Math.min(10, 1 + Math.floor(Math.sqrt((p.xp || 0) / 250)));
const _petBonusD = petBonus;
petBonus = function (k) { return Math.min(60, G.petEq.reduce((s, u) => { const p = G.pets.find(x => x.u === u); const d = p && petDef(p.id); return s + (d && d.b[k] ? d.b[k] * (1 + 0.1 * (petLevel(p) - 1)) : 0); }, 0)); };
void _petBonusD;
const _gainXPPet = gainXP;
gainXP = function (x) { const r = _gainXPPet(x); for (const u of G.petEq) { const p = G.pets.find(q => q.u === u); if (!p) continue; const before = petLevel(p); p.xp = (p.xp || 0) + x * 0.5; if (petLevel(p) > before) toast(`${petDef(p.id).n} reached level ${petLevel(p)}!`, 'gold'); } return r; };
const eqAbilities = () => { const out = new Set(); for (const u of G.petEq) { const p = G.pets.find(x => x.u === u); if (!p) continue; const r = petDef(p.id).r; for (let k = 2; k <= r; k++) if (PET_ABIL[k]) out.add(PET_ABIL[k]); } return out; };
let guardReady = 0, turretT = 0;
setInterval(() => {
  if (!running || paused || P.dead) return;
  const ab = eqAbilities(); if (!ab.size) return; const me = curPos();
  if (ab.has('magnet')) {
    for (const s of SCRAP) { const d = Math.hypot(s.p.x - me.x, s.p.z - me.z); if (d < 25) { s.p.x += (me.x - s.p.x) * 0.25; s.p.z += (me.z - s.p.z) * 0.25; s.p.y += (me.y + 1 - s.p.y) * 0.25; } }
    if (RY.on) for (const o of RY.orbs) { const d = o.g.position.distanceTo(me); if (d < 20) o.g.position.lerp(me.clone().setY(me.y + 1), 0.25); }
  }
  if (ab.has('turret') && (turretT -= 0.1) <= 0) {
    const pet = PET_RT.mine[0]; let best = null, bd = 45;
    for (const d of drones) { if (d.ally > 0 || d.practice && false) continue; const dd = d.g.position.distanceTo(me); if (dd < bd) { bd = dd; best = d; } }
    if (best && pet) { turretT = 1.6; const from = pet.g.position.clone(); tracer(from, best.g.position.clone().setY(best.g.position.y + (best.bot ? 1.2 : 0)), '#ff5ad8'); if (best.bot) botDamage(best, 10, myId()); else hitDrone(best, 12, best.g.position.clone()); AU.zap(1600, 0.05, 0.03, 'sine'); }
  }
  if (ab.has('regen') && U.time.value - P.lastHurt > (MP.lastHitT && U.time.value - MP.lastHitT < 12 ? 8 : 6) && P.hp < maxHp()) P.hp = Math.min(maxHp(), P.hp + 0.4);
  if (ab.has('guard') && guardReady > 0) guardReady -= 0.1;
}, 100);
const _hurtPlayerPet = hurtPlayer;
hurtPlayer = function (dmg, from) {
  if (eqAbilities().has('guard') && guardReady <= 0 && !P.dead && P.shieldT <= 0 && dmg > 0) { guardReady = 30; emit(P.pos.clone().setY(P.pos.y + 1.2), 20, COL.cyan, 10, 0.5, 1.4, 0); toast('Your pet guarded the hit!', 'gold'); AU.zap(1400, 0.08, 0.05, 'sine'); return; }
  return _hurtPlayerPet(dmg, from);
};
// show level + ability on pet cards
const _renderPetsTabD = renderPetsTab;
renderPetsTab = function () { return _renderPetsTabD() + '<div class="note">Pets level up as you earn XP (up to level 10, +10% bonus per level). Rare pets pull in scrap and loot, Epic pets also zap enemies, Legendary pets also heal you out of combat, and Mythic pets also block a hit every 30 s.</div>'; };
const _bindPetsTabD = bindPetsTab;
bindPetsTab = function () {
  _bindPetsTabD();
  document.querySelectorAll('[data-peq]').forEach(btn => {
    const p = G.pets.find(x => x.u === btn.dataset.peq), card = btn.closest('.pet-card'); if (!p || !card || card.querySelector('.pet-lv')) return;
    const d = petDef(p.id), abs = []; for (let k = 2; k <= d.r; k++) abs.push(ABIL_TXT[PET_ABIL[k]]);
    card.querySelector('b').insertAdjacentHTML('beforeend', ` <em class="pet-lv">Lv ${petLevel(p)}</em>`);
    if (abs.length) card.querySelector('small').insertAdjacentHTML('afterend', `<small class="pet-ab">${abs.join('<br>')}</small>`);
  });
};
// carry pet XP and story progress in save codes
const _hubFromSaveD = hubFromSave;
hubFromSave = function (g, merge) {
  _hubFromSaveD(g, merge);
  if (Array.isArray(g.pets)) for (const q of g.pets) { const p = G.pets.find(x => x.u === q.u); if (p && Number.isFinite(+q.xp)) p.xp = merge ? Math.max(p.xp || 0, +q.xp) : +q.xp; }
  G.story = merge ? Math.max(G.story | 0, g.story | 0) : clamp(g.story | 0, 0, STORY.length);
  saveGame();
};
Object.assign(window.__AETH, { STORY, startStory, editPiece, paintPiece, petLevel, eqAbilities, BOT_LVL, coverSpot, renderHub });
