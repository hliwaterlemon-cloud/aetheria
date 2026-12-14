import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ================= INPUT LAYER (runs before every other key handler) =================
// 1) key remapping: physical key -> the key the game expects   2) keyGate: features still locked for new players
// remember whether this browser had any AETHERIA progress before this visit (new-player detection)
const FIRST_VISIT = (() => { try { return !localStorage.getItem('aeth_save'); } catch (e) { return false; } })();
const KEYMAP = { phys: {} };
let keyGate = null;
let keyRebinding = () => false;
function inputLayer(e) {
  if (e.__aeth || keyRebinding()) return;
  const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  const L = KEYMAP.phys[e.code];
  if (L && L !== e.code) {
    e.stopImmediatePropagation(); e.preventDefault();
    const ev = new KeyboardEvent(e.type, { code: L, key: e.key, bubbles: true, cancelable: true, repeat: e.repeat, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey });
    ev.__aeth = true; (t || window).dispatchEvent(ev); return;
  }
}
addEventListener('keydown', inputLayer, true); addEventListener('keyup', inputLayer, true);
addEventListener('keydown', (e) => { if (keyGate && !(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) && keyGate(e)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

// ================= UTILITIES =================
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
let _seed = 1;
const srand = (s) => { _seed = s % 2147483647; if (_seed <= 0) _seed += 2147483646; };
const rnd = () => (_seed = (_seed * 16807) % 2147483647, (_seed - 1) / 2147483646);
const rr = (a, b) => a + (b - a) * rnd();
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const mr = (a, b) => a + (b - a) * Math.random();
const mpick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function loadJSON(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

// ================= SETTINGS =================
const PRESETS = {
  potato: { label: 'POTATO',      scale: 0.5,  shadow: 0,    bloom: false, water: false, rain: 1200, cars: 160,  fly: 80,   peds: 220,  msaa: 0, oct: 2, far: 1800 },
  low:    { label: 'LOW',         scale: 0.75, shadow: 0,    bloom: true, water: false, rain: 5000,  cars: 500,  fly: 250,  peds: 500,  msaa: 0, oct: 3, far: 2600 },
  medium: { label: 'MEDIUM',      scale: 1.0,  shadow: 2048, bloom: true, water: false, rain: 12000, cars: 1000, fly: 500,  peds: 1500, msaa: 0, oct: 4, far: 4000 },
  high:   { label: 'HIGH',        scale: 1.0,  shadow: 4096, bloom: true, water: true,  rain: 25000, cars: 1800, fly: 1000, peds: 3000, msaa: 4, oct: 5, far: 6000 },
  ultra:  { label: 'ULTRA',       scale: 1.5,  shadow: 4096, bloom: true, water: true,  rain: 45000, cars: 3000, fly: 1800, peds: 5000, msaa: 4, oct: 6, far: 8000 },
  melter: { label: '5090 MELTER', scale: 2.0,  shadow: 8192, bloom: true, water: true,  rain: 90000, cars: 5000, fly: 3000, peds: 8000, msaa: 8, oct: 8, far: 10000 },
};
const PRESET_NOTES = {
  potato: 'School laptops, Chromebooks, phones and tablets. Half resolution, no glow, light traffic, short view distance.',
  low: 'Integrated graphics / laptops. 0.75x resolution, no shadows.',
  medium: 'Older gaming GPUs. Native resolution, 2K shadows.',
  high: 'Modern gaming GPUs. 4K shadows, real-time water reflections, 4x MSAA.',
  ultra: '1.5x supersampling, dense traffic, 45k rain drops, 6-octave clouds.',
  melter: 'RTX 5090 territory: 2x supersampling (4x the pixels), 8K shadow maps, 8x MSAA, 5000 cars, 3000 sky cars, 8000 people, 90k rain streaks, 8-octave clouds, 10 km view.',
};
const MAXC = { cars: 5000, fly: 3000, peds: 8000, rain: 90000 };
const CITY_SIZES = { normal: 14, large: 20, mega: 28, giga: 40, tera: 50, peta: 70, ultra: 100 };
const S = Object.assign({ preset: 'high', city: 'large', sens: 1, invert: false, vol: 0.6, timeSpeed: 1, weather: 'auto', fps: true, fov: 72 }, loadJSON('aeth_settings', {}));
// First launch: pick a preset that suits this device instead of always starting on HIGH
if (!loadJSON('aeth_settings', null)) {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'), r = gl ? String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase() : 'none';
    const touch = matchMedia('(pointer:coarse)').matches, cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
    let p = 'high';
    if (!gl || /swiftshader|llvmpipe|software|mali|adreno|powervr|apple gpu/.test(r) || touch || mem <= 2 || cores <= 2 || (mem <= 4 && /intel|mesa/.test(r))) p = 'potato';
    else if (/intel|uhd|iris|vega [0-9] |radeon\(tm\) graphics|mesa/.test(r)) p = 'low';
    else if (/gtx (9|10)|rx (4|5)[0-9]0/.test(r)) p = 'medium';
    else if (/rtx (40|50)[89]0|rx 7900|rx 9070/.test(r)) p = 'ultra';
    S.preset = p; S.autoPreset = r.slice(0, 80);
    try { gl && gl.getExtension('WEBGL_lose_context') && gl.getExtension('WEBGL_lose_context').loseContext(); } catch (e) { }
  } catch (e) { }
}
let Q = Object.assign({}, PRESETS.high, PRESETS[S.preset] || {}, S.q || {});
// v2 city sizes: the old 40×40 'ultra' is now 'giga'; 'ultra' is 100×100
if (!S.cityV) { if (S.city === 'ultra') S.city = 'giga'; S.cityV = 2; }
if (!CITY_SIZES[S.city]) S.city = 'large';
function saveSettings() { S.q = Q; saveJSON('aeth_settings', S); }

// ================= RENDERER =================
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('app').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x9fb8cc, 0.00016);
const camera = new THREE.PerspectiveCamera(S.fov, innerWidth / innerHeight, 0.3, Q.far);
scene.add(camera);
const U = { night: { value: 0 }, time: { value: 0 }, wet: { value: 0 } };

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uFlash: { value: 0 }, uHurt: { value: 0 }, uChrono: { value: 0 }, uVig: { value: 0.32 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uFlash,uHurt,uChrono,uVig; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    vec2 c = vUv-0.5; float r2 = dot(c,c);
    float ca = 0.0035 + 0.01*uChrono;
    vec3 col;
    col.r = texture2D(tDiffuse, vUv + c*ca).r;
    col.g = texture2D(tDiffuse, vUv).g;
    col.b = texture2D(tDiffuse, vUv - c*ca).b;
    float l = dot(col, vec3(0.2126,0.7152,0.0722));
    col = mix(col, col*vec3(0.94,1.02,1.09), 0.35*(1.0-smoothstep(0.0,0.5,l)));
    col = mix(col, col*vec3(1.06,1.0,0.94), 0.25*smoothstep(0.6,2.0,l));
    col = mix(col, vec3(l)*vec3(0.7,0.95,1.25), uChrono*0.55);
    col += uFlash*vec3(0.75,0.82,1.0);
    col *= 1.0 - uVig*r2*1.6;
    col = mix(col, col*vec3(1.6,0.3,0.35), uHurt*smoothstep(0.05,0.35,r2));
    col += (h(vUv*1000.0+uTime)-0.5)*0.012;
    gl_FragColor = vec4(max(col,0.0),1.0);
  }`,
};
let composer, bloomPass, gradePass;
function pixelRatio() { return Math.min(4, (window.devicePixelRatio || 1) * Q.scale); }
function buildComposer() {
  if (composer) { composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); }
  const pr = pixelRatio();
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
  const rt = new THREE.WebGLRenderTarget(Math.floor(innerWidth * pr), Math.floor(innerHeight * pr), { type: THREE.HalfFloatType, samples: Math.min(Q.msaa | 0, renderer.capabilities.maxSamples || 4) });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.6, 0.88);
  bloomPass.enabled = !!Q.bloom;
  composer.addPass(bloomPass);
  gradePass = new ShaderPass(GradeShader);
  composer.addPass(gradePass);
  composer.addPass(new OutputPass());
}
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); if (composer) composer.setSize(innerWidth, innerHeight);
});

// ================= SHADER CHUNKS =================
const GLSL_NOISE = `
float h21(vec2 p){ p=fract(p*vec2(233.34,851.73)); p+=dot(p,p+23.45); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=h21(i), b=h21(i+vec2(1.0,0.0)), c=h21(i+vec2(0.0,1.0)), d=h21(i+vec2(1.0,1.0));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm2(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*vnoise(p); p=p*2.03+vec2(3.1,1.7); a*=0.5; } return v; }
`;
const VERT_WORLD = `#include <begin_vertex>
  vec4 aWP = vec4(transformed, 1.0); vec3 aWN = objectNormal;
  #ifdef USE_INSTANCING
    aWP = instanceMatrix * aWP; aWN = mat3(instanceMatrix) * aWN;
    vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
  #else
    vSeed = 0.37;
  #endif
  vWP = (modelMatrix * aWP).xyz; vWN = normalize(mat3(modelMatrix) * aWN);`;

function facadeMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.25 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = U.night; sh.uniforms.uTime = U.time; sh.uniforms.uWet = U.wet;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vSeed;')
      .replace('#include <begin_vertex>', VERT_WORLD);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight; uniform float uTime; uniform float uWet;
        varying vec3 vWP; varying vec3 vWN; varying float vSeed;
        ${GLSL_NOISE}
        float gWin=0.0, gRnd=0.0, gBand=0.0, gBase=0.0, gFy=0.5, gAA=0.0, gGreen=0.0;
        vec3 gIntC=vec3(0.0), gIntE=vec3(0.0); float gIntV=1.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 wn = normalize(vWN);
          float vert = 1.0 - smoothstep(0.3, 0.6, abs(wn.y));
          vec2 tg = normalize(vec2(-wn.z, wn.x) + 1e-5);
          float u = dot(vWP.xz, tg);
          float fh = 3.6 + floor(vSeed*3.0)*0.45;
          float ww = 1.5 + fract(vSeed*13.7)*2.3;
          vec2 cell = floor(vec2(u/ww, vWP.y/fh));
          vec2 f = fract(vec2(u/ww, vWP.y/fh));
          float st = fract(vSeed*7.31);
          float mx = smoothstep(0.05,0.1,f.x)*(1.0-smoothstep(0.9,0.95,f.x));
          float my = smoothstep(0.15,0.22,f.y)*(1.0-smoothstep(0.92,0.97,f.y));
          float win = mx*my;
          if (st > 0.72) win = my;
          else if (st < 0.3) win = smoothstep(0.01,0.04,f.x)*(1.0-smoothstep(0.96,0.99,f.x))*smoothstep(0.03,0.07,f.y);
          win *= vert;
          float lobby = 1.0 - step(5.5, vWP.y);
          win = max(win, lobby*vert*0.92);
          float fwp = max(fwidth(u/ww), fwidth(vWP.y/fh));
          float aa = smoothstep(0.18, 0.7, fwp);
          float avgW = st > 0.72 ? 0.72 : (st < 0.3 ? 0.9 : 0.6);
          win = mix(win, avgW*vert, aa);
          gRnd = mix(h21(cell + vSeed*137.0), 0.5 + 0.12*(h21(floor(vWP.xz/40.0)+vSeed)-0.5), aa*0.85);
          // ---- interior mapping: a 3D room behind every window ----
          {
            vec3 n3 = normalize(vec3(wn.x, 0.0, wn.z) + 1e-5);
            vec3 t3 = vec3(tg.x, 0.0, tg.y);
            vec3 V = normalize(vWP - cameraPosition);
            vec3 d = vec3(dot(V, t3), V.y, max(dot(V, -n3), 0.06)) + vec3(1e-5);
            float dep = fh * (1.5 + fract(vSeed*5.3)*0.9);
            vec3 o = vec3(f.x*ww, f.y*fh, 0.0);
            vec3 bx = vec3(ww, fh, dep);
            vec3 inv = 1.0 / d;
            vec3 tA = -o * inv, tB = (bx - o) * inv;
            vec3 tM = max(tA, tB);
            float t = min(min(tM.x, tM.y), tM.z);
            vec3 hp = o + d * t;
            float isB = step(tM.z, t + 1e-3), isY = step(tM.y, t + 1e-3) * (1.0 - isB), isS = (1.0 - isB) * (1.0 - isY);
            float isF = isY * step(d.y, 0.0), isC = isY * (1.0 - step(d.y, 0.0));
            vec2 rc = vec2(floor(cell.x * 0.5), cell.y);
            float rs = h21(rc + vSeed*91.0), rs2 = h21(rc*1.7 + vSeed*13.0), rs3 = h21(rc*2.9 + vSeed*7.0);
            vec3 wallC = mix(vec3(0.86,0.83,0.78), vec3(0.66,0.76,0.84), step(0.5, rs)) * (0.78 + 0.28*rs2);
            wallC = mix(wallC, vec3(0.62,0.5,0.42), step(0.84, rs2));
            wallC = mix(wallC, vec3(0.5,0.78,0.62), step(0.93, rs3));
            vec3 floorC = mix(vec3(0.36,0.24,0.15), vec3(0.2,0.21,0.24), step(0.45, rs2));
            floorC *= 0.82 + 0.18*step(0.5, fract(hp.x*0.9 + floor(hp.z*0.6)*0.5));
            vec3 ceilC = vec3(0.88, 0.88, 0.86);
            float lamp = step(abs(hp.x/ww - 0.5), 0.2) * step(abs(hp.z/dep - 0.42), 0.14);
            vec2 bw = vec2(hp.x/ww, hp.y/fh);
            vec3 back = wallC * 0.9;
            vec3 emB = vec3(0.0);
            float kind = floor(rs3 * 4.0);
            if (kind < 1.0) {        // office: desk + glowing monitor
              float desk = step(0.24, bw.y) * step(bw.y, 0.3) * step(0.12, bw.x) * step(bw.x, 0.88);
              float legs = step(bw.y, 0.24) * (step(abs(bw.x - 0.16), 0.02) + step(abs(bw.x - 0.84), 0.02));
              float mon = step(0.31, bw.y) * step(bw.y, 0.46) * step(0.38, bw.x) * step(bw.x, 0.62);
              back = mix(back, vec3(0.2,0.16,0.12), clamp(desk + legs, 0.0, 1.0));
              back = mix(back, vec3(0.05,0.07,0.1), mon);
              emB += mon * vec3(0.25, 0.55, 1.0) * 1.4;
            } else if (kind < 2.0) { // living room: sofa + painting
              float sofa = step(bw.y, 0.22) * step(0.18, bw.x) * step(bw.x, 0.82);
              float pnt = step(0.48, bw.y) * step(bw.y, 0.74) * step(0.34, bw.x) * step(bw.x, 0.66);
              vec3 fab = mix(vec3(0.55,0.2,0.18), vec3(0.18,0.3,0.5), step(0.5, rs));
              back = mix(back, fab, sofa);
              back = mix(back, mix(vec3(0.9,0.6,0.3), vec3(0.3,0.6,0.8), fract(bw.x*3.0 + rs)), pnt);
            } else if (kind < 3.0) { // bookshelf
              float sh = step(0.08, bw.x) * step(bw.x, 0.45) * step(bw.y, 0.86);
              float books = step(0.25, fract(bw.y * 6.0)) * step(0.15, fract(bw.x * 22.0 + rs));
              vec3 bc2 = mix(vec3(0.6,0.25,0.2), vec3(0.2,0.35,0.55), fract(floor(bw.x*22.0)*0.37 + rs2));
              back = mix(back, mix(vec3(0.25,0.17,0.1), bc2, books), sh);
            } else {                 // plant + lamp
              float pot = step(bw.y, 0.18) * step(abs(bw.x - 0.25), 0.07);
              float leaf = step(length((bw - vec2(0.25, 0.36)) * vec2(1.0, 1.4)), 0.17);
              back = mix(back, vec3(0.3,0.25,0.22), pot);
              back = mix(back, vec3(0.12,0.32,0.1), leaf * (1.0 - pot));
              float lmp = step(length(bw - vec2(0.72, 0.55)), 0.06);
              emB += lmp * vec3(1.0, 0.75, 0.4) * 2.0;
            }
            vec3 side = wallC * 0.78;
            vec3 ic = back * isB + side * isS + floorC * isF + mix(ceilC, vec3(1.0), lamp) * isC;
            gIntC = ic;
            gIntE = emB * isB + lamp * isC * vec3(1.0, 0.92, 0.8) * 1.6;
            gIntV = (1.0 - 0.45 * (hp.z / dep)) * (1.0 - 0.25 * isF);
            // blinds on some windows
            float blind = step(0.72, rs2) * step(1.0 - 0.6*fract(rs*7.0), f.y) * (0.6 + 0.4*step(0.5, fract(f.y*fh*6.0)));
            gIntV *= 1.0 - 0.7 * blind;
          }
          gWin = win; gFy = f.y; gAA = aa;
          gBand = vert * (1.0 - step(0.035, fract(vWP.y/(fh*9.0) + vSeed)));
          vec3 glass = mix(vec3(0.025,0.07,0.11), vec3(0.09,0.18,0.24), gRnd);
          glass = mix(glass, vec3(0.30,0.24,0.14), step(0.86, fract(vSeed*3.3))*0.7);
          float panel = vnoise(vec2(u, vWP.y)*0.35 + vSeed*50.0);
          float grime = fbm2(vec2(u*0.05, vWP.y*0.02) + vSeed*9.0);
          diffuseColor.rgb *= (0.88 + 0.12*panel) * (0.92 + 0.08*grime);
          diffuseColor.rgb = mix(diffuseColor.rgb, glass, win);
          {
            float greenB = step(0.4, fract(vSeed*17.3));
            float leafN = vnoise(vec2(u, vWP.y)*1.2 + vSeed*31.0);
            float leafN2 = vnoise(vec2(u, vWP.y)*4.5 + 7.0);
            float floorF = fract(vWP.y/(fh*3.0) + vSeed);
            float planter = (1.0 - smoothstep(0.06 + 0.05*leafN, 0.13 + 0.07*leafN, floorF)) * step(7.0, vWP.y);
            float colF = fract(u/(ww*7.0) + vSeed*3.0);
            float wallG = (1.0 - smoothstep(0.12 + 0.07*leafN, 0.2 + 0.08*leafN, colF)) * step(0.55, fract(vSeed*5.7)) * smoothstep(3.0, 10.0, vWP.y) * smoothstep(0.32, 0.45, vnoise(vec2(floor(u/(ww*7.0) + vSeed*3.0)*3.1, vWP.y*0.05)));
            float drape = (1.0 - smoothstep(0.0, 0.5 + leafN*1.5, fract(vWP.y/(fh*3.0) + vSeed)*fh*3.0)) * step(0.5, fract(u*0.7 + leafN)) * step(0.75, fract(vSeed*9.1));
            float gm = clamp(max(max(planter, wallG), drape) * greenB * vert, 0.0, 1.0);
            vec3 leaf = mix(vec3(0.04,0.15,0.035), vec3(0.17,0.36,0.08), leafN2) * (0.65 + 0.5*leafN);
            float flower = step(0.9, leafN2) * step(0.6, leafN);
            leaf = mix(leaf, mix(vec3(0.85,0.4,0.62), vec3(0.95,0.85,0.4), step(0.5, fract(vSeed*13.0))), flower*0.8);
            diffuseColor.rgb = mix(diffuseColor.rgb, leaf, gm);
            win *= 1.0 - gm; gWin = win; gGreen = gm;
          }
          float roof = smoothstep(0.6, 0.9, wn.y);
          vec2 rp = vWP.xz*0.45;
          float solar = mix(step(0.07, fract(rp.x))*step(0.07, fract(rp.y)), 0.86, smoothstep(0.2,0.6,max(fwidth(rp.x),fwidth(rp.y))));
          float greenR = step(0.4, fract(vSeed*17.3));
          vec3 roofC = mix(vec3(0.34,0.36,0.38)*(0.85+0.15*vnoise(vWP.xz*0.7)), vec3(0.03,0.05,0.11), solar*step(0.45,fract(vSeed*5.1)));
          roofC = mix(roofC, mix(vec3(0.1,0.27,0.06), vec3(0.25,0.42,0.12), vnoise(vWP.xz*0.6)), greenR*0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, roofC, roof);
          diffuseColor.rgb *= 1.0 - uWet*0.2*vert;
          gBase = vert*(1.0 - smoothstep(0.0, 16.0, vWP.y));
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.04, gWin);
        roughnessFactor = mix(roughnessFactor, 0.12, uWet*0.75);
        roughnessFactor = mix(roughnessFactor, 0.9, gGreen);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, mix(0.55, 0.9, gAA), gWin) * (1.0 - gGreen);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float litP = 0.1 + 0.22*uNight;
          float lit = step(1.0 - litP, gRnd);
          float aaL = smoothstep(0.18, 0.7, max(fwidth(vWP.y/3.8), fwidth(dot(vWP.xz, normalize(vec2(-vWN.z, vWN.x)+1e-5))/2.5)));
          lit = mix(lit, litP*0.55, aaL);
          vec3 wc = mix(vec3(1.0,0.74,0.46), vec3(0.62,0.86,1.0), step(0.55, fract(gRnd*9.7)));
          wc = mix(wc, vec3(1.0,0.55,0.9), step(0.94, fract(gRnd*31.1)));
          float flick = 0.88 + 0.12*sin(uTime*2.5 + gRnd*60.0);
          float lvl = 0.3 + 0.7*fract(gRnd*13.37);
          float ceilL = mix(0.45 + 0.55*smoothstep(0.35, 0.95, gFy), 0.75, gAA);
          vec3 flatL = lit * wc * uNight * 0.95 * lvl * ceilL * flick + (1.0-lit) * vec3(0.05,0.08,0.12) * uNight;
          // the room behind the glass: lit by its own lamps at night, by daylight in the day
          vec3 roomL = gIntC * gIntV * (lit * wc * uNight * 1.7 * (0.55 + 0.45*lvl) * flick + vec3(0.92,0.96,1.0) * (1.0 - uNight) * 0.24 + 0.015)
                     + gIntE * gIntV * (lit * uNight * flick + 0.15 * (1.0 - uNight) * lit);
          totalEmissiveRadiance += gWin * mix(roomL, flatL, gAA);
          vec3 bc = mix(vec3(0.25,0.95,1.0), vec3(1.0,0.8,0.42), step(0.5, fract(vSeed*4.7)));
          totalEmissiveRadiance += gBand * bc * (0.2 + 1.3*uNight);
          totalEmissiveRadiance += gBase * vec3(0.55,0.82,1.0) * uNight * 0.45;
        }`);
  };
  return m;
}

