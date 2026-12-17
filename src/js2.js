
// ================= LIGHTS / ATMOSPHERE STATE =================
const sun = new THREE.DirectionalLight(0xffffff, 4);
sun.castShadow = true; scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x3a3a40, 0.8); scene.add(hemi);
const flashLight = new THREE.PointLight(0xffaa66, 0, 90, 2); scene.add(flashLight);
const W = { hour: 17.3, cur: null, target: 'clear', timer: 160, wet: 0, nextBolt: 6, bolt: null, boltT: 0, flash: 0, sunDir: new THREE.Vector3(), lastEnvDir: new THREE.Vector3(9, 9, 9), envTimer: 0, lastCloud: -1 };
const WX = {
  clear: { cloud: 0.2, rain: 0, fog: 0.00015, storm: 0, wind: 0.15 },
  cloudy: { cloud: 0.62, rain: 0, fog: 0.00024, storm: 0, wind: 0.35 },
  rain: { cloud: 0.86, rain: 0.6, fog: 0.00048, storm: 0, wind: 0.55 },
  storm: { cloud: 1.0, rain: 1.0, fog: 0.0007, storm: 1, wind: 1.0 },
  fog: { cloud: 0.5, rain: 0, fog: 0.0026, storm: 0, wind: 0.08 },
};
W.cur = Object.assign({}, WX.clear);
const WNAMES = { clear: 'CLEAR', cloudy: 'OVERCAST', rain: 'RAIN', storm: 'THUNDERSTORM', fog: 'FOG' };

function applyShadows() {
  sun.castShadow = Q.shadow > 0;
  renderer.shadowMap.enabled = true;
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  const s = Math.max(512, Q.shadow | 0);
  sun.shadow.mapSize.set(s, s);
  const e = Q.shadow >= 8192 ? 600 : Q.shadow >= 4096 ? 420 : 300;
  const sc = sun.shadow.camera; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 10; sc.far = 4000; sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.8;
}
function applyQuality() {
  camera.far = Q.far; camera.fov = S.fov; camera.updateProjectionMatrix();
  buildComposer(); applyShadows();
  if (waterReal) { waterReal.visible = !!Q.water; waterCheap.visible = !Q.water; }
  if (cloudMesh) { cloudMesh.material.dispose(); cloudMesh.material = makeCloudMat(Q.oct); }
  saveSettings();
}

// ================= AUDIO =================
const AU = {
  ctx: null, master: null, noiseBuf: null, eng: null, engG: null, rainG: null, windG: null, jetG: null,
  init() {
    if (this.ctx) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C();
      this.master = this.ctx.createGain(); this.master.gain.value = S.vol; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b;
      const loop = (freq, q, type) => { const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = this.ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.master); s.start(); return { g, f }; };
      this.rainG = loop(2400, 0.4, 'highpass'); this.windG = loop(380, 0.7, 'lowpass'); this.jetG = loop(900, 0.9, 'bandpass');
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 60; const o2 = this.ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 120;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const g = this.ctx.createGain(); g.gain.value = 0;
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.master); o.start(); o2.start(); this.eng = { o, o2, lp }; this.engG = g;
    } catch (e) { this.ctx = null; }
  },
  vol(v) { if (this.master) this.master.gain.value = v; },
  set(node, v, t = 0.1) { if (this.ctx && node) node.gain.setTargetAtTime(v, this.ctx.currentTime, t); },
  zap(f = 900, dur = 0.12, vol = 0.12, type = 'square') {
    if (!this.ctx) return; const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.25, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur = 0.6, vol = 0.4, freq = 800, type = 'lowpass', delay = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.15), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.05);
  },
  chime(f1 = 880, f2 = 1320) { this.zap(f1, 0.25, 0.08, 'sine'); setTimeout(() => this.zap(f2, 0.35, 0.08, 'sine'), 90); },
};

// ================= MODELS =================
// ---- procedural textures for the detailed models (panel lines, tread, carbon) ----
function canvasTex(size, draw, rep = 1) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t; }
const TEX = {
  suit: canvasTex(256, (x, s) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, s, s); for (let i = 0; i < 1800; i++) { const v = 235 + Math.random() * 20; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * s, Math.random() * s, 2, 2); } x.strokeStyle = 'rgba(60,70,85,.55)'; x.lineWidth = 2; for (const y of [s * 0.25, s * 0.62]) { x.beginPath(); x.moveTo(0, y); x.lineTo(s, y); x.stroke(); } for (const xx of [s * 0.33, s * 0.8]) { x.beginPath(); x.moveTo(xx, 0); x.lineTo(xx, s); x.stroke(); } x.fillStyle = 'rgba(60,70,85,.45)'; for (let i = 0; i < 14; i++) x.fillRect(s * 0.33 - 6, i * 18 + 4, 3, 3); }),
  tread: canvasTex(128, (x, s) => { x.fillStyle = '#1a1c20'; x.fillRect(0, 0, s, s); x.fillStyle = '#0c0d10'; for (let i = 0; i < 8; i++) { x.save(); x.translate(0, i * 16); x.beginPath(); x.moveTo(0, 0); x.lineTo(s * 0.5, 8); x.lineTo(s, 0); x.lineTo(s, 5); x.lineTo(s * 0.5, 13); x.lineTo(0, 5); x.fill(); x.restore(); } }, 1),
  carbon: canvasTex(64, (x, s) => { for (let i = 0; i < s; i += 8) for (let j = 0; j < s; j += 8) { const g = x.createLinearGradient(i, j, i + 8, j + 8); const a = ((i + j) / 8) % 2 ? ['#2a2e35', '#15171b'] : ['#15171b', '#2a2e35']; g.addColorStop(0, a[0]); g.addColorStop(1, a[1]); x.fillStyle = g; x.fillRect(i, j, 8, 8); } }, 4),
};
TEX.tread.repeat.set(6, 1);

