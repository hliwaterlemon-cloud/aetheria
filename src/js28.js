// ================= LIVING CITY: people who move and react, stores, a bag, favors and reputation =================
// - People by doors, in the spawn plaza and inside buildings now walk around, stop to chat in groups, look at you,
//   wave back, run from gunfire, get knocked over by reckless drivers, cheer when you save the day, and dance with you.
// - Street kiosks (gold squares on the map), store counters and café bars sell food, boosts, gifts and fun items.
//   Items go in your bag (` key, or the BAG button on touch screens).
// - Press F next to anyone to talk: chat, ask for directions, dance together, give gifts, take on a favor.
// - City reputation (top-left) goes up when you help people and down when you hit them with a car. It changes prices
//   and how people treat you. Traffic now stops (and honks) when you stand in the road.
// New features can listen to GAME.on('favor'), GAME.on('buy') and GAME.on('rep').

G.rep = Number.isFinite(+G.rep) ? clamp(+G.rep, 0, 100) : 50;
G.bag = isObj(G.bag) ? G.bag : {};
G.favor = isObj(G.favor) && G.favor.kind ? G.favor : null;
G.favorsDone = G.favorsDone | 0;

const LC = { list: [], meshes: null, kiosks: [], kpool: [], bubs: [], dir: null, buff: { speed: 0, xp: 0, fuel: 0 }, t: 0, greetCd: 0, near: null, talkW: null, store: null,
  repMsgT: -9, danceRepT: 0, killRepT: 0, fwRepT: 0, honkT: 0, hudT: 0, promptT: 0, marks: null, CAP: 420 };

// ---------------- items ----------------
const LC_ITEMS = [
  { id: 'snack', n: 'Noodle Box', cat: 'Food', cr: 60, col: '#ffb347', d: 'Heals 40 health.', at: 'kc', use: () => lcHeal(40) },
  { id: 'cake', n: 'Cake Slice', cat: 'Food', cr: 80, col: '#ff9ad8', d: 'Heals 25 health. Also a sweet gift (+4 reputation).', at: 'kc', gift: 4, use: () => lcHeal(25) },
  { id: 'coffee', n: 'Coffee', cat: 'Food', cr: 45, col: '#c08a5a', d: '+15% XP for 2 minutes. Also a nice gift (+3 reputation).', at: 'kc', gift: 3, use: () => { LC.buff.xp = 120; return 'XP +15% for 2 minutes'; } },
  { id: 'medkit', n: 'Med Kit', cat: 'Food', cr: 220, col: '#ff5a76', d: 'Heals you to full.', at: 'k', use: () => lcHeal(9999) },
  { id: 'soda', n: 'Turbo Soda', cat: 'Boosts', cr: 140, col: '#7dff8a', d: 'Run 75% faster for 45 seconds.', at: 'kc', use: () => { LC.buff.speed = 45; return 'Running 75% faster for 45 s'; } },
  { id: 'fuel', n: 'Jet Fuel Cell', cat: 'Boosts', cr: 110, col: '#5ee7ff', d: 'Fills your jetpack and doubles refuelling for 60 seconds.', at: 'k', use: () => { P.fuel = maxFuel(); LC.buff.fuel = 60; return 'Jetpack full · fast refuel for 60 s'; } },
  { id: 'shield', n: 'Shield Charge', cat: 'Boosts', cr: 300, col: '#9fd8ff', d: 'Your Aegis shield (Q) is ready again right away.', at: 'k', use: () => { if (!(P.shieldCd > 0)) return '!Your shield is already ready'; P.shieldCd = 0; return 'Shield ready'; } },
  { id: 'flowers', n: 'Flowers', cat: 'Gifts', cr: 90, col: '#ff7ab0', d: 'Give them to someone (talk with F). +5 reputation.', at: 'k', gift: 5 },
  { id: 'gift', n: 'Gift Box', cat: 'Gifts', cr: 320, col: '#ffd36b', d: 'A big present. +12 reputation, and people who like you sometimes tip you back.', at: 'k', gift: 12 },
  { id: 'treat', n: 'Pet Treat', cat: 'Fun', cr: 200, col: '#c9b8a8', d: '+400 XP for each equipped pet.', at: 'k', use: () => lcTreat() },
  { id: 'fireworks', n: 'Fireworks', cat: 'Fun', cr: 180, col: '#ff8a3d', d: 'Launch a firework show where you stand. People nearby cheer.', at: 'k', use: () => lcFireworks() },
  { id: 'confetti', n: 'Confetti Popper', cat: 'Fun', cr: 35, col: '#b48cff', d: 'Pop! Everyone close by cheers.', at: 'kc', use: () => lcConfetti() },
];
const lcItem = (id) => LC_ITEMS.find(i => i.id === id);
const lcHas = (id) => (G.bag[id] | 0) > 0;
function lcHeal(n) { if (P.hp >= maxHp() - 0.5) return '!You are already at full health'; const b = P.hp; P.hp = Math.min(maxHp(), P.hp + n); return `+${Math.round(P.hp - b)} health`; }
function lcTreat() {
  if (!G.petEq.length) return '!Equip a pet in the Hub (O) first';
  const lv = [];
  for (const u of G.petEq) { const p = G.pets.find(q => q.u === u); if (!p) continue; const b = petLevel(p); p.xp = (p.xp || 0) + 400; if (petLevel(p) > b) lv.push(`${petDef(p.id).n} reached level ${petLevel(p)}`); }
  return lv.length ? lv.join(' · ') : 'Your pets loved it (+400 XP each)';
}
function lcFireworks() {
  if (IN.active) return '!Fireworks need open sky. Go outside first';
  if (P.mode !== 'foot') return '!Get out of the vehicle first';
  const p = P.pos.clone(), cols = [COL.gold, COL.cyan, COL.red, new THREE.Color(0.6, 3, 1), new THREE.Color(2.6, 0.8, 2.8), COL.white];
  for (let i = 0; i < 8; i++) setTimeout(() => {
    const q = p.clone().add(new THREE.Vector3(mr(-14, 14), mr(28, 50), mr(-14, 14)));
    for (let k = 1; k < 8; k++) emit(p.clone().lerp(q, k / 8), 2, COL.spark, 1.5, 0.6, 0.7, 0);
    emit(q, 110, cols[i % cols.length], 17, 1.6, 2.4, -4); emit(q, 30, COL.white, 9, 0.9, 1.2, -2);
    if (SND.ready) AU.boom(0.3, q.distanceTo(camera.position));
  }, 250 + i * 420);
  lcCrowd(p, 70, 'cheer', ['Woooo!', 'Beautiful!', 'Again! Again!', 'Best show ever!']);
  if (LC.t > LC.fwRepT && lcNearCount(p, 70) > 2) { LC.fwRepT = LC.t + 90; setTimeout(() => lcRep(3, 'Firework show'), 1500); }
  if (G.favor && G.favor.kind === 'fireworks') { const w = lcFavorWalker(); if (w && Math.hypot(w.x - p.x, w.z - p.z) < 30) setTimeout(() => lcCompleteFavor(w), 3000); }
  return 'Fireworks launched!';
}
function lcConfetti() {
  const p = (IN.active ? P.pos : curPos()).clone().setY((IN.active ? P.pos.y : curPos().y) + 1.6);
  for (const c of [COL.gold, COL.cyan, COL.red, new THREE.Color(0.6, 3, 1)]) emit(p, 25, c, 7, 1.3, 0.5, 6);
  if (SND.ready) AU.noise(0.18, 0.25, 3500, 'highpass');
  lcCrowd(p, 16, 'cheer', ['Yay!', 'Party!', 'Woo!']);
  return 'Pop!';
}
const lcDisc = () => clamp((G.rep - 50) / 50 * 0.15, -0.15, 0.15);
const lcPrice = (it) => Math.max(1, Math.round(it.cr * (1 - lcDisc())));

