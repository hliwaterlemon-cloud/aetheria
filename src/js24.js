// ================= SOUND & MUSIC =================
// Everything is synthesised live with Web Audio (no downloads): an adaptive soundtrack whose mood follows the game
// (city day/night, combat, indoors, arenas, Sky Royale), layered weapon/explosion/impact sounds with room reverb,
// footsteps, engine and tyre sounds, city ambience and UI clicks.
S.music = S.music ?? 0.55; S.sfx = S.sfx ?? 1;
const SND = { ready: false, bus: null, verb: null, musicG: null, sfxG: null, mood: 'city', intensity: 0, beat: 0, next: 0, bar: 0, step: 0, lastCombat: -99, chord: 0, layers: {} };
function sndInit() {
  if (SND.ready || !AU.ctx) return;
  const c = AU.ctx;
  // master chain: sfx + music -> compressor -> master
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2; comp.connect(AU.master);
  SND.sfxG = c.createGain(); SND.sfxG.gain.value = S.sfx; SND.sfxG.connect(comp);
  SND.musicG = c.createGain(); SND.musicG.gain.value = S.music * 0.8; SND.musicG.connect(comp);
  // generated reverb impulse
  const len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  SND.verb = c.createConvolver(); SND.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.28; SND.verb.connect(vg); vg.connect(comp);
  SND.verbSend = c.createGain(); SND.verbSend.gain.value = 1; SND.verbSend.connect(SND.verb);
  // music delay (echo) for the arp
  SND.delay = c.createDelay(1); SND.delay.delayTime.value = 0.375; const fb = c.createGain(); fb.gain.value = 0.32; const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2400;
  SND.delay.connect(dl); dl.connect(fb); fb.connect(SND.delay); dl.connect(SND.musicG);
  // city ambience bed
  const amb = (freq, q, type, vol) => { const s = c.createBufferSource(); s.buffer = AU.noiseBuf; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = c.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(SND.sfxG); s.start(); return { f, g }; };
  SND.traffic = amb(160, 0.6, 'lowpass', 0); SND.hum = amb(90, 4, 'bandpass', 0); SND.tyre = amb(1800, 3, 'bandpass', 0);
  // route the old one-shot helpers through the new bus so everything shares the compressor + reverb
  const oldZap = AU.zap.bind(AU), oldNoise = AU.noise.bind(AU);
  AU.zap = function (f = 900, dur = 0.12, vol = 0.12, type = 'square') { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f * 0.25), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(SND.sfxG); g.connect(SND.verbSend); o.start(t); o.stop(t + dur + 0.02); };
  AU.noise = function (dur = 0.6, vol = 0.4, freq = 800, type = 'lowpass', delay = 0) { if (!this.ctx) return; const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = this.noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.15), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(SND.sfxG); g.connect(SND.verbSend); s.start(t); s.stop(t + dur + 0.05); };
  void oldZap; void oldNoise;
  SND.ready = true; SND.next = c.currentTime + 0.2;
}
// ---------- one-shot instruments ----------
function osc(type, f, t, dur, vol, dest, f2, attack = 0.005) {
  const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); return g;
}
function nz(t, dur, vol, freq, type, dest, q = 0.8, f2) {
  const c = AU.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.noiseBuf; s.playbackRate.value = 0.7 + Math.random() * 0.6;
  f.type = type; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur); f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05); return g;
}
// ---------- sound effects ----------
AU.shot = function (tier = 2) {
  if (!SND.ready) return; const t = AU.ctx.currentTime, v = 0.9 + Math.random() * 0.2, out = SND.sfxG;
  const base = 1500 + tier * 160;
  osc('square', base * v, t, 0.09, 0.05, out, base * 0.22); osc('sawtooth', base * 0.5 * v, t, 0.12, 0.035, out, 90);
  osc('sine', 140, t, 0.1, 0.12, out, 45); nz(t, 0.05, 0.08, 5000, 'highpass', out);
  const s = nz(t, 0.12, 0.03, 2500, 'bandpass', SND.verbSend, 1.2); void s;
};
AU.enemyShot = function (dist) { if (!SND.ready) return; const t = AU.ctx.currentTime, k = clamp(1 - dist / 260, 0, 1); if (k <= 0) return; osc('sawtooth', 700, t, 0.12, 0.05 * k, SND.sfxG, 180); nz(t, 0.08, 0.03 * k, 1800, 'bandpass', SND.verbSend, 2); };
AU.boom = function (big = 1, dist = 0) {
  if (!SND.ready) return; const t = AU.ctx.currentTime + Math.min(1.5, dist / 340), k = clamp(1.1 - dist / 900, 0.1, 1), out = SND.sfxG;
  osc('sine', 90 * (1.2 - Math.min(big, 2) * 0.2), t, 0.9 * big, 0.5 * k, out, 28, 0.003);
  nz(t, 1.3 * Math.min(big, 1.8), 0.5 * k, 1400, 'lowpass', out, 0.7, 120);
  nz(t, 0.25, 0.3 * k, 4000, 'highpass', out);
  for (let i = 0; i < 5; i++) nz(t + 0.08 + Math.random() * 0.5, 0.08, 0.08 * k, 2500 + Math.random() * 2000, 'bandpass', SND.verbSend, 3);
  nz(t, 1.8, 0.25 * k, 600, 'lowpass', SND.verbSend, 0.5, 80);
};
AU.hit = function () { if (!SND.ready) return; const t = AU.ctx.currentTime; osc('triangle', 2200, t, 0.05, 0.06, SND.sfxG, 1400); osc('sine', 3300, t + 0.02, 0.05, 0.03, SND.sfxG); };
AU.kill = function () { if (!SND.ready) return; const t = AU.ctx.currentTime; osc('triangle', 880, t, 0.12, 0.07, SND.sfxG); osc('triangle', 1320, t + 0.07, 0.18, 0.07, SND.sfxG); osc('sine', 1760, t + 0.14, 0.3, 0.05, SND.verbSend); };
AU.hurt = function () { if (!SND.ready) return; const t = AU.ctx.currentTime; osc('sine', 180, t, 0.18, 0.2, SND.sfxG, 70); nz(t, 0.15, 0.12, 900, 'lowpass', SND.sfxG); };
AU.step = function (hard) { if (!SND.ready) return; const t = AU.ctx.currentTime; nz(t, 0.07, hard ? 0.09 : 0.05, hard ? 900 : 1600 + Math.random() * 600, 'bandpass', SND.sfxG, 1.5); osc('sine', 85 + Math.random() * 20, t, 0.06, hard ? 0.09 : 0.04, SND.sfxG, 50); };
AU.land = function (v) { if (!SND.ready) return; const t = AU.ctx.currentTime, k = clamp(v / 25, 0.2, 1); osc('sine', 110, t, 0.25, 0.25 * k, SND.sfxG, 40); nz(t, 0.2, 0.2 * k, 700, 'lowpass', SND.sfxG); };
AU.ui = function (open) { if (!SND.ready) return; const t = AU.ctx.currentTime; osc('sine', open ? 660 : 520, t, 0.06, 0.04, SND.sfxG, open ? 990 : 390); };
AU.pickup = function () { if (!SND.ready) return; const t = AU.ctx.currentTime; [784, 988, 1175].forEach((f, i) => osc('triangle', f, t + i * 0.05, 0.14, 0.05, SND.sfxG)); };
// chime: softer bell with reverb
AU.chime = function (f1 = 880, f2 = 1320) { if (!SND.ready) { return; } const t = AU.ctx.currentTime; osc('sine', f1, t, 0.5, 0.07, SND.sfxG); osc('sine', f1 * 2.01, t, 0.3, 0.015, SND.sfxG); osc('sine', f2, t + 0.09, 0.7, 0.07, SND.sfxG); osc('sine', f2, t + 0.09, 1.2, 0.03, SND.verbSend); };