function makePlayerModel(tint = 0xeef3f8) {
  const g = new THREE.Group();
  const suit = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.38, metalness: 0.2, map: TEX.suit });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c2531, roughness: 0.5, metalness: 0.55, map: TEX.carbon });
  const trim = new THREE.MeshStandardMaterial({ color: 0x8a96a6, roughness: 0.25, metalness: 0.9 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.6, 3.4) });
  const add = (geo, mat, x, y, z, parent = g, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; };
  // torso: shaped chest (lathe), abdomen, armored chest plate, collar, belt
  const torsoPts = [[0.0, 0], [0.24, 0], [0.27, 0.12], [0.25, 0.26], [0.3, 0.42], [0.33, 0.55], [0.31, 0.64], [0.2, 0.7], [0.0, 0.72]].map(([r, y]) => new THREE.Vector2(r, y));
  add(new THREE.LatheGeometry(torsoPts, 24).scale(1, 1, 0.72), suit, 0, 0.92, 0);
  add(new RoundedBoxGeometry(0.5, 0.3, 0.14, 3, 0.05), suit, 0, 1.4, 0.17, g, -0.12);
  add(new THREE.BoxGeometry(0.36, 0.025, 0.02), glow, 0, 1.42, 0.25, g, -0.12);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.02, 0.18, 0.02), glow, s * 0.13, 1.33, 0.235, g, -0.12);
  add(new THREE.CylinderGeometry(0.3, 0.27, 0.1, 20).scale(1, 1, 0.75), dark, 0, 0.94, 0);
  add(new THREE.BoxGeometry(0.1, 0.07, 0.03), trim, 0, 0.94, 0.215);
  add(new THREE.CylinderGeometry(0.13, 0.17, 0.12, 16), dark, 0, 1.62, 0);
  // helmet with a wrap-around visor, ear pods and a top ridge
  add(new THREE.SphereGeometry(0.215, 28, 20), suit, 0, 1.76, 0).scale.set(1, 1.05, 1.05);
  const visor = add(new THREE.SphereGeometry(0.19, 28, 14, -1.25, 2.5, 1.05, 0.85), glow, 0, 1.77, 0.045); visor.rotation.y = 0;
  add(new THREE.SphereGeometry(0.195, 28, 14, -1.3, 2.6, 1.0, 0.95), new THREE.MeshPhysicalMaterial({ color: 0x0a1420, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.45, clearcoat: 1 }), 0, 1.77, 0.05);
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 16), dark, s * 0.205, 1.76, 0, g, 0, 0, Math.PI / 2); add(new THREE.TorusGeometry(0.05, 0.01, 6, 16), glow, s * 0.24, 1.76, 0, g, 0, Math.PI / 2); }
  add(new THREE.BoxGeometry(0.04, 0.05, 0.3), dark, 0, 1.97, -0.02);
  // shoulder pads
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.15, 16, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.75, 1.1), suit, s * 0.38, 1.47, 0, g, 0, 0, -s * 0.35);
  // jetpack: body, two thruster cans, fins, glow strips
  const pack = new THREE.Group(); pack.position.set(0, 1.22, -0.27); g.add(pack);
  add(new RoundedBoxGeometry(0.46, 0.56, 0.2, 3, 0.05), dark, 0, 0, 0, pack);
  add(new THREE.BoxGeometry(0.3, 0.03, 0.02), glow, 0, 0.12, -0.105, pack); add(new THREE.BoxGeometry(0.3, 0.03, 0.02), glow, 0, 0.02, -0.105, pack);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.02, 0.22, 0.14), trim, s * 0.25, 0.08, -0.04, pack);
  const flames = [];
  for (const s of [-0.14, 0.14]) {
    add(new THREE.CylinderGeometry(0.075, 0.095, 0.24, 16), trim, s, -0.36, -0.05, pack);
    add(new THREE.TorusGeometry(0.075, 0.015, 6, 16), glow, s, -0.48, -0.05, pack, Math.PI / 2);
    const f = add(new THREE.ConeGeometry(0.09, 0.8, 12).rotateX(Math.PI).translate(0, -0.4, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.4, 3.6), transparent: true, opacity: 0.9, depthWrite: false }), s, 0.79, -0.32);
    f.castShadow = false; f.visible = false; flames.push(f);
  }
  // limbs: upper + lower segment with knee/elbow joints, gloves and boots
  const limb = (x, y, upLen, loLen, r, leg) => {
    const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p);
    add(new THREE.SphereGeometry(r * 1.15, 12, 10), dark, 0, 0, 0, p);
    add(new THREE.CapsuleGeometry(r, upLen, 4, 12), suit, 0, -upLen / 2 - r * 0.6, 0, p);
    const knee = new THREE.Group(); knee.position.y = -upLen - r * 1.2; p.add(knee);
    add(new THREE.SphereGeometry(r * 1.02, 12, 8), dark, 0, 0, 0, knee);
    if (leg) add(new THREE.SphereGeometry(r * 0.9, 12, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.6, 1), trim, 0, 0, r * 0.7, knee, Math.PI / 2);
    add(new THREE.CapsuleGeometry(r * 0.92, loLen, 4, 12), suit, 0, -loLen / 2 - r * 0.5, 0, knee);
    if (leg) { const boot = add(new RoundedBoxGeometry(r * 2.3, r * 1.3, r * 3.4, 2, r * 0.4), dark, 0, -loLen - r * 1.2, r * 0.6, knee); add(new THREE.BoxGeometry(r * 2.32, r * 0.25, r * 0.2), glow, 0, -loLen - r * 1.0, r * 2.2, knee); void boot; }
    else add(new THREE.SphereGeometry(r * 1.15, 12, 10).scale(1, 1.1, 1.2), dark, 0, -loLen - r * 1.1, 0, knee);
    return { p, knee };
  };
  const legL = limb(-0.15, 0.9, 0.3, 0.3, 0.1, true), legR = limb(0.15, 0.9, 0.3, 0.3, 0.1, true);
  const armL = limb(-0.42, 1.43, 0.22, 0.2, 0.078, false), armR = limb(0.42, 1.43, 0.22, 0.2, 0.078, false);
  // blaster in the right hand
  const gunG = new THREE.Group(); gunG.position.set(0, -0.6, 0.12); armR.p.add(gunG);
  add(new RoundedBoxGeometry(0.11, 0.15, 0.46, 2, 0.03), dark, 0, 0, 0.06, gunG); add(new THREE.CylinderGeometry(0.035, 0.04, 0.22, 12).rotateX(Math.PI / 2), trim, 0, 0.02, 0.36, gunG);
  add(new THREE.BoxGeometry(0.06, 0.03, 0.3), glow, 0, 0.085, 0.06, gunG); add(new THREE.BoxGeometry(0.05, 0.12, 0.07), dark, 0, -0.1, -0.02, gunG);
  // knees/elbows follow the hip/shoulder swing so walking looks natural
  const bend = () => { legL.knee.rotation.x = Math.max(0, -legL.p.rotation.x) * 0.9 + 0.05; legR.knee.rotation.x = Math.max(0, -legR.p.rotation.x) * 0.9 + 0.05; armL.knee.rotation.x = -0.25 + Math.min(0, armL.p.rotation.x) * 0.3; armR.knee.rotation.x = 0; };
  g.children[0].onBeforeRender = bend;
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1.3, 32, 20), new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, uA: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime, uA; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0-abs(dot(vN,vV)), 2.5); float hex = 0.5+0.5*sin(vN.y*40.0+uTime*4.0)*sin(vN.x*40.0); gl_FragColor = vec4(vec3(0.4,1.8,3.0)*(f*1.6+hex*0.15)*uA, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  shield.position.y = 1.0; shield.visible = false; g.add(shield);
  scene.add(g);
  return { g, legL: legL.p, legR: legR.p, armL: armL.p, armR: armR.p, flames, shield, pack, suit, dark, glow };
}

function makeCarModel(color = 0xf2f5f8) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.6, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 });
  const blackTrim = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.5, metalness: 0.4, map: TEX.carbon });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.12, metalness: 1 });
  const add = (geo, mat, x, y, z, p = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
  // side profile of a low sports car, extruded across the width with bevels
  const sh = new THREE.Shape();
  sh.moveTo(-2.4, 0.32); sh.lineTo(2.3, 0.32); sh.quadraticCurveTo(2.48, 0.34, 2.46, 0.62); sh.quadraticCurveTo(2.4, 0.86, 1.9, 0.92);
  sh.lineTo(0.85, 1.02); sh.quadraticCurveTo(0.2, 1.56, -0.65, 1.55); sh.quadraticCurveTo(-1.7, 1.5, -2.2, 1.08); sh.quadraticCurveTo(-2.48, 0.98, -2.44, 0.7); sh.lineTo(-2.4, 0.32);
  const bodyGeo = new THREE.ExtrudeGeometry(sh, { depth: 1.86, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 4, curveSegments: 14 });
  bodyGeo.translate(0, 0, -0.93); bodyGeo.rotateY(-Math.PI / 2);
  add(bodyGeo, paint, 0, 0, 0);
  // glass canopy (smaller copy of the cabin curve)
  const gs = new THREE.Shape(); gs.moveTo(0.78, 1.06); gs.quadraticCurveTo(0.18, 1.54, -0.62, 1.53); gs.quadraticCurveTo(-1.55, 1.48, -2.02, 1.1); gs.lineTo(0.78, 1.06);
  const glassGeo = new THREE.ExtrudeGeometry(gs, { depth: 1.7, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 12 });
  glassGeo.translate(0, 0.02, -0.85); glassGeo.rotateY(-Math.PI / 2); add(glassGeo, MAT.glass, 0, 0.005, 0);
  // skirts, splitter, diffuser, spoiler, mirrors
  add(new THREE.BoxGeometry(0.06, 0.14, 3.2), blackTrim, 1.07, 0.38, 0); add(new THREE.BoxGeometry(0.06, 0.14, 3.2), blackTrim, -1.07, 0.38, 0);
  add(new THREE.BoxGeometry(2.0, 0.06, 0.3), blackTrim, 0, 0.3, 2.45); add(new THREE.BoxGeometry(1.8, 0.16, 0.25), blackTrim, 0, 0.36, -2.5);
  for (const s of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.06, 0.24, 0.18), blackTrim, s, 1.2, -2.15);
  add(new RoundedBoxGeometry(2.1, 0.06, 0.38, 2, 0.02), paint, 0, 1.33, -2.15);
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.2, 0.1, 0.12, 2, 0.03), paint, s * 1.1, 1.08, 0.75);
  // lights: headlight strips, taillight bar, underglow
  const glowW = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3.3) }), glowR = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.15, 0.25) }), glowC = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.4, 3.4) });
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.5, 0.05, 0.06), glowW, s * 0.66, 0.78, 2.52); add(new THREE.BoxGeometry(0.06, 0.12, 0.06), glowW, s * 0.92, 0.72, 2.5); }
  add(new THREE.BoxGeometry(1.95, 0.07, 0.06), glowR, 0, 0.88, -2.56);
  add(new THREE.BoxGeometry(0.05, 0.05, 3.9), glowC, 1.1, 0.3, 0); add(new THREE.BoxGeometry(0.05, 0.05, 3.9), glowC, -1.1, 0.3, 0);
  // wheels: tread tyre, spoked rim, brake disc; children[0] spins
  const wheels = [];
  for (const [x, z] of [[-1.02, 1.5], [1.02, 1.5], [-1.02, -1.55], [1.02, -1.55]]) {
    const w = new THREE.Group(); w.position.set(x, 0.42, z); g.add(w);
    const spin = new THREE.Group(); w.add(spin);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 28, 1, true).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: TEX.tread, roughness: 0.9, color: 0x9a9ea6, side: THREE.DoubleSide })); tyre.castShadow = true; spin.add(tyre);
    const side = x > 0 ? 1 : -1;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 24).rotateZ(Math.PI / 2), chrome); rim.position.x = side * 0.15; spin.add(rim);
    for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.06), blackTrim); sp.position.x = side * 0.17; sp.rotation.x = k / 6 * Math.PI; spin.add(sp); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12).rotateZ(Math.PI / 2), glowC); hub.position.x = side * 0.19; spin.add(hub);
    const wall = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 28).rotateY(side * Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.85, side: THREE.DoubleSide })); wall.position.x = side * 0.16; spin.add(wall);
    wheels.push(w);
  }
  scene.add(g);
  return { g, body, wheels };
}