// ---------------- reputation ----------------
const LC_TIERS = [[0, 'Menace', '#ff5a76'], [15, 'Shady', '#ff8a3d'], [35, 'Neutral', '#c9d2dc'], [60, 'Liked', '#7dff8a'], [80, 'City Hero', '#ffd36b']];
function lcTier(r = G.rep) { let t = LC_TIERS[0]; for (const x of LC_TIERS) if (r >= x[0]) t = x; return { n: t[1], col: t[2] }; }
function lcRep(d, why) {
  if (AR.cur || RY.on) return;
  const before = lcTier().n; G.rep = clamp(G.rep + d, 0, 100); const after = lcTier();
  if (after.n !== before) { toast(`City reputation is now ${after.n.toUpperCase()}${d > 0 ? ' · better prices and friendlier people' : ' · people trust you less'}`, d > 0 ? 'gold' : 'red'); if (d > 0) AU.chime(660, 990); }
  else if (why && LC.t - LC.repMsgT > 1.5) { LC.repMsgT = LC.t; toast(`${d > 0 ? '+' : ''}${Math.round(d * 10) / 10} reputation · ${why}`, d > 0 ? '' : 'red'); }
  GAME.emit('rep', { rep: G.rep, d });
}

// ---------------- the people ----------------
const LC_NAMES = ['Mara', 'Theo', 'Ines', 'Kofi', 'Lena', 'Ravi', 'Yuki', 'Omar', 'Sofia', 'Jonah', 'Priya', 'Mateo', 'Ada', 'Felix', 'Noor', 'Kai', 'Elena', 'Sam', 'Iris', 'Leo', 'Zara', 'Hugo', 'Mina', 'Ezra', 'Talia', 'Dev', 'Rosa', 'Niko', 'Amara', 'Ben', 'Lucia', 'Arjun', 'Hana', 'Milo'];
const LC_JOBS = ['barista', 'engineer', 'student', 'drone pilot', 'nurse', 'artist', 'courier', 'chef', 'teacher', 'architect', 'musician', 'coder', 'tourist', 'mechanic', 'scientist', 'shop owner', 'skater', 'reporter'];
function lcWalker(x, z, o = {}) {
  return Object.assign({ x, z, yaw: Math.random() * TAU, tx: x, tz: z, ox: x, oz: z, rad: 16, st: 'idle', t: mr(1, 6), spd: mr(1.05, 1.5), chk: 0,
    col: SHIRTS[Math.floor(Math.random() * SHIRTS.length)], name: mpick(LC_NAMES), job: mpick(LC_JOBS), inside: false, greetT: 0, chatted: false, gifted: 0, danced: false,
    offer: null, pinned: false, hop: Math.random() * TAU, fx: 0, fz: 0 }, o);
}
const lcFree = (x, z) => !pointInCols(x, 0.9, z, 0.3);
function lcClear(x0, z0, x1, z1) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.2); for (let i = 1; i <= n; i++) { const f = i / n; if (!lcFree(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f)) return false; } return true; }
function lcTarget(w) {
  for (let i = 0; i < 8; i++) {
    let tx, tz;
    if (w.inside) { tx = IN.O.x + mr(-IN.W / 2 + 1.5, IN.W / 2 - 1.5); tz = IN.O.z + mr(-IN.D / 2 + 1.5, IN.D / 2 - 2.5); }
    else { const a = Math.random() * TAU, r = mr(3, w.rad); tx = w.ox + Math.cos(a) * r; tz = w.oz + Math.sin(a) * r; if (Math.abs(tx) > LAND - 6 || Math.abs(tz) > LAND - 6) continue; }
    if (!lcFree(tx, tz) || !lcClear(w.x, w.z, tx, tz)) continue;
    w.tx = tx; w.tz = tz; w.st = 'walk'; w.chk = 0; return true;
  }
  w.st = 'idle'; w.t = mr(2, 5); return false;
}
const lcCap = () => (Q.peds | 0) <= 250 ? 150 : (Q.peds | 0) <= 600 ? 230 : 330;
function lcSpawnOut(cx, cz) {
  const keep = LC.list.filter(w => w.inside || w.pinned), cap = lcCap() + keep.length;
  LC.list = keep;
  const add = (w) => { if (LC.list.length >= cap) return null; LC.list.push(w); return w; };
  const near = DOORS.filter(d => Math.abs(d.x - cx) < 300 && Math.abs(d.z - cz) < 300).sort((a, b) => ((a.x - cx) ** 2 + (a.z - cz) ** 2) - ((b.x - cx) ** 2 + (b.z - cz) ** 2)).slice(0, 70);
  // kiosks first (each has a vendor), then the plaza crowd, then groups by doors
  lcPlaceKiosks(cx, cz);
  for (const k of LC.kpool) if (k.visible && k.userData.k) { const K = k.userData.k; add(lcWalker(K.x - Math.sin(K.ry) * 0.55, K.z - Math.cos(K.ry) * 0.55, { st: 'vendor', yaw: K.ry, ry0: K.ry, job: 'vendor', rad: 0, kiosk: K })); }
  const sp = spawnPoint();
  if (Math.hypot(sp.x - cx, sp.z - cz) < 400) for (let i = 0; i < 60; i++) { const a = Math.random() * TAU, r = 6 + Math.random() * 34; const px = sp.x + Math.cos(a) * r, pz = sp.z + Math.sin(a) * r; if (lcFree(px, pz)) add(lcWalker(px, pz, { ox: sp.x, oz: sp.z, rad: 38, t: mr(0, 5), st: Math.random() < 0.5 ? 'idle' : 'walk' })); }
  for (const d of near) {
    if (Math.random() < 0.3) continue;
    const tx = Math.cos(d.ry), tz = -Math.sin(d.ry);
    const gx = d.x + d.nx * (3 + Math.random() * 3) + tx * (Math.random() - 0.5) * 6, gz = d.z + d.nz * (3 + Math.random() * 3) + tz * (Math.random() - 0.5) * 6;
    if (!lcFree(gx, gz)) continue;
    const g = 2 + Math.floor(Math.random() * 3), t = mr(4, 20);
    for (let i = 0; i < g; i++) { const a = i / g * TAU + Math.random() * 0.5; const px = gx + Math.cos(a) * 0.8, pz = gz + Math.sin(a) * 0.8; if (lcFree(px, pz)) add(lcWalker(px, pz, { st: 'talk', t: t + mr(0, 8), yaw: Math.atan2(gx - px, gz - pz), rad: 26, gx, gz })); }
    if (Math.random() < 0.55) { const px = d.x + d.nx * 6, pz = d.z + d.nz * 6; if (lcFree(px, pz)) add(lcWalker(px, pz, { rad: 32, t: mr(0, 3) })); }
  }
  for (const w of LC.list) if (w.st === 'walk' && !w.inside) lcTarget(w);
  // favors: the person you promised to help stays; otherwise a few people have something to ask
  if (G.favor) {
    if (!LC.list.some(w => w.pinned && w.name === G.favor.who) && Math.hypot(G.favor.x - cx, G.favor.z - cz) < 400) {
      LC.list.push(lcWalker(G.favor.x, G.favor.z, { name: G.favor.who, job: G.favor.job || 'citizen', col: G.favor.col || '#e0b84a', offer: G.favor, pinned: true, rad: 6, ox: G.favor.x, oz: G.favor.z }));
    }
  } else {
    const pool = LC.list.filter(w => !w.inside && w.st !== 'vendor');
    for (let i = 0; i < 3 && pool.length; i++) { const w = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; w.offer = lcGenFavor(); }
  }
}

