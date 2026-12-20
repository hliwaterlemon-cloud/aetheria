// ================= FIRST-PERSON VIEW =================
// Press . (period) or scroll all the way in to see through your pilot's eyes; scroll out (or press . again) to go back.
// On foot: eye-level camera with a weapon in your hand that bobs as you walk and kicks back when you fire.
// In a car: a driver's view over the bonnet. In a hover jet: a cockpit view from the nose.
// It switches to third person by itself for emotes, when you're knocked out, and in build-from-above moments, then
// comes back. Other players still see your full pilot. Saved in your settings; touch screens get a VIEW button.

const VIEW = { fp: !!S.firstPerson, dist3: 6.5, bob: 0, kick: 0, lastCd: 0, hidPM: false, vm: null };
function fpWanted() { return VIEW.fp && !P.dead && !(EMO && EMO.cur); }
function setFirstPerson(on, quiet) {
  on = !!on; if (on === VIEW.fp) return;
  VIEW.fp = on; S.firstPerson = on; saveSettings();
  if (on) { VIEW.dist3 = Math.max(2.5, camS.dist); camS.dist = 0.6; }
  else camS.dist = Math.max(2.5, VIEW.dist3 || 6.5);
  if (!quiet) toast(on ? 'First-person view · press . or scroll out to go back' : 'Third-person view', '');
}
// the weapon you see in your hand
function fpViewModel() {
  const g = new THREE.Group();
  const m = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.6, emissive: e ? c : 0x000000, emissiveIntensity: e });
  const box = (w, h, d, x, y, z, mat) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); g.add(o); return o; };
  const body = m(0x2a3442), dark = m(0x161c24), glow = m(0x5ee7ff, 1.6), glove = m(0x3b4a5c);
  box(0.09, 0.11, 0.42, 0, 0, -0.1, body);                       // receiver
  box(0.05, 0.05, 0.3, 0, 0.02, -0.42, dark);                    // barrel
  box(0.07, 0.07, 0.05, 0, 0.02, -0.58, body);                   // muzzle
  box(0.012, 0.02, 0.36, 0.047, 0.03, -0.12, glow);              // energy strip
  box(0.012, 0.02, 0.36, -0.047, 0.03, -0.12, glow);
  box(0.06, 0.13, 0.08, 0, -0.1, 0.02, dark);                    // grip
  box(0.1, 0.1, 0.12, 0, -0.13, 0.04, glove);                    // hand
  box(0.04, 0.035, 0.1, 0, 0.075, -0.05, dark);                  // sight
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 10; o.material.depthTest = true; } });
  g.visible = false; camera.add(g); return g;
}
// cockpits shown in place of the vehicle's outside while in first person (drawn on top so walls never cut into them)
function fpCockpitModels() {
  const mat = (c, e = 0, o = 1) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.4, emissive: e ? c : 0, emissiveIntensity: e, transparent: true, opacity: o, depthTest: false, depthWrite: false });
  const box = (g, w, h, d, x, y, z, m, rz = 0, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.renderOrder = 999; g.add(o); return o; };
  const dark = mat(0x141a22), trim = mat(0x2c3a4a), glow = mat(0x5ee7ff, 1.8), amber = mat(0xffc35a, 1.6);
  // car: windscreen pillars, roof edge, dashboard, steering wheel
  const car = new THREE.Group();
  box(car, 0.05, 1.3, 0.05, -1.05, 0.1, -0.9, dark, -0.38); box(car, 0.05, 1.3, 0.05, 1.05, 0.1, -0.9, dark, 0.38);
  box(car, 2.6, 0.06, 0.1, 0, 0.66, -0.95, dark);
  box(car, 2.8, 0.3, 0.5, 0, -0.5, -0.85, dark, 0, -0.25); box(car, 2.8, 0.025, 0.04, 0, -0.36, -0.72, glow);
  box(car, 0.22, 0.06, 0.02, 0.3, -0.35, -0.7, amber);
  const wheel = new THREE.Group(); wheel.position.set(0, -0.3, -0.62); wheel.rotation.x = -0.4; car.add(wheel);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 28), trim); ring.renderOrder = 999; wheel.add(ring);
  for (const a of [0, 2.1, -2.1]) { const sp = box(wheel, 0.15, 0.02, 0.02, Math.cos(a + Math.PI / 2) * 0.08, Math.sin(a + Math.PI / 2) * 0.08, 0, trim); sp.rotation.z = a + Math.PI / 2; }
  box(wheel, 0.05, 0.05, 0.03, 0, 0, 0, glow);
  car.userData.wheel = wheel; car.visible = false; camera.add(car);
  // jet: canopy frame and instrument panel
  const jet = new THREE.Group();
  box(jet, 0.022, 1.5, 0.022, -1.0, 0.2, -0.95, dark, -0.3); box(jet, 0.022, 1.5, 0.022, 1.0, 0.2, -0.95, dark, 0.3);
  box(jet, 0.018, 0.018, 1.2, 0, 0.72, -0.8, dark);
  box(jet, 2.8, 0.3, 0.5, 0, -0.56, -0.9, dark, 0, -0.3);
  for (const x of [-0.42, 0, 0.42]) box(jet, 0.22, 0.1, 0.02, x, -0.4, -0.74, glow);
  box(jet, 0.012, 0.09, 0.01, 0, 0.03, -0.9, mat(0x7dff8a, 1.6, 0.8)); box(jet, 0.09, 0.012, 0.01, 0, 0.03, -0.9, mat(0x7dff8a, 1.6, 0.8));
  jet.visible = false; camera.add(jet);
  return { car, jet };
}
function fpCockpit(dt, off) {
  if (!VIEW.cock) VIEW.cock = fpCockpitModels();
  const inCar = !off && P.mode === 'car' && P.veh, inJet = !off && P.mode === 'jet' && P.veh;
  VIEW.cock.car.visible = !!inCar; VIEW.cock.jet.visible = !!inJet;
  if (inCar) VIEW.cock.car.userData.wheel.rotation.z = (P.veh.steer || 0) * 1.6;
  // the vehicle's outside is hidden while you sit in it
  const v = (inCar || inJet) ? P.veh : null;
  if (VIEW.hidV && VIEW.hidV !== v) { VIEW.hidV.m.g.visible = true; VIEW.hidV = null; }
  if (v && v.m.g.visible) { v.m.g.visible = false; VIEW.hidV = v; }
}
const _fpV = new THREE.Vector3(), _fpD = new THREE.Vector3();
const _updateCameraFP = updateCamera;
updateCamera = function (dt) {
  _updateCameraFP(dt);
  const on = fpWanted() && running;
  if (!VIEW.vm) VIEW.vm = fpViewModel();
  // player model: hidden only while we look through its eyes
  if (on && P.mode === 'foot') { if (PM.g.visible) { PM.g.visible = false; VIEW.hidPM = true; } }
  else if (VIEW.hidPM) { VIEW.hidPM = false; if (P.mode === 'foot' && !P.dead) PM.g.visible = true; }
  VIEW.vm.visible = on && P.mode === 'foot' && !BM.on;
  if (!on) { fpCockpit(dt, true); return; }
  const dir = _fpD.set(Math.sin(camS.yaw) * Math.cos(camS.pitch), Math.sin(camS.pitch), Math.cos(camS.yaw) * Math.cos(camS.pitch));
  if (P.mode === 'foot') {
    const spd = Math.hypot(P.vel.x, P.vel.z), ground = P.onGround !== false;
    VIEW.bob += dt * (ground ? Math.min(spd, 14) * 1.15 : 0);
    const bobY = ground ? Math.sin(VIEW.bob) * Math.min(spd, 10) * 0.006 : 0, bobX = ground ? Math.cos(VIEW.bob * 0.5) * Math.min(spd, 10) * 0.004 : 0;
    camera.position.copy(P.pos).add(_fpV.set(0, 1.66 + bobY, 0)).addScaledVector(dir.clone().setY(0).normalize(), 0.12);
    camera.position.x += -Math.cos(camS.yaw) * bobX; camera.position.z += Math.sin(camS.yaw) * bobX;
    // weapon: sways with walking, kicks when you fire
    if (P.fireCd > VIEW.lastCd + 0.02) VIEW.kick = 1; VIEW.lastCd = P.fireCd; VIEW.kick = Math.max(0, VIEW.kick - dt * 9);
    VIEW.vm.position.set(0.3 + bobX * 2, -0.27 + bobY * 1.5 - VIEW.kick * 0.02, -0.62 + VIEW.kick * 0.06);   // kept past the camera's near plane
    VIEW.vm.rotation.set(VIEW.kick * 0.12, 0.05, 0); VIEW.vm.scale.setScalar(0.72);
  } else if (P.mode === 'car') {
    // driver's seat: the view follows the car (look around with the mouse; it eases back when you let go)
    const v = P.veh;
    if (camS.mouseIdle > 0.3) { camS.yaw = dampAng(camS.yaw, v.yaw, 10, dt); camS.pitch = damp(camS.pitch, -0.05, 6, dt); }
    const fw = _fpV.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));
    camera.position.copy(v.pos).addScaledVector(fw, 0.05); camera.position.y += 1.18;
    camera.position.x += Math.cos(v.yaw) * 0.32; camera.position.z -= Math.sin(v.yaw) * 0.32;   // driver sits on the left
    dir.set(Math.sin(camS.yaw) * Math.cos(camS.pitch), Math.sin(camS.pitch), Math.cos(camS.yaw) * Math.cos(camS.pitch));
  } else if (P.veh) {
    // cockpit: mounted in the jet, so it climbs, dives and banks with it
    const v = P.veh; v.m.g.updateMatrixWorld(); camera.position.copy(_fpV.set(0, 0.85, 0.9)).applyMatrix4(v.m.g.matrixWorld);
  }
  if (camS.shake > 0) camera.position.add(_fpV.set(mr(-1, 1), mr(-1, 1), mr(-1, 1)).multiplyScalar(camS.shake * 0.12));
  camera.lookAt(camera.position.x + dir.x * 10, camera.position.y + dir.y * 10, camera.position.z + dir.z * 10);
  if (P.mode === 'car' && P.veh) camera.rotateZ(-P.veh.m.body.rotation.z * 1.5);
  else if (P.mode === 'jet' && P.veh) camera.rotateZ(-(P.veh.roll || 0));
  fpCockpit(dt);
};
// aiming: in first person nothing sits between you and the crosshair, so close hits count
const _updateAimFP = updateAim;
updateAim = function () {
  _updateAimFP();
  if (!fpWanted() || P.mode !== 'foot') return;
  const o = camera.position, d = camera.getWorldDirection(aimDir);
  let t = rayCols(o, d, 700);
  for (const dr of drones) { const oc = _fpV.subVectors(dr.g.position, o); const tc = oc.dot(d); if (tc < 0) continue; if (oc.lengthSq() - tc * tc < 2.6 && tc < t) { t = tc; aimDroneHit = dr; } }
  aimPoint.copy(o).addScaledVector(d, Math.max(t, 1.5));
};
// scroll all the way in → first person; scroll out → third person
addEventListener('wheel', (e) => {
  if (!running || paused || P.mode !== 'foot') return;
  if (VIEW.fp && e.deltaY > 0) { e.stopImmediatePropagation(); setFirstPerson(false); camS.dist = 2.5; return; }
  if (!VIEW.fp && e.deltaY < 0 && camS.dist <= 2.5) { e.stopImmediatePropagation(); VIEW.dist3 = 2.5; setFirstPerson(true); }
  if (VIEW.fp) e.stopImmediatePropagation();
}, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (!running || paused || e.repeat || e.code !== 'Period') return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  setFirstPerson(!VIEW.fp);
}, true);
// interiors shorten the camera; keep first person intact across doors
GAME.on('start', () => { if (VIEW.fp) { VIEW.dist3 = 6.5; camS.dist = 0.6; } });
// controls lists, touch button, settings
KB.Period = ['view', 'View', 'Switch between first-person and third-person view (or scroll all the way in / out).', 'fcj'];
REMAPPABLE.push('Period');
if (typeof MB !== 'undefined' && MB.defs) {
  const d = { id: 'view', where: 'top', fn: () => setFirstPerson(!VIEW.fp), label: () => VIEW.fp ? '1ST' : '3RD', show: (c) => c !== 'dead' };
  MB.defs.splice(MB.defs.findIndex(x => x.id === 'bag'), 0, d); const b = mbButton(d); $('mbTop').insertBefore(b, MB.els.get('bag'));
}
(() => {
  const fov = $('sFov') && $('sFov').closest('.set'); if (!fov) return;
  const row = document.createElement('div'); row.className = 'set';
  row.innerHTML = 'First-person view <small style="opacity:.7">(. key, or scroll all the way in)</small> <span><input type="checkbox" id="sFP"></span>';
  fov.parentNode.insertBefore(row, fov.nextSibling);
  const cb = $('sFP'); cb.checked = VIEW.fp; cb.onchange = () => setFirstPerson(cb.checked, true);
  const _openPanelFP = openPanel; openPanel = function (id) { _openPanelFP(id); cb.checked = VIEW.fp; };
})();
Object.assign(window.__AETH, { VIEW, setFirstPerson, updateCamera, updateAim });
Object.defineProperty(window.__AETH, 'PM', { get: () => PM, configurable: true });