function makeJetModel(color = 0xf4f7fa) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.65, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.4, metalness: 0.7, map: TEX.carbon });
  const add = (geo, mat, x, y, z, p = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
  // smooth fuselage from a lathe profile (nose at +z)
  const prof = [[0, 3.4], [0.32, 3.1], [0.62, 2.5], [0.86, 1.6], [0.98, 0.5], [0.98, -0.8], [0.86, -1.9], [0.62, -2.6], [0.4, -2.9], [0, -2.95]].map(([r, z]) => new THREE.Vector2(r, z));
  const fus = new THREE.LatheGeometry(prof, 32); fus.rotateX(Math.PI / 2); fus.scale(1, 0.72, 1);
  add(fus, paint, 0, 0, 0);
  add(new THREE.SphereGeometry(0.9, 28, 18).scale(0.72, 0.5, 1.5), new THREE.MeshPhysicalMaterial({ color: 0x0b1622, metalness: 0.9, roughness: 0.04, clearcoat: 1 }), 0, 0.5, 1.05);
  add(new THREE.TorusGeometry(0.66, 0.035, 6, 32).scale(1, 0.72, 2.1).rotateX(Math.PI / 2), dark, 0, 0.44, 1.05);
  // swept wings with thickness
  const ws = new THREE.Shape(); ws.moveTo(0, 1.2); ws.lineTo(4.4, -0.8); ws.lineTo(4.5, -1.5); ws.lineTo(0, -2.0); ws.lineTo(0, 1.2);
  const wgeo = new THREE.ExtrudeGeometry(ws, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 }); wgeo.rotateX(Math.PI / 2);
  const wR = add(wgeo, paint, 0.5, -0.05, 0); const wL = add(wgeo, paint, -0.5, -0.05, 0); wL.scale.x = -1;
  const glowC = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.4, 3.6) });
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.06, 0.06, 0.8), new THREE.MeshBasicMaterial({ color: s > 0 ? new THREE.Color(0.2, 3, 0.6) : new THREE.Color(3.4, 0.2, 0.3) }), s * 4.95, -0.08, -1.1); add(new THREE.BoxGeometry(3.6, 0.03, 0.05), glowC, s * 2.6, 0.03, -0.3).rotation.y = s * 0.42; }
  // tail fins
  const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.lineTo(1.1, 0); fs.lineTo(1.6, 1.3); fs.lineTo(1.0, 1.35); fs.lineTo(0, 0);
  const fgeo = new THREE.ExtrudeGeometry(fs, { depth: 0.08, bevelEnabled: false }); fgeo.rotateY(Math.PI / 2);
  for (const s of [-1, 1]) { const f = add(fgeo, paint, s * 0.55, 0.35, -1.9); f.rotation.z = -s * 0.32; f.rotation.y = Math.PI; }
  // engine nacelles with intakes, glow rings and hover rings
  const flames = [];
  for (const s of [-1.5, 1.5]) {
    add(new THREE.CylinderGeometry(0.42, 0.5, 2.4, 24).rotateX(Math.PI / 2), dark, s, -0.15, -0.8);
    add(new THREE.TorusGeometry(0.45, 0.07, 10, 28), paint, s, -0.15, 0.42);
    add(new THREE.CircleGeometry(0.4, 24), new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.3, metalness: 0.9 }), s, -0.15, 0.41);
    add(new THREE.TorusGeometry(0.42, 0.06, 8, 24), glowC, s, -0.15, -2.0);
    add(new THREE.CircleGeometry(0.38, 24).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.2, 3.6) }), s, -0.15, -2.01);
    const f = add(new THREE.ConeGeometry(0.4, 2.6, 16).rotateX(-Math.PI / 2).translate(0, 0, -1.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 2.6, 4), transparent: true, opacity: 0.85, depthWrite: false }), s, -0.15, -2.05);
    f.castShadow = false; flames.push(f);
    add(new THREE.TorusGeometry(0.7, 0.06, 8, 36).rotateX(Math.PI / 2), glowC, s * 2.6, -0.2, -0.6);
    add(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 28), new THREE.MeshStandardMaterial({ color: 0x0f1216, metalness: 0.8, roughness: 0.3, transparent: true, opacity: 0.6 }), s * 2.6, -0.2, -0.6);
  }
  add(new THREE.BoxGeometry(3.2, 0.05, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.3, 0.4) }), 0, 0.05, -2.75);
  scene.add(g);
  return { g, body, flames };
}

const DRONE_KIND = {
  normal: { hp: 60, col: [4, 0.3, 0.45], shell: 0x2b313a, sc: 1 },
  elite: { hp: 120, col: [3.4, 0.4, 3.2], shell: 0x1e1a2a, sc: 1.3 },
  boss: { hp: 1500, col: [4, 1.3, 0.2], shell: 0x181a20, sc: 3.4 },
  golden: { hp: 220, col: [4, 3, 0.6], shell: 0xc9a23a, sc: 1.15 },
  chase: { hp: 160, col: [4, 1.7, 0.3], shell: 0x30333a, sc: 1.2 },
};
function makeDroneModel(kind = 'normal') {
  const K = DRONE_KIND[kind];
  const g = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: K.shell, metalness: 0.85, roughness: 0.28 });
  const plate = new THREE.MeshStandardMaterial({ color: new THREE.Color(K.shell).multiplyScalar(1.6), metalness: 0.7, roughness: 0.35, map: TEX.carbon });
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(...K.col) });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
  // armoured core: faceted upper shell, flat belly plate, sensor turret
  add(new THREE.IcosahedronGeometry(0.82, 1).scale(1, 0.62, 1.1), shell, 0, 0, 0);
  add(new THREE.CylinderGeometry(0.62, 0.72, 0.16, 8), plate, 0, -0.38, 0);
  add(new THREE.CylinderGeometry(0.3, 0.38, 0.2, 8), plate, 0, 0.5, 0);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.06, 0.9), red, s * 0.55, 0.1, 0.1, 0, 0, 0);
  // camera eye with lens rings
  const ring0 = add(new THREE.TorusGeometry(0.3, 0.05, 8, 24), plate, 0, 0, 0.82);
  const eye = add(new THREE.SphereGeometry(0.24, 16, 12), red, 0, 0, 0.78); void eye; void ring0;
  add(new THREE.CircleGeometry(0.12, 16), new THREE.MeshBasicMaterial({ color: 0x050608 }), 0, 0, 1.02);
  // gun pods under the body
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.07, 0.09, 0.7, 10).rotateX(Math.PI / 2), shell, s * 0.38, -0.42, 0.45); add(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8).rotateX(Math.PI / 2), red, s * 0.38, -0.42, 0.82); }
  const ring = add(new THREE.TorusGeometry(1.35, 0.07, 8, 48).rotateX(Math.PI / 2), red, 0, 0.02, 0);
  if (kind === 'boss') { for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; add(new THREE.ConeGeometry(0.22, 1.0, 8), shell, Math.cos(a) * 0.85, 0.45, Math.sin(a) * 0.85, 0, 0, Math.cos(a) * -0.4); } add(new THREE.TorusGeometry(1.75, 0.05, 8, 64), red, 0, 0, 0); }
  if (kind === 'golden') add(new THREE.TorusGeometry(0.95, 0.04, 8, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.2, 1) }), 0, 0.3, 0);
  // four arms with ducted fans; blades spin (rotors)
  const rotors = [];
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * TAU + Math.PI / 4, x = Math.cos(a) * 1.35, z = Math.sin(a) * 1.35;
    const arm = add(new THREE.BoxGeometry(1.0, 0.09, 0.16), shell, Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85); arm.rotation.y = -a;
    add(new THREE.TorusGeometry(0.5, 0.06, 8, 28).rotateX(Math.PI / 2), plate, x, 0.22, z);
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 10), shell, x, 0.18, z);
    const r = new THREE.Group(); r.position.set(x, 0.25, z); g.add(r);
    for (let b = 0; b < 3; b++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.02, 0.1), shell); bl.rotation.y = b / 3 * Math.PI; bl.rotation.x = 0.25; r.add(bl); }
    rotors.push(r);
  }
  g.scale.setScalar(K.sc);
  scene.add(g);
  return { g, rotors, ring };
}

// ================= PLAYER / VEHICLES STATE =================
const G = Object.assign({ credits: 600, upg: {}, done: 0, streak: 0, bestStreak: 0, ms: {}, props: {}, shares: {}, cats: {}, market: null }, loadJSON('aeth_save', {}));
G.stats = Object.assign({ drive: 0, fly: 0, walk: 0, kills: 0, shards: 0, drops: 0, drift: 0, air: 0, maxAlt: 0, stunt: 0, passive: 0, trade: 0, scrap: 0, golden: 0, boss: 0, earned: 0 }, G.stats || {});
const up = (k) => G.upg[k] | 0;
function saveGame() { saveJSON('aeth_save', G); }
const P = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, onGround: false, hp: 100, fuel: 4, shieldT: 0, shieldCd: 0, empCd: 0, chronoT: 0, chronoCd: 0, grapple: null, fireCd: 0, lastHurt: -99, mode: 'foot', veh: null, phase: 0, jumpHeld: 0, dead: false, liftCd: 0, gateCd: 0, aimT: 0, spaceT: 0 };
// Ascension mastery levels (unlimited) — see js9
const mst = (k) => (G.mast && G.mast[k]) | 0;
// live-event multipliers (set by js16 from the date, shared by every player)
const EVM = { xp: 1, stunt: 1, contract: 1, bounty: 1, inf: 1, golden: 0 };
const restMul = () => ((+G.restUntil || 0) > Date.now() ? 1.1 : 1);
const thrM = () => 1 + 0.4 * (1 - Math.pow(0.97, mst('thr')));
const maxHp = () => Math.round((100 + up('armor') * 25) * (1 + 0.02 * mst('vit')));
const maxFuel = () => (4 + up('fuel') * 2) * (1 + 0.03 * mst('tank'));
const cdF = () => (1 - 0.15 * up('cool')) * (0.5 + 0.5 * Math.pow(0.985, mst('eff')));
const camS = { yaw: 0, pitch: -0.12, dist: 6.5, mouseIdle: 9, shake: 0, fovKick: 0 };
let PM, vehicles = [], drones = [], keys = {}, mouseDown = false, running = false, paused = false;
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), aimPoint = new THREE.Vector3(), aimDir = new THREE.Vector3();
let aimDroneHit = null;

function spawnPoint() { return new THREE.Vector3(bc(N / 2 - 1) - 8, 0, bc(N / 2 - 1) - 8); }