// ---------------- favors ----------------
function lcGenFavor() {
  const r = Math.random();
  if (r < 0.5) { const it = lcItem(mpick(['coffee', 'flowers', 'snack', 'cake', 'soda', 'medkit'])); return { kind: 'fetch', item: it.id, reward: it.cr * 2 + 220, text: mpick(['Could you bring me a {i}? I can\'t leave right now.', 'I\'d pay well for a {i}. The street kiosks sell them.', 'My friend needs a {i}. Could you grab one for me?']).replace('{i}', it.n) }; }
  if (r < 0.7) { const dance = unlocked('emote', 3, { lvl: 3 }); return { kind: 'emote', emote: dance ? 3 : 2, reward: 260, text: dance ? 'I bet you can\'t dance. Prove me wrong: dance right here (press 7).' : 'I need cheering up. Give me your best cheer (press 6)!' }; }
  if (r < 0.85) return { kind: 'fireworks', reward: 520, text: 'It\'s my birthday! Could you set off some fireworks near me? Street kiosks sell them.' };
  return { kind: 'drone', reward: 650, text: 'A rogue drone keeps buzzing my balcony. Take one down anywhere in the city, then come and tell me.' };
}
function lcFavorWalker() { return G.favor ? LC.list.find(w => w.pinned && w.name === G.favor.who) : null; }
function lcFavorStatus() {
  const f = G.favor; if (!f) return '';
  if (f.kind === 'fetch') return lcHas(f.item) ? `Bring the ${lcItem(f.item).n} to ${f.who}` : `Buy a ${lcItem(f.item).n} for ${f.who}`;
  if (f.kind === 'emote') return `${EMOTES.find(e => e.id === f.emote).name} next to ${f.who} (press ${keyName(EMOTES.find(e => e.id === f.emote).key)})`;
  if (f.kind === 'fireworks') return lcHas('fireworks') ? `Launch fireworks next to ${f.who} (open your bag with \`)` : `Buy fireworks, then launch them next to ${f.who}`;
  if (f.kind === 'drone') return f.ready ? `Tell ${f.who} the drone is down` : 'Destroy any drone in the city';
  return '';
}
function lcAcceptFavor(w) {
  if (G.favor) { toast(`You already promised to help ${G.favor.who}`, 'red'); return; }
  G.favor = Object.assign({}, w.offer, { who: w.name, job: w.job, col: w.col, x: w.x, z: w.z }); w.offer = G.favor; w.pinned = true; w.rad = 6; w.ox = w.x; w.oz = w.z;
  for (const o of LC.list) if (o !== w && o.offer && !o.pinned) o.offer = null;
  toast(`Favor accepted: ${lcFavorStatus()}`, 'gold'); AU.chime(700, 1050); saveGame();
}
function lcCompleteFavor(w) {
  const f = G.favor; if (!f || !w || w.name !== f.who) return;
  if (f.kind === 'fetch') { if (!lcHas(f.item)) return; G.bag[f.item]--; }
  G.favor = null; w.offer = null; w.pinned = false; w.rad = 16; G.favorsDone++;
  earn(f.reward, `Favor for ${w.name}`); lcRep(5, `Helped ${w.name}`);
  w.st = 'cheer'; w.t = 3; lcSay(w, mpick(['You\'re the best!', 'Thank you so much!', 'I\'ll tell everyone about you!', 'The city needs more pilots like you.']));
  AU.chime(880, 1320); setTimeout(() => AU.chime(1320, 1760), 160);
  GAME.emit('favor', { who: w.name, kind: f.kind, reward: f.reward }); saveGame();
  if (LC.talkW === w) lcRenderTalk(`*${w.name} gives you ${f.reward.toLocaleString()} CR and a huge smile. Favor complete!`);
}

// ---------------- speech bubbles ----------------
function lcSay(w, text, ttl = 3.4) {
  if (!LC.bubs.length || w.inside !== IN.active) return;
  let b = LC.bubs.find(q => q.w === w) || LC.bubs.find(q => q.t <= 0) || LC.bubs.reduce((a, q) => q.t < a.t ? q : a);
  b.w = w; b.t = ttl; b.el.textContent = text;
}
const _lcV = new THREE.Vector3();
function lcBubbles(dt) {
  for (const b of LC.bubs) {
    if (b.t > 0) b.t -= dt;
    const w = b.w; let show = b.t > 0 && w && w.inside === IN.active && !paused;
    if (show) {
      _lcV.set(w.x, 2.25, w.z); const d = _lcV.distanceTo(camera.position);
      _lcV.project(camera); show = d < 55 && _lcV.z < 1 && Math.abs(_lcV.x) < 1.1 && Math.abs(_lcV.y) < 1.1;
      if (show) { b.el.style.transform = `translate(${(_lcV.x * 0.5 + 0.5) * innerWidth}px,${(-_lcV.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-100%) scale(${clamp(1.25 - d / 60, 0.6, 1.1)})`; b.el.style.opacity = Math.min(1, b.t * 3); }
    }
    b.el.classList.toggle('on', show);
  }
}
function lcGreetLine(w) {
  const L = [];
  if (G.rep < 15) return mpick(['Stay away from me!', 'You\'re the one who drives on the sidewalk!', 'Somebody call security!']);
  if (G.rep < 35) L.push('I\'ve heard about you. Behave.', 'Watch where you drive, okay?');
  if (G.rep >= 80) L.push('It\'s the City Hero! Can I get a selfie?', 'Everyone\'s talking about you!', 'Thank you for keeping us safe!');
  else if (G.rep >= 60) L.push('Hey, I know you! You helped my neighbor.', 'Good to see you, Pilot!');
  L.push('Hi!', 'Hello there.', 'Nice suit.', 'Morning!', `Hey, ${rankName().toLowerCase()}!`);
  if (W.hour >= 21 || W.hour < 5) L.push('Out late, huh?', 'The city looks amazing at night.');
  if (W.target === 'rain' || W.target === 'storm') L.push('This rain never stops.', 'Forgot my umbrella again.');
  const pet = G.petEq.length && G.pets.find(p => p.u === G.petEq[0]); if (pet && P.mode === 'foot') L.push(`Is that ${petDef(pet.id).n}? So cute!`, `Aww, can I pet ${petDef(pet.id).n}?`);
  if (w.offer && !w.pinned) L.push('Excuse me, could you help me with something?');
  if (w.pinned) L.push('Any luck with that favor?');
  return mpick(L);
}
const LC_TIPS = ['Golden drones show up now and then. Catch one and you\'re rich.', 'Street kiosks sell Turbo Soda. You\'ll run like the wind.', 'If you stand in the road, the cars stop for you. Please don\'t.',
  'The grav lifts by the towers shoot you straight up.', 'My cousin builds race courses. She says the Delete key throws them away.', 'Sky Royale starts whenever you press Y. I\'m too scared to try.',
  'People say a café coffee makes you learn faster.', 'Pet treats from the kiosks level your pets up.', 'The Field Guide (U) explains everything. I read it twice.', 'Did you know you can buy a home and decorate it?',
  'Drones attack the city sometimes. We all cheer when someone shoots them down.', 'Hover jets are faster, but I get airsick.', 'If you dance near people, they dance too. Try 7.', 'Be nice to people and the shops give you discounts.'];
function lcMood(w) { return G.rep < 15 ? 'Scared of you' : G.rep < 35 ? 'Wary' : G.rep >= 80 ? 'Starstruck' : G.rep >= 60 ? 'Friendly' : 'Curious'; }