function glowMaterial(opts = {}) {
  const m = new THREE.MeshBasicMaterial(Object.assign({ color: 0xffffff }, opts));
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = U.night;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= (0.45 + 0.6*uNight);');
  };
  return m;
}

let blockTex = null;
function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNight: U.night, uWet: U.wet, uTime: U.time, uBlocks: { value: blockTex }, uN: { value: N }, uHalf: { value: HALF }, uB: { value: B }, uR: { value: R } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vSeed;')
      .replace('#include <begin_vertex>', VERT_WORLD);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight, uWet, uTime, uN, uHalf, uB, uR; uniform sampler2D uBlocks;
        varying vec3 vWP; varying vec3 vWN; varying float vSeed;
        ${GLSL_NOISE}
        float gR=0.8, gM=0.0; vec3 gE=vec3(0.0);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 p = vWP.xz;
        vec3 col; float rough = 0.85; float met = 0.0; vec3 emi = vec3(0.0);
        float top = step(0.5, vWN.y);
        vec2 q = p + uHalf + uR*0.5;
        float span = uN*uB + uR;
        bool inside = q.x>=0.0 && q.y>=0.0 && q.x<=span && q.y<=span;
        vec2 l = mod(q, uB);
        vec2 bi = floor(q/uB);
        float n1 = fbm2(p*0.3), n2 = vnoise(p*2.7);
        if (!inside) {
          vec2 t = fract(p/4.0);
          float g = step(0.03,t.x)*step(0.03,t.y);
          col = mix(vec3(0.42,0.43,0.44), vec3(0.74,0.73,0.70), g) * (0.9+0.1*n1);
          rough = 0.5;
          float edgeD = min(min(q.x, q.y), min(span-q.x, span-q.y));
          float glowLine = 1.0 - smoothstep(0.0, 0.35, abs(fract(-edgeD/30.0)-0.5)*30.0 - 0.0);
          emi += glowLine * vec3(0.4,0.9,1.0)*(0.1+0.9*uNight);
        } else {
          bool rx = l.x < uR; bool rz = l.y < uR;
          if (rx || rz) {
            vec2 d = abs(l - uR*0.5);
            float dd = (rx && rz) ? min(d.x,d.y) : (rx ? d.x : d.y);
            bool walk = (rx && rz) ? (d.x>8.0 && d.y>8.0) : (dd > 8.0);
            if (walk) {
              vec2 t = fract(p/1.5);
              float g = mix(step(0.05,t.x)*step(0.05,t.y), 0.9, smoothstep(0.08,0.4,fwidth(p.x/1.5)+fwidth(p.y/1.5)));
              col = mix(vec3(0.40,0.41,0.43), vec3(0.66,0.67,0.69), g)*(0.92+0.08*n2);
              rough = 0.55;
              float curb = 1.0 - smoothstep(0.0, 0.22, abs(dd-8.12));
              emi += curb * vec3(0.3,0.9,1.0) * (0.15 + 1.6*uNight);
            } else {
              col = vec3(0.07,0.075,0.085)*(0.75+0.5*n1) + n2*0.012;
              rough = 0.68;
              if (!(rx && rz)) {
                float along = rx ? p.y : p.x;
                float across = rx ? (l.x - uR*0.5) : (l.y - uR*0.5);
                float center = 1.0 - smoothstep(0.07,0.13, abs(abs(across)-0.25));
                float dash = (1.0 - smoothstep(0.07,0.13, abs(abs(across)-4.0))) * step(0.5, fract(along/8.0));
                float edge = 1.0 - smoothstep(0.07,0.13, abs(abs(across)-7.6));
                col = mix(col, vec3(0.85,0.72,0.3), center);
                col = mix(col, vec3(0.85), max(dash, edge));
                emi += center*vec3(1.0,0.7,0.2)*uNight*0.7 + (dash+edge)*vec3(0.35,0.9,1.0)*(0.05+uNight*1.4);
                float otherL = rx ? l.y : l.x;
                float cw = step(uR, otherL)*step(otherL, uR+4.0) + step(uB-4.0, otherL);
                float stripes = step(0.5, fract(across/1.2));
                col = mix(col, vec3(0.86), cw*stripes*step(abs(across),7.6));
              }
            }
          } else {
            float t = texture2D(uBlocks, (bi+0.5)/uN).r;
            vec2 lc = l - (uB+uR)*0.5;
            if (t > 0.1 && t < 0.3) {
              vec3 g1 = vec3(0.09,0.26,0.07), g2 = vec3(0.24,0.42,0.12);
              col = mix(g1, g2, n1) * (0.82+0.3*n2);
              col = mix(col, vec3(0.35,0.42,0.16), smoothstep(0.65,0.8,fbm2(p*0.05)));
              rough = 0.95;
              float path = 1.0 - smoothstep(1.4,1.7, min(abs(lc.x), abs(lc.y)));
              path = max(path, 1.0 - smoothstep(1.4,1.7, abs(length(lc)-18.0)));
              col = mix(col, vec3(0.62,0.6,0.55), path);
              emi += path*vec3(0.5,0.9,1.0)*uNight*0.3;
            } else {
              vec2 t2 = fract(p/3.0);
              float g = mix(step(0.03,t2.x)*step(0.03,t2.y), 0.94, smoothstep(0.05,0.3,fwidth(p.x/3.0)+fwidth(p.y/3.0)));
              col = mix(vec3(0.42,0.42,0.44), vec3(0.64,0.64,0.63), g)*(0.93+0.07*n2);
              rough = 0.32; met = 0.05;
              if (t < 0.1) {
                float e = (uB-uR)*0.5 - max(abs(lc.x), abs(lc.y));
                vec3 lawn = mix(vec3(0.09,0.27,0.06), vec3(0.22,0.4,0.1), n1) * (0.85 + 0.3*n2);
                float fc = h21(floor(p*1.7));
                lawn = mix(lawn, mix(vec3(0.95,0.85,0.35), vec3(0.85,0.42,0.7), step(0.5, h21(floor(p*1.7)+3.0))), step(0.975, fc)*(1.0-smoothstep(0.2,0.6,fwidth(p.x*1.7))));
                float pave = 1.0 - smoothstep(2.4, 2.8, e);
                float walk = 1.0 - smoothstep(1.0, 1.3, min(abs(lc.x), abs(lc.y)));
                pave = max(pave, walk);
                col = mix(lawn, col, pave); rough = mix(0.95, 0.4, pave); met = 0.0;
              }
              if (t > 0.3) {
                float ring = 1.0 - smoothstep(0.0, 0.35, abs(fract(length(lc)/9.0)-0.5)*9.0);
                float spokes = 0.4*(1.0 - smoothstep(0.0, 0.25, abs(fract(atan(lc.y,lc.x)/6.2831*16.0)-0.5)*length(lc)*0.39));
                emi += max(ring, spokes*step(length(lc),36.0)) * vec3(0.4,0.9,1.0)*(0.1+uNight*1.2);
                col = mix(col, vec3(0.78,0.79,0.8), 0.3*step(length(lc),36.0));
              }
            }
          }
          vec2 ri = floor((q - uR*0.5)/uB + 0.5);
          vec2 dc = q - (ri*uB + uR*0.5);
          float a1 = mod(p.y, 25.0) - 12.5;
          float a2 = mod(p.x, 25.0) - 12.5;
          float pool = exp(-((dc.x-9.6)*(dc.x-9.6)+a1*a1)/45.0) + exp(-((dc.x+9.6)*(dc.x+9.6)+a1*a1)/45.0)
                     + exp(-((dc.y-9.6)*(dc.y-9.6)+a2*a2)/45.0) + exp(-((dc.y+9.6)*(dc.y+9.6)+a2*a2)/45.0);
          emi += pool * vec3(1.0,0.86,0.66) * uNight * 0.32;
        }
        float puddle = smoothstep(0.5, 0.58, fbm2(p*0.07+7.0)) * uWet;
        col *= 1.0 - 0.3*uWet - 0.3*puddle;
        rough = mix(rough, 0.03, clamp(uWet*0.6 + puddle, 0.0, 1.0));
        float ripple = puddle * (0.5+0.5*sin(length(fract(p*0.5)-0.5)*40.0 - uTime*8.0));
        col += ripple*0.02;
        col = mix(vec3(0.36,0.37,0.38)*(0.8+0.2*n2), col, top);
        diffuseColor.rgb = col; gR = rough; gM = met; gE = emi*top;
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = gR;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = gM;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gE;');
  };
  return m;
}