// ---------- adaptive music ----------
// moods pick scale, tempo, chord loop and which layers play; intensity (0..1) adds drums/bass drive in fights
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const MOODS = {
  city:   { bpm: 92,  root: 57, chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [-9, -5, -2, 3], [-2, 2, 5, 9]], pad: 1, arp: 1, drums: 0.5, bass: 0.7, bright: 1800 },
  night:  { bpm: 84,  root: 52, chords: [[0, 3, 7, 14], [-4, 0, 3, 10], [-7, -3, 0, 7], [-5, -1, 2, 7]], pad: 1, arp: 0.7, drums: 0.25, bass: 0.6, bright: 1100 },
  indoor: { bpm: 80,  root: 60, chords: [[0, 4, 7, 11], [-3, 0, 4, 9], [-7, -3, 0, 4], [-5, -1, 2, 7]], pad: 0.7, arp: 0.5, drums: 0.35, bass: 0.5, bright: 900 },
  combat: { bpm: 124, root: 50, chords: [[0, 3, 7, 12], [-2, 2, 5, 10], [-4, 0, 3, 8], [-5, -1, 2, 7]], pad: 0.6, arp: 1, drums: 1, bass: 1, bright: 2600 },
  arena:  { bpm: 132, root: 52, chords: [[0, 3, 7, 12], [3, 7, 10, 15], [-2, 2, 5, 10], [-4, 0, 3, 8]], pad: 0.5, arp: 1, drums: 1, bass: 1, bright: 3000 },
  royale: { bpm: 112, root: 49, chords: [[0, 3, 7, 10], [1, 5, 8, 13], [-2, 2, 5, 9], [0, 3, 6, 10]], pad: 0.9, arp: 0.8, drums: 0.8, bass: 1, bright: 2000 },
};
function pickMood() {
  if (studyOn) return null;
  if (RY.on) return 'royale';
  if (AR.cur) return 'arena';
  if (IN.active) return 'indoor';
  const near = drones.some(d => !d.ally && !d.practice && d.g.position.distanceTo(curPos()) < 220);
  if (near || U.time.value - SND.lastCombat < 8) return 'combat';
  return (W.hour < 6 || W.hour > 19.5) ? 'night' : 'city';
}
function scheduleMusic() {
  const c = AU.ctx; if (!SND.ready || !c) return;
  const want = running ? pickMood() : 'city';
  if (want !== SND.mood && want) { SND.moodNext = want; }
  const M = MOODS[SND.mood] || MOODS.city, spb = 60 / M.bpm / 4; // 16th notes
  while (SND.next < c.currentTime + 0.25) {
    const t = SND.next, st = SND.step % 16;
    if (st === 0 && SND.step % 64 === 0 && SND.moodNext && SND.moodNext !== SND.mood) { SND.mood = SND.moodNext; SND.chord = 0; }
    const Mm = MOODS[SND.mood] || MOODS.city;
    if (st === 0) SND.chord = Math.floor(SND.step / 32) % 4;
    const ch = Mm.chords[SND.chord], root = Mm.root, inten = SND.intensity, out = SND.musicG;
    // pad (start of each 2-bar chord)
    if (SND.step % 32 === 0 && Mm.pad) for (const iv of ch) {
      for (const det of [-6, 6]) {
        const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = NOTE(root + 12 + iv); o.detune.value = det;
        f.type = 'lowpass'; f.frequency.value = Mm.bright * 0.6; f.Q.value = 0.5; const dur = spb * 32;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.018 * Mm.pad, t + 0.8); g.gain.setValueAtTime(0.018 * Mm.pad, t + dur - 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
        o.connect(f); f.connect(g); g.connect(out); g.connect(SND.verbSend); o.start(t); o.stop(t + dur + 0.5);
      }
    }
    // bass
    if (Mm.bass && (st % 4 === 0 || (inten > 0.5 && st % 2 === 0))) { const n = root - 12 + ch[0] + (st === 12 && Math.random() < 0.4 ? 7 : 0); const g = osc('square', NOTE(n), t, spb * (inten > 0.5 ? 1.6 : 3.4), 0.05 * Mm.bass, out); void g; osc('sine', NOTE(n - 12), t, spb * 3, 0.08 * Mm.bass, out); }
    // arpeggio (echoed)
    if (Mm.arp && (st % 2 === 0 || inten > 0.6)) { const seq = [0, 1, 2, 3, 2, 1, 3, 0]; const iv = ch[seq[(SND.step >> (inten > 0.6 ? 0 : 1)) % 8]]; const g = osc('triangle', NOTE(root + 24 + iv), t, spb * 1.6, 0.03 * Mm.arp, out); g.connect(SND.delay); }
    // drums
    const dv = Mm.drums * (0.35 + 0.65 * inten);
    if (dv > 0.05) {
      if (st % 4 === 0 && (st === 0 || st === 8 || inten > 0.4 || SND.mood === 'arena')) { osc('sine', 150, t, 0.28, 0.32 * dv, out, 42, 0.002); }
      if (st === 4 || st === 12) { nz(t, 0.16, 0.12 * dv, 1800, 'bandpass', out, 0.8); osc('triangle', 220, t, 0.08, 0.05 * dv, out, 140); }
      if (st % 2 === 0 || inten > 0.7) nz(t, 0.035, (st % 4 === 2 ? 0.05 : 0.025) * dv, 9000, 'highpass', out);
    }
    SND.next += spb; SND.step++;
  }
}
// combat tracking + ambience + footsteps
let stepAcc = 0, wasGround = true, fallV = 0;
setInterval(() => {
  if (!AU.ctx) return; sndInit(); if (!SND.ready) return;
  SND.musicG.gain.setTargetAtTime((S.music ?? 0.55) * 0.8 * (studyOn ? 0 : 1), AU.ctx.currentTime, 0.4);
  SND.sfxG.gain.setTargetAtTime(S.sfx ?? 1, AU.ctx.currentTime, 0.1);
  const combat = SND.mood === 'combat' || SND.mood === 'arena' || (SND.mood === 'royale' && RY.left < 10);
  SND.intensity += ((combat ? 1 : SND.mood === 'royale' ? 0.5 : 0.1) - SND.intensity) * 0.05;
  scheduleMusic();
  if (!running || paused) { AU.set(SND.traffic.g, 0, 0.3); AU.set(SND.tyre.g, 0, 0.1); return; }
  const p = curPos(), alt = p.y;
  AU.set(SND.traffic.g, IN.active || AR.cur ? 0 : 0.11 * clamp(1 - alt / 300, 0.15, 1), 0.6);
  AU.set(SND.hum.g, IN.active ? 0.05 : 0, 0.5);
  const drift = P.mode === 'car' && STUNT.drifting;
  AU.set(SND.tyre.g, drift ? 0.08 : 0, 0.08);
}, 50);
// birds and horns now and then
setInterval(() => {
  if (!SND.ready || !running || paused || IN.active) return; const t = AU.ctx.currentTime, day = W.hour > 6 && W.hour < 19;
  if (day && curPos().y < 40 && Math.random() < 0.5) { const f = 2600 + Math.random() * 1600; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) osc('sine', f, t + i * 0.09, 0.07, 0.012, SND.sfxG, f * 1.25); }
  if (curPos().y < 20 && !AR.cur && Math.random() < 0.15) { const f = 330 + Math.random() * 80; osc('square', f, t, 0.35, 0.006, SND.verbSend); osc('square', f * 1.26, t, 0.35, 0.005, SND.verbSend); }
}, 2400);
// hook gameplay events
const _fireBoltSnd = fireBolt;
fireBolt = function (from, dir, enemy, dmg, speed, o = {}) {
  const r = _fireBoltSnd(from, dir, enemy, dmg, speed, o);
  if (enemy && !o.prac && SND.ready) AU.enemyShot(from.distanceTo(camera.position));
  if (enemy && from.distanceTo(curPos()) < 220) SND.lastCombat = U.time.value;
  return r;
};
const _explodeSnd = explode;
explode = function (p, big = 1) {
  const n = AU.noise; AU.noise = () => { }; try { _explodeSnd(p, big); } finally { AU.noise = n; }
  AU.boom(big, p.distanceTo(camera.position));
};
const _hurtPlayerSnd = hurtPlayer; hurtPlayer = function (dmg, from) { const hp = P.hp; _hurtPlayerSnd(dmg, from); if (P.hp < hp) { AU.hurt(); SND.lastCombat = U.time.value; } };
const _hitDroneSnd = hitDrone; hitDrone = function (d, dmg, p) { const alive = d && d.hp > 0; _hitDroneSnd(d, dmg, p); if (alive) { AU.hit(); SND.lastCombat = U.time.value; if (d.hp <= 0) AU.kill(); } };
const _openPanelSnd = openPanel; openPanel = function (id) { _openPanelSnd(id); if (id !== 'pause') AU.ui(true); };
const _closePanelSnd = closePanel; closePanel = function (id) { const was = !$(id).classList.contains('hidden'); _closePanelSnd(id); if (was) AU.ui(false); };
const _updateFootSnd = updateFoot;
updateFoot = function (dt) {
  const vy = P.vel.y; _updateFootSnd(dt);
  const sp = Math.hypot(P.vel.x, P.vel.z);
  if (P.onGround) {
    if (!wasGround && fallV < -9) AU.land(-fallV);
    stepAcc += sp * dt; const stride = sp > 9 ? 2.3 : 1.7; if (stepAcc > stride) { stepAcc = 0; AU.step(sp > 9); }
  } else stepAcc = 0;
  wasGround = P.onGround; fallV = vy;
};
// settings: music & effects volume sliders in the pause menu
function addSoundSettings() {
  const host = $('sStudyStart') ? $('sStudyStart').closest('.set') : null; if (!host || $('sMusic')) return;
  for (const [id, label, key] of [['sMusic', 'Music volume', 'music'], ['sSfx', 'Effects volume', 'sfx']]) {
    const row = document.createElement('div'); row.className = 'set'; row.innerHTML = `${label} <input type="range" id="${id}" min="0" max="1" step="0.05" style="width:160px">`;
    host.parentNode.insertBefore(row, host); $(id).value = S[key]; $(id).oninput = () => { S[key] = +$(id).value; saveSettings(); };
  }
}
setTimeout(addSoundSettings, 0);
const _openPanelSnd2 = openPanel; openPanel = function (id) { _openPanelSnd2(id); if (id === 'pause') addSoundSettings(); };
// start audio on first interaction anywhere (browsers need a click first)
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { AU.init(); sndInit(); if (AU.ctx && AU.ctx.state === 'suspended') AU.ctx.resume(); }, { passive: true });
Object.assign(window.__AETH, { SND, sndInit, pickMood, AU, explode, makePlayerModel, makeCarModel, makeJetModel, makeDroneModel, THREE });