// ---------------- talking ----------------
function lcOpenTalk(w) {
  if (G.rep < 15 && !w.pinned && w.st !== 'vendor') { w.st = 'flee'; const d = Math.hypot(w.x - P.pos.x, w.z - P.pos.z) || 1; w.fx = (w.x - P.pos.x) / d; w.fz = (w.z - P.pos.z) / d; w.t = 4; lcSay(w, 'Leave me alone!'); toast('People are scared of you. Help citizens and give gifts to win them back.', 'red'); return; }
  LC.talkW = w; if (w.st !== 'vendor') { w.st = 'greet'; w.t = 999; }
  openPanel('talk'); lcRenderTalk(lcGreetLine(w));
}
function lcRenderTalk(line) {
  const w = LC.talkW; if (!w) return;
  const f = G.favor, mine = f && w.pinned && w.name === f.who;
  const gifts = LC_ITEMS.filter(i => i.gift && lcHas(i.id));
  let fav = '';
  if (mine) {
    const ready = f.kind === 'fetch' ? lcHas(f.item) : f.kind === 'drone' ? f.ready : false;
    fav = `<div class="tkFav"><b>YOUR FAVOR</b><span>${escH(f.text)}</span><small>${escH(lcFavorStatus())} · reward ${f.reward.toLocaleString()} CR + 5 reputation</small>
      <div>${ready ? `<button class="btn" data-tk="deliver">${f.kind === 'fetch' ? `HAND OVER ${lcItem(f.item).n.toUpperCase()}` : 'TELL THEM IT\'S DONE'}</button>` : ''}<button class="btn ghost" data-tk="drop">GIVE UP</button></div></div>`;
  } else if (w.offer) {
    fav = `<div class="tkFav"><b>FAVOR</b><span>${escH(w.offer.text)}</span><small>Reward ${w.offer.reward.toLocaleString()} CR + 5 reputation</small><div><button class="btn" data-tk="accept">I'LL DO IT</button></div></div>`;
  }
  const vendor = w.st === 'vendor';
  $('talkBody').innerHTML = `<div class="tkHead"><div class="tkAv" style="--c:${w.col}"><i></i></div><div><h2>${escH(w.name)}</h2><small>${escH(w.job)} · ${lcMood(w)}</small></div>
    <div class="tkRep" style="color:${lcTier().col}">REPUTATION ${Math.round(G.rep)} · ${lcTier().n.toUpperCase()}</div></div>
    <div class="tkLine${line[0] === '*' ? ' nar' : ''}">${line[0] === '*' ? escH(line.slice(1)) : `"${escH(line)}"`}</div>${fav}
    <div class="tkBtns">${vendor ? '<button class="btn" data-tk="shop">SHOP HERE</button>' : ''}<button class="btn ghost" data-tk="chat">CHAT</button><button class="btn ghost" data-tk="dir">WHERE'S THE NEAREST STORE?</button>
    ${vendor ? '' : '<button class="btn ghost" data-tk="dance">DANCE TOGETHER</button>'}
    ${gifts.map(i => `<button class="btn ghost" data-tk="give" data-it="${i.id}">GIVE ${i.n.toUpperCase()} (${G.bag[i.id]})</button>`).join('')}
    <button class="btn ghost" data-tk="bye">BYE</button></div>
    ${!gifts.length && !vendor ? '<small class="tkHint">Tip: buy Flowers, Cake, Coffee or a Gift Box at a store to give people presents.</small>' : ''}`;
}
function lcTalkAct(a, itId) {
  const w = LC.talkW; if (!w) return;
  if (a === 'bye') { closePanel('talk'); return; }
  if (a === 'shop') { const K = w.kiosk; closePanel('talk'); lcOpenStore({ kind: 'kiosk', name: K ? K.name : 'Street Kiosk' }); return; }
  if (a === 'chat') { let line = mpick(LC_TIPS); if (!w.chatted) { w.chatted = true; G.talked = (G.talked | 0) + 1; lcRep(0.5, 'Friendly chat'); } lcRenderTalk(line); return; }
  if (a === 'dir') {
    const k = lcNearestKiosk(); if (!k) { lcRenderTalk('Hmm, I don\'t know any stores around here.'); return; }
    const c = curPos(), dx = k.x - c.x, dz = k.z - c.z, dist = Math.round(Math.hypot(dx, dz));
    const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
    const di = dirs[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8];
    LC.dir = { x: k.x, z: k.z, t: 180 };
    lcRenderTalk(dist < 15 ? 'It\'s right here! You\'re standing next to it.' : `There's a kiosk about ${dist} m ${di} of here. I've marked it on your map with a gold ring.`); return;
  }
  if (a === 'dance') {
    const e = EMOTES.find(q => q.id === 3), ok = unlocked('emote', 3, e.req);
    closePanel('talk'); playEmote(ok ? e : EMOTES[1]);
    if (!w.danced) { w.danced = true; lcRep(1, `Danced with ${w.name}`); } return;
  }
  if (a === 'give') {
    const it = lcItem(itId); if (!it || !lcHas(it.id)) return;
    if (G.favor && w.pinned && w.name === G.favor.who && G.favor.kind === 'fetch' && G.favor.item === it.id) { lcCompleteFavor(w); return; }
    G.bag[it.id]--; w.gifted++;
    const gain = it.gift / w.gifted; lcRep(gain, `Gave ${w.name} ${it.n}`);
    let line = mpick(['For me? Thank you!', 'That\'s so kind!', 'You made my day!', 'Wow, thanks!']);
    if (G.rep >= 60 && it.gift >= 5 && Math.random() < 0.4) { const tip = Math.round(it.cr * mr(0.6, 1.6)); earn(tip, `Tip from ${w.name}`, '', false); line += ` Here, take ${tip} CR. I insist!`; }
    w.st = 'cheer'; w.t = 2.5; AU.chime(990, 1480); saveGame(); lcRenderTalk(line); w.st = 'greet'; w.t = 999; return;
  }
  if (a === 'accept') { lcAcceptFavor(w); lcRenderTalk('Thank you! I\'ll wait right here.'); return; }
  if (a === 'deliver') { lcCompleteFavor(w); return; }
  if (a === 'drop') { G.favor = null; w.offer = null; w.pinned = false; lcRep(-1, 'Gave up a favor'); saveGame(); lcRenderTalk('Oh. Okay, never mind then.'); }
}

// ---------------- stores and the bag ----------------
function lcOpenStore(s) { LC.store = s; openPanel('store'); lcRenderStore(); }
function lcRenderStore(msg) {
  const s = LC.store || { kind: 'bag' }, bag = s.kind === 'bag';
  const sells = (it) => !bag && (s.kind !== 'cafe' || it.at.includes('c'));
  const list = LC_ITEMS.filter(it => bag ? lcHas(it.id) : sells(it));
  const tier = lcTier(), disc = Math.round(lcDisc() * 100);
  $('stTitle').textContent = bag ? 'YOUR BAG' : s.name.toUpperCase();
  const nk = lcNearestKiosk(), c = curPos();
  $('stSub').innerHTML = bag ? `Buy more at street kiosks (gold squares on the map), store counters and café bars${nk ? ` · nearest about ${Math.round(Math.hypot(nk.x - c.x, nk.z - c.z))} m away` : ''}.`
    : `${s.kind === 'cafe' ? 'Café menu' : 'Everything the city sells'} · you have <b>${Math.round(G.credits).toLocaleString()} CR</b>`;
  $('stRep').innerHTML = `<span style="color:${tier.col}">REPUTATION ${Math.round(G.rep)} · ${tier.n.toUpperCase()}</span><small>${disc > 0 ? `${disc}% discount for being liked` : disc < 0 ? `${-disc}% surcharge: people don't trust you` : 'Normal prices'}</small>`;
  let h = msg ? `<div class="stMsg">${msg}</div>` : '';
  if (!list.length) h += `<div class="stEmpty">Your bag is empty. Talk to a kiosk vendor or walk up to a store counter and press F.</div>`;
  for (const cat of ['Food', 'Boosts', 'Gifts', 'Fun']) {
    const its = list.filter(i => i.cat === cat); if (!its.length) continue;
    h += `<h3>${cat.toUpperCase()}</h3><div class="stGrid">` + its.map(it => {
      const pr = lcPrice(it), n = G.bag[it.id] | 0;
      return `<div class="stItem" style="--c:${it.col}"><div class="stIc"><i></i></div><div class="stTx"><b>${it.n}</b><small>${it.d}</small><span>${n ? `In bag: ${n}` : ''}${it.gift ? `${n ? ' · ' : ''}Gift` : ''}</span></div>
        <div class="stBtns">${bag ? '' : `<button class="btn" data-st="buy" data-it="${it.id}" ${G.credits < pr ? 'disabled' : ''}>${pr !== it.cr ? `<s>${it.cr}</s> ` : ''}${pr} CR</button>`}${it.use && n ? `<button class="btn ghost" data-st="use" data-it="${it.id}">USE</button>` : ''}</div></div>`;
    }).join('') + '</div>';
  }
  $('stBody').innerHTML = h;
}
function lcBuy(id) {
  const it = lcItem(id); if (!it) return false; const pr = lcPrice(it);
  if (G.credits < pr) { lcRenderStore(`<span style="color:var(--r)">Not enough credits for ${it.n}.</span>`); return false; }
  G.credits -= pr; G.bag[id] = (G.bag[id] | 0) + 1; AU.chime(990, 1320); saveGame(); GAME.emit('buy', { id, price: pr });
  lcRenderStore(`Bought ${it.n} for ${pr} CR.${G.favor && G.favor.kind === 'fetch' && G.favor.item === id ? ` Take it to ${G.favor.who}!` : ''}`); return true;
}
function lcUse(id) {
  const it = lcItem(id); if (!it || !it.use || !lcHas(id)) return false;
  const r = it.use(); if (typeof r === 'string' && r[0] === '!') { lcRenderStore(`<span style="color:var(--r)">${r.slice(1)}</span>`); return false; }
  G.bag[id]--; saveGame(); toast(`${it.n}: ${r}`, 'gold');
  if (id === 'fireworks' || id === 'confetti') closePanel('store'); else lcRenderStore(`${it.n}: ${r}`);
  return true;
}

