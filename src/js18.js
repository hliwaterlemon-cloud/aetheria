// ================= GAME FEEL (damage numbers, hit/kill markers, kill feed, shake, FOV kick, panicking crowds) + TOUCH CONTROLS =================
const FX = { nums: [], layer: null };
FX.layer = document.createElement('div'); FX.layer.id = 'fxLayer'; $('hud').appendChild(FX.layer);
const killMark = document.createElement('div'); killMark.id = 'killMark'; killMark.innerHTML = '<i></i><i></i><i></i><i></i>'; $('hud').appendChild(killMark);
const feed = document.createElement('div'); feed.id = 'killFeed'; $('hud').appendChild(feed);
function dmgNumber(p, n, crit, col) {
  if (FX.nums.length > 40) { const o = FX.nums.shift(); o.el.remove(); }
  const el = document.createElement('div'); el.className = 'dmgn' + (crit ? ' crit' : ''); el.textContent = Math.round(n); if (col) el.style.color = col;
  FX.layer.appendChild(el); FX.nums.push({ el, p: p.clone(), t: 0, dx: mr(-0.8, 0.8) });
}
function feedLine(html) {
  const el = document.createElement('div'); el.className = 'kf'; el.innerHTML = html; feed.prepend(el);
  while (feed.children.length > 5) feed.lastChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 5000);
}
function updateFx(dt) {
  for (let i = FX.nums.length - 1; i >= 0; i--) {
    const o = FX.nums[i]; o.t += dt; o.p.y += dt * 2.2;
    const v = tmpV2.copy(o.p).project(camera);
    if (o.t > 0.9 || v.z > 1) { o.el.remove(); FX.nums.splice(i, 1); continue; }
    o.el.style.transform = `translate(${((v.x + 1) / 2 * innerWidth + o.dx * 30 * o.t).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) scale(${o.t < 0.1 ? 1.5 - o.t * 5 : 1})`;
    o.el.style.opacity = o.t > 0.6 ? (0.9 - o.t) / 0.3 : 1;
  }
}
const KIND_NAME = { golden: 'golden drone', elite: 'elite drone', boss: 'drone boss' };
const _hitDroneF = hitDrone;
hitDrone = function (d, dmg, p) {
  if (!d || d.hp <= 0) return _hitDroneF(d, dmg, p);
  const before = d.hp; _hitDroneF(d, dmg, p);
  const dealt = Math.max(0, before - Math.max(d.hp, 0));
  if (dealt > 0 && p) dmgNumber(p, dealt, d.frozen > 0 || dealt > 60, d.kind === 'golden' ? '#ffd36b' : null);
  if (d.hp <= 0 && before > 0) {
    killMark.classList.remove('on'); void killMark.offsetWidth; killMark.classList.add('on');
    camS.fovKick = Math.max(camS.fovKick, d.kind === 'boss' ? 8 : 3);
    const dist = d.g.position.distanceTo(P.pos); camS.shake = Math.max(camS.shake, clamp(0.6 - dist / 200, 0.08, 0.6));
    AU.zap(1400, 0.05, 0.07, 'triangle');
    if (!d.practice) feedLine(`<b>${escH(MP.name || 'You')}</b> <i>⨯</i> ${KIND_NAME[d.kind] || 'rogue drone'}`);
    panicAt(d.g.position, 60);
  }
};
// multiplayer kills go to the feed too
const _onMsgF = onMsg;
onMsg = function (m, c) {
  if (m && m.t === 'kill') { const by = m.by, vic = m.id; try { feedLine(`<b>${escH(nameOf(by))}</b> <i>⨯</i> ${escH(nameOf(vic))}${m.ar ? ' <small>arena</small>' : ''}`); } catch (e) { } }
  return _onMsgF(m, c);
};
const _hurtPlayerF = hurtPlayer;
hurtPlayer = function (dmg, from) { const hp = P.hp; _hurtPlayerF(dmg, from); if (P.hp < hp) { camS.fovKick = Math.min(camS.fovKick, -1.5); dmgNumber(P.pos.clone().setY(P.pos.y + 2.2), hp - Math.max(P.hp, 0), false, '#ff5a76'); } };
// FOV kick when boosting
setInterval(() => { if (running && !paused && keys.ShiftLeft && (P.mode !== 'foot' || !P.grounded)) camS.fovKick = Math.max(camS.fovKick, P.mode === 'car' ? 5 : 3); }, 100);

