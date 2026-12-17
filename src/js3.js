
// ================= UI HELPERS =================
function toast(msg, cls = '') {
  const box = $('toasts'); const d = document.createElement('div'); d.className = 'glass toast ' + cls; d.textContent = msg; box.appendChild(d);
  while (box.children.length > 4) box.removeChild(box.firstChild);
  setTimeout(() => { d.style.transition = 'opacity .4s'; d.style.opacity = 0; setTimeout(() => d.remove(), 450); }, 3200);
}
const fmtHour = (h) => { const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };
function curPos() { return P.mode === 'foot' ? P.pos : P.veh.pos; }

// ================= ECONOMY CORE =================
const rank = () => Math.floor(G.done / 5);
const rankName = () => ['ROOKIE', 'RUNNER', 'OPERATIVE', 'SPECIALIST', 'ACE', 'ELITE', 'VANGUARD', 'LEGEND', 'MYTHIC'][Math.min(8, Math.floor(rank() / 2))];
const payMult = () => (1 + Math.min(rank(), 20) * 0.04) * (1 + Math.min(G.streak, 10) * 0.1) * (1 + 0.06 * up('negot'));
function earn(n, src, cls = 'gold', msg, boosted) { n = Math.max(0, Math.round(n * (boosted ? 1 : 1 + 0.02 * mst('fortune')) * restMul())); G.credits += n; G.stats.earned += n; if (msg !== false) toast(msg || `+${n.toLocaleString()} CR · ${src}`, cls); gainXP(n / 5); return n; }