// ---------------- kiosks ----------------
function lcKioskFree(x, z) { return Math.abs(x) < LAND - 8 && Math.abs(z) < LAND - 8 && [[0, 0], [1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]].every(([a, b]) => !pointInCols(x + a, 1, z + b, 0.3)); }
function lcBuildKiosks() {
  LC.kiosks = [];
  const sp = spawnPoint();
  for (const r of [13, 18, 24]) { let done = false; for (let i = 0; i < 24 && !done; i++) { const a = i / 24 * TAU, x = sp.x + Math.cos(a) * r, z = sp.z + Math.sin(a) * r; if (lcKioskFree(x, z)) { LC.kiosks.push({ x, z, ry: Math.atan2(sp.x - x, sp.z - z), name: 'Plaza Kiosk' }); done = true; } } if (done) break; }
  for (const d of DOORS) {
    if ((d.type !== 'shop' && d.type !== 'cafe') || d.spire || (d.bid * 7 + 3) % 3) continue;
    const tx = Math.cos(d.ry), tz = -Math.sin(d.ry);
    for (const off of [5, -5, 8, -8]) { const x = d.x + d.nx * 4.5 + tx * off, z = d.z + d.nz * 4.5 + tz * off; if (lcKioskFree(x, z)) { LC.kiosks.push({ x, z, ry: Math.atan2(d.nx, d.nz), name: `${d.name} Kiosk` }); break; } }
  }
}
function lcNearestKiosk() { const c = curPos(); let best = null, bd = 1e12; for (const k of LC.kiosks) { const d = (k.x - c.x) ** 2 + (k.z - c.z) ** 2; if (d < bd) { bd = d; best = k; } } return best; }
function lcKioskMesh() {
  if (!LC.kmat) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 16; const x = cv.getContext('2d');
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f4f1e8' : '#ffb21f'; x.fillRect(i * 16, 0, 16, 16); }
    const stripe = new THREE.CanvasTexture(cv); stripe.colorSpace = THREE.SRGBColorSpace;
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 64; const y = sc.getContext('2d');
    y.fillStyle = '#071622'; y.fillRect(0, 0, 256, 64); y.strokeStyle = '#ffd36b'; y.lineWidth = 4; y.strokeRect(3, 3, 250, 58);
    y.fillStyle = '#ffd36b'; y.font = '900 38px Orbitron, Arial'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillText('STORE', 128, 34);
    const sign = new THREE.CanvasTexture(sc); sign.colorSpace = THREE.SRGBColorSpace;
    LC.kmat = { body: new THREE.MeshStandardMaterial({ color: 0x1f3a4a, roughness: 0.5, metalness: 0.3 }), top: new THREE.MeshStandardMaterial({ color: 0xdfe4e8, roughness: 0.3, metalness: 0.2 }),
      post: new THREE.MeshStandardMaterial({ color: 0x8a929c, roughness: 0.4, metalness: 0.7 }), awn: new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.8 }),
      sign: new THREE.MeshBasicMaterial({ map: sign, toneMapped: false, side: THREE.DoubleSide }), goods: [0xff5a76, 0x7dff8a, 0x5ee7ff, 0xffd36b, 0xff8ad8].map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, roughness: 0.4 })) };
  }
  const M = LC.kmat, g = new THREE.Group(), box = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  box(2.8, 1.05, 0.9, 0, 0.525, 0.3, M.body); box(3.0, 0.08, 1.15, 0, 1.09, 0.32, M.top); box(2.8, 2.3, 0.14, 0, 1.15, -0.95, M.body);
  for (let i = 0; i < 3; i++) box(2.6, 0.05, 0.35, 0, 1.0 + i * 0.5, -0.75, M.top);
  for (let i = 0; i < 10; i++) box(0.22, 0.26, 0.22, -1.1 + (i % 5) * 0.55, 1.18 + Math.floor(i / 5) * 0.5, -0.74, M.goods[i % 5]);
  for (const [x, z] of [[-1.45, 0.78], [1.45, 0.78], [-1.45, -0.95], [1.45, -0.95]]) box(0.09, 2.75, 0.09, x, 1.375, z, M.post);
  const aw = box(3.4, 0.1, 2.3, 0, 2.8, -0.05, M.awn); aw.rotation.x = 0.13;
  const s = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.58), M.sign); s.position.set(0, 3.25, 0.55); g.add(s);
  for (let i = 0; i < 3; i++) box(0.3, 0.3, 0.3, -0.8 + i * 0.8, 1.28, 0.3, M.goods[(i + 2) % 5]);
  g.visible = false; scene.add(g); return g;
}
function lcPlaceKiosks(cx, cz) {
  if (!LC.kpool.length) return;
  const near = LC.kiosks.map(k => [k, (k.x - cx) ** 2 + (k.z - cz) ** 2]).filter(a => a[1] < 450 * 450).sort((a, b) => a[1] - b[1]).slice(0, LC.kpool.length);
  LC.kpool.forEach((g, i) => { const k = near[i] && near[i][0]; g.visible = !!k; g.userData.k = k || null; if (k) { g.position.set(k.x, 0, k.z); g.rotation.y = k.ry; } });
}

