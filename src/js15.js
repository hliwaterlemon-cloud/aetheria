// ================= CITY LIFE =================
// Better-looking pedestrians that actually walk (legs + arms swing in the vertex shader), groups of people
// hanging out by doors and in plazas, flocks of birds, and people inside buildings (receptionists, office
// workers, café customers, shoppers, scientists). Pedestrians/traffic also live in a "bubble" around you
// (see stepAgents in js1) so the streets near you are busy.

// ---- person geometry: legs, torso, arms, head, hair (with per-part attributes for the shader) ----
function personGeo() {
  const parts = [];
  const add = (g, col, swing, pivot, tint) => {
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n).fill(0).flatMap(() => col), 3));
    g.setAttribute('aSwing', new THREE.Float32BufferAttribute(new Array(n).fill(swing), 1));
    g.setAttribute('aPivot', new THREE.Float32BufferAttribute(new Array(n).fill(pivot), 1));
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(new Array(n).fill(tint), 1));
    parts.push(g.index ? g.toNonIndexed() : g);
  };
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  add(box(0.15, 0.82, 0.18, -0.1, 0.41, 0), [0.22, 0.24, 0.3], 1, 0.84, 0);      // left leg
  add(box(0.15, 0.82, 0.18, 0.1, 0.41, 0), [0.22, 0.24, 0.3], -1, 0.84, 0);      // right leg
  add(box(0.17, 0.08, 0.26, -0.1, 0.04, 0.04), [0.1, 0.1, 0.1], 1, 0.84, 0);     // shoes
  add(box(0.17, 0.08, 0.26, 0.1, 0.04, 0.04), [0.1, 0.1, 0.1], -1, 0.84, 0);
  add(box(0.44, 0.62, 0.25, 0, 1.13, 0), [1, 1, 1], 0, 0, 1);                    // torso (shirt colour)
  add(box(0.11, 0.58, 0.13, -0.29, 1.12, 0), [1, 1, 1], -1, 1.4, 1);             // arms (sleeves)
  add(box(0.11, 0.58, 0.13, 0.29, 1.12, 0), [1, 1, 1], 1, 1.4, 1);
  add(new THREE.SphereGeometry(0.14, 10, 8).translate(0, 1.6, 0), [-1, -1, -1], 0, 0, 0); // head (skin, chosen in shader)
  add(new THREE.SphereGeometry(0.15, 10, 6, 0, TAU, 0, Math.PI * 0.55).translate(0, 1.63, -0.01), [-2, -2, -2], 0, 0, 0); // hair
  return mergeGeometries(parts);
}
function personMat(swing, step) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, vertexColors: true });
  m.userData.uSwing = { value: swing }; m.userData.uStep = { value: step };
  m.customProgramCacheKey = () => `person-${swing}-${step}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uSwing = m.userData.uSwing; sh.uniforms.uStep = m.userData.uStep;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aSwing; attribute float aPivot; attribute float aTint;
        uniform float uTime; uniform float uSwing; uniform float uStep;
        float ph21(float n) { return fract(sin(n * 12.9898) * 43758.5453); }`)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
        float iid = float(gl_InstanceID);
        float a = sin(uTime * uStep * (0.85 + 0.3 * ph21(iid)) + iid * 1.7) * uSwing * aSwing;
        float py = transformed.y - aPivot;
        if (aSwing != 0.0) { transformed.y = aPivot + py * cos(a) - transformed.z * sin(a); transformed.z = py * sin(a) + transformed.z * cos(a); }
        transformed.y += abs(sin(uTime * uStep * (0.85 + 0.3 * ph21(iid)) + iid * 1.7)) * 0.035 * step(0.01, uSwing);`)
      .replace('#include <color_vertex>', `vColor = vec3(1.0);
        #ifdef USE_COLOR
          float iid2 = float(gl_InstanceID);
          if (color.r < -1.5) vColor = mix(vec3(0.08, 0.06, 0.05), vec3(0.55, 0.38, 0.2), ph21(iid2 * 3.1) * ph21(iid2 * 3.1));       // hair
          else if (color.r < -0.5) vColor = mix(vec3(0.36, 0.22, 0.14), vec3(0.96, 0.8, 0.68), ph21(iid2 * 7.3));                  // skin
          else { vColor = color;
            if (aTint < 0.5 && color.r > 0.15) vColor = mix(vec3(0.12, 0.14, 0.2), vec3(0.55, 0.5, 0.42), ph21(iid2 * 5.7));        // trousers
          }
        #endif
        #ifdef USE_INSTANCING_COLOR
          if (aTint > 0.5) vColor *= instanceColor.xyz;
        #endif`);
  };
  return m;
}
const PGEO = personGeo();
const PMAT_WALK = personMat(0.55, 7.5), PMAT_IDLE = personMat(0.07, 1.4), PMAT_STILL = personMat(0.0, 1);
const SHIRTS = ['#f4f6f8', '#2e5e8f', '#8f2e3f', '#3f8f5a', '#e0b84a', '#6b4fa0', '#1d232c', '#d6dde4', '#e07a3a', '#5ec8e0', '#c9c2b4', '#a33b8b'];
function swapPeds() {
  pedMesh.geometry.dispose(); pedMesh.geometry = PGEO; pedMesh.material = PMAT_WALK;
  const c = new THREE.Color(); for (let k = 0; k < MAXC.peds; k++) pedMesh.setColorAt(k, c.set(SHIRTS[Math.floor(Math.random() * SHIRTS.length)]).offsetHSL(0, 0, mr(-0.08, 0.08)));
  pedMesh.instanceColor.needsUpdate = true;
}