// ================= CONTRACT ENGINE =================
const CATS = {
  logistics: { name: 'LOGISTICS', css: '#5ee7ff', col: new THREE.Color(0.5, 2.4, 3.4) },
  transport: { name: 'TRANSPORT', css: '#7dff8a', col: new THREE.Color(0.8, 3.2, 1.2) },
  racing: { name: 'RACING', css: '#c6ff4d', col: new THREE.Color(2.2, 3.2, 0.6) },
  aerial: { name: 'AERIAL', css: '#ffd36b', col: new THREE.Color(3.2, 2.3, 0.7) },
  security: { name: 'SECURITY', css: '#ff5a76', col: new THREE.Color(3.4, 0.5, 0.7) },
  tech: { name: 'TECH', css: '#b48cff', col: new THREE.Color(2.2, 1.2, 3.4) },
};
const REQ_TXT = { any: 'ANY', foot: 'ON FOOT ONLY', car: 'CAR REQUIRED', jet: 'HOVER JET REQUIRED', ground: 'FOOT OR CAR' };
let contracts = [], mission = null, boardFilter = 'all';
const P3 = (x, y, z) => ({ x, y, z });
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const dist3 = (a, b) => Math.hypot(a.x - b.x, (a.y || 0) - (b.y || 0), a.z - b.z);
function randGround(minD, maxD, from) {
  for (let t = 0; t < 150; t++) { const s = mpick(groundSpots); const d = Math.hypot(s.x - from.x, s.z - from.z); if (d >= minD && d <= maxD) return P3(s.x, 0, s.z); }
  const s = mpick(groundSpots); return P3(s.x, 0, s.z);
}
const gpt = (a, b, f = curPos()) => randGround(a, b, f);
function pickNear(list, minD, maxD, from, map) { const c = list.filter(q => { const d = Math.hypot(q.x - from.x, q.z - from.z); return d >= minD && d <= maxD; }); const q = c.length ? mpick(c) : mpick(list); return map(q); }
const padPt = (a, b, f = curPos()) => pads.length ? pickNear(pads, a, b, f, q => P3(q.x, q.y, q.z)) : gpt(a, b, f);
const liftPt = (a, b, f = curPos()) => pickNear(lifts, a, b, f, q => P3(q.x, 0, q.z));
function towerTop(a, b, minH, f = curPos()) {
  const c = footprints.filter(q => q.h >= minH && q.h < 860).filter(q => { const d = Math.hypot(q.x - f.x, q.z - f.z); return d >= a && d <= b; });
  const q = c.length ? mpick(c) : mpick(footprints.filter(q => q.h >= minH && q.h < 860).concat(footprints).slice(0, 50)); return P3(q.x, topAt(q.x, q.z), q.z);
}
const gateFront = (g) => P3(g.x, 0, g.z - 10);
function nearestGateIdx(f) { let bi = 0, bd = 1e9; gateObjs.forEach((g, k) => { const d = Math.hypot(g.x - f.x, g.z - f.z); if (d < bd) { bd = d; bi = k; } }); return bi; }
function parkPts() { const out = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (blockType[j * N + i] === 1) out.push(P3(bc(i), 0, bc(j))); return out; }
function edgePt(f = curPos()) { const e = HALF + R / 2 + 45; const c = [P3(e, 0, clamp(f.z, -HALF, HALF)), P3(-e, 0, clamp(f.z, -HALF, HALF)), P3(clamp(f.x, -HALF, HALF), 0, e), P3(clamp(f.x, -HALF, HALF), 0, -e)]; const q = mpick(c); q.x += q.x === e || q.x === -e ? 0 : mr(-300, 300); q.z += q.z === e || q.z === -e ? 0 : mr(-300, 300); q.x = clamp(q.x, -e, e); q.z = clamp(q.z, -e, e); return q; }
const spireDeck = () => P3(spire.x + 30, 560, spire.z);
const spireBase = () => P3(spire.x - 46, 0, spire.z);
function maxTop(x, z, r = 14) { let t = 0; for (const [ox, oz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) t = Math.max(t, topAt(x + ox, z + oz)); return t; }
function airPt(f, minD, maxD, y0, y1) { const a = Math.random() * TAU, d = mr(minD, maxD); const x = clamp(f.x + Math.cos(a) * d, -HALF + 30, HALF - 30), z = clamp(f.z + Math.sin(a) * d, -HALF + 30, HALF - 30); let y = mr(y0, y1); const top = maxTop(x, z); if (y < top + 22) y = top + 26; return P3(x, y, z); }
function ringPath(n, f, y0, y1, s0, s1, turn = 0.75) {
  const pts = []; let h = camS.yaw, x = f.x + Math.sin(h) * 90, z = f.z + Math.cos(h) * 90, y = clamp(Math.max(f.y + 30, y0), y0, y1);
  for (let k = 0; k < n; k++) { const top = maxTop(x, z); if (y < top + 22) y = top + 26; pts.push(P3(x, y, z)); h += mr(-turn, turn); const st = mr(s0, s1); x = clamp(x + Math.sin(h) * st, -HALF + 40, HALF - 40); z = clamp(z + Math.cos(h) * st, -HALF + 40, HALF - 40); y = clamp(y + mr(-55, 55), y0, y1); }
  return pts;
}
function roadPath(n, f, maxSteps = 3, y = 0) {
  const pts = []; let i = clamp(Math.round((f.x + HALF) / B), 0, N), j = clamp(Math.round((f.z + HALF) / B), 0, N), axis = Math.random() < 0.5 ? 0 : 1;
  pts.push(P3(rc(i), y, rc(j)));
  for (let k = 0; k < n - 1; k++) {
    const steps = 1 + Math.floor(Math.random() * maxSteps); const dir = Math.random() < 0.5 ? -1 : 1;
    if (axis === 0) { let ni = i + dir * steps; if (ni < 0 || ni > N) ni = i - dir * steps; i = clamp(ni, 0, N); } else { let nj = j + dir * steps; if (nj < 0 || nj > N) nj = j - dir * steps; j = clamp(nj, 0, N); }
    pts.push(P3(rc(i), y, rc(j))); axis = 1 - axis;
  }
  return pts;
}
function perimeterPath(f) {
  const ring = []; const st = Math.max(2, Math.floor(N / 4));
  for (let i = 0; i < N; i += st) ring.push([i, 0]); for (let j = 0; j < N; j += st) ring.push([N, j]); for (let i = N; i > 0; i -= st) ring.push([i, N]); for (let j = N; j > 0; j -= st) ring.push([0, j]);
  let bi = 0, bd = 1e9; ring.forEach((q, k) => { const d = Math.hypot(rc(q[0]) - f.x, rc(q[1]) - f.z); if (d < bd) { bd = d; bi = k; } });
  const dir = Math.random() < 0.5 ? 1 : -1; const out = [];
  for (let k = 0; k <= ring.length; k++) { const q = ring[((bi + dir * k) % ring.length + ring.length) % ring.length]; out.push(P3(rc(q[0]), 0, rc(q[1]))); }
  return out;
}
function pathLen(pts, f = curPos()) { let l = 0, prev = f; for (const p of pts) { l += dist3(prev, p); prev = p; } return l; }
const SPD = { foot: 9, car: 30, jet: 60, any: 26, ground: 20 };
const est = (d, m) => d / (SPD[m] || 26);
// step factories
const sGo = (p, label, r = 8, mode) => ({ k: 'go', p, label, r, mode });
const sCk = (p, label) => ({ k: 'go', p, label, r: 12, mode: 'car', ckpt: true });
const sRing = (p, label) => ({ k: 'ring', p, label });
const sHold = (p, dur, label, r = 8, mode) => ({ k: 'hold', p, dur, label, r, mode, t: 0 });
const sKill = (p, n, label, o = {}) => ({ k: 'kill', p, n, label, killed: 0, spawned: false, o });
const sSurv = (p, dur, label, every = 7, r = 30) => ({ k: 'survive', p, dur, label, every, r, t: 0, sp: 0 });
const sCol = (pts, label, mode) => ({ k: 'collect', pts: pts.map(q => ({ ...q, got: false })), label, mode });
const sChase = (p, label) => ({ k: 'chase', p, label, spawned: false, drone: null, dead: false });
const sAlt = (y, label, mode) => ({ k: 'alt', y, label, mode });
const sSpd = (v, label, mode) => ({ k: 'speed', v, label, mode });
const sStunt = (kind, amt, label) => ({ k: 'stunt', kind, amt, label, acc: 0 });
const scatter = (c, n, rad, y0 = 1.4, y1 = 1.4) => Array.from({ length: n }, () => { const a = Math.random() * TAU, d = mr(rad * 0.25, rad); const x = clamp(c.x + Math.cos(a) * d, -HALF, HALF), z = clamp(c.z + Math.sin(a) * d, -HALF, HALF); const top = y1 > 5 ? maxTop(x, z, 6) : topAt(x, z); return P3(x, Math.max(top + 1.4, mr(y0, y1)), z); });
const C = (o) => o;

// 61 contract templates
const TPL = [
  // ---- LOGISTICS ----
  { id: 'courier', name: 'Courier Run', cat: 'logistics', req: 'any', gen() { const a = gpt(80, 450), b = gpt(500, 1500, a); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Pick up the parcel'), sGo(b, 'Deliver the parcel')], time: est(d, 'any') + 40, base: 220 + d * 0.5, desc: `Grab a quantum parcel and deliver it across the city — ${Math.round(d)} m.` }); } },
  { id: 'skyport', name: 'Skyport Express', cat: 'logistics', req: 'any', gen() { const a = gpt(80, 450), b = padPt(400, 1400, a); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Pick up the parcel'), sGo(b, 'Deliver to the rooftop skyport', 9)], time: est(d, 'any') + 70, base: 450 + d * 0.55, desc: 'Ground pickup, rooftop drop-off. Jetpack, grav lift, grapple or hover jet.' }); } },
  { id: 'relay', name: 'Rooftop Relay', cat: 'logistics', req: 'any', gen() { const a = padPt(50, 500), b = padPt(300, 900, a), c = padPt(300, 900, b); const d = pathLen([a, b, c]); return C({ steps: [sGo(a, 'Collect the relay case', 9), sGo(b, 'Hand-off at skyport 2', 9), sGo(c, 'Final skyport', 9)], time: est(d, 'jet') + 80, base: 650 + d * 0.5, desc: 'Hop a sealed case across three rooftop skyports.' }); } },
  { id: 'fragile', name: 'Fragile Quantum Core', cat: 'logistics', req: 'any', gen() { const a = gpt(80, 400), b = gpt(500, 1300, a); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Pick up the quantum core'), sGo(b, 'Deliver gently')], time: est(d, 'any') + 55, base: (220 + d * 0.5) * 1.7, noDamage: true, noCrash: true, desc: 'One bump and the core decoheres. No damage, no crashes.' }); } },
  { id: 'medrush', name: 'Medical Rush', cat: 'logistics', req: 'any', gen() { const a = gpt(100, 400), b = P3(spawnPoint().x, 0, spawnPoint().z); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Collect the organ cooler'), sGo(b, 'Rush it to Central Med Bay', 10)], time: est(d, 'any') * 0.85 + 25, base: 450 + d * 0.75, desc: 'A transplant cooler must reach Central Plaza fast. Tight timer.' }); } },
  { id: 'multidrop', name: 'Multi-Drop Route', cat: 'logistics', req: 'any', gen() { const a = gpt(50, 300); const s = [a]; for (let k = 0; k < 4; k++) s.push(gpt(250, 600, s[s.length - 1])); const d = pathLen(s); return C({ steps: [sGo(a, 'Load the van'), ...s.slice(1).map((p, k) => sGo(p, `Drop ${k + 1} of 4`))], time: est(d, 'any') + 70, base: 520 + d * 0.45, desc: 'Load up and make four deliveries in order.' }); } },
  { id: 'bay', name: 'Bayfront Drop', cat: 'logistics', req: 'any', gen() { const a = gpt(80, 350), b = edgePt(a); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Pick up the marine sensor'), sGo(b, 'Deliver to the sea wall promenade', 12)], time: est(d, 'any') + 45, base: 300 + d * 0.5, desc: 'Take a sensor buoy to the promenade on the bay.' }); } },
  { id: 'summit', name: 'Spire Summit Delivery', cat: 'logistics', req: 'any', gen() { const a = gpt(80, 400), b = spireDeck(); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Pick up the champagne crate'), sGo(b, 'Deliver to the Aether Spire deck (560 m)', 12)], time: est(d, 'jet') + 100, base: 900 + d * 0.5, desc: 'VIP gala at the top of the Aether Spire. Fly it up 560 m.' }); } },
  { id: 'hotpotato', name: 'Hot Potato', cat: 'logistics', req: 'any', gen() { const a = gpt(30, 160), b = gpt(250, 450, a); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Grab the overheating battery'), sGo(b, 'Dump it at the coolant station')], time: d / 28 + 14, base: 380 + d * 0.6, desc: 'An unstable battery. Very short timer, very short trip.' }); } },
  { id: 'pouch', name: 'Diplomatic Pouch', cat: 'logistics', req: 'any', gen() { const k = nearestGateIdx(curPos()); const a = gateFront(gateObjs[k]), b = gateFront(gateObjs[(k + 2) % gateObjs.length]); const d = pathLen([a]) + 120; return C({ steps: [sGo(a, 'Receive the pouch at the gate'), sGo(b, 'Deliver at the far gate', 10)], time: est(d, 'any') + 70, base: 650, desc: 'Gate to gate across the city. Teleport gates are your friend.' }); } },
  { id: 'freight', name: 'Bulk Freight', cat: 'logistics', req: 'car', gen() { const a = gpt(60, 350), b = gpt(900, 1800, a); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Load freight (in a car)', 9, 'car'), sGo(b, 'Unload at the depot', 10, 'car')], time: est(d, 'car') + 35, base: 320 + d * 0.5, desc: 'Too heavy to carry — haul it by car.' }); } },
  { id: 'market', name: 'Night Market Run', cat: 'logistics', req: 'any', gen() { const c = gpt(150, 500); const pts = scatter(c, 4, 120); const b = gpt(400, 900, c); const d = pathLen([c, b]) + 400; return C({ steps: [sCol(pts, 'Collect 4 spice crates'), sGo(b, 'Deliver to the noodle bar')], time: est(d, 'any') + 80, base: 600 + d * 0.3, desc: 'Gather four crates around a district, then deliver them.' }); } },
  // ---- TRANSPORT ----
  { id: 'airtaxi', name: 'Air Taxi', cat: 'transport', req: 'jet', gen() { const a = gpt(100, 500), b = padPt(500, 1500, a); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Land near the passenger', 10, 'jet'), sGo(b, 'Fly them to the rooftop', 12, 'jet')], time: est(d, 'jet') + 60, base: 600 + d * 0.6, desc: 'A passenger needs a hover jet to a rooftop skyport.' }); } },
  { id: 'taxi', name: 'Street Taxi', cat: 'transport', req: 'car', gen() { const a = gpt(60, 400), b = gpt(500, 1400, a); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Pick up the fare', 9, 'car'), sGo(b, 'Drop them off', 9, 'car')], time: est(d, 'car') + 35, base: 300 + d * 0.5, desc: 'Classic cab fare. Hail, drive, drop.' }); } },
  { id: 'vip', name: 'VIP Limousine', cat: 'transport', req: 'car', gen() { const a = gpt(60, 400), b = gpt(600, 1400, a); const d = pathLen([a, b]); return C({ steps: [sGo(a, 'Collect the VIP', 9, 'car'), sGo(b, 'Smooth ride to the gala', 9, 'car')], time: est(d, 'car') + 60, base: 600 + d * 0.8, noDamage: true, noCrash: true, desc: 'A celebrity in the back seat. No crashes, no scratches.' }); } },
  { id: 'tour', name: 'Grand City Tour', cat: 'transport', req: 'any', gen() { const parks = parkPts(); const s = [spireBase(), gateFront(mpick(gateObjs)), parks.length ? mpick(parks) : gpt(200, 700), edgePt()]; s.sort(() => Math.random() - 0.5); const d = pathLen(s); return C({ steps: s.map((p, k) => sGo(p, `Landmark ${k + 1} of 4`, 14)), time: est(d, 'any') + 100, base: 700 + d * 0.4, desc: 'Show a tourist the spire, a gate, a park and the bay.' }); } },
  { id: 'shuttle', name: 'Commuter Shuttle', cat: 'transport', req: 'car', gen() { const s = [gpt(60, 300)]; for (let k = 0; k < 3; k++) s.push(gpt(300, 700, s[s.length - 1])); const d = pathLen(s); return C({ steps: s.map((p, k) => sGo(p, k ? `Stop ${k} of 3` : 'Board passengers', 9, 'car')), time: est(d, 'car') + 50, base: 450 + d * 0.5, desc: 'Run a shuttle route with three stops.' }); } },
  { id: 'latework', name: 'Late for Work', cat: 'transport', req: 'car', gen() { const b = gpt(600, 1200); const d = pathLen([b]); return C({ steps: [sGo(b, 'Get them to the office!', 10, 'car')], time: d / 33 + 10, base: 380 + d * 0.6, desc: 'An exec overslept. You have barely enough time.' }); } },
  // ---- RACING ----
  { id: 'race', name: 'Street Race', cat: 'racing', req: 'car', gen() { const p = roadPath(8, curPos()); const d = pathLen(p); return C({ steps: p.map((q, k) => sCk(q, `Checkpoint ${k + 1} / ${p.length}`)), time: d / 30 + 20, base: 300 + d * 0.45, desc: `8 checkpoints, ${Math.round(d)} m of streets.` }); } },
  { id: 'sprint', name: 'Drag Sprint', cat: 'racing', req: 'car', gen() { const p = roadPath(4, curPos(), 4); const d = pathLen(p); return C({ steps: p.map((q, k) => sCk(q, `Checkpoint ${k + 1} / ${p.length}`)), time: d / 33 + 8, base: 220 + d * 0.5, desc: 'Short, fast, unforgiving.' }); } },
  { id: 'rally', name: 'Megalopolis Rally', cat: 'racing', req: 'car', gen() { const p = roadPath(16, curPos()); const d = pathLen(p); return C({ steps: p.map((q, k) => sCk(q, `Checkpoint ${k + 1} / ${p.length}`)), time: d / 29 + 35, base: 650 + d * 0.45, desc: `16 checkpoints, ${Math.round(d)} m. An endurance classic.` }); } },
  { id: 'ringroad', name: 'Ring Road Circuit', cat: 'racing', req: 'car', gen() { const p = perimeterPath(curPos()); const d = pathLen(p); return C({ steps: p.map((q, k) => sCk(q, `Checkpoint ${k + 1} / ${p.length}`)), time: d / 33 + 35, base: 600 + d * 0.35, desc: 'A full lap of the outer ring road by the bay.' }); } },
  { id: 'drift', name: 'Drift Trial', cat: 'racing', req: 'car', gen() { return C({ steps: [sStunt('drift', 12, 'Drift for 12 s (SPACE + steer at speed)')], time: 120, base: 650, desc: 'Hold the handbrake and slide. 12 seconds of drift.' }); } },
  { id: 'speedtrap', name: 'Speed Trap', cat: 'racing', req: 'car', gen() { return C({ steps: [sSpd(56, 'Hit 200 km/h (SHIFT boost)', 'car')], time: 60, base: 420, desc: 'Trip the 200 km/h speed camera. Turbo upgrades help.' }); } },
  { id: 'cleanlap', name: 'Clean Lap', cat: 'racing', req: 'car', gen() { const p = roadPath(6, curPos()); const d = pathLen(p); return C({ steps: p.map((q, k) => sCk(q, `Checkpoint ${k + 1} / ${p.length}`)), time: d / 26 + 25, base: 500 + d * 0.6, noCrash: true, desc: 'Six checkpoints. Touch a wall or a car and it is over.' }); } },
  { id: 'bigair', name: 'Big Air', cat: 'racing', req: 'car', gen() { return C({ steps: [sStunt('carair', 3, 'Get 3 s of car airtime (drive into grav lifts)')], time: 150, base: 600, desc: 'Drive a car into a grav lift beam and fly.' }); } },
  // ---- AERIAL ----
  { id: 'rings', name: 'Sky Ring Circuit', cat: 'aerial', req: 'any', gen() { const n = 8 + Math.floor(Math.random() * 5); const p = ringPath(n, curPos(), 45, 330, 130, 200); const d = pathLen(p); return C({ steps: p.map((q, k) => sRing(q, `Ring ${k + 1} / ${n}`)), time: d / 36 + 30, base: 600 + n * 70, desc: `Fly through ${n} holo-rings above the skyline.` }); } },
  { id: 'ringsprint', name: 'Ring Sprint', cat: 'aerial', req: 'any', gen() { const p = ringPath(5, curPos(), 60, 200, 110, 160, 0.5); const d = pathLen(p); return C({ steps: p.map((q, k) => sRing(q, `Ring ${k + 1} / 5`)), time: d / 48 + 12, base: 520, desc: 'Five rings, tight timer. Afterburner advised.' }); } },
  { id: 'canyon', name: 'Canyon Run', cat: 'aerial', req: 'any', gen() { const p = roadPath(9, curPos(), 2, 22); const d = pathLen(p); return C({ steps: p.map((q, k) => sRing(q, `Street ring ${k + 1} / ${p.length}`)), time: d / 34 + 25, base: 700 + d * 0.3, desc: 'Rings at 22 m over street intersections — fly between the towers.' }); } },
  { id: 'stratos', name: 'Stratos Climb', cat: 'aerial', req: 'jet', gen() { return C({ steps: [sAlt(1200, 'Climb to 1,200 m', 'jet')], time: 90, base: 520, desc: 'Test the hover jet ceiling. Hold SPACE and climb.' }); } },
  { id: 'jetspeed', name: 'Mach Trial', cat: 'aerial', req: 'jet', gen() { return C({ steps: [sSpd(139, 'Reach 500 km/h (SHIFT afterburner)', 'jet')], time: 60, base: 480, desc: 'Push the hover jet past 500 km/h.' }); } },
  { id: 'ascent', name: 'Jetpack Ascent', cat: 'aerial', req: 'foot', gen() { const t = towerTop(60, 500, 140); return C({ steps: [sGo(t, 'Reach the roof (on foot)', 12, 'foot')], time: 120, base: 550 + t.y * 1.5, desc: `Climb a ${Math.round(t.y)} m tower on foot: jetpack, lifts, grapple.` }); } },
  { id: 'parkour', name: 'Rooftop Parkour', cat: 'aerial', req: 'foot', gen() { const s = [padPt(30, 300)]; for (let k = 0; k < 4; k++) s.push(padPt(80, 300, s[s.length - 1])); const d = pathLen(s); return C({ steps: s.map((p, k) => sGo(p, `Rooftop ${k + 1} of 5 (on foot)`, 9, 'foot')), time: est(d, 'foot') + 90, base: 800 + d * 0.3, desc: 'Five rooftop pads on foot. No vehicles.' }); } },
  { id: 'skydive', name: 'Skydive', cat: 'aerial', req: 'any', gen() { const g = gpt(100, 400); return C({ steps: [sAlt(600, 'Climb to 600 m'), sGo(g, 'Bail out and land on the target (on foot)', 12, 'foot')], time: 160, base: 650, desc: 'Get high, jump out of your jet, land on the marker.' }); } },
  { id: 'elevator', name: 'Spire Inspection', cat: 'aerial', req: 'any', gen() { const hs = [120, 260, 400, 560, 760]; const a0 = Math.random() * TAU; const p = hs.map((h, k) => P3(spire.x + Math.cos(a0 + k * 1.3) * 62, h, spire.z + Math.sin(a0 + k * 1.3) * 62)); const d = pathLen(p); return C({ steps: p.map((q, k) => sRing(q, `Inspection ring ${k + 1} / 5`)), time: est(d, 'jet') + 70, base: 850, desc: 'Spiral up the Aether Spire through five inspection rings.' }); } },
  { id: 'airshow', name: 'Air Show', cat: 'aerial', req: 'foot', gen() { return C({ steps: [sStunt('footair', 20, 'Stay airborne on foot for 20 s total')], time: 150, base: 520, desc: 'Jetpack, grav lifts, grapple — keep your boots off the ground.' }); } },
  { id: 'lifthop', name: 'Lift Hopper', cat: 'aerial', req: 'foot', gen() { const s = [liftPt(20, 300)]; for (let k = 0; k < 3; k++) s.push(liftPt(100, 450, s[s.length - 1])); const d = pathLen(s); return C({ steps: s.map((p, k) => sGo(p, `Grav lift ${k + 1} of 4`, 5, 'foot')), time: est(d, 'foot') + 70, base: 480 + d * 0.2, desc: 'Ride four grav lifts in order, on foot.' }); } },
  { id: 'gaterun', name: 'Gate Runner', cat: 'aerial', req: 'any', gen() { const g = gateObjs.slice().sort(() => Math.random() - 0.5).slice(0, 3).map(gateFront); const d = pathLen(g); return C({ steps: g.map((p, k) => sGo(p, `Gate ${k + 1} of 3`, 10)), time: est(d, 'any') * 0.7 + 60, base: 560, desc: 'Visit three teleport gates. Use them to shortcut.' }); } },
  // ---- SECURITY ----
  { id: 'purge', name: 'Drone Purge', cat: 'security', req: 'any', gen() { const c = gpt(300, 900); const n = 5 + Math.floor(Math.random() * 5); return C({ steps: [sKill(c, n, 'Destroy the swarm')], time: 170, base: n * 170, desc: `A rogue security swarm (${n} drones) has gone haywire.` }); } },
  { id: 'swarm', name: 'Swarm Alert', cat: 'security', req: 'any', gen() { const c = gpt(300, 900); const n = 12 + Math.floor(Math.random() * 3); return C({ steps: [sKill(c, n, 'Destroy the mega swarm')], time: 230, base: n * 200, desc: `${n} drones in one cloud. Bring the EMP.` }); } },
  { id: 'elite', name: 'Elite Hunter', cat: 'security', req: 'any', gen() { const c = gpt(300, 900); return C({ steps: [sKill(c, 3, 'Destroy the elite drones', { elite: true })], time: 180, base: 1250, desc: 'Three elite enforcers: tougher, faster-firing.' }); } },
  { id: 'boss', name: 'Boss: Warden Prime', cat: 'security', req: 'any', gen() { const c = gpt(400, 900); return C({ steps: [sKill(c, 1, 'Destroy Warden Prime', { boss: true })], time: 260, base: 3200, desc: 'A 1,500-HP security titan firing 5-bolt volleys. Big payout.' }); } },
  { id: 'holdline', name: 'Hold the Line', cat: 'security', req: 'any', gen() { const c = gpt(250, 700); return C({ steps: [sSurv(c, 60, 'Stay in the zone for 60 s', 6, 30)], time: 200, base: 1150, desc: 'Defend a power relay from drone waves for one minute.' }); } },
  { id: 'heist', name: 'Data Heist', cat: 'security', req: 'any', gen() { const c = gpt(250, 700); return C({ steps: [sSurv(c, 30, 'Hacking — stay within 10 m', 5, 10)], time: 160, base: 950, desc: 'Plug in and hold position while security drones swarm.' }); } },
  { id: 'chase', name: 'Rogue Courier Chase', cat: 'security', req: 'any', gen() { const c = gpt(200, 500); c.y = 70; return C({ steps: [sChase(c, 'Destroy the fleeing courier drone')], time: 140, base: 850, desc: 'A drone stole medical data. It flees — shoot it down before it escapes 900 m.' }); } },
  { id: 'patrol', name: 'Night Patrol', cat: 'security', req: 'any', gen() { const c = P3(curPos().x, 0, curPos().z); return C({ steps: [sKill(c, 6, 'Clear the drones around you')], time: 150, base: 750, desc: 'Six drones closing on your position right now.' }); } },
  { id: 'clean', name: 'Clean Sweep', cat: 'security', req: 'any', gen() { const c = gpt(300, 800); return C({ steps: [sKill(c, 8, 'Destroy 8 drones without a scratch')], time: 200, base: 1600, noDamage: true, desc: 'Eight drones. Take any damage and it fails. Shield (Q) helps.' }); } },
  { id: 'roofdef', name: 'Rooftop Defense', cat: 'security', req: 'any', gen() { const p = padPt(200, 800); return C({ steps: [sGo(p, 'Reach the rooftop antenna', 9), sSurv(p, 45, 'Defend the antenna for 45 s', 6, 18)], time: 220, base: 1350, desc: 'Get on the roof, then protect the antenna array.' }); } },
  { id: 'escortjet', name: 'Sky Escort', cat: 'security', req: 'any', gen() { const a = airPt(curPos(), 300, 600, 100, 200); const b = airPt(a, 400, 700, 100, 220); return C({ steps: [sRing(a, 'Meet the convoy'), sKill(b, 5, 'Protect the convoy from raiders'), sRing(b, 'Escort complete — clear the ring')], time: 220, base: 1200, desc: 'Fly up, meet a cargo convoy and fend off a raid.' }); } },
  // ---- TECH ----
  { id: 'hack', name: 'Terminal Hack', cat: 'tech', req: 'any', gen() { const s = [gpt(100, 400)]; for (let k = 0; k < 2; k++) s.push(gpt(250, 600, s[s.length - 1])); const d = pathLen(s); return C({ steps: s.map((p, k) => sHold(p, 4, `Hack terminal ${k + 1} of 3`, 6)), time: est(d, 'any') + 60, base: 620 + d * 0.2, desc: 'Stand at three terminals for 4 s each.' }); } },
  { id: 'liftfix', name: 'Lift Maintenance', cat: 'tech', req: 'ground', gen() { const s = [liftPt(30, 300)]; for (let k = 0; k < 3; k++) s.push(liftPt(150, 500, s[s.length - 1])); const d = pathLen(s); return C({ steps: s.map((p, k) => sHold(p, 2, `Recalibrate lift ${k + 1} of 4`, 5)), time: est(d, 'ground') + 70, base: 560 + d * 0.2, desc: 'Ride the beams and recalibrate four grav lifts.' }); } },
  { id: 'gatecal', name: 'Gate Calibration', cat: 'tech', req: 'any', gen() { const g = gateObjs.slice().sort(() => Math.random() - 0.5).slice(0, 2).map(gateFront); const d = pathLen(g); return C({ steps: g.map((p, k) => sHold(p, 5, `Calibrate gate ${k + 1} of 2`, 8)), time: est(d, 'any') * 0.7 + 60, base: 620, desc: 'Hold position at two teleport gates while they sync.' }); } },
  { id: 'solar', name: 'Solar Survey', cat: 'tech', req: 'any', gen() { const s = [padPt(100, 500)]; for (let k = 0; k < 2; k++) s.push(padPt(200, 600, s[s.length - 1])); const d = pathLen(s); return C({ steps: s.map((p, k) => sHold(p, 3, `Scan rooftop ${k + 1} of 3`, 9)), time: est(d, 'jet') + 80, base: 820 + d * 0.2, desc: 'Survey solar arrays on three rooftops.' }); } },
  { id: 'shards', name: 'Data Core Sweep', cat: 'tech', req: 'any', gen() { const c = gpt(200, 600); const pts = scatter(c, 8, 120); return C({ steps: [sCol(pts, 'Collect 8 data cores')], time: est(dist2(curPos(), c), 'any') + 110, base: 640, desc: 'Eight cores scattered around a district.' }); } },
  { id: 'satellite', name: 'Satellite Recovery', cat: 'tech', req: 'any', gen() { const c = gpt(200, 600); const pts = scatter(c, 5, 250, 100, 300); return C({ steps: [sCol(pts, 'Recover 5 floating satellite parts')], time: 170, base: 950, desc: 'Debris is drifting 100–300 m up. Fly up and grab it.' }); } },
  { id: 'scrap', name: 'Scrap Run', cat: 'tech', req: 'ground', gen() { const c = gpt(150, 500); const pts = scatter(c, 6, 180); return C({ steps: [sCol(pts, 'Collect 6 scrap bins (foot or car)')], time: 150, base: 520, desc: 'Recyclables in the streets. Grab them on foot or by car.' }); } },
  { id: 'signal', name: 'Signal Scan', cat: 'tech', req: 'any', gen() { const p = airPt(curPos(), 200, 600, 240, 280); return C({ steps: [sHold(p, 6, 'Hover in the scan zone for 6 s', 14)], time: 120, base: 720, desc: 'Hover high above the city while a scan completes.' }); } },
  { id: 'storm', name: 'Storm Chaser', cat: 'tech', req: 'any', gen() { const p = airPt(curPos(), 300, 800, 400, 440); return C({ steps: [sAlt(400, 'Climb to 400 m'), sHold(p, 8, 'Hold in the cloud sampler zone', 25)], time: 170, base: 820, desc: 'Sample the upper air at 400 m+.' }); } },
  { id: 'spirefix', name: 'Spire Maintenance', cat: 'tech', req: 'any', gen() { const p = spireDeck(); return C({ steps: [sGo(p, 'Reach the observation deck', 12), sHold(p, 6, 'Repair the beacon', 12)], time: est(dist2(curPos(), p) + 560, 'jet') + 100, base: 950, desc: 'Fix a beacon on the 560 m deck of the Aether Spire.' }); } },
  { id: 'recon', name: 'High Recon', cat: 'tech', req: 'any', gen() { const s = [towerTop(100, 700, 200)]; for (let k = 0; k < 2; k++) s.push(towerTop(200, 800, 200, s[s.length - 1])); const d = pathLen(s); return C({ steps: s.map((p, k) => sGo(p, `Photograph from tower ${k + 1} of 3`, 16)), time: est(d, 'jet') + 100, base: 920 + d * 0.2, desc: 'Get to the top of three skyscrapers over 200 m.' }); } },
  { id: 'wildlife', name: 'Robo-Bird Rescue', cat: 'tech', req: 'any', gen() { const parks = parkPts().sort(() => Math.random() - 0.5).slice(0, 5); const pts = (parks.length ? parks : [gpt(100, 600)]).map(p => P3(p.x + mr(-20, 20), 1.4, p.z + mr(-20, 20))); return C({ steps: [sCol(pts, `Rescue ${pts.length} robo-birds in the parks`)], time: est(pathLen(pts), 'any') + 120, base: 680, desc: 'Lost garden bots are stuck in city parks.' }); } },
  { id: 'maglev', name: 'Maglev Line Check', cat: 'tech', req: 'any', gen() { const a0 = Math.atan2(curPos().z, curPos().x); const p = [0, 1, 2, 3].map(k => { const a = a0 + k * 0.9; return P3(Math.cos(a) * maglev.Rm, maglev.Hm + 6, Math.sin(a) * maglev.Rm); }); const d = pathLen(p); return C({ steps: p.map((q, k) => sRing(q, `Track sensor ${k + 1} of 4`)), time: est(d, 'any') + 60, base: 700, desc: 'Fly along the maglev ring and pass four track sensors.' }); } },
  { id: 'reactor', name: 'Reactor Cooldown', cat: 'tech', req: 'any', gen() { const c = gpt(200, 600); const pts = scatter(c, 3, 60); return C({ steps: [sCol(pts, 'Grab 3 coolant cells'), sHold(c, 10, 'Vent the reactor (stay 10 s)', 10)], time: 160, base: 880, desc: 'Fetch coolant cells, then stand by the reactor while it vents.' }); } },
];

function genContract(t) {
  for (let tries = 0; tries < 3; tries++) {
    try {
      const c = t.gen(); c.tpl = t.id; c.name = t.name; c.cat = t.cat; c.req = t.req; c.time = Math.round(c.time); c.base = Math.round(c.base / 10) * 10;
      c.startDist = c.steps[0].p ? Math.round(dist2(curPos(), c.steps[0].p)) : 0; return c;
    } catch (e) { console.warn('contract gen', t.id, e); }
  }
  return null;
}
function genContracts() {
  const pool = TPL.slice().sort(() => Math.random() - 0.5);
  const byCat = {}; contracts = [];
  for (const t of pool) { if (contracts.length >= 9) break; if ((byCat[t.cat] || 0) >= 2) continue; const c = genContract(t); if (c) { contracts.push(c); byCat[t.cat] = (byCat[t.cat] || 0) + 1; } }
}
const reward = (c) => Math.round(c.base * payMult() / 10) * 10;
function acceptContract(k) {
  if (mission) { toast('Finish or abandon your active contract first', 'red'); return; }
  const c = contracts[k]; if (!c) return;
  mission = Object.assign({}, c, { idx: 0, t: c.time * (1 + 0.1 * up('timer')) });
  contracts.splice(k, 1); closePanel('jobs');
  toast(`Contract accepted · ${c.name}`, 'gold'); AU.chime(660, 990);
  const col = CATS[c.cat].col;
  beaconMesh.material.uniforms.uCol.value.copy(col); beaconRing.material.color.copy(col);
  for (const r of ckptRings) r.material.color.copy(col);
}
function endMission() {
  for (const d of drones.slice()) if (d.mission) removeDrone(d);
  mission = null; beaconMesh.visible = beaconRing.visible = false; for (const r of ckptRings) r.visible = false; colMesh.count = 0;
  $('mission').classList.add('hidden'); $('marker').classList.add('hidden');
  if (contracts.length < 4) genContracts();
}
function completeMission() {
  const m = mission; const r = Math.round(m.base * payMult() * (1 + 0.03 * mst('contract')) * (1 + 0.02 * mst('fortune')) * EVM.contract * turfMul());
  G.done++; G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak); G.cats[m.cat] = (G.cats[m.cat] || 0) + 1;
  earn(r, '', 'gold', `CONTRACT COMPLETE · ${m.name} · +${r.toLocaleString()} CR`, true); gainXP(120 + 30 * Math.min(G.streak, 10));
  if (G.streak > 1) toast(`Streak x${G.streak} · next payout +${Math.min(G.streak, 10) * 10}%`, '');
  marketNudge(m.cat);
  AU.chime(880, 1320); setTimeout(() => AU.chime(1100, 1650), 220);
  emit(curPos().clone().setY(curPos().y + 2), 120, COL.gold, 16, 1.2, 1.8, 3);
  saveGame(); endMission(); genContracts();
}
function failMission(msg) { if (!mission) return; G.streak = 0; toast(`CONTRACT FAILED · ${msg} · streak lost`, 'red'); AU.zap(200, 0.5, 0.15, 'sawtooth'); endMission(); saveGame(); }
function modeOK(st) { const m = st.mode || mission.req; if (!m || m === 'any') return true; if (m === 'ground') return P.mode === 'foot' || P.mode === 'car'; return P.mode === m; }
function stepTarget(st) {
  if (!st) return null;
  if (st.k === 'collect') { const p = curPos(); let best = null, bd = 1e9; for (const q of st.pts) if (!q.got) { const d = dist3(p, q); if (d < bd) { bd = d; best = q; } } return best; }
  if (st.k === 'chase') return st.drone && !st.dead ? st.drone.g.position : st.p;
  if (st.k === 'alt' || st.k === 'speed' || st.k === 'stunt') return null;
  return st.p;
}
function missionTarget() { return mission ? stepTarget(mission.steps[mission.idx]) : null; }
const curSpeed = () => P.mode === 'foot' ? P.vel.length() : P.veh.vel.length();
function stuntActive(kind) {
  if (kind === 'drift') return P.mode === 'car' && STUNT.drifting;
  if (kind === 'carair') return P.mode === 'car' && P.veh.pos.y > 1.2;
  if (kind === 'footair') return P.mode === 'foot' && !P.onGround && P.pos.y > 1.5;
  return false;
}
function advanceStep(fx) {
  const m = mission; const st = m.steps[m.idx]; const tp = stepTarget(st);
  m.idx++; AU.chime(1000 + m.idx * 40, 1500 + m.idx * 40);
  if (tp && fx !== false) emit(new THREE.Vector3(tp.x, (tp.y || 0) + 2, tp.z), 40, CATS[m.cat].col, 12, 0.7, 1.5);
  if (m.idx >= m.steps.length) { completeMission(); return true; }
  return false;
}
function updateMission(dt) {
  if (!mission) return;
  const m = mission, p = curPos();
  m.t -= dt; if (m.t <= 0) { failMission('Out of time'); return; }
  const st = m.steps[m.idx]; const ok = modeOK(st);
  let prog = '';
  const off = P.mode === 'foot' ? 1 : 0;
  switch (st.k) {
    case 'go': if (ok && dist2(p, st.p) < st.r && Math.abs(p.y - st.p.y) < (st.p.y > 5 ? 10 : 8)) { if (advanceStep()) return; } break;
    case 'ring': if (ok && Math.hypot(p.x - st.p.x, p.y + off - st.p.y, p.z - st.p.z) < 11) { if (advanceStep()) return; } break;
    case 'hold': {
      const inside = ok && dist2(p, st.p) < st.r && Math.abs(p.y - st.p.y) < Math.max(10, st.r);
      st.t = inside ? st.t + dt : Math.max(0, st.t - dt * 0.5); prog = ` · ${Math.floor(st.t / st.dur * 100)}%`;
      if (st.t >= st.dur && advanceStep()) return; break;
    }
    case 'survive': {
      const inside = dist2(p, st.p) < st.r && Math.abs(p.y - st.p.y) < 40;
      if (inside) { st.t += dt; st.sp -= dt; if (st.sp <= 0) { st.sp = st.every; const n = 1 + Math.floor(Math.random() * 2) + (st.t > st.dur * 0.6 ? 1 : 0); const a = Math.random() * TAU; for (let k = 0; k < n; k++) spawnDrone(st.p.x + Math.cos(a) * 120 + mr(-20, 20), mr(30, 70), st.p.z + Math.sin(a) * 120 + mr(-20, 20), { mission: true, step: st, elite: Math.random() < 0.2 }); } }
      prog = inside ? ` · ${Math.ceil(st.dur - st.t)} s left` : ' · get back in the zone!';
      if (st.t >= st.dur) { for (const d of drones.slice()) if (d.step === st) { explode(d.g.position.clone(), 0.6); removeDrone(d); } if (advanceStep()) return; }
      break;
    }
    case 'kill': {
      if (!st.spawned && dist2(p, st.p) < 380) { st.spawned = true; for (let k = 0; k < st.n; k++) spawnDrone(st.p.x + mr(-50, 50), (st.p.y || 0) + mr(30, 70), st.p.z + mr(-50, 50), { mission: true, step: st, elite: !!st.o.elite || (!st.o.boss && k % 4 === 3), boss: !!st.o.boss }); toast(st.o.boss ? 'WARDEN PRIME ONLINE' : 'Hostiles detected!', 'red'); }
      if (st.spawned) { prog = ` · ${st.killed} / ${st.n}`; if (st.o.boss) { const b = drones.find(d => d.step === st); if (b) prog = ` · HP ${Math.ceil(b.hp)} / ${b.maxHp}`; } }
      else prog = ' · reach the zone';
      if (st.killed >= st.n && advanceStep()) return; break;
    }
    case 'chase': {
      if (!st.spawned && dist2(p, st.p) < 420) { st.spawned = true; st.drone = spawnDrone(st.p.x, st.p.y, st.p.z, { mission: true, step: st, chase: true }); toast('Target spotted — it is running!', 'red'); }
      if (st.dead) { if (advanceStep()) return; break; }
      if (st.spawned && st.drone) { const d = st.drone.g.position.distanceTo(p); prog = ` · ${Math.round(d)} m · HP ${Math.ceil(st.drone.hp)}`; if (d > 900) { failMission('The target escaped'); return; } }
      break;
    }
    case 'collect': {
      const rad = P.mode === 'foot' ? 4 : 7;
      for (const q of st.pts) if (!q.got && (ok || !st.mode) && modeOK(st) && dist3(p, q) < rad + (P.mode === 'foot' ? 1 : 0)) { q.got = true; AU.chime(1320, 1760); emit(new THREE.Vector3(q.x, q.y, q.z), 30, CATS[m.cat].col, 8, 0.6, 1.3); }
      const got = st.pts.filter(q => q.got).length; prog = ` · ${got} / ${st.pts.length}`;
      if (got >= st.pts.length && advanceStep()) return; break;
    }
    case 'indoor': {
      const here = IN.active && IN.door && IN.door.bid === st.bid;
      prog = st.n > 1 ? ` · ${st.got} / ${st.n}` : '';
      prog += here ? (IN.floor === st.floor ? ' · find it on this floor' : ` · take the elevator to floor ${st.floor}`) : ' · enter the building (F at its door)';
      if (st.done && advanceStep()) return; break;
    }
    case 'alt': prog = ` · ${Math.max(0, Math.round(p.y))} / ${st.y} m`; if (ok && p.y >= st.y && advanceStep()) return; break;
    case 'speed': { const s = curSpeed() * 3.6; prog = ` · ${Math.round(s)} / ${Math.round(st.v * 3.6)} km/h`; if (ok && curSpeed() >= st.v && advanceStep()) return; break; }
    case 'stunt': if (ok && stuntActive(st.kind)) st.acc += dt; prog = ` · ${st.acc.toFixed(1)} / ${st.amt} s`; if (st.acc >= st.amt && advanceStep()) return; break;
  }
  const cs = CATS[m.cat];
  $('mission').classList.remove('hidden');
  $('mTitle').textContent = `${m.name} · ${reward(m).toLocaleString()} CR`; $('mTitle').style.color = cs.css;
  $('mInfo').textContent = (ok ? '' : `[${REQ_TXT[st.mode || m.req]}] `) + st.label + prog + (m.noDamage ? ' · NO DAMAGE' : '') + (m.noCrash ? ' · NO CRASH' : '');
  $('mTimer').textContent = `${Math.floor(m.t / 60)}:${String(Math.floor(m.t % 60)).padStart(2, '0')}  ·  STEP ${m.idx + 1}/${m.steps.length}`;
  $('mTimer').style.color = m.t < 15 ? '#ff5a76' : '#eaf6ff';
  drawMissionMarkers(st);
}
function drawMissionMarkers(st) {
  const m = mission, t = U.time.value; const tg = stepTarget(st);
  for (const r of ckptRings) r.visible = false; beaconMesh.visible = beaconRing.visible = false; colMesh.count = 0;
  if (st.k === 'ring') {
    for (let k = 0; k < 3; k++) {
      const s2 = m.steps[m.idx + k]; if (!s2 || s2.k !== 'ring') break; const r = ckptRings[k]; r.visible = true;
      r.position.set(s2.p.x, s2.p.y, s2.p.z); const nx = (m.steps[m.idx + k + 1] && m.steps[m.idx + k + 1].p) || curPos(); r.lookAt(nx.x, nx.y || 0, nx.z); r.scale.setScalar(k === 0 ? 1 + Math.sin(t * 6) * 0.05 : 0.9);
    }
  } else if (st.k === 'collect') {
    const a = colMesh.instanceMatrix.array; let n = 0;
    for (const q of st.pts) if (!q.got && n < 24) setM(a, n++, q.x, q.y + Math.sin(t * 2 + n) * 0.3, q.z, t * 2 + n, 1.3);
    colMesh.count = n; colMesh.instanceMatrix.needsUpdate = true;
  } else if (tg && st.k !== 'chase') {
    beaconMesh.visible = beaconRing.visible = true;
    beaconMesh.position.set(tg.x, tg.y || 0, tg.z); beaconRing.position.set(tg.x, (tg.y || 0) + 0.3, tg.z);
    beaconRing.scale.setScalar(((st.k === 'hold' || st.k === 'survive') ? st.r / 6 : 1) * (1 + Math.sin(t * 4) * 0.08));
    if (st.ckpt) { const s2 = m.steps[m.idx + 1]; if (s2 && s2.p) { const r = ckptRings[1]; r.visible = true; r.position.set(s2.p.x, 6, s2.p.z); r.lookAt(tg.x, 6, tg.z); r.scale.setScalar(1); } }
  }
  const mk = $('marker');
  if (!tg) { mk.classList.add('hidden'); return; }
  const v = tmpV.set(tg.x, (tg.y || 0) + (st.k === 'ring' || st.k === 'chase' ? 0 : 4), tg.z).project(camera);
  mk.classList.remove('hidden'); mk.style.color = CATS[m.cat].css;
  let sx = v.x, sy = v.y; if (v.z > 1) { sx = -sx; sy = -sy; const s = 1 / Math.max(Math.abs(sx), Math.abs(sy), 1e-3); sx *= s; sy *= s; }
  sx = clamp(sx, -0.92, 0.92); sy = clamp(sy, -0.85, 0.85);
  mk.style.left = ((sx * 0.5 + 0.5) * innerWidth) + 'px'; mk.style.top = ((-sy * 0.5 + 0.5) * innerHeight) + 'px';
  mk.querySelector('span').textContent = `${Math.round(dist3(curPos(), tg))} m`;
}
const colMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.4, 3.6) }), 24);
colMesh.count = 0; colMesh.frustumCulled = false; scene.add(colMesh);

function ambientThreats(dt) {
  if (mission && ['kill', 'survive', 'chase'].includes(mission.steps[mission.idx].k)) return;
  ambientThreats.t = (ambientThreats.t || 25) - dt * (0.4 + U.night.value * 1.2);
  if (ambientThreats.t <= 0) {
    ambientThreats.t = mr(35, 70);
    if (drones.filter(d => !d.mission && !d.practice && d.kind !== 'golden').length < 4 && !P.dead && !AR.cur) {
      const p = curPos(), a = Math.random() * TAU, n = 1 + Math.floor(Math.random() * (U.night.value > 0.5 ? 3 : 2));
      for (let k = 0; k < n; k++) spawnDrone(p.x + Math.cos(a) * 200 + mr(-20, 20), mr(40, 80), p.z + Math.sin(a) * 200 + mr(-20, 20), { elite: Math.random() < 0.15 });
      toast('Rogue drones inbound · bounty 45 CR each', 'red'); marketNudge('drones');
    }
  }
  // golden bounty drone
  ambientThreats.g = (ambientThreats.g || 120) - dt;
  if (ambientThreats.g <= 0) {
    ambientThreats.g = mr(150, 260);
    if (!drones.some(d => d.kind === 'golden') && Math.random() < 0.7) {
      const p = curPos(), a = Math.random() * TAU;
      spawnDrone(p.x + Math.cos(a) * 220, mr(70, 110), p.z + Math.sin(a) * 220, { golden: true, life: 80 });
      toast(`GOLDEN DRONE spotted · ${Math.round(500 * (1 + rank() * 0.05))} CR bounty · 80 s`, 'gold'); AU.chime(1500, 2000);
    }
  }
}

// ================= STUNT CASH =================
const STUNT = { drift: 0, driftIdle: 0, drifting: false, air: 0, skim: 0, skimIdle: 0, nearT: null, pop: '', popT: 0 };
function bankStunt(n, label) { n = Math.round(n * (1 + 0.3 * up('sponsor')) * EVM.stunt); if (n <= 0) return; earn(n, '', 'gold', false); G.stats.stunt += n; STUNT.pop = `${label} · +${n} CR`; STUNT.popT = 2; AU.chime(1200, 1600); }
function updateStunts(dt) {
  if (!STUNT.nearT) STUNT.nearT = new Float32Array(MAXC.cars);
  STUNT.drifting = false;
  if (P.mode === 'car' && !P.dead) {
    const v = P.veh, sp = Math.abs(v.speed);
    const heading = Math.atan2(v.vel.x, v.vel.z); const slip = Math.abs(angDiff(heading, v.yaw));
    STUNT.drifting = v.grounded && sp > 14 && (keys.Space || slip > 0.35) && Math.abs(v.steer) > 0.25;
    if (STUNT.drifting) { STUNT.drift += dt * clamp(sp / 30, 0.5, 2); STUNT.driftIdle = 0; G.stats.drift += dt; }
    else if (STUNT.drift > 0) { STUNT.driftIdle += dt; if (STUNT.driftIdle > 0.7) { if (STUNT.drift > 1) bankStunt(STUNT.drift * 14, `DRIFT ${STUNT.drift.toFixed(1)}`); STUNT.drift = 0; } }
    // real air time = off every surface AND well above whatever is underneath (roofs count as ground)
    if (!v.grounded && v.pos.y - surfaceBelow(v.pos.x, v.pos.y, v.pos.z) > 1.2) { STUNT.air += dt; G.stats.air += dt; }
    else if (STUNT.air > 0) { if (STUNT.air > 0.7) bankStunt(STUNT.air * 45, `BIG AIR ${STUNT.air.toFixed(1)} s`); STUNT.air = 0; }
    if (sp > 22 && v.pos.y < 2) {
      const now = U.time.value;
      for (let k = 0; k < carBody.count; k++) { const dx = TC.x[k] - v.pos.x, dz = TC.z[k] - v.pos.z, d2 = dx * dx + dz * dz; if (d2 > 9 && d2 < 22 && now - STUNT.nearT[k] > 6) { STUNT.nearT[k] = now; bankStunt(15, 'NEAR MISS'); } }
    }
  } else { STUNT.drift = 0; STUNT.air = 0; }
  if (P.mode === 'jet' && !P.dead) {
    const v = P.veh; const agl = v.pos.y - Math.max(0, topAt(v.pos.x, v.pos.z));
    if (agl < 18 && v.vel.length() > 50) { STUNT.skim += dt; STUNT.skimIdle = 0; }
    else if (STUNT.skim > 0) { STUNT.skimIdle += dt; if (STUNT.skimIdle > 0.6) { if (STUNT.skim > 1) bankStunt(STUNT.skim * 12, `LOW PASS ${STUNT.skim.toFixed(1)} s`); STUNT.skim = 0; } }
  } else STUNT.skim = 0;
  const el = $('stunt'); STUNT.popT -= dt;
  let txt = '';
  if (STUNT.drift > 0.4) txt = `DRIFT ${STUNT.drift.toFixed(1)} · ${Math.round(STUNT.drift * 14)} CR`;
  else if (STUNT.air > 0.4) txt = `AIR ${STUNT.air.toFixed(1)} s · ${Math.round(STUNT.air * 45)} CR`;
  else if (STUNT.skim > 0.4) txt = `LOW PASS ${STUNT.skim.toFixed(1)} s · ${Math.round(STUNT.skim * 12)} CR`;
  else if (STUNT.popT > 0) txt = STUNT.pop;
  el.classList.toggle('hidden', !txt); if (txt) el.textContent = txt;
}

// ================= SUPPLY PODS =================
const pod = { active: false, timer: 45, landed: false, life: 0, target: null, g: null };
function buildPod() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.2, 1.6, 6, 16), MAT.metal); body.castShadow = true; g.add(body);
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.14, 8, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 3.4, 1.4) })); g.add(band);
  const fins = []; for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.8), MAT.darkMetal); const a = k / 4 * TAU; f.position.set(Math.cos(a) * 1.2, -1.1, Math.sin(a) * 1.2); f.rotation.y = -a; g.add(f); }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 500, 16, 1, true).translate(0, 250, 0), beamMat.clone());
  beam.material.uniforms.uTime = U.time; beam.material.uniforms.uCol = { value: new THREE.Color(0.8, 3.2, 1.3) }; beam.renderOrder = 2; g.add(beam);
  g.visible = false; scene.add(g); pod.g = g;
}
function updatePods(dt) {
  if (!pod.g) buildPod();
  if (!pod.active) {
    pod.timer -= dt;
    if (pod.timer <= 0 && !P.dead) {
      const tgt = Math.random() < 0.3 && pads.length ? padPt(250, 800) : gpt(250, 700);
      pod.target = tgt; pod.active = true; pod.landed = false; pod.life = 110;
      pod.g.position.set(tgt.x, tgt.y + 380, tgt.z); pod.g.visible = true;
      toast(`Supply pod inbound · ${Math.round(dist2(curPos(), tgt))} m · grab it first!`, 'gold');
    }
    return;
  }
  pod.life -= dt; const g = pod.g; g.rotation.y += dt * 0.8;
  if (!pod.landed) { g.position.y -= 55 * dt; if (g.position.y <= pod.target.y + 1.4) { g.position.y = pod.target.y + 1.4; pod.landed = true; emit(g.position.clone(), 60, COL.white, 14, 0.8, 2.2, 4); AU.noise(0.5, 0.3, 600); } }
  const p = curPos();
  if (pod.landed && g.position.distanceTo(tmpV2.copy(p).setY(p.y + 1)) < (P.mode === 'foot' ? 4 : 8) * (1 + 0.6 * up('magnet'))) {
    const n = earn(mr(150, 450) * (1 + rank() * 0.05) * (1 + 0.25 * up('uplink')), 'Supply pod'); G.stats.drops++; P.hp = maxHp(); P.fuel = maxFuel();
    emit(g.position.clone(), 80, new THREE.Color(0.9, 3.4, 1.4), 12, 1, 1.6); AU.chime(900, 1350);
    pod.active = false; g.visible = false; pod.timer = mr(70, 130) / (1 + 0.35 * up('uplink')); return;
  }
  if (pod.life <= 0) { toast('Supply pod reclaimed', ''); pod.active = false; g.visible = false; pod.timer = mr(60, 110); }
}

// ================= DRONE SALVAGE =================
const SCRAP = [];
const scrapMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, 0.6) }), 120);
scrapMesh.count = 0; scrapMesh.frustumCulled = false; scene.add(scrapMesh);
let scrapPend = 0, scrapT = 0;
function dropScrap(p, n) { for (let k = 0; k < n; k++) { if (SCRAP.length >= 120) SCRAP.shift(); SCRAP.push({ p: p.clone(), v: new THREE.Vector3(mr(-7, 7), mr(3, 9), mr(-7, 7)), life: 50, val: Math.round(mr(15, 40) * (1 + 0.5 * up('salvage'))) }); } }
function updateScrap(dt) {
  const a = scrapMesh.instanceMatrix.array, p = curPos(), rad = (P.mode === 'foot' ? 3.8 : 7) * (1 + 0.6 * up('magnet')), t = U.time.value; let n = 0;
  for (let i = SCRAP.length - 1; i >= 0; i--) {
    const s = SCRAP[i]; s.life -= dt; s.v.y -= 15 * dt; s.p.addScaledVector(s.v, dt);
    const fl = Math.max(0, topAt(s.p.x, s.p.z)) + 0.6; if (s.p.y < fl) { s.p.y = fl; s.v.set(0, 0, 0); }
    if (s.life <= 0) { SCRAP.splice(i, 1); continue; }
    if (up('magnet')) { const dd = Math.hypot(s.p.x - p.x, s.p.z - p.z); if (dd < rad * 4) { s.p.x += (p.x - s.p.x) * Math.min(1, dt * 3); s.p.z += (p.z - s.p.z) * Math.min(1, dt * 3); s.p.y += (p.y + 1 - s.p.y) * Math.min(1, dt * 3); } }
    if (!P.dead && Math.hypot(s.p.x - p.x, s.p.y - (p.y + 1), s.p.z - p.z) < rad) { scrapPend += s.val; G.stats.scrap += s.val; earn(s.val, '', '', false); AU.zap(1700, 0.05, 0.04, 'triangle'); SCRAP.splice(i, 1); continue; }
    setM(a, n++, s.p.x, s.p.y + Math.sin(t * 3 + i) * 0.15, s.p.z, t * 2 + i, s.life < 8 ? s.life / 8 : 1);
  }
  scrapMesh.count = n; scrapMesh.instanceMatrix.needsUpdate = true;
  scrapT -= dt; if (scrapPend > 0 && scrapT <= 0) { toast(`+${scrapPend} CR · Drone salvage`); scrapPend = 0; scrapT = 0.8; }
}

