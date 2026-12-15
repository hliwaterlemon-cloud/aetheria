// ================= MOBILE CONTROLS =================
// Every keyboard action now has a touch button, and the buttons follow the game:
// - A button only appears once its key is unlocked: by the Pilot Journey (SHOP, HUB, STOCKS, ARENAS, BUILD, ASCEND...)
//   or by buying the gear in the Armory (HOOK, EMP, CHRONO, DECOY, MISSILE, JET, CAR JUMP).
//   The first time a button appears it glows with a NEW badge, and the unlock card says which button to tap.
// - The right-hand cluster changes with what you're doing: on foot, driving, flying, building, decorating,
//   building a race course or racing. The ACTION button relabels itself (ENTER, EXIT, TALK, SHOP, USE, EDIT).
// - Ability buttons show their cooldown. Device slots in the hotbar can be tapped.
// - MORE (top bar) opens every other action: stocks, arenas, ascension, loadouts, guide, search, chat, players,
//   emotes and the button size.
// Buttons send the game's own key codes (marked so key remapping doesn't move them), so everything a key does,
// the button does too.

G.touchSeen = Array.isArray(G.touchSeen) ? G.touchSeen : null;
S.touchSize = ['s', 'm', 'l'].includes(S.touchSize) ? S.touchSize : 'm';
const MB = { u: 56, t: 0, defs: [], els: new Map(), drawerOpen: false, toasted: new Set() };
const mbKey = (type, code) => { const ev = new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }); ev.__aeth = true; dispatchEvent(ev); };
const mbTap = (code) => { mbKey('keydown', code); setTimeout(() => mbKey('keyup', code), 60); };
const mbOpen = (code) => !lockedByKey(code);
const mbCd = (cd, max) => cd > 0 ? clamp(cd / max, 0, 1) : 0;
function mbCtx() {
  if (P.dead) return 'dead';
  if (BM.on) return 'build';
  if (DC.on) return 'deco';
  if (CB.mode === 'build') return 'course';
  return P.mode;
}
function mbActLabel() {
  if (P.mode !== 'foot') return 'EXIT';
  const ip = $('inPrompt');
  if (ip && !ip.classList.contains('hidden')) { const t = ip.textContent; return /Talk/.test(t) ? 'TALK' : /Buy|Order|Shop/.test(t) ? 'SHOP' : IN.active ? 'USE' : 'ENTER'; }
  if (LC.near) return /^Shop/.test(LC.near.label) ? 'SHOP' : 'TALK';
  if (!IN.active && nearestVehicle()) return 'ENTER';
  return '';
}
const mbFoot = (c) => c === 'foot', mbAir = (c) => c === 'foot' || c === 'jet';
// where: 'act' = right-hand cluster (in order), 'abil' = row above the hotbar, 'top' = top bar, 'more' = MORE menu
// unlock: the button counts as an unlock (gets a NEW badge the first time it shows up)
MB.defs = [
  // ---- right-hand cluster ----
  { id: 'fire', where: 'act', big: 1, hold: 'fire', label: (c) => c === 'build' ? 'PLACE' : 'FIRE', show: (c) => c === 'build' || (mbAir(c) && !IN.active), cls: 'fire' },
  { id: 'jump', where: 'act', big: 1, hold: 'Space', label: (c) => c === 'car' ? 'DRIFT' : c === 'jet' ? 'UP' : 'JUMP', show: (c) => c !== 'dead' },
  { id: 'act', where: 'act', tap: 'KeyF', label: (c) => c === 'build' ? 'EDIT' : mbActLabel(), show: (c) => c === 'build' || (c !== 'dead' && c !== 'deco' && c !== 'course' && !!mbActLabel()), cls: 'gold' },
  { id: 'boost', where: 'act', hold: 'ShiftLeft', label: (c) => c === 'car' ? 'NITRO' : c === 'jet' ? 'BOOST' : 'SPRINT', show: (c) => ['foot', 'car', 'jet', 'course'].includes(c) },
  { id: 'down', where: 'act', hold: 'KeyC', label: 'DOWN', show: (c) => c === 'jet' },
  { id: 'missile', where: 'act', fn: () => fireMissile(), label: 'MISSILE', show: (c) => mbAir(c) && !IN.active && !!up('missile'), unlock: 1, cd: () => mbCd(P.missileCd, 2 * cdF()), cls: 'red' },
  { id: 'shield', where: 'act', tap: 'KeyQ', label: 'SHIELD', show: (c) => ['foot', 'car', 'jet'].includes(c), cd: () => P.shieldT > 0 ? 0 : mbCd(P.shieldCd, 16 * cdF()), cls: 'cyan' },
  // build mode
  { id: 'bRemove', where: 'act', fn: () => doRemove(), label: 'REMOVE', show: (c) => c === 'build', cls: 'red' },
  { id: 'bTurn', where: 'act', tap: 'KeyR', label: 'TURN', show: (c) => c === 'build' },
  { id: 'bPiece', where: 'act', fn: () => { BM.sel = (BM.sel + 1) % PIECES.length; BM.ghostKey = null; renderBuildHud(); AU.zap(900, 0.04, 0.04, 'triangle'); }, label: () => PIECES[BM.sel].n.toUpperCase(), show: (c) => c === 'build', cls: 'gold' },
  { id: 'bMat', where: 'act', tap: 'BracketRight', label: 'STYLE', show: (c) => c === 'build' },
  { id: 'bPaint', where: 'act', tap: 'KeyG', label: 'PAINT', show: (c) => c === 'build' },
  { id: 'bExit', where: 'act', tap: 'KeyC', label: 'EXIT', show: (c) => c === 'build' },
  // decorating your home
  { id: 'dPlace', where: 'act', big: 1, tap: 'Enter', label: 'PLACE', show: (c) => c === 'deco', cls: 'gold' },
  { id: 'dPrev', where: 'act', tap: 'BracketLeft', label: '◀ ITEM', show: (c) => c === 'deco' },
  { id: 'dNext', where: 'act', tap: 'BracketRight', label: 'ITEM ▶', show: (c) => c === 'deco' },
  { id: 'dTurn', where: 'act', tap: 'KeyR', label: 'TURN', show: (c) => c === 'deco' },
  { id: 'dRemove', where: 'act', tap: 'Backspace', label: 'REMOVE', show: (c) => c === 'deco', cls: 'red' },
  { id: 'dDone', where: 'act', tap: 'Delete', label: 'DONE', show: (c) => c === 'deco' },
  // race course builder and racing
  { id: 'cDrop', where: 'act', tap: 'Enter', label: 'DROP', show: (c) => c === 'course', cls: 'gold' },
  { id: 'cUndo', where: 'act', tap: 'Backspace', label: 'UNDO', show: (c) => c === 'course' },
  { id: 'cSave', where: 'act', tap: 'KeyO', label: 'SAVE', show: (c) => c === 'course', cls: 'cyan' },
  { id: 'cDiscard', where: 'act', tap: 'Delete', label: 'DISCARD', show: (c) => c === 'course', cls: 'red' },
  { id: 'rCancel', where: 'act', tap: 'Delete', label: 'CANCEL RACE', show: (c) => (CB.mode === 'race' || CB.mode === 'ready') && c !== 'dead', cls: 'red' },
  // ---- abilities and vehicles (row above the hotbar) ----
  { id: 'hook', where: 'abil', tap: 'KeyE', label: 'HOOK', show: (c) => c === 'foot' && !IN.active && !!up('grapple'), unlock: 1 },
  { id: 'emp', where: 'abil', tap: 'KeyG', label: 'EMP', show: (c) => ['foot', 'car', 'jet'].includes(c) && !!up('emp'), unlock: 1, cd: () => mbCd(P.empCd, 20 * cdF()) },
  { id: 'chrono', where: 'abil', tap: 'KeyT', label: 'CHRONO', show: (c) => ['foot', 'car', 'jet'].includes(c) && !!up('chrono'), unlock: 1, cd: () => mbCd(P.chronoCd, 28 * cdF()) },
  { id: 'decoy', where: 'abil', tap: 'KeyZ', label: 'DECOY', show: (c) => ['foot', 'car', 'jet'].includes(c) && !!up('decoy'), unlock: 1, cd: () => mbCd(P.decoyCd || 0, 25 * cdF()) },
  { id: 'carjump', where: 'abil', tap: 'KeyR', label: 'HOP', show: (c) => c === 'car' && !!up('carjump'), unlock: 1, cd: () => mbCd(P.jumpCd || 0, 1.2) },
  { id: 'car', where: 'abil', tap: 'KeyV', label: 'CAR', show: (c) => c === 'foot' && !IN.active && !RY.on && !AR.cur },
  { id: 'jet', where: 'abil', tap: 'KeyH', label: 'JET', show: (c) => c === 'foot' && !IN.active && !RY.on && !AR.cur && !!up('jet'), unlock: 1 },
  { id: 'build', where: 'abil', tap: 'KeyC', label: 'BUILD', show: (c) => c === 'foot' && !IN.active && !AR.cur && mbOpen('KeyC'), unlock: 1 },
  { id: 'practice', where: 'abil', tap: 'KeyP', label: 'DRONE', show: (c) => mbAir(c) && !IN.active && mbOpen('KeyP'), unlock: 1 },
  // ---- top bar ----
  { id: 'pause', where: 'top', fn: () => { if (anyPanel()) { for (const id of PANELS) if (!$(id).classList.contains('hidden')) closePanel(id); } else openPanel('pause'); }, label: '❚❚', show: () => true },
  { id: 'map', where: 'top', tap: 'KeyM', label: 'MAP', show: () => true },
  { id: 'jobs', where: 'top', tap: 'KeyJ', label: 'JOBS', show: () => true },
  { id: 'shop', where: 'top', tap: 'KeyB', label: 'SHOP', show: () => mbOpen('KeyB'), unlock: 1 },
  { id: 'hub', where: 'top', tap: 'KeyO', label: 'HUB', show: (c) => c !== 'course' && mbOpen('KeyO'), unlock: 1 },
  { id: 'bag', where: 'top', fn: () => lcOpenStore({ kind: 'bag' }), label: 'BAG', show: () => true },
  { id: 'more', where: 'top', fn: () => mbDrawer(!MB.drawerOpen), label: 'MORE', show: () => true, cls: 'gold' },
  // ---- MORE menu ----
  { id: 'stocks', where: 'more', tap: 'KeyX', label: 'STOCKS', sub: 'AetherX exchange & properties', show: () => mbOpen('KeyX'), unlock: 1 },
  { id: 'arenas', where: 'more', tap: 'KeyY', label: 'ARENAS', sub: 'Sky Arenas & Sky Royale', show: () => mbOpen('KeyY'), unlock: 1 },
  { id: 'ascend', where: 'more', tap: 'KeyN', label: 'ASCEND', sub: 'Levels, directives, masteries', show: () => mbOpen('KeyN'), unlock: 1 },
  { id: 'loadout', where: 'more', tap: 'KeyL', label: 'LOADOUT', sub: 'Switch to your next saved loadout', show: () => mbOpen('KeyL'), unlock: 1 },
  { id: 'guide', where: 'more', tap: 'KeyU', label: 'GUIDE', sub: 'Field Guide & tutorial', show: () => true },
  { id: 'search', where: 'more', tap: 'KeyI', label: 'FIND', sub: 'Search any building or street', show: () => true },
  { id: 'chat', where: 'more', tap: 'Enter', label: 'CHAT', sub: 'Message your room', show: () => mpOn() && !S.chatOff },
  { id: 'players', where: 'more', fn: () => { renderBoard(); $('board').classList.remove('hidden'); setTimeout(() => $('board').classList.add('hidden'), 5000); }, label: 'PLAYERS', sub: 'Who is in your room', show: () => !!MP.role },
];
for (const e of EMOTES) MB.defs.push({ id: 'emote' + e.id, where: 'more', emote: 1, tap: e.key, label: e.name.toUpperCase(), sub: 'Emote', show: (c) => c === 'foot' && unlocked('emote', e.id, e.req), unlock: e.id > 1 ? 1 : 0 });
MB.defs.push({ id: 'size', where: 'more', fn: () => { S.touchSize = { s: 'm', m: 'l', l: 's' }[S.touchSize]; saveSettings(); mbLayout(); mbRender(true); }, label: () => `SIZE ${S.touchSize.toUpperCase()}`, sub: 'Button size: small, medium, large', show: () => true, keepOpen: 1 });