// ---------------- per-frame ----------------
const _lcM = new THREE.Matrix4(), _lcQ = new THREE.Quaternion(), _lcE = new THREE.Euler(), _lcP = new THREE.Vector3(), _lcS = new THREE.Vector3(1, 1, 1), _lcC = new THREE.Color();
function lcStep(w, dt, c, onFoot) {
  const dx = c.x - w.x, dz = c.z - w.z, d = Math.hypot(dx, dz);
  w.t -= dt;
  switch (w.st) {
    case 'idle': if (w.t <= 0) { if (Math.random() < 0.6) lcTarget(w); else w.t = mr(3, 9); } break;
    case 'talk': if (w.t <= 0) { if (Math.random() < 0.4) lcTarget(w); else w.t = mr(5, 14); } else if (w.gx !== undefined) w.yaw = dampAng(w.yaw, Math.atan2(w.gx - w.x, w.gz - w.z), 4, dt); break;
    case 'walk': {
      const ex = w.tx - w.x, ez = w.tz - w.z, el = Math.hypot(ex, ez);
      if (el < 0.35) { w.st = 'idle'; w.t = mr(2, 9); break; }
      const s = Math.min(el, w.spd * dt), nx = w.x + ex / el * s, nz = w.z + ez / el * s;
      if ((w.chk -= dt) <= 0) { w.chk = 0.3; if (!lcFree(nx, nz)) { w.st = 'idle'; w.t = mr(0.5, 2); break; } }
      w.x = nx; w.z = nz; w.yaw = dampAng(w.yaw, Math.atan2(ex, ez), 8, dt); break;
    }
    case 'flee': {
      const s = 4.3 * dt, nx = w.x + w.fx * s, nz = w.z + w.fz * s;
      if (!lcFree(nx, nz) || (!w.inside && (Math.abs(nx) > LAND - 6 || Math.abs(nz) > LAND - 6))) { const t = w.fx; w.fx = -w.fz; w.fz = t; } else { w.x = nx; w.z = nz; }
      w.yaw = dampAng(w.yaw, Math.atan2(w.fx, w.fz), 10, dt);
      if (w.t <= 0) { w.st = 'idle'; w.t = mr(2, 5); if (!w.pinned) { w.ox = w.x; w.oz = w.z; } }
      break;
    }
    case 'greet': w.yaw = dampAng(w.yaw, Math.atan2(dx, dz), 6, dt); if (w.t <= 0) { w.st = 'idle'; w.t = mr(1, 4); } break;
    case 'cheer': case 'dance': if (w.t <= 0) { w.st = 'idle'; w.t = mr(1, 4); } break;
    case 'down': if (w.t <= 0) { w.st = 'flee'; w.t = mr(4, 7); lcSay(w, mpick(['Hey! Watch it!', 'Learn to drive!', 'Ow, my back!'])); } break;
    case 'vendor': w.yaw = dampAng(w.yaw, d < 7 ? Math.atan2(dx, dz) : w.ry0, 3, dt); break;
  }
  if (!onFoot || w.st === 'down' || w.st === 'vendor') return;
  // step out of your way
  if (d < 0.8 && d > 1e-3) { const px = w.x - dx / d * (0.8 - d), pz = w.z - dz / d * (0.8 - d); if (lcFree(px, pz)) { w.x = px; w.z = pz; } }
  // notice you as you pass
  if (d < 4.5 && (w.st === 'idle' || w.st === 'walk' || w.st === 'talk') && LC.t > w.greetT && LC.greetCd <= 0) {
    w.greetT = LC.t + 60; LC.greetCd = 2.2;
    if (G.rep < 15) { w.st = 'flee'; w.fx = -dx / (d || 1); w.fz = -dz / (d || 1); w.t = 4; lcSay(w, lcGreetLine(w)); }
    else if (Math.random() < 0.75) { w.st = 'greet'; w.t = 3; lcSay(w, lcGreetLine(w)); }
  }
}
function lcTick(dt) {
  LC.t += dt; LC.greetCd -= dt;
  const B = LC.buff; for (const k in B) if (B[k] > 0) B[k] = Math.max(0, B[k] - dt);
  if (B.fuel > 0 && P.mode === 'foot' && P.onGround) P.fuel = Math.min(maxFuel(), P.fuel + dt * 1.6);
  const inside = IN.active;
  if (!inside && LC.list.some(w => w.inside)) LC.list = LC.list.filter(w => !w.inside);
  const c = inside ? P.pos : curPos(), onFoot = P.mode === 'foot' && !P.dead && !AR.cur && !RY.on;
  const car = !inside && P.mode === 'car' && P.veh && P.veh.pos.y < 2.5 && Math.abs(P.veh.speed || 0) > 6 ? P.veh : null;
  for (const w of LC.list) {
    if (w.inside !== inside) continue;
    const dx = w.x - c.x, dz = w.z - c.z; if (dx * dx + dz * dz > 260 * 260) continue;
    lcStep(w, dt, c, onFoot);
    if (car && w.st !== 'down' && (w.x - car.pos.x) ** 2 + (w.z - car.pos.z) ** 2 < 3.4) {
      w.st = 'down'; w.t = 3.5; w.yaw = Math.atan2(car.pos.x - w.x, car.pos.z - w.z);
      emit(new THREE.Vector3(w.x, 1, w.z), 10, COL.white, 5, 0.4, 0.8, 6); AU.noise(0.25, 0.3, 500); camS.shake = Math.max(camS.shake, 0.25);
      lcRep(-4, 'Hit a pedestrian'); panicAt(car.pos, 18);
      if (w.pinned && G.favor && w.name === G.favor.who) { G.favor = null; w.offer = null; w.pinned = false; toast(`${w.name} doesn't want your help any more`, 'red'); }
    }
  }
  lcRender(c, inside);
  lcBubbles(dt);
  // kiosks: solid enough to bump into, and F to shop
  if (!inside && P.mode === 'foot') for (const g of LC.kpool) if (g.visible) { const dx = P.pos.x - g.position.x, dz = P.pos.z - g.position.z, d = Math.hypot(dx, dz); if (d < 1.6 && d > 1e-3 && P.pos.y < 2.5) { P.pos.x += dx / d * (1.6 - d); P.pos.z += dz / d * (1.6 - d); } }
  if (LC.dir && Math.hypot(LC.dir.x - c.x, LC.dir.z - c.z) < 8) LC.dir = null; else if (LC.dir && (LC.dir.t -= dt) <= 0) LC.dir = null;
  if ((LC.promptT -= dt) <= 0) { LC.promptT = 0.1; lcPrompt(); }
  if ((LC.hudT -= dt) <= 0) { LC.hudT = 0.25; lcHud(); }
}
function lcRender(c, inside) {
  const M = LC.meshes; if (!M) return;
  const n = { walk: 0, idle: 0, run: 0 }; let fm = 0;
  for (const w of LC.list) {
    if (w.inside !== inside) continue;
    const dx = w.x - c.x, dz = w.z - c.z; if (dx * dx + dz * dz > 190 * 190) continue;
    const key = w.st === 'walk' ? 'walk' : w.st === 'flee' ? 'run' : 'idle', mesh = M[key], i = n[key]++;
    if (i >= LC.CAP) continue;
    if (w.st === 'down') { _lcM.compose(_lcP.set(w.x, 0.15, w.z), _lcQ.setFromEuler(_lcE.set(-Math.PI / 2, w.yaw, 0, 'YXZ')), _lcS); mesh.setMatrixAt(i, _lcM); }
    else {
      let y = 0, yaw = w.yaw;
      if (w.st === 'cheer') y = Math.abs(Math.sin(LC.t * 7 + w.hop)) * 0.35;
      else if (w.st === 'dance') { y = Math.abs(Math.sin(LC.t * 8 + w.hop)) * 0.15; yaw += Math.sin(LC.t * 4 + w.hop) * 0.9; }
      setM(mesh.instanceMatrix.array, i, w.x, y, w.z, yaw, 1);
    }
    mesh.setColorAt(i, _lcC.set(w.col));
    if ((w.offer || w.pinned) && fm < 12) { _lcM.compose(_lcP.set(w.x, 2.4 + Math.sin(LC.t * 3 + w.hop) * 0.1, w.z), _lcQ.setFromEuler(_lcE.set(0, LC.t * 2, 0)), _lcS); M.mark.setMatrixAt(fm++, _lcM); }
  }
  for (const k in n) { const m = M[k]; m.count = Math.min(n[k], LC.CAP); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  M.mark.count = fm; M.mark.instanceMatrix.needsUpdate = true;
}
function lcPrompt() {
  const el = $('lcPrompt'); LC.near = null;
  if (running && !paused && !P.dead && !IN.active && P.mode === 'foot' && !BM.on && !(CB && CB.mode) && $('inPrompt').classList.contains('hidden')) {
    let best = null, bd = 2.6;
    for (const g of LC.kpool) if (g.visible) { const K = g.userData.k, fx = K.x + Math.sin(K.ry) * 1.3, fz = K.z + Math.cos(K.ry) * 1.3, d = Math.hypot(fx - P.pos.x, fz - P.pos.z); if (d < bd) { bd = d; best = { label: `Shop at ${K.name}`, act: () => lcOpenStore({ kind: 'kiosk', name: K.name }) }; } }
    for (const w of LC.list) if (!w.inside && w.st !== 'down' && w.st !== 'vendor') { const d = Math.hypot(w.x - P.pos.x, w.z - P.pos.z); if (d < Math.min(bd, 2.4)) { bd = d; best = { label: `Talk to ${w.name} <small>${w.job}${w.pinned ? ' · YOUR FAVOR' : w.offer ? ' · needs a favor' : ''}</small>`, act: () => lcOpenTalk(w) }; } }
    LC.near = best;
  }
  if (LC.near) { el.innerHTML = `<b>F</b>${LC.near.label}`; el.classList.remove('hidden'); } else el.classList.add('hidden');
}
function lcHud() {
  const t = lcTier(), r = $('lcRep'), f = $('lcFav'); if (!r) return;
  r.innerHTML = `<span>REP</span><i><u style="width:${G.rep}%;background:${t.col}"></u></i><b style="color:${t.col}">${t.n.toUpperCase()}</b>`;
  const buffs = [LC.buff.speed > 0 ? `SODA ${Math.ceil(LC.buff.speed)}s` : '', LC.buff.xp > 0 ? `COFFEE ${Math.ceil(LC.buff.xp)}s` : '', LC.buff.fuel > 0 ? `FUEL ${Math.ceil(LC.buff.fuel)}s` : ''].filter(Boolean);
  const fs = lcFavorStatus();
  f.innerHTML = (fs ? `<span class="lcF">FAVOR</span> ${escH(fs)}` : '') + (buffs.length ? `<div class="lcB">${buffs.join(' · ')}</div>` : '');
  f.classList.toggle('hidden', !fs && !buffs.length);
}
function lcNearCount(p, r) { let n = 0; for (const w of LC.list) if (w.inside === IN.active && (w.x - p.x) ** 2 + (w.z - p.z) ** 2 < r * r) n++; return n; }
function lcCrowd(p, r, st, lines) {
  const hit = [];
  for (const w of LC.list) {
    if (w.inside !== IN.active || w.st === 'down' || w.st === 'vendor') continue;
    if ((w.x - p.x) ** 2 + (w.z - p.z) ** 2 > r * r) continue;
    if (st === 'dance' && Math.random() < 0.25) continue;
    w.st = st; w.t = st === 'dance' ? mr(4, 7) : mr(2, 4); w.yaw = Math.atan2(p.x - w.x, p.z - w.z); hit.push(w);
  }
  for (let i = 0; i < Math.min(3, hit.length); i++) lcSay(hit[Math.floor(Math.random() * hit.length)], mpick(lines));
  return hit.length;
}
function lcPanic(p, r) {
  let said = 0;
  for (const w of LC.list) {
    if (w.inside !== IN.active || w.st === 'down' || w.st === 'vendor') continue;
    const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz); if (d > r) continue;
    const a = d < 0.1 ? Math.random() * TAU : Math.atan2(dx, dz);
    w.st = 'flee'; w.t = mr(4, 8); w.fx = Math.sin(a); w.fz = Math.cos(a);
    if (said < 2 && Math.random() < 0.25) { said++; lcSay(w, mpick(['Run!', 'Aaah!', 'Watch it!', 'Not again!', 'Everybody down!'])); }
  }
}

