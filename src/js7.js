
// ================= VISUAL KEYBOARD & MOUSE CONTROLS =================
const KB_CATS = {
  move: { name: 'Movement', col: '#5ee7ff' }, combat: { name: 'Combat', col: '#ff5a76' }, ability: { name: 'Abilities', col: '#b48cff' },
  device: { name: 'Devices', col: '#ffd36b' }, vehicle: { name: 'Vehicles', col: '#9dff5a' }, menu: { name: 'Menus', col: '#8fb4cc' },
};
// per key: [category, label, details, modes] — modes: f = on foot, c = car, j = hover jet, m = menus/anywhere; label may differ per mode
const KB = {
  Escape: ['menu', 'Pause', 'Pause menu, settings, multiplayer and save codes.', 'fcjm'],
  Digit1: ['device', 'Slot 1', 'Use the device in loadout slot 1 (Blink Drive to start).', 'fcj'],
  Digit2: ['device', 'Slot 2', 'Use the device in loadout slot 2. Equip devices in the Armory (B).', 'fcj'],
  Digit3: ['device', 'Slot 3', 'Use the device in loadout slot 3.', 'fcj'],
  Digit4: ['device', 'Slot 4', 'Use the device in loadout slot 4.', 'fcj'],
  Tab: ['menu', 'Players', 'Hold to see everyone in your multiplayer room.', 'fcjm'],
  KeyQ: ['ability', 'Shield', 'Aegis shield bubble — blocks all damage for a few seconds.', 'fcj'],
  KeyW: ['move', { f: 'Fwd', c: 'Gas', j: 'Thrust' }, { f: 'Walk / run forward.', c: 'Accelerate the car.', j: 'Fly forward where the camera looks.' }, 'fcj'],
  KeyE: ['ability', 'Hook', 'Fire the grapple hook at a building and zip to it (shop unlock).', 'f'],
  KeyR: ['vehicle', 'Car jump', 'Hop your car into the air (Car Jump Jets, shop).', 'c'],
  KeyT: ['ability', 'Chrono', 'Slow down the world for 6 seconds (shop unlock).', 'fcj'],
  KeyA: ['move', { f: 'Left', c: 'Steer L', j: 'Slide L' }, { f: 'Move left.', c: 'Steer left.', j: 'Slide left.' }, 'fcj'],
  KeyS: ['move', { f: 'Back', c: 'Brake', j: 'Brake' }, { f: 'Move backward.', c: 'Brake, then reverse.', j: 'Slow down / reverse thrust.' }, 'fcj'],
  KeyD: ['move', { f: 'Right', c: 'Steer R', j: 'Slide R' }, { f: 'Move right.', c: 'Steer right.', j: 'Slide right.' }, 'fcj'],
  KeyF: ['vehicle', { f: 'Enter', c: 'Exit', j: 'Exit' }, { f: 'Get into the nearest car or hover jet. At a building door: go inside. Indoors: use the elevator, open caches, interact.', c: 'Get out of the car.', j: 'Jump out of the hover jet (use your jetpack!).' }, 'fcj'],
  KeyG: ['ability', 'EMP', 'EMP shockwave that fries drones within 70 m (shop unlock).', 'fcj'],
  KeyH: ['vehicle', 'Jet', 'Summon your personal hover jet (shop unlock).', 'f'],
  KeyJ: ['menu', 'Jobs', 'Contract board, milestones and career stats.', 'fcjm'],
  KeyK: ['menu', 'Keys', 'Show this keyboard.', 'fcjm'],
  KeyI: ['menu', 'Search', 'Address search: find any building, street or landmark by name, see what it is, set a waypoint or take a sky-taxi.', 'fcjm'],
  KeyY: ['menu', 'Arenas', 'Sky Arenas menu: join a free-for-all clash with other players. Press again inside to leave.', 'fcjm'],
  KeyP: ['combat', 'Practice', 'Spawn a practice drone (Shift+P: elite). No bounty or salvage, and it can\'t knock you out.', 'fcj'],
  KeyU: ['menu', 'Guide', 'Field Guide: everything about AETHERIA, plus the interactive tutorial.', 'fcjm'],
  KeyN: ['menu', 'Ascend', 'Ascension: endless Aether levels, directives and unlimited mastery upgrades.', 'fcjm'],
  KeyL: ['device', 'Loadout', 'Switch to your next saved device loadout. Build, rename and equip loadouts in the Armory (B) → Loadouts.', 'fcj'],
  Enter: ['menu', 'Chat', 'Type a message to everyone in your multiplayer room.', 'fcjm'],
  ShiftLeft: ['move', { f: 'Sprint', c: 'Nitro', j: 'Boost' }, { f: 'Run faster; dash in the air.', c: 'Boost the car.', j: 'Afterburner for top speed.' }, 'fcj'],
  KeyZ: ['ability', 'Decoy', 'Drop a hologram that drones attack for 8 s (shop unlock).', 'fcj'],
  KeyX: ['menu', 'Stock', 'AetherX stock exchange.', 'fcjm'],
  KeyC: ['move', 'Down', 'Fly the hover jet downward.', 'j'],
  KeyV: ['vehicle', 'Car', 'Summon an auto-car next to you.', 'f'],
  KeyB: ['menu', 'Shop', 'Nexus Armory: devices, upgrades, vehicles, perks, properties.', 'fcjm'],
  KeyM: ['menu', 'Map', 'Full city map with contracts, gates, lifts and drones.', 'fcjm'],
  ControlLeft: ['move', 'Down', 'Fly the hover jet downward (same as C).', 'j'],
  Space: ['move', { f: 'Jump · hold = jetpack', c: 'Handbrake drift', j: 'Climb' }, { f: 'Tap to jump. Hold in the air for the jetpack; with no fuel left and the glider, hold to glide.', c: 'Handbrake for drifting — drifts pay stunt cash.', j: 'Fly straight up.' }, 'fcj'],
};
const MOUSE = {
  look: ['move', 'Look & aim', 'Move the mouse to turn the camera and aim. Click the game first to capture the mouse.', 'fcj'],
  lmb: ['combat', { f: 'Fire blaster', c: '—', j: 'Fire wing guns' }, { f: 'Hold the LEFT mouse button to fire your plasma blaster.', c: 'No weapons while driving.', j: 'Hold the LEFT mouse button to fire the jet’s guns.' }, 'fj'],
  rmb: ['combat', 'Missile', 'RIGHT mouse button (right-click): homing micro-missile with splash damage. Needs the Micro-Missile Pod from the Armory.', 'fj'],
  wheel: ['menu', 'Zoom', 'Scroll the mouse wheel to zoom the camera in and out (on foot).', 'f'],
};
const KB_ROWS = [
  [['Escape', 'Esc', 1.2], ['', '', 0.4], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['Digit4', '4'], ['Digit5', '5'], ['Digit6', '6'], ['Digit7', '7'], ['Digit8', '8'], ['Digit9', '9'], ['Digit0', '0'], ['Minus', '-'], ['Equal', '='], ['Backspace', '⌫', 1.6]],
  [['Tab', 'Tab', 1.5], ['KeyQ', 'Q'], ['KeyW', 'W'], ['KeyE', 'E'], ['KeyR', 'R'], ['KeyT', 'T'], ['KeyY', 'Y'], ['KeyU', 'U'], ['KeyI', 'I'], ['KeyO', 'O'], ['KeyP', 'P'], ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.3]],
  [['CapsLock', 'Caps', 1.8], ['KeyA', 'A'], ['KeyS', 'S'], ['KeyD', 'D'], ['KeyF', 'F'], ['KeyG', 'G'], ['KeyH', 'H'], ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyL', 'L'], ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter', 2]],
  [['ShiftLeft', 'Shift', 2.3], ['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyC', 'C'], ['KeyV', 'V'], ['KeyB', 'B'], ['KeyN', 'N'], ['KeyM', 'M'], ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'Shift', 2.5]],
  [['ControlLeft', 'Ctrl', 1.5], ['MetaLeft', 'Win', 1.2], ['AltLeft', 'Alt', 1.2], ['Space', 'Space', 6.6], ['AltRight', 'Alt', 1.2], ['ControlRight', 'Ctrl', 2.3]],
];
// Mac layout: same physical key codes, Mac legends (control ⌃ / option ⌥ / command ⌘, delete, return)
const KB_ROWS_MAC = [
  [['Escape', 'esc', 1.2], ['', '', 0.4], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['Digit4', '4'], ['Digit5', '5'], ['Digit6', '6'], ['Digit7', '7'], ['Digit8', '8'], ['Digit9', '9'], ['Digit0', '0'], ['Minus', '-'], ['Equal', '='], ['Backspace', 'delete', 1.6]],
  [['Tab', 'tab ⇥', 1.5], ['KeyQ', 'Q'], ['KeyW', 'W'], ['KeyE', 'E'], ['KeyR', 'R'], ['KeyT', 'T'], ['KeyY', 'Y'], ['KeyU', 'U'], ['KeyI', 'I'], ['KeyO', 'O'], ['KeyP', 'P'], ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.3]],
  [['CapsLock', 'caps ⇪', 1.8], ['KeyA', 'A'], ['KeyS', 'S'], ['KeyD', 'D'], ['KeyF', 'F'], ['KeyG', 'G'], ['KeyH', 'H'], ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyL', 'L'], ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'return', 2]],
  [['ShiftLeft', '⇧ shift', 2.3], ['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyC', 'C'], ['KeyV', 'V'], ['KeyB', 'B'], ['KeyN', 'N'], ['KeyM', 'M'], ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', '⇧ shift', 2.5]],
  [['Fn', 'fn', 1], ['ControlLeft', '⌃ control', 1.35], ['AltLeft', '⌥ option', 1.3], ['MetaLeft', '⌘ command', 1.6], ['Space', 'space', 5.3], ['MetaRight', '⌘ command', 1.6], ['AltRight', '⌥ option', 1.3], ['ArrowLeft', '◀', 0.5], ['ArrowDown', '▼', 0.5], ['ArrowRight', '▶', 0.5]],
];
// Mac-specific wording where it differs from a PC
const KB_MAC_TXT = {
  ControlLeft: 'Fly the hover jet downward (same as C). On a Mac this is control ⌃, not command ⌘.',
};
const MOUSE_MAC = {
  look: ['TRACKPAD', 'Slide one finger on the trackpad to look and aim. Click the game first to capture the pointer.'],
  lmb: ['CLICK', 'Click (press down) the trackpad with one finger. Keep it pressed to keep firing.'],
  rmb: ['TWO-FINGER CLICK', 'Click with two fingers, or hold control ⌃ and click (on foot). Homing micro-missile — needs the Micro-Missile Pod from the Armory.'],
  wheel: ['TWO-FINGER SCROLL', 'Swipe two fingers up or down to zoom the camera (on foot).'],
};
const KB_IS_MAC = /Mac|iPhone|iPad/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent);
let kbLayout = (() => { try { return localStorage.getItem('aeth_kblayout') || (KB_IS_MAC ? 'mac' : 'pc'); } catch (e) { return KB_IS_MAC ? 'mac' : 'pc'; } })();
const kbPick = (v, mode) => (v && typeof v === 'object') ? (v[mode] || v.f) : v;
const KBS = {};
function buildKeyboard(el, startMode) {
  const st = KBS[el.id] = { mode: startMode || 'f', hover: null };
  const draw = () => {
    const mode = st.mode, mac = kbLayout === 'mac';
    const keyHtml = (code, cap, w = 1) => {
      if (!code) return `<div class="kk gap" style="flex:${w} 1 0"></div>`;
      const b = KB[code]; const on = b && (b[3].includes(mode) || (mode === 'm' && b[3].includes('m')));
      const c = b ? KB_CATS[b[0]].col : '';
      const lab = b ? kbPick(b[1], mode === 'm' ? 'f' : mode) : '';
      return `<div class="kk ${b ? 'bound' : ''} ${on ? 'on' : ''}" data-k="${code}" style="flex:${w} 1 0;${b ? `--kc:${c}` : ''}"><span class="cap">${cap.replace(/^([⌃⌥⌘⇧])\s(.+)$/, '<i class="sym">$1</i><span class="wd"> $2</span>')}</span>${b && on ? `<span class="act">${lab}</span>` : ''}</div>`;
    };
    const mouse = (id, x, y, w, h, rx) => { const b = MOUSE[id]; const on = b[3].includes(mode === 'm' ? 'f' : mode); return `<rect class="mb ${on ? 'on' : ''}" data-m="${id}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" style="--kc:${KB_CATS[b[0]].col}"/>`; };
    const mlab = (id, x, y, anchor, pre = '') => { const b = MOUSE[id]; const on = b[3].includes(mode === 'm' ? 'f' : mode); return on ? `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${KB_CATS[b[0]].col}">${pre}${kbPick(b[1], mode === 'm' ? 'f' : mode)}</text>` : ''; };
    el.innerHTML = `
      <div class="kbtabs">${[['f', 'ON FOOT'], ['c', 'CAR'], ['j', 'HOVER JET'], ['m', 'MENUS']].map(([m, n]) => `<button class="chip ${mode === m ? 'on' : ''}" data-mode="${m}">${n}</button>`).join('')}<span class="kbsep"></span><span class="kbos">${[['pc', '⊞ PC'], ['mac', '⌘ MAC']].map(([l, n]) => `<button class="chip ${kbLayout === l ? 'on' : ''}" data-layout="${l}">${n}</button>`).join('')}</span></div>
      <div class="kbwrap">
        <div class="kbd ${mac ? 'mac' : ''}">${(mac ? KB_ROWS_MAC : KB_ROWS).map(r => `<div class="krow">${r.map(k => keyHtml(k[0], k[1], k[2] || 1)).join('')}</div>`).join('')}</div>
${mac ? `
        <svg class="mouse pad" viewBox="0 0 260 300">
          <rect x="10" y="14" width="240" height="170" rx="20" class="mbody ${MOUSE.look[3].includes(mode === 'm' ? 'f' : mode) ? 'on' : ''}" data-m="look" style="--kc:${KB_CATS.move.col}"/>
          <g class="gest ${MOUSE.lmb[3].includes(mode === 'm' ? 'f' : mode) ? 'on' : ''}" data-m="lmb" style="--kc:${KB_CATS.combat.col}"><rect x="24" y="110" width="66" height="62" rx="12" class="mb ${MOUSE.lmb[3].includes(mode === 'm' ? 'f' : mode) ? 'on' : ''}" style="--kc:${KB_CATS.combat.col}"/><circle cx="57" cy="134" r="9" class="dot"/><text x="57" y="164" text-anchor="middle" class="mcap sm">1 click</text></g>
          <g class="gest" data-m="rmb"><rect x="97" y="110" width="66" height="62" rx="12" class="mb ${MOUSE.rmb[3].includes(mode === 'm' ? 'f' : mode) ? 'on' : ''}" style="--kc:${KB_CATS.combat.col}"/><circle cx="119" cy="134" r="8" class="dot"/><circle cx="141" cy="134" r="8" class="dot"/><text x="130" y="164" text-anchor="middle" class="mcap sm">2 click</text></g>
          <g class="gest" data-m="wheel"><rect x="170" y="110" width="66" height="62" rx="12" class="mb ${MOUSE.wheel[3].includes(mode === 'm' ? 'f' : mode) ? 'on' : ''}" style="--kc:${KB_CATS.menu.col}"/><circle cx="192" cy="138" r="7" class="dot"/><circle cx="214" cy="138" r="7" class="dot"/><path d="M203 118l-6 7h12z M203 158l-6-7h12z" class="dot"/><text x="203" y="168" text-anchor="middle" class="mcap sm">scroll</text></g>
          <text x="130" y="60" text-anchor="middle" class="mcap">TRACKPAD</text>
          ${mlab('look', 130, 88, 'middle')}
          ${mlab('lmb', 130, 222, 'middle', 'Click: ')}${mlab('rmb', 130, 246, 'middle', '2-finger click: ')}${mlab('wheel', 130, 270, 'middle', '2-finger scroll: ')}
        </svg>` : `
        <svg class="mouse" viewBox="0 0 200 290">
          <path d="M100 18c-36 0-58 26-58 66v62c0 40 24 66 58 66s58-26 58-66V84c0-40-22-66-58-66z" class="mbody ${MOUSE.look[3].includes(mode === 'm' ? 'f' : mode) ? 'on' : ''}" data-m="look" style="--kc:${KB_CATS.move.col}"/>
          ${mouse('lmb', 46, 22, 50, 66, 22)}${mouse('rmb', 104, 22, 50, 66, 22)}${mouse('wheel', 93, 40, 14, 30, 7)}
          ${mlab('lmb', 100, 236, 'middle', 'L-click: ')}${mlab('rmb', 100, 256, 'middle', 'R-click: ')}${mlab('wheel', 100, 276, 'middle', 'Wheel: ')}${mlab('look', 100, 170, 'middle')}
          <text x="71" y="60" text-anchor="middle" class="mcap">L</text><text x="129" y="60" text-anchor="middle" class="mcap">R</text>
        </svg>`}
      </div>
      <div class="kbinfo"><b class="kbk"></b><span class="kbd2">Hover a glowing key or mouse button to see what it does.</span></div>
      ${mac ? `<div class="kbmac"><b>MAC TIPS</b> Use <b>control ⌃</b> (not command ⌘) to fly down · Avoid <b>⌘W</b> / <b>⌘Q</b> while playing — they close the tab or the browser · Two-finger click = right-click · If the pointer escapes in Safari, click the game again.</div>` : ''}
      <div class="kblegend">${Object.values(KB_CATS).map(c => `<span><i style="background:${c.col};box-shadow:0 0 8px ${c.col}"></i>${c.name}</span>`).join('')}</div>`;
    el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { st.mode = b.dataset.mode; draw(); });
    el.querySelectorAll('[data-layout]').forEach(b => b.onclick = () => { kbLayout = b.dataset.layout; try { localStorage.setItem('aeth_kblayout', kbLayout); } catch (e) { } for (const id in KBS) { const o = $(id); if (o) buildKeyboard(o, KBS[id].mode); } });
    const info = (name, b, macTxt) => {
      const m = st.mode === 'm' ? 'f' : st.mode;
      el.querySelector('.kbk').textContent = name; el.querySelector('.kbk').style.color = KB_CATS[b[0]].col;
      el.querySelector('.kbd2').textContent = `${kbPick(b[1], m)} — ${macTxt || kbPick(b[2], m)}`;
    };
    el.querySelectorAll('[data-k]').forEach(k => k.onmouseenter = () => { const b = KB[k.dataset.k]; if (b) info(k.querySelector('.cap').textContent.toUpperCase(), b, mac && KB_MAC_TXT[k.dataset.k]); });
    el.querySelectorAll('[data-m]').forEach(k => k.onmouseenter = (ev) => { ev.stopPropagation(); const id = k.dataset.m; if (mac) info(MOUSE_MAC[id][0], MOUSE[id], MOUSE_MAC[id][1]); else info({ lmb: 'LEFT CLICK', rmb: 'RIGHT CLICK', wheel: 'MOUSE WHEEL', look: 'MOUSE' }[id], MOUSE[id]); });
  };
  draw();
  return st;
}
function setKbMode(id, mode) { const st = KBS[id]; if (st && st.mode !== mode) { buildKeyboard($(id), mode); } }
// flash keys that the player presses while the overlay is open
addEventListener('keydown', (e) => { document.querySelectorAll(`.kk[data-k="${e.code}"]`).forEach(k => { k.classList.add('press'); setTimeout(() => k.classList.remove('press'), 160); }); });
buildKeyboard($('kbTitle'), 'f'); buildKeyboard($('kbPause'), 'f'); buildKeyboard($('kbOverlay'), 'f');
$('keysClose').onclick = () => closePanel('keys');
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyK' || !running || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) return;
  if ($('keys').classList.contains('hidden')) { if (paused) return; buildKeyboard($('kbOverlay'), P.mode === 'car' ? 'c' : P.mode === 'jet' ? 'j' : 'f'); openPanel('keys'); }
  else closePanel('keys');
});
