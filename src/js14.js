// ================= STUDY SCREEN =================
// A real, working study page (subjects, notes that save, a focus timer, a to-do list) with its own tab
// title and icon. The page opens on it; one key bind (default ` backquote, changeable in the pause menu)
// switches between the study page and the game. Switching to study pauses, mutes and stops rendering.
var studyOn = false;
const SD_KEY = 'aeth_study';
const STD = (() => { try { return Object.assign({ start: true, code: 'claude', sub: 'science', notes: {}, todo: null, mins: 25 }, JSON.parse(localStorage.getItem(SD_KEY) || '{}')); } catch (e) { return { start: true, code: 'claude', sub: 'science', notes: {}, todo: null, mins: 25 }; } })();
const saveStudy = () => { try { localStorage.setItem(SD_KEY, JSON.stringify(STD)); } catch (e) { } };
const SD_SUBJECTS = [
  { id: 'math', name: 'Mathematics', chap: 'Unit 6 · Quadratic Functions', col: '#3b6fd8', notes: `Quadratic functions — key ideas\n\nStandard form: f(x) = ax² + bx + c\n• a > 0 → parabola opens up (minimum); a < 0 → opens down (maximum)\n• y-intercept is c\n\nVertex form: f(x) = a(x − h)² + k\n• vertex at (h, k), axis of symmetry x = h\n• to convert: complete the square\n\nFactored form: f(x) = a(x − r₁)(x − r₂)\n• roots / x-intercepts are r₁ and r₂\n\nQuadratic formula: x = (−b ± √(b² − 4ac)) / 2a\nDiscriminant D = b² − 4ac\n• D > 0 → two real roots\n• D = 0 → one repeated root\n• D < 0 → no real roots\n\nPractice: 6.3 #4, 7, 12, 15 · 6.4 #2–10 even` },
  { id: 'science', name: 'Biology', chap: 'Chapter 7 · Cells & Energy', col: '#2e9e5b', notes: `Photosynthesis vs. cellular respiration\n\nPhotosynthesis (chloroplasts)\n6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂\n• Light-dependent reactions — thylakoid membranes; make ATP + NADPH, split water, release O₂\n• Calvin cycle — stroma; uses ATP + NADPH to fix CO₂ into glucose\n\nCellular respiration (mitochondria)\nC₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + ATP\n1. Glycolysis — cytoplasm, 2 ATP\n2. Krebs cycle — matrix, 2 ATP\n3. Electron transport chain — inner membrane, ~34 ATP\n\nThey are opposite processes: the products of one are the reactants of the other.\n\nVocab to review: chlorophyll, stomata, ATP synthase, fermentation (anaerobic)` },
  { id: 'history', name: 'History', chap: 'Unit 4 · The Industrial Revolution', col: '#b5652d', notes: `Causes of the Industrial Revolution (Britain, c. 1760–1840)\n\n• Agricultural revolution → more food, larger population, workers move to cities\n• Natural resources: coal and iron ore\n• Capital from trade and banking; stable government\n• Inventions: spinning jenny (1764), water frame, steam engine improved by James Watt (1769)\n\nEffects\n• Factory system and urbanisation\n• Poor working conditions → child labour laws, unions\n• Growth of railways (Liverpool–Manchester, 1830)\n• Rise of the middle class\n\nEssay question: “Was the Industrial Revolution a positive change?” — use at least 3 pieces of evidence.` },
  { id: 'english', name: 'English', chap: 'Unit 3 · Persuasive Writing', col: '#8a3fb0', notes: `Persuasive essay structure\n\n1. Introduction — hook, background, clear thesis\n2. Body paragraphs (PEEL)\n   Point · Evidence · Explanation · Link back to the thesis\n3. Counter-argument + rebuttal\n4. Conclusion — restate thesis in new words, call to action\n\nPersuasive techniques\n• Ethos (credibility), pathos (emotion), logos (logic and evidence)\n• Rhetorical questions, rule of three, repetition\n\nDraft due Friday — topic: should schools start later in the morning?` },
  { id: 'chem', name: 'Chemistry', chap: 'Chapter 4 · Chemical Bonding', col: '#c23a54', notes: `Types of bonds\n\nIonic — metal + non-metal, electrons transferred, high melting point, conducts when molten/dissolved (e.g. NaCl)\nCovalent — non-metals share electrons; single, double, triple bonds (e.g. H₂O, CO₂)\nMetallic — sea of delocalised electrons; malleable, conducts electricity\n\nElectronegativity difference\n• > 1.7 → mostly ionic\n• 0.4 – 1.7 → polar covalent\n• < 0.4 → non-polar covalent\n\nVSEPR shapes: linear (180°), trigonal planar (120°), tetrahedral (109.5°), bent (104.5° in water)` },
];
if (!Array.isArray(STD.todo)) STD.todo = [{ t: 'Finish math practice 6.3', d: false }, { t: 'Review biology vocab', d: true }, { t: 'Outline persuasive essay', d: false }, { t: 'Read history pages 112–120', d: false }];