// ---- building the buttons ----
const mbRoot = $('touchUI');
for (const old of ['tBtns', 'tTop']) { const el = $(old); if (el) el.remove(); }
const mbBox = (id) => { const d = document.createElement('div'); d.id = id; mbRoot.appendChild(d); return d; };
const mbAct = mbBox('mbAct'), mbAbil = mbBox('mbAbil'), mbTop = mbBox('mbTop'), mbMore = mbBox('mbMore');
mbMore.className = 'hidden'; mbMore.innerHTML = '<div class="mbMoreIn"><div class="mbMoreH"><b>ALL CONTROLS</b><button class="mbX">CLOSE</button></div><div class="mbGrid"></div><small class="mbNote">Buttons appear here and on screen as you unlock them. Finish contracts (JOBS) to unlock more.</small></div>';
mbMore.querySelector('.mbX').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); mbDrawer(false); });
function mbButton(d) {
  const b = document.createElement('button'); b.className = `mb ${d.where} ${d.big ? 'big' : ''} ${d.cls || ''}`; b.dataset.id = d.id;
  b.innerHTML = d.where === 'more' ? `<b></b><small>${d.sub || ''}</small>` : '<b></b>';
  const down = (e) => {
    e.preventDefault(); e.stopPropagation(); AU.init(); b.classList.add('down');
    if (b.classList.contains('new')) { b.classList.remove('new'); if (!G.touchSeen.includes(d.id)) { G.touchSeen.push(d.id); saveGame(); } }
    if (d.where === 'more' && !d.keepOpen) mbDrawer(false);
    if (d.hold === 'fire') { mouseDown = true; TOUCH.fire = true; return; }
    if (d.hold) { if (d.hold === 'ShiftLeft') TOUCH.boostBtn = true; mbKey('keydown', d.hold); return; }
    if (d.tap) { mbTap(d.tap); return; }
    if (d.fn) d.fn();
  };
  const upE = (e) => {
    e.preventDefault(); b.classList.remove('down');
    if (d.hold === 'fire') { mouseDown = false; TOUCH.fire = false; return; }
    if (d.hold) { if (d.hold === 'ShiftLeft') { TOUCH.boostBtn = false; keys.ShiftLeft = false; } mbKey('keyup', d.hold); }
  };
  b.addEventListener('pointerdown', down); b.addEventListener('pointerup', upE); b.addEventListener('pointercancel', upE); b.addEventListener('lostpointercapture', upE);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  (d.where === 'act' ? mbAct : d.where === 'abil' ? mbAbil : d.where === 'top' ? mbTop : mbMore.querySelector('.mbGrid')).appendChild(b);
  MB.els.set(d.id, b); return b;
}
for (const d of MB.defs) mbButton(d);
function mbDrawer(on) { MB.drawerOpen = on; mbMore.classList.toggle('hidden', !on); if (on) mbRender(true); }
// device slots: tap them in the hotbar
$('hotbar').addEventListener('pointerdown', (e) => {
  if (!TOUCH.on || !running || paused) return; const s = e.target.closest('[data-hs]'); if (!s) return;
  e.preventDefault(); e.stopPropagation(); s.classList.add('tap'); setTimeout(() => s.classList.remove('tap'), 150); mbTap('Digit' + (+s.dataset.hs + 1));
});

