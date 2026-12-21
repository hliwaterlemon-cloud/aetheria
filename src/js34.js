// ================= MISSILE RACK: a 4-slot missile loadout, separate from the device loadout =================
// Slots 5-8: keys 5-8 (Shift+5-8 = emotes once you own missiles), R cycles. Set them up on the shop's Missiles page.
G.mis = cleanMis(MIS_RAW); // every missile type exists now, so nothing bought in a later module is dropped
const MRK = { pick: null };
function misRack() {
  if (!G.mis.slots) {
    const s = [null, null, null, null];
    if (up('missile')) [G.mis.eq, ...mslOwned().map(t => t.id)].filter((id, i, a) => mslOwns(id) && a.indexOf(id) === i).slice(0, 4).forEach((id, k) => { s[k] = id; });
    if (!s.some(Boolean) && !up('missile')) return s; // nothing yet: don't save an empty rack
    G.mis.slots = s; G.mis.sel = 0;
  }
  return G.mis.slots;
}
mslCur = function () {
  const s = misRack(), id = s[G.mis.sel];
  if (id && mslOwns(id)) return MSLD[id];
  const f = s.find(i => i && mslOwns(i)); return f ? MSLD[f] : MSL[0];
};
function misSelect(k, quiet) {
  const s = misRack(); if (!up('missile')) { toast('No missiles yet — buy the Micro-Missile Pod in the shop (B → Missiles)', 'red'); return; }
  const id = s[k];
  if (!id || !mslOwns(id)) { toast(`Missile slot ${k + 5} is empty — fill it in the shop (B → Missiles)`, 'red'); return; }
  if (G.mis.sel === k) return;
  G.mis.sel = k; G.mis.eq = id; saveGame(); mslPaint(); renderMisbar();
  if (!quiet) { toast(`Missile ${k + 5}: ${MSLD[id].name}`, 'gold'); AU.zap(700, 0.05, 0.05, 'triangle'); }
}
function misPut(id, k) {
  if (!mslOwns(id)) return; const s = misRack();
  const was = s.indexOf(id); if (was >= 0 && was !== k) s[was] = s[k] && mslOwns(s[k]) ? s[k] : null; // swap places
  s[k] = id; G.mis.sel = k; G.mis.eq = id; saveGame(); mslPaint(); renderMisbar();
}
mslEquip = function (id, quiet) {
  if (!mslOwns(id)) return; const s = misRack(); let k = s.indexOf(id);
  if (k < 0) { k = s.findIndex(x => !x || !mslOwns(x)); if (k < 0) k = G.mis.sel; misPut(id, k); }
  misSelect(k, true);
  if (!quiet) { toast(`Missile ${k + 5}: ${MSLD[id].name}`, 'gold'); AU.zap(700, 0.05, 0.05, 'triangle'); }
};
mslCycle = function () {
  if (!up('missile')) { toast('No missiles yet — buy the Micro-Missile Pod in the shop (B → Missiles)', 'red'); return; }
  const s = misRack(), full = [0, 1, 2, 3].filter(k => s[k] && mslOwns(s[k]));
  if (full.length < 2) { toast('Put more missiles in your rack (B → Missiles) to switch', 'gold'); return; }
  const i = full.indexOf(G.mis.sel); misSelect(full[(i + 1) % full.length]);
};
mslBuy = function (id) {
  const t = MSLD[id]; if (!t) return;
  if (id === 'micro') { buy('missile'); if (up('missile')) { misRack(); if (!misRack().includes('micro')) mslEquip('micro', true); } renderShop(); renderMisbar(); return; }
  if (!up('missile')) { toast('Buy the Micro-Missile Pod first — it fits the missile rack', 'red'); return; }
  if (G.mis.own[id] || G.credits < t.cost) return;
  G.credits -= t.cost; G.mis.own[id] = 1; AU.chime(700, 1050);
  const s = misRack(), k = s.findIndex(x => !x || !mslOwns(x));
  if (k >= 0) { misPut(id, k); toast(`${t.name} bought · in missile slot ${k + 5}`, 'gold'); }
  else { saveGame(); toast(`${t.name} bought · your rack is full — swap it into a slot below`, 'gold'); }
  renderShop(); renderMisbar();
};
const _carJumpRk = carJump;
carJump = function () {
  if (P.mode === 'foot' && up('missile') && !(typeof BM !== 'undefined' && BM.on)) return mslCycle();
  return _carJumpRk();
};
// keys 5-8 pick a missile slot anywhere once you own missiles (Shift+5-8 plays the emotes; build mode keeps its own keys)
addEventListener('keydown', (e) => {
  if (!running || paused || e.repeat || e.shiftKey || e.ctrlKey || e.altKey || !up('missile')) return;
  if (typeof BM !== 'undefined' && BM.on) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  let k = ['Digit5', 'Digit6', 'Digit7', 'Digit8'].indexOf(e.code); if (k < 0) k = ['Numpad5', 'Numpad6', 'Numpad7', 'Numpad8'].indexOf(e.code); if (k < 0) return;
  e.stopImmediatePropagation(); e.preventDefault(); misSelect(k);
}, true);
EMOTES.slice(0, 4).forEach((em, k) => { if (em.key === 'Digit' + (k + 5)) KB[em.key] = ['menu', `Missile ${k + 5}`, `Switch to the missile in rack slot ${k + 5}. Once you own missiles, hold Shift for the ${em.name} emote.`, 'fcj']; });
KB.KeyR = ['vehicle', { f: 'Next missile', c: 'Car jump', j: 'Next missile' }, { f: 'Switch to the next missile in your rack.', c: 'Hop your car into the air (Car Jump Jets, shop).', j: 'Switch to the next missile in your rack (or press 5-8).' }, 'fcj'];

