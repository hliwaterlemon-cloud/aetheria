// ================= SAVED DEVICE LOADOUTS =================
// G.kits = [{ n: 'Name', s: [id|null × 4] }] — up to KIT_MAX named sets built only from devices you own.
const KIT_MAX = 8;
const kitName = (s) => String(s == null ? '' : s).replace(/[<>&"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
const escH = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function cleanSlots(s) {
  const out = [null, null, null, null], seen = new Set();
  if (Array.isArray(s)) for (let k = 0; k < 4; k++) { const id = s[k]; if (typeof id === 'string' && DEV[id] && !seen.has(id)) { out[k] = id; seen.add(id); } }
  return out;
}
function cleanKits(list) {
  return (Array.isArray(list) ? list : []).filter(k => k && typeof k === 'object').slice(0, KIT_MAX)
    .map((k, i) => ({ n: kitName(k.n) || `Loadout ${i + 1}`, s: cleanSlots(k.s) }));
}
G.kits = cleanKits(G.kits);
const KIT = { sel: 0, slot: null, ren: -1, del: -1 };
const ownedSlots = (s) => s.map(id => (id && dl(id) ? id : null));
const sameSlots = (a, b) => a.every((id, k) => (id || null) === (b[k] || null));
const kitActive = () => G.loadout.some(Boolean) ? G.kits.findIndex(k => sameSlots(ownedSlots(k.s), G.loadout)) : -1;
function nextKitName() { let n = G.kits.length + 1; while (G.kits.some(k => k.n === `Loadout ${n}`)) n++; return `Loadout ${n}`; }

function newKit(fromCurrent = true) {
  if (G.kits.length >= KIT_MAX) { toast(`You can keep up to ${KIT_MAX} loadouts — delete one first`, 'red'); return -1; }
  G.kits.push({ n: nextKitName(), s: fromCurrent ? G.loadout.slice() : [null, null, null, null] });
  saveGame(); return G.kits.length - 1;
}
function equipKit(i, quiet) {
  const k = G.kits[i]; if (!k) return;
  const s = ownedSlots(k.s);
  if (!s.some(Boolean)) { toast(`“${k.n}” has no devices yet — add some in Armory → Loadouts`, 'red'); return; }
  G.loadout = s; KIT.sel = i; saveGame(); renderHotbar(); renderKitTag();
  AU.zap(1100, 0.06, 0.06, 'triangle');
  if (!quiet) toast(`Loadout equipped: ${k.n}`, 'gold');
  if (!$('shop').classList.contains('hidden')) renderShop();
}
function cycleKit() {
  if (!G.kits.length) { toast('No saved loadouts yet — open the Armory (B) → Loadouts', 'red'); return; }
  const usable = G.kits.map((k, i) => ownedSlots(k.s).some(Boolean) ? i : -1).filter(i => i >= 0);
  if (!usable.length) { toast('Your loadouts are empty — add devices in Armory → Loadouts', 'red'); return; }
  const cur = kitActive(); const at = usable.indexOf(cur);
  equipKit(usable[(at + 1) % usable.length]);
}

// ---- HUD tag above the hotbar ----
const kitTagEl = document.createElement('div'); kitTagEl.id = 'kitTag'; $('hotbar').parentNode.insertBefore(kitTagEl, $('hotbar'));
function renderKitTag() {
  const i = kitActive();
  kitTagEl.innerHTML = i >= 0 ? `<b>${escH(G.kits[i].n)}</b><span>L · next loadout</span>` : G.kits.length ? '<span>L · switch loadout</span>' : '';
  kitTagEl.classList.toggle('hidden', !G.kits.length);
}
const _renderHotbar = renderHotbar;
renderHotbar = function () { _renderHotbar(); renderKitTag(); };

// ---- Armory: Loadouts page ----
GLYPH.kits = '<rect x="6" y="6" width="15" height="15" rx="3"/><rect x="27" y="6" width="15" height="15" rx="3"/><rect x="6" y="27" width="15" height="15" rx="3"/><rect x="27" y="27" width="15" height="15" rx="3" fill="currentColor" fill-opacity=".35"/>';
ARM_CATS.splice(1, 0, { id: 'kits', name: 'Loadouts', sub: 'Saved device sets · L', col: '#ffd36b', glyph: 'kits' });

function renderKitsPage() {
  const grid = $('armGrid'); grid.classList.add('kits');
  const act = kitActive();
  $('armTitle').innerHTML = `Loadouts <small>${G.kits.length} / ${KIT_MAX} saved · press L in game to switch</small>`;
  document.querySelector('.arm-chips').style.visibility = 'hidden';
  if (KIT.sel >= G.kits.length) KIT.sel = Math.max(0, G.kits.length - 1);
  const owned = DEVICES.filter(d => dl(d.id));
  let h = G.kits.map((k, i) => {
    const s = ownedSlots(k.s); const isAct = i === act;
    const nm = KIT.ren === i
      ? `<input class="kin" data-kin="${i}" value="${escH(k.n)}" maxlength="24" aria-label="Loadout name">`
      : `<span class="kn" data-kname="${i}" title="Double-click to rename">${escH(k.n)}</span>`;
    return `<div class="kcard ${KIT.sel === i ? 'sel' : ''} ${isAct ? 'act' : ''}" data-kc="${i}">
      <div class="khead"><em class="knum">${i + 1}</em>${nm}${KIT.ren === i ? `<button class="kico" data-kok="${i}" title="Save name">✓</button>` : `<button class="kico" data-kren="${i}" title="Rename">✎</button>`}${isAct ? '<b class="bdg eq">EQUIPPED</b>' : ''}</div>
      <div class="kslots">${s.map((id, j) => { const d = id && DEV[id]; return `<button class="kslot ${d ? '' : 'empty'} ${KIT.sel === i && KIT.slot === j ? 'pick' : ''}" data-ks="${i}:${j}" style="--ac:${d ? d.col : '#5ee7ff'}" title="${d ? escH(d.name) + ' — click to change' : 'Click to choose a device'}"><span class="lk">${j + 1}</span>${d ? icon(id, d.col, 34) + `<small>${d.name.split(' ')[0]}</small>` : '<i>+</i><small>empty</small>'}</button>`; }).join('')}</div>
      <div class="kbtns">
        <button class="btn kequip" data-keq="${i}" ${isAct || !s.some(Boolean) ? 'disabled' : ''}>${isAct ? 'EQUIPPED' : 'EQUIP'}</button>
        <button class="btn ghost" data-ksave="${i}" title="Overwrite with the devices you have equipped now">SAVE CURRENT</button>
        <button class="btn ghost kdel ${KIT.del === i ? 'sure' : ''}" data-kdel="${i}">${KIT.del === i ? 'SURE?' : 'DELETE'}</button>
      </div></div>`;
  }).join('');
  if (G.kits.length < KIT_MAX) h += `<div class="kcard knew"><div class="knewt">${icon('kits', '#ffd36b', 40)}<b>NEW LOADOUT</b><small>${owned.length ? 'Save the 4 devices you have equipped now, or start empty and pick from devices you own.' : 'Buy a device first — loadouts only use devices you own.'}</small></div>
    <div class="kbtns"><button class="btn kequip" id="kitNewCur" ${G.loadout.some(Boolean) ? '' : 'disabled'}>FROM CURRENT</button><button class="btn ghost" id="kitNewEmpty" ${owned.length ? '' : 'disabled'}>EMPTY</button></div></div>`;
  grid.innerHTML = h;

  grid.querySelectorAll('[data-kc]').forEach(c => c.onclick = (e) => { if (e.target.closest('button,input')) return; KIT.sel = +c.dataset.kc; KIT.slot = null; KIT.del = -1; renderShop(); });
  grid.querySelectorAll('[data-ks]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.ks.split(':').map(Number); KIT.slot = KIT.slot === j && KIT.sel === i ? null : j; KIT.sel = i; KIT.del = -1; renderShop(); });
  grid.querySelectorAll('[data-keq]').forEach(b => b.onclick = () => { KIT.del = -1; equipKit(+b.dataset.keq); });
  grid.querySelectorAll('[data-ksave]').forEach(b => b.onclick = () => { const i = +b.dataset.ksave; G.kits[i].s = G.loadout.slice(); KIT.del = -1; saveGame(); toast(`Saved your current devices to “${G.kits[i].n}”`, 'gold'); renderShop(); });
  grid.querySelectorAll('[data-kdel]').forEach(b => b.onclick = () => {
    const i = +b.dataset.kdel; if (KIT.del !== i) { KIT.del = i; renderShop(); return; }
    const n = G.kits[i].n; G.kits.splice(i, 1); KIT.del = -1; KIT.slot = null; KIT.sel = Math.min(KIT.sel, G.kits.length - 1); saveGame(); renderKitTag(); toast(`Deleted loadout “${n}”`); renderShop();
  });
  const startRename = (i) => { KIT.ren = i; KIT.sel = i; KIT.del = -1; renderShop(); const inp = grid.querySelector(`[data-kin="${i}"]`); if (inp) { inp.focus(); inp.select(); } };
  grid.querySelectorAll('[data-kren]').forEach(b => b.onclick = () => startRename(+b.dataset.kren));
  grid.querySelectorAll('[data-kname]').forEach(s => s.ondblclick = () => startRename(+s.dataset.kname));
  const inp = grid.querySelector('[data-kin]');
  if (inp) {
    const i = +inp.dataset.kin;
    const commit = () => { if (KIT.ren !== i) return; const v = kitName(inp.value); if (v) G.kits[i].n = v; KIT.ren = -1; saveGame(); renderKitTag(); renderShop(); };
    inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') commit(); else if (e.key === 'Escape') { KIT.ren = -1; renderShop(); } };
    inp.onblur = commit;
    const ok = grid.querySelector(`[data-kok="${i}"]`); if (ok) ok.onmousedown = (e) => { e.preventDefault(); commit(); };
  }
  const nc = $('kitNewCur'); if (nc) nc.onclick = () => { const i = newKit(true); if (i >= 0) { KIT.sel = i; KIT.slot = null; renderKitTag(); startRename(i); } };
  const ne = $('kitNewEmpty'); if (ne) ne.onclick = () => { const i = newKit(false); if (i >= 0) { KIT.sel = i; KIT.slot = 0; renderKitTag(); renderShop(); } };
  renderKitDetail();
}

function renderKitDetail() {
  const el = $('armDetail'); const k = G.kits[KIT.sel];
  const owned = DEVICES.filter(d => dl(d.id));
  if (!k) {
    el.innerHTML = `<div class="dhero" style="--ac:#ffd36b">${icon('kits', '#ffd36b', 110)}</div><div class="dtag" style="color:#ffd36b">DEVICE LOADOUTS</div><h2 class="dname">Saved device sets</h2>
      <p class="ddesc">Build up to ${KIT_MAX} named sets of 4 devices from the devices you own — say a <b>Combat</b> set, a <b>Speedrun</b> set and a <b>Stealth</b> set — then swap between them instantly.</p>
      <div class="dstats"><div><span>Switch in game</span><b>L</b></div><div><span>Equip here</span><b>EQUIP button</b></div><div><span>Rename</span><b>✎ or double-click</b></div></div>`;
    return;
  }
  const s = ownedSlots(k.s);
  if (KIT.slot === null) {
    el.innerHTML = `<div class="dhero" style="--ac:#ffd36b">${icon('kits', '#ffd36b', 110)}</div><div class="dtag" style="color:#ffd36b">LOADOUT ${KIT.sel + 1} OF ${G.kits.length}</div><h2 class="dname">${escH(k.n)}</h2>
      <div class="kdlist">${s.map((id, j) => { const d = id && DEV[id]; return `<div class="lslot ${d ? '' : 'empty'}" style="--ac:${d ? d.col : '#5ee7ff'}" data-kpick="${j}"><span class="lk">${j + 1}</span>${d ? icon(id, d.col, 28) : ''}<span class="ln">${d ? `${d.name}<small>MK ${['I', 'II', 'III'][dl(id) - 1]}</small>` : 'Empty — click to choose'}</span></div>`; }).join('')}</div>
      <p class="ddesc">Click a slot to swap in any device you own. <b>L</b> cycles through your loadouts while playing.</p>
      <button class="btn big dbuy" id="kitEq" ${kitActive() === KIT.sel || !s.some(Boolean) ? 'disabled' : ''}>${kitActive() === KIT.sel ? 'EQUIPPED' : 'EQUIP THIS LOADOUT'}</button>`;
    el.querySelectorAll('[data-kpick]').forEach(e => e.onclick = () => { KIT.slot = +e.dataset.kpick; renderShop(); });
    const b = $('kitEq'); if (b) b.onclick = () => equipKit(KIT.sel);
    return;
  }
  const j = KIT.slot, cur = s[j];
  el.innerHTML = `<div class="dtag" style="color:#ffd36b">${escH(k.n)} · SLOT ${j + 1}</div><h2 class="dname" style="font-size:22px">Choose a device</h2>
    <p class="ddesc">Only devices you own are listed. Picking one that is already in another slot moves it here.</p>
    <div class="kpick">${owned.map(d => `<button class="lslot ${cur === d.id ? 'pick' : ''}" data-kdev="${d.id}" style="--ac:${d.col}">${icon(d.id, d.col, 28)}<span class="ln">${d.name}<small>MK ${['I', 'II', 'III'][dl(d.id) - 1]}${s.includes(d.id) && cur !== d.id ? ` · in slot ${s.indexOf(d.id) + 1}` : ''}</small></span></button>`).join('')}
    <button class="lslot empty" data-kdev=""><span class="ln">Leave slot ${j + 1} empty</span></button></div>
    ${owned.length ? '' : '<p class="ddesc">You don\'t own any devices yet — buy one in Devices.</p>'}
    <button class="btn" id="kitPickDone">DONE</button>`;
  el.querySelectorAll('[data-kdev]').forEach(b => b.onclick = () => {
    const id = b.dataset.kdev || null; const arr = k.s.slice(0, 4); while (arr.length < 4) arr.push(null);
    if (id) { const at = arr.indexOf(id); if (at >= 0 && at !== j) arr[at] = arr[j]; }
    arr[j] = id; k.s = cleanSlots(arr); saveGame();
    const nx = k.s.indexOf(null); KIT.slot = id && nx >= 0 && nx > j ? nx : null; renderKitTag(); renderShop();
  });
  $('kitPickDone').onclick = () => { KIT.slot = null; renderShop(); };
}

// ---- footer quick-equip (visible on every Armory page) ----
function renderKitQuick() {
  const foot = $('armLoad'); if (!foot) return;
  const act = kitActive();
  const w = document.createElement('div'); w.className = 'lkit';
  w.innerHTML = `<select id="kitQuick" aria-label="Equip a saved loadout"><option value="">${G.kits.length ? (act >= 0 ? '◆ ' + escH(G.kits[act].n) : 'Equip a loadout…') : 'No loadouts yet'}</option>${G.kits.map((k, i) => `<option value="${i}" ${i === act ? 'disabled' : ''}>${i + 1}. ${escH(k.n)}</option>`).join('')}</select><button class="btn" id="kitQuickSave" ${G.kits.length >= KIT_MAX || !G.loadout.some(Boolean) ? 'disabled' : ''}>+ SAVE AS LOADOUT</button>`;
  foot.appendChild(w);
  $('kitQuick').onchange = (e) => { const v = e.target.value; if (v !== '') equipKit(+v); };
  $('kitQuickSave').onclick = () => { const i = newKit(true); if (i >= 0) { ARM.cat = 'kits'; ARM.q = ''; KIT.sel = i; KIT.slot = null; renderKitTag(); renderShop(); setTimeout(() => { const b = document.querySelector(`[data-kren="${i}"]`); if (b) b.click(); }, 0); toast('Loadout saved — give it a name', 'gold'); } };
}

// hook into the Armory renderer
const _renderShop = renderShop;
renderShop = function () {
  const grid = $('armGrid'); if (!grid) return;
  if (ARM.cat === 'kits' && !ARM.q) {
    // render the shared chrome (credits, nav, footer) through the normal path, then replace the grid and detail
    _renderShop();
    renderKitsPage();
  } else {
    grid.classList.remove('kits'); const ch = document.querySelector('.arm-chips'); if (ch) ch.style.visibility = '';
    _renderShop();
  }
  const nv = document.querySelector('#armNav [data-ac="kits"] em'); if (nv) nv.textContent = `${G.kits.length}/${KIT_MAX}`;
  renderKitQuick();
};

// L = cycle saved loadouts
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyL' || e.repeat || !running || paused) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
  cycleKit();
});
renderKitTag();
Object.assign(window.__AETH, { equipKit, cycleKit, newKit, cleanKits, KIT });