// ================= PROPERTIES (PASSIVE INCOME) =================
const PROPS = [
  { id: 'kiosk', name: 'Hover-Cart Kiosk', cost: 800, inc: 15, desc: 'A noodle-and-chai cart on Central Plaza.' },
  { id: 'arcade', name: 'Holo-Arcade', cost: 2500, inc: 50, desc: 'Retro holo cabinets, always busy at night.' },
  { id: 'charge', name: 'Hover-Charge Hub', cost: 6000, inc: 120, desc: 'Fast charging for the city’s hover cars.' },
  { id: 'cafe', name: 'Sky Garden Café', cost: 12000, inc: 250, desc: 'Rooftop café among the solar trees.' },
  { id: 'lounge', name: 'Cloud Lounge', cost: 25000, inc: 550, desc: 'Members-only bar at 300 m.' },
  { id: 'foundry', name: 'Drone Foundry', cost: 50000, inc: 1150, desc: 'Builds the friendly delivery fleet.' },
  { id: 'skyport', name: 'Private Skyport', cost: 100000, inc: 2400, desc: 'Landing fees from every hover jet.' },
  { id: 'penthouse', name: 'Aether Spire Penthouse', cost: 250000, inc: 6500, desc: 'The most exclusive address in the world.' },
];
let propT = 60;
const propIncome = () => PROPS.reduce((s, p) => s + (G.props[p.id] ? p.inc : 0), 0);
function updateProps(dt) { propT -= dt; if (propT > 0) return; propT = 60; const n = Math.round(propIncome() * (1 + 0.04 * mst('land')) * (1 + 0.02 * mst('fortune'))); if (n > 0) { G.stats.passive += n; earn(n, '', 'gold', `Property income · +${n.toLocaleString()} CR`, true); saveGame(); } }
function buyProp(id) { const p = PROPS.find(q => q.id === id); if (!p || G.props[id] || G.credits < p.cost) return; G.credits -= p.cost; G.props[id] = 1; AU.chime(700, 1050); toast(`Purchased ${p.name} · +${p.inc} CR/min`, 'gold'); saveGame(); renderShop(); }

