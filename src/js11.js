// ================= TUTORIAL + FIELD GUIDE =================
// 1) An interactive tutorial that checks what you actually do (auto-starts for new players, replayable).
// 2) The Field Guide (U): a reference of every system, with a controls table built from the visual keyboard data.
const kc = (k) => `<kbd>${k}</kbd>`;
const TUT = [
  { t: 'Look around', d: `Move the ${kc('MOUSE')} to turn the camera. Click the game first if the mouse isn't captured.`, s() { return { y0: camS.yaw, acc: 0, last: camS.yaw }; }, c(s) { s.acc += Math.abs(camS.yaw - s.last); s.last = camS.yaw; return s.acc > 2.2; } },
  { t: 'Walk', d: `Walk around with ${kc('W')} ${kc('A')} ${kc('S')} ${kc('D')}.`, s() { return { p: P.pos.clone() }; }, c(s) { return P.mode === 'foot' && P.pos.distanceTo(s.p) > 15; } },
  { t: 'Sprint', d: `Hold ${kc('SHIFT')} while moving to sprint.`, s() { return { t: 0 }; }, c(s) { if ((keys.ShiftLeft || keys.ShiftRight) && Math.hypot(P.vel.x, P.vel.z) > 9) s.t += 0.25; return s.t >= 1; } },
  { t: 'Jump & jetpack', d: `Tap ${kc('SPACE')} to jump, then <b>hold</b> it in the air to fire your jetpack. Climb 8 m. Fuel refills on the ground.`, c() { return P.mode === 'foot' && P.pos.y > 8; } },
  { t: 'Fire your blaster', d: `Hold the ${kc('LEFT MOUSE')} button to fire. Aim with the mouse.`, s() { return { t: 0 }; }, c(s) { if (mouseDown) s.t += 0.25; return s.t >= 0.75; } },
  { t: 'Raise your shield', d: `Press ${kc('Q')} for the Aegis shield — it blocks all damage for a few seconds, then recharges.`, c() { return P.shieldT > 0; } },
  { t: 'Use a device', d: `Your hotbar holds 4 devices. Press ${kc('1')} to use the Blink Drive in slot 1 (it dashes you forward).`, c() { return Object.values(DV.cd).some(v => v > 0); } },
  { t: 'Get a car', d: `Press ${kc('V')} to call an auto-car, walk up to it and press ${kc('F')} to get in.`, c() { return P.mode === 'car'; } },
  { t: 'Drive', d: `${kc('W')} gas, ${kc('S')} brake, ${kc('A')}/${kc('D')} steer, ${kc('SHIFT')} nitro. Hold ${kc('SPACE')} in a turn to drift — drifts pay cash! Drive 250 m.`, s() { return { d: 0, last: null }; }, c(s) { if (P.mode === 'car') { const p = P.veh.pos; if (s.last) s.d += Math.hypot(p.x - s.last.x, p.z - s.last.z); s.last = p.clone(); } return s.d > 250; } },
  { t: 'Get out', d: `Press ${kc('F')} to get out of the car.`, c() { return P.mode === 'foot'; } },
  { t: 'Find a hover jet', d: `Hover jets are parked on pads around the city — follow the arrow and press ${kc('F')} next to one.`, guide: 'jet', c() { return P.mode === 'jet'; } },
  { t: 'Fly', d: `${kc('SPACE')} climbs, ${kc('C')} or ${kc('CTRL')} descends, ${kc('W')} thrusts where you look, ${kc('SHIFT')} afterburner. Climb above 80 m.`, c() { return P.mode === 'jet' && P.veh.pos.y > 80; } },
  { t: 'Land & hop out', d: `Fly low and press ${kc('F')} to jump out — your jetpack breaks the fall. The jet stays where you left it.`, c() { return P.mode === 'foot' && P.onGround; } },
  { t: 'Open the map', d: `Press ${kc('M')} for the full city map: contracts, gates, lifts and drones. Press it again to close.`, c() { return !$('mapScreen').classList.contains('hidden'); } },
  { t: 'Take a contract', d: `Press ${kc('J')} for the contract board and accept any job. Follow the beacon to finish it — contracts are the best money in the city.`, c() { return !!mission; } },
  { t: 'Visit the Nexus Armory', d: `Press ${kc('B')} to open the Armory: devices, upgrades, vehicles, perks, properties and saved loadouts.`, c() { return !$('shop').classList.contains('hidden'); } },
  { t: 'Open the stock exchange', d: `Press ${kc('X')} for AetherX, the city's stock exchange: 7 companies whose prices move with the news.`, c() { return !$('market').classList.contains('hidden'); } },
  { t: 'Buy a share', d: `In AetherX (${kc('X')}), buy at least 1 share of any company. Buy low, sell high — profit counts toward Ascension directives too. Close it with ${kc('X')}.`, s() { return { n: Object.values(G.shares).reduce((a, h) => a + (h.n | 0), 0) }; }, c(s) { return Object.values(G.shares).reduce((a, h) => a + (h.n | 0), 0) > s.n; } },
  { t: 'Go inside a building', d: `Every building has a glowing door. Walk up to one (follow the arrow) and press ${kc('F')} to go in — ride the elevator, open data caches, even buy a home.`, guide: 'door', c() { return IN.active; } },
  { t: 'Check Ascension', d: `Press ${kc('N')} for Ascension: endless levels, directives and unlimited mastery upgrades — goals that never run out.`, c() { return !$('ascend').classList.contains('hidden'); } },
  { t: 'Open the Hub', d: `Press ${kc('O')} for the Hub: today's event, your daily reward, the season pass, crews &amp; districts, the wardrobe, achievements and the Creator.`, c() { return !$('hub').classList.contains('hidden'); } },
  { t: 'Learn every key', d: `Press ${kc('K')} for the visual keyboard. Hover any key to see what it does on foot, in a car or in the jet.`, c() { return !$('keys').classList.contains('hidden'); } },
];
const TUT_REWARD = 120, TUT_FINAL = 2500;
let tutS = null, tutT = 0;
G.tut = isObj(G.tut) ? G.tut : null; if (G.tut && !Array.isArray(G.tut.paid)) G.tut.paid = [];
function tutActive() { return G.tut && !G.tut.done && G.tut.i < TUT.length; }
function startTutorial(fromStart = true) {
  G.tut = { i: fromStart ? 0 : (G.tut ? G.tut.i : 0), done: false, paid: (G.tut && G.tut.paid) || [] };
  tutS = null; saveGame(); renderTut();
  toast('Tutorial started — follow the steps on the right. Skip anytime in the Field Guide (U).', 'gold');
}
function endTutorial(skipped) {
  if (!G.tut) G.tut = { i: 0, paid: [] };
  G.tut.done = true; G.tut.skipped = !!skipped; tutS = null; saveGame(); renderTut();
  if (!skipped) { G.credits += TUT_FINAL; G.stats.earned += TUT_FINAL; gainXP(TUT_FINAL / 5); toast(`TUTORIAL COMPLETE · +${TUT_FINAL.toLocaleString()} CR · the Field Guide (U) covers everything else`, 'gold'); AU.chime(880, 1320); setTimeout(() => AU.chime(1320, 1760), 170); }
  else toast('Tutorial skipped — replay it anytime from the Field Guide (U) or the pause menu', '');
}
function tutNext(skip) {
  const i = G.tut.i;
  if (!skip && !G.tut.paid.includes(i)) { G.tut.paid.push(i); earn(TUT_REWARD, '', 'gold', `✓ ${TUT[i].t} · +${TUT_REWARD} CR`); AU.chime(1100, 1500); }
  G.tut.i++; tutS = null; saveGame();
  if (G.tut.i >= TUT.length) endTutorial(false); else renderTut();
}
// HUD panel
const tutEl = document.createElement('div'); tutEl.id = 'tutBox'; tutEl.className = 'hidden'; $('hud').appendChild(tutEl);
function renderTut() {
  if (!tutActive()) { tutEl.classList.add('hidden'); return; }
  const i = G.tut.i, st = TUT[i];
  tutEl.classList.remove('hidden');
  tutEl.innerHTML = `<div class="tb-h"><span>TUTORIAL</span><em>${i + 1} / ${TUT.length}</em></div><div class="tb-bar"><u style="width:${(i / TUT.length * 100).toFixed(1)}%"></u></div>
    <h4>${st.t}</h4><p>${st.d}</p><div class="tb-g" id="tutGuide"></div><div class="tb-f">Skip a step or the tutorial: ${kc('U')} Field Guide</div>`;
}
function tutGuide(st) {
  const el = $('tutGuide'); if (!el) return;
  if (!st.guide || IN.active) { el.innerHTML = ''; return; }
  const p = curPos(); let best = null, bd = 1e9;
  if (st.guide === 'jet') for (const v of vehicles) { if (v.kind !== 'jet' || v === P.veh) continue; const d = v.pos.distanceTo(p); if (d < bd) { bd = d; best = v.pos; } }
  else for (const d of DOORS) { const q = Math.hypot(d.x - p.x, d.z - p.z); if (q < bd) { bd = q; best = d; } }
  if (!best) { el.innerHTML = ''; return; }
  const rel = Math.atan2(best.x - p.x, best.z - p.z) - camS.yaw;
  el.innerHTML = `<i style="transform:rotate(${(-rel * 180 / Math.PI).toFixed(0)}deg)">▲</i><span>Nearest ${st.guide === 'jet' ? 'hover jet' : 'door'}: <b>${Math.round(bd)} m</b>${st.guide === 'jet' && best.y > 4 ? ` · ${Math.round(best.y)} m up` : ''}</span>`;
}
setInterval(() => {
  if (!running || !tutActive() || P.dead) return;
  const st = TUT[G.tut.i];
  if (!tutS) tutS = st.s ? st.s() : {};
  try { if (st.c(tutS)) { tutNext(false); return; } } catch (e) { }
  tutGuide(st);
}, 250);

