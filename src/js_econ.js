// ================= ECONOMY CORE =================
const rank = () => Math.floor(G.done / 5);
const rankName = () => ['ROOKIE', 'RUNNER', 'OPERATIVE', 'SPECIALIST', 'ACE', 'ELITE', 'VANGUARD', 'LEGEND', 'MYTHIC'][Math.min(8, Math.floor(rank() / 2))];
const payMult = () => (1 + Math.min(rank(), 20) * 0.04) * (1 + Math.min(G.streak, 10) * 0.1);
function earn(n, src, cls = 'gold', msg) { n = Math.max(0, Math.round(n)); G.credits += n; G.stats.earned += n; if (msg !== false) toast(msg || `+${n.toLocaleString()} CR · ${src}`, cls); return n; }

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
  mission = Object.assign({}, c, { idx: 0, t: c.time });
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
  const m = mission; const r = Math.round(m.base * payMult());
  G.done++; G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak); G.cats[m.cat] = (G.cats[m.cat] || 0) + 1;
  earn(r, '', 'gold', `CONTRACT COMPLETE · ${m.name} · +${r.toLocaleString()} CR`);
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
    if (drones.filter(d => !d.mission && d.kind !== 'golden').length < 4 && !P.dead) {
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
function bankStunt(n, label) { n = Math.round(n); if (n <= 0) return; earn(n, '', 'gold', false); G.stats.stunt += n; STUNT.pop = `${label} · +${n} CR`; STUNT.popT = 2; AU.chime(1200, 1600); }
function updateStunts(dt) {
  if (!STUNT.nearT) STUNT.nearT = new Float32Array(MAXC.cars);
  STUNT.drifting = false;
  if (P.mode === 'car' && !P.dead) {
    const v = P.veh, sp = Math.abs(v.speed);
    const heading = Math.atan2(v.vel.x, v.vel.z); const slip = Math.abs(angDiff(heading, v.yaw));
    STUNT.drifting = v.pos.y < 0.5 && sp > 14 && (keys.Space || slip > 0.35) && Math.abs(v.steer) > 0.25;
    if (STUNT.drifting) { STUNT.drift += dt * clamp(sp / 30, 0.5, 2); STUNT.driftIdle = 0; G.stats.drift += dt; }
    else if (STUNT.drift > 0) { STUNT.driftIdle += dt; if (STUNT.driftIdle > 0.7) { if (STUNT.drift > 1) bankStunt(STUNT.drift * 14, `DRIFT ${STUNT.drift.toFixed(1)}`); STUNT.drift = 0; } }
    if (v.pos.y > 1.2) { STUNT.air += dt; G.stats.air += dt; }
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
  if (pod.landed && g.position.distanceTo(tmpV2.copy(p).setY(p.y + 1)) < (P.mode === 'foot' ? 4 : 8)) {
    const n = earn(mr(150, 450) * (1 + rank() * 0.05), 'Supply pod'); G.stats.drops++; P.hp = maxHp(); P.fuel = maxFuel();
    emit(g.position.clone(), 80, new THREE.Color(0.9, 3.4, 1.4), 12, 1, 1.6); AU.chime(900, 1350);
    pod.active = false; g.visible = false; pod.timer = mr(70, 130); return;
  }
  if (pod.life <= 0) { toast('Supply pod reclaimed', ''); pod.active = false; g.visible = false; pod.timer = mr(60, 110); }
}

// ================= DRONE SALVAGE =================
const SCRAP = [];
const scrapMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, 0.6) }), 120);
scrapMesh.count = 0; scrapMesh.frustumCulled = false; scene.add(scrapMesh);
let scrapPend = 0, scrapT = 0;
function dropScrap(p, n) { for (let k = 0; k < n; k++) { if (SCRAP.length >= 120) SCRAP.shift(); SCRAP.push({ p: p.clone(), v: new THREE.Vector3(mr(-7, 7), mr(3, 9), mr(-7, 7)), life: 50, val: Math.round(mr(15, 40)) }); } }
function updateScrap(dt) {
  const a = scrapMesh.instanceMatrix.array, p = curPos(), rad = P.mode === 'foot' ? 3.8 : 7, t = U.time.value; let n = 0;
  for (let i = SCRAP.length - 1; i >= 0; i--) {
    const s = SCRAP[i]; s.life -= dt; s.v.y -= 15 * dt; s.p.addScaledVector(s.v, dt);
    const fl = Math.max(0, topAt(s.p.x, s.p.z)) + 0.6; if (s.p.y < fl) { s.p.y = fl; s.v.set(0, 0, 0); }
    if (s.life <= 0) { SCRAP.splice(i, 1); continue; }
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
function updateProps(dt) { propT -= dt; if (propT > 0) return; propT = 60; const n = propIncome(); if (n > 0) { G.stats.passive += n; earn(n, '', 'gold', `Property income · +${n.toLocaleString()} CR`); saveGame(); } }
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
  { id: 'grapple', name: 'Magno-Grapple', desc: 'Unlock the grapple hook (E). Zip to any tower within 220 m.', max: 1, base: 350 },
  { id: 'fuel', name: 'Fusion Fuel Cell', desc: '+2 s of jetpack flight per level.', max: 5, base: 400 },
  { id: 'thrust', name: 'Ion Thrusters', desc: 'Stronger, faster jetpack climb.', max: 5, base: 450 },
  { id: 'dmg', name: 'Plasma Coil', desc: '+40% blaster damage per level.', max: 5, base: 450 },
  { id: 'rate', name: 'Rapid Capacitor', desc: 'Faster blaster fire rate.', max: 4, base: 550 },
  { id: 'armor', name: 'Nano-Weave Armor', desc: '+25 max integrity per level.', max: 4, base: 600 },
  { id: 'shield', name: 'Aegis Emitter', desc: '+1.5 s shield bubble duration (Q).', max: 4, base: 500 },
  { id: 'turbo', name: 'Car Turbo Core', desc: '+8 m/s car top speed per level.', max: 4, base: 400 },
  { id: 'after', name: 'Jet Afterburner', desc: 'Faster hover jet cruise and boost.', max: 4, base: 700 },
  { id: 'emp', name: 'EMP Pulse', desc: 'Unlock a 70 m shockwave that fries drones (G).', max: 1, base: 1500 },
  { id: 'jet', name: 'Personal Hover Jet', desc: 'Your own gold hover jet, summon anywhere (H).', max: 1, base: 2500 },
  { id: 'chrono', name: 'Chrono Field', desc: 'Unlock bullet-time: the world slows for 6 s (T).', max: 1, base: 2200 },
];
const cost = (it) => Math.round(it.base * (1 + up(it.id) * 0.8) / 50) * 50;
let shopTab = 'gear', jobTab = 'board';
function renderShop() {
  $('shopCred').textContent = `BALANCE · ${G.credits.toLocaleString()} CR · PROPERTY INCOME ${propIncome().toLocaleString()} CR/MIN`;
  document.querySelectorAll('[data-stab]').forEach(b => b.classList.toggle('on', b.dataset.stab === shopTab));
  if (shopTab === 'props') {
    $('shopItems').innerHTML = PROPS.map(p => `<div class="item" style="${G.props[p.id] ? 'border-color:#ffd36b' : ''}"><h3>${p.name}</h3><p>${p.desc}</p><div class="lv">+${p.inc.toLocaleString()} CR / MIN · PAYS BACK IN ${Math.round(p.cost / p.inc)} MIN</div><div style="margin-top:8px"><button class="btn" data-prop="${p.id}" ${G.props[p.id] || G.credits < p.cost ? 'disabled' : ''}>${G.props[p.id] ? 'OWNED' : `BUY · ${p.cost.toLocaleString()} CR`}</button></div></div>`).join('');
    $('shopItems').querySelectorAll('[data-prop]').forEach(b => b.onclick = () => buyProp(b.dataset.prop));
    return;
  }
  $('shopItems').innerHTML = SHOP.map(it => {
    const lv = up(it.id), maxed = lv >= it.max, c = cost(it);
    const pips = it.max > 1 ? `<div class="pips">${Array.from({ length: it.max }, (_, k) => `<i class="${k < lv ? 'f' : ''}"></i>`).join('')}</div>` : `<div class="lv">${lv ? 'OWNED' : 'LOCKED'}</div>`;
    return `<div class="item"><h3>${it.name}</h3><p>${it.desc}</p>${pips}<button class="btn" data-buy="${it.id}" ${maxed || G.credits < c ? 'disabled' : ''}>${maxed ? 'MAXED' : `BUY · ${c.toLocaleString()} CR`}</button></div>`;
  }).join('');
  $('shopItems').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buy(b.dataset.buy));
}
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