// ================= AETHERX STOCK EXCHANGE =================
const STOCKS = [
  { s: 'AETH', n: 'Aether Spire Holdings', p: 120, v: 0.016 }, { s: 'NOVA', n: 'Nova Hover Motors', p: 46, v: 0.03 },
  { s: 'SKYR', n: 'SkyRail Maglev', p: 82, v: 0.014 }, { s: 'QBIT', n: 'Qubit Dynamics', p: 210, v: 0.042 },
  { s: 'GRNX', n: 'GreenX Solar', p: 28, v: 0.034 }, { s: 'SNTL', n: 'Sentinel Security', p: 64, v: 0.024 },
  { s: 'DRNE', n: 'Drone Logistics Co.', p: 37, v: 0.05 },
];
if (!G.market || G.market.length !== STOCKS.length) G.market = STOCKS.map(s => ({ s: s.s, p: s.p, h: [s.p] }));
const NEWS = [['AETH', 'Spire penthouse sells for record price', 1], ['AETH', 'Tether climber maintenance delay', -1], ['NOVA', 'Nova unveils 400 km/h street model', 1], ['NOVA', 'Hover-car recall announced', -1], ['SKYR', 'Maglev ridership hits all-time high', 1], ['SKYR', 'Track sensor fault halts trains', -1], ['QBIT', 'Qubit claims 1M-qubit breakthrough', 1], ['QBIT', 'Qubit lab decoherence scandal', -1], ['GRNX', 'Sunniest week on record', 1], ['GRNX', 'Panel supplier shortage', -1], ['SNTL', 'City expands drone-defense contract', 1], ['SNTL', 'Sentinel firmware blamed for rogue drones', -1], ['DRNE', 'Delivery volume doubles', 1], ['DRNE', 'Delivery drones grounded by regulator', -1]];
let mktT = 3, newsT = 60;
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
function stockMove(sym, pct) { const m = G.market.find(q => q.s === sym); if (m) m.p = Math.max(1, m.p * (1 + pct)); }
function marketNudge(tag) {
  const map = { racing: 'NOVA', transport: 'NOVA', aerial: 'AETH', tech: 'QBIT', logistics: 'DRNE', security: 'SNTL', drones: 'SNTL' };
  if (map[tag]) stockMove(map[tag], mr(0.005, 0.02));
}
function updateMarket(dt) {
  mktT -= dt; newsT -= dt;
  if (mktT <= 0) {
    mktT = 3;
    G.market.forEach((m, k) => {
      const base = STOCKS[k].p; m.p = Math.max(1, m.p * Math.exp(STOCKS[k].v * gauss() + 0.01 * Math.log(base / m.p) + 0.0008));
      if (W.cur.storm > 0.5 && m.s === 'GRNX') m.p *= 0.995; if (W.cur.cloud < 0.3 && m.s === 'GRNX') m.p *= 1.002;
      m.h.push(+m.p.toFixed(2)); if (m.h.length > 80) m.h.shift();
    });
    if (!$('market').classList.contains('hidden')) renderMarket();
  }
  if (newsT <= 0) { newsT = mr(45, 90); const n = mpick(NEWS); stockMove(n[0], n[2] * mr(0.08, 0.22)); toast(`AetherX · ${n[0]} ${n[2] > 0 ? '▲' : '▼'} ${n[1]}`, n[2] > 0 ? 'gold' : 'red'); }
}
function trade(sym, n) {
  const m = G.market.find(q => q.s === sym); const h = G.shares[sym] || { n: 0, avg: 0 };
  if (n > 0) { const cost = m.p * n * 1.005; if (G.credits < cost) { n = Math.floor(G.credits / (m.p * 1.005)); if (n <= 0) return; } const c2 = m.p * n * 1.005; G.credits -= Math.round(c2); h.avg = (h.avg * h.n + m.p * n) / (h.n + n); h.n += n; }
  else { n = Math.min(-n, h.n); if (n <= 0) return; const proceeds = m.p * n * 0.995; G.credits += Math.round(proceeds); const profit = (m.p * 0.995 - h.avg) * n; G.stats.trade += Math.max(0, profit); G.stats.earned += Math.max(0, Math.round(profit)); h.n -= n; if (!h.n) h.avg = 0; }
  G.shares[sym] = h; AU.zap(900, 0.05, 0.05, 'triangle'); saveGame(); renderMarket();
}
function renderMarket() {
  let port = 0; for (const m of G.market) port += (G.shares[m.s]?.n || 0) * m.p;
  $('mktHead').textContent = `CASH ${G.credits.toLocaleString()} CR · PORTFOLIO ${Math.round(port).toLocaleString()} CR · 0.5% FEE PER TRADE`;
  $('mktRows').innerHTML = G.market.map((m, k) => {
    const h = G.shares[m.s] || { n: 0, avg: 0 }; const ch = m.h.length > 1 ? (m.p / m.h[Math.max(0, m.h.length - 21)] - 1) * 100 : 0;
    const pl = h.n ? (m.p - h.avg) * h.n : 0;
    return `<div class="item mrow"><div><h3>${m.s} <span style="opacity:.6;font-size:12px">${STOCKS[k].n}</span></h3><div class="lv" style="color:${ch >= 0 ? '#7dff8a' : '#ff5a76'}">${m.p.toFixed(2)} CR · ${ch >= 0 ? '+' : ''}${ch.toFixed(1)}% (1 min)</div><p>${h.n ? `Own ${h.n} @ ${h.avg.toFixed(2)} · P/L <b style="color:${pl >= 0 ? '#7dff8a' : '#ff5a76'}">${pl >= 0 ? '+' : ''}${Math.round(pl)}</b>` : 'No position'}</p></div><canvas class="spark" data-k="${k}" width="220" height="56"></canvas><div class="row"><button class="btn" data-t="${m.s}" data-n="1">+1</button><button class="btn" data-t="${m.s}" data-n="10">+10</button><button class="btn" data-t="${m.s}" data-n="100">+100</button><button class="btn" data-t="${m.s}" data-n="-10" ${h.n ? '' : 'disabled'}>-10</button><button class="btn" data-t="${m.s}" data-n="-999999" ${h.n ? '' : 'disabled'}>SELL ALL</button></div></div>`;
  }).join('');
  $('mktRows').querySelectorAll('[data-t]').forEach(b => b.onclick = () => trade(b.dataset.t, +b.dataset.n));
  $('mktRows').querySelectorAll('canvas.spark').forEach(cv => {
    const h = G.market[+cv.dataset.k].h, c = cv.getContext('2d'); const mn = Math.min(...h), mx = Math.max(...h); c.clearRect(0, 0, cv.width, cv.height);
    c.strokeStyle = h[h.length - 1] >= h[0] ? '#7dff8a' : '#ff5a76'; c.lineWidth = 2; c.beginPath();
    h.forEach((v, i) => { const x = i / Math.max(1, h.length - 1) * (cv.width - 4) + 2, y = cv.height - 4 - (v - mn) / Math.max(1e-6, mx - mn) * (cv.height - 8); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
  });
}

// ================= MILESTONES =================
const MS = [
  ['c1', 'First Gig', 'Complete 1 contract', () => G.done, 1, 200], ['c10', 'Contractor', 'Complete 10 contracts', () => G.done, 10, 1500],
  ['c25', 'Fixer', 'Complete 25 contracts', () => G.done, 25, 4000], ['c50', 'Legend of Aetheria', 'Complete 50 contracts', () => G.done, 50, 12000],
  ['cats', 'Jack of All Trades', 'Finish a contract in all 6 categories', () => Object.keys(G.cats).length, 6, 2500],
  ['streak5', 'On a Roll', 'Reach a 5-contract streak', () => G.bestStreak, 5, 1200], ['streak10', 'Unstoppable', 'Reach a 10-contract streak', () => G.bestStreak, 10, 4000],
  ['k10', 'Drone Hunter', 'Destroy 10 drones', () => G.stats.kills, 10, 300], ['k100', 'Sky Exterminator', 'Destroy 100 drones', () => G.stats.kills, 100, 3000],
  ['boss', 'Warden Breaker', 'Defeat a boss drone', () => G.stats.boss, 1, 2000], ['gold', 'Gold Rush', 'Shoot down a golden drone', () => G.stats.golden, 1, 800],
  ['drv', 'Road Warrior', 'Drive 20 km', () => G.stats.drive / 1000, 20, 1200], ['fly', 'Frequent Flyer', 'Fly 50 km in a hover jet', () => G.stats.fly / 1000, 50, 2000],
  ['walk', 'Street Level', 'Travel 5 km on foot', () => G.stats.walk / 1000, 5, 600], ['alt', 'Edge of Space', 'Reach 1,500 m altitude', () => G.stats.maxAlt, 1500, 1000],
  ['shard', 'Shard Collector', 'Collect 25 data shards', () => G.stats.shards, 25, 700], ['drop', 'Pod Snatcher', 'Grab 10 supply pods', () => G.stats.drops, 10, 1500],
  ['drift', 'Drift King', 'Drift for 120 s in total', () => G.stats.drift, 120, 1500], ['air', 'Hang Time', '30 s of total car airtime', () => G.stats.air, 30, 1200],
  ['stunt', 'Show-off', 'Earn 2,000 CR from stunts', () => G.stats.stunt, 2000, 1000], ['scrap', 'Scavenger', 'Earn 1,500 CR from drone salvage', () => G.stats.scrap, 1500, 800],
  ['prop1', 'First Deed', 'Own a property', () => Object.keys(G.props).length, 1, 500], ['prop3', 'Landlord', 'Own 3 properties', () => Object.keys(G.props).length, 3, 2500],
  ['passive', 'Passive Mogul', 'Earn 10,000 CR from properties', () => G.stats.passive, 10000, 3000], ['trade', 'Market Maker', 'Make 5,000 CR trading profit', () => G.stats.trade, 5000, 2500],
  ['rich', 'Millionaire', 'Earn 1,000,000 CR in total', () => G.stats.earned, 1e6, 50000],
];
let msT = 1;
function updateMilestones(dt) {
  msT -= dt; if (msT > 0) return; msT = 1;
  for (const [id, n, , f, goal, r] of MS) if (!G.ms[id] && f() >= goal) { G.ms[id] = true; earn(r, '', 'gold', `MILESTONE · ${n} · +${r.toLocaleString()} CR`); AU.chime(990, 1485); saveGame(); }
}
function renderMilestones() {
  const done = MS.filter(m => G.ms[m[0]]).length;
  return `<div class="sub orb" style="margin-bottom:12px">${done} / ${MS.length} UNLOCKED</div><div class="items">` + MS.map(([id, n, d, f, goal, r]) => { const v = Math.min(goal, f()); const pct = v / goal * 100; return `<div class="item" style="${G.ms[id] ? 'border-color:#ffd36b' : ''}"><h3>${G.ms[id] ? '✓ ' : ''}${n}</h3><p>${d}</p><div class="bar"><i style="width:${pct}%;background:${G.ms[id] ? '#ffd36b' : '#5ee7ff'}"></i></div><div class="lv">${goal >= 100 ? Math.floor(v).toLocaleString() : (Math.floor(v * 10) / 10)} / ${goal.toLocaleString()} · REWARD ${r.toLocaleString()} CR</div></div>`; }).join('') + '</div>';
}
function renderCareer() {
  const s = G.stats; const row = (a, b) => `<div class="set"><span>${a}</span><b class="orb" style="font-size:14px">${b}</b></div>`;
  return `<div class="grid2">${row('Rank', `${rankName()} (${rank()})`)}${row('Pay multiplier', `x${payMult().toFixed(2)}`)}${row('Contracts done', G.done)}${row('Current / best streak', `${G.streak} / ${G.bestStreak}`)}${row('Total earned', `${Math.round(s.earned).toLocaleString()} CR`)}${row('Property income / min', `${propIncome().toLocaleString()} CR`)}${row('Drones destroyed', s.kills)}${row('Bosses / golden drones', `${s.boss} / ${s.golden}`)}${row('Driven', `${(s.drive / 1000).toFixed(1)} km`)}${row('Flown', `${(s.fly / 1000).toFixed(1)} km`)}${row('On foot', `${(s.walk / 1000).toFixed(1)} km`)}${row('Highest altitude', `${Math.round(s.maxAlt)} m`)}${row('Stunt cash', `${Math.round(s.stunt).toLocaleString()} CR`)}${row('Salvage', `${Math.round(s.scrap).toLocaleString()} CR`)}${row('Supply pods', s.drops)}${row('Trading profit', `${Math.round(s.trade).toLocaleString()} CR`)}</div>
  <h2>HOW TO EARN</h2><div class="note" style="opacity:.9;line-height:1.6">Contracts (J) pay the most — rank (every 5 jobs) and win streaks raise every payout. Stunts pay instantly: drift, big air, near misses with traffic, and low-altitude jet passes. Grab green supply pods, gold data shards and orange drone salvage. Golden drones carry big bounties. Buy properties (B) for income every minute, and trade on AetherX (X).</div>`;
}

// ================= SHOP =================
const SHOP = [
  // SUIT & MOBILITY
  { id: 'grapple', cat: 'suit', name: 'Magno-Grapple', desc: 'Unlock the grapple hook (E). Zip to any tower within 220 m.', max: 1, base: 350 },
  { id: 'fuel', cat: 'suit', name: 'Fusion Fuel Cell', desc: '+2 s of jetpack flight per level.', max: 5, base: 400 },
  { id: 'thrust', cat: 'suit', name: 'Ion Thrusters', desc: 'Stronger, faster jetpack climb.', max: 5, base: 450 },
  { id: 'armor', cat: 'suit', name: 'Nano-Weave Armor', desc: '+25 max integrity per level.', max: 4, base: 600 },
  { id: 'shield', cat: 'suit', name: 'Aegis Emitter', desc: '+1.5 s shield bubble duration (Q).', max: 4, base: 500 },
  { id: 'chrono', cat: 'suit', name: 'Chrono Field', desc: 'Unlock bullet-time: the world slows for 6 s (T).', max: 1, base: 2200 },
  { id: 'boots', cat: 'suit', name: 'Hover Boots', desc: '+20% walking, sprinting and air-control speed per level.', max: 3, base: 450, isNew: 1 },
  { id: 'spring', cat: 'suit', name: 'Spring Servos', desc: '+15% jump height per level.', max: 3, base: 350, isNew: 1 },
  { id: 'regen', cat: 'suit', name: 'Fuel Recycler', desc: 'Jetpack fuel refills faster on the ground and slowly in mid-air.', max: 3, base: 600, isNew: 1 },
  { id: 'glide', cat: 'suit', name: 'Nano-Wing Glider', desc: 'Out of fuel? Keep holding SPACE to glide where you look.', max: 1, base: 1200, isNew: 1 },
  { id: 'medkit', cat: 'suit', name: 'Nanite Medkit', desc: 'Health regenerates sooner and faster after taking hits.', max: 3, base: 550, isNew: 1 },
  { id: 'decoy', cat: 'suit', name: 'Holo Decoy', desc: 'Drop a hologram (Z) that every drone targets for 8 s.', max: 1, base: 1800, isNew: 1 },
  { id: 'cool', cat: 'suit', name: 'Quantum Capacitor', desc: '-15% cooldown on shield, EMP, chrono, decoy and missiles per level.', max: 3, base: 900, isNew: 1 },
  // WEAPONS
  { id: 'dmg', cat: 'weapons', name: 'Plasma Coil', desc: '+40% blaster damage per level (also boosts missiles and turret).', max: 5, base: 450 },
  { id: 'rate', cat: 'weapons', name: 'Rapid Capacitor', desc: 'Faster blaster fire rate.', max: 4, base: 550 },
  { id: 'emp', cat: 'weapons', name: 'EMP Pulse', desc: 'Unlock a 70 m shockwave that fries drones (G).', max: 1, base: 1500 },
  { id: 'spread', cat: 'weapons', name: 'Tri-Barrel Mod', desc: 'Blaster fires 3 bolts in a fan (60% damage each).', max: 1, base: 1400, isNew: 1 },
  { id: 'rail', cat: 'weapons', name: 'Rail Accelerator', desc: '+30% bolt speed and a bigger hit window per level.', max: 2, base: 800, isNew: 1 },
  { id: 'homing', cat: 'weapons', name: 'Seeker Chip', desc: 'Your bolts curve toward drones in front of you.', max: 1, base: 2000, isNew: 1 },
  { id: 'crit', cat: 'weapons', name: 'Overcharge Cells', desc: '+15% chance per level for a 3x critical hit.', max: 3, base: 700, isNew: 1 },
  { id: 'missile', cat: 'weapons', name: 'Micro-Missile Pod', desc: 'Right-click fires a homing missile with 14 m splash damage.', max: 1, base: 2600, isNew: 1 },
  { id: 'buddy', cat: 'weapons', name: 'Sentry Buddy', desc: 'A turret drone orbits you and shoots enemies. Level 2 fires twice as fast.', max: 2, base: 3000, isNew: 1 },
  // VEHICLES
  { id: 'turbo', cat: 'vehicles', name: 'Car Turbo Core', desc: '+8 m/s car top speed per level.', max: 4, base: 400 },
  { id: 'after', cat: 'vehicles', name: 'Jet Afterburner', desc: 'Faster hover jet cruise and boost.', max: 4, base: 700 },
  { id: 'jet', cat: 'vehicles', name: 'Personal Hover Jet', desc: 'Your own gold hover jet, summon anywhere (H).', max: 1, base: 2500 },
  { id: 'nitro', cat: 'vehicles', name: 'Nitro Tanks', desc: 'Stronger SHIFT boost: more acceleration and boost top speed.', max: 3, base: 500, isNew: 1 },
  { id: 'grip', cat: 'vehicles', name: 'Mag-Grip Tyres', desc: '+20% grip and sharper steering per level.', max: 3, base: 450, isNew: 1 },
  { id: 'carjump', cat: 'vehicles', name: 'Car Jump Jets', desc: 'Press R while driving to hop your car over traffic.', max: 1, base: 1600, isNew: 1 },
  { id: 'jetarmor', cat: 'vehicles', name: 'Jet Hull Plating', desc: '-30% hover jet crash damage per level.', max: 2, base: 700, isNew: 1 },
  // PERKS
  { id: 'magnet', cat: 'perks', name: 'Credit Magnet', desc: 'Bigger pickup radius for shards, salvage and pods; pulls salvage to you.', max: 3, base: 500, isNew: 1 },
  { id: 'salvage', cat: 'perks', name: 'Salvage Scanner', desc: '+50% drone salvage value per level.', max: 2, base: 700, isNew: 1 },
  { id: 'bounty', cat: 'perks', name: 'Bounty License', desc: '+25% drone and golden-drone bounties per level.', max: 3, base: 800, isNew: 1 },
  { id: 'sponsor', cat: 'perks', name: 'Stunt Sponsorship', desc: '+30% stunt cash per level.', max: 3, base: 650, isNew: 1 },
  { id: 'negot', cat: 'perks', name: 'Negotiator Chip', desc: '+6% on every contract payout per level.', max: 5, base: 1000, isNew: 1 },
  { id: 'timer', cat: 'perks', name: 'Dilation Watch', desc: '+10% contract time limits per level.', max: 3, base: 600, isNew: 1 },
  { id: 'uplink', cat: 'perks', name: 'Orbital Uplink', desc: 'Supply pods drop more often and pay +25% per level.', max: 2, base: 1200, isNew: 1 },
  { id: 'insure', cat: 'perks', name: 'Life Insurance', desc: 'Knockout medical fee drops from 10% to 2% of your credits.', max: 1, base: 1500, isNew: 1 },
];
const cost = (it) => Math.round(it.base * (1 + up(it.id) * 0.8) / 50) * 50;
let jobTab = 'board';
function buy(id) {
  const it = SHOP.find(s => s.id === id); const c = cost(it);
  if (up(id) >= it.max || G.credits < c) return;
  G.credits -= c; G.upg[id] = up(id) + 1; saveGame(); AU.chime(700, 1050); renderShop();
  if (id === 'armor') P.hp = maxHp();
}
const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function renderJobs() {
  document.querySelectorAll('[data-jtab]').forEach(b => b.classList.toggle('on', b.dataset.jtab === jobTab));
  $('jobBtns').classList.toggle('hidden', jobTab !== 'board');
  $('jobSub').textContent = `RANK ${rankName()} · STREAK ${G.streak} · PAY x${payMult().toFixed(2)} · ${TPL.length} CONTRACT TYPES`;
  if (jobTab === 'ms') { $('jobItems').innerHTML = renderMilestones(); return; }
  if (jobTab === 'career') { $('jobItems').innerHTML = renderCareer(); return; }
  const filt = ['all', ...Object.keys(CATS)].map(k => `<button class="btn ${boardFilter === k ? 'on' : ''}" data-cf="${k}" style="${k !== 'all' ? `color:${CATS[k].css}` : ''}">${k === 'all' ? 'ALL' : CATS[k].name}</button>`).join('');
  const act = mission ? `<div class="item m" style="border-left-color:${CATS[mission.cat].css};grid-column:1/-1"><h3>ACTIVE · ${mission.name}</h3><p>${mission.desc}</p><div class="lv">REWARD ${reward(mission).toLocaleString()} CR · STEP ${mission.idx + 1}/${mission.steps.length} · ${fmtT(mission.t)} LEFT</div></div>` : '';
  const list = contracts.map((c, k) => [c, k]).filter(([c]) => boardFilter === 'all' || c.cat === boardFilter);
  $('jobItems').innerHTML = `<div class="row" style="margin-bottom:12px">${filt}</div><div class="items">` + act + (list.length ? list.map(([c, k]) => {
    const cs = CATS[c.cat];
    return `<div class="item m" style="border-left-color:${cs.css}"><div class="lv" style="color:${cs.css}">${cs.name}</div><h3>${c.name}</h3><p>${c.desc}</p><div class="lv">${reward(c).toLocaleString()} CR · ${fmtT(c.time)} · ${c.steps.length} STEP${c.steps.length > 1 ? 'S' : ''}${c.startDist ? ` · ${c.startDist} m AWAY` : ''}</div><div class="lv" style="opacity:.75">${REQ_TXT[c.req]}${c.noDamage ? ' · NO DAMAGE' : ''}${c.noCrash ? ' · NO CRASH' : ''}</div><div style="margin-top:8px"><button class="btn" data-acc="${k}" ${mission ? 'disabled' : ''}>ACCEPT</button></div></div>`;
  }).join('') : `<div class="note">No ${boardFilter === 'all' ? '' : CATS[boardFilter].name.toLowerCase() + ' '}contracts on the board. Try NEW CONTRACTS.</div>`) + '</div>';
  $('jobItems').querySelectorAll('[data-acc]').forEach(b => b.onclick = () => acceptContract(+b.dataset.acc));
  $('jobItems').querySelectorAll('[data-cf]').forEach(b => b.onclick = () => { boardFilter = b.dataset.cf; if (boardFilter !== 'all' && !contracts.some(c => c.cat === boardFilter)) { const pool = TPL.filter(t => t.cat === boardFilter).sort(() => Math.random() - 0.5).slice(0, 3); for (const t of pool) { const c = genContract(t); if (c) contracts.push(c); } } renderJobs(); });
}

// ================= STATS TRACKING =================
const lastPos = new THREE.Vector3(); let statT = 0, saveT = 10;
function updateStats(dt) {
  const p = curPos();
  if (lastPos.lengthSq() > 0) { const d = lastPos.distanceTo(p); if (d < 50) { if (P.mode === 'car') G.stats.drive += d; else if (P.mode === 'jet') G.stats.fly += d; else G.stats.walk += d; } }
  lastPos.copy(p); if (p.y > G.stats.maxAlt) G.stats.maxAlt = p.y;
  saveT -= dt; if (saveT <= 0) { saveT = 10; saveGame(); }
}

// ================= MINIMAP =================
let mapCanvas, MAPW;
function buildMinimap() {
  MAPW = 2 * (LAND + 500); const MR = 1400; mapCanvas = document.createElement('canvas'); mapCanvas.width = mapCanvas.height = MR;
  const c = mapCanvas.getContext('2d'); const s = MR / MAPW; const w = (x) => (x + MAPW / 2) * s;
  c.fillStyle = '#0b2433'; c.fillRect(0, 0, MR, MR);
  c.fillStyle = '#4b5966'; c.fillRect(w(-LAND), w(-LAND), 2 * LAND * s, 2 * LAND * s);
  c.fillStyle = '#2e3842'; c.fillRect(w(-HALF - R / 2), w(-HALF - R / 2), (2 * HALF + R) * s, (2 * HALF + R) * s);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = blockType[j * N + i]; const x0 = w(rc(i) + R / 2), z0 = w(rc(j) + R / 2), sz = (B - R) * s;
    c.fillStyle = t === 1 ? '#2f6e3c' : t === 2 ? '#6d7d8c' : t === 3 ? '#8a99a8' : '#39444f'; c.fillRect(x0, z0, sz, sz);
  }
  for (const f of footprints) {
    const k = clamp(f.h / 500, 0, 1); c.fillStyle = `rgb(${Math.round(120 + 120 * k)},${Math.round(150 + 95 * k)},${Math.round(170 + 85 * k)})`;
    if (f.round) { c.beginPath(); c.arc(w(f.x), w(f.z), Math.min(f.w, f.d) / 2 * s, 0, TAU); c.fill(); } else c.fillRect(w(f.x - f.w / 2), w(f.z - f.d / 2), f.w * s, f.d * s);
  }
  if (maglev) { c.strokeStyle = 'rgba(94,231,255,.6)'; c.lineWidth = 2; c.beginPath(); c.arc(w(0), w(0), maglev.Rm * s, 0, TAU); c.stroke(); }
  c.fillStyle = '#5ee7ff'; for (const l of lifts) { c.beginPath(); c.arc(w(l.x), w(l.z), 3, 0, TAU); c.fill(); }
}
function drawMarkers(c, scl, big) {
  const rad = (px) => px / scl;
  for (const g of gateObjs) { c.strokeStyle = '#b48cff'; c.lineWidth = rad(2.5); c.beginPath(); c.arc(g.x, g.z, rad(big ? 9 : 7), 0, TAU); c.stroke(); }
  for (const p of pads) { c.fillStyle = 'rgba(255,211,107,.55)'; c.fillRect(p.x - rad(2.5), p.z - rad(2.5), rad(5), rad(5)); }
  for (const o of orbSpots) if (o.alive) { c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(o.x, o.z, rad(2), 0, TAU); c.fill(); }
  for (const v of vehicles) if (v !== P.veh) { c.fillStyle = v.kind === 'jet' ? '#9ff1ff' : '#dfe8ef'; c.fillRect(v.pos.x - rad(3), v.pos.z - rad(3), rad(6), rad(6)); }
  for (const d of drones) { c.fillStyle = '#ff5a76'; c.beginPath(); c.arc(d.g.position.x, d.g.position.z, rad(4), 0, TAU); c.fill(); }
  for (const s2 of SCRAP) { c.fillStyle = '#ffa24d'; c.fillRect(s2.p.x - rad(1.5), s2.p.z - rad(1.5), rad(3), rad(3)); }
  if (pod.active && pod.target) { c.fillStyle = '#7dff8a'; c.fillRect(pod.target.x - rad(5), pod.target.z - rad(5), rad(10), rad(10)); }
  for (const d of drones) if (d.kind === 'golden' || d.kind === 'boss') { c.fillStyle = d.kind === 'golden' ? '#ffd36b' : '#ff8a3d'; c.beginPath(); c.arc(d.g.position.x, d.g.position.z, rad(7), 0, TAU); c.fill(); }
  if (mission) {
    const css = CATS[mission.cat].css; c.fillStyle = css; c.strokeStyle = css;
    const st = mission.steps[mission.idx]; const tg = missionTarget();
    if (st.k === 'collect') for (const q of st.pts) if (!q.got) { c.beginPath(); c.arc(q.x, q.z, rad(4), 0, TAU); c.fill(); }
    if (tg) { c.beginPath(); c.arc(tg.x, tg.z, rad(7), 0, TAU); c.fill(); }
    const path = mission.steps.slice(mission.idx).filter(q => q.p && (q.k === 'go' || q.k === 'ring' || q.k === 'hold')).map(q => q.p);
    if (path.length > 1) { c.lineWidth = rad(2); c.beginPath(); path.forEach((p, k) => k ? c.lineTo(p.x, p.z) : c.moveTo(p.x, p.z)); c.stroke(); }
  }
}
function drawMinimap() {
  const cv = $('minimap'), c = cv.getContext('2d'), Wd = cv.width; const p = curPos();
  const yaw = P.mode === 'foot' ? camS.yaw : P.veh.yaw;
  const range = P.mode === 'jet' ? 1400 : P.mode === 'car' ? 800 : 520; const scl = Wd / range;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#071622'; c.fillRect(0, 0, Wd, Wd);
  c.save(); c.translate(Wd / 2, Wd / 2); c.rotate(yaw - Math.PI); c.scale(scl, scl); c.translate(-p.x, -p.z);
  c.drawImage(mapCanvas, -MAPW / 2, -MAPW / 2, MAPW, MAPW);
  drawMarkers(c, scl, false);
  c.restore();
  c.fillStyle = '#5ee7ff'; c.shadowColor = '#5ee7ff'; c.shadowBlur = 10; c.beginPath(); c.moveTo(Wd / 2, Wd / 2 - 13); c.lineTo(Wd / 2 + 9, Wd / 2 + 10); c.lineTo(Wd / 2, Wd / 2 + 5); c.lineTo(Wd / 2 - 9, Wd / 2 + 10); c.closePath(); c.fill(); c.shadowBlur = 0;
}
function drawBigMap() {
  const cv = $('bigmapC'), c = cv.getContext('2d'), Wd = cv.width, scl = Wd / MAPW;
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(mapCanvas, 0, 0, Wd, Wd);
  c.save(); c.translate(Wd / 2, Wd / 2); c.scale(scl, scl); drawMarkers(c, scl, true);
  const p = curPos(), yaw = P.mode === 'foot' ? camS.yaw : P.veh.yaw;
  c.translate(p.x, p.z); c.rotate(-yaw + Math.PI); c.fillStyle = '#5ee7ff'; const r = 14 / scl; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.7, r * 0.8); c.lineTo(0, r * 0.4); c.lineTo(-r * 0.7, r * 0.8); c.closePath(); c.fill();
  c.restore();
  c.font = '600 22px Orbitron, sans-serif'; c.fillStyle = '#b48cff'; for (const g of gateObjs) c.fillText(gateName(g), (g.x + MAPW / 2) * scl + 14, (g.z + MAPW / 2) * scl + 6);
  c.fillStyle = 'rgba(234,246,255,.8)'; c.font = '500 18px Rajdhani, sans-serif'; c.fillText('Cyan dots: grav lifts · Gold squares: rooftop skyports · Purple rings: teleport gates · Red: drones', 20, Wd - 20);
}