// ---- crowds react: people run from gunfire, explosions and speeding cars ----
TP.pan = new Float32Array(MAXC.peds);
function panicAt(p, r) {
  const n = Math.min(Q.peds | 0, MAXC.peds), r2 = r * r;
  for (let k = 0; k < n; k++) {
    const dx = TP.x[k] - p.x, dz = TP.z[k] - p.z; if (dx * dx + dz * dz > r2) continue;
    TP.pan[k] = 6 + Math.random() * 3;
    const away = TP.axis[k] === 0 ? Math.sign(dx) : Math.sign(dz); if (away) TP.dir[k] = away;
  }
}
const _stepAgentsF = stepAgents;
stepAgents = function (T, n, dt, kind, mesh, t) {
  if (kind !== 'ped') return _stepAgentsF(T, n, dt, kind, mesh, t);
  const boosted = [];
  for (let k = 0; k < n; k++) if (T.pan[k] > 0) { T.pan[k] -= dt; boosted.push(k); T.spd[k] *= 3.2; }
  _stepAgentsF(T, n, dt, kind, mesh, t);
  for (const k of boosted) T.spd[k] /= 3.2;
};
let panicT = 0;
const _updateFiringF = updateFiring;
updateFiring = function (dt) {
  const cd = P.fireCd; _updateFiringF(dt);
  if (P.fireCd > cd && (panicT -= 1) <= 0) { panicT = 4; panicAt(P.pos, 35); }   // just fired
  if (P.mode === 'car' && P.veh && Math.abs(P.veh.speed || 0) > 14 && P.veh.pos.y < 3) panicAt(P.veh.pos, 14);
  updateFx(dt);
};
Object.assign(window.__AETH, { dmgNumber, feedLine, panicAt });