// ---- HUD: missile rack next to the device hotbar ----
const misbar = document.createElement('div'); misbar.id = 'misbar'; $('hotbar').after(misbar);
const mbStyle = document.createElement('style');
mbStyle.textContent = `#misbar{position:absolute;left:calc(50% + 54px);bottom:26px;display:none;gap:6px;align-items:flex-end}
body.hasmis #hotbar{transform:translateX(calc(-50% - 128px))}body.hasmis #misbar{display:flex}
#misbar .msep{width:2px;height:56px;margin:0 2px 0 -4px;background:linear-gradient(transparent,rgba(255,138,92,.6),transparent)}
#misbar .ms{width:56px;height:62px;border-radius:12px;position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(8,20,32,.66);border:1px solid color-mix(in srgb,var(--ac) 45%,transparent);backdrop-filter:blur(6px);cursor:pointer;pointer-events:auto;transition:transform .12s}
#misbar .ms svg{width:28px;height:28px;position:relative;z-index:1}#misbar .ms.empty{border-style:dashed;opacity:.4}
#misbar .ms .hk{font-size:11px;top:3px;left:6px}#misbar .ms .hn{font-size:8px}
#misbar .ms.on{border-color:var(--ac);box-shadow:0 0 18px var(--ac),inset 0 0 14px color-mix(in srgb,var(--ac) 35%,transparent);transform:translateY(-4px)}
#misbar .ms:not(.on){opacity:.72}#misbar .ms.empty:not(.on){opacity:.35}
body.touchmode #misbar{bottom:10px}body.touchmode #misbar .ms{width:50px;height:54px}`;
document.head.appendChild(mbStyle);
function renderMisbar() {
  const on = up('missile') > 0; document.body.classList.toggle('hasmis', on);
  if (!on) { misbar.innerHTML = ''; return; }
  const s = misRack(), cur = mslCur().id;
  misbar.innerHTML = '<div class="msep"></div>' + s.map((id, k) => {
    const t = id && mslOwns(id) ? MSLD[id] : null, isOn = t && t.id === cur && G.mis.sel === k;
    return `<div class="ms ${t ? '' : 'empty'} ${isOn ? 'on' : ''}" data-ms="${k}" style="--ac:${t ? t.col : '#ff8a5c'}" title="${t ? t.name : 'Empty missile slot'}"><span class="hk">${k + 5}</span>${t ? `${icon('missile', t.col)}<span class="hn">${t.short}</span>` : '<span class="hn">EMPTY</span>'}<div class="hcd"></div></div>`;
  }).join('');
}
misbar.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-ms]'); if (!el) return; e.preventDefault(); e.stopPropagation();
  const k = +el.dataset.ms; const s = misRack();
  if (!s[k]) { openPanel('shop'); ARM.cat = 'missiles'; ARM.q = ''; MRK.pick = k; renderShop(); return; }
  misSelect(k);
});
const _updateHUDRk = updateHUD;
updateHUD = function (dt) {
  _updateHUDRk(dt);
  const on = up('missile') > 0;
  if (on !== document.body.classList.contains('hasmis') || (on && !misbar.children.length)) renderMisbar();
  if (!on) return;
  const el = misbar.querySelector('.ms.on .hcd');
  if (el) { const cd = P.missileCd || 0, mx = P.missileCdMax || 1; el.style.height = cd > 0 ? Math.min(100, cd / mx * 100) + '%' : '0%'; }
};