// ================= ENVIRONMENT UPDATE =================
let boltMesh = null;
const _c1 = new THREE.Color(), _c2 = new THREE.Color(), _c3 = new THREE.Color();
function strikeLightning() {
  const p = camera.position, a = Math.random() * TAU, d = mr(200, 1600);
  const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, top = 900, bottom = topAt(x, z);
  const pts = []; let cx = x + mr(-200, 200), cz = z + mr(-200, 200);
  for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push(new THREE.Vector3(lerp(cx, x, t) + (k && k < 16 ? mr(-35, 35) : 0), lerp(top, bottom, t), lerp(cz, z, t) + (k && k < 16 ? mr(-35, 35) : 0))); }
  if (boltMesh) { scene.remove(boltMesh); boltMesh.geometry.dispose(); }
  boltMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 64, 1.6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 8, 12), fog: false }));
  scene.add(boltMesh); W.boltT = 0.25; W.flash = 1;
  AU.noise(3.5, 0.6, 400, 'lowpass', Math.min(4, d / 340)); AU.noise(0.4, 0.4, 3000, 'lowpass', Math.min(4, d / 340));
}
function updateEnv(dt) {
  W.hour = (W.hour + dt * S.timeSpeed * (24 / 1200)) % 24;
  // weather state machine
  if (MP.role === 'client' && MP.joined) { /* host controls weather */ }
  else if (S.weather !== 'auto') W.target = S.weather;
  else { W.timer -= dt; if (W.timer <= 0) { const r = Math.random(); W.target = r < 0.34 ? 'clear' : r < 0.58 ? 'cloudy' : r < 0.76 ? 'rain' : r < 0.88 ? 'storm' : 'fog'; W.timer = mr(120, 260); toast(`Weather shifting · ${WNAMES[W.target]}`); } }
  const tg = WX[W.target]; for (const k in tg) W.cur[k] = damp(W.cur[k], tg[k], 0.25, dt);
  const cw = W.cur;
  W.wet = damp(W.wet, cw.rain > 0.1 ? 1 : 0, cw.rain > 0.1 ? 0.12 : 0.03, dt); U.wet.value = W.wet;
  // sun
  const ang = (W.hour - 6) / 24 * TAU, el = Math.sin(ang) * 1.25, az = ang * 0.9 + 0.6;
  const sd = W.sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize();
  sky.material.uniforms.sunPosition.value.copy(sd);
  const night = smoothstep(0.1, -0.14, sd.y); U.night.value = night;
  const sky_ = sky.material.uniforms; sky_.turbidity.value = lerp(3.5, 16, cw.cloud); sky_.rayleigh.value = lerp(1.35, 0.35, cw.cloud) * (1 - 0.3 * night); sky_.mieCoefficient.value = lerp(0.004, 0.03, cw.cloud);
  const dayAmt = smoothstep(-0.04, 0.22, sd.y);
  const lowSun = 1 - smoothstep(0.02, 0.35, sd.y);
  const sunCol = _c1.setRGB(1, 0.95, 0.88).lerp(_c2.setRGB(1, 0.52, 0.28), lowSun * dayAmt);
  const isMoon = sd.y < -0.03; const ld = isMoon ? tmpV.copy(sd).negate() : tmpV.copy(sd);
  if (ld.y < 0.08) ld.y = 0.08; ld.normalize();
  sun.intensity = isMoon ? 0.35 * night * (1 - 0.8 * cw.cloud) : 4.0 * dayAmt * (1 - 0.78 * cw.cloud);
  sun.color.copy(isMoon ? _c2.setRGB(0.55, 0.65, 1.0) : sunCol);
  hemi.color.setRGB(lerp(0.62, 0.09, night), lerp(0.75, 0.13, night), lerp(1.0, 0.24, night)).multiplyScalar(1 - 0.35 * cw.cloud * (1 - night));
  hemi.groundColor.setRGB(lerp(0.3, 0.03, night), lerp(0.28, 0.04, night), lerp(0.26, 0.06, night));
  hemi.intensity = lerp(1.0, 0.55, night) * (1 - 0.25 * cw.storm) + W.flash * 6;
  renderer.toneMappingExposure = lerp(0.5, 0.7, night) * (1 - 0.15 * cw.storm * (1 - night));
  // fog
  const sunColSaved = _c3.copy(sunCol);
  const fogDay = _c1.setRGB(0.66, 0.75, 0.86).lerp(_c2.setRGB(0.95, 0.66, 0.5), lowSun * dayAmt * (1 - cw.cloud));
  const grey = 0.62 * (1 - 0.45 * cw.storm);
  fogDay.lerp(_c2.setRGB(grey, grey * 1.03, grey * 1.07), cw.cloud * 0.75);
  fogDay.lerp(_c2.setRGB(0.03, 0.05, 0.085), night);
  scene.fog.color.copy(fogDay); scene.fog.density = cw.fog * (1 + 0.6 * night * 0);
  // clouds
  cloudUniforms.uCover.value = cw.cloud; cloudUniforms.uDark.value = cw.storm * 0.8 + cw.rain * 0.3;
  cloudUniforms.uFog.value = clamp(0.25 + smoothstep(0.0003, 0.002, cw.fog) * 0.75, 0, 1);
  cloudUniforms.uSun.value.copy(sd.y > -0.1 ? sd : tmpV2.copy(sd).negate());
  cloudUniforms.uSunCol.value.copy(sunColSaved).multiplyScalar(lerp(1.0, 0.07, night));
  cloudUniforms.uSky.value.setRGB(lerp(0.6, 0.03, night), lerp(0.7, 0.05, night), lerp(0.85, 0.1, night));
  cloudUniforms.uFogCol.value.copy(scene.fog.color);
  stars.material.opacity = night * (1 - cw.cloud * 0.9);
  moon.material.opacity = night * (1 - cw.cloud * 0.85);
  // follow camera
  sky.position.copy(camera.position); sky.scale.setScalar(2000);
  cloudMesh.position.copy(camera.position); cloudMesh.scale.setScalar(1500);
  stars.position.copy(camera.position); stars.scale.setScalar(camera.far * 0.8);
  moon.position.copy(camera.position).addScaledVector(tmpV2.copy(sd).negate(), camera.far * 0.7); moon.scale.setScalar(camera.far * 0.014);
  // water
  if (waterReal.visible) { const wu = waterReal.material.uniforms; wu.time.value += dt * 0.6; wu.sunDirection.value.copy(ld); wu.sunColor.value.copy(sun.color).multiplyScalar(Math.min(1, sun.intensity / 4)); wu.distortionScale.value = 3 + cw.rain * 4; wu.waterColor.value.setRGB(lerp(0.04, 0.01, night), lerp(0.22, 0.04, night), lerp(0.3, 0.07, night)); }
  else waterCheap.material.normalMap.offset.set(U.time.value * 0.004, U.time.value * 0.003);
  // rain
  rainMat.uniforms.uCam.value.copy(camera.position); rainMat.uniforms.uInt.value = cw.rain;
  rainMat.uniforms.uWind.value.set(0.12 + cw.wind * 0.25, 0.05 + cw.wind * 0.1);
  rainMesh.visible = cw.rain > 0.02; rainMesh.geometry.setDrawRange(0, Math.floor(Math.min(Q.rain, MAXC.rain)) * 2);
  // lightning
  if (cw.storm > 0.6) { W.nextBolt -= dt; if (W.nextBolt <= 0) { W.nextBolt = mr(3, 10); strikeLightning(); } }
  if (W.boltT > 0) { W.boltT -= dt; if (boltMesh) boltMesh.visible = W.boltT > 0 && Math.random() > 0.25; }
  W.flash = Math.max(0, W.flash - dt * 3.5);
  // audio ambience
  AU.set(AU.rainG?.g, cw.rain * 0.22, 0.5); AU.set(AU.windG?.g, 0.03 + cw.wind * 0.08 + clamp(curPos().y / 600, 0, 0.12), 0.5);
  // env map refresh
  W.envTimer -= dt;
  if (W.envTimer <= 0 && (W.lastEnvDir.distanceTo(sd) > 0.025 || Math.abs(W.lastCloud - cw.cloud) > 0.05)) {
    W.envTimer = 1.2; W.lastEnvDir.copy(sd); W.lastCloud = cw.cloud;
    const old = envRT; envRT = pmrem.fromScene(envScene, 0, 0.1, 200); scene.environment = envRT.texture; if (old) old.dispose();
  }
  // bloom & grade
  if (bloomPass) { bloomPass.strength = 0.22 + night * 0.38 + W.flash * 0.4; bloomPass.threshold = lerp(1.0, 0.85, night); }
  gradePass.uniforms.uFlash.value = W.flash * 0.35; gradePass.uniforms.uTime.value = U.time.value;
  gradePass.uniforms.uChrono.value = damp(gradePass.uniforms.uChrono.value, P.chronoT > 0 ? 1 : 0, 6, dt);
  hurtFx = Math.max(0, hurtFx - dt * 2.2); gradePass.uniforms.uHurt.value = hurtFx * 0.8 + (P.hp < maxHp() * 0.3 ? 0.25 + 0.1 * Math.sin(U.time.value * 6) : 0);
  flashLight.intensity *= Math.exp(-dt * 9);
}