// ================= TOUCH CONTROLS (phones, tablets, touch Chromebooks) =================
const TOUCH = { on: false, look: null, stick: null, fire: false };
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window && navigator.maxTouchPoints > 0;
const realPLE = Object.getOwnPropertyDescriptor(Document.prototype, 'pointerLockElement');
Object.defineProperty(document, 'pointerLockElement', { configurable: true, get() { return TOUCH.on && running ? renderer.domElement : realPLE.get.call(document); } });
const tpad = document.createElement('div'); tpad.id = 'touchUI'; tpad.className = 'hidden';
tpad.innerHTML = `<div id="tStick"><i></i></div>
<div id="tBtns">
  <button data-k="fire" class="tb big fire">FIRE</button><button data-k="Space" class="tb big">JUMP</button>
  <button data-k="ShiftLeft" class="tb">BOOST</button><button data-k="KeyF" class="tb">ENTER</button><button data-k="KeyC" class="tb">DOWN</button>
  <button data-k="Digit1" class="tb s">1</button><button data-k="Digit2" class="tb s">2</button><button data-k="Digit3" class="tb s">3</button><button data-k="Digit4" class="tb s">4</button>
</div>
<div id="tTop"><button data-k="Escape" class="tb s">❚❚</button><button data-k="KeyM" class="tb s">MAP</button><button data-k="KeyJ" class="tb s">JOBS</button><button data-k="KeyB" class="tb s">SHOP</button><button data-k="KeyO" class="tb s">HUB</button><button data-k="KeyV" class="tb s">CAR</button><button data-k="KeyQ" class="tb s">SHIELD</button><button data-k="KeyC" class="tb s">BUILD</button><button data-k="KeyR" class="tb s">TURN</button></div>`;
document.body.appendChild(tpad);
const keyEv = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
function setTouch(on) {
  TOUCH.on = on; S.touch = on; saveSettings(); tpad.classList.toggle('hidden', !on || !running);
  document.body.classList.toggle('touchmode', on);
}
tpad.querySelectorAll('[data-k]').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('touchstart', (e) => {
    e.preventDefault(); e.stopPropagation(); b.classList.add('down');
    if (k === 'fire') { mouseDown = true; TOUCH.fire = true; return; }
    if (k === 'Escape') { if (anyPanel()) { for (const id of PANELS) if (!$(id).classList.contains('hidden')) closePanel(id); } else openPanel('pause'); return; }
    keyEv('keydown', k);
  }, { passive: false });
  const up = (e) => { e.preventDefault(); b.classList.remove('down'); if (k === 'fire') { mouseDown = false; TOUCH.fire = false; return; } if (k !== 'Escape') keyEv('keyup', k); };
  b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
});
// left stick → WASD
const stick = $('tStick'), knob = stick.querySelector('i');
function stickMove(t) {
  const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2); const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
  knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`;
  const want = { KeyW: dy < -0.3, KeyS: dy > 0.3, KeyA: dx < -0.3, KeyD: dx > 0.3 };
  for (const k in want) if (!!keys[k] !== want[k]) keyEv(want[k] ? 'keydown' : 'keyup', k);
  if (m > 0.95 && dy < -0.5 && P.mode === 'foot') keys.ShiftLeft = true; else if (!TOUCH.boostBtn) keys.ShiftLeft = false;
}
stick.addEventListener('touchstart', (e) => { e.preventDefault(); TOUCH.stick = e.changedTouches[0].identifier; stickMove(e.changedTouches[0]); }, { passive: false });
stick.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === TOUCH.stick) stickMove(t); }, { passive: false });
const stickEnd = (e) => { for (const t of e.changedTouches) if (t.identifier === TOUCH.stick) { TOUCH.stick = null; knob.style.transform = ''; for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) if (keys[k]) keyEv('keyup', k); keys.ShiftLeft = false; } };
stick.addEventListener('touchend', stickEnd); stick.addEventListener('touchcancel', stickEnd);
// drag anywhere else to look
renderer.domElement.addEventListener('touchstart', (e) => { if (!TOUCH.on || paused) return; const t = e.changedTouches[0]; TOUCH.look = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: true });
renderer.domElement.addEventListener('touchmove', (e) => {
  if (!TOUCH.on || !TOUCH.look || paused) return;
  for (const t of e.changedTouches) if (t.identifier === TOUCH.look.id) {
    const k = 0.0055 * S.sens; camS.yaw -= (t.clientX - TOUCH.look.x) * k; camS.pitch -= (t.clientY - TOUCH.look.y) * k * (S.invert ? -1 : 1);
    camS.pitch = clamp(camS.pitch, P.mode === 'jet' ? -1.0 : -1.3, P.mode === 'jet' ? 1.0 : 1.2); camS.mouseIdle = 0; TOUCH.look.x = t.clientX; TOUCH.look.y = t.clientY;
  }
}, { passive: true });
renderer.domElement.addEventListener('touchend', (e) => { if (TOUCH.look) for (const t of e.changedTouches) if (t.identifier === TOUCH.look.id) TOUCH.look = null; }, { passive: true });
// settings toggle + auto-enable
function addTouchSetting() {
  const host = $('sStudyStart') ? $('sStudyStart').closest('.set') : null; if (!host || $('sTouch')) return;
  const row = document.createElement('div'); row.className = 'set'; row.innerHTML = `Touch controls (on-screen stick &amp; buttons) <input type="checkbox" id="sTouch">`;
  host.parentNode.insertBefore(row, host); $('sTouch').checked = TOUCH.on; $('sTouch').onchange = () => setTouch($('sTouch').checked);
}
setTimeout(addTouchSetting, 0);
const _startGameTouch = startGame;
startGame = function () { _startGameTouch(); if (S.touch === undefined ? isTouch : S.touch) setTouch(true); tpad.classList.toggle('hidden', !TOUCH.on); addTouchSetting(); };
const _openPanelTouch = openPanel; openPanel = function (id) { _openPanelTouch(id); if (TOUCH.on) tpad.classList.add('hidden'); if (id === 'pause') addTouchSetting(); };
const _closePanelTouch = closePanel; closePanel = function (id) { _closePanelTouch(id); if (TOUCH.on && !anyPanel() && running) tpad.classList.remove('hidden'); };
document.addEventListener('touchmove', (e) => { if (TOUCH.on && running && !anyPanel()) e.preventDefault(); }, { passive: false });
Object.assign(window.__AETH, { startGame, TOUCH, setTouch });