// ---------- build the page ----------
const sdEl = document.createElement('div'); sdEl.id = 'study'; sdEl.className = 'hidden';
sdEl.innerHTML = `
<header class="sd-top"><div class="sd-logo"><svg viewBox="0 0 24 24" width="26" height="26"><rect x="4" y="2" width="16" height="20" rx="2" fill="#3b6fd8"/><rect x="7" y="6" width="10" height="1.6" fill="#fff"/><rect x="7" y="10" width="10" height="1.6" fill="#fff"/><rect x="7" y="14" width="7" height="1.6" fill="#fff"/></svg><b>Study Notes</b></div>
  <div class="sd-timer"><span id="sdTime">25:00</span><button id="sdStart">Start focus</button><button id="sdReset" class="lite">Reset</button><select id="sdMins"><option>15</option><option>25</option><option>45</option><option>60</option></select><small>min</small></div>
  <div class="sd-saved" id="sdSaved">All changes saved</div></header>
<div class="sd-body">
  <nav class="sd-nav"><div class="sd-h">SUBJECTS</div><div id="sdSubs"></div><div class="sd-h" style="margin-top:18px">TO-DO</div><div id="sdTodo"></div><div class="sd-add"><input id="sdNew" placeholder="Add a task…" maxlength="80"><button id="sdAdd">+</button></div></nav>
  <main class="sd-main"><div class="sd-chap" id="sdChap"></div><h1 id="sdTitle"></h1><textarea id="sdNotes" spellcheck="true"></textarea><div class="sd-foot" id="sdFoot"></div></main>
</div>`;
document.body.appendChild(sdEl);
const SD_FAV_S = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="4" y="2" width="16" height="20" rx="2" fill="#3b6fd8"/><rect x="7" y="6" width="10" height="1.6" fill="#fff"/><rect x="7" y="10" width="10" height="1.6" fill="#fff"/><rect x="7" y="14" width="7" height="1.6" fill="#fff"/></svg>');
const SD_FAV_G = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 1 22 12 12 23 2 12z" fill="#5ee7ff"/><path d="M12 6 17 12 12 18 7 12z" fill="#02121c"/></svg>');
let sdFav = document.querySelector('link[rel~="icon"]'); if (!sdFav) { sdFav = document.createElement('link'); sdFav.rel = 'icon'; document.head.appendChild(sdFav); }
const SD_GAME_TITLE = document.title;
const sdSubOf = () => SD_SUBJECTS.find(s => s.id === STD.sub) || SD_SUBJECTS[0];
function renderStudy() {
  const s = sdSubOf();
  $('sdSubs').innerHTML = SD_SUBJECTS.map(x => `<button class="sd-sub ${x.id === s.id ? 'on' : ''}" data-sub="${x.id}" style="--sc:${x.col}"><i></i>${x.name}</button>`).join('');
  $('sdChap').textContent = s.chap; $('sdChap').style.color = s.col; $('sdTitle').textContent = `${s.name} notes`;
  $('sdNotes').value = STD.notes[s.id] != null ? STD.notes[s.id] : s.notes;
  const words = $('sdNotes').value.trim().split(/\s+/).filter(Boolean).length;
  $('sdFoot').textContent = `${words} words · last edited today`;
  $('sdTodo').innerHTML = STD.todo.map((t, i) => `<label class="sd-td ${t.d ? 'done' : ''}"><input type="checkbox" data-td="${i}" ${t.d ? 'checked' : ''}><span>${escH(t.t)}</span><button data-tdx="${i}" title="Remove">×</button></label>`).join('');
  if (studyOn) document.title = `${s.name} — Study Notes`;
  sdEl.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { STD.sub = b.dataset.sub; saveStudy(); renderStudy(); });
  sdEl.querySelectorAll('[data-td]').forEach(c => c.onchange = () => { STD.todo[+c.dataset.td].d = c.checked; saveStudy(); renderStudy(); });
  sdEl.querySelectorAll('[data-tdx]').forEach(b => b.onclick = (e) => { e.preventDefault(); STD.todo.splice(+b.dataset.tdx, 1); saveStudy(); renderStudy(); });
}
let notesSaveT = 0;
$('sdNotes').oninput = () => { STD.notes[sdSubOf().id] = $('sdNotes').value; $('sdSaved').textContent = 'Saving…'; clearTimeout(notesSaveT); notesSaveT = setTimeout(() => { saveStudy(); $('sdSaved').textContent = 'All changes saved'; const w = $('sdNotes').value.trim().split(/\s+/).filter(Boolean).length; $('sdFoot').textContent = `${w} words · last edited just now`; }, 500); };
const sdAddTask = () => { const v = $('sdNew').value.trim(); if (!v) return; STD.todo.push({ t: v.slice(0, 80), d: false }); $('sdNew').value = ''; saveStudy(); renderStudy(); };
$('sdAdd').onclick = sdAddTask; $('sdNew').onkeydown = (e) => { if (e.key === 'Enter') sdAddTask(); };
// focus timer
let sdLeft = STD.mins * 60, sdRun = false, sdInt = 0;
const sdFmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
$('sdMins').value = String(STD.mins);
const sdShowT = () => { $('sdTime').textContent = sdFmt(sdLeft); $('sdStart').textContent = sdRun ? 'Pause' : (sdLeft < STD.mins * 60 ? 'Resume' : 'Start focus'); };
$('sdStart').onclick = () => { sdRun = !sdRun; clearInterval(sdInt); if (sdRun) sdInt = setInterval(() => { sdLeft = Math.max(0, sdLeft - 1); if (!sdLeft) { sdRun = false; clearInterval(sdInt); $('sdSaved').textContent = 'Focus session complete — take a 5 minute break'; } sdShowT(); }, 1000); sdShowT(); };
$('sdReset').onclick = () => { sdRun = false; clearInterval(sdInt); sdLeft = STD.mins * 60; sdShowT(); };
$('sdMins').onchange = () => { STD.mins = +$('sdMins').value; saveStudy(); if (!sdRun) { sdLeft = STD.mins * 60; sdShowT(); } };
sdShowT();

