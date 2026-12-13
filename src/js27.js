// ================= NEW-PLAYER JOURNEY · CHAT SAFETY · ACCESSIBILITY & CONTROLS =================

// ---------- 1) Pilot Journey: features unlock step by step for new players ----------
// Nothing is removed: everything unlocks after a few contracts, and "Show everything" (Accessibility & Controls) unlocks all at once.
const JOURNEY = [
  { at: 1, id: 'armory', name: 'Nexus Armory', keys: ['KeyB'], panels: ['shop'], text: 'Spend your credits on new devices, upgrades, vehicles and paint. Press B.' },
  { at: 2, id: 'hub', name: 'The Hub', keys: ['KeyO'], panels: ['hub'], text: 'Daily events and rewards, the season pass, your wardrobe, pets, the item shop and achievements. Press O.' },
  { at: 3, id: 'market', name: 'AetherX & properties', keys: ['KeyX'], panels: ['market'], text: 'Trade shares on the stock exchange and buy properties that pay you over time. Press X.' },
  { at: 4, id: 'arena', name: 'Sky Arenas & Sky Royale', keys: ['KeyY', 'KeyP'], panels: ['arena'], text: 'Fight AI pilots or friends in floating arenas, or drop into Sky Royale, the battle royale. Press Y. P spawns practice drones.' },
  { at: 6, id: 'build', name: 'Build mode', keys: ['KeyC'], panels: [], text: 'On foot, press C to build walls, floors, ramps, glass and lights anywhere in the city. F edits, G paints.' },
  { at: 8, id: 'ascend', name: 'Ascension & loadouts', keys: ['KeyN', 'KeyL'], panels: ['ascend'], text: 'Endless levels, directives and masteries (N), and saved device loadouts (L).' },
];
S.showAll = S.showAll ?? false;
const journeyDone = () => S.showAll || (G.done | 0) >= 10 || (G.lvl | 0) >= 6 || (G.story | 0) >= 3;
G.unlocked = Array.isArray(G.unlocked) ? G.unlocked : [];
// players who already explored before this update keep everything
if (!G.journeyV) { G.journeyV = 1; if ((G.done | 0) > 0 || (G.stats && G.stats.earned > 5000) || (G.tut && G.tut.done)) G.unlocked = JOURNEY.map(j => j.id); }
const isUnlocked = (j) => journeyDone() || G.unlocked.includes(j.id) || (G.done | 0) >= j.at;
const lockedByKey = (code) => JOURNEY.find(j => j.keys.includes(code) && !isUnlocked(j));
function lockMsg(j) { const n = j.at - (G.done | 0); toast(`${j.name} unlocks after ${n} more contract${n === 1 ? '' : 's'} (J). Or turn on "Show everything" in Pause → Accessibility & Controls.`, ''); }
keyGate = (e) => {
  if (!running || e.repeat) return false;
  if (e.code === 'KeyC' && P.mode !== 'foot') return false; // C is "fly down" in the jet
  const j = lockedByKey(e.code); if (!j) return false;
  if (!paused) lockMsg(j); return true;
};
const _openPanelJ = openPanel;
openPanel = function (id) { const j = JOURNEY.find(x => x.panels.includes(id) && !isUnlocked(x)); if (j && running) { lockMsg(j); return; } return _openPanelJ(id); };
// celebrate unlocks with a card
const unlockCard = document.createElement('div'); unlockCard.id = 'unlockCard'; unlockCard.className = 'hidden'; $('hud').appendChild(unlockCard);
let unlockT = 0;
function showUnlock(j) {
  unlockCard.innerHTML = `<small>NEW UNLOCKED</small><b>${j.name}</b><span>${j.text}</span>`; unlockCard.classList.remove('hidden');
  clearTimeout(unlockT); unlockT = setTimeout(() => unlockCard.classList.add('hidden'), 9000);
  AU.chime(660, 990); setTimeout(() => AU.chime(990, 1480), 180);
}
setInterval(() => {
  if (!running) return;
  for (const j of JOURNEY) if (!G.unlocked.includes(j.id) && isUnlocked(j)) { G.unlocked.push(j.id); saveGame(); if (!journeyDone() || (G.done | 0) === j.at) showUnlock(j); break; }
}, 1000);
// new players get a shorter tutorial (the basics); everything else is introduced when it unlocks
if (!journeyDone() && (!G.tut || (!G.tut.done && (G.tut.i | 0) === 0))) {
  const advanced = ['Visit the Nexus Armory', 'Open the stock exchange', 'Buy a share', 'Check Ascension', 'Open the Hub'];
  for (let i = TUT.length - 1; i >= 0; i--) if (advanced.includes(TUT[i].t)) TUT.splice(i, 1);
}
// "next unlock" hint on the contract board
const _renderJobsJ = renderJobs;
renderJobs = function () {
  _renderJobsJ();
  if (journeyDone() || jobTab !== 'board') return;
  const next = JOURNEY.find(j => !isUnlocked(j)); if (!next) return;
  const n = next.at - (G.done | 0);
  $('jobItems').insertAdjacentHTML('afterbegin', `<div class="journey-hint"><b>PILOT JOURNEY</b> Finish ${n} more contract${n === 1 ? '' : 's'} to unlock <em>${next.name}</em>. <span>${JOURNEY.filter(isUnlocked).length}/${JOURNEY.length} unlocked</span></div>`);
};

