// ================= ASCENSION — endless progression =================
// Three systems that never run out:
//  1. Aether Level: every credit you earn (and every contract) gives XP. Levels have no cap.
//  2. Directives: 3 goals at a time. Each kind escalates forever (tier 1, 2, 3 … ∞).
//  3. Mastery: 8 upgrades with unlimited levels, paid with Mastery Points (MP) + escalating credits.
const xpNeed = (L) => Math.round(800 * Math.pow(L, 1.45) + 200);
const ROMAN = (n) => { const v = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [a, r] of v) while (n >= a) { s += r; n -= a; } return s; };
const ASC_TITLES = ['Citizen', 'Pathfinder', 'Skyrunner', 'Vanguard', 'Paragon', 'Luminary', 'Aetherborn', 'Celestial', 'Eternal', 'Ascendant'];
function ascTitle(L) { const t = Math.floor((L - 1) / 10); return t < 10 ? ASC_TITLES[t] : `Ascendant ${ROMAN(Math.floor((L - 91) / 10) + 1)}`; }
const ASC_COL = ['#9fd8ff', '#5ee7ff', '#7dff8a', '#c6ff4d', '#ffd36b', '#ffa94d', '#ff7ab8', '#b48cff', '#e6f2ff', '#fff2a8'];
const ascCol = (L) => ASC_COL[Math.min(9, Math.floor((L - 1) / 10))];

const MAST = [
  { id: 'fire', name: 'Overcharge', glyph: 'crit', col: '#ff5a76', unit: '+2% damage per level', fx: (n) => `+${2 * n}% damage` },
  { id: 'vit', name: 'Vitality', glyph: 'armor', col: '#7dff8a', unit: '+2% max HP per level', fx: (n) => `+${2 * n}% max HP` },
  { id: 'eff', name: 'Flux Efficiency', glyph: 'recall', col: '#b48cff', unit: 'Shorter device & ability cooldowns', fx: (n) => `−${Math.round((1 - (0.5 + 0.5 * Math.pow(0.985, n))) * 1000) / 10}% cooldowns` },
  { id: 'thr', name: 'Thrusters', glyph: 'surge', col: '#5ee7ff', unit: 'Faster on foot, in cars and jets', fx: (n) => `+${Math.round(40 * (1 - Math.pow(0.97, n)) * 10) / 10}% speed` },
  { id: 'tank', name: 'Jet Reserves', glyph: 'jumppad', col: '#9ad8ff', unit: '+3% jetpack fuel per level', fx: (n) => `+${3 * n}% jetpack fuel` },
  { id: 'fortune', name: 'Fortune', glyph: 'bounty', col: '#ffd36b', unit: '+2% on ALL credits per level', fx: (n) => `+${2 * n}% all credits` },
  { id: 'contract', name: 'Fixer', glyph: 'ring', col: '#c6ff4d', unit: '+3% contract pay per level', fx: (n) => `+${3 * n}% contract pay` },
  { id: 'land', name: 'Landlord', glyph: 'prop', col: '#b48cff', unit: '+4% property income per level', fx: (n) => `+${4 * n}% property income` },
];
const mastCost = (id) => Math.round(2500 * Math.pow(1.13, mst(id)) / 50) * 50;

