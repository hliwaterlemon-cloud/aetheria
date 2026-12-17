// ================= SHARED WORLD: public rooms + Quick Play, accounts, cloud saves, leaderboards =================
const ACCT = Object.assign({ user: '', token: '', server: '', lastUp: 0 }, loadJSON('aeth_acct', {}));
const saveAcct = () => saveJSON('aeth_acct', ACCT);
const apiBase = () => ACCT.server || acctServer();
async function apiCall(path, opt = {}) {
  const base = opt.base || apiBase(); if (!base) throw new Error('No server set. Play on your Render site, or set a server in Multiplayer → Server.');
  const r = await fetch(base + path, { method: opt.method || 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, ACCT.token && opt.auth !== false ? { Authorization: 'Bearer ' + ACCT.token } : {}), body: opt.body ? JSON.stringify(opt.body) : undefined });
  let j = {}; try { j = await r.json(); } catch (e) { }
  if (r.status === 401 && path === '/api/save') { ACCT.token = ''; saveAcct(); }
  if (!r.ok) throw new Error(j.error || (r.status === 404 ? 'This server is out of date — redeploy it on Render' : `Server error ${r.status}`));
  return j;
}

// ---------------- public rooms ----------------
let roomPublic = loadJSON('aeth_roompub', true);
function roomMeta() { return { pub: roomPublic, name: `${(MP.name || 'Pilot').slice(0, 16)}'s city`, city: MP.city || S.city, pvp: !!MP.pvp }; }
(() => {
  const hostBtn = $('mpHost'); if (!hostBtn) return;
  const lab = document.createElement('label'); lab.className = 'set'; lab.style.cssText = 'justify-content:flex-start;gap:10px';
  lab.innerHTML = '<input type="checkbox" id="mpPub"> Public room (shows in the room list and Quick Play)'; hostBtn.closest('.row').before(lab);
  $('mpPub').checked = roomPublic; $('mpPub').onchange = () => { roomPublic = $('mpPub').checked; saveJSON('aeth_roompub', roomPublic); if (MP.role === 'host' && MP.peer && MP.peer.relay) try { MP.peer._tx && MP.peer._tx({ op: 'meta', meta: { pub: roomPublic } }); } catch (e) { } };
  const box = document.createElement('div'); box.id = 'pubRooms';
  box.innerHTML = `<h2>PUBLIC ROOMS <button class="btn" id="qpBtn">QUICK PLAY</button><button class="btn ghost" id="prRefresh">REFRESH</button></h2><div id="prList" class="note">Open this menu on your Render site to see public rooms.</div>`;
  $('mpStatus').before(box);
  $('prRefresh').onclick = () => loadRooms(true); $('qpBtn').onclick = quickPlay;
})();
async function loadRooms(loud) {
  const el = $('prList'); if (!el) return [];
  if (!mpServer()) { el.innerHTML = 'Public rooms and Quick Play need the relay server. On your Render site they work automatically; elsewhere, set your Render address under SERVER.'; return []; }
  el.textContent = 'Loading rooms…';
  try {
    const w = await wakeServer(mpServer(), () => { el.textContent = 'Waking up the server (Render free plan can take up to a minute)…'; }); if (!w.ok) throw new Error(w.err || 'unreachable');
    const { rooms } = await apiCall('/api/rooms', { auth: false, base: mpServer() });
    el.innerHTML = rooms.length ? rooms.map(r => `<div class="pr-row"><b>${escH(r.name)}</b><span>${String(r.city).toUpperCase()} city · ${r.players}/${r.max} pilots${r.pvp ? ' · PvP' : ''}</span><button class="btn" data-room="${r.code}" ${r.players >= r.max ? 'disabled' : ''}>${r.players >= r.max ? 'FULL' : 'JOIN'}</button></div>`).join('') : 'No public rooms right now — press QUICK PLAY to open one.';
    el.querySelectorAll('[data-room]').forEach(b => b.onclick = () => { $('mpCode').value = b.dataset.room; joinGame(); });
    return rooms;
  } catch (e) { el.textContent = (loud ? 'Could not load rooms: ' : '') + e.message; return []; }
}
async function quickPlay() {
  if (running) { mpStatus('Quick Play joins from the title screen — reload the page first, or HOST ROOM to open your current city.', '#ffd36b'); return; }
  const rooms = (await loadRooms()).filter(r => r.players < r.max);
  if (rooms.length) { $('mpCode').value = rooms[0].code; mpStatus(`Joining ${rooms[0].name}…`); joinGame(); return; }
  if (!mpServer()) return;
  roomPublic = true; if ($('mpPub')) $('mpPub').checked = true; saveJSON('aeth_roompub', true);
  mpStatus('No open rooms — opening a public one for you…'); hostGame();
}
const _renderMpR = renderMp; renderMp = function () { _renderMpR.apply(this, arguments); if ($('mp') && !$('mp').classList.contains('hidden') && !renderMp._loaded) { renderMp._loaded = true; loadRooms(); } };
$('mpClose') && $('mpClose').addEventListener('click', () => { renderMp._loaded = false; });