function updateDevices(dt) {
  const t = U.time.value;
  RINGS.forEach((r, k) => {
    _o3.position.set(r.x, r.y, r.z); _o3.rotation.set(Math.PI / 2 + r.tilt * Math.sin(t * 0.3 + r.ph), r.ph + t * r.sp, 0); _o3.scale.setScalar(r.R); _o3.updateMatrix(); ringMesh.setMatrixAt(k * 2, _o3.matrix);
    _o3.rotation.set(Math.PI / 2 - r.tilt * Math.cos(t * 0.25 + r.ph), -t * r.sp * 0.7, 0); _o3.scale.setScalar(r.R * 0.88); _o3.position.y = r.y + 4; _o3.updateMatrix(); ringMesh.setMatrixAt(k * 2 + 1, _o3.matrix);
  });
  ringMesh.instanceMatrix.needsUpdate = true;
  const ta = turbMesh.instanceMatrix.array;
  TURBS.forEach((tb, k) => setM(ta, k, tb.x, tb.y, tb.z, tb.ph + t * tb.sp, tb.s));
  turbMesh.instanceMatrix.needsUpdate = true;
  if (maglev) {
    maglev.a += dt * 65 / maglev.Rm;
    maglev.cars.forEach((c, k) => { const a = maglev.a - k * 19 / maglev.Rm; c.position.set(Math.cos(a) * maglev.Rm, maglev.Hm + 3.4, Math.sin(a) * maglev.Rm); c.rotation.set(0, -a, 0); });
  }
  if (spire) spire.climbers.forEach(c => { const f = ((t * 45 / spire.TH) + c.ph) % 1; c.g.position.y = spire.H + 30 + f * (spire.TH - 60); c.g.rotation.y = t * 0.2; });
  for (const g of gateObjs) { g.ring2.rotation.z = t * 0.8; g.disk.rotation.z = -t * 0.5; }
  // credit orbs
  const p = curPos(); const oa = orbMesh.instanceMatrix.array;
  orbSpots.forEach((o, k) => {
    if (!o.alive) { o.t -= dt; if (o.t <= 0) o.alive = true; setM(oa, k, o.x, -100, o.z, 0, 0.001); return; }
    setM(oa, k, o.x, o.y + Math.sin(t * 2 + k) * 0.3, o.z, t * 2 + k, 1);
    const dx = o.x - p.x, dy = o.y - (p.y + 1), dz = o.z - p.z;
    if (dx * dx + dy * dy + dz * dz < (P.mode === 'foot' ? 6.5 : 16) * Math.pow(1 + 0.6 * up('magnet'), 2) && !P.dead) { o.alive = false; o.t = 60; G.stats.shards++; earn(25 + rank() * 2, 'Data shard', ''); AU.chime(1320, 1760); emit(new THREE.Vector3(o.x, o.y, o.z), 30, COL.gold, 8, 0.6, 1.2); }
  });
  orbMesh.instanceMatrix.needsUpdate = true;
  if (empT > 0) { empT += dt; const s = empT * 140; empWave.scale.setScalar(s); empWave.material.opacity = Math.max(0, 0.6 - empT); if (empT > 0.6) { empT = 0; empWave.visible = false; } }
}