// stat-delta directives; every kind has its own tier that climbs forever
const DIRS = {
  kills: { t: (n) => `Destroy ${n} rogue drones`, stat: () => G.stats.kills, need: (k) => 15 + 10 * k, ic: 'crit', col: '#ff5a76' },
  done: { t: (n) => `Complete ${n} contracts`, stat: () => G.done, need: (k) => 3 + 2 * k, ic: 'ring', col: '#c6ff4d' },
  stunt: { t: (n) => `Earn ${n.toLocaleString()} CR from stunts`, stat: () => G.stats.stunt, need: (k) => Math.round(2000 * Math.pow(1.45, k) / 100) * 100, ic: 'surge', col: '#ffa94d' },
  fly: { t: (n) => `Fly ${n} km in the hover jet`, stat: () => G.stats.fly / 1000, need: (k) => 6 + 4 * k, ic: 'jet', col: '#5ee7ff' },
  drive: { t: (n) => `Drive ${n} km`, stat: () => G.stats.drive / 1000, need: (k) => 5 + 3 * k, ic: 'turbo', col: '#9dff5a' },
  walk: { t: (n) => `Travel ${n} km on foot`, stat: () => G.stats.walk / 1000, need: (k) => 2 + 1.5 * k, ic: 'boots', col: '#9fd8ff' },
  shards: { t: (n) => `Collect ${n} gold data shards`, stat: () => G.stats.shards, need: (k) => 12 + 8 * k, ic: 'magnet', col: '#ffd36b' },
  drops: { t: (n) => `Grab ${n} supply pods`, stat: () => G.stats.drops, need: (k) => 3 + 2 * k, ic: 'uplink', col: '#7dff8a' },
  golden: { t: (n) => `Shoot down ${n} golden drones`, stat: () => G.stats.golden, need: (k) => 1 + k, ic: 'bounty', col: '#ffd36b' },
  earned: { t: (n) => `Earn ${n.toLocaleString()} CR`, stat: () => G.stats.earned, need: (k) => Math.round(25000 * Math.pow(1.4, k) / 1000) * 1000, ic: 'prop', col: '#ffe9a0' },
  scrap: { t: (n) => `Collect ${n.toLocaleString()} CR of drone salvage`, stat: () => G.stats.scrap, need: (k) => Math.round(1500 * Math.pow(1.4, k) / 100) * 100, ic: 'salvage', col: '#ff9d4d' },
  trade: { t: (n) => `Make ${n.toLocaleString()} CR trading profit on AetherX`, stat: () => G.stats.trade, need: (k) => Math.round(2000 * Math.pow(1.5, k) / 100) * 100, ic: 'bounty', col: '#b48cff' },
};
const DIR_KEYS = Object.keys(DIRS);
const dirReward = (k) => ({ cr: Math.round(3000 * Math.pow(1.3, k) / 50) * 50, xp: Math.round(600 * Math.pow(1.22, k)), mp: 1 + Math.floor(k / 4) });

// ---- state ----
function cleanAsc() {
  G.lvl = Math.max(1, Math.floor(num(G.lvl)) || 1); G.xp = Math.max(0, num(G.xp)); G.mp = Math.max(0, Math.floor(num(G.mp)));
  const m = isObj(G.mast) ? G.mast : {}; G.mast = {}; for (const x of MAST) if (m[x.id] > 0) G.mast[x.id] = Math.floor(num(m[x.id]));
  const t = isObj(G.dtier) ? G.dtier : {}; G.dtier = {}; for (const k of DIR_KEYS) if (t[k] > 0) G.dtier[k] = Math.floor(num(t[k]));
  G.dir = (Array.isArray(G.dir) ? G.dir : []).filter(d => d && DIRS[d.t]).slice(0, 3).map(d => ({ t: d.t, s0: num(d.s0) }));
  const used = new Set(); G.dir = G.dir.filter(d => !used.has(d.t) && used.add(d.t));
  while (G.dir.length < 3) G.dir.push(newDir());
  G.dirsDone = Math.max(0, Math.floor(num(G.dirsDone)));
}
function newDir(exclude) {
  const busy = new Set((G.dir || []).map(d => d.t)); if (exclude) busy.add(exclude);
  const pool = DIR_KEYS.filter(k => !busy.has(k)); const t = pool[Math.floor(Math.random() * pool.length)] || DIR_KEYS[0];
  return { t, s0: DIRS[t].stat() };
}
const totalXP = (L, x) => { let t = x; for (let i = 1; i < L; i++) t += xpNeed(i); return t; };
function ascFromSave(g, merge) {
  if (!merge) { G.lvl = g.lvl; G.xp = g.xp; G.mp = g.mp; G.mast = g.mast; G.dtier = g.dtier; G.dirsDone = g.dirsDone; G.dir = []; cleanAsc(); return; }
  let t = totalXP(G.lvl, G.xp) + totalXP(Math.max(1, num(g.lvl) | 0 || 1), Math.max(0, num(g.xp)));
  let L = 1; while (t >= xpNeed(L)) { t -= xpNeed(L); L++; }
  G.lvl = L; G.xp = t; G.mp += Math.max(0, num(g.mp) | 0); G.dirsDone += Math.max(0, num(g.dirsDone) | 0);
  if (isObj(g.mast)) for (const m of MAST) G.mast[m.id] = Math.max(mst(m.id), num(g.mast[m.id]) | 0);
  if (isObj(g.dtier)) for (const k of DIR_KEYS) G.dtier[k] = Math.max(G.dtier[k] | 0, num(g.dtier[k]) | 0);
  cleanAsc();
}
const dirTier = (t) => G.dtier[t] | 0;
const dirProg = (d) => Math.max(0, DIRS[d.t].stat() - d.s0);
const dirNeed = (d) => DIRS[d.t].need(dirTier(d.t));
cleanAsc(); ascReady = true;