// ---- shop: rack footer on the Missiles page + "put in slot" buttons ----
const _renderShopRk = renderShop;
renderShop = function () {
  _renderShopRk();
  const foot = $('armLoad'); if (!foot || ARM.cat !== 'missiles' || ARM.q) { MRK.pick = null; return; }
  const s = misRack();
  foot.innerHTML = `<div class="ltitle">MISSILE RACK<small>${up('missile') ? 'click a slot, then a missile · press 5-8 to switch' : 'buy the Micro-Missile Pod to unlock'}</small></div>` + s.map((id, k) => {
    const t = id && mslOwns(id) ? MSLD[id] : null, act = t && G.mis.sel === k;
    return `<div class="lslot ${MRK.pick === k ? 'pick' : ''} ${t ? '' : 'empty'}" data-mrs="${k}" style="--ac:${t ? t.col : '#ff8a5c'}"><span class="lk">${k + 5}</span>${t ? icon('missile', t.col, 30) : ''}<span class="ln">${t ? `${t.name}<small>${act ? 'ACTIVE' : t.short}</small>` : 'Empty slot'}</span>${t ? `<button class="lx" data-mrx="${k}" title="Take out">×</button>` : ''}</div>`;
  }).join('');
  foot.querySelectorAll('[data-mrs]').forEach(e => e.onclick = (ev) => {
    if (ev.target.dataset.mrx !== undefined) return; if (!up('missile')) return;
    const k = +e.dataset.mrs; MRK.pick = MRK.pick === k ? null : k; renderShop();
  });
  foot.querySelectorAll('[data-mrx]').forEach(e => e.onclick = () => { const k = +e.dataset.mrx; s[k] = null; if (G.mis.sel === k) { const f = s.findIndex(Boolean); G.mis.sel = Math.max(0, f); } saveGame(); mslPaint(); renderMisbar(); renderShop(); });
  // with a slot picked, clicking an owned missile card drops it into that slot
  if (MRK.pick !== null) $('armGrid').querySelectorAll('[data-ai^="msl:"]').forEach(c => c.addEventListener('click', () => {
    const id = c.dataset.ai.slice(4); if (MRK.pick === null) return;
    if (!mslOwns(id)) { toast('Buy it first, then put it in the rack', 'red'); return; }
    const k = MRK.pick; MRK.pick = null; misPut(id, k); toast(`${MSLD[id].name} → slot ${k + 5}`, 'gold'); renderShop();
  }));
  // badges: show which slot each missile sits in
  $('armGrid').querySelectorAll('[data-ai^="msl:"]').forEach(c => {
    const id = c.dataset.ai.slice(4), k = s.indexOf(id), b = c.querySelector('.bdg');
    if (b && k >= 0 && mslOwns(id)) { b.textContent = G.mis.sel === k ? `SLOT ${k + 5} · ACTIVE` : `SLOT ${k + 5}`; b.className = 'bdg eq'; }
    else if (b && mslOwns(id)) { b.textContent = 'OWNED'; b.className = 'bdg'; }
  });
};
const _renderArmDetailRk = renderArmDetail;
renderArmDetail = function () {
  _renderArmDetailRk();
  const sel = ARM.sel; if (!sel || sel.kind !== 'msl' || !mslOwns(sel.id)) return;
  const btn = $('armDetail').querySelector('.dbuy'); if (!btn) return;
  const s = misRack(), id = sel.id;
  const row = document.createElement('div');
  row.innerHTML = `<div class="dlabel">PUT IN MISSILE SLOT</div><div class="dslots">${[0, 1, 2, 3].map(k => `<button class="btn ${s[k] === id ? 'on' : ''}" data-mput="${k}">${k + 5}<small>${s[k] && mslOwns(s[k]) ? MSLD[s[k]].short : 'empty'}</small></button>`).join('')}</div>`;
  btn.replaceWith(row);
  row.querySelectorAll('[data-mput]').forEach(b => b.onclick = () => { misPut(id, +b.dataset.mput); renderShop(); });
};
renderMisbar();
Object.assign(window.__AETH, { misRack, misSelect, misPut, renderMisbar, renderShop, renderArmDetail, mslEquip, mslBuy, mslCycle, mslCur, MRK });