// ---------------- accounts & cloud saves ----------------
const scoreSet = () => ({ earned: Math.floor(G.stats.earned), level: G.lvl | 0, kills: G.stats.kills | 0, arena: G.arenaWins | 0, stunt: Math.floor(G.stats.stunt), season: G.season.tier * 1000 + Math.floor(G.season.xp % 1000) });
async function cloudUpload(quiet) {
  if (!ACCT.token) return;
  try { const code = await makeSaveCode(); const r = await apiCall('/api/save', { method: 'PUT', body: { code, sum: saveSummary(G), scores: scoreSet() } }); ACCT.lastUp = r.t; saveAcct(); if (!quiet) toast('Saved to your cloud account', 'gold'); if (HUB.tab === 'cloud' && !$('hub').classList.contains('hidden')) renderHub(); }
  catch (e) { if (!quiet) toast('Cloud save failed: ' + e.message, 'red'); }
}
async function cloudDownload(mode) {
  const s = await apiCall('/api/save'); if (!s.code) { toast('No cloud save yet — upload one first', 'red'); return; }
  const obj = await readSaveCode(s.code);
  if (mode === 'merge') { try { mergeSave(obj); toast('Cloud save merged into this device', 'gold'); } catch (e) { toast(e.message, 'red'); } }
  else { applySave(obj); toast('Cloud save loaded', 'gold'); }
  if (running) { applyLook(PM, lookCode()); }
}
setInterval(() => { if (ACCT.token && running && Date.now() - (ACCT.lastUp || 0) > 180000) cloudUpload(true); }, 30000);
addEventListener('pagehide', () => { /* best effort: last upload happens on the 3-minute timer */ });