// ---- XP / levels ----
let ascHudT = 0;
var ascReady;
function gainXP(x) {
  if (!ascReady || !(x > 0)) return;
  G.xp += x; let ups = 0;
  while (G.xp >= xpNeed(G.lvl)) { G.xp -= xpNeed(G.lvl); G.lvl++; ups++; levelUp(G.lvl); }
  ascHudT = 0;
}
function levelUp(L) {
  const mp = 1 + (L % 10 === 0 ? 2 : 0) + (L % 50 === 0 ? 5 : 0);
  const cr = Math.round((1500 + L * 400) / 50) * 50;
  G.mp += mp; G.credits += cr; G.stats.earned += cr;
  const newTitle = (L - 1) % 10 === 0;
  toast(`AETHER LEVEL ${L}${newTitle ? ` · NEW TITLE: ${ascTitle(L).toUpperCase()}` : ''} · +${cr.toLocaleString()} CR · +${mp} MP`, 'gold');
  if (typeof AU !== 'undefined') { AU.chime(880, 1320); setTimeout(() => AU.chime(1320, 1760), 160); }
  try { emit(chest(), 60, COL.gold, 14, 0.8, 1.6, 10); } catch (e) { }
  saveGame();
}

// ---- directives ----
let dirT = 0;
function checkDirs(dt) {
  dirT -= dt; if (dirT > 0) return; dirT = 0.5;
  for (let i = 0; i < G.dir.length; i++) {
    const d = G.dir[i]; if (dirProg(d) < dirNeed(d)) continue;
    const k = dirTier(d.t), r = dirReward(k), name = DIRS[d.t].t(dirNeed(d));
    G.dtier[d.t] = k + 1; G.mp += r.mp; G.credits += r.cr; G.stats.earned += r.cr; G.dirsDone = (G.dirsDone | 0) + 1;
    toast(`DIRECTIVE COMPLETE · ${name} · +${r.cr.toLocaleString()} CR · +${r.mp} MP · tier ${k + 2} unlocked`, 'gold');
    AU.chime(990, 1480); gainXP(r.xp);
    G.dir[i] = newDir(d.t); saveGame();
    if (!$('ascend').classList.contains('hidden')) renderAscend();
  }
}
function rerollDir(i) {
  const c = rerollCost(); if (G.credits < c) { toast(`Need ${c.toLocaleString()} CR to swap a directive`, 'red'); return; }
  G.credits -= c; G.dir[i] = newDir(G.dir[i].t); saveGame(); renderAscend();
}
const rerollCost = () => Math.round((400 + G.lvl * 60) / 50) * 50;

// ---- mastery ----
function buyMast(id, times = 1) {
  let n = 0;
  while (n < times && G.mp >= 1 && G.credits >= mastCost(id)) { G.credits -= mastCost(id); G.mp -= 1; G.mast[id] = mst(id) + 1; n++; }
  if (!n) { toast(G.mp < 1 ? 'No Mastery Points — level up or finish directives to earn MP' : `Need ${mastCost(id).toLocaleString()} CR`, 'red'); return; }
  const m = MAST.find(x => x.id === id); AU.zap(1200, 0.08, 0.06, 'triangle');
  toast(`${m.name} → level ${mst(id)} · ${m.fx(mst(id))}`, 'gold');
  if (P.hp > 0 && id === 'vit') P.hp = Math.min(maxHp(), P.hp + 2);
  saveGame(); renderAscend();
}

// ---- HUD ----
const ascHud = document.createElement('div'); ascHud.id = 'ascHud'; $('topL').insertBefore(ascHud, $('clock'));
function renderAscHud() {
  const p = Math.min(1, G.xp / xpNeed(G.lvl)), c = ascCol(G.lvl);
  ascHud.innerHTML = `<b style="color:${c}">LV ${G.lvl}</b><span>${ascTitle(G.lvl)}</span><i><u style="width:${(p * 100).toFixed(1)}%;background:${c}"></u></i>${G.mp ? `<em>${G.mp} MP · N</em>` : ''}`;
}
function updateAscend(dt) { checkDirs(dt); ascHudT -= dt; if (ascHudT <= 0) { ascHudT = 0.5; renderAscHud(); } }
setInterval(() => { if (typeof running !== 'undefined' && running && !paused) updateAscend(0.5); else if (running) renderAscHud(); }, 500);