// ---- people hanging out by doors, in plazas, around the spawn ----
const IDLE_MAX = 420;
let idleMesh = null, idleAt = { x: 1e9, z: 1e9 };
function buildIdlers() {
  idleMesh = new THREE.InstancedMesh(PGEO, PMAT_IDLE, IDLE_MAX); idleMesh.castShadow = true; idleMesh.frustumCulled = false; idleMesh.count = 0;
  const c = new THREE.Color(); for (let k = 0; k < IDLE_MAX; k++) idleMesh.setColorAt(k, c.set(SHIRTS[(k * 7 + 3) % SHIRTS.length]));
  scene.add(idleMesh);
}
function placeIdlers(cx, cz) {
  if (!idleMesh) return;
  idleAt = { x: cx, z: cz };
  const near = DOORS.filter(d => Math.abs(d.x - cx) < 320 && Math.abs(d.z - cz) < 320).sort((a, b) => ((a.x - cx) ** 2 + (a.z - cz) ** 2) - ((b.x - cx) ** 2 + (b.z - cz) ** 2)).slice(0, 70);
  const arr = idleMesh.instanceMatrix.array; let k = 0;
  const put = (x, z, yaw) => { if (k >= IDLE_MAX) return; setM(arr, k++, x, 0, z, yaw, mr(0.92, 1.06)); };
  let s = Math.floor(cx * 7 + cz * 13) | 0; const R = () => ((s = (s * 16807 + 11) % 2147483647) & 0xffff) / 65536;
  for (const d of near) {
    if (R() < 0.35) continue;
    const g = 2 + Math.floor(R() * 3), tx = Math.cos(d.ry), tz = -Math.sin(d.ry);
    const gx = d.x + d.nx * (3 + R() * 3) + tx * (R() - 0.5) * 6, gz = d.z + d.nz * (3 + R() * 3) + tz * (R() - 0.5) * 6;
    if (pointInCols(gx, 1, gz, 0.6)) continue;
    for (let i = 0; i < g; i++) { const a = i / g * TAU + R(); const px = gx + Math.cos(a) * 0.75, pz = gz + Math.sin(a) * 0.75; put(px, pz, Math.atan2(gx - px, gz - pz)); }
  }
  // the central plaza and around your spawn
  const sp = spawnPoint();
  if (Math.hypot(sp.x - cx, sp.z - cz) < 400) for (let i = 0; i < 70; i++) { const a = R() * TAU, r = 8 + R() * 34; const px = sp.x + Math.cos(a) * r, pz = sp.z + Math.sin(a) * r; if (!pointInCols(px, 1, pz, 0.5)) put(px, pz, R() * TAU); }
  idleMesh.count = k; idleMesh.instanceMatrix.needsUpdate = true; idleMesh.computeBoundingSphere();
}