// ================= MATERIALS =================
const MAT = {
  facade: facadeMaterial(),
  glow: glowMaterial(),
  glowV: glowMaterial({ vertexColors: true }),
  metal: new THREE.MeshStandardMaterial({ color: 0xdfe6ec, metalness: 0.85, roughness: 0.22 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x2a323c, metalness: 0.7, roughness: 0.35 }),
  paint: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.25 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0, flatShading: true }),
  grass: (() => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }); m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vSeed;').replace('#include <begin_vertex>', VERT_WORLD); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vSeed;\n' + GLSL_NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.7 + 0.55*vnoise(vWP.xz*1.3 + vWP.y*2.0) + 0.15*vnoise(vWP.xz*7.0);'); }; return m; })(),
  bark: new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.9 }),
  cloth: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x0b1622, metalness: 0.95, roughness: 0.05 }),
};

// ================= CITY LAYOUT =================
const B = 100, R = 22, PROM = 90;
let N = 20, HALF = 1000, LAND = 1100;
const rc = (i) => -HALF + i * B;          // road centre line i (0..N)
const bc = (i) => rc(i) + B / 2;          // block interior centre i (0..N-1)
let blockType = [];
let COLS = [], GRID = [], GRID_N = 0, GRID_O = 0, MARK = null, STAMP = 1;
const GRID_C = 40;
const footprints = [], pads = [], lifts = [], gates = [], RINGS = [], TURBS = [], holoList = [], orbSpots = [], groundSpots = [];
const L = {};
const LISTS = ['lawn', 'hedge', 'box', 'cyl', 'taper', 'twist', 'hex', 'lathe', 'spire', 'glowBox', 'glowCyl', 'pad', 'padRing', 'mast', 'pole', 'lamp', 'trunk', 'crown', 'solarStem', 'solarCap', 'liftBase', 'fountain'];
const FACADE = ['#f3f5f6', '#e9eef1', '#dde7eb', '#f6f1e7', '#d4e3e6', '#e9e2d4', '#cddde4', '#eff1f3', '#c7d6dc', '#bfd0d8', '#e6efe9', '#f0e9f2'];
const DARKF = ['#7e93a0', '#5f7684', '#8a8f99', '#4f6170'];
const PODIUM = ['#d9dee2', '#c9d2d8', '#e4e0d6', '#b8c4cc'];
const GLOW = [new THREE.Color(0.35, 2.2, 3.0), new THREE.Color(3.0, 2.1, 0.85), new THREE.Color(2.4, 2.7, 3.0), new THREE.Color(0.7, 3.0, 1.7), new THREE.Color(2.6, 1.0, 2.8)];

function addCol(x0, y0, z0, x1, y1, z1) { COLS.push([x0, y0, z0, x1, y1, z1]); }
function addI(list, x, y, z, sx, sy, sz, r, c) { L[list].push({ x, y, z, sx, sy, sz, r: r || 0, c }); }