// ---- panel ----
function renderAscend() {
  const el = $('ascBody'); if (!el) return;
  const L = G.lvl, need = xpNeed(L), p = G.xp / need, c = ascCol(L);
  const nextTitleAt = Math.floor((L - 1) / 10) * 10 + 11;
  el.innerHTML = `
  <section class="asc-top" style="--ac:${c}">
    <div class="asc-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" style="stroke-dasharray:${(p * 326.7).toFixed(1)} 400"/></svg><div><small>AETHER LEVEL</small><b>${L}</b></div></div>
    <div class="asc-who"><h2>${ascTitle(L)}</h2><div class="asc-xp"><i><u style="width:${(p * 100).toFixed(1)}%"></u></i><span>${Math.floor(G.xp).toLocaleString()} / ${need.toLocaleString()} XP</span></div>
      <p>Next level: <b>+${(Math.round((1500 + (L + 1) * 400) / 50) * 50).toLocaleString()} CR</b> and <b>+${1 + ((L + 1) % 10 === 0 ? 2 : 0) + ((L + 1) % 50 === 0 ? 5 : 0)} MP</b> · next title <b>${ascTitle(nextTitleAt)}</b> at level ${nextTitleAt}. Levels never stop — every credit you earn gives XP.</p></div>
    <div class="asc-pts"><div><b>${G.mp}</b><small>MASTERY POINTS</small></div><div><b>${G.credits.toLocaleString()}</b><small>CREDITS</small></div></div>
  </section>
  <section class="asc-cols">
    <div class="asc-dirs"><h3>DIRECTIVES <small>Endless goals · each kind gets harder and pays more every tier</small></h3>
      ${G.dir.map((d, i) => { const D = DIRS[d.t], k = dirTier(d.t), nd = dirNeed(d), pr = Math.min(nd, dirProg(d)), r = dirReward(k); const fmt = (v) => nd < 100 && nd % 1 ? v.toFixed(1) : Math.floor(v).toLocaleString();
        return `<div class="adir" style="--ac:${D.col}"><div class="adic">${icon(D.ic, D.col, 34)}</div><div class="adm"><div class="adt"><b>${D.t(nd)}</b><em>TIER ${k + 1}</em></div>
        <div class="adbar"><u style="width:${(pr / nd * 100).toFixed(1)}%"></u></div><div class="adf"><span>${fmt(pr)} / ${fmt(nd)}</span><span>Reward: <b>${r.cr.toLocaleString()} CR</b> · <b>${r.mp} MP</b> · ${r.xp.toLocaleString()} XP</span></div></div>
        <button class="btn ghost adsw" data-dsw="${i}" title="Swap for a different directive">SWAP<small>${rerollCost().toLocaleString()} CR</small></button></div>`; }).join('')}
      <div class="note">Directives complete automatically. Finished so far: <b>${(G.dirsDone | 0).toLocaleString()}</b>.</div>
    </div>
    <div class="asc-mast"><h3>MASTERY <small>Unlimited levels · 1 MP + credits each</small></h3>
      <div class="amgrid">${MAST.map(m => { const n = mst(m.id), cc = mastCost(m.id), ok = G.mp >= 1 && G.credits >= cc;
        return `<div class="amc" style="--ac:${m.col}"><div class="amh">${icon(m.glyph, m.col, 30)}<div><b>${m.name}</b><small>${m.unit}</small></div><em>LV ${n}</em></div>
        <div class="amfx">${n ? m.fx(n) : 'Not started'} <span>→ ${m.fx(n + 1)}</span></div>
        <div class="ambtn"><button class="btn" data-mb="${m.id}" ${ok ? '' : 'disabled'}>UPGRADE · ${cc.toLocaleString()} CR</button><button class="btn ghost" data-mb10="${m.id}" ${ok ? '' : 'disabled'} title="Buy up to 10 levels">×10</button></div></div>`; }).join('')}</div>
    </div>
  </section>`;
  el.querySelectorAll('[data-dsw]').forEach(b => b.onclick = () => rerollDir(+b.dataset.dsw));
  el.querySelectorAll('[data-mb]').forEach(b => b.onclick = () => buyMast(b.dataset.mb, 1));
  el.querySelectorAll('[data-mb10]').forEach(b => b.onclick = () => buyMast(b.dataset.mb10, 10));
}
$('ascClose').onclick = () => closePanel('ascend');
$('ascBtn2').onclick = () => openPanel('ascend');
renderAscHud();
if (!G.ascSeen) { G.ascSeen = 1; setTimeout(() => { if (running) toast('NEW: Ascension (N) — endless Aether levels, directives and unlimited mastery upgrades', 'gold'); }, 9000); }
Object.assign(window.__AETH, { earn, updateAscend, get paused() { return paused; }, gainXP, buyMast, renderAscend, xpNeed, cleanAsc, MAST, DIRS });