// ---------------- FIELD GUIDE ----------------
const keyName = (k) => ({ Escape: 'Esc', ShiftLeft: 'Shift', ControlLeft: 'Ctrl', Space: 'Space', Tab: 'Tab', Enter: 'Enter' }[k] || k.replace(/^Key|^Digit/, ''));
function controlsTable() {
  const pick = (v, m) => typeof v === 'string' ? v : (v[m] || '—');
  const rows = Object.entries(KB).map(([k, b]) => {
    const has = (m) => b[3].includes(m);
    return `<tr><td>${kc(keyName(k))}</td><td>${has('f') || has('m') ? pick(b[1], 'f') : '—'}</td><td>${has('c') || has('m') ? pick(b[1], 'c') : '—'}</td><td>${has('j') || has('m') ? pick(b[1], 'j') : '—'}</td><td>${pick(b[2], has('f') ? 'f' : has('c') ? 'c' : 'j')}</td></tr>`;
  });
  const mrows = Object.entries(MOUSE).map(([k, b]) => `<tr><td>${kc({ look: 'Mouse', lmb: 'Left click', rmb: 'Right click', wheel: 'Wheel' }[k])}</td><td>${pick(b[1], 'f')}</td><td>${b[3].includes('c') ? pick(b[1], 'c') : '—'}</td><td>${b[3].includes('j') ? pick(b[1], 'j') : '—'}</td><td>${pick(b[2], 'f')}</td></tr>`);
  return `<table class="gtab"><thead><tr><th>Key</th><th>On foot</th><th>Car</th><th>Hover jet</th><th>What it does</th></tr></thead><tbody>${mrows.join('')}${rows.join('')}</tbody></table>`;
}
const GUIDE = [
  { id: 'start', t: 'Getting started', ic: 'ring', h: () => `
    <p class="lead">AETHERIA is an open-world utopia megacity. Walk, drive and fly anywhere, take contracts, fight rogue drones, earn credits and spend them on gear, homes and endless upgrades.</p>
    <h3>Your screen</h3><ul>
    <li><b>Top left</b> — your credits, Aether level and XP bar, the time, weather, career rank, contract streak and pay multiplier.</li>
    <li><b>Top right</b> — the minimap (${kc('M')} opens the full map).</li>
    <li><b>Bottom left</b> — integrity (health), shield, jet fuel and your abilities with their keys.</li>
    <li><b>Bottom centre</b> — the device hotbar (${kc('1')}–${kc('4')}) and the name of your active loadout (${kc('L')} switches).</li>
    <li><b>Bottom right</b> — speed and altitude.</li></ul>
    <h3>First 10 minutes</h3><ol><li>Do the tutorial (it pays ${(TUT_REWARD * TUT.length + TUT_FINAL).toLocaleString()} CR).</li><li>Press ${kc('J')} and take a contract — they pay the most.</li><li>Collect gold data shards and green supply pods as you travel.</li><li>Spend credits in the Armory (${kc('B')}): devices first, then suit and weapon upgrades.</li></ol>
    <div class="gbtns"><button class="btn big" data-gact="tut">${tutActive() ? 'RESTART TUTORIAL' : G.tut && G.tut.done ? 'REPLAY TUTORIAL' : 'START TUTORIAL'}</button>${tutActive() ? '<button class="btn" data-gact="skipstep">SKIP THIS STEP</button><button class="btn" data-gact="endtut">END TUTORIAL</button>' : ''}</div>` },
  { id: 'controls', t: 'Controls', ic: 'cool', h: () => `<p class="lead">Every key, for each way of getting around. ${kc('K')} shows the same thing on a visual keyboard, with a PC / Mac switch.</p>${controlsTable()}<p class="note">Mac: use <b>control ⌃</b> (not command ⌘) to fly down; two-finger click is right-click.</p>` },
  { id: 'move', t: 'Getting around', ic: 'jet', h: () => `
    <h3>On foot</h3><ul><li>${kc('SHIFT')} sprints. ${kc('SPACE')} jumps; <b>hold</b> it in the air for the jetpack. Fuel refills when you land.</li><li>With the <b>Glider</b> upgrade, hold ${kc('SPACE')} when fuel runs out to glide.</li><li>${kc('E')} grapple hook zips you to buildings (Armory unlock).</li></ul>
    <h3>Cars</h3><ul><li>${kc('V')} calls an auto-car; ${kc('F')} gets in and out. ${kc('SHIFT')} is nitro, ${kc('SPACE')} is the handbrake for drifting, ${kc('R')} hops (Car Jump Jets upgrade).</li></ul>
    <h3>Hover jets</h3><ul><li>Public jets are parked on pads and rooftops — walk up and press ${kc('F')}. Buy the <b>Personal Hover Jet</b> and ${kc('H')} summons it anywhere.</li><li>${kc('SPACE')} climb, ${kc('C')}/${kc('CTRL')} descend, ${kc('W')} thrust where you look, ${kc('SHIFT')} afterburner. Left click fires wing guns.</li></ul>
    <h3>Address search (${kc('I')})</h3><ul><li>Every building has a street address (like “412 Helix Avenue” or “318 7th Street”). Search by name, street or kind of place — residences, offices, cafés, labs, skyports, teleport gates, arenas.</li><li>Each result says what the place is and does (homes for sale and their prices, caches, arenas…). <b>Set a waypoint</b> for a light beam, a map diamond and an arrow at the top of the screen, or take the <b>sky-taxi</b> to the door for a small fee.</li></ul>
    <h3>City shortcuts</h3><ul><li><b>Grav lifts</b> (cyan beams) launch you up the side of towers.</li><li><b>Teleport gates</b> jump you across the city.</li><li><b>Elevators</b> inside every building go to any floor or straight to the roof.</li><li>Devices like Blink Drive, Rocket Boots, Jump Pads and Portal Pair are movement tools too.</li></ul>` },
  { id: 'combat', t: 'Combat & drones', ic: 'crit', h: () => `
    <ul><li><b>Blaster</b> — hold left click. <b>Micro-missiles</b> — right click (Armory unlock), homing with splash damage.</li>
    <li><b>Abilities</b>: ${kc('Q')} shield (always owned), ${kc('G')} EMP, ${kc('T')} chrono slow-motion, ${kc('E')} grapple, ${kc('Z')} decoy hologram — unlock the rest in the Armory.</li>
    <li><b>Rogue drones</b> roam the city and pay bounties plus orange salvage. <b>Elite</b> drones are tougher. <b>Golden drones</b> carry big bounties for 80 seconds — chase them! <b>Bosses</b> appear in security contracts.</li>
    <li>Getting knocked out costs <b>10% of your credits</b> (2% with Insurance) and fails your contract. You reboot at Central Plaza — or at your home if you own one.</li>
    <li>You can't be hurt inside buildings, and weapons and devices are switched off there.</li>
    <li><b>Practice drones</b>: press ${kc('P')} (${kc('SHIFT')}+${kc('P')} for an elite). They fight back but can't knock you out, and they pay nothing — no bounty, no salvage, no stats.</li></ul>
    <h3>Sky Arenas (${kc('Y')})</h3><ul><li><b>Fighting other players is fair</b>: a blaster hit takes 6% of the target's max health (up to 7.5% with Plasma Coil, double on a crit) and a missile takes 30%, so upgrades can't make anyone unkillable. Shots from players wear down an Aegis shield, and health regen waits 5 seconds after a player hits you.</li><li>Four floating arenas 760 m above the city: Neon Coliseum, Sky Garden, Grid Foundry and Orbit Ring.</li><li>Free-for-all: first to 10 knockouts wins <b>2,500 CR</b>; every knockout pays 150 CR. Players in the same arena can always hit each other, even if the room has PvP off.</li><li>Knockouts in arenas are free — you respawn on a spawn pad with a moment of protection. Fall off and you're put back. No vehicles in arenas. Press ${kc('Y')} inside to leave.</li></ul>` },
  { id: 'money', t: 'Making money', ic: 'bounty', h: () => `
    <h3>Contracts (${kc('J')})</h3><ul><li>${TPL.length} contract types in 6 categories: logistics, transport, racing, aerial, security and tech — including indoor jobs inside buildings.</li><li>Some need you on foot, in a car or in the jet — the card says which. Beat the timer.</li><li><b>Rank</b> rises every 5 contracts and <b>streaks</b> (finishing in a row) raise every payout. Failing resets the streak.</li><li>The board also shows <b>milestones</b> (one-off bonuses) and your career stats.</li></ul>
    <h3>Everything else</h3><ul><li><b>Stunts</b> pay instantly: drifts and big air in cars, near misses with traffic, and low-altitude jet skims.</li><li><b>Pickups</b>: gold data shards, green supply pods (also refill health and fuel), and orange drone salvage.</li><li><b>Properties</b> (Armory → Properties) pay income every minute, forever.</li><li><b>AetherX</b> (${kc('X')}) — buy low, sell high on 7 city stocks. News moves prices.</li><li><b>Data caches</b> on upper floors of buildings, and <b>directives</b> in Ascension.</li></ul>` },
  { id: 'armory', t: 'Armory, devices & loadouts', ic: 'blink', h: () => `
    <ul><li>Press ${kc('B')} for the Nexus Armory. Categories: <b>Devices</b>, <b>Loadouts</b>, <b>Suit & Mobility</b>, <b>Weapons</b>, <b>Vehicles</b>, <b>Perks</b> and <b>Properties</b>. Search and filters are at the top.</li>
    <li><b>Devices</b> are active gadgets (Blink Drive, Rocket Boots, Portal Pair, turrets, mines…). Buy them, upgrade to MK II and MK III, and equip up to 4 on keys ${kc('1')}–${kc('4')}.</li>
    <li><b>Loadouts</b> save named sets of 4 devices you own. Rename them, equip with one click, or press ${kc('L')} in game to cycle.</li>
    <li><b>Upgrades</b> are passive: more health, fuel, damage, faster vehicles, better payouts.</li></ul>` },
  { id: 'ascend', t: 'Ascension (endless)', ic: 'recall', h: () => `
    <ul><li>Press ${kc('N')}. Every credit you earn gives XP; <b>Aether levels never stop</b>. Each level pays credits and a <b>Mastery Point</b>; a new title every 10 levels.</li>
    <li><b>Directives</b>: 3 goals at a time (drones, distance, stunts, trading…). Each kind gets harder and pays more every tier, forever. Swap one you don't like for a few credits.</li>
    <li><b>Mastery</b>: 8 upgrades with no maximum level — damage, health, cooldowns, speed, fuel, all credits, contract pay and property income. Each level costs 1 MP plus rising credits.</li></ul>` },
  { id: 'hub', t: 'Hub: seasons, crews & more', ic: 'ring', h: () => `
    <p class="lead">Press ${kc('O')} (or HUB in the pause menu) for everything that keeps the city fresh.</p>
    <ul><li><b>Daily events</b>: every day has a new event — Golden Rush, Double XP, Turf War, Stunt Festival, Contract Bonanza or Drone Swarm. The Hub shows today's and tomorrow's.</li>
    <li><b>Daily reward</b>: log in each day for credits; the streak grows, and day 7 pays a big bonus plus Mastery Points.</li>
    <li><b>Season pass</b>: a new 30-tier season every month. Season XP comes from contracts, drones, directives, arena wins, achievements and daily rewards. Tiers pay credits, MP and exclusive cosmetics.</li>
    <li><b>Crews &amp; territory</b>: found a crew (or join a friend's by typing the exact same name). The city has 9 districts. Contracts, drone kills and arena wins add influence where they happen. Control a district for +15% contract pay there and territory income every 5 minutes. Rival crews fight back. The big map (${kc('M')}) shows who owns what.</li>
    <li><b>Wardrobe</b>: suits, visors, helmet add-ons, wings and capes, jet trails, and car and jet paint. Unlock them with levels, credits, arena wins, achievements or the season pass. Friends see your look in multiplayer.</li>
    <li><b>Emotes</b>: on foot, press ${kc('5')} Wave, ${kc('6')} Cheer, ${kc('7')} Dance, ${kc('8')} Sit, ${kc('9')} Salute, ${kc('0')} Flex. Moving cancels them.</li>
    <li><b>Achievements</b>: ${''}24 goals, each worth 1,000 CR and 1 MP.</li>
    <li><b>Creator</b>: decorate your home with furniture (go home, then START DECORATING: ${kc('[')} ${kc(']')} pick, ${kc('R')} rotate, ${kc('Enter')} place, ${kc('Backspace')} remove). Build race courses anywhere: drop checkpoints with ${kc('Enter')}, save, then share the course code so friends can beat your time.</li>
    <li><b>Account &amp; leaderboards</b>: on your Render site, make an account to back up your progress to the cloud, play the same save on any computer, and climb the global leaderboards.</li></ul>` },
  { id: 'modes', t: 'Sky Royale, building & pets', ic: 'crit', h: () => `
    <h3>Sky Royale (${kc('Y')} → SKY ROYALE)</h3><ul><li>Battle royale against 24 AI pilots, or START ROOM MATCH to fight everyone in your multiplayer room (they press ${kc('Y')} within 20 seconds to join).</li>
    <li>You drop from the sky. Gold chests (gold squares on the map) upgrade your blaster from Common to Uncommon, Rare, Epic and Legendary, and give health, armor and build materials. Defeated pilots drop their loot.</li>
    <li>The purple storm shrinks toward the dashed white circle. Being outside it hurts more and more. Devices and vehicles are off. Last pilot standing wins 3,000 CR. ${kc('Y')} leaves the match.</li><li>AI pilots loot chests, take cover, heal, jump and build walls. Pick Easy, Normal or Hard in the Sky Royale card.</li></ul>
    <h3>Arena bots</h3><ul><li>In the ${kc('Y')} menu, press VS 5 BOTS on any arena to fight AI pilots — first to 10 knockouts.</li></ul>
    <h3>Build mode (${kc('C')} on foot)</h3><ul><li>${kc('1')}–${kc('6')} pick Wall, Floor, Ramp, Block, Glass or Light. Click to place, right-click to remove (full refund), ${kc('R')} rotates, ${kc('[')} ${kc(']')} change the material (concrete, wood, brick, steel, gold, neon…). Aim at your piece and press ${kc('F')} to edit it (door, window, arch, hatch, flip a ramp) or ${kc('G')} to paint it.</li>
    <li>Pieces snap to a grid, are solid, and are saved for each city size. Friends in your multiplayer room see your builds.</li><li>In Sky Royale, building costs 10 materials per piece and enemies can shoot your cover down.</li></ul>
    <h3>Story (${kc('J')})</h3><ul><li>The Aether Conspiracy: 10 story chapters at the top of the contract board, with double pay and exclusive rewards (Aether Hero suit, Truthseeker visor, Crown).</li></ul>
    <h3>Pets & the Item Shop (${kc('O')})</h3><ul><li>Hatch eggs in the Pets tab: Common to Mythic. Equip up to 3 — they follow you and boost credits or XP (up to +60% each). Pets level up to 10. Rare pets pull in scrap and loot, Epic pets also zap enemies, Legendary pets also heal you, Mythic pets also block a hit every 30 s.</li>
    <li>The Item Shop has 6 shop-only cosmetics that change every day.</li></ul>` },
  { id: 'build', t: 'Buildings & your home', ic: 'prop', h: () => `
    <ul><li>Every window shows a room behind it. Buildings with a <b>glowing door</b> can be entered with ${kc('F')}.</li>
    <li>Six building types: offices, residences, hotels, malls, cafés and labs — each furnished differently.</li>
    <li>The <b>elevator</b> (back of the lobby) goes to any floor or the <b>roof</b>.</li>
    <li><b>Data caches</b> on upper floors pay credits and refill after 15 minutes.</li>
    <li><b>Residences</b> floors are laid out like real apartments: a corridor with your neighbours' doors, then the unit — foyer, bathroom, bedroom and an open kitchen, dining and living room. Press ${kc('F')} at any door to open or close it.</li>
    <li><b>Buy a home</b>: the For Sale sign is in the corridor next to the apartment's front door. At home you can <b>rest</b> (full heal + 10% more credits and XP for 10 minutes), see your trophy wall, respawn outside, and use <b>GO HOME</b> in the pause menu.</li></ul>` },
  { id: 'city', t: 'City, weather & graphics', ic: 'jet', h: () => `
    <ul><li><b>City sizes</b> (title screen): Normal 14×14 up to Ultra 100×100 (10 km). Bigger cities need a stronger PC.</li>
    <li><b>Weather</b> changes on its own: clear, overcast, rain, thunderstorm and fog. Day turns to night — windows light up and the skyline glows.</li>
    <li><b>Graphics presets</b>: Low for laptops up to 5090 Melter. Fine-tune view distance, traffic and more in the pause menu.</li></ul>` },
  { id: 'save', t: 'Saving & multiplayer', ic: 'uplink', h: () => `
    <ul><li>Progress <b>saves automatically</b> in your browser — per browser and per website address.</li>
    <li><b>Save codes</b> (pause menu): copy a code to back up or move your progress. Paste it on another device to <b>replace</b> or <b>merge</b> (credits and stats add up, best levels are kept).</li>
    <li><b>Multiplayer</b> (pause menu): host a room or join one by code. ${kc('TAB')} shows players, ${kc('ENTER')} opens chat. Everyone sees the same city.</li>
    <li>A VPN or a strict school network can block multiplayer — single-player still works.</li></ul>` },
  { id: 'tips', t: 'Tips', ic: 'magnet', h: () => `<ul><li>On a phone, tablet or touch Chromebook, touch controls turn on by themselves (pause menu → Touch controls). Drag the left stick to move, drag anywhere else to look. Slow computer? Pick the <b>POTATO</b> graphics preset.</li><li>Multiplayer → <b>QUICK PLAY</b> drops you into the busiest public room, or opens one for you.</li>
    <li>Low on health? Grab a green supply pod or hit ${kc('Q')}.</li><li>Streaks multiply pay — pick contracts you can finish.</li><li>Properties pay back their price, then keep paying forever.</li>
    <li>Use the roof button in elevators to reach rooftops and jet pads fast.</li><li>Mastery <b>Fortune</b> boosts every credit source at once.</li><li>Stuck? Press ${kc('K')} for the keyboard, or come back here with ${kc('U')}.</li><li><b>Study screen</b>: ${kc('`')} instantly switches between the game and a working study page (notes, focus timer, to-do list); the game pauses and mutes while it's up. Change the key, or turn off “open on the study screen”, in the pause menu settings.</li></ul>` },
];
let guideSec = 'start';
function renderGuide() {
  const s = GUIDE.find(g => g.id === guideSec) || GUIDE[0];
  $('guideNav').innerHTML = GUIDE.map(g => `<button class="anav ${g.id === s.id ? 'on' : ''}" data-gs="${g.id}" style="--ac:#5ee7ff">${icon(g.ic, '#5ee7ff', 24)}<span><b>${g.t}</b></span></button>`).join('');
  $('guideMain').innerHTML = `<h2>${s.t}</h2>${s.h()}`; $('guideMain').scrollTop = 0;
  $('guideNav').querySelectorAll('[data-gs]').forEach(b => b.onclick = () => { guideSec = b.dataset.gs; renderGuide(); });
  $('guideMain').querySelectorAll('[data-gact]').forEach(b => b.onclick = () => {
    const a = b.dataset.gact;
    if (a === 'tut') { closePanel('guide'); startTutorial(true); }
    else if (a === 'skipstep') { tutNext(true); renderGuide(); }
    else if (a === 'endtut') { endTutorial(true); renderGuide(); }
  });
}
PANELS.push('guide');
const _openPanelG = openPanel;
openPanel = function (id) { _openPanelG(id); if (id === 'guide') renderGuide(); };
$('guideClose').onclick = () => closePanel('guide');
$('guideBtn').onclick = () => openPanel('guide');
$('guideBtnT').onclick = () => openPanel('guide');
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyU' || !running || e.repeat) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  togglePanel('guide');
});
// auto-start for new players; offer it once to existing players
const _startGameT = startGame;
startGame = function () {
  _startGameT();
  if (!G.tut) {
    // new player detected (no saved progress in this browser, or nothing done yet): start the tutorial as soon as they enter
    if (FIRST_VISIT || (G.done === 0 && G.stats.earned < 2000)) setTimeout(() => { if (running && !G.tut) startTutorial(true); }, 600);
    else setTimeout(() => toast('NEW: Tutorial & Field Guide — press U (or pause → FIELD GUIDE)', 'gold'), 12000);
  } else renderTut();
};
Object.assign(window.__AETH, { startGame, startTutorial, endTutorial, tutNext, renderGuide, TUT });