// ---------------- people inside buildings walk too; store counters and café bars sell things ----------------
function lcIndoor(door, floor) {
  const O = IN.O, W = IN.W, D = IN.D, type = door.type;
  // turn standing people into walkers (people sitting at desks and staff behind counters stay put)
  const staff = floor === 0 || type === 'shop' || type === 'cafe';
  for (const m of IN.group.children) {
    if (!m.isInstancedMesh || m.geometry !== PGEO) continue;
    const arr = m.instanceMatrix.array;
    for (let k = staff ? 1 : 0; k < m.count; k++) {
      const o = k * 16; if (arr[o + 13] !== 0 || Math.abs(arr[o + 5] - 1) > 0.01 || Math.random() < 0.35) continue;
      const x = arr[o + 12], z = arr[o + 14], yaw = Math.atan2(arr[o + 8], arr[o]);
      arr[o] = arr[o + 5] = arr[o + 10] = 0;
      const ci = IN.cols.findIndex(c => Math.abs(c[0] - (x - 0.25)) < 0.03 && Math.abs(c[2] - (z - 0.25)) < 0.03 && c[4] === 1.7); if (ci >= 0) IN.cols.splice(ci, 1);
      const col = m.instanceColor ? '#' + _lcC.fromArray(m.instanceColor.array, k * 3).getHexString() : mpick(SHIRTS);
      const w = lcWalker(x, z, { inside: true, yaw, col, t: mr(0, 4), job: type === 'shop' ? 'shopper' : type === 'cafe' ? 'café guest' : type === 'lab' ? 'scientist' : type === 'office' ? 'office worker' : type === 'hotel' ? 'hotel guest' : 'neighbor' });
      LC.list.push(w);
      IN.inter.push({ get x() { return w.x; }, get z() { return w.z; }, y: 0, r: 1.9, get label() { return `Talk to ${w.name} · ${w.job}`; }, act: () => lcOpenTalk(w) });
    }
    m.instanceMatrix.needsUpdate = true;
  }
  const add = (x, z, r, kind) => IN.inter.push({ x: O.x + x, y: 0, z: O.z + z, r, label: kind === 'cafe' ? `Order at the ${door.name} café bar` : `Buy at the ${door.name} counter`, act: () => lcOpenStore({ kind, name: door.name }) });
  if (type === 'shop') { if (floor === 0) add(-W / 4, D / 2 - 6, 3.0, 'shop'); else add(W / 2 - 3, D / 2 - 4, 2.8, 'shop'); }
  if (type === 'cafe') { if (floor === 0) add(-W / 2 + 2.5, 0, 2.6, 'cafe'); else add(-W / 2 + 2, 0, 2.6, 'cafe'); }
}

// ---------------- hooks ----------------
const _buildFloorLC = buildFloor;
buildFloor = function (door, floor) { LC.list = LC.list.filter(w => !w.inside); _buildFloorLC(door, floor); safe('indoor people', () => lcIndoor(door, floor)); };
placeIdlers = function (cx, cz) { idleAt.x = cx; idleAt.z = cz; if (idleMesh) idleMesh.count = 0; safe('city people', () => lcSpawnOut(cx, cz)); };
const _updateEnvLC = updateEnv;
updateEnv = function (dt) { _updateEnvLC(dt); if (running && !paused) safe('living city', () => lcTick(dt)); };
const _updateFootLC = updateFoot;
updateFoot = function (dt) {
  if (!(LC.buff.speed > 0) || DV.surge > 0) return _updateFootLC(dt);
  const s = DV.surge; DV.surge = 1e-6; try { return _updateFootLC(dt); } finally { DV.surge = s; }
};
const _gainXPLC = gainXP; gainXP = function (x) { return _gainXPLC(LC.buff.xp > 0 ? x * 1.15 : x); };
const _panicAtLC = panicAt; panicAt = function (p, r) { _panicAtLC(p, r); lcPanic(p, r); };
const _playEmoteLC = playEmote;
playEmote = function (e) {
  _playEmoteLC(e); if (EMO.cur !== e) return;
  const p = P.pos, R = { 1: ['greet', ['Hi there!', 'Hey!', 'Hello, Pilot!']], 2: ['cheer', ['Yeah!', 'Woo!', 'Go go go!']], 3: ['dance', ['Dance party!', 'Look at those moves!', 'I can dance too!']],
    4: ['greet', ['Taking a break?', 'Comfy?']], 5: ['greet', ['Salute!', 'Yes, Pilot!']], 6: ['cheer', ['Show-off!', 'Wow, muscles!']] }[e.id];
  if (R) lcCrowd(p, 14, R[0], R[1]);
  if (e.id === 3 && LC.t > LC.danceRepT && lcNearCount(p, 14) >= 2) { LC.danceRepT = LC.t + 60; lcRep(1, 'Dance party'); }
  if (G.favor && G.favor.kind === 'emote' && G.favor.emote === e.id) { const w = lcFavorWalker(); if (w && Math.hypot(w.x - p.x, w.z - p.z) < 9) setTimeout(() => lcCompleteFavor(w), 1500); }
};
const _closePanelLC = closePanel;
closePanel = function (id) { _closePanelLC(id); if (id === 'talk' && LC.talkW) { const w = LC.talkW; LC.talkW = null; if (w.st === 'greet') { w.st = 'idle'; w.t = mr(1, 3); } } };
const _drawMarkersLC = drawMarkers;
drawMarkers = function (c, scl, big) {
  _drawMarkersLC(c, scl, big);
  const rad = (px) => px / scl, p = curPos(), R = big ? 1e9 : 700;
  c.fillStyle = '#ffd36b'; c.strokeStyle = '#071622'; c.lineWidth = rad(1.2);
  for (const k of LC.kiosks) { if (Math.abs(k.x - p.x) > R || Math.abs(k.z - p.z) > R) continue; const s = rad(big ? 6 : 7); c.fillRect(k.x - s / 2, k.z - s / 2, s, s); c.strokeRect(k.x - s / 2, k.z - s / 2, s, s); }
  if (LC.dir) { const pulse = 1 + Math.sin(LC.t * 5) * 0.25; c.strokeStyle = '#ffd36b'; c.lineWidth = rad(2.5); c.beginPath(); c.arc(LC.dir.x, LC.dir.z, rad(13 * pulse), 0, TAU); c.stroke(); }
  const fw = lcFavorWalker() || (G.favor && G.favor); if (fw) { c.fillStyle = '#ff8ad8'; c.beginPath(); c.arc(fw.x, fw.z, rad(6), 0, TAU); c.fill(); }
};
// traffic stops for you when you stand in the road (and honks)
const _stepAgentsLC = stepAgents;
stepAgents = function (T, n, dt, kind, mesh, t) {
  if (kind !== 'car' || P.mode !== 'foot' || IN.active || P.pos.y > 3 || P.dead) return _stepAgentsLC(T, n, dt, kind, mesh, t);
  const held = [];
  for (let k = 0; k < n; k++) {
    const dx = P.pos.x - T.x[k], dz = P.pos.z - T.z[k]; if (dx > 16 || dx < -16 || dz > 16 || dz < -16) continue;
    const ahead = (T.axis[k] === 0 ? dx : dz) * T.dir[k], lat = T.axis[k] === 0 ? dz : dx;
    if (ahead > 0.5 && ahead < 12 && Math.abs(lat) < 2.3) { held.push([k, T.spd[k]]); T.spd[k] = 0; if (LC.t > LC.honkT && Math.random() < 0.05) lcHonk(Math.hypot(dx, dz)); }
  }
  _stepAgentsLC(T, n, dt, kind, mesh, t);
  for (const [k, s] of held) T.spd[k] = s;
};
function lcHonk(d) {
  LC.honkT = LC.t + 3; if (!SND.ready) return;
  const v = 0.05 * clamp(1 - d / 40, 0.2, 1), t = AU.ctx.currentTime;
  osc('square', 392, t, 0.35, v, SND.sfxG); osc('square', 494, t, 0.35, v * 0.8, SND.sfxG); osc('square', 392, t + 0.45, 0.2, v, SND.sfxG); osc('square', 494, t + 0.45, 0.2, v * 0.8, SND.sfxG);
}
GAME.on('contract', () => { if (lcCrowd(curPos(), 50, 'cheer', ['Nice work, Pilot!', 'Another job done!', 'That\'s our pilot!']) > 0) lcRep(1, 'Contract done in front of a crowd'); else lcRep(0.5); });
GAME.on('kill', ({ kind, pos }) => {
  if (AR.cur || RY.on || kind === 'bot' || !pos) return;
  if (lcCrowd(pos, 70, 'cheer', ['Got it!', 'Nice shot!', 'Our hero!', 'Take that, drone!']) > 0 && LC.t > LC.killRepT) { LC.killRepT = LC.t + 20; lcRep(0.5, 'Saved people from a drone'); }
  if (G.favor && G.favor.kind === 'drone' && !G.favor.ready) { G.favor.ready = true; toast(`Drone down! Go back and tell ${G.favor.who}`, 'gold'); saveGame(); }
});