const LB = { board: 'earned', data: null, err: '' };
const LB_NAMES = { earned: 'Total earned', level: 'Aether level', kills: 'Drones destroyed', arena: 'Arena wins', stunt: 'Stunt earnings', season: 'Season tier' };
async function loadBoard() { LB.data = null; LB.err = ''; try { LB.data = (await apiCall('/api/leaderboard?board=' + LB.board, { auth: false })).top; } catch (e) { LB.err = e.message; } if (HUB.tab === 'cloud') renderHub(); }
function renderCloudTab() {
  const srv = apiBase();
  let h = `<div class="cr-grid"><div class="cr-card"><h3>ACCOUNT &amp; CLOUD SAVE</h3>`;
  if (!srv) h += `<p>Accounts live on your multiplayer server. Open the game from your Render site (or set your Render address in Multiplayer → Server) to sign up.</p>`;
  else if (!ACCT.token) h += `<p>Make a free AETHERIA account to back up your progress, play the same save on any computer, and appear on the global leaderboards. Use a name and password that are only for this game.</p>
    <div class="hb-form"><input id="acUser" maxlength="16" placeholder="Pilot name (3–16 letters, numbers, _)" autocomplete="username"><input id="acPass" type="password" maxlength="100" placeholder="Password (6+ characters)" autocomplete="current-password"></div>
    <div class="hb-form"><button class="btn" id="acLogin">LOG IN</button><button class="btn ghost" id="acReg">CREATE ACCOUNT</button></div><div class="note" id="acMsg"></div>`;
  else h += `<p>Signed in as <b style="color:var(--c)">${escH(ACCT.user)}</b>. Your progress uploads automatically every 3 minutes while you play.</p>
    <div class="note">Last cloud save: ${ACCT.lastUp ? new Date(ACCT.lastUp).toLocaleString() : 'never'}${ACCT.storage === 'file' ? ' · <span style="color:#ffd36b">this server has no database yet, so accounts reset when it restarts</span>' : ''}</div>
    <div class="hb-form"><button class="btn" id="acUp">SAVE TO CLOUD NOW</button><button class="btn ghost" id="acDown">LOAD CLOUD SAVE</button><button class="btn ghost" id="acMerge">MERGE CLOUD SAVE</button><button class="btn ghost" id="acOut">LOG OUT</button></div><div class="note" id="acMsg"></div>`;
  h += `</div><div class="cr-card"><h3>LEADERBOARDS</h3><div class="kbtabs">${Object.entries(LB_NAMES).map(([k, n]) => `<button class="chip ${LB.board === k ? 'on' : ''}" data-lb="${k}">${n}</button>`).join('')}</div>`;
  if (!srv) h += '<div class="note">Leaderboards need the server too.</div>';
  else if (LB.err) h += `<div class="note">${escH(LB.err)}</div>`;
  else if (!LB.data) h += '<div class="note">Loading…</div>';
  else h += LB.data.length ? `<ol class="lb">${LB.data.map((r, i) => `<li class="${r.n.toLowerCase() === ACCT.user.toLowerCase() ? 'me' : ''}"><em>${i + 1}</em><b>${escH(r.n)}</b><span>${LB.board === 'season' ? 'tier ' + Math.floor(r.v / 1000) : r.v.toLocaleString()}</span></li>`).join('')}</ol>` : '<div class="note">Nobody is on this board yet — log in and save to the cloud to be first.</div>';
  return h + '<div class="note">Scores update each time you save to the cloud.</div></div></div>';
}
function bindCloudTab() {
  const msg = (t, bad) => { const m = $('acMsg'); if (m) { m.textContent = t; m.style.color = bad ? '#ff8a9e' : '#7dff8a'; } };
  const auth = async (path) => {
    const user = $('acUser').value.trim(), pass = $('acPass').value; msg('Contacting server…');
    try { await wakeServer(apiBase(), () => msg('Waking up the server…')); const r = await apiCall(path, { method: 'POST', body: { user, pass }, auth: false }); Object.assign(ACCT, { user: r.user, token: r.token, storage: r.storage }); saveAcct();
      if (path === '/api/login' && r.saveT) { renderHub(); msg(`Welcome back! You have a cloud save from ${new Date(r.saveT).toLocaleString()} — LOAD replaces this device's progress, MERGE adds them together.`); }
      else { await cloudUpload(true); renderHub(); msg('Account ready — your progress is now backed up.'); }
    } catch (e) { msg(e.message, true); }
  };
  if ($('acLogin')) { $('acLogin').onclick = () => auth('/api/login'); $('acReg').onclick = () => auth('/api/register'); $('acPass').addEventListener('keydown', (e) => { if (e.code === 'Enter') auth('/api/login'); }); }
  if ($('acUp')) {
    $('acUp').onclick = () => cloudUpload(false);
    $('acDown').onclick = async () => { try { await cloudDownload('load'); renderHub(); } catch (e) { msg(e.message, true); } };
    $('acMerge').onclick = async () => { try { await cloudDownload('merge'); renderHub(); } catch (e) { msg(e.message, true); } };
    $('acOut').onclick = async () => { try { await apiCall('/api/logout', { method: 'POST' }); } catch (e) { } ACCT.token = ''; saveAcct(); renderHub(); };
  }
  document.querySelectorAll('[data-lb]').forEach(b => b.onclick = () => { LB.board = b.dataset.lb; loadBoard(); });
}
HUB_TABS.push(['cloud', 'Account & Leaderboards']);
const _renderHubC = renderHub;
renderHub = function () {
  _renderHubC();
  if (HUB.tab !== 'cloud') return;
  $('hubBody').innerHTML = renderCloudTab(); bindCloudTab();
  if (!LB.data && !LB.err && apiBase()) loadBoard();
};
Object.assign(window.__AETH, { renderHub, ACCT, apiCall, cloudUpload, cloudDownload, loadRooms, quickPlay, roomMeta, LB });