// ---------- 2) Chat safety: word filter, hide chat, mute players ----------
S.chatFilter = S.chatFilter ?? true; S.chatOff = S.chatOff ?? false;
const BAD = ['fuck', 'fuk', 'fck', 'shit', 'sh1t', 'bitch', 'b1tch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'wanker', 'twat', 'retard', 'nigg', 'fag', 'kys', 'kill yourself'];
const badRe = new RegExp('(' + BAD.map(w => w.split('').map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '+').join('[\\s._-]*')).join('|') + ')', 'gi');
const cleanChat = (t) => S.chatFilter ? String(t).replace(badRe, (m) => '*'.repeat(Math.min(m.length, 8))) : String(t);
G.muted = Array.isArray(G.muted) ? G.muted.slice(0, 200) : [];
const _addChatJ = addChat;
addChat = function (info, text) {
  if (info) {
    if (S.chatOff && info.name !== MP.name) return;
    if (G.muted.includes(String(info.name).toLowerCase()) && info.name !== MP.name) return;
    text = cleanChat(text);
  }
  return _addChatJ(info, text);
};
// remote player names on tags also pass the filter
const _nameOfJ = nameOf; nameOf = function (id) { return cleanChat(_nameOfJ(id)); };

// ---------- 3) Accessibility: UI size, colour assist, calm camera ----------
S.uiScale = S.uiScale || 1; S.colorAssist = S.colorAssist || 'off'; S.calm = S.calm ?? false;
// daltonisation: C = I + E (I - Sim), applied to the whole screen with an SVG colour matrix
const SIM = { rg: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]], by: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]] };
const ERRM = { rg: [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]], by: [[1, 0, 0.7], [0, 1, 0.7], [0, 0, 0]] };
function daltonMatrix(kind) {
  const Sm = SIM[kind], E = ERRM[kind], D = [0, 1, 2].map(i => [0, 1, 2].map(j => (i === j ? 1 : 0) - Sm[i][j]));
  const C = [0, 1, 2].map(i => [0, 1, 2].map(j => (i === j ? 1 : 0) + E[i][0] * D[0][j] + E[i][1] * D[1][j] + E[i][2] * D[2][j]));
  return C.map(r => [...r.map(v => v.toFixed(4)), 0, 0]).flat().concat([0, 0, 0, 1, 0]).join(' ');
}
const svgNS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute';
svg.innerHTML = `<filter id="cbRG" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${daltonMatrix('rg')}"/></filter><filter id="cbBY" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${daltonMatrix('by')}"/></filter>`;
document.body.appendChild(svg);
function applyAccess() {
  document.documentElement.style.setProperty('--ui', S.uiScale);
  document.body.style.filter = S.colorAssist === 'rg' ? 'url(#cbRG)' : S.colorAssist === 'by' ? 'url(#cbBY)' : '';
}
applyAccess();
const _updateCameraJ = updateCamera;
updateCamera = function (dt) { if (S.calm) { camS.shake = 0; camS.fovKick = 0; } return _updateCameraJ(dt); };