// ---------------- UI ----------------
(() => {
  const mk = (id, html) => { const d = document.createElement('div'); d.id = id; d.className = 'screen hidden'; d.innerHTML = html; document.body.appendChild(d); PANELS.push(id); return d; };
  mk('store', `<div class="card glass storeCard"><div class="stHead"><div><h1 id="stTitle">STORE</h1><div id="stSub"></div></div><div id="stRep"></div><button class="btn ghost" id="stClose">CLOSE</button></div><div id="stBody"></div></div>`);
  mk('talk', `<div class="card glass talkCard"><div id="talkBody"></div></div>`);
  $('stClose').onclick = () => closePanel('store');
  $('stBody').addEventListener('click', (e) => { const b = e.target.closest('[data-st]'); if (!b) return; if (b.dataset.st === 'buy') lcBuy(b.dataset.it); else lcUse(b.dataset.it); });
  $('talkBody').addEventListener('click', (e) => { const b = e.target.closest('[data-tk]'); if (b) lcTalkAct(b.dataset.tk, b.dataset.it); });
  const pr = document.createElement('div'); pr.id = 'lcPrompt'; pr.className = 'hidden'; document.body.appendChild(pr);
  const top = $('topL'); if (top) { const r = document.createElement('div'); r.id = 'lcRep'; const f = document.createElement('div'); f.id = 'lcFav'; f.className = 'hidden'; top.appendChild(r); top.appendChild(f); }
  for (let i = 0; i < 6; i++) { const el = document.createElement('div'); el.className = 'lcBub'; document.body.appendChild(el); LC.bubs.push({ el, w: null, t: 0 }); }
  const tt = document.querySelector('#tTop'); if (tt) { const b = document.createElement('button'); b.className = 'tb s'; b.textContent = 'BAG'; b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); if (running && !anyPanel()) lcOpenStore({ kind: 'bag' }); }, { passive: false }); tt.appendChild(b); }
})();
addEventListener('keydown', (e) => {
  if (!running || e.repeat) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.code === 'Escape' && (!$('store').classList.contains('hidden') || !$('talk').classList.contains('hidden'))) { e.stopImmediatePropagation(); closePanel('store'); closePanel('talk'); return; }
  if (e.code === 'Backquote') { e.preventDefault(); if (!$('store').classList.contains('hidden')) closePanel('store'); else if (!paused) lcOpenStore({ kind: 'bag' }); return; }
  if (paused) return;
  if (e.code === 'KeyF' && LC.near && !IN.active && P.mode === 'foot') {
    const v = nearestVehicle(); if (v && v.pos.distanceTo(P.pos) < 2.2) return;
    e.stopImmediatePropagation(); e.preventDefault(); LC.near.act(); LC.promptT = 0;
  }
}, true);
GAME.on('start', () => {
  const pm = (mat, cap, shadow) => { const m = new THREE.InstancedMesh(PGEO, mat, cap); m.frustumCulled = false; m.castShadow = shadow; m.count = 0; for (let k = 0; k < cap; k++) m.setColorAt(k, _lcC.set(SHIRTS[k % SHIRTS.length])); scene.add(m); return m; };
  const mark = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.3, 0.6), toneMapped: false }), 12); mark.frustumCulled = false; mark.count = 0; scene.add(mark);
  LC.meshes = { walk: pm(PMAT_WALK, LC.CAP, true), idle: pm(PMAT_IDLE, LC.CAP, true), run: pm(personMat(0.85, 13), LC.CAP, false), mark };
  for (let i = 0; i < 8; i++) LC.kpool.push(lcKioskMesh());
  lcBuildKiosks(); const c = curPos(); placeIdlers(c.x, c.z);
});
REMAPPABLE.push('Backquote');
GUIDE.push({ id: 'citylife', t: 'People, stores & favors', ic: 'crit', h: () => `
  <h3>People</h3><ul><li>People walk around, chat in groups, look at you as you pass, wave back when you wave (${kc('5')}), cheer with you (${kc('6')}) and dance when you dance (${kc('7')}).</li>
  <li>Walk up to anyone and press ${kc('F')} to talk: chat (they share tips), ask for the nearest store, dance together, or give them a present.</li>
  <li>People run from gunfire and explosions, and cheer when you shoot down a drone or finish a contract near them. Traffic stops (and honks) if you stand in the road.</li></ul>
  <h3>Stores &amp; your bag</h3><ul><li>Street kiosks (gold squares on the map), store counters inside shops and café bars sell food, boosts, gifts and fun items. Press ${kc('F')} at the counter.</li>
  <li>Open your bag anywhere with ${kc('\`')} to use items: Noodle Box and Med Kit heal, Turbo Soda makes you run faster, Coffee boosts XP, Jet Fuel Cell refills your jetpack, Pet Treats level your pets, Fireworks and Confetti make everyone cheer.</li></ul>
  <h3>Favors</h3><ul><li>People with a gold diamond over their head need help: bring them something, dance for them, set off fireworks, or take down a drone. Each favor pays credits and reputation. Your favor shows under your credits and as a pink dot on the map.</li></ul>
  <h3>Reputation</h3><ul><li>Helping people, gifts, dancing and firework shows raise your reputation. Hitting people with a car lowers it a lot.</li>
  <li>Liked pilots get up to 15% off in stores and tips from grateful people. At very low reputation people run away from you and prices go up.</li></ul>` });
Object.assign(window.__AETH, { TC, LC, lcStep, lcFree, LC_ITEMS, lcTarget, lcOpenStore, lcBuy, lcUse, lcOpenTalk, lcTalkAct, lcRep, lcAcceptFavor, lcCompleteFavor, lcGenFavor, lcSpawnOut, lcPanic, playEmote, EMOTES, EMO, panicAt });
