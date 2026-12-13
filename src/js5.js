
// ================= SAVE CODES =================
const B64U = {
  enc(u) { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const b = atob(str); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; },
};
const fnv36 = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(-6); };
async function zipBytes(bytes, compress) { const cs = compress ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'); return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(cs)).arrayBuffer()); }
function saveSnapshot() {
  const g = JSON.parse(JSON.stringify(G)); delete g.devGift;
  if (g.market) g.market = g.market.map(m => ({ s: m.s, p: +(+m.p).toFixed(2) }));
  for (const k in g.stats) g.stats[k] = Math.round(g.stats[k] * 10) / 10;
  return { v: 2, t: Date.now(), g };
}
async function makeSaveCode() {
  const bytes = new TextEncoder().encode(JSON.stringify(saveSnapshot()));
  let tag = 'AETH1', body;
  if (window.CompressionStream) { try { body = B64U.enc(await zipBytes(bytes, true)); tag = 'AETH2'; } catch (e) { body = null; } }
  if (!body) body = B64U.enc(bytes);
  return `${tag}-${body}-${fnv36(tag + body)}`;
}
async function readSaveCode(code) {
  code = (code || '').replace(/\s+/g, '');
  const m = code.match(/^(AETH[12])-([A-Za-z0-9_-]+)-([0-9A-Z]{6})$/);
  if (!m) throw new Error('That is not an AETHERIA save code (it should start with AETH2-).');
  if (fnv36(m[1] + m[2]) !== m[3]) throw new Error('Checksum mismatch: the code is incomplete or was edited.');
  let bytes = B64U.dec(m[2]);
  if (m[1] === 'AETH2') { if (!window.DecompressionStream) throw new Error('This browser cannot read compressed codes.'); bytes = await zipBytes(bytes, false); }
  const obj = JSON.parse(new TextDecoder().decode(bytes));
  if (!obj || !obj.g || typeof obj.g.credits !== 'number' || !isFinite(obj.g.credits)) throw new Error('The save data inside the code is invalid.');
  obj.chk = m[3];
  return obj;
}
const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
if (!G.sid) G.sid = 's' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
G.merged = Array.isArray(G.merged) ? G.merged : [];
const codeSid = (obj) => (obj.g && typeof obj.g.sid === 'string' && obj.g.sid) || ('c' + obj.chk);
function applySave(obj) {
  const g = obj.g;
  G.sid = codeSid(obj); G.merged = Array.isArray(g.merged) ? g.merged.filter(x => typeof x === 'string').slice(-300) : [];
  G.credits = Math.max(0, Math.round(num(g.credits)));
  G.done = Math.max(0, num(g.done) | 0); G.streak = Math.max(0, num(g.streak) | 0); G.bestStreak = Math.max(G.streak, num(g.bestStreak) | 0);
  G.upg = {}; if (isObj(g.upg)) for (const it of SHOP) if (g.upg[it.id]) G.upg[it.id] = clamp(num(g.upg[it.id]) | 0, 0, it.max);
  G.dev = {}; if (isObj(g.dev)) for (const d of DEVICES) if (g.dev[d.id]) G.dev[d.id] = clamp(num(g.dev[d.id]) | 0, 0, 3);
  G.loadout = [0, 1, 2, 3].map(k => { const id = Array.isArray(g.loadout) ? g.loadout[k] : null; return id && G.dev[id] ? id : null; });
  G.kits = cleanKits(g.kits);
  G.props = {}; if (isObj(g.props)) for (const p of PROPS) if (g.props[p.id]) G.props[p.id] = 1;
  G.ms = {}; if (isObj(g.ms)) for (const m of MS) if (g.ms[m[0]]) G.ms[m[0]] = true;
  G.cats = {}; if (isObj(g.cats)) for (const c in CATS) if (g.cats[c]) G.cats[c] = num(g.cats[c]) | 0;
  for (const k in G.stats) G.stats[k] = Math.max(0, num(isObj(g.stats) ? g.stats[k] : 0));
  G.shares = {}; if (isObj(g.shares)) for (const s of STOCKS) { const h = g.shares[s.s]; if (isObj(h) && num(h.n) > 0) G.shares[s.s] = { n: num(h.n) | 0, avg: Math.max(0, num(h.avg)) }; }
  if (Array.isArray(g.market)) for (const m of G.market) { const q = g.market.find(x => x && x.s === m.s); if (q && num(q.p) > 0) { m.p = num(q.p); m.h = [m.p]; } }
  ascFromSave(g, false);
  G.home = isObj(g.home) && num(g.home.bid, -1) >= 0 ? { bid: num(g.home.bid) | 0, floor: Math.max(1, num(g.home.floor) | 0), name: String(g.home.name || '').slice(0, 40) } : null;
  saveGame();
  if (running) { P.hp = maxHp(); P.fuel = maxFuel(); renderHotbar(); for (const k in DV.cd) DV.cd[k] = 0; }
}
// Merge another device's save into this one: credits & counters add up, levels/ownership keep the best of both.
function mergeCheck(obj) {
  const sid = codeSid(obj);
  if (sid === G.sid) return 'This code comes from this same save — nothing to merge.';
  if (G.merged.includes(sid)) return 'That device\'s progress was already merged into this save.';
  if (Array.isArray(obj.g.merged) && obj.g.merged.includes(G.sid)) return 'That save already contains this one — use REPLACE instead.';
  return null;
}
function mergeSave(obj) {
  const g = obj.g, err = mergeCheck(obj); if (err) throw new Error(err);
  G.credits = Math.max(0, Math.round(G.credits + num(g.credits)));
  G.done += Math.max(0, num(g.done) | 0); G.streak = Math.max(G.streak, num(g.streak) | 0); G.bestStreak = Math.max(G.bestStreak, num(g.bestStreak) | 0, G.streak);
  if (isObj(g.upg)) for (const it of SHOP) if (g.upg[it.id]) G.upg[it.id] = clamp(Math.max(up(it.id), num(g.upg[it.id]) | 0), 0, it.max);
  if (isObj(g.dev)) for (const d of DEVICES) if (g.dev[d.id]) G.dev[d.id] = clamp(Math.max(dl(d.id), num(g.dev[d.id]) | 0), 0, 3);
  if (Array.isArray(g.loadout)) for (const id of g.loadout) if (id && G.dev[id] && !G.loadout.includes(id)) { const e = G.loadout.indexOf(null); if (e >= 0) G.loadout[e] = id; }
  for (const k of cleanKits(g.kits)) { if (G.kits.length >= KIT_MAX) break; if (G.kits.some(x => x.n === k.n && sameSlots(x.s, k.s))) continue; if (G.kits.some(x => x.n === k.n)) k.n = kitName(k.n + ' 2'); G.kits.push(k); }
  if (isObj(g.props)) for (const p of PROPS) if (g.props[p.id]) G.props[p.id] = 1;
  if (isObj(g.ms)) for (const m of MS) if (g.ms[m[0]]) G.ms[m[0]] = true;
  if (isObj(g.cats)) for (const c in CATS) if (g.cats[c]) G.cats[c] = (G.cats[c] || 0) + (num(g.cats[c]) | 0);
  if (isObj(g.stats)) for (const k in G.stats) { const v = Math.max(0, num(g.stats[k])); G.stats[k] = k === 'maxAlt' ? Math.max(G.stats[k], v) : G.stats[k] + v; }
  if (isObj(g.shares)) for (const st of STOCKS) { const h = g.shares[st.s]; if (isObj(h) && num(h.n) > 0) { const a = G.shares[st.s] || { n: 0, avg: 0 }; const n = a.n + (num(h.n) | 0); G.shares[st.s] = { n, avg: (a.avg * a.n + Math.max(0, num(h.avg)) * (num(h.n) | 0)) / n }; } }
  ascFromSave(g, true);
  if (!G.home && isObj(g.home) && num(g.home.bid, -1) >= 0) G.home = { bid: num(g.home.bid) | 0, floor: Math.max(1, num(g.home.floor) | 0), name: String(g.home.name || '').slice(0, 40) };
  G.merged = [...new Set([...G.merged, codeSid(obj), ...(Array.isArray(g.merged) ? g.merged.filter(x => typeof x === 'string') : [])])].slice(-300);
  saveGame();
  if (running) { renderHotbar(); }
}
const saveSummary = (g) => `${Math.round(num(g.credits)).toLocaleString()} CR · ${num(g.done) | 0} contracts · ${Object.keys(g.dev || {}).length} devices · ${Object.values(g.upg || {}).reduce((a, b) => a + (b | 0), 0)} upgrade levels · ${Object.keys(g.props || {}).length} properties`;
let pendingSave = null;
async function refreshCode() {
  $('codeOut').value = 'Generating…'; $('codeMsg').textContent = '';
  try { const c = await makeSaveCode(); $('codeOut').value = c; $('codeSum').textContent = `Contains: ${saveSummary(G)}. ${c.length} characters.`; }
  catch (e) { $('codeOut').value = ''; $('codeMsg').textContent = 'Could not create a code: ' + e.message; }
}
function openCodes() { pendingSave = null; $('codeLoad').textContent = 'LOAD CODE'; $('codeMerge').classList.add('hidden'); $('codeLoadMsg').textContent = ''; $('codeLoadMsg').style.color = ''; openPanel('codes'); refreshCode(); }
$('codesBtn').onclick = openCodes; $('codesBtnT').onclick = openCodes;
$('codesClose').onclick = () => closePanel('codes');
$('codeGen').onclick = refreshCode;
$('codeCopy').onclick = async () => {
  const t = $('codeOut'); if (!t.value.startsWith('AETH')) return;
  try { await navigator.clipboard.writeText(t.value); $('codeMsg').textContent = 'Copied to clipboard.'; }
  catch (e) { t.focus(); t.select(); $('codeMsg').textContent = 'Clipboard blocked here: the code is selected, press Ctrl+C.'; }
};
const resetLoadUi = () => { pendingSave = null; $('codeLoad').textContent = 'LOAD CODE'; $('codeMerge').classList.add('hidden'); };
$('codeIn').oninput = () => { resetLoadUi(); $('codeLoadMsg').textContent = ''; };
$('codeLoad').onclick = async () => {
  const msg = $('codeLoadMsg');
  if (pendingSave) {
    applySave(pendingSave); resetLoadUi(); $('codeIn').value = '';
    msg.style.color = '#7dff8a'; msg.textContent = 'Save loaded.'; AU.chime(880, 1320); if (running) toast('Save code loaded', 'gold'); refreshCode(); return;
  }
  try {
    const obj = await readSaveCode($('codeIn').value); pendingSave = obj;
    const mErr = mergeCheck(obj);
    msg.style.color = '#ffd36b'; msg.textContent = `Code from ${new Date(obj.t || Date.now()).toLocaleString()}: ${saveSummary(obj.g)}. REPLACE swaps your save for this one; MERGE adds it to your current progress.${mErr ? ' (Merge unavailable: ' + mErr + ')' : ''}`;
    $('codeLoad').textContent = 'REPLACE MY SAVE';
    $('codeMerge').classList.toggle('hidden', !!mErr);
  } catch (e) { resetLoadUi(); msg.style.color = '#ff8a9e'; msg.textContent = e.message; }
};
$('codeMerge').onclick = () => {
  const msg = $('codeLoadMsg'); if (!pendingSave) return;
  try { const before = G.credits; mergeSave(pendingSave); resetLoadUi(); $('codeIn').value = ''; msg.style.color = '#7dff8a'; msg.textContent = `Merged! +${(G.credits - before).toLocaleString()} CR, best levels kept, properties and milestones combined.`; AU.chime(880, 1320); if (running) toast('Progress merged', 'gold'); refreshCode(); }
  catch (e) { msg.style.color = '#ff8a9e'; msg.textContent = e.message; }
};
// ---- move progress to another site (e.g. Netlify -> Render) via a one-time link
const xferSaved = loadJSON('aeth_xfer', {});
if ($('xferUrl')) $('xferUrl').value = xferSaved.url || '';
$('xferGo').onclick = async () => {
  let u = String($('xferUrl').value || '').trim().replace(/#.*$/, '').replace(/\/+$/, '');
  if (!u) { $('xferMsg').style.color = '#ff8a9e'; $('xferMsg').textContent = 'Paste the address of the other site first.'; return; }
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  saveJSON('aeth_xfer', { url: u });
  const code = await makeSaveCode(); const link = `${u}/#aeth-import=${code}`;
  $('xferLink').value = link; $('xferLink').classList.remove('hidden');
  let opened = null; try { opened = window.open(link, '_blank', 'noopener'); } catch (e) { }
  $('xferMsg').style.color = '#7dff8a';
  $('xferMsg').textContent = opened ? 'Opened the other site in a new tab — confirm the load there.' : 'Pop-up blocked: copy the link below and open it in your browser.';
};
// on load: a #aeth-import=CODE link was opened (manual) or #aeth-import=CODE&auto=1 (automatic move from the old site)
function xferBanner(text, ok) {
  let b = $('xferBanner');
  if (!b) { b = document.createElement('div'); b.id = 'xferBanner'; b.className = 'glass'; b.style.cssText = 'padding:12px 16px;margin:0 0 14px;font-size:16px;border-radius:10px'; const card = document.querySelector('#title .card'); card.insertBefore(b, card.firstChild); }
  b.style.borderColor = ok ? 'rgba(125,255,138,.6)' : 'rgba(255,90,118,.6)'; b.style.color = ok ? '#c9ffd0' : '#ffc4cf'; b.textContent = text;
}
(function checkImport() {
  const h = location.hash || ''; if (!h.startsWith('#aeth-import=')) return;
  const q = new URLSearchParams(h.slice(1)); const code = q.get('aeth-import') || ''; const auto = q.get('auto') === '1';
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
  if (!auto) { setTimeout(() => { openCodes(); $('codeIn').value = code; $('codeLoad').click(); toast('Progress transfer received — review and confirm below', 'gold'); }, 300); return; }
  setTimeout(async () => {
    let obj; try { obj = await readSaveCode(code); } catch (e) { xferBanner('Could not read the progress sent from your old site: ' + e.message, false); return; }
    const fresh = !loadJSON('aeth_save', null);
    if (codeSid(obj) === G.sid) { xferBanner('Your progress from the old site is already here.', true); return; }
    if (fresh) { applySave(obj); xferBanner(`Welcome to the new home! Your progress moved over: ${saveSummary(obj.g)}.`, true); return; }
    const err = mergeCheck(obj);
    if (err) { xferBanner('Your progress from the old site was already moved here earlier.', true); return; }
    const before = G.credits; mergeSave(obj);
    xferBanner(`Progress from your old site was merged into this save: +${(G.credits - before).toLocaleString()} CR, best upgrade levels kept, properties and milestones combined.`, true);
  }, 200);
})();
Object.assign(window.__AETH, { makeSaveCode, readSaveCode, applySave, mergeSave });
