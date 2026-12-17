// ================= PVP AT SPEED =================
// Hitting a fast-moving friend used to be nearly impossible: a shot was re-played on the target's computer and
// checked against where they were THERE, which (after the trip through the server) was already 30-40 m away at jet
// speed. Now:
// - Favor the shooter: your own screen decides whether your shot hit (js2 → pvpSendHit). The target's computer
//   applies the damage it is told about (capped and rate-limited), and its copy of your bolt is just for show.
// - Other players are drawn where they are NOW (last update + their velocity), not where they were (js6).
// - Fast players get a slightly bigger hitbox (js6 mpRemoteHit), up to +2.5 m at very high speed.
// - Aim help: a shot fired with the crosshair on a player (or on their lead ring) goes to where it will meet them.
//   The cone is 2.5° for a still player and widens with their speed, up to 8.5°.
// - Lead marker: a ring in the player's colour shows where to aim so the bolt meets them.

const PV = { marks: new Map(), hitsIn: [], lastSnap: 0, sent: 0, got: 0, applied: 0 };
function pvpLead(from, p, spd) {
  // where the bolt meets them: two passes of "how long does the bolt take to get there"
  const L = p.pos.clone().setY(p.pos.y + (p.s && p.s.m === 'f' ? 1 : 0));
  if (!p.vel) return L;
  let t = L.distanceTo(from) / spd;
  for (let i = 0; i < 2; i++) { const q = L.clone().addScaledVector(p.vel, t); t = q.distanceTo(from) / spd; }
  return L.addScaledVector(p.vel, t);
}
function pvpAssist(from, dir, spd, spread) {
  if (!MP.players.size || P.dead) return dir;
  let best = null, bestA = 1e9;
  for (const p of MP.players.values()) {
    if (!p.s || p.s.d || !pvpWith(p)) continue;
    const L = pvpLead(from, p, spd), d = L.distanceTo(from); if (d > 500 || d < 2) continue;
    const body = p.pos.clone().setY(p.pos.y + (p.s.m === 'f' ? 1 : 0)).sub(from).normalize();
    // crosshair on the player OR on their lead ring both count as aiming at them
    const want = L.sub(from).normalize(), a = Math.min(Math.acos(clamp(want.dot(dir), -1, 1)), Math.acos(clamp(body.dot(dir), -1, 1)));
    const cone = (2.5 + Math.min(6, (p.s.sp || 0) / 18)) * Math.PI / 180 * (spread ? 0.6 : 1);   // 2.5° still, up to 8.5° for very fast players
    if (a < cone && a < bestA) { bestA = a; best = want; }
  }
  if (best) { dir.copy(best); PV.lastSnap = performance.now(); }
  return dir;
}
function pvpSendHit(p, b) {
  if (!mpOn() || !p || !p.id) return; PV.sent++;
  send({ t: 'hit', id: myId(), to: p.id, p: b.missile ? 0.3 : b.pv, mi: b.missile ? 1 : 0, ar: AR.cur ? AR.cur.id : 0 });
  $('cross').classList.add('hit'); setTimeout(() => $('cross').classList.remove('hit'), 90); AU.zap(320, 0.06, 0.06, 'square');
  if (p.tag) { p.tag.classList.add('hurt'); setTimeout(() => p.tag.classList.remove('hurt'), 150); }
}
function pvpTakeHit(m) {
  PV.got++;
  if (!running || P.dead || !pvpWithId(m.id) || (AR.cur && AR.prot > 0)) return;
  // a fair limit: no more than 25 hits a second from one player (a maxed blaster fires ~14 shots a second)
  const now = performance.now(); PV.hitsIn = PV.hitsIn.filter(h => now - h.t < 1000);
  if (PV.hitsIn.filter(h => h.id === m.id).length >= 25) return; PV.hitsIn.push({ id: m.id, t: now });
  const sh = MP.players.get(m.id); const at = sh ? sh.pos.clone() : curPos().clone();
  MP.lastHitBy = m.id; MP.lastHitT = U.time.value;
  if (P.shieldT > 0) P.shieldT = Math.max(0, P.shieldT - (m.mi ? 2.5 : 0.7));
  hurtPlayer(pvpShotDmg(m), at); PV.applied++;
  if (m.mi) explode(curPos().clone(), 0.8);
}
// lead markers
function pvpMarks() {
  const on = running && !paused && MP.players.size && !P.dead;
  const spd = P.mode === 'foot' ? 230 * (1 + 0.3 * up('rail')) : 300 * (1 + 0.3 * up('rail'));
  const from = P.mode === 'foot' ? P.pos.clone().setY(P.pos.y + 1.4) : (P.veh ? P.veh.pos.clone() : P.pos.clone());
  const seen = new Set();
  if (on) for (const [id, p] of MP.players) {
    if (!p.s || p.s.d || !pvpWith(p) || (p.s.sp || 0) < 12) continue;
    const L = pvpLead(from, p, spd), d = L.distanceTo(from); if (d > 600) continue;
    const v = L.clone().project(camera); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
    let el = PV.marks.get(id); if (!el) { el = document.createElement('div'); el.className = 'pvLead'; document.body.appendChild(el); PV.marks.set(id, el); }
    el.style.color = p.info.col; el.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px'; el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
    el.style.transform = `translate(-50%,-50%) scale(${clamp(1.4 - d / 500, 0.6, 1.3)})`; el.style.display = 'block'; seen.add(id);
  }
  for (const [id, el] of PV.marks) if (!seen.has(id)) { el.style.display = 'none'; if (!MP.players.has(id)) { el.remove(); PV.marks.delete(id); } }
}
const _updateEnvPV = updateEnv;
updateEnv = function (dt) { _updateEnvPV(dt); safe('lead markers', pvpMarks); };
Object.assign(window.__AETH, { PV, pvpLead, pvpAssist, pvpTakeHit, pvpSendHit, mpRemoteHit });
