// ================= ENGINE HELPERS: event bus, build stamp, problem reports =================
// New features should listen with GAME.on(...) instead of wrapping core functions — fewer collisions, fewer bugs.
//   GAME.on('kill', ({ by, kind, pos }) => ...)        a drone or AI pilot was destroyed
//   GAME.on('contract', ({ name, story }) => ...)      a contract was completed
//   GAME.on('death', ({ where }) => ...)                the player was knocked out
//   GAME.on('start', () => ...)                         the city finished loading
const GAME = {
  ev: {}, build: '__BUILD__',
  on(name, fn) { (this.ev[name] = this.ev[name] || []).push(fn); return () => { this.ev[name] = this.ev[name].filter(f => f !== fn); }; },
  emit(name, data) { for (const f of this.ev[name] || []) safe('event:' + name, () => f(data)); },
};
const _hitDroneEv = hitDrone; hitDrone = function (d, dmg, p) { const alive = d && d.hp > 0; const r = _hitDroneEv(d, dmg, p); if (alive && d.hp <= 0) GAME.emit('kill', { by: myId(), kind: d.bot ? 'bot' : d.kind, pos: d.g.position.clone() }); return r; };
const _completeMissionEv = completeMission; completeMission = function () { const m = mission; _completeMissionEv(); if (m) GAME.emit('contract', { name: m.name, story: m.story || 0 }); };
const _killPlayerEv = killPlayer; killPlayer = function () { const r = _killPlayerEv(); GAME.emit('death', { where: RY.on ? 'royale' : AR.cur ? 'arena' : 'city' }); return r; };
const _startGameEv = startGame; startGame = function () { _startGameEv(); GAME.emit('start'); };
// build stamp on the title screen
(() => { const t = $('title'); if (!t) return; const s = document.createElement('div'); s.className = 'buildStamp'; s.textContent = 'build ' + GAME.build; t.appendChild(s); })();
// "Report a problem" panel in the pause menu
(() => {
  const pause = $('pause'); if (!pause) return;
  const row = pause.querySelector('.center'); if (!row || $('reportBtn')) return;
  const b = document.createElement('button'); b.className = 'btn ghost'; b.id = 'reportBtn'; b.textContent = 'REPORT A PROBLEM'; row.appendChild(b);
  const box = document.createElement('div'); box.id = 'report'; box.className = 'screen hidden';
  box.innerHTML = `<div class="card glass" style="max-width:760px;text-align:left"><h1 style="font-size:28px">REPORT A PROBLEM</h1>
    <p>If something looks or acts wrong, copy this report and send it along with what you were doing. It lists any errors the game caught (it skips broken parts so it can keep running).</p>
    <textarea id="reportTxt" readonly style="width:100%;height:240px;background:rgba(0,0,0,.4);color:var(--w);border:1px solid var(--line);border-radius:10px;font:12px monospace;padding:10px"></textarea>
    <div class="center"><button class="btn" id="reportCopy">COPY REPORT</button><button class="btn ghost" id="reportClear">CLEAR ERRORS</button><button class="btn ghost" id="reportClose">CLOSE</button></div></div>`;
  document.body.appendChild(box); PANELS.push('report');
  const text = () => [`AETHERIA build ${GAME.build}`, `Browser: ${navigator.userAgent}`, `Graphics: ${S.preset} · City: ${S.city} · Screen ${innerWidth}x${innerHeight}`, `Mode: ${RY.on ? 'Sky Royale' : AR.cur ? 'Arena ' + AR.cur.name : IN.active ? 'Indoors' : P.mode} · Multiplayer: ${MP.role || 'off'}`, `Level ${G.lvl || 1} · ${Math.round(G.credits).toLocaleString()} CR · story ${G.story | 0}/10`, '', ERRS.list.length ? 'Errors:' : 'No errors recorded.', ...ERRS.list.slice().reverse().map(e => `- ${new Date(e.t).toLocaleString()} [${e.where}] ${e.msg}`)].join('\n');
  b.onclick = () => { closePanel('pause'); openPanel('report'); $('reportTxt').value = text(); };
  $('reportCopy').onclick = async () => { $('reportTxt').select(); try { await navigator.clipboard.writeText($('reportTxt').value); toast('Report copied', 'gold'); } catch (e) { toast('Select the text and copy it', ''); } };
  $('reportClear').onclick = () => { ERRS.list.length = 0; ERRS.seen.clear(); saveJSON('aeth_errors', []); $('reportTxt').value = text(); };
  $('reportClose').onclick = () => closePanel('report');
})();
// re-export the final (fully extended) versions of key functions for tests and debugging
Object.assign(window.__AETH, { GAME, ERRS, reportError, safe, completeMission, leaveArena, joinArena, startRoyale, leaveRoyale, killPlayer, hurtPlayer, hitDrone, fireBolt, startGame, openPanel, closePanel, renderHub, activateSlot, explode, earn, gainXP, applyLook, acceptContract });