// ---- birds ----
const BIRDS = 160;
let birdMesh = null; const birdF = [];
function buildBirds() {
  const g = mergeGeometries([new THREE.BoxGeometry(0.5, 0.03, 0.14).translate(-0.27, 0, 0).rotateZ(0.25), new THREE.BoxGeometry(0.5, 0.03, 0.14).translate(0.27, 0, 0).rotateZ(-0.25), new THREE.BoxGeometry(0.1, 0.08, 0.32)]);
  birdMesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.9 }), BIRDS); birdMesh.frustumCulled = false; scene.add(birdMesh);
  for (let f = 0; f < 10; f++) birdF.push({ cx: 0, cz: 0, r: mr(20, 60), h: mr(35, 110), sp: mr(0.15, 0.35) * (Math.random() < 0.5 ? 1 : -1), ph: Math.random() * TAU });
}
const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _bs = new THREE.Vector3(), _bp = new THREE.Vector3(), _be = new THREE.Euler();
function updateBirds(t) {
  if (!birdMesh) return;
  const c = curPos(), per = BIRDS / birdF.length;
  for (let f = 0; f < birdF.length; f++) {
    const F = birdF[f];
    if (Math.hypot(F.cx - c.x, F.cz - c.z) > 500) { F.cx = c.x + mr(-350, 350); F.cz = c.z + mr(-350, 350); }
    for (let i = 0; i < per; i++) {
      const k = f * per + i, a = t * F.sp + F.ph + i * 0.09, rr = F.r + (i % 4) * 1.6;
      _bp.set(F.cx + Math.cos(a) * rr + Math.sin(i * 2.3) * 2, F.h + Math.sin(t * 0.7 + i) * 2 + (i % 3) * 0.8, F.cz + Math.sin(a) * rr + Math.cos(i * 1.7) * 2);
      _be.set(0, -a + (F.sp > 0 ? 0 : Math.PI), 0); _bq.setFromEuler(_be);
      const flap = 0.6 + Math.abs(Math.sin(t * 9 + k)) * 0.6; _bs.set(1, flap, 1);
      _bm.compose(_bp, _bq, _bs); birdMesh.setMatrixAt(k, _bm);
    }
  }
  birdMesh.instanceMatrix.needsUpdate = true;
}