// ================= CAMERA =================
function updateCamera(dt) {
  camS.mouseIdle += dt;
  let target, dist;
  if (P.mode === 'foot') {
    const rt = tmpV2.set(-Math.cos(camS.yaw), 0, Math.sin(camS.yaw));
    target = tmpV.copy(P.pos).add(new THREE.Vector3(0, 1.6, 0)).addScaledVector(rt, -0.55); dist = camS.dist;
  } else if (P.mode === 'car') {
    const v = P.veh; if (camS.mouseIdle > 0.9) camS.yaw = dampAng(camS.yaw, v.yaw, 3, dt), camS.pitch = damp(camS.pitch, -0.14, 2, dt);
    target = tmpV.copy(v.pos).add(new THREE.Vector3(0, 1.8, 0)); dist = 8.5 + Math.abs(v.speed) * 0.045;
  } else {
    const v = P.veh; target = tmpV.copy(v.pos).add(new THREE.Vector3(0, 2.6, 0)); dist = 15 + v.vel.length() * 0.04;
  }
  const dir = new THREE.Vector3(Math.sin(camS.yaw) * Math.cos(camS.pitch), Math.sin(camS.pitch), Math.cos(camS.yaw) * Math.cos(camS.pitch));
  let d = dist;
  for (let s = 0.5; s <= dist; s += 0.5) { const px = target.x - dir.x * s, py = target.y - dir.y * s, pz = target.z - dir.z * s; if (py < 0.4 || pointInCols(px, py, pz, 0.35)) { d = Math.max(0.8, s - 0.5); break; } }
  camera.position.copy(target).addScaledVector(dir, -d);
  camera.lookAt(target.x + dir.x * 10, target.y + dir.y * 10, target.z + dir.z * 10);
  if (camS.shake > 0) { camera.position.add(new THREE.Vector3(mr(-1, 1), mr(-1, 1), mr(-1, 1)).multiplyScalar(camS.shake * 0.35)); camS.shake = Math.max(0, camS.shake - dt * 2.5); }
  const spd = P.mode === 'foot' ? Math.hypot(P.vel.x, P.vel.z) : P.veh.vel.length();
  camS.fovKick = damp(camS.fovKick, 0, 3, dt);
  const fov = S.fov + clamp((spd - 20) * 0.12, 0, 16) + camS.fovKick;
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = damp(camera.fov, fov, 4, dt); camera.updateProjectionMatrix(); }
  // shadow focus
  const f = curPos(); const ld = tmpV2.copy(sun.position).sub(sun.target.position).normalize();
  const sdir = W.sunDir.y > -0.03 ? W.sunDir : tmpV2.copy(W.sunDir).negate();
  const L2 = tmpV2.copy(sdir); if (L2.y < 0.08) L2.y = 0.08; L2.normalize();
  sun.target.position.set(f.x, 0, f.z); sun.position.set(f.x + L2.x * 1500, L2.y * 1500, f.z + L2.z * 1500);
}

// ================= COMBAT INPUT =================
function updateAim() {
  const o = camera.position, d = camera.getWorldDirection(aimDir);
  let t = rayCols(o, d, 700); aimDroneHit = null;
  for (const dr of drones) { const oc = tmpV2.subVectors(dr.g.position, o); const tc = oc.dot(d); if (tc < 0) continue; const dd = oc.lengthSq() - tc * tc; if (dd < 2.6 && tc < t) { t = tc; aimDroneHit = dr; } }
  if (P.mode === 'foot' && t < camS.dist + 1.2 && !aimDroneHit) t = 700;
  aimPoint.copy(o).addScaledVector(d, t);
}
function updateFiring(dt) {
  P.fireCd -= dt;
  if (!mouseDown || P.dead || !document.pointerLockElement || P.mode === 'car') return;
  if (P.fireCd > 0) return;
  P.fireCd = 0.17 - up('rate') * 0.025; const dmg = 22 * (1 + 0.4 * up('dmg'));
  let from, base = 230, mul = 1;
  if (P.mode === 'foot') {
    P.aimT = 0.6; const fw = tmpV.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)), rt = tmpV2.set(-Math.cos(P.yaw), 0, Math.sin(P.yaw));
    from = P.pos.clone().add(new THREE.Vector3(0, 1.42, 0)).addScaledVector(rt, 0.42).addScaledVector(fw, 0.75); emit(from, 3, COL.cyan, 5, 0.1, 0.6);
  } else {
    const v = P.veh; const rt = tmpV2.set(-Math.cos(v.yaw), 0, Math.sin(v.yaw)); P.gunSide = -(P.gunSide || 1);
    from = v.pos.clone().addScaledVector(rt, 2.4 * P.gunSide).add(new THREE.Vector3(Math.sin(v.yaw) * 1.5, -0.2, Math.cos(v.yaw) * 1.5)); base = 300; mul = 1.2; P.fireCd *= 0.7;
  }
  const n = up('spread') ? 3 : 1, dir0 = pvpAssist(from, aimPoint.clone().sub(from).normalize(), base * (1 + 0.3 * up('rail')), n > 1), side = new THREE.Vector3(-dir0.z, 0, dir0.x).normalize();
  for (let k = 0; k < n; k++) {
    const crit = Math.random() < 0.15 * up('crit');
    const dir = dir0.clone().addScaledVector(side, (k - (n - 1) / 2) * 0.045).normalize();
    fireBolt(from, dir, false, dmg * mul * (n > 1 ? 0.6 : 1) * (crit ? 3 : 1), base * (1 + 0.3 * up('rail')), { homing: !!up('homing'), crit, pv: pvpPct(n > 1, crit) });
    sendShot(from, dir, base * (1 + 0.3 * up('rail')), false, pvpPct(n > 1, crit));
  }
  if (SND.ready) AU.shot(RY.on ? RY.tier : 2); else AU.zap(1100 + Math.random() * 200, 0.09, 0.07, 'square');
}
const decoyMesh = (() => { const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.6, 3.6), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 1.1, 6, 12), m); b.position.y = 0.2; g.add(b); const r = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.06, 6, 40).rotateX(Math.PI / 2), m); r.position.y = -0.9; g.add(r); g.visible = false; scene.add(g); return g; })();
function useDecoy() {
  if (!up('decoy')) { toast('Holo Decoy not owned — buy it in the shop (B)', 'red'); return; }
  if ((P.decoyCd || 0) > 0 || P.dead) return; P.decoyCd = 25 * cdF();
  const p = curPos(); P.decoy = { pos: new THREE.Vector3(p.x, p.y + 1.2, p.z), t: 8 }; AU.chime(500, 1000); toast('Holo decoy deployed · drones distracted for 8 s');
}
function fireMissile() {
  if (!up('missile')) { toast('Micro-Missile Pod not owned — buy it in the shop (B)', 'red'); return; }
  if ((P.missileCd || 0) > 0 || P.dead || P.mode === 'car') return; P.missileCd = 2 * cdF();
  const from = P.mode === 'foot' ? P.pos.clone().add(new THREE.Vector3(0, 1.9, 0)) : P.veh.pos.clone().add(new THREE.Vector3(0, -0.6, 0));
  const dir = aimPoint.clone().sub(from).normalize(); dir.y += 0.08;
  fireBolt(from, dir, false, 0, 95, { missile: true, homing: true, pv: 0.3 }); sendShot(from, dir, 95, true); AU.noise(0.6, 0.2, 2500, 'bandpass'); emit(from, 14, COL.fire, 6, 0.4, 1.4);
}
function carJump() {
  if (P.mode !== 'car' || !up('carjump') || (P.jumpCd || 0) > 0) return;
  const v = P.veh; if (v.pos.y > 0.8) return; v.vel.y = 14; P.jumpCd = 1.2; AU.noise(0.4, 0.25, 1500, 'bandpass'); emit(v.pos.clone(), 30, COL.cyan, 8, 0.6, 1.6, -4);
}
let buddy = null;
function updateBuddy(dt) {
  if (!up('buddy')) return;
  if (!buddy) { const m = makeDroneModel('normal'); m.g.scale.setScalar(0.55); m.ring.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.6, 3.6) }); m.g.children[2].material = m.ring.material; buddy = { ...m, cd: 1 }; }
  const p = curPos(), t = U.time.value, g = buddy.g;
  buddy.g.visible = !P.dead;
  const want = tmpV2.set(p.x + Math.cos(t * 1.3) * 3.2, p.y + (P.mode === 'foot' ? 3 : 4.5), p.z + Math.sin(t * 1.3) * 3.2);
  g.position.lerp(want, 1 - Math.exp(-8 * dt)); for (const r of buddy.rotors) r.rotation.y += dt * 40;
  let best = null, bd = 150; for (const d of drones) { if (d.ally > 0) continue; const l = d.g.position.distanceTo(g.position); if (l < bd) { bd = l; best = d; } }
  if (best) g.lookAt(best.g.position); else g.rotation.y += dt;
  buddy.cd -= dt;
  if (best && buddy.cd <= 0 && !P.dead) { buddy.cd = up('buddy') >= 2 ? 0.55 : 1.1; const dir = best.g.position.clone().sub(g.position); fireBolt(g.position.clone(), dir, false, 18 * (1 + 0.4 * up('dmg')), 240, { homing: true, buddy: true }); AU.zap(1500, 0.05, 0.03, 'square'); }
}
function updateAbilities(dt) {
  if (P.shieldT > 0) P.shieldT -= dt; if (P.shieldCd > 0) P.shieldCd -= dt; if (P.empCd > 0) P.empCd -= dt; if (P.chronoT > 0) P.chronoT -= dt; if (P.chronoCd > 0) P.chronoCd -= dt;
  const sh = PM.shield; sh.visible = P.shieldT > 0;
  if (sh.visible) {
    sh.material.uniforms.uA.value = Math.min(1, P.shieldT) * (0.8 + 0.2 * Math.sin(U.time.value * 20));
    if (P.mode !== 'foot') { sh.parent !== scene && scene.attach(sh); sh.position.copy(P.veh.pos); sh.scale.setScalar(P.veh.kind === 'jet' ? 4.2 : 3); }
    else { if (sh.parent !== PM.g) { PM.g.add(sh); } sh.position.set(0, 1, 0); sh.scale.setScalar(1); }
  }
  if (P.hp < maxHp() && U.time.value - P.lastHurt > (MP.lastHitT && U.time.value - MP.lastHitT < 12 ? 5 : 6 - 1.3 * up('medkit')) && !P.dead) P.hp = Math.min(maxHp(), P.hp + dt * 6 * (1 + up('medkit')));
  if (P.missileCd > 0) P.missileCd -= dt; if (P.decoyCd > 0) P.decoyCd -= dt; if (P.jumpCd > 0) P.jumpCd -= dt;
  if (P.decoy) { P.decoy.t -= dt; decoyMesh.visible = P.decoy.t > 0; if (decoyMesh.visible) { decoyMesh.position.copy(P.decoy.pos); decoyMesh.rotation.y += dt * 2; decoyMesh.children[1].scale.setScalar(1 + Math.sin(U.time.value * 8) * 0.15); } else P.decoy = null; }
  updateBuddy(dt);
}

// ================= HUD =================
let fpsS = 60, hudT = 0;
function updateHUD(dt) {
  fpsS = lerp(fpsS, 1 / Math.max(dt, 1e-4), 0.05);
  $('hpBar').style.width = (P.hp / maxHp() * 100) + '%';
  $('shBar').style.width = (P.shieldT > 0 ? P.shieldT / (4 + up('shield') * 1.5) : 1 - Math.max(0, P.shieldCd) / 16) * 100 + '%';
  $('fuelBar').style.width = (P.fuel / maxFuel() * 100) + '%';
  hudT -= dt; if (hudT > 0) return; hudT = 0.1; updateMpHud();
  $('credits').innerHTML = `${G.credits.toLocaleString()} <small>CR</small>`;
  $('clock').textContent = `${fmtHour(W.hour)} · ${WNAMES[W.target]} · ${rankName()} · STREAK ${G.streak} · x${payMult().toFixed(2)}`;
  $('hpT').textContent = Math.ceil(P.hp); $('shT').textContent = P.shieldT > 0 ? 'ACTIVE' : P.shieldCd > 0 ? Math.ceil(P.shieldCd) + 's' : 'READY'; $('fuT').textContent = Math.round(P.fuel / maxFuel() * 100) + '%';
  const ab = (id, owned, cd, max) => { const el = $(id); el.classList.toggle('lock', !owned); el.querySelector('.cd').style.width = (cd > 0 ? (1 - cd / max) * 100 : 100) + '%'; };
  const cf = cdF(); ab('abQ', true, P.shieldCd, 16 * cf); ab('abE', !!up('grapple'), 0, 1); ab('abG', !!up('emp'), P.empCd, 20 * cf); ab('abT', !!up('chrono'), P.chronoCd, 28 * cf); ab('abZ', !!up('decoy'), P.decoyCd || 0, 25 * cf); ab('abR', !!up('missile'), P.missileCd || 0, 2 * cf);
  const p = curPos(); const spd = P.mode === 'foot' ? P.vel.length() : P.veh.vel.length();
  $('modeTxt').textContent = P.mode === 'foot' ? (P.grapple ? 'GRAPPLING' : P.gliding ? 'GLIDING' : P.onGround ? 'ON FOOT' : 'JETPACK') : P.mode === 'car' ? 'GROUND CAR' : 'HOVER JET';
  $('spd').innerHTML = `${Math.round(spd * 3.6)} <small>KM/H</small>`; $('altTxt').textContent = `ALT ${Math.max(0, Math.round(p.y))} m${P.chronoT > 0 ? ' · CHRONO' : ''}`;
  // prompt
  let pr = '';
  if (!document.pointerLockElement && !paused) pr = 'Click to capture the mouse';
  else if (P.mode === 'foot') { const v = nearestVehicle(); if (v) pr = `<b>F</b> Enter ${v.kind === 'car' ? 'ground car' : 'hover jet'}`; else if (gateObjs.some(g => Math.hypot(g.x - p.x, g.z - p.z) < 18)) pr = 'Walk through the gate to teleport'; else if (lifts.some(l => Math.hypot(l.x - p.x, l.z - p.z) < 9)) pr = 'Step into the beam to ride the grav lift'; }
  else pr = `<b>F</b> Exit ${P.mode === 'car' ? '· <b>SPACE</b> drift · <b>SHIFT</b> boost' : '· <b>SPACE/C</b> up/down · <b>SHIFT</b> afterburner'}`;
  if (mission) { const st = mission.steps[mission.idx]; if (!modeOK(st)) { const rq = st.mode || mission.req; pr = rq === 'car' ? 'This contract needs a car — press <b>V</b> to summon one' : rq === 'jet' ? 'This contract needs a hover jet — find one or press <b>H</b>' : rq === 'foot' ? 'On foot only — press <b>F</b> to get out' : 'Get out of the hover jet for this step'; } }
  const pe = $('prompt'); pe.classList.toggle('hidden', !pr); pe.innerHTML = pr;
  $('fps').textContent = S.fps ? `${Q.label || ''} · ${Math.round(fpsS)} FPS · ${(renderer.info.render.triangles / 1e6).toFixed(2)}M TRIS · ${renderer.info.render.calls} DRAWS · ${Math.round(innerWidth * renderer.getPixelRatio())}×${Math.round(innerHeight * renderer.getPixelRatio())}` : '';
  drawMinimap();
}