// ---------- switching ----------
let sdVolB = null;
function showStudy() {
  if (studyOn) return; studyOn = true;
  if (running && !paused) openPanel('pause');
  if (document.pointerLockElement) document.exitPointerLock();
  mouseDown = false; for (const k in keys) keys[k] = false;
  if (AU.master) { sdVolB = AU.master.gain.value; AU.master.gain.value = 0; }
  sdEl.classList.remove('hidden'); renderStudy();
  document.title = `${sdSubOf().name} — Study Notes`; sdFav.href = SD_FAV_S;
}
function showGame() {
  if (!studyOn) return; studyOn = false;
  sdEl.classList.add('hidden');
  document.title = SD_GAME_TITLE; sdFav.href = SD_FAV_G;
  if (AU.master) AU.master.gain.value = sdVolB != null ? sdVolB : S.vol;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
// one key bind (default ` backquote) toggles study page <-> game, from anywhere
if (!STD.bind || typeof STD.bind.code !== 'string') STD.bind = { code: 'Backquote', ctrl: false, alt: false, shift: false, meta: false };
const sdKeyLabel = (b) => [b.ctrl && 'Ctrl', b.alt && (/Mac/i.test(navigator.platform) ? 'Option' : 'Alt'), b.shift && 'Shift', b.meta && (/Mac/i.test(navigator.platform) ? '⌘' : 'Win'), ({ Backquote: '`', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Minus: '-', Equal: '=', Space: 'Space', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'Page Up', PageDown: 'Page Down' }[b.code] || b.code.replace(/^Key|^Digit|^Numpad/, (m) => m === 'Numpad' ? 'Num ' : ''))].filter(Boolean).join(' + ');
const sdHit = (e, b) => e.code === b.code && !!e.ctrlKey === !!b.ctrl && !!e.altKey === !!b.alt && !!e.shiftKey === !!b.shift && !!e.metaKey === !!b.meta;
let sdCapture = false;
addEventListener('keydown', (e) => {
  if (sdCapture) return; // the settings button is listening for a new key
  if (sdHit(e, STD.bind) && !e.repeat) {
    const tag = e.target && e.target.tagName, plain = !STD.bind.ctrl && !STD.bind.alt && !STD.bind.meta;
    // in the game, a plain key typed into chat stays as text; on the study page it always switches
    if (!studyOn && plain && (tag === 'INPUT' || tag === 'TEXTAREA') && e.target.id !== 'chatIn') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (studyOn) showGame(); else showStudy();
    return;
  }
  if (studyOn) e.stopImmediatePropagation(); // the game never sees keys while the study page is up
}, true);
// settings (pause menu)
function syncStudyUI() { $('sStudyStart').checked = !!STD.start; $('sStudyKey').textContent = sdKeyLabel(STD.bind); }
$('sStudyStart').onchange = () => { STD.start = $('sStudyStart').checked; saveStudy(); };
$('sStudyBind').onclick = () => {
  sdCapture = true; $('sStudyKey').textContent = 'Press a key…'; $('sStudyBind').textContent = 'ESC TO CANCEL';
  const grab = (e) => {
    if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(e.code)) return; // wait for the real key
    e.preventDefault(); e.stopImmediatePropagation();
    removeEventListener('keydown', grab, true); sdCapture = false; $('sStudyBind').textContent = 'CHANGE KEY';
    if (e.code === 'Escape' && !e.ctrlKey && !e.altKey && !e.metaKey) { syncStudyUI(); return; }
    const b = { code: e.code, ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey };
    const plain = !b.ctrl && !b.alt && !b.meta;
    if (plain && ((KB[e.code] && KB[e.code][1] !== 'Study') || ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Escape', 'Enter', 'Tab'].includes(e.code))) { toast(`${sdKeyLabel(b)} is already a game key — pick another, or hold Ctrl/Alt with it`, 'red'); syncStudyUI(); return; }
    STD.bind = b; saveStudy(); syncStudyUI(); refreshStudyKB(); toast(`Study switch key: ${sdKeyLabel(b)}`, 'gold');
  };
  addEventListener('keydown', grab, true);
};
$('sStudyNow').onclick = () => showStudy();
function refreshStudyKB() {
  for (const k in KB) if (KB[k][1] === 'Study') delete KB[k];
  const b = STD.bind; if (!b.ctrl && !b.alt && !b.meta && !b.shift) KB[b.code] = ['menu', 'Study', 'Switch between the game and the study screen (pauses and mutes the game).', 'fcjm'];
}
refreshStudyKB();
syncStudyUI();
sdFav.href = SD_FAV_G;
if (STD.start) showStudy();
Object.assign(window.__AETH, { showStudy, showGame, STD, get studyOn() { return studyOn; } });