function genCity() {
  srand(424242);
  N = CITY_SIZES[S.city] || 20; HALF = N * B / 2; LAND = HALF + R / 2 + PROM;
  for (const k of LISTS) L[k] = [];
  COLS = []; footprints.length = pads.length = lifts.length = gates.length = RINGS.length = TURBS.length = holoList.length = orbSpots.length = groundSpots.length = 0;
  blockType = new Array(N * N).fill(0);
  const c = N / 2;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = rnd(); blockType[j * N + i] = r < 0.13 ? 1 : r < 0.18 ? 2 : 0; }
  const setT = (i, j, t) => { if (i >= 0 && j >= 0 && i < N && j < N) blockType[j * N + i] = t; };
  setT(c, c, 3); setT(c - 1, c - 1, 2); setT(c - 1, c, 2); setT(c, c - 1, 1);
  const gateBlocks = [[c - 1, c], [c, 1], [N - 2, c], [c, N - 2], [1, c]];
  for (const [i, j] of gateBlocks) setT(i, j, 2);
  for (const [i, j] of gateBlocks) gates.push({ x: bc(i), z: bc(j) });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = blockType[j * N + i];
    if (t === 0) buildBlock(i, j); else if (t === 1) buildPark(i, j); else if (t === 2) buildPlaza(i, j, gateBlocks.some(g => g[0] === i && g[1] === j)); else buildSpireBlock(i, j);
  }
  // street lights
  for (let li = 0; li <= N; li++) for (let s = -HALF + 12.5; s < HALF; s += 25) for (const side of [-1, 1]) {
    addI('pole', rc(li) + side * 9.6, 0, s, 1, 8.5, 1); addI('lamp', rc(li) + side * 9.6, 8.5, s, 1, 1, 1, 0, new THREE.Color(3, 2.6, 2.1));
    addI('pole', s, 0, rc(li) + side * 9.6, 1, 8.5, 1); addI('lamp', s, 8.5, rc(li) + side * 9.6, 1, 1, 1, 0, new THREE.Color(3, 2.6, 2.1));
  }
  // tree-lined streets
  for (let li = 0; li <= N; li++) for (let s = -HALF + 25; s < HALF; s += 25) {
    const m = ((s + HALF) % B + B) % B; if (m < 14 || m > B - 14) continue;
    for (const side of [-1, 1]) { if (rnd() < 0.88) tree(rc(li) + side * 10.3, 0, s + rr(-2, 2), rr(0.85, 1.15)); if (rnd() < 0.88) tree(s + rr(-2, 2), 0, rc(li) + side * 10.3, rr(0.85, 1.15)); }
  }
  // corner grav lifts
  for (let k = 0; k < Math.floor(N * 1.4); k++) {
    const i = 1 + Math.floor(rnd() * (N - 1)), j = 1 + Math.floor(rnd() * (N - 1));
    addLift(rc(i) + 9.6 * (rnd() < 0.5 ? -1 : 1), rc(j) + 9.6 * (rnd() < 0.5 ? -1 : 1));
  }
  // ground spots for missions
  for (let k = 0; k < 600; k++) {
    const li = Math.floor(rnd() * (N + 1)), s = rr(-HALF + 15, HALF - 15), side = rnd() < 0.5 ? -1 : 1;
    groundSpots.push(rnd() < 0.5 ? { x: rc(li) + side * 9.6, z: s } : { x: s, z: rc(li) + side * 9.6 });
  }
  const dataArr = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) { dataArr[k * 4] = blockType[k] * 60; dataArr[k * 4 + 3] = 255; }
  blockTex = new THREE.DataTexture(dataArr, N, N);
  blockTex.magFilter = blockTex.minFilter = THREE.NearestFilter; blockTex.needsUpdate = true;
  buildGrid();
}

const leafCol = () => rnd() < 0.16 ? new THREE.Color().setHSL(pick([0.9, 0.95, 0.78, 0.13]), rr(0.45, 0.65), rr(0.62, 0.78)) : new THREE.Color().setHSL(rr(0.22, 0.36), rr(0.45, 0.7), rr(0.2, 0.36));
function tree(x, y, z, sc = 1) { const th = rr(2.6, 4.6) * sc, cs = rr(2.0, 3.2) * sc; addI('trunk', x, y, z, sc, th, sc); addI('crown', x, y + th + cs * 0.5, z, cs, cs * rr(0.85, 1.2), cs, rnd() * TAU, leafCol()); }
const grassCol = () => new THREE.Color().setHSL(rr(0.24, 0.32), rr(0.45, 0.65), rr(0.24, 0.34));
function lawnSlab(x, y, z, w, d, trees = 0, hedge = true) {
  addI('lawn', x, y, z, w, 0.35, d, 0, grassCol()); addCol(x - w / 2, y, z - d / 2, x + w / 2, y + 0.35, z + d / 2);
  if (hedge) { const hc = new THREE.Color().setHSL(0.3, 0.55, 0.22); addI('hedge', x, y + 0.35, z - d / 2 + 0.45, w, 0.9, 0.9, 0, hc); addI('hedge', x, y + 0.35, z + d / 2 - 0.45, w, 0.9, 0.9, 0, hc); addI('hedge', x - w / 2 + 0.45, y + 0.35, z, 0.9, 0.9, d - 1.8, 0, hc); addI('hedge', x + w / 2 - 0.45, y + 0.35, z, 0.9, 0.9, d - 1.8, 0, hc); }
  for (let k = 0; k < trees; k++) tree(x + rr(-w / 2 + 2.5, w / 2 - 2.5), y + 0.35, z + rr(-d / 2 + 2.5, d / 2 - 2.5), rr(0.6, 0.9));
}
function addLift(x, z) { lifts.push({ x, z, r: 3.2 }); addI('liftBase', x, 0.05, z, 1, 1, 1, 0, new THREE.Color(0.4, 2.4, 3.2)); }

function buildBlock(i, j) {
  const cx = bc(i), cz = bc(j), I = B - R;
  const dn = Math.hypot(cx, cz) / HALF;
  const hBase = 22 + 440 * Math.exp(-dn * dn * 4.2);
  const lay = rnd(); let parcels;
  if (lay < 0.28) parcels = [[cx, cz, I - 12, I - 12]];
  else if (lay < 0.5) parcels = rnd() < 0.5 ? [[cx - I / 4, cz, I / 2 - 8, I - 12], [cx + I / 4, cz, I / 2 - 8, I - 12]] : [[cx, cz - I / 4, I - 12, I / 2 - 8], [cx, cz + I / 4, I - 12, I / 2 - 8]];
  else parcels = [[cx - I / 4, cz - I / 4, I / 2 - 8, I / 2 - 8], [cx + I / 4, cz - I / 4, I / 2 - 8, I / 2 - 8], [cx - I / 4, cz + I / 4, I / 2 - 8, I / 2 - 8], [cx + I / 4, cz + I / 4, I / 2 - 8, I / 2 - 8]];
  const hs = [];
  for (const p of parcels) { let h = hBase * rr(0.4, 1.25); if (rnd() < 0.05) h *= 1.9; h = clamp(h, 12, 660); hs.push(building(p[0], p[1], p[2], p[3], h)); }
  if (parcels.length === 4) {
    for (const [a, b] of [[0, 1], [2, 3], [0, 2], [1, 3]]) if (hs[a] > 70 && hs[b] > 70 && rnd() < 0.45) {
      const y = Math.min(hs[a], hs[b]) * rr(0.35, 0.75), pa = parcels[a], pb = parcels[b];
      const ax = Math.abs(pb[0] - pa[0]) > 1;
      const mx = (pa[0] + pb[0]) / 2, mz = (pa[1] + pb[1]) / 2, len = ax ? Math.abs(pb[0] - pa[0]) : Math.abs(pb[1] - pa[1]);
      const sx = ax ? len : 7, sz = ax ? 7 : len;
      addI('box', mx, y, mz, sx, 5, sz, 0, new THREE.Color(pick(FACADE)));
      addI('glowBox', mx, y - 0.2, mz, sx * (ax ? 0.9 : 1.1), 0.3, sz * (ax ? 1.1 : 0.9), 0, pick(GLOW));
      addI('hedge', mx, y + 5, mz, ax ? sx * 0.8 : 1.4, 1.1, ax ? 1.4 : sz * 0.8, 0, grassCol());
      addCol(mx - sx / 2, y, mz - sz / 2, mx + sx / 2, y + 5, mz + sz / 2);
    }
  }
  // street-level orb spot
  if (rnd() < 0.3) orbSpots.push({ x: cx + rr(-30, 30), y: 1.5, z: rc(j) + 9.6 });
}