// ================= MENUS & INPUT =================
const KEYS = [['1 – 4', 'Use equipped devices'], ['WASD', 'Move / drive / fly'], ['MOUSE', 'Look & aim'], ['LMB', 'Plasma blaster'], ['SPACE', 'Jump · hold = jetpack'], ['SPACE', 'Car drift · jet climb'], ['SHIFT', 'Sprint / boost'], ['C / CTRL', 'Jet descend'], ['F', 'Enter / exit vehicle'], ['V', 'Summon a car'], ['H', 'Summon your hover jet'], ['Q', 'Aegis shield'], ['E', 'Grapple hook'], ['G', 'EMP pulse'], ['T', 'Chrono bullet-time'], ['RMB', 'Micro-missile (shop)'], ['Z', 'Holo decoy (shop)'], ['R', 'Car jump jets (shop)'], ['J', 'Contracts · milestones · career'], ['B', 'Nexus Armory (devices, upgrades, properties)'], ['K', 'Controls keyboard'], ['X', 'AetherX stock exchange'], ['M', 'City map'], ['WHEEL', 'Camera zoom'], ['ESC', 'Pause & settings']];
function presetButtons(rowId) {
  $(rowId).innerHTML = Object.entries(PRESETS).map(([k, p]) => `<button class="btn ${k === 'melter' ? 'melt' : ''} ${S.preset === k ? 'on' : ''}" data-p="${k}">${p.label}</button>`).join('');
  $(rowId).querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
    S.preset = b.dataset.p; Q = Object.assign({}, PRESETS[S.preset]); presetButtons('presetRow'); presetButtons('presetRow2'); $('presetNote').textContent = PRESET_NOTES[S.preset];
    if (running) { applyQuality(); syncSettingsUI(); } else saveSettings();
  });
}
presetButtons('presetRow'); presetButtons('presetRow2'); $('presetNote').textContent = PRESET_NOTES[S.preset] || '';
function cityButtons() {
  $('cityRow').innerHTML = Object.entries(CITY_SIZES).map(([k, n]) => `<button class="btn ${S.city === k ? 'on' : ''}" data-c="${k}">${k.toUpperCase()} · ${n}×${n}</button>`).join('');
  $('cityRow').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { S.city = b.dataset.c; saveSettings(); cityButtons(); });
  const n = CITY_SIZES[S.city], km = (n * 0.1).toFixed(1).replace(/\.0$/, '');
  const CN = { normal: 'A compact downtown — quickest to build.', large: 'The classic AETHERIA skyline.', mega: 'A sprawling megalopolis.', giga: 'Huge — a long build on slower PCs.', tera: 'Massive — for strong gaming GPUs.', peta: 'Colossal — high-end GPUs and 16 GB+ RAM recommended.', ultra: 'The full 10 km megacity — RTX 4090/5090-class GPU and 32 GB RAM recommended. The first build can take a while.' };
  $('cityNote').innerHTML = `<b>${S.city.toUpperCase()}</b> = ${n}×${n} blocks (~${km} × ${km} km, ${(n * n).toLocaleString()} blocks of towers). ${CN[S.city] || ''}`;
}
cityButtons();
function bindRange(id, vid, get, set, fmt = (v) => v) { const el = $(id); el.value = get(); $(vid).textContent = fmt(get()); el.oninput = () => { set(+el.value); $(vid).textContent = fmt(+el.value); saveSettings(); }; }
function syncSettingsUI() {
  bindRange('sScale', 'vScale', () => Q.scale, v => { Q.scale = v; buildComposer(); }, v => v.toFixed(2) + 'x');
  bindRange('sFar', 'vFar', () => Q.far, v => { Q.far = v; camera.far = v; camera.updateProjectionMatrix(); }, v => (v / 1000).toFixed(1) + ' km');
  bindRange('sCars', 'vCars', () => Q.cars, v => Q.cars = v); bindRange('sFly', 'vFly', () => Q.fly, v => Q.fly = v);
  bindRange('sPeds', 'vPeds', () => Q.peds, v => Q.peds = v); bindRange('sRain', 'vRain', () => Q.rain, v => Q.rain = v);
  bindRange('sHour', 'vHour', () => W.hour, v => W.hour = v, fmtHour);
  bindRange('sTime', 'vTime', () => S.timeSpeed, v => S.timeSpeed = v, v => v === 0 ? 'frozen' : v + 'x');
  bindRange('sSens', 'vSens', () => S.sens, v => S.sens = v, v => v.toFixed(2));
  bindRange('sFov', 'vFov', () => S.fov, v => S.fov = v, v => v + '°');
  bindRange('sVol', 'vVol', () => S.vol, v => { S.vol = v; AU.vol(v); }, v => Math.round(v * 100) + '%');
  $('sShadow').value = String(Q.shadow); $('sShadow').onchange = () => { Q.shadow = +$('sShadow').value; applyShadows(); saveSettings(); };
  $('sMsaa').value = String(Q.msaa); $('sMsaa').onchange = () => { Q.msaa = +$('sMsaa').value; buildComposer(); saveSettings(); };
  $('sBloom').checked = !!Q.bloom; $('sBloom').onchange = () => { Q.bloom = $('sBloom').checked; bloomPass.enabled = Q.bloom; saveSettings(); };
  $('sWater').checked = !!Q.water; $('sWater').onchange = () => { Q.water = $('sWater').checked; waterReal.visible = Q.water; waterCheap.visible = !Q.water; saveSettings(); };
  $('sWeather').value = S.weather; $('sWeather').onchange = () => { S.weather = $('sWeather').value; if (S.weather === 'auto') W.timer = 120; saveSettings(); };
  $('sInv').checked = !!S.invert; $('sInv').onchange = () => { S.invert = $('sInv').checked; saveSettings(); };
  $('sFps').checked = !!S.fps; $('sFps').onchange = () => { S.fps = $('sFps').checked; saveSettings(); };
}
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); $('tSet').classList.toggle('hidden', b.dataset.tab !== 'tSet'); $('tKeys').classList.toggle('hidden', b.dataset.tab !== 'tKeys'); });
const PANELS = ['pause', 'shop', 'jobs', 'mapScreen', 'market', 'mp', 'codes', 'keys', 'ascend'];
const anyPanel = () => PANELS.some(p => !$(p).classList.contains('hidden'));
function openPanel(id) {
  for (const p of PANELS) $(p).classList.toggle('hidden', p !== id);
  paused = true; mouseDown = false; for (const k in keys) keys[k] = false;
  if (id === 'shop') renderShop(); if (id === 'jobs') renderJobs(); if (id === 'market') renderMarket(); if (id === 'mapScreen') drawBigMap(); if (id === 'pause') syncSettingsUI(); if (id === 'ascend') renderAscend();
  if (document.pointerLockElement) document.exitPointerLock();
}
function closePanel(id) { $(id).classList.add('hidden'); if (!anyPanel()) { paused = false; if (running) lockPointer(); } }
function togglePanel(id) { if (!$(id).classList.contains('hidden')) closePanel(id); else openPanel(id); }
function lockPointer() { try { const r = renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { } }
$('resumeBtn').onclick = () => closePanel('pause');
$('shopBtn2').onclick = () => openPanel('shop'); $('jobBtn2').onclick = () => openPanel('jobs');
$('shopClose').onclick = () => closePanel('shop'); $('jobClose').onclick = () => closePanel('jobs');
$('jobReroll').onclick = () => { if (G.credits < 50) return; G.credits -= 50; genContracts(); renderJobs(); saveGame(); };
$('jobAbandon').onclick = () => { if (mission) { failMission('Abandoned'); renderJobs(); } };
$('mapScreen').onclick = () => closePanel('mapScreen');
$('mktClose').onclick = () => closePanel('market');
document.querySelectorAll('[data-jtab]').forEach(b => b.onclick = () => { jobTab = b.dataset.jtab; renderJobs(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && running && !anyPanel()) openPanel('pause'); });
renderer.domElement.addEventListener('mousedown', (e) => { AU.init(); if (!running || paused) return; if (!document.pointerLockElement) { lockPointer(); return; } if (e.button === 0 && e.ctrlKey && KB_IS_MAC && P.mode !== 'jet') { fireMissile(); return; } if (e.button === 0) mouseDown = true; if (e.button === 2) fireMissile(); });
addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; });
addEventListener('mousemove', (e) => {
  if (!document.pointerLockElement || paused) return;
  const k = 0.0022 * S.sens; camS.yaw -= e.movementX * k; camS.pitch -= e.movementY * k * (S.invert ? -1 : 1);
  camS.pitch = clamp(camS.pitch, P.mode === 'jet' ? -1.0 : -1.3, P.mode === 'jet' ? 1.0 : 1.2); camS.mouseIdle = 0;
});
addEventListener('wheel', (e) => { if (running && !paused && P.mode === 'foot') camS.dist = clamp(camS.dist + Math.sign(e.deltaY) * 0.8, 2.5, 18); }, { passive: true });
addEventListener('contextmenu', (e) => e.preventDefault());
let summonCd = 0;
function summonCar() {
  if (P.mode !== 'foot' || summonCd > 0) return;
  let v = vehicles.filter(x => x.kind === 'car' && x !== P.veh).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0]; if (!v) return;
  const fw = tmpV.set(Math.sin(camS.yaw), 0, Math.cos(camS.yaw)); const p = P.pos.clone().addScaledVector(fw, 5);
  if (pointInCols(p.x, p.y + 1, p.z, 1.5)) p.copy(P.pos).addScaledVector(fw, -5);
  v.pos.copy(p); v.yaw = camS.yaw; v.vel.set(0, 0, 0); v.speed = 0; summonCd = 6;
  emit(p.clone().setY(p.y + 1), 50, COL.cyan, 8, 0.8, 1.5); AU.chime(600, 900); toast('Auto-car summoned');
}
let ownJet = null;
function summonJet() {
  if (!up('jet')) { toast('Buy the Personal Hover Jet in the shop (B)', 'red'); return; }
  if (P.mode !== 'foot' || summonCd > 0) return;
  if (!ownJet) { ownJet = createVehicle('jet', 0, 0, 0, 0, 0xd9b45a); ownJet.owned = true; }
  const fw = tmpV.set(Math.sin(camS.yaw), 0, Math.cos(camS.yaw)); ownJet.pos.copy(P.pos).addScaledVector(fw, 8).add(new THREE.Vector3(0, 2.5, 0)); ownJet.yaw = camS.yaw; ownJet.vel.set(0, 0, 0);
  summonCd = 6; emit(ownJet.pos.clone(), 80, COL.gold, 10, 0.9, 1.8); AU.chime(700, 1100); toast('Personal hover jet docked');
}
addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') && e.code !== 'Escape') return;
  if (['Space', 'Tab', 'ControlLeft', 'KeyF'].includes(e.code) || (e.ctrlKey && e.code === 'KeyW')) e.preventDefault();
  AU.init();
  if (!running) return;
  if (e.code === 'KeyB') { togglePanel('shop'); return; }
  if (e.code === 'KeyJ') { togglePanel('jobs'); return; }
  if (e.code === 'KeyM') { togglePanel('mapScreen'); return; }
  if (e.code === 'KeyX') { togglePanel('market'); return; }
  if (e.code === 'KeyN') { togglePanel('ascend'); return; }
  if (paused) return;
  keys[e.code] = true;
  if (e.repeat) return;
  switch (e.code) {
    case 'KeyF': if (P.dead) break; if (P.mode === 'foot') { const v = nearestVehicle(); if (v) enterVehicle(v); } else exitVehicle(); break;
    case 'KeyQ': useShield(); break;
    case 'KeyG': useEMP(); break;
    case 'KeyT': useChrono(); break;
    case 'KeyE': useGrapple(); break;
    case 'KeyV': summonCar(); break;
    case 'KeyH': summonJet(); break;
    case 'KeyZ': useDecoy(); break;
    case 'KeyR': carJump(); break;
    case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': activateSlot(+e.code.slice(5) - 1); break;
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = false; });

// ================= MAIN LOOP =================
const clock = new THREE.Clock();
renderer.info.autoReset = false;
let recycleT = 0;
function loop() {
  requestAnimationFrame(loop);
  const rdt = Math.min(clock.getDelta(), 0.05);
  if (studyOn) return; // study screen up: draw nothing, keep the GPU quiet
  if (!running) return;
  renderer.info.reset();
  if (paused) { updateMarket(rdt); if (MP.role) { updateRemotes(rdt); mpTick(rdt); } composer.render(); return; }
  if (window.__freeze) { composer.render(); return; }
  const wdt = rdt * (P.chronoT > 0 ? 0.3 : 1);
  U.time.value += wdt;
  summonCd -= rdt;
  safe('player', () => { if (!P.dead) { if (P.mode === 'foot') updateFoot(rdt); else if (P.mode === 'car') updateCar(P.veh, rdt); else updateJet(P.veh, rdt); } });
  if (P.mode === 'foot') AU.set(AU.engG, 0, 0.2);
  safe('vehicles', () => updateIdleVehicles(rdt));
  const t = U.time.value;
  { const bc = curPos(); BUB.x = bc.x; BUB.z = bc.z; }
  safe('traffic', () => {
    stepAgents(TC, Math.min(Q.cars | 0, MAXC.cars), wdt, 'car', carBody, t); carLights.count = carBody.count;
    stepAgents(TF, Math.min(Q.fly | 0, MAXC.fly), wdt, 'fly', flyBody, t); flyGlow.count = flyBody.count;
    stepAgents(TP, Math.min(Q.peds | 0, MAXC.peds), wdt, 'ped', pedMesh, t);
  });
  safe('devices', () => updateDevices(wdt));
  safe('camera', () => updateCamera(rdt));
  safe('aim', () => updateAim());
  safe('firing', () => updateFiring(rdt));
  safe('drones', () => updateDrones(wdt)); safe('bolts', () => updateBolts(wdt)); safe('particles', () => updateParticles(wdt));
  if (MP.role || MP.players.size) { safe('remotes', () => updateRemotes(rdt)); safe('net', () => mpTick(rdt)); }
  safe('gadgets', () => updateGadgets(rdt)); safe('abilities', () => updateAbilities(rdt)); safe('stunts', () => updateStunts(rdt)); safe('mission', () => updateMission(rdt)); safe('threats', () => ambientThreats(rdt));
  safe('pods', () => updatePods(rdt)); safe('scrap', () => updateScrap(rdt)); safe('props', () => updateProps(rdt)); safe('market', () => updateMarket(rdt)); safe('milestones', () => updateMilestones(rdt)); safe('stats', () => updateStats(rdt));
  safe('environment', () => updateEnv(rdt));
  recycleT -= rdt; if (recycleT <= 0) { recycleT = 3; safe('recycle', () => recycleVehicles()); }
  composer.render();
  safe('hud', () => updateHUD(rdt));
}
// ---- fault tolerance: one broken system is skipped and reported instead of freezing the whole game ----
const ERRS = { list: loadJSON('aeth_errors', []), seen: new Set(), toastT: 0 };
function reportError(where, e) {
  const msg = String(e && (e.stack || e.message) || e).split('\n').slice(0, 3).join(' | ').slice(0, 300);
  const key = where + ':' + msg.slice(0, 120);
  if (ERRS.seen.has(key)) return; ERRS.seen.add(key);
  console.error('[AETHERIA]', where, e);
  ERRS.list.push({ t: Date.now(), where, msg, v: 'build' }); if (ERRS.list.length > 25) ERRS.list.splice(0, ERRS.list.length - 25);
  saveJSON('aeth_errors', ERRS.list);
  if (performance.now() - ERRS.toastT > 20000) { ERRS.toastT = performance.now(); try { toast(`Something went wrong in "${where}" — the game skipped it and kept running. Pause → Report a problem to see details.`, 'red'); } catch (e2) { } }
}
function safe(where, f) { try { f(); } catch (e) { reportError(where, e); } }
addEventListener('error', (ev) => reportError('script', ev.error || ev.message));
addEventListener('unhandledrejection', (ev) => reportError('async', ev.reason));

function startGame() {
  $('loadTxt').textContent = 'Generating districts…';
  genCity();
  buildWorld();
  applyQuality();
  PM = makePlayerModel();
  P.pos.copy(spawnPoint()); P.hp = maxHp(); P.fuel = maxFuel(); camS.yaw = Math.PI * 0.25;
  setupVehicles();
  buildMinimap();
  genContracts();
  if (S.weather !== 'auto') { W.target = S.weather; Object.assign(W.cur, WX[S.weather]); }
  updateEnv(0.016); updateCamera(0.016);
  renderer.compile(scene, camera);
  running = true;
  $('loading').classList.add('hidden'); $('hud').classList.remove('hidden');
  lockPointer();
  toast('Welcome to AETHERIA. Press J for contracts, B for the Nexus Armory.', 'gold');
  if (G.devGift) { G.devGift = false; setTimeout(() => toast('NEW: Devices! Blink Drive is in slot 1 — press 1. Buy 19 more in the Armory (B).', 'gold'), 3600); saveGame(); }
  setTimeout(() => toast('Hover jet parked beside you · car on the street · grav lifts glow cyan'), 1800);
}
$('playBtn').onclick = () => {
  AU.init();
  $('title').classList.add('hidden'); $('loading').classList.remove('hidden');
  setTimeout(() => { try { startGame(); } catch (err) { console.error(err); $('loadTxt').textContent = 'Error: ' + err.message; } }, 60);
};
window.__AETH = { get dbg() { return { bloomPass, MAT, holoMesh, liftBeams, U, gradePass, cloudMesh, sky }; }, P, W, S, Q: () => Q, camS, G, startGame, keys, scene, renderer, get mission() { return mission; }, acceptContract, genContracts, genContract, TPL, buy, SHOP, get contracts() { return contracts; }, set contracts(v) { contracts = v; }, updateMission, failMission, trade, buyProp, renderMarket, STUNT, pod, SCRAP, drones, spawnDrone, hitDrone, fireBolt, updateBolts, updateParticles, get aimPoint() { return aimPoint; }, enterVehicle, vehicles, openPanel, closePanel };
loop();