function createVehicle(kind, x, y, z, yaw, color) {
  const m = kind === 'car' ? makeCarModel(color) : makeJetModel(color);
  const v = { kind, m, pos: m.g.position, yaw, pitch: 0, roll: 0, vel: new THREE.Vector3(), speed: 0, steer: 0, owned: false, home: null };
  v.pos.set(x, y, z); m.g.rotation.y = yaw; vehicles.push(v); return v;
}
function placeOnRoadNear(v, p, minD = 15, maxD = 60) {
  for (let t = 0; t < 40; t++) {
    const s = mpick(groundSpots); const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d > minD && d < maxD * (1 + t * 0.2)) {
      const li = Math.round((s.x + HALF) / B), lj = Math.round((s.z + HALF) / B);
      const onX = Math.abs(s.x - rc(li)) < 11;
      if (onX) { v.pos.set(rc(li) + Math.sign(s.x - rc(li) || 1) * 6, 0, s.z); v.yaw = 0; }
      else { v.pos.set(s.x, 0, rc(lj) + Math.sign(s.z - rc(lj) || 1) * 6); v.yaw = Math.PI / 2; }
      v.vel.set(0, 0, 0); v.speed = 0; return true;
    }
  }
  return false;
}
function setupVehicles() {
  const sp = spawnPoint();
  const CC = [0xf2f5f8, 0x3a8fd0, 0xd8c08a, 0x1d2228, 0xd0464f, 0x52d0c0];
  for (let k = 0; k < 10; k++) { const v = createVehicle('car', 0, 0, 0, 0, CC[k % CC.length]); placeOnRoadNear(v, sp, 15, 120 + k * 30); }
  const j0 = createVehicle('jet', sp.x + 14, 0.8, sp.z + 12, 0.6, 0xf4f7fa);
  const sorted = pads.slice().sort((a, b) => Math.hypot(a.x - sp.x, a.z - sp.z) - Math.hypot(b.x - sp.x, b.z - sp.z));
  for (let k = 0; k < 5 && k < sorted.length; k++) { const p = sorted[k]; createVehicle('jet', p.x, p.y + 0.9, p.z, Math.random() * TAU, [0x3a8fd0, 0xd8c08a, 0x20262e, 0xe8eef2, 0x6fd0e0][k]); }
}
function recycleVehicles() {
  const p = P.mode === 'foot' ? P.pos : P.veh.pos;
  for (const v of vehicles) {
    if (v === P.veh || v.owned) continue;
    if (v.pos.distanceTo(p) > 900) {
      if (v.kind === 'car') placeOnRoadNear(v, p, 80, 250);
      else { const cand = pads.filter(q => { const d = Math.hypot(q.x - p.x, q.z - p.z); return d > 100 && d < 600; }); if (cand.length) { const q = mpick(cand); v.pos.set(q.x, q.y + 0.9, q.z); v.vel.set(0, 0, 0); } }
    }
  }
}

// ================= PHYSICS =================
const _near = [];
function collide(pos, vel, r, h) {
  let grounded = false, hit = false;
  nearCols(pos.x, pos.z, r + 1, _near);
  for (const k of _near) {
    const c = COLS[k];
    if (pos.x + r <= c[0] || pos.x - r >= c[3] || pos.z + r <= c[2] || pos.z - r >= c[5] || pos.y + h <= c[1] || pos.y > c[4] + 0.02) continue;
    const dyT = c[4] - pos.y;
    if (dyT < Math.max(0.55, -vel.y * 0.05 + 0.3)) { pos.y = c[4]; if (vel.y < 0) vel.y = 0; grounded = true; continue; }
    const dxL = pos.x + r - c[0], dxR = c[3] - (pos.x - r), dzL = pos.z + r - c[2], dzR = c[5] - (pos.z - r), dyB = pos.y + h - c[1];
    const mh = Math.min(dxL, dxR, dzL, dzR);
    if (dyB < mh && vel.y > 0) { pos.y = c[1] - h; vel.y = 0; hit = true; continue; }
    if (mh === dxL) { pos.x -= dxL; if (vel.x > 0) vel.x = 0; } else if (mh === dxR) { pos.x += dxR; if (vel.x < 0) vel.x = 0; }
    else if (mh === dzL) { pos.z -= dzL; if (vel.z > 0) vel.z = 0; } else { pos.z += dzR; if (vel.z < 0) vel.z = 0; }
    hit = true;
  }
  const lim = LAND - 2;
  if (Math.abs(pos.x) < lim + 0.5 && Math.abs(pos.z) < lim + 0.5) { if (pos.y <= 0) { pos.y = 0; if (vel.y < 0) vel.y = 0; grounded = true; } }
  else if (pos.y <= -1.2) { pos.y = -1.2; if (vel.y < 0) vel.y = 0; grounded = true; }
  return { grounded, hit };
}
function keepOnLand(pos, vel) {
  const lim = LAND - 2;
  if (pos.y < 3) { if (pos.x > lim) { pos.x = lim; vel.x = Math.min(vel.x, 0); } if (pos.x < -lim) { pos.x = -lim; vel.x = Math.max(vel.x, 0); } if (pos.z > lim) { pos.z = lim; vel.z = Math.min(vel.z, 0); } if (pos.z < -lim) { pos.z = -lim; vel.z = Math.max(vel.z, 0); } }
}