function building(x, z, w, d, h) {
  const c0 = COLS.length;
  const col = new THREE.Color(rnd() < 0.08 ? pick(DARKF) : pick(FACADE));
  let base = 0, tw = w, td = d;
  if (w > 30 && d > 30 && h > 45 && rnd() < 0.65) {
    const ph = rr(6, 16);
    addI('box', x, 0, z, w, ph, d, 0, new THREE.Color(pick(PODIUM)));
    addCol(x - w / 2, 0, z - d / 2, x + w / 2, ph, z + d / 2);
    addI('glowBox', x, ph - 0.6, z, w + 0.4, 0.35, d + 0.4, 0, pick(GLOW));
    if (rnd() < 0.75) { lawnSlab(x, ph, z, w * 0.97, d * 0.97, 0, true); for (const [sx2, sz2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tree(x + sx2 * (w / 2 - 3.5), ph + 0.35, z + sz2 * (d / 2 - 3.5), 0.8); }
    base = ph; tw = w * rr(0.55, 0.82); td = d * rr(0.55, 0.82);
  }
  const th = h - base, m = Math.min(tw, td);
  let kind; const s = rnd();
  if (h > 110) kind = s < 0.26 ? 'setback' : s < 0.44 ? 'cyl' : s < 0.58 ? 'taper' : s < 0.72 ? 'twist' : s < 0.86 ? 'hex' : 'lathe';
  else kind = s < 0.5 ? 'box' : s < 0.66 ? 'cyl' : s < 0.82 ? 'hex' : 'lathe';
  if (kind === 'lathe' && h > 280) kind = 'cyl';
  let flat = true, rw = tw, rd = td, faceW = tw, faceD = td, faceTop = h, round = false;
  const g = pick(GLOW);
  switch (kind) {
    case 'box':
      addI('box', x, base, z, tw, th, td, 0, col); addCol(x - tw / 2, base, z - td / 2, x + tw / 2, h, z + td / 2);
      addI('glowBox', x, h - 2.2, z, tw + 0.5, 0.5, td + 0.5, 0, g); break;
    case 'setback': {
      let y = base, cw = tw, cd = td; const tiers = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < tiers; k++) {
        const hh = k === tiers - 1 ? h - y : th * rr(0.25, 0.42);
        addI('box', x, y, z, cw, hh, cd, 0, col); addCol(x - cw / 2, y, z - cd / 2, x + cw / 2, y + hh, z + cd / 2);
        addI('glowBox', x, y + hh - 1.2, z, cw + 0.5, 0.5, cd + 0.5, 0, g);
        if (k === 0) faceTop = y + hh;
        if (k < tiers - 1 && rnd() < 0.8) { lawnSlab(x, y + hh, z, cw * 0.98, cd * 0.98, 0, true); for (const [sx2, sz2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tree(x + sx2 * (cw / 2 - 2.8), y + hh + 0.35, z + sz2 * (cd / 2 - 2.8), 0.75); }
        y += hh; if (k < tiers - 1) { cw *= rr(0.66, 0.84); cd *= rr(0.66, 0.84); }
      }
      rw = cw; rd = cd; break;
    }
    case 'cyl':
      addI('cyl', x, base, z, m, th, m, 0, col); addCol(x - m * 0.43, base, z - m * 0.43, x + m * 0.43, h, z + m * 0.43);
      addI('glowCyl', x, h - 3, z, m * 1.03, 0.9, m * 1.03, 0, g); addI('glowCyl', x, base + th * 0.5, z, m * 1.02, 0.5, m * 1.02, 0, g);
      rw = rd = m * 0.7; round = true; break;
    case 'hex':
      addI('hex', x, base, z, m, th, m, 0, col); addCol(x - m * 0.43, base, z - m * 0.43, x + m * 0.43, h, z + m * 0.43);
      rw = rd = m * 0.72; round = true; break;
    case 'taper':
      addI('taper', x, base, z, m, th, m, rnd() * TAU, col);
      addCol(x - m * 0.42, base, z - m * 0.42, x + m * 0.42, base + th * 0.5, z + m * 0.42);
      addCol(x - m * 0.3, base + th * 0.5, z - m * 0.3, x + m * 0.3, h, z + m * 0.3);
      rw = rd = m * 0.4; flat = false; round = true; break;
    case 'twist':
      addI('twist', x, base, z, m * 0.92, th, m * 0.92, rnd() * TAU, col);
      addCol(x - m * 0.42, base, z - m * 0.42, x + m * 0.42, h, z + m * 0.42);
      rw = rd = m * 0.62; round = true; break;
    case 'lathe':
      addI('lathe', x, base, z, m, th, m, 0, col);
      addCol(x - m * 0.45, base + th * 0.12, z - m * 0.45, x + m * 0.45, base + th * 0.72, z + m * 0.45);
      addCol(x - m * 0.3, base, z - m * 0.3, x + m * 0.3, base + th * 0.92, z + m * 0.3);
      flat = false; round = true; rw = rd = m * 0.3; break;
  }
  // ground-floor half-extents (for doors / interiors): widest collider touching the ground
  let ex = 0, ez = 0; for (let k = c0; k < COLS.length; k++) { const c = COLS[k]; if (c[1] <= 1.5 && c[4] > 2.5) { ex = Math.max(ex, c[3] - x, x - c[0]); ez = Math.max(ez, c[5] - z, z - c[2]); } }
  footprints.push({ x, z, w: tw, d: td, h, round, ex: ex || tw / 2, ez: ez || td / 2 });
  if (flat && h > 40) {
    const e = rnd();
    let padHere = false;
    if (e < 0.24 && Math.min(rw, rd) > 14) { padHere = true;
      const r = clamp(Math.min(rw, rd) * 0.42, 6, 14);
      addI('pad', x, h, z, r * 2, 0.6, r * 2, 0, new THREE.Color('#4a5560'));
      addI('padRing', x, h + 0.65, z, r * 0.92, r * 0.92, r * 0.92, 0, GLOW[0]);
      pads.push({ x, y: h + 0.6, z, r }); addCol(x - r, h, z - r, x + r, h + 0.6, z + r);
    } else if (e < 0.42) {
      const sh = rr(15, Math.max(20, h * 0.25)), sr = rr(1.5, 4);
      addI('spire', x, h, z, sr * 2, sh, sr * 2, 0, new THREE.Color('#dfe6ec'));
      addI('glowCyl', x, h + sh * 0.55, z, sr * 1.4, 1.2, sr * 1.4, 0, g);
    } else if (e < 0.55) {
      const n = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const tx = x + rr(-rw / 2 + 3, rw / 2 - 3), tz = z + rr(-rd / 2 + 3, rd / 2 - 3);
        addI('mast', tx, h, tz, 0.5, 4, 0.5, 0, new THREE.Color('#cfd6dc'));
        TURBS.push({ x: tx, y: h + 4, z: tz, s: rr(2.2, 3.2), ph: rnd() * TAU, sp: rr(1.5, 3) });
      }
    } else if (e < 0.68 && h > 120) {
      RINGS.push({ x, y: h - th * rr(0.08, 0.3), z, R: Math.max(rw, rd) * rr(0.8, 1.1) + 7, tilt: rr(-0.3, 0.3), sp: rr(0.12, 0.4) * (rnd() < 0.5 ? -1 : 1), ph: rnd() * TAU, c: pick(GLOW) });
    }
    if (!padHere && rnd() < 0.65) { const gw = rw * (round ? 0.78 : 0.92), gd = rd * (round ? 0.78 : 0.92); lawnSlab(x, h, z, gw, gd, clamp(Math.floor(gw * gd / 220), 1, 7), true); }
    if (rnd() < 0.35) orbSpots.push({ x: x + rr(-rw / 3, rw / 3), y: h + 2, z: z + rr(-rd / 3, rd / 3) });
  } else if (flat && rnd() < 0.7) { lawnSlab(x, h, z, rw * (round ? 0.78 : 0.92), rd * (round ? 0.78 : 0.92), 2, true);
  } else if (!flat && rnd() < 0.6) {
    const sh = rr(20, 60);
    addI('spire', x, h * 0.97, z, 3, sh, 3, 0, new THREE.Color('#e8edf1'));
    addI('glowCyl', x, h + sh * 0.4, z, 2.2, 1, 2.2, 0, g);
  }
  if ((kind === 'box' || kind === 'setback') && h > 45 && rnd() < 0.35) {
    const f = Math.floor(rnd() * 4);
    const fw = (f < 2 ? faceD : faceW) * rr(0.45, 0.75); const hw = Math.min(fw, 34); const hh = Math.min(hw * rr(0.7, 1.7), (faceTop - base) * 0.6);
    const y = base + rr(0.25, 0.45) * (faceTop - base) + hh / 2;
    const off = [[faceW / 2 + 0.5, 0, Math.PI / 2], [-faceW / 2 - 0.5, 0, -Math.PI / 2], [0, faceD / 2 + 0.5, 0], [0, -faceD / 2 - 0.5, Math.PI]][f];
    if (f < 2) holoList.push({ x: x + off[0], y, z, sx: hw, sy: hh, sz: 1, r: off[2] });
    else holoList.push({ x, y, z: z + off[1], sx: hw, sy: hh, sz: 1, r: off[2] });
  }
  return h;
}

function buildPark(i, j) {
  const cx = bc(i), cz = bc(j), I = B - R;
  const n = 34 + Math.floor(rnd() * 16);
  for (let k = 0; k < n; k++) {
    const lx = rr(-I / 2 + 3, I / 2 - 3), lz = rr(-I / 2 + 3, I / 2 - 3);
    if (Math.abs(lx) < 3 || Math.abs(lz) < 3 || Math.abs(Math.hypot(lx, lz) - 18) < 3) continue;
    const x = cx + lx, z = cz + lz, th = rr(2.5, 5), cs = rr(2.2, 4);
    addI('trunk', x, 0, z, 1, th, 1);
    const blossom = rnd() < 0.18;
    const cc = blossom ? new THREE.Color().setHSL(rr(0.88, 0.97), 0.55, rr(0.68, 0.8)) : new THREE.Color().setHSL(rr(0.22, 0.36), rr(0.45, 0.7), rr(0.22, 0.38));
    addI('crown', x, th + cs * 0.55, z, cs, cs * rr(0.85, 1.25), cs, rnd() * TAU, cc);
  }
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * TAU + 0.6, x = cx + Math.cos(a) * 26, z = cz + Math.sin(a) * 26;
    addI('solarStem', x, 0, z, 1, 11, 1); addI('solarCap', x, 11, z, 9, 0.4, 9, k * 0.3, GLOW[k % 2 ? 0 : 3]);
  }
  addI('fountain', cx, 0.05, cz, 14, 1, 14, 0, GLOW[2]);
  addLift(cx + 22, cz + 22);
  orbSpots.push({ x: cx, y: 1.6, z: cz - 10 });
}

function buildPlaza(i, j, hasGate) {
  const cx = bc(i), cz = bc(j);
  addLift(cx - 20, cz + 22); addLift(cx + 22, cz - 20);
  if (!hasGate) addI('fountain', cx, 0.05, cz, 18, 1, 18, 0, GLOW[1]);
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, x = cx + Math.cos(a) * 34, z = cz + Math.sin(a) * 34; tree(x, 0, z, 1.1); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.5, x = cx + Math.cos(a) * 26, z = cz + Math.sin(a) * 26; addI('hedge', x, 0, z, 5, 1, 5, a, grassCol()); }
  orbSpots.push({ x: cx + 10, y: 1.6, z: cz + 10 });
}

let spire = null;
function buildSpireBlock(i, j) {
  const x = bc(i), z = bc(j), H = 880;
  const pts = [];
  for (let k = 0; k <= 60; k++) { const t = k / 60; pts.push(new THREE.Vector2(8 + 30 * Math.pow(1 - t, 1.4) + (k % 6 === 0 ? 2.2 : 0), t * H)); }
  pts.push(new THREE.Vector2(0.01, H + 0.5));
  const geo = new THREE.LatheGeometry(pts, 64);
  const mesh = new THREE.Mesh(geo, MAT.facade); mesh.position.set(x, 0, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  for (let y = 0; y < H; y += 40) { const t = (y + 20) / H, r = (8 + 30 * Math.pow(1 - t, 1.4)) * 0.8; addCol(x - r, y, z - r, x + r, y + 40, z + r); }
  const deckY = 560;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(46, 40, 4, 64), MAT.metal); deck.position.set(x, deckY - 2, z); deck.castShadow = true; scene.add(deck);
  const dring = new THREE.Mesh(new THREE.TorusGeometry(46.5, 0.6, 8, 128).rotateX(Math.PI / 2), MAT.glow); dring.material = glowMaterial({ color: new THREE.Color(0.4, 2.5, 3.2) }); dring.position.set(x, deckY, z); scene.add(dring);
  addCol(x - 40, deckY - 4, z - 40, x + 40, deckY, z + 40);
  pads.push({ x: x + 30, y: deckY, z, r: 10 });
  orbSpots.push({ x: x - 30, y: deckY + 1.6, z });
  for (let k = 0; k < 22; k++) { const a = k / 22 * TAU; tree(x + Math.cos(a) * 37, deckY, z + Math.sin(a) * 37, 0.8); }
  const TH = 6000;
  const tether = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, TH, 12, 1, true), glowMaterial({ color: new THREE.Color(1.6, 2.2, 2.8) }));
  tether.position.set(x, H + TH / 2, z); scene.add(tether);
  const climbers = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.Group();
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(5, 10, 6, 16), MAT.metal); g.add(pod);
    const band = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.5, 8, 32).rotateX(Math.PI / 2), glowMaterial({ color: new THREE.Color(3, 2.2, 0.8) })); g.add(band);
    g.position.set(x, H + 200 + k * 1500, z); scene.add(g); climbers.push({ g, ph: k / 3 });
  }
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(42, 0.7, 8, 128).rotateX(Math.PI / 2), glowMaterial({ color: new THREE.Color(3, 2.2, 0.9) })); baseRing.position.set(x, 1, z); scene.add(baseRing);
  spire = { x, z, H, TH, climbers };
  footprints.push({ x, z, w: 76, d: 76, h: H, round: true, ex: 30, ez: 30, spire: true });
}

function buildGrid() {
  GRID_O = LAND + 400; GRID_N = Math.ceil(2 * GRID_O / GRID_C);
  GRID = Array.from({ length: GRID_N * GRID_N }, () => []);
  COLS.forEach((c, k) => {
    const i0 = Math.max(0, Math.floor((c[0] + GRID_O) / GRID_C)), i1 = Math.min(GRID_N - 1, Math.floor((c[3] + GRID_O) / GRID_C));
    const j0 = Math.max(0, Math.floor((c[2] + GRID_O) / GRID_C)), j1 = Math.min(GRID_N - 1, Math.floor((c[5] + GRID_O) / GRID_C));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) GRID[j * GRID_N + i].push(k);
  });
  MARK = new Int32Array(COLS.length);
}
function nearCols(x, z, r, out) {
  out.length = 0; STAMP++;
  const i0 = Math.max(0, Math.floor((x - r + GRID_O) / GRID_C)), i1 = Math.min(GRID_N - 1, Math.floor((x + r + GRID_O) / GRID_C));
  const j0 = Math.max(0, Math.floor((z - r + GRID_O) / GRID_C)), j1 = Math.min(GRID_N - 1, Math.floor((z + r + GRID_O) / GRID_C));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const k of GRID[j * GRID_N + i]) if (MARK[k] !== STAMP) { MARK[k] = STAMP; out.push(k); }
  return out;
}
function pointInCols(x, y, z, pad = 0) {
  const i = Math.floor((x + GRID_O) / GRID_C), j = Math.floor((z + GRID_O) / GRID_C);
  if (i < 0 || j < 0 || i >= GRID_N || j >= GRID_N) return false;
  for (const k of GRID[j * GRID_N + i]) { const c = COLS[k]; if (x > c[0] - pad && x < c[3] + pad && z > c[2] - pad && z < c[5] + pad && y > c[1] - pad && y < c[4] + pad) return true; }
  return false;
}
function topAt(x, z) { let t = 0; const i = Math.floor((x + GRID_O) / GRID_C), j = Math.floor((z + GRID_O) / GRID_C); if (i < 0 || j < 0 || i >= GRID_N || j >= GRID_N) return 0; for (const k of GRID[j * GRID_N + i]) { const c = COLS[k]; if (x > c[0] && x < c[3] && z > c[2] && z < c[5]) t = Math.max(t, c[4]); } return t; }
const _rc = [];
function rayCols(o, d, maxT) {
  let best = maxT; STAMP++; _rc.length = 0;
  for (let t = 0; t <= maxT; t += GRID_C * 0.5) {
    const x = o.x + d.x * t, z = o.z + d.z * t;
    const i = Math.floor((x + GRID_O) / GRID_C), j = Math.floor((z + GRID_O) / GRID_C);
    if (i < 0 || j < 0 || i >= GRID_N || j >= GRID_N) continue;
    for (let jj = j - 1; jj <= j + 1; jj++) for (let ii = i - 1; ii <= i + 1; ii++) {
      if (ii < 0 || jj < 0 || ii >= GRID_N || jj >= GRID_N) continue;
      for (const k of GRID[jj * GRID_N + ii]) if (MARK[k] !== STAMP) { MARK[k] = STAMP; _rc.push(k); }
    }
  }
  for (const k of _rc) {
    const c = COLS[k]; let t0 = 0, t1 = best;
    for (let a = 0; a < 3; a++) {
      const oa = a === 0 ? o.x : a === 1 ? o.y : o.z, da = a === 0 ? d.x : a === 1 ? d.y : d.z;
      const mn = c[a], mx = c[a + 3];
      if (Math.abs(da) < 1e-8) { if (oa < mn || oa > mx) { t0 = 1; t1 = 0; break; } continue; }
      let ta = (mn - oa) / da, tb = (mx - oa) / da; if (ta > tb) { const tt = ta; ta = tb; tb = tt; }
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) break;
    }
    if (t0 <= t1 && t0 < best) best = t0;
  }
  if (d.y < 0) { const tg = -o.y / d.y; if (tg < best) best = tg; }
  return best;
}