// ---- people inside buildings ----
const _buildFloor = buildFloor;
buildFloor = function (door, floor) {
  _buildFloor(door, floor);
  try { populateFloor(door, floor); } catch (e) { console.error('people', e); }
};
function populateFloor(door, floor) {
  const O = IN.O, W = IN.W, D = IN.D, type = door.type, list = [];
  let s = (door.bid * 31 + floor * 7 + 3) % 2147483647 || 1; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const P2 = (x, z, yaw, seat = false) => list.push({ x: O.x + x, z: O.z + z, yaw, seat });
  const free = (x, z) => !IN.cols.some(c => c[1] < 1.5 && c[4] > 0.3 && O.x + x > c[0] - 0.35 && O.x + x < c[3] + 0.35 && O.z + z > c[2] - 0.35 && O.z + z < c[5] + 0.35);
  const wander = (n, zone) => { for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) { const x = zone[0] + R() * (zone[1] - zone[0]), z = zone[2] + R() * (zone[3] - zone[2]); if (!free(x, z)) continue; P2(x, z, R() * TAU); i++; } };
  if (floor === 0) {
    P2(-W / 4, D / 2 - 6 + 0.95, Math.PI);                                  // receptionist behind the desk
    const groups = 2 + Math.floor(R() * 3);
    for (let g = 0; g < groups; g++) { const gx = (R() - 0.5) * (W - 8), gz = (R() - 0.5) * (D - 10); if (!free(gx, gz)) continue; const n = 2 + Math.floor(R() * 2); for (let i = 0; i < n; i++) { const a = i / n * TAU; P2(gx + Math.cos(a) * 0.7, gz + Math.sin(a) * 0.7, Math.atan2(-Math.cos(a), -Math.sin(a))); } }
    wander(3 + Math.floor(R() * 4), [-W / 2 + 2, W / 2 - 2, -D / 2 + 2, D / 2 - 3]);
  } else if (type === 'office') {
    const cols = Math.max(2, Math.floor((W - 8) / 4)), rows = Math.max(2, Math.floor((D - 10) / 3.6));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (R() < 0.55) P2(-W / 2 + 5 + i * 4, -D / 2 + 4 + j * 3.6 - 0.85, 0, true);
    wander(3, [-W / 2 + 2, W / 2 - 8, -D / 2 + 2, D / 2 - 3]);
    for (let k = 0; k < 3; k++) if (R() < 0.6) P2(W / 2 - 6.2, -1.5 + k * 1.5, Math.PI / 2, true);
  } else if (type === 'cafe') {
    P2(-W / 2 + 0.9, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = -W / 6 + i * W / 4, z = -D / 3 + j * D / 3.5; if (R() < 0.6) P2(x - 0.9, z, Math.PI / 2, true); if (R() < 0.5) P2(x + 0.9, z, -Math.PI / 2, true); }
  } else if (type === 'shop') {
    P2(W / 2 - 3, D / 2 - 4 + 0.95, Math.PI);
    wander(8 + Math.floor(R() * 6), [-W / 2 + 2, W / 2 - 2, -D / 2 + 2, D / 2 - 3]);
  } else if (type === 'lab') {
    for (let i = 0; i < 3; i++) for (let j = 0; j < Math.max(2, Math.floor((D - 10) / 4)); j++) if (R() < 0.45) P2(-W / 3 + i * W / 3 + (R() - 0.5) * 2, -D / 2 + 5 + j * 4 - 1.0, 0);
    wander(2, [-W / 2 + 2, W / 2 - 3, -D / 2 + 2, D / 2 - 3]);
  } else if (type === 'hotel') {
    wander(4 + Math.floor(R() * 4), [-W / 2 + 2, W / 2 - 2, -D / 2 + 2, D / 2 - 2]);
  } else if (type === 'apartment') {
    if (R() < 0.6) wander(1 + Math.floor(R() * 2), [-W / 2 + 6, W / 2 - 2, D / 2 - 2.6, D / 2 - 1.2]);   // a neighbour in the corridor
  }
  if (!list.length) return;
  const labCoat = type === 'lab', mesh = new THREE.InstancedMesh(PGEO, PMAT_IDLE, list.length); const c = new THREE.Color();
  const arr = mesh.instanceMatrix.array;
  list.forEach((p, k) => { setM(arr, k, p.x, p.seat ? 0.12 : 0, p.z, p.yaw, 1); if (p.seat) { const o = k * 16; arr[o + 5] *= 0.78; } mesh.setColorAt(k, labCoat && R() < 0.8 ? c.set('#f2f4f6') : c.set(SHIRTS[Math.floor(R() * SHIRTS.length)])); });
  mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; mesh.castShadow = false; mesh.computeBoundingSphere();
  IN.group.add(mesh);
  // people are solid (you bump into them)
  for (const p of list) IN.cols.push([p.x - 0.25, 0, p.z - 0.25, p.x + 0.25, 1.7, p.z + 0.25]);
}

// ---- hooks ----
const _startGameL = startGame;
startGame = function () {
  _startGameL();
  try { swapPeds(); buildIdlers(); buildBirds(); const c = curPos(); placeIdlers(c.x, c.z); } catch (e) { console.error('life', e); }
};
const _updateEnvL = updateEnv;
updateEnv = function (dt) {
  _updateEnvL(dt);
  const t = U.time.value; updateBirds(t);
  if (birdMesh) birdMesh.visible = !IN.active;
  if (idleMesh) { idleMesh.visible = !IN.active; const c = curPos(); if (Math.hypot(c.x - idleAt.x, c.z - idleAt.z) > 140) placeIdlers(c.x, c.z); }
};
Object.assign(window.__AETH, { startGame, placeIdlers, BUB });