// ================= PARTICLES =================
const MAXP = 6000;
const PT = { pos: new Float32Array(MAXP * 3), col: new Float32Array(MAXP * 3), size: new Float32Array(MAXP), vel: new Float32Array(MAXP * 3), life: new Float32Array(MAXP), max: new Float32Array(MAXP), grav: new Float32Array(MAXP), s0: new Float32Array(MAXP), head: 0 };
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(PT.pos, 3)); pGeo.setAttribute('aCol', new THREE.BufferAttribute(PT.col, 3)); pGeo.setAttribute('aSize', new THREE.BufferAttribute(PT.size, 1));
const pMat = new THREE.ShaderMaterial({
  uniforms: { uPR: { value: 1 } },
  vertexShader: `attribute vec3 aCol; attribute float aSize; uniform float uPR; varying vec3 vC; void main(){ vC=aCol; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize = aSize*uPR*(320.0/max(-mv.z,0.1)); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vC; void main(){ vec2 c=gl_PointCoord-0.5; float a = smoothstep(0.5,0.0,length(c)); gl_FragColor=vec4(vC*a,1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const particles = new THREE.Points(pGeo, pMat); particles.frustumCulled = false; particles.renderOrder = 4; scene.add(particles);
const _ev = new THREE.Vector3();
function emit(p, n, col, spd, life, size, grav = 0, spread = 1) {
  for (let k = 0; k < n; k++) {
    const i = PT.head; PT.head = (PT.head + 1) % MAXP;
    PT.pos[i * 3] = p.x; PT.pos[i * 3 + 1] = p.y; PT.pos[i * 3 + 2] = p.z;
    const v = _ev.set(mr(-1, 1), mr(-1, 1) * spread, mr(-1, 1)).normalize().multiplyScalar(spd * mr(0.3, 1));
    PT.vel[i * 3] = v.x; PT.vel[i * 3 + 1] = v.y; PT.vel[i * 3 + 2] = v.z;
    const j = mr(0.75, 1.2); PT.col[i * 3] = col.r * j; PT.col[i * 3 + 1] = col.g * j; PT.col[i * 3 + 2] = col.b * j;
    PT.life[i] = PT.max[i] = life * mr(0.6, 1.2); PT.s0[i] = size * mr(0.6, 1.3); PT.grav[i] = grav;
  }
}
function updateParticles(dt) {
  for (let i = 0; i < MAXP; i++) {
    if (PT.life[i] <= 0) { PT.size[i] = 0; continue; }
    PT.life[i] -= dt; const t = Math.max(0, PT.life[i] / PT.max[i]);
    PT.vel[i * 3 + 1] -= PT.grav[i] * dt; const dr = Math.exp(-1.5 * dt);
    PT.vel[i * 3] *= dr; PT.vel[i * 3 + 1] *= dr; PT.vel[i * 3 + 2] *= dr;
    PT.pos[i * 3] += PT.vel[i * 3] * dt; PT.pos[i * 3 + 1] += PT.vel[i * 3 + 1] * dt; PT.pos[i * 3 + 2] += PT.vel[i * 3 + 2] * dt;
    PT.size[i] = PT.s0[i] * t;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.aCol.needsUpdate = true; pGeo.attributes.aSize.needsUpdate = true;
  pMat.uniforms.uPR.value = renderer.getPixelRatio();
}
const COL = { cyan: new THREE.Color(0.5, 2.2, 3.2), red: new THREE.Color(3.2, 0.4, 0.5), fire: new THREE.Color(3.5, 1.6, 0.5), gold: new THREE.Color(3.2, 2.4, 0.8), white: new THREE.Color(2.5, 2.6, 2.8), spark: new THREE.Color(3, 2.2, 1.2) };
function explode(p, big = 1) {
  emit(p, 70 * big, COL.fire, 18 * big, 0.9, 2.4 * big, 4); emit(p, 40 * big, COL.white, 26 * big, 0.4, 1.4, 0); emit(p, 30 * big, COL.red, 10, 1.4, 3 * big, -2);
  flashLight.position.copy(p); flashLight.intensity = 4000 * big; AU.noise(0.9, 0.5 * Math.min(1, big), 1200, 'lowpass');
  const d = p.distanceTo(camera.position); camS.shake = Math.max(camS.shake, clamp(1.2 - d / 120, 0, 1) * big);
}

// ================= BOLTS (laser streaks) =================
const MAXB = 400;
function quadGeo(pts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(pts), 2)); g.setIndex([0, 2, 1, 1, 2, 3]); return g; }
const BOLT_VS_HEAD = `attribute vec2 aQ; varying vec2 vQ; varying vec3 vCol; uniform float uW; uniform float uS;
  void main(){
    vec3 head = instanceMatrix[3].xyz; vec3 dir = instanceMatrix[2].xyz; float wm = length(instanceMatrix[0].xyz);
    #ifdef USE_INSTANCING_COLOR
      vCol = instanceColor;
    #else
      vCol = vec3(1.0);
    #endif
    vQ = aQ;`;
const ribbonMat = new THREE.ShaderMaterial({
  uniforms: { uW: { value: 0.26 }, uS: { value: 0 } },
  vertexShader: BOLT_VS_HEAD + `
    vec3 toCam = normalize(cameraPosition - head);
    vec3 side = cross(normalize(dir), toCam); float sl = length(side); side = sl > 1e-4 ? side / sl : vec3(1.0,0.0,0.0);
    float w = uW * wm * (1.0 - aQ.y * 0.6);
    vec3 p = head - dir * aQ.y + side * aQ.x * w;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`,
  fragmentShader: `varying vec2 vQ; varying vec3 vCol;
  void main(){ float a = abs(vQ.x); float core = exp(-a*a*20.0); float glow = exp(-a*a*3.5) * (1.0 - a);
    float fade = pow(1.0 - vQ.y, 1.2);
    float al = clamp(glow * 1.15 + core, 0.0, 1.0) * fade;
    vec3 c = mix(vCol, vec3(2.6, 2.55, 2.4), core);
    gl_FragColor = vec4(c, al); }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
const headMat = new THREE.ShaderMaterial({
  uniforms: { uS: { value: 0.5 }, uW: { value: 0 } },
  vertexShader: BOLT_VS_HEAD + `
    vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 p = head + (r * aQ.x + u * aQ.y) * uS * wm;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`,
  fragmentShader: `varying vec2 vQ; varying vec3 vCol;
  void main(){ float d = length(vQ); if (d > 1.0) discard; float core = exp(-d*d*16.0); float glow = exp(-d*d*4.0) * (1.0 - d);
    float al = clamp(glow * 1.1 + core, 0.0, 1.0);
    gl_FragColor = vec4(mix(vCol, vec3(2.8, 2.75, 2.6), core), al); }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
const boltRib = new THREE.InstancedMesh(quadGeo([-1, 0, 1, 0, -1, 1, 1, 1]), ribbonMat, MAXB);
const boltHead = new THREE.InstancedMesh(quadGeo([-1, -1, 1, -1, -1, 1, 1, 1]), headMat, MAXB);
boltHead.instanceMatrix = boltRib.instanceMatrix;
boltRib.setColorAt(0, new THREE.Color()); boltHead.instanceColor = boltRib.instanceColor;
boltRib.frustumCulled = boltHead.frustumCulled = false; boltRib.count = boltHead.count = 0; boltRib.renderOrder = boltHead.renderOrder = 5;
scene.add(boltRib, boltHead);
const BOLT_COL = { player: new THREE.Color(0.25, 1.4, 3.0), crit: new THREE.Color(3.0, 1.9, 0.4), enemy: new THREE.Color(3.2, 0.25, 0.4), buddy: new THREE.Color(0.4, 2.6, 1.6), missile: new THREE.Color(3.4, 1.4, 0.3), remote: new THREE.Color(2.8, 0.7, 3.4) };
const BL = [];
function fireBolt(from, dir, enemy, dmg, speed = 230, o = {}) {
  if (BL.length > MAXB - 2) return;
  const col = o.remote ? BOLT_COL.remote : o.missile ? BOLT_COL.missile : enemy ? BOLT_COL.enemy : o.crit ? BOLT_COL.crit : o.buddy ? BOLT_COL.buddy : BOLT_COL.player;
  BL.push({ p: from.clone(), v: dir.clone().normalize().multiplyScalar(speed), life: o.missile ? 5 : 2.5, enemy, dmg, homing: !!o.homing, missile: !!o.missile, crit: !!o.crit, spd: speed, col, trav: 0, remote: !!o.remote, prac: !!o.prac, owner: o.owner || null, visual: !!o.visual, pv: o.pv });
  emit(from, 1, col, 0, 0.06, o.missile ? 2 : 1.1);
  return BL[BL.length - 1];
}
const missilesM = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.22, 1.2, 4, 10).rotateX(Math.PI / 2), MAT.darkMetal, 40);
missilesM.frustumCulled = false; missilesM.count = 0; scene.add(missilesM);
const _hv = new THREE.Vector3();
function steerBolt(b, dt) {
  let best = null, bd = b.missile ? 220 : 140; const vn = _hv.copy(b.v).normalize();
  for (const d of drones) { if (d.ally > 0) continue; const to = tmpV2.subVectors(d.g.position, b.p); const l = to.length(); if (l < bd && to.dot(vn) / Math.max(l, 1e-3) > (b.missile ? 0.2 : 0.75)) { bd = l; best = d; } }
  if (!best) return;
  const want = tmpV2.subVectors(best.g.position, b.p).normalize().multiplyScalar(b.spd);
  b.v.lerp(want, 1 - Math.exp(-(b.missile ? 6 : 3.5) * dt)).setLength(b.spd);
}
function missileBoom(p) {
  explode(p.clone(), 0.8);
  const dmg = 130 * (1 + 0.4 * up('dmg'));
  for (const d of drones.slice()) { if (d.ally > 0) continue; const l = d.g.position.distanceTo(p); if (l < 14) hitDrone(d, dmg * (1 - l / 20), d.g.position.clone()); }
}
const _o3 = new THREE.Object3D();
function updateBolts(dt) {
  let nb = 0, im = 0;
  for (let i = BL.length - 1; i >= 0; i--) {
    const b = BL[i]; if (b.homing && !b.enemy) steerBolt(b, dt); const prev = tmpV.copy(b.p); b.p.addScaledVector(b.v, dt); b.life -= dt; b.trav += b.spd * dt;
    let dead = b.life <= 0;
    if (!dead && (pointInCols(b.p.x, b.p.y, b.p.z) || b.p.y < 0)) { dead = true; if (b.p.y < 0) b.p.y = 0.05; emit(b.p, 12, b.col, 9, 0.35, 0.9, 7); emit(b.p, 1, b.col, 0, 0.12, 3.2); }
    if (!dead && !b.enemy && !b.remote && MP.players.size) { const hp = mpRemoteHit(prev, b.p); if (hp) { dead = true; emit(b.p, 14, b.col, 10, 0.3, 1, 4); if (b.pv !== undefined) pvpSendHit(hp, b); } }
    if (!dead && !b.enemy && !b.remote) {
      const hr = 1.7 + (b.missile ? 1.2 : 0.4 * up('rail'));
      for (const d of drones) { if (d.ally > 0) continue; if (segDist(prev, b.p, d.g.position) < hr * d.g.scale.x) { dead = true; if (!b.missile) { hitDrone(d, b.dmg, b.p); if (b.crit) emit(b.p, 18, COL.gold, 14, 0.5, 1.6); } break; } }
    }
    if (!dead && b.enemy && DV.domes.length && boltBlocked(b.p)) { dead = true; emit(b.p, 10, COL.cyan, 8, 0.3, 1, 0); }
    if (!dead && (b.enemy || (b.remote && !b.visual && pvpWithId(b.owner))) && !P.dead) {
      const tp = P.mode === 'foot' ? tmpV2.copy(P.pos).setY(P.pos.y + 1) : tmpV2.copy(P.veh.pos);
      const rad = P.mode === 'foot' ? 1.1 : 2.8;
      if (segDist(prev, b.p, tp) < rad) { dead = true; if (b.remote) { MP.lastHitBy = b.owner; MP.lastHitT = U.time.value; if (P.shieldT > 0 && !(AR.prot > 0)) P.shieldT = Math.max(0, P.shieldT - (b.missile ? 2.5 : 0.7)); } hurtPlayer(b.prac ? Math.min(b.dmg, Math.max(0, P.hp - 1)) : b.dmg, b.p); }
    }
    if (dead) { BL.splice(i, 1); if (b.missile) { if (b.remote) explode(b.p.clone(), 0.8); else missileBoom(b.p); } continue; }
    _o3.position.copy(b.p); _o3.lookAt(tmpV2.copy(b.p).add(b.v));
    if (b.missile) {
      _o3.scale.set(1, 1, 1); _o3.updateMatrix(); if (im < 40) missilesM.setMatrixAt(im++, _o3.matrix);
      if (Math.random() < 0.8) emit(tmpV2.copy(b.p).addScaledVector(b.v, -0.012), 1, new THREE.Color(0.5, 0.5, 0.55), 1.5, 0.9, 1.6, -1);
      _o3.position.addScaledVector(b.v, -0.008); _o3.scale.set(2.4, 2.4, Math.min(b.trav, 9)); _o3.updateMatrix();
    } else { const ln = Math.min(b.trav, b.spd * 0.03) * (b.enemy ? 0.8 : 1); _o3.scale.set(b.enemy ? 1.25 : 1, b.enemy ? 1.25 : 1, Math.max(ln, 0.05)); _o3.updateMatrix(); }
    if (nb < MAXB) { boltRib.setMatrixAt(nb, _o3.matrix); boltRib.setColorAt(nb, b.col); nb++; }
  }
  missilesM.count = im; missilesM.instanceMatrix.needsUpdate = true;
  boltRib.count = boltHead.count = nb; boltRib.instanceMatrix.needsUpdate = true; if (boltRib.instanceColor) boltRib.instanceColor.needsUpdate = true;
}
const _sa = new THREE.Vector3(), _sb = new THREE.Vector3();
function segDist(a, b, p) { _sa.subVectors(b, a); const l2 = _sa.lengthSq(); let t = l2 > 0 ? _sb.subVectors(p, a).dot(_sa) / l2 : 0; t = clamp(t, 0, 1); return _sb.copy(a).addScaledVector(_sa, t).distanceTo(p); }

// ================= DRONES =================
function spawnDrone(x, y, z, o = {}) {
  const kind = o.boss ? 'boss' : o.golden ? 'golden' : o.chase ? 'chase' : o.elite ? 'elite' : 'normal';
  const m = makeDroneModel(kind); m.g.position.set(x, y, z);
  const hp = DRONE_KIND[kind].hp;
  const d = { ...m, kind, vel: new THREE.Vector3(), hp, maxHp: hp, fire: mr(1, 2.5), t: Math.random() * 10, mission: !!o.mission, step: o.step || null, orbit: kind === 'boss' ? 55 : mr(22, 40), side: Math.random() < 0.5 ? -1 : 1, hover: kind === 'boss' ? 26 : mr(6, 18), life: o.life || 0, flee: kind === 'golden' || kind === 'chase', wander: Math.random() * TAU };
  drones.push(d); return d;
}
function removeDrone(d) { scene.remove(d.g); d.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); const i = drones.indexOf(d); if (i >= 0) drones.splice(i, 1); }
function hitDrone(d, dmg, p) {
  if (d.hp <= 0) return;
  dmg *= 1 + 0.02 * mst('fire');
  if (d.frozen > 0) dmg *= 2;
  d.hp -= dmg; emit(p, 14, COL.spark, 12, 0.4, 1.2, 8);
  AU.zap(320, 0.06, 0.06, 'square');
  $('cross').classList.add('hit'); setTimeout(() => $('cross').classList.remove('hit'), 90);
  if (d.hp <= 0) {
    const pos = d.g.position.clone();
    explode(pos, d.kind === 'boss' ? 3 : d.kind === 'elite' ? 1.4 : 1);
    if (d.practice) { removeDrone(d); practiceKilled(); return; }
    G.stats.kills++; if (d.kind === 'boss') G.stats.boss++;
    if (d.step) { if (d.step.k === 'kill') d.step.killed++; if (d.step.k === 'chase') d.step.dead = true; }
    if (!d.mission) {
      if (d.kind === 'golden') { G.stats.golden++; earn(500 * (1 + rank() * 0.05) * (1 + 0.25 * up('bounty')) * EVM.bounty, 'Golden drone bounty'); }
      else earn((d.kind === 'elite' ? 90 : 45) * (1 + 0.25 * up('bounty')) * EVM.bounty, 'Rogue drone bounty');
      droneKilledHook(d);
    }
    dropScrap(pos, d.kind === 'boss' ? 14 : d.kind === 'elite' ? 4 : d.kind === 'golden' ? 6 : 1 + Math.floor(Math.random() * 2));
    removeDrone(d);
  }
}
function updateDrones(dt) {
  const decoyOn = P.decoy && P.decoy.t > 0;
  const tgt = decoyOn ? tmpV.copy(P.decoy.pos) : P.mode === 'foot' ? tmpV.copy(P.pos).setY(P.pos.y + 1.2) : tmpV.copy(P.veh.pos);
  for (let i = drones.length - 1; i >= 0; i--) {
    const d = drones[i], p = d.g.position; d.t += dt;
    if (d.frozen > 0) { d.frozen -= dt; d.vel.multiplyScalar(Math.exp(-4 * dt)); p.y = Math.max(3, p.y - 1.5 * dt); if (d.frozen <= 0 && d.ice) d.ice.visible = false; continue; }
    if (d.stun > 0) { d.stun -= dt; d.vel.multiplyScalar(Math.exp(-1.2 * dt)); p.addScaledVector(d.vel, dt); if (p.y < 3) p.y = 3; d.g.rotation.z += dt * 8; for (const r of d.rotors) r.rotation.y += dt * 10; continue; }
    if (d.ally > 0) { allyAI(d, dt); continue; }
    const to = tmpV2.subVectors(tgt, p); const dist = to.length();
    if (!d.mission && d.kind !== 'golden' && dist > 700) { removeDrone(d); continue; }
    if (d.kind === 'golden') { d.life -= dt; if (d.life <= 0) { toast('The golden drone escaped', 'red'); removeDrone(d); continue; } }
    const desired = new THREE.Vector3();
    let maxSp = 60;
    if (d.flee) {
      const away = new THREE.Vector3(p.x - tgt.x, 0, p.z - tgt.z); if (away.lengthSq() < 1) away.set(1, 0, 0); away.normalize();
      d.wander += mr(-1, 1) * dt * 1.5;
      away.x += Math.cos(d.wander) * 0.8; away.z += Math.sin(d.wander) * 0.8; away.normalize();
      desired.set(clamp(p.x + away.x * 80, -HALF, HALF), 0, clamp(p.z + away.z * 80, -HALF, HALF));
      desired.y = Math.max(70 + Math.sin(d.t * 0.5) * 30, topAt(desired.x, desired.z) + 25);
      maxSp = d.kind === 'golden' ? 30 : 36;
      if (dist > 160) maxSp *= 0.55;
    } else {
      const aggro0 = dist < 260 && !P.dead && !cloaked();
      if (aggro0) {
        const ang = Math.atan2(p.z - tgt.z, p.x - tgt.x) + d.side * dt;
        desired.set(tgt.x + Math.cos(ang) * d.orbit, tgt.y + d.hover + Math.sin(d.t * 1.3) * 3, tgt.z + Math.sin(ang) * d.orbit);
      } else if (d.mission && d.step && d.step.p) desired.set(d.step.p.x + Math.sin(d.t * 0.4) * 30, Math.max(40, p.y), d.step.p.z + Math.cos(d.t * 0.4) * 30);
      else desired.set(p.x + Math.sin(d.t * 0.3) * 10, Math.max(p.y, 30), p.z + Math.cos(d.t * 0.3) * 10);
    }
    const acc = desired.sub(p).clampLength(0, 40).multiplyScalar(d.flee ? 2.2 : 1.4);
    d.vel.addScaledVector(acc, dt); d.vel.multiplyScalar(Math.exp(-1.6 * dt)); if (d.vel.length() > maxSp) d.vel.setLength(maxSp);
    p.addScaledVector(d.vel, dt);
    if (pointInCols(p.x, p.y, p.z, 1.5 * d.g.scale.x)) { p.y += 30 * dt; d.vel.y = Math.max(d.vel.y, 8); }
    if (p.y < 3) p.y = 3;
    d.g.lookAt(tgt.x, p.y, tgt.z);
    for (const r of d.rotors) r.rotation.y += dt * 40;
    d.ring.rotation.z = Math.sin(d.t * 3) * 0.2;
    if (!d.flee && dist < 260 && !P.dead && !cloaked()) {
      d.fire -= dt;
      if (d.fire <= 0) {
        const boss = d.kind === 'boss';
        d.fire = boss ? 1.2 : mr(1.0, 2.2) * (d.kind === 'elite' ? 0.6 : 1);
        const lead = decoyOn ? _hv.set(0, 0, 0) : P.mode === 'foot' ? P.vel : P.veh.vel;
        const n = boss ? 5 : 1;
        for (let k = 0; k < n; k++) {
          const aimAt = tmpV2.copy(tgt).addScaledVector(lead, dist / 140 * 0.6).add(new THREE.Vector3(mr(-2, 2) + (k - 2) * (boss ? 2.5 : 0), mr(-1.5, 1.5), mr(-2, 2)));
          fireBolt(p.clone(), aimAt.sub(p), true, (boss ? 10 : d.kind === 'elite' ? 10 : 8) * (d.practice ? 0.4 : 1), boss ? 120 : 140, { prac: !!d.practice });
        }
        AU.zap(boss ? 300 : 620, 0.1, 0.05 * clamp(1 - dist / 260, 0, 1), 'sawtooth');
      }
    }
  }
}

function hurtPlayer(dmg, from) {
  if (P.dead) return;
  if (P.shieldT > 0) { emit(from, 12, COL.cyan, 10, 0.4, 1.4); AU.zap(1400, 0.05, 0.05, 'sine'); return; }
  if (mission && mission.noDamage) failMission('You took damage on a no-damage contract');
  P.hp -= dmg; P.lastHurt = U.time.value; camS.shake = Math.max(camS.shake, 0.35); hurtFx = 1;
  AU.noise(0.15, 0.25, 2000, 'bandpass');
  if (P.hp <= 0) killPlayer();
}
let hurtFx = 0;
function killPlayer() {
  P.dead = true; P.hp = 0; $('dead').classList.remove('hidden'); mpOnDeath();
  if (P.mode !== 'foot') exitVehicle(true);
  explode(P.pos.clone().setY(P.pos.y + 1), 0.6);
  const lost = Math.floor(G.credits * (up('insure') ? 0.02 : 0.1)); G.credits -= lost;
  if (mission) failMission('You were knocked out.');
  setTimeout(() => {
    P.dead = false; P.hp = maxHp(); P.pos.copy(respawnPoint()); P.vel.set(0, 0, 0); P.fuel = maxFuel(); $('dead').classList.add('hidden');
    for (const d of drones.slice()) if (!d.mission) removeDrone(d);
    toast(`Rebooted · medical fee ${lost} CR`, 'red'); saveGame();
  }, 2600);
}

// ================= ENTER / EXIT =================
function nearestVehicle(maxD = 5.5) { let best = null, bd = maxD; for (const v of vehicles) { const d = v.pos.distanceTo(P.pos); if (d < bd + (v.kind === 'jet' ? 2 : 0)) { bd = d; best = v; } } return best; }
function enterVehicle(v) {
  P.mode = v.kind; P.veh = v; PM.g.visible = false; P.grapple = null; grappleLine.visible = false;
  camS.yaw = v.yaw; camS.pitch = v.kind === 'jet' ? -0.05 : -0.12; v.speed = v.vel.length() * Math.sign(v.speed || 1);
  AU.chime(500, 750);
}
function exitVehicle(force = false) {
  const v = P.veh; if (!v) return;
  if (v.kind === 'car') { const side = tmpV.set(-Math.cos(v.yaw), 0, Math.sin(v.yaw)); P.pos.copy(v.pos).addScaledVector(side, -2.4); P.pos.y = v.pos.y + 0.2; P.vel.set(0, 0, 0); }
  else { P.pos.copy(v.pos).add(tmpV.set(0, -2.2, 0)); P.vel.copy(v.vel).multiplyScalar(0.5); }
  if (v.kind === 'jet' && v.pos.y > 2) v.parkedFloat = true;
  P.mode = 'foot'; P.veh = null; PM.g.visible = true; v.speed = 0; v.vel.multiplyScalar(0.0);
  camS.dist = 6.5;
  if (!force) AU.chime(750, 500);
}

// ================= GRAPPLE / ABILITIES =================
const grappleLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]), new THREE.LineBasicMaterial({ color: new THREE.Color(1.5, 3, 4) }));
grappleLine.frustumCulled = false; grappleLine.visible = false; scene.add(grappleLine);
const empWave = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2, 3.5), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
empWave.visible = false; scene.add(empWave); let empT = 0;
function useShield() { if (P.shieldCd > 0 || P.dead) return; P.shieldT = 4 + up('shield') * 1.5; P.shieldCd = 16 * cdF(); AU.zap(300, 0.5, 0.1, 'sine'); AU.zap(900, 0.6, 0.05, 'sine'); }
function useEMP() {
  if (!up('emp')) { toast('EMP Pulse not owned — buy it in the shop (B)', 'red'); return; }
  if (P.empCd > 0 || P.dead) return; P.empCd = 20 * cdF(); empT = 0.0001; empWave.visible = true;
  const c = P.mode === 'foot' ? P.pos : P.veh.pos; empWave.position.copy(c);
  AU.noise(1.2, 0.5, 3000, 'bandpass'); AU.zap(120, 0.8, 0.2, 'sawtooth');
  for (const d of drones.slice()) if (d.g.position.distanceTo(c) < 70) hitDrone(d, 999, d.g.position.clone());
}
function useChrono() {
  if (!up('chrono')) { toast('Chrono Field not owned — buy it in the shop (B)', 'red'); return; }
  if (P.chronoCd > 0 || P.dead) return; P.chronoT = 6; P.chronoCd = 28 * cdF(); AU.zap(200, 1.2, 0.12, 'sine');
}
function useGrapple() {
  if (P.mode !== 'foot' || P.dead) return;
  if (!up('grapple')) { toast('Magno-Grapple not owned — buy it in the shop (B)', 'red'); return; }
  if (P.grapple) { P.grapple = null; grappleLine.visible = false; return; }
  const o = camera.position, d = camera.getWorldDirection(tmpV);
  const t = rayCols(o, d, 220);
  if (t < 219 && t > 3) { P.grapple = o.clone().addScaledVector(d, t); grappleLine.visible = true; AU.zap(1800, 0.15, 0.08, 'triangle'); P.vel.y = Math.max(P.vel.y, 4); }
  else toast('No anchor in range (220 m)', 'red');
}

// ================= UPDATE: PLAYER =================
function updateFoot(dt) {
  const fw = tmpV.set(Math.sin(camS.yaw), 0, Math.cos(camS.yaw)), rt = tmpV2.set(-Math.cos(camS.yaw), 0, Math.sin(camS.yaw));
  const mvx = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), mvz = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const md = new THREE.Vector3().addScaledVector(fw, mvx).addScaledVector(rt, mvz); const moving = md.lengthSq() > 0; if (moving) md.normalize();
  const sprint = keys.ShiftLeft || keys.ShiftRight;
  const spd = (P.onGround ? (sprint ? 12 : 6.2) : (sprint ? 14 : 9)) * (1 + 0.2 * up('boots')) * devSpd();
  const k = P.onGround ? 12 : 2.6;
  if (!P.grapple) { P.vel.x = damp(P.vel.x, md.x * spd, k, dt); P.vel.z = damp(P.vel.z, md.z * spd, k, dt); }
  let thrusting = false;
  if (keys.Space) {
    P.spaceT += dt;
    if (P.onGround && P.spaceT < 0.15) { P.vel.y = 9.5 * (1 + 0.15 * up('spring')); P.onGround = false; AU.noise(0.12, 0.08, 600); }
    else if (!P.onGround && P.fuel > 0 && (P.spaceT > 0.18 || P.vel.y < 0)) {
      const power = 34 + up('thrust') * 5;
      P.vel.y = Math.min(P.vel.y + power * dt, 13 + up('thrust') * 2.5); P.fuel -= dt; thrusting = true;
      if (Math.random() < 0.6) emit(tmpV2.copy(P.pos).add(new THREE.Vector3(Math.sin(P.yaw) * -0.35, 0.6, Math.cos(P.yaw) * -0.35)), 1, COL.cyan, 6, 0.35, 0.9, -8);
    }
  } else P.spaceT = 0;
  if (P.grapple) {
    const to = tmpV2.subVectors(P.grapple, P.pos); const d = to.length();
    P.vel.addScaledVector(to.normalize(), 62 * dt); P.vel.multiplyScalar(Math.exp(-0.9 * dt)); P.vel.y += 10 * dt;
    if (d < 3.5) { P.grapple = null; grappleLine.visible = false; P.vel.y += 6; }
    else { const a = grappleLine.geometry.attributes.position; a.setXYZ(0, P.pos.x, P.pos.y + 1.3, P.pos.z); a.setXYZ(1, P.grapple.x, P.grapple.y, P.grapple.z); a.needsUpdate = true; }
  }
  P.vel.y -= 24 * gravMul() * dt;
  P.gliding = false;
  if (up('glide') && !P.onGround && keys.Space && P.fuel <= 0.05 && P.vel.y < -2 && !P.grapple) { P.gliding = true; P.vel.y = Math.max(P.vel.y, -3.2); P.vel.x = damp(P.vel.x, Math.sin(camS.yaw) * 22, 1.5, dt); P.vel.z = damp(P.vel.z, Math.cos(camS.yaw) * 22, 1.5, dt); }
  if (P.onGround && !thrusting) P.fuel = Math.min(maxFuel(), P.fuel + dt * 1.6 * (1 + 0.5 * up('regen')));
  else if (!thrusting && !keys.Space && up('regen')) P.fuel = Math.min(maxFuel(), P.fuel + dt * 0.2 * up('regen'));
  P.pos.addScaledVector(P.vel, dt);
  const r = collide(P.pos, P.vel, 0.42, 1.8); P.onGround = r.grounded; keepOnLand(P.pos, P.vel);
  if (P.pos.y < -1) { P.pos.copy(spawnPoint()); P.vel.set(0, 0, 0); toast('Fished out of the bay by a rescue drone', ''); }
  checkDevices(P.pos, P.vel, false);
  // facing + anim
  const aiming = mouseDown || P.aimT > 0;
  if (aiming) P.yaw = dampAng(P.yaw, camS.yaw, 20, dt); else if (moving) P.yaw = dampAng(P.yaw, Math.atan2(md.x, md.z), 10, dt);
  const hs = Math.hypot(P.vel.x, P.vel.z);
  P.phase += dt * hs * 1.5; const sw = P.onGround ? Math.sin(P.phase) * clamp(hs / 6, 0, 1.2) * 0.75 : 0.35;
  PM.legL.rotation.x = sw; PM.legR.rotation.x = P.onGround ? -sw : -0.2; PM.armL.rotation.x = -sw * 0.8;
  PM.armR.rotation.x = aiming ? -Math.PI / 2 - camS.pitch : sw * 0.8;
  PM.g.position.copy(P.pos); PM.g.rotation.y = P.yaw;
  for (const f of PM.flames) { f.visible = thrusting; f.scale.y = 0.7 + Math.random() * 0.6; }
  AU.set(AU.jetG?.g, thrusting ? 0.25 : 0, 0.05);
  P.aimT = Math.max(0, P.aimT - dt);
}

function updateCar(v, dt) {
  const thr = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), steer = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
  const hb = keys.Space, boost = keys.ShiftLeft || keys.ShiftRight;
  const maxSp = (50 + up('turbo') * 8) * (boost ? 1.35 + 0.1 * up('nitro') : 1) * devSpd();
  if (thr > 0) v.speed += (v.speed < 0 ? 45 : (boost ? 30 + 8 * up('nitro') : 22) * devSpd()) * dt;
  else if (thr < 0) v.speed -= (v.speed > 0 ? 45 : 14) * dt;
  else v.speed *= Math.exp(-0.6 * dt);
  v.speed = clamp(v.speed, -18, maxSp);
  if (hb) v.speed *= Math.exp(-1.2 * dt);
  v.steer = damp(v.steer, steer, 8, dt);
  const sf = clamp(v.speed / 10, -1, 1) * (1.5 - clamp(Math.abs(v.speed) / maxSp, 0, 1) * 0.75) * (hb ? 1.6 : 1) * (1 + 0.1 * up('grip'));
  const yawRate = v.steer * sf; v.yaw += yawRate * dt;
  const hx = Math.sin(v.yaw), hz = Math.cos(v.yaw); const grip = hb ? 1.6 : 7.5 * (1 + 0.2 * up('grip'));
  v.vel.x = damp(v.vel.x, hx * v.speed, grip, dt); v.vel.z = damp(v.vel.z, hz * v.speed, grip, dt);
  v.vel.y -= 24 * gravMul() * dt;
  const before = Math.hypot(v.vel.x, v.vel.z);
  v.pos.addScaledVector(v.vel, dt);
  const r = collide(v.pos, v.vel, 1.6, 1.4); keepOnLand(v.pos, v.vel); v.grounded = r.grounded || v.pos.y <= 0.02;
  if (r.hit) { const after = Math.hypot(v.vel.x, v.vel.z); const loss = before - after; if (loss > 8) { camS.shake = Math.max(camS.shake, clamp(loss / 40, 0, 0.8)); emit(v.pos.clone().setY(v.pos.y + 0.8), 20, COL.spark, 12, 0.5, 1.2, 10); AU.noise(0.3, clamp(loss / 50, 0.05, 0.5), 900); if (loss > 12 && mission && mission.noCrash) failMission('Vehicle crashed'); } v.speed = Math.sign(v.speed) * after * 0.9; }
  // traffic bumps
  if (v.pos.y < 3) for (let k = 0; k < carBody.count; k++) { const dx = TC.x[k] - v.pos.x, dz = TC.z[k] - v.pos.z; if (dx * dx + dz * dz < 9) { const d = Math.hypot(dx, dz) || 1; v.pos.x -= dx / d * (3 - d); v.pos.z -= dz / d * (3 - d); if (Math.abs(v.speed) > 10) { emit(v.pos.clone().setY(1), 12, COL.spark, 10, 0.4, 1.2, 10); AU.noise(0.2, 0.2, 1000); camS.shake = 0.3; if (mission && mission.noCrash) failMission('Hit traffic'); } v.speed *= 0.6; } }
  if (hb && Math.abs(v.speed) > 15 && v.pos.y < 0.5 && Math.random() < 0.5) emit(tmpV.set(v.pos.x - hx * 2, 0.3, v.pos.z - hz * 2), 1, new THREE.Color(0.5, 0.5, 0.55), 2, 1.2, 3, -0.5);
  checkDevices(v.pos, v.vel, true);
  v.m.g.position.copy(v.pos); v.m.g.rotation.y = v.yaw;
  v.m.body.rotation.z = damp(v.m.body.rotation.z, -yawRate * Math.abs(v.speed) * 0.006, 6, dt);
  v.m.body.rotation.x = damp(v.m.body.rotation.x, -thr * 0.025, 4, dt);
  for (let k = 0; k < 4; k++) { const w = v.m.wheels[k]; w.children[0].rotation.x += v.speed * dt / 0.42; if (k < 2) w.rotation.y = v.steer * 0.45; }
  if (AU.eng) { const f = 50 + Math.abs(v.speed) * 4.2; AU.eng.o.frequency.setTargetAtTime(f, AU.ctx.currentTime, 0.05); AU.eng.o2.frequency.setTargetAtTime(f * 1.5, AU.ctx.currentTime, 0.05); AU.eng.lp.frequency.setTargetAtTime(300 + Math.abs(v.speed) * 30, AU.ctx.currentTime, 0.05); }
  AU.set(AU.engG, 0.06 + Math.abs(thr) * 0.06, 0.1);
}

function updateJet(v, dt) {
  const boost = keys.ShiftLeft || keys.ShiftRight;
  v.yaw = dampAng(v.yaw, camS.yaw, 6, dt); v.pitch = damp(v.pitch, clamp(camS.pitch + 0.08, -0.9, 0.9), 6, dt);
  const fwd = tmpV.set(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch));
  const right = tmpV2.set(-Math.cos(v.yaw), 0, Math.sin(v.yaw));
  const thr = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), str = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const lift = (keys.Space ? 1 : 0) - ((keys.ControlLeft || keys.KeyC) ? 1 : 0);
  const accel = (thr > 0 ? (boost ? 95 + up('after') * 15 : 48) * devSpd() : thr < 0 ? -40 : 0);
  v.vel.addScaledVector(fwd, accel * dt).addScaledVector(right, str * 28 * dt); v.vel.y += lift * 30 * dt;
  v.vel.multiplyScalar(Math.exp(-(thr === 0 ? 1.1 : 0.55) * dt));
  const maxSp = ((boost ? 175 : 100) + up('after') * 18) * devSpd(); const sp = v.vel.length(); if (sp > maxSp) v.vel.multiplyScalar(maxSp / sp);
  const before = v.vel.length();
  v.pos.addScaledVector(v.vel, dt);
  const feet = tmpV.copy(v.pos); feet.y -= 1.0;
  const r = collide(feet, v.vel, 2.6, 2.0); v.pos.copy(feet).y += 1.0;
  if (v.pos.y > 1800) { v.pos.y = 1800; v.vel.y = Math.min(0, v.vel.y); }
  const lim = LAND + 1400; v.pos.x = clamp(v.pos.x, -lim, lim); v.pos.z = clamp(v.pos.z, -lim, lim);
  if (r.hit && before > 28) { const dmg = (before - 20) * 0.5 * (1 - 0.3 * up('jetarmor')); hurtPlayer(dmg, v.pos); v.vel.multiplyScalar(-0.35); camS.shake = 0.8; emit(v.pos.clone(), 40, COL.spark, 16, 0.6, 1.6, 10); AU.noise(0.5, 0.45, 700); }
  if (pointInCols(v.pos.x, v.pos.y, v.pos.z, 3) && spire && Math.hypot(v.pos.x - spire.x, v.pos.z - spire.z) < 2) v.pos.y += 5;
  v.m.g.position.copy(v.pos); v.m.g.rotation.order = 'YXZ'; v.m.g.rotation.y = v.yaw; v.m.g.rotation.x = -v.pitch;
  const yr = angDiff(v.yaw, camS.yaw);
  v.roll = damp(v.roll, -str * 0.35 - yr * 1.2, 5, dt); v.m.g.rotation.z = v.roll;
  for (const f of v.m.flames) { const s = thr > 0 ? (boost ? 1.6 : 1) : 0.25; f.scale.set(1, 1, s * (0.85 + Math.random() * 0.3)); }
  if (AU.eng) { const f = 90 + v.vel.length() * 3; AU.eng.o.frequency.setTargetAtTime(f, AU.ctx.currentTime, 0.05); AU.eng.o2.frequency.setTargetAtTime(f * 2.01, AU.ctx.currentTime, 0.05); AU.eng.lp.frequency.setTargetAtTime(600 + v.vel.length() * 20, AU.ctx.currentTime, 0.05); }
  AU.set(AU.engG, 0.07, 0.1); AU.set(AU.jetG?.g, 0.08 + (thr > 0 ? 0.12 : 0) + (boost ? 0.1 : 0), 0.1);
}

function updateIdleVehicles(dt) {
  for (const v of vehicles) {
    if (v === P.veh) continue;
    if (v.kind === 'car') {
      if (v.vel.lengthSq() > 0.01 || v.pos.y > 0.01) { v.vel.y -= 24 * dt; v.vel.x *= Math.exp(-3 * dt); v.vel.z *= Math.exp(-3 * dt); v.pos.addScaledVector(v.vel, dt); collide(v.pos, v.vel, 1.6, 1.4); keepOnLand(v.pos, v.vel); }
      v.m.g.position.copy(v.pos); v.m.g.rotation.y = v.yaw;
    } else {
      v.vel.multiplyScalar(Math.exp(-2 * dt)); v.pos.addScaledVector(v.vel, dt);
      const t = U.time.value; v.m.g.position.copy(v.pos); v.m.g.position.y += Math.sin(t * 2 + v.yaw) * 0.12; v.m.g.rotation.set(0, v.yaw, 0);
      for (const f of v.m.flames) f.scale.set(1, 1, 0.15);
    }
  }
}

// ================= DEVICES: LIFTS & GATES =================
function checkDevices(pos, vel, isCar) {
  P.liftCd -= 1 / 60; P.gateCd = Math.max(0, P.gateCd - 1 / 60);
  if (pos.y < 4) for (const l of lifts) {
    const dx = pos.x - l.x, dz = pos.z - l.z;
    if (dx * dx + dz * dz < l.r * l.r && P.liftCd <= 0) { vel.y = isCar ? 42 : 56; P.liftCd = 0.6; AU.zap(180, 0.7, 0.12, 'sine'); AU.noise(0.8, 0.15, 3000, 'highpass'); emit(pos.clone().setY(1), 30, COL.cyan, 8, 1, 1.5, -10, 0.2); if (!isCar) P.fuel = maxFuel(); }
  }
  if (P.gateCd <= 0) for (let k = 0; k < gateObjs.length; k++) {
    const g = gateObjs[k]; const dx = pos.x - g.x, dz = pos.z - g.z;
    if (Math.abs(dx) < 6 && Math.abs(dz) < 2.2 && pos.y < 15) {
      const nx = gateObjs[(k + 1) % gateObjs.length];
      const dirSign = (isCar ? Math.cos(P.veh.yaw) : vel.z) >= 0 ? 1 : -1;
      pos.set(nx.x, pos.y, nx.z + dirSign * 6); P.gateCd = 2.5;
      AU.zap(90, 1, 0.2, 'sine'); AU.chime(1200, 1800); emit(pos.clone().setY(3), 80, COL.cyan, 20, 0.9, 2, 0); camS.fovKick = 25;
      toast(`Teleported · ${gateName(nx)}`, '');
      break;
    }
  }
}
function gateName(g) { const c = N / 2; const i = Math.round((g.x + HALF - B / 2) / B), j = Math.round((g.z + HALF - B / 2) / B); if (i === c - 1 && j === c) return 'CENTRAL NEXUS'; if (j < 3) return 'NORTH GATE'; if (j > N - 4) return 'SOUTH GATE'; if (i < 3) return 'WEST GATE'; return 'EAST GATE'; }