// ================= WORLD MESHES =================
function unitGeos() {
  const G = {};
  G.box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  G.cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 40, 1).translate(0, 0.5, 0);
  G.hex = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1).translate(0, 0.5, 0);
  G.taper = new THREE.CylinderGeometry(0.3, 0.5, 1, 8, 1).translate(0, 0.5, 0);
  const tw = new THREE.BoxGeometry(1, 1, 1, 1, 48, 1).translate(0, 0.5, 0);
  const pa = tw.attributes.position;
  for (let k = 0; k < pa.count; k++) { const y = pa.getY(k), a = y * 1.25, x = pa.getX(k), z = pa.getZ(k); pa.setXYZ(k, x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)); }
  tw.computeVertexNormals(); G.twist = tw;
  const lp = []; for (let k = 0; k <= 24; k++) { const t = k / 24; lp.push(new THREE.Vector2(Math.max(0.001, 0.5 * Math.pow(Math.sin(Math.PI * (0.16 + 0.84 * t)), 0.55)), t)); }
  G.lathe = new THREE.LatheGeometry(lp, 40);
  G.spire = new THREE.ConeGeometry(0.5, 1, 16).translate(0, 0.5, 0);
  G.glowBox = G.box; G.glowCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 40, 1, true).translate(0, 0.5, 0);
  G.pad = new THREE.CylinderGeometry(0.5, 0.5, 1, 40).translate(0, 0.5, 0);
  G.padRing = new THREE.TorusGeometry(1, 0.035, 6, 64).rotateX(Math.PI / 2);
  G.mast = new THREE.CylinderGeometry(0.3, 0.5, 1, 8).translate(0, 0.5, 0);
  G.pole = new THREE.CylinderGeometry(0.08, 0.13, 1, 6).translate(0, 0.5, 0);
  G.lamp = new THREE.SphereGeometry(0.32, 10, 6).scale(1, 0.5, 1);
  G.trunk = new THREE.CylinderGeometry(0.14, 0.24, 1, 6).translate(0, 0.5, 0);
  const cr = new THREE.IcosahedronGeometry(1, 1); const cp = cr.attributes.position;
  for (let k = 0; k < cp.count; k++) { const v = new THREE.Vector3().fromBufferAttribute(cp, k); const s = 0.82 + 0.3 * Math.abs(Math.sin(v.x * 5.1 + v.y * 3.3 + v.z * 7.7)); cp.setXYZ(k, v.x * s, v.y * s, v.z * s); }
  cr.computeVertexNormals(); G.crown = cr;
  G.lawn = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  G.hedge = new THREE.BoxGeometry(1, 1, 1, 3, 1, 3).translate(0, 0.5, 0);
  G.solarStem = new THREE.CylinderGeometry(0.15, 0.35, 1, 8).translate(0, 0.5, 0);
  G.solarCap = new THREE.CylinderGeometry(0.5, 0.42, 1, 6);
  G.liftBase = new THREE.CylinderGeometry(3.2, 3.4, 0.25, 32);
  G.fountain = new THREE.TorusGeometry(0.5, 0.025, 6, 64).rotateX(Math.PI / 2);
  return G;
}

function instFromList(geo, mat, list, shadow = true, recv = true) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((it, i) => {
    o.position.set(it.x, it.y, it.z); o.rotation.set(0, it.r || 0, 0); o.scale.set(it.sx, it.sy, it.sz); o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (it.c) m.setColorAt(i, it.c instanceof THREE.Color ? it.c : c.set(it.c));
  });
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.castShadow = shadow; m.receiveShadow = recv;
  m.computeBoundingSphere();
  scene.add(m);
  return m;
}

let ground, waterReal, waterCheap, sky, envSky, envScene, cloudMesh, envCloud, stars, moon, pmrem, envRT = null;
let ringMesh, turbMesh, holoMesh, rainMesh, orbMesh;
let waterNormals;
function makeWaterNormals() {
  const S2 = 256, data = new Uint8Array(S2 * S2 * 4), hgt = new Float32Array(S2 * S2);
  const waves = []; for (let k = 0; k < 28; k++) waves.push([Math.floor(mr(1, 9)) * (Math.random() < 0.5 ? -1 : 1), Math.floor(mr(1, 9)) * (Math.random() < 0.5 ? -1 : 1), mr(0, TAU), mr(0.3, 1)]);
  for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) { let hh = 0; for (const w of waves) hh += Math.sin(TAU * (w[0] * x + w[1] * y) / S2 + w[2]) * w[3] / Math.hypot(w[0], w[1]); hgt[y * S2 + x] = hh; }
  for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) {
    const hl = hgt[y * S2 + ((x - 1 + S2) % S2)], hr = hgt[y * S2 + ((x + 1) % S2)], hu = hgt[((y - 1 + S2) % S2) * S2 + x], hd = hgt[((y + 1) % S2) * S2 + x];
    const nx = (hl - hr) * 1.5, ny = (hu - hd) * 1.5, nz = 1; const l = Math.hypot(nx, ny, nz);
    const o = (y * S2 + x) * 4; data[o] = (nx / l * 0.5 + 0.5) * 255; data[o + 1] = (ny / l * 0.5 + 0.5) * 255; data[o + 2] = (nz / l * 0.5 + 0.5) * 255; data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, S2, S2); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

const CLOUD_FRAG = (oct) => `
uniform float uTime, uCover, uDark, uFog, uNight; uniform vec3 uSun, uSunCol, uSky, uFogCol; varying vec3 vDir;
${GLSL_NOISE}
float fbmC(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<${oct};i++){ v+=a*vnoise(p); p=p*2.02+vec2(1.7,9.2); a*=0.5; } return v; }
void main(){
  vec3 d = normalize(vDir);
  vec3 col = vec3(0.0); float alpha = 0.0;
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.07) * 1.5 + uTime*vec2(0.004, 0.0022);
    float n = fbmC(uv);
    float n2 = fbmC(uv*2.3 + 3.1 + uTime*0.006);
    float c = n*0.72 + n2*0.38;
    float dens = smoothstep(1.02 - uCover, 1.02 - uCover + 0.32, c);
    vec2 sd = normalize(uSun.xz + 1e-4) * 0.05;
    float ns = fbmC(uv + sd)*0.72 + n2*0.38;
    float shade = clamp(1.0 - (ns - c)*4.0, 0.3, 1.25);
    float thick = smoothstep(0.0, 1.0, dens);
    vec3 lit = mix(uSky*1.05, uSunCol, 0.55) * shade * mix(1.0, 0.6, thick*uCover);
    lit = mix(lit, vec3(0.2,0.22,0.25)*shade, uDark);
    float silver = pow(max(dot(d, normalize(uSun)), 0.0), 10.0) * (1.0 - thick) * 2.5;
    col = lit + uSunCol*silver*dens;
    alpha = dens * smoothstep(0.0, 0.12, d.y);
  }
  float hb = pow(1.0 - abs(d.y), 5.0);
  float fogA = clamp(uFog * (0.25 + hb), 0.0, 1.0);
  col = mix(col, uFogCol, fogA*(1.0 - alpha*0.4));
  alpha = max(alpha, fogA);
  if (d.y < 0.0) { col = uFogCol; alpha = max(alpha, smoothstep(0.0,-0.05,d.y)); }
  gl_FragColor = vec4(col, alpha);
}`;
const cloudUniforms = { uTime: U.time, uCover: { value: 0.3 }, uDark: { value: 0 }, uFog: { value: 0.2 }, uNight: U.night, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(0.6, 0.7, 0.85) }, uFogCol: { value: new THREE.Color(0.6, 0.7, 0.8) } };
function makeCloudMat(oct) {
  return new THREE.ShaderMaterial({
    uniforms: cloudUniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: CLOUD_FRAG(oct), transparent: true, depthWrite: false, side: THREE.BackSide,
  });
}

const holoMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.time, uNight: U.night },
  vertexShader: `varying vec2 vUv; varying float vSeed;
    void main(){ vUv = uv; vSeed = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898,78.233,37.719)))*43758.5453);
    vec4 mv = viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float uTime, uNight; varying vec2 vUv; varying float vSeed;
    vec3 pal(float t){ return mix(mix(vec3(0.2,0.9,1.0), vec3(1.0,0.75,0.3), smoothstep(0.2,0.6,fract(t))), vec3(0.9,0.4,1.0), smoothstep(0.65,0.95,fract(t))); }
    float h(float x){ return fract(sin(x*91.7)*4375.85); }
    void main(){
      vec2 uv = vUv; float t = uTime*(0.4+vSeed*0.6); float kind = floor(vSeed*4.0);
      float v = 0.0;
      if (kind < 1.0) { v = smoothstep(0.55, 1.0, 0.5+0.5*sin(uv.y*14.0 - t*3.0 + sin(uv.x*5.0+t)*1.8)); }
      else if (kind < 2.0) { float r = length(uv-0.5); v = smoothstep(0.08,0.0,abs(fract(r*5.0 - t*0.6)-0.5)-0.38) * step(r,0.5); v += smoothstep(0.12,0.1,r); }
      else if (kind < 3.0) { float col = floor(uv.x*14.0); float hgt = 0.25+0.65*(0.5+0.5*sin(t*2.0+col*1.7+h(col)*6.0)); v = step(uv.y, hgt)*step(0.15, fract(uv.x*14.0))*step(0.2, fract(uv.y*20.0)); }
      else { vec2 g = abs(fract(uv*vec2(8.0,6.0))-0.5); v = 0.35*step(0.46, max(g.x,g.y)); v += smoothstep(0.02,0.0,abs(uv.y - fract(t*0.3))); v += smoothstep(0.3,0.28,length(uv-vec2(0.5,0.55)))*(0.6+0.4*sin(t*3.0)); }
      float frame = step(0.47, max(abs(uv.x-0.5), abs(uv.y-0.5)));
      float scan = 0.75 + 0.25*sin(uv.y*240.0 + t*20.0);
      vec3 c = pal(vSeed*3.0 + uv.y*0.25 + t*0.03);
      vec3 outc = c*(v*scan + frame*1.3) * (0.55 + 0.9*uNight) + c*0.05;
      gl_FragColor = vec4(outc, 1.0);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});

const rainMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.time, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(0.15, 0.05) }, uInt: { value: 0 }, uNight: U.night },
  vertexShader: `uniform float uTime, uInt; uniform vec3 uCam; uniform vec2 uWind; attribute vec4 aOff; attribute float aEnd; varying float vA;
    void main(){
      vec3 box = vec3(150.0, 90.0, 150.0);
      vec3 p = aOff.xyz*box;
      float spd = 34.0 + aOff.w*12.0;
      vec3 w;
      w.y = uCam.y - box.y*0.45 + mod(p.y - uTime*spd - uCam.y, box.y);
      vec2 drift = uWind*(uTime*spd);
      w.xz = uCam.xz + mod(p.xz + drift - uCam.xz, box.xz) - box.xz*0.5;
      vec3 dir = normalize(vec3(uWind.x, -1.0, uWind.y));
      w -= dir * aEnd * (1.0 + aOff.w*0.8);
      vA = step(aOff.w, uInt) * (1.0 - smoothstep(30.0, 75.0, length(w.xz-uCam.xz)));
      if (vA < 0.01) w = vec3(0.0, -9999.0, 0.0);
      gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0);
    }`,
  fragmentShader: `uniform float uNight; varying float vA; void main(){ gl_FragColor = vec4(mix(vec3(0.75,0.82,0.9), vec3(0.35,0.5,0.7), uNight), 0.32*vA); }`,
  transparent: true, depthWrite: false,
});

// Big cities (Tera and up): split each instanced list into ~1.5 km chunks so the GPU
// skips everything outside the camera view and the shadow map, instead of drawing the whole city.
function instChunked(geo, mat, list, shadow = true, recv = true) {
  if (N < 50 || list.length < 2000) return instFromList(geo, mat, list, shadow, recv);
  const CH = 1500, nc = Math.ceil((2 * LAND) / CH), buckets = new Map();
  for (const it of list) {
    const ci = clamp(Math.floor((it.x + LAND) / CH), 0, nc - 1), cj = clamp(Math.floor((it.z + LAND) / CH), 0, nc - 1), key = cj * nc + ci;
    let bk = buckets.get(key); if (!bk) buckets.set(key, bk = []); bk.push(it);
  }
  for (const bk of buckets.values()) instFromList(geo, mat, bk, shadow, recv);
}
function buildWorld() {
  const G = unitGeos();
  const facade = ['box', 'cyl', 'taper', 'twist', 'hex', 'lathe'];
  for (const k of facade) instChunked(G[k], MAT.facade, L[k]);
  instChunked(G.spire, MAT.metal, L.spire);
  instChunked(G.glowBox, MAT.glow, L.glowBox, false, false);
  instChunked(G.glowCyl, MAT.glow, L.glowCyl, false, false);
  instChunked(G.pad, MAT.darkMetal, L.pad);
  instChunked(G.padRing, MAT.glow, L.padRing, false, false);
  instChunked(G.mast, MAT.metal, L.mast);
  instChunked(G.pole, MAT.darkMetal, L.pole, true, false);
  instChunked(G.lamp, MAT.glow, L.lamp, false, false);
  instChunked(G.trunk, MAT.bark, L.trunk);
  instChunked(G.crown, MAT.leaf, L.crown);
  instChunked(G.lawn, MAT.grass, L.lawn);
  instChunked(G.hedge, MAT.grass, L.hedge);
  instChunked(G.solarStem, MAT.metal, L.solarStem);
  instChunked(G.solarCap, MAT.glow, L.solarCap, false, false);
  instChunked(G.liftBase, MAT.glow, L.liftBase, false, false);
  instChunked(G.fountain, MAT.glow, L.fountain, false, false);

  // dynamic sky rings
  ringMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.028, 8, 128), MAT.glow, Math.max(1, RINGS.length * 2));
  ringMesh.count = RINGS.length * 2; ringMesh.frustumCulled = false;
  RINGS.forEach((r, k) => { ringMesh.setColorAt(k * 2, r.c); ringMesh.setColorAt(k * 2 + 1, r.c); });
  if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  scene.add(ringMesh);
  // turbines
  const blade = []; for (let k = 0; k < 3; k++) { const b = new THREE.BoxGeometry(0.08, 1.6, 0.5).translate(0.55, 0, 0); b.rotateY(k / 3 * TAU); blade.push(b); }
  turbMesh = new THREE.InstancedMesh(mergeGeometries(blade), MAT.metal, Math.max(1, TURBS.length)); turbMesh.count = TURBS.length; turbMesh.frustumCulled = false; turbMesh.castShadow = true; scene.add(turbMesh);
  // holograms
  if (holoList.length) { holoMesh = instFromList(new THREE.PlaneGeometry(1, 1), holoMat, holoList, false, false); holoMesh.renderOrder = 2; }
  // credit orbs
  orbMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.7, 0), glowMaterial({ color: new THREE.Color(3.2, 2.3, 0.7) }), Math.max(1, orbSpots.length)); orbMesh.count = orbSpots.length; orbMesh.frustumCulled = false; scene.add(orbMesh);
  orbSpots.forEach(o => { o.alive = true; o.t = 0; });

  // ground slab
  const span = 2 * LAND;
  ground = new THREE.Mesh(new THREE.BoxGeometry(span, 8, span), groundMaterial()); ground.position.y = -4; ground.receiveShadow = true; scene.add(ground);
  // sea wall rail glow
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1, 0.0008, 4, 4), MAT.glow); rail.visible = false; scene.add(rail);
  // water
  waterNormals = makeWaterNormals();
  const wgeo = new THREE.PlaneGeometry(40000, 40000);
  waterReal = new Water(wgeo, { textureWidth: Q.shadow >= 8192 ? 2048 : 1024, textureHeight: Q.shadow >= 8192 ? 2048 : 1024, waterNormals, sunDirection: new THREE.Vector3(0, 1, 0), sunColor: 0xffffff, waterColor: 0x0a3a4c, distortionScale: 3.2, fog: true });
  waterReal.rotation.x = -Math.PI / 2; waterReal.position.y = -1.4; waterReal.material.uniforms.size.value = 6; scene.add(waterReal);
  const wn2 = waterNormals.clone(); wn2.repeat.set(400, 400); wn2.needsUpdate = true;
  waterCheap = new THREE.Mesh(wgeo, new THREE.MeshStandardMaterial({ color: 0x0b3a4d, roughness: 0.06, metalness: 0.2, normalMap: wn2, normalScale: new THREE.Vector2(0.35, 0.35) }));
  waterCheap.rotation.x = -Math.PI / 2; waterCheap.position.y = -1.4; scene.add(waterCheap);

  // sky + clouds + stars
  sky = new Sky(); scene.add(sky);
  const patchSky = (m) => { m.fragmentShader = m.fragmentShader.replace('uniform float mieDirectionalG;', 'uniform float mieDirectionalG;\nuniform float uNightS;').replace('gl_FragColor = vec4( retColor, 1.0 );', 'gl_FragColor = vec4( mix(retColor, vec3(0.004,0.009,0.024) + retColor*0.12, uNightS), 1.0 );'); m.needsUpdate = true; };
  sky.material.uniforms.uNightS = U.night; patchSky(sky.material);
  sky.material.uniforms.turbidity.value = 4; sky.material.uniforms.rayleigh.value = 1.3; sky.material.uniforms.mieCoefficient.value = 0.005; sky.material.uniforms.mieDirectionalG.value = 0.8;
  cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), makeCloudMat(Q.oct)); cloudMesh.renderOrder = -1; cloudMesh.frustumCulled = false; scene.add(cloudMesh);
  const sp = new Float32Array(4000 * 3); for (let k = 0; k < 4000; k++) { const v = new THREE.Vector3(mr(-1, 1), mr(0.02, 1), mr(-1, 1)).normalize(); sp.set([v.x, v.y, v.z], k * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  stars.frustumCulled = false; stars.renderOrder = -2; scene.add(stars);
  moon = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.5), fog: false, transparent: true }));
  moon.frustumCulled = false; scene.add(moon);
  // environment scene
  pmrem = new THREE.PMREMGenerator(renderer);
  envScene = new THREE.Scene(); envSky = new Sky(); envSky.scale.setScalar(50); envScene.add(envSky);
  envSky.material.uniforms = sky.material.uniforms; patchSky(envSky.material);
  envCloud = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), makeCloudMat(3)); envScene.add(envCloud);

  // rain
  const rg = new THREE.BufferGeometry();
  const off = new Float32Array(MAXC.rain * 2 * 4), endA = new Float32Array(MAXC.rain * 2), pos = new Float32Array(MAXC.rain * 2 * 3);
  for (let k = 0; k < MAXC.rain; k++) { const a = Math.random(), b = Math.random(), cc = Math.random(), w = k / MAXC.rain; for (let e = 0; e < 2; e++) { off.set([a, b, cc, w], (k * 2 + e) * 4); endA[k * 2 + e] = e; } }
  rg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); rg.setAttribute('aOff', new THREE.BufferAttribute(off, 4)); rg.setAttribute('aEnd', new THREE.BufferAttribute(endA, 1));
  rainMesh = new THREE.LineSegments(rg, rainMat); rainMesh.frustumCulled = false; rainMesh.renderOrder = 3; scene.add(rainMesh);

  buildDevices();
  buildTraffic();
}

// ================= FUTURE DEVICES =================
let liftBeams, gateObjs = [], maglev = null, beaconMesh, beaconRing, ckptRings = [];
const beamMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.time, uCol: { value: new THREE.Color(0.4, 2.0, 3.0) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; vec4 p = vec4(position,1.0);
    #ifdef USE_INSTANCING
      p = instanceMatrix*p;
    #endif
    gl_Position = projectionMatrix*viewMatrix*modelMatrix*p; }`,
  fragmentShader: `uniform float uTime; uniform vec3 uCol; varying vec2 vUv;
    void main(){ float s = 0.55 + 0.45*sin(vUv.y*60.0 - uTime*12.0); float a = (1.0-vUv.y)*(0.25+0.5*s); gl_FragColor = vec4(uCol*a, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
const swirlMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.time },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){ vec2 c=vUv-0.5; float r=length(c)*2.0; float a=atan(c.y,c.x);
    float s = 0.5+0.5*sin(a*6.0 + r*14.0 - uTime*6.0); float m = smoothstep(1.0,0.85,r);
    vec3 col = mix(vec3(0.3,1.2,2.6), vec3(2.2,1.6,3.0), s)*(0.6+0.6*s)*m + vec3(2.5)*smoothstep(0.25,0.0,r);
    gl_FragColor = vec4(col*m, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});

function buildDevices() {
  // grav lift beams
  const bg = new THREE.CylinderGeometry(2.8, 2.8, 70, 24, 1, true).translate(0, 35, 0);
  liftBeams = new THREE.InstancedMesh(bg, beamMat, Math.max(1, lifts.length));
  const o = new THREE.Object3D();
  lifts.forEach((l, k) => { o.position.set(l.x, 0, l.z); o.updateMatrix(); liftBeams.setMatrixAt(k, o.matrix); });
  liftBeams.computeBoundingSphere(); liftBeams.renderOrder = 2; scene.add(liftBeams);
  // teleport gates
  const gm = glowMaterial({ color: new THREE.Color(1.2, 2.4, 3.2) });
  gates.forEach((g, k) => {
    const grp = new THREE.Group(); grp.position.set(g.x, 0, g.z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 0.7, 16, 96), MAT.metal); ring.position.y = 8; grp.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(7.9, 0.18, 8, 96), gm); ring2.position.y = 8; grp.add(ring2);
    const disk = new THREE.Mesh(new THREE.CircleGeometry(6.4, 64), swirlMat); disk.position.y = 8; grp.add(disk);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 1.2, 32), MAT.darkMetal); base.position.y = 0.6; grp.add(base);
    for (const s of [-1, 1]) { const pil = new THREE.Mesh(new THREE.BoxGeometry(1.2, 15, 1.6), MAT.metal); pil.position.set(s * 8.6, 7.5, 0); pil.castShadow = true; grp.add(pil); }
    scene.add(grp); gateObjs.push({ grp, ring2, disk, ...g });
  });
  // maglev ring
  const Rm = HALF * 0.62, Hm = 34;
  const track = new THREE.Mesh(new THREE.TorusGeometry(Rm, 1.4, 8, 720).rotateX(Math.PI / 2), MAT.metal); track.position.y = Hm; track.castShadow = true; scene.add(track);
  const tglow = new THREE.Mesh(new THREE.TorusGeometry(Rm, 0.25, 6, 720).rotateX(Math.PI / 2), glowMaterial({ color: new THREE.Color(0.4, 2.4, 3.2) })); tglow.position.y = Hm - 1.4; scene.add(tglow);
  const np = Math.floor(TAU * Rm / 45);
  const pyl = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 1.4, Hm, 8).translate(0, Hm / 2, 0), MAT.metal, np);
  for (let k = 0; k < np; k++) { const a = k / np * TAU; o.position.set(Math.cos(a) * Rm, 0, Math.sin(a) * Rm); o.updateMatrix(); pyl.setMatrixAt(k, o.matrix); }
  pyl.castShadow = true; pyl.computeBoundingSphere(); scene.add(pyl);
  const cars = [];
  const carGeo = new THREE.CapsuleGeometry(2.1, 14, 6, 16).rotateX(Math.PI / 2);
  const winGeo = new THREE.CapsuleGeometry(2.15, 11, 4, 16, 1).rotateX(Math.PI / 2).scale(1, 0.25, 1).translate(0, 0.9, 0);
  const trainMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, metalness: 0.5, roughness: 0.2 });
  for (let k = 0; k < 7; k++) {
    const g = new THREE.Group(); const b = new THREE.Mesh(carGeo, trainMat); b.castShadow = true; g.add(b);
    const w = new THREE.Mesh(winGeo, glowMaterial({ color: new THREE.Color(0.6, 1.8, 2.6) })); g.add(w); scene.add(g); cars.push(g);
  }
  maglev = { Rm, Hm, cars, a: 0 };
  // mission beacon + checkpoint rings
  beaconMesh = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 900, 24, 1, true).translate(0, 450, 0), beamMat.clone()); beaconMesh.material.uniforms.uTime = U.time; beaconMesh.material.uniforms.uCol = { value: new THREE.Color(3, 2.2, 0.7) };
  beaconMesh.visible = false; beaconMesh.renderOrder = 2; scene.add(beaconMesh);
  beaconRing = new THREE.Mesh(new THREE.TorusGeometry(6, 0.3, 8, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.7) })); beaconRing.visible = false; scene.add(beaconRing);
  for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(9, 0.7, 12, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.7), transparent: true, opacity: k === 0 ? 1 : 0.35 })); r.visible = false; scene.add(r); ckptRings.push(r); }
}

// ================= TRAFFIC =================
const TC = {}, TF = {}, TP = {};
let carBody, carLights, flyBody, flyGlow, pedMesh;
function colorAttr(geo, c) { const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) a.set([c.r, c.g, c.b], k * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
function initAgents(T, n, kind) {
  T.axis = new Uint8Array(n); T.line = new Int16Array(n); T.s = new Float32Array(n); T.dir = new Int8Array(n); T.lane = new Float32Array(n); T.spd = new Float32Array(n); T.alt = new Float32Array(n);
  T.x = new Float32Array(n); T.z = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    T.axis[k] = Math.random() < 0.5 ? 0 : 1; T.line[k] = Math.floor(Math.random() * (N + 1)); T.s[k] = mr(-HALF, HALF); T.dir[k] = Math.random() < 0.5 ? -1 : 1;
    if (kind === 'car') { T.lane[k] = Math.random() < 0.5 ? 2 : 6; T.spd[k] = mr(12, 22); }
    else if (kind === 'fly') { T.lane[k] = mr(3, 7); T.spd[k] = mr(30, 60); T.alt[k] = [62, 92, 128, 175, 235, 310][Math.floor(Math.random() * 6)] + mr(-3, 3); T.s[k] = mr(-HALF - 300, HALF + 300); }
    else { T.lane[k] = (Math.random() < 0.5 ? -1 : 1) * mr(8.8, 10.6); T.spd[k] = mr(1.1, 1.9); }
  }
}
function buildTraffic() {
  const body = mergeGeometries([new RoundedBoxGeometry(2.0, 0.62, 4.4, 2, 0.26).translate(0, 0.72, 0), new RoundedBoxGeometry(1.7, 0.55, 2.3, 2, 0.24).translate(0, 1.2, -0.25)]);
  carBody = new THREE.InstancedMesh(body, MAT.paint, MAXC.cars);
  const lg = mergeGeometries([colorAttr(new THREE.BoxGeometry(1.7, 0.12, 0.1).translate(0, 0.85, 2.22), new THREE.Color(3, 3, 3.3)), colorAttr(new THREE.BoxGeometry(1.8, 0.12, 0.1).translate(0, 0.85, -2.22), new THREE.Color(3, 0.15, 0.2)), colorAttr(new THREE.BoxGeometry(1.6, 0.05, 3.6).translate(0, 0.38, 0), new THREE.Color(0.3, 1.8, 2.6))]);
  carLights = new THREE.InstancedMesh(lg, MAT.glowV, MAXC.cars); carLights.instanceMatrix = carBody.instanceMatrix;
  const cc = new THREE.Color(); const CARC = ['#f4f6f8', '#e6ecef', '#20262e', '#8fb8d0', '#c7d3db', '#d8c49a', '#6fd0e0', '#b04a5a', '#3d6e8f', '#f0f0f0'];
  for (let k = 0; k < MAXC.cars; k++) carBody.setColorAt(k, cc.set(CARC[k % CARC.length]));
  carBody.frustumCulled = carLights.frustumCulled = false; carBody.castShadow = true; carBody.receiveShadow = true;
  scene.add(carBody, carLights);
  initAgents(TC, MAXC.cars, 'car');

  const fb = new THREE.SphereGeometry(1, 18, 10).scale(1.15, 0.5, 2.5);
  flyBody = new THREE.InstancedMesh(fb, MAT.paint, MAXC.fly);
  const fg = mergeGeometries([colorAttr(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 16).translate(0, -0.5, 0), new THREE.Color(0.3, 2.0, 3.2)), colorAttr(new THREE.BoxGeometry(1.4, 0.12, 0.1).translate(0, 0.05, -2.5), new THREE.Color(3, 0.2, 0.3)), colorAttr(new THREE.BoxGeometry(1.0, 0.1, 0.1).translate(0, 0.05, 2.5), new THREE.Color(3, 3, 3))]);
  flyGlow = new THREE.InstancedMesh(fg, MAT.glowV, MAXC.fly); flyGlow.instanceMatrix = flyBody.instanceMatrix;
  for (let k = 0; k < MAXC.fly; k++) flyBody.setColorAt(k, cc.set(CARC[(k * 7) % CARC.length]));
  flyBody.frustumCulled = flyGlow.frustumCulled = false; flyBody.castShadow = true;
  scene.add(flyBody, flyGlow);
  initAgents(TF, MAXC.fly, 'fly');

  const pg = mergeGeometries([new THREE.CapsuleGeometry(0.21, 0.95, 3, 8).translate(0, 0.72, 0), new THREE.SphereGeometry(0.15, 8, 6).translate(0, 1.6, 0)]);
  pedMesh = new THREE.InstancedMesh(pg, MAT.cloth, MAXC.peds);
  for (let k = 0; k < MAXC.peds; k++) pedMesh.setColorAt(k, cc.setHSL(Math.random(), mr(0.2, 0.7), mr(0.35, 0.85)));
  pedMesh.frustumCulled = false; pedMesh.castShadow = true;
  scene.add(pedMesh);
  initAgents(TP, MAXC.peds, 'ped');
}
function setM(arr, i, x, y, z, yaw, s) {
  const c = Math.cos(yaw) * s, sn = Math.sin(yaw) * s, o = i * 16;
  arr[o] = c; arr[o + 1] = 0; arr[o + 2] = -sn; arr[o + 3] = 0; arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0;
  arr[o + 8] = sn; arr[o + 9] = 0; arr[o + 10] = c; arr[o + 11] = 0; arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
}
// "Life bubble": traffic and pedestrians live around the player instead of being spread thin over the
// whole city — anyone who drifts too far away is moved to a street near you (out of sight).
const BUB = { x: 0, z: 0, on: true };
const BUB_R = { ped: 240, car: 520, fly: 1100 }, BUB_MIN = { ped: 70, car: 140, fly: 250 };
function respawnAgent(T, k, kind) {
  const R = BUB_R[kind], mn = BUB_MIN[kind];
  for (let tries = 0; tries < 4; tries++) {
    const ax = Math.random() < 0.5 ? 0 : 1, across = ax === 0 ? BUB.z : BUB.x, along = ax === 0 ? BUB.x : BUB.z;
    const li = clamp(Math.round((across + HALF) / B) + Math.round(mr(-R, R) / B), 0, N);
    const s = clamp(along + mr(-R, R), -HALF + 2, HALF - 2);
    const lineC = rc(li), px = ax === 0 ? s : lineC, pz = ax === 0 ? lineC : s;
    const d = Math.hypot(px - BUB.x, pz - BUB.z);
    if (d < mn && tries < 3) continue;
    T.axis[k] = ax; T.line[k] = li; T.s[k] = s; T.dir[k] = Math.random() < 0.5 ? -1 : 1;
    return;
  }
}
function stepAgents(T, n, dt, kind, mesh, t) {
  const arr = mesh.instanceMatrix.array;
  const R2 = (BUB_R[kind] * 1.15) ** 2;
  for (let k = 0; k < n; k++) {
    if (BUB.on && (T.x[k] - BUB.x) ** 2 + (T.z[k] - BUB.z) ** 2 > R2) respawnAgent(T, k, kind);
    const s = T.s[k], dir = T.dir[k], ns = s + T.spd[k] * dir * dt;
    if (kind !== 'fly') {
      const a = Math.floor((s + HALF) / B), b = Math.floor((ns + HALF) / B);
      if (a !== b) {
        const m = dir > 0 ? b : a;
        const edge = m <= 0 || m >= N;
        if (edge || Math.random() < 0.27) {
          const cross = rc(T.line[k]);
          T.axis[k] = 1 - T.axis[k]; T.line[k] = clamp(m, 0, N); T.s[k] = cross;
          let nd = Math.random() < 0.5 ? -1 : 1; if (T.line[k] <= 0 && false) nd = 1;
          if (cross <= -HALF + 1) nd = 1; else if (cross >= HALF - 1) nd = -1;
          T.dir[k] = nd;
        } else T.s[k] = ns;
      } else T.s[k] = ns;
    } else {
      T.s[k] = ns; if (ns > HALF + 400) T.s[k] = -HALF - 400; else if (ns < -HALF - 400) T.s[k] = HALF + 400;
    }
    const ax = T.axis[k], d = T.dir[k], lane = kind === 'ped' ? T.lane[k] : T.lane[k] * d, base = rc(T.line[k]);
    let x, z, yaw;
    if (ax === 0) { x = T.s[k]; z = base + lane; yaw = d > 0 ? Math.PI / 2 : -Math.PI / 2; }
    else { x = base - lane; z = T.s[k]; yaw = d > 0 ? 0 : Math.PI; }
    T.x[k] = x; T.z[k] = z;
    let y = 0; if (kind === 'car') y = 0.25 + Math.sin(t * 2 + k) * 0.05; else if (kind === 'fly') y = T.alt[k] + Math.sin(t * 1.3 + k) * 0.6; else y = Math.abs(Math.sin(t * 9 * T.spd[k] + k)) * 0.06;
    setM(arr, k, x, y, z, yaw, 1);
  }
  mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
}