// ---- layout: the right-hand cluster is an arc around FIRE ----
const MB_SLOTS = [[0, 0], [2.15, 4], [1.95, 47], [2.0, 88], [3.1, 24], [3.15, 54], [3.2, 84], [4.2, 14], [4.25, 40], [4.3, 66]];
function mbLayout() {
  const k = { s: 0.85, m: 1, l: 1.18 }[S.touchSize];
  MB.u = clamp(Math.min(innerWidth, innerHeight) * 0.125 * k, 40, 76);
  document.documentElement.style.setProperty('--mbu', MB.u + 'px');
}
addEventListener('resize', () => { mbLayout(); MB.t = 0; });  // MB.t = time of the last refresh (0 = refresh now)
mbLayout();
function mbRender(force) {
  if (!TOUCH.on) return;
  const c = mbCtx(), u = MB.u, B = u * 1.45, cx = 14 + B / 2;
  let ai = 0;
  if (!G.touchSeen) G.touchSeen = MB.defs.filter(d => d.unlock && ['foot', 'car', 'jet'].some(k => { try { return d.show(k); } catch (e) { return false; } })).map(d => d.id);
  for (const d of MB.defs) {
    const b = MB.els.get(d.id); let vis = false;
    try { vis = !!d.show(c); } catch (e) { vis = false; }
    if (d.where === 'act' && vis && ai >= MB_SLOTS.length) vis = false;
    b.classList.toggle('hidden', !vis); if (!vis) continue;
    const lab = typeof d.label === 'function' ? d.label(c) : d.label; const le = b.firstChild; if (le.textContent !== lab) { le.textContent = lab; if (d.where !== 'more' && d.where !== 'top') { const n = Math.max(...lab.split(' ').map(w => w.length)); le.style.fontSize = n > 5 ? `calc(var(--mbu)*${(d.big ? 0.25 : d.where === 'abil' ? 0.17 : 0.2) * 5.4 / n})` : ''; } }
    if (d.cd) { const f = d.cd(); b.style.setProperty('--cd', f); b.classList.toggle('cool', f > 0); }
    if (d.unlock && !G.touchSeen.includes(d.id) && !b.classList.contains('new')) {
      b.classList.add('new');
      if (!MB.toasted.has(d.id) && running) { MB.toasted.add(d.id); toast(`New button unlocked: ${lab}${d.where === 'more' ? ' (in MORE)' : ''}`, 'gold'); }
    }
    if (d.where === 'act') {
      const [R, a] = MB_SLOTS[ai++], s = (d.big ? (ai === 1 ? B : u * 1.22) : u), r = a * Math.PI / 180;
      b.style.width = b.style.height = s + 'px';
      b.style.right = (cx + R * u * Math.cos(r) - s / 2) + 'px'; b.style.bottom = (cx + R * u * Math.sin(r) - s / 2) + 'px';
    }
  }
  // MORE shows a dot when something new is inside
  MB.els.get('more').classList.toggle('dot', MB.defs.some(d => d.where === 'more' && d.unlock && !G.touchSeen.includes(d.id) && MB.els.get(d.id).classList.contains('new')));
}
const _updateEnvMB = updateEnv;
updateEnv = function (dt) { _updateEnvMB(dt); const now = performance.now(); if (TOUCH.on && running && now - MB.t > 200) { MB.t = now; safe('touch buttons', () => mbRender()); } };
const _setTouchMB = setTouch;
setTouch = function (on) { _setTouchMB(on); if (!on) mbDrawer(false); MB.t = 0; mbLayout(); safe('touch buttons', () => mbRender(true)); };
const _closePanelMB = closePanel; closePanel = function (id) { _closePanelMB(id); MB.t = 0; };
const _openPanelMB2 = openPanel; openPanel = function (id) { _openPanelMB2(id); if (TOUCH.on) mbDrawer(false); };
// unlock cards tell touch players which button to tap
const MB_UNLOCK_BTN = { armory: 'SHOP (top)', hub: 'HUB (top)', market: 'STOCKS (in MORE)', arena: 'ARENAS (in MORE) and DRONE', build: 'BUILD', ascend: 'ASCEND and LOADOUT (in MORE)' };
const _showUnlockMB = showUnlock;
showUnlock = function (j) { _showUnlockMB(j); if (TOUCH.on && MB_UNLOCK_BTN[j.id]) unlockCard.insertAdjacentHTML('beforeend', `<em class="mbTip">Tap the glowing ${MB_UNLOCK_BTN[j.id]} button</em>`); };
// phones: suggest landscape once
let mbTurnHint = false;
GAME.on('start', () => { setTimeout(() => { if (TOUCH.on && innerHeight > innerWidth && !mbTurnHint) { mbTurnHint = true; toast('Tip: turn your phone sideways for the best view', ''); } mbRender(true); }, 1500); });
Object.assign(window.__AETH, { MB, mbRender, mbDrawer, mbCtx, setTouch });
GUIDE.push({ id: 'touchctl', t: 'Phone & tablet controls', ic: 'crit', h: () => `
  <ul><li>Left stick moves (push it all the way forward to sprint). Drag anywhere else on the screen to look around.</li>
  <li>The buttons on the right change with what you're doing: on foot, driving, flying, building, decorating, building a race course or racing. The gold ACTION button relabels itself: ENTER, EXIT, TALK, SHOP or USE.</li>
  <li>New buttons appear as you unlock things: SHOP and HUB after your first contracts, BUILD, ARENAS, STOCKS and ASCEND later, and HOOK, EMP, CHRONO, DECOY, MISSILE and JET when you buy them in the Armory. A new button glows with a NEW badge until you tap it.</li>
  <li>Tap a device slot in the hotbar to use it. MORE (top) has everything else: stocks, arenas, ascension, loadouts, this guide, search, chat, emotes and the button size (S, M or L).</li>
  <li>Touch controls switch on by themselves on phones and tablets. You can turn them on or off in Pause → Settings.</li></ul>` });