// ---------- 4) Key remapping ----------
S.keymap = isObj(S.keymap) ? S.keymap : {}; // logical code -> physical code
function rebuildKeymap() { KEYMAP.phys = {}; for (const [L, Pk] of Object.entries(S.keymap)) if (Pk && Pk !== L) KEYMAP.phys[Pk] = L; }
rebuildKeymap();
const physOf = (L) => S.keymap[L] || L;
const REMAPPABLE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyF', 'KeyV', 'KeyH', 'KeyQ', 'KeyE', 'KeyG', 'KeyR', 'KeyT', 'KeyZ', 'KeyC', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyJ', 'KeyM', 'KeyB', 'KeyO', 'KeyY', 'KeyN', 'KeyL', 'KeyI', 'KeyU', 'KeyK', 'KeyX', 'KeyP', 'Tab'];
const keyLabel = (code) => { const e = KB[code]; if (!e) return code; const l = e[1]; return typeof l === 'string' ? l : Object.values(l).filter(Boolean).join(' / '); };
const prettyKey = (code) => code.replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl').replace('Space', 'Space').replace('Backquote', '`');
function bindKey(L, Pk) {
  // swap with whatever logical key currently lives on that physical key
  const oldP = physOf(L);
  const other = Object.keys(KB).find(k => k !== L && physOf(k) === Pk);
  S.keymap[L] = Pk; if (other) S.keymap[other] = oldP;
  for (const k of Object.keys(S.keymap)) if (S.keymap[k] === k) delete S.keymap[k];
  rebuildKeymap(); saveSettings();
}

// ---------- the panel: Pause → Accessibility & Controls ----------
const acc = document.createElement('div'); acc.id = 'access'; acc.className = 'screen hidden';
acc.innerHTML = `<div class="card glass acc-card"><div class="asc-head"><h1>ACCESSIBILITY &amp; CONTROLS</h1><button class="btn" id="accClose">CLOSE</button></div><div id="accBody"></div></div>`;
document.body.appendChild(acc); PANELS.push('access');
let rebinding = null; keyRebinding = () => !!rebinding;
function renderAccess() {
  const b = $('accBody');
  b.innerHTML = `<div class="acc-grid">
  <div class="acc-sec"><h3>SCREEN</h3>
    <div class="set">Interface size <span><input type="range" id="aUi" min="0.75" max="1.5" step="0.05" value="${S.uiScale}"> <b id="aUiV">${Math.round(S.uiScale * 100)}%</b></span></div>
    <div class="set">Colour assist <select id="aCb"><option value="off">Off</option><option value="rg">Red-green (protan/deutan)</option><option value="by">Blue-yellow (tritan)</option></select></div>
    <div class="set">Calm camera (no shake or zoom kicks) <input type="checkbox" id="aCalm" ${S.calm ? 'checked' : ''}></div>
    <h3>CHAT</h3>
    <div class="set">Filter bad words <input type="checkbox" id="aFilter" ${S.chatFilter ? 'checked' : ''}></div>
    <div class="set">Hide everyone's chat <input type="checkbox" id="aChatOff" ${S.chatOff ? 'checked' : ''}></div>
    <div id="aPlayers"></div>
    <h3>PILOT JOURNEY</h3>
    <div class="set">Show everything (skip step-by-step unlocks) <input type="checkbox" id="aAll" ${S.showAll ? 'checked' : ''}></div>
    <div class="note">${journeyDone() ? 'Everything is unlocked.' : `Unlocked so far: ${JOURNEY.filter(isUnlocked).map(j => j.name).join(', ') || 'the basics'}. Next: ${(JOURNEY.find(j => !isUnlocked(j)) || {}).name || '—'}.`}</div>
  </div>
  <div class="acc-sec"><h3>KEY BINDINGS <small>click a key, then press the new one · Esc cancels</small></h3>
    <div class="acc-keys">${REMAPPABLE.filter(k => KB[k]).map(k => `<div class="acc-k ${physOf(k) !== k ? 'changed' : ''}"><span>${escH(keyLabel(k))}</span><button class="kbtn ${rebinding === k ? 'wait' : ''}" data-rb="${k}">${rebinding === k ? 'press a key…' : prettyKey(physOf(k))}</button></div>`).join('')}</div>
    <div class="center"><button class="btn ghost" id="aReset">RESET ALL KEYS</button></div>
    <div class="note">Hints around the game still show the original keys. Moving a key onto one that's in use swaps the two.</div>
  </div></div>`;
  $('aCb').value = S.colorAssist;
  $('aUi').oninput = () => { S.uiScale = +$('aUi').value; $('aUiV').textContent = Math.round(S.uiScale * 100) + '%'; applyAccess(); saveSettings(); };
  $('aCb').onchange = () => { S.colorAssist = $('aCb').value; applyAccess(); saveSettings(); };
  $('aCalm').onchange = () => { S.calm = $('aCalm').checked; saveSettings(); };
  $('aFilter').onchange = () => { S.chatFilter = $('aFilter').checked; saveSettings(); };
  $('aChatOff').onchange = () => { S.chatOff = $('aChatOff').checked; saveSettings(); };
  $('aAll').onchange = () => { S.showAll = $('aAll').checked; saveSettings(); renderAccess(); };
  $('aReset').onclick = () => { S.keymap = {}; rebuildKeymap(); saveSettings(); renderAccess(); };
  b.querySelectorAll('[data-rb]').forEach(x => x.onclick = () => { rebinding = x.dataset.rb; renderAccess(); });
  // players in the room: mute / unmute
  const pl = [...MP.players.values()];
  $('aPlayers').innerHTML = mpOn() && pl.length ? `<h3>PLAYERS IN THIS ROOM</h3>${pl.map(p => { const n = String(p.info.name); const m = G.muted.includes(n.toLowerCase()); return `<div class="set"><span style="color:${p.info.col}">${escH(cleanChat(n))}</span><button class="btn ghost" data-mute="${escH(n)}">${m ? 'UNMUTE' : 'MUTE'}</button></div>`; }).join('')}` : (G.muted.length ? `<h3>MUTED PLAYERS</h3>${G.muted.map(n => `<div class="set"><span>${escH(n)}</span><button class="btn ghost" data-mute="${escH(n)}">UNMUTE</button></div>`).join('')}` : '');
  b.querySelectorAll('[data-mute]').forEach(x => x.onclick = () => { const n = x.dataset.mute.toLowerCase(), i = G.muted.indexOf(n); if (i >= 0) G.muted.splice(i, 1); else G.muted.push(n); saveGame(); renderAccess(); });
}
addEventListener('keydown', (e) => {
  if (!rebinding) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.code !== 'Escape') { if (['Escape', 'Backquote', 'Enter'].includes(e.code)) { toast('That key is reserved', 'red'); } else bindKey(rebinding, e.code); }
  rebinding = null; renderAccess();
}, true);
$('accClose').onclick = () => { rebinding = null; closePanel('access'); };
const _openPanelAcc = openPanel; openPanel = function (id) { _openPanelAcc(id); if (id === 'access') renderAccess(); };
(() => { const row = $('pause') && $('pause').querySelector('.center'); if (!row || $('accBtn')) return; const b = document.createElement('button'); b.className = 'btn'; b.id = 'accBtn'; b.textContent = 'ACCESSIBILITY & CONTROLS'; b.onclick = () => { closePanel('pause'); openPanel('access'); }; row.insertBefore(b, row.firstChild ? row.firstChild.nextSibling : null); })();
// save codes keep journey progress and muted players
const _hubFromSaveJ = hubFromSave;
hubFromSave = function (g, merge) { _hubFromSaveJ(g, merge); if (Array.isArray(g.unlocked)) G.unlocked = [...new Set([...(merge ? G.unlocked : []), ...g.unlocked.filter(x => JOURNEY.some(j => j.id === x))])]; if (Array.isArray(g.muted)) G.muted = [...new Set([...(merge ? G.muted : []), ...g.muted.map(x => String(x).toLowerCase().slice(0, 16))])].slice(0, 200); saveGame(); };
Object.assign(window.__AETH, { JOURNEY, isUnlocked, journeyDone, cleanChat, bindKey, KEYMAP, renderAccess, openPanel, addChat });
