import { display, fmt } from '/engine.js';
const $ = s => document.querySelector(s), app = $('#app');
const parts = location.pathname.split('/').filter(Boolean); // r, id, view
const qs = new URLSearchParams(location.search);
const key = qs.get('key');
// Output view options: ?theme=dark|light|green  &title=0 (hide title)  &size=10..100 (vw)
const opt = { theme: ['light', 'green'].includes(qs.get('theme')) ? qs.get('theme') : 'dark', title: qs.get('title') !== '0',
  size: Math.min(100, Math.max(10, +qs.get('size') || 22)) };
let room = null, offset = 0;
const now = () => Date.now() + offset;
const act = action => fetch(`/api/rooms/${parts[1]}/action`, { method: 'POST', body: JSON.stringify({ key, action }) });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

if (!parts.length) {
  app.innerHTML = `<main class="home"><h1>Stagetimer clone</h1><p>One countdown on every screen. No signup.</p><button id="go">Create a room</button></main>`;
  $('#go').onclick = async () => {
    const r = await (await fetch('/api/rooms', { method: 'POST', body: '{}' })).json();
    location.href = `/r/${r.id}/control?key=${r.key}`;
  };
} else {
  // initial state over plain fetch so first paint does not depend on SSE
  fetch(`/api/v1/rooms/${parts[1]}`).then(r => r.json()).then(d => { if (d.room && !room) { offset = d.now - Date.now(); room = d.room; render(); } }).catch(() => {});
  const es = new EventSource(`/api/rooms/${parts[1]}/events`);
  es.onmessage = e => { const d = JSON.parse(e.data); offset = d.now - Date.now(); room = d.room; render(); };
  setInterval(() => room && tick(), 200);
}

function timerText(d) {
  if (d.phase === 'clock') return new Date(now()).toLocaleTimeString([], { hour12: false });
  return d.timer ? fmt(d.remainingMs) : '--:--';
}
function msgHtml() {
  const m = room.message; if (!m.visible) return '';
  return `<div class="msg ${m.color} ${m.flash ? 'flash' : ''}">${esc(m.text)}</div>`;
}
function render() {
  document.title = room.name;
  const view = parts[2];
  if (view === 'output') {
    app.innerHTML = `<div class="out ${opt.theme}"><div id="big" class="big" style="font-size:${opt.size}vw"></div>${opt.title ? '<div id="ttl" class="ttl"></div>' : ''}${msgHtml()}</div>`;
  } else if (view === 'agenda') {
    app.innerHTML = `<main><h1>${esc(room.name)}</h1><ol class="agenda">${room.timers.map(t =>
      `<li class="${t.id === room.run.timerId ? 'cur' : ''}"><b>${esc(t.title)}</b> ${esc(t.speaker)} <span>${fmt(t.duration * 1000)}</span></li>`).join('')}</ol>${msgHtml()}</main>`;
  } else {
    if (!key) { app.innerHTML = '<main><p>Missing control key in link.</p></main>'; return; }
    const base = `${location.origin}/r/${room.id}`;
    app.innerHTML = `<main>
      <input id="name" value="${esc(room.name)}" class="name">
      <div id="big" class="big sm"></div>
      <div class="row">
        <button data-a="prev">⏮ Prev</button><button data-a="start">▶ Start</button><button data-a="pause">⏸ Pause</button>
        <button data-a="reset">↺ Reset</button><button data-a="next">Next ⏭</button>
        <button data-a="adj" data-s="60">+1m</button><button data-a="adj" data-s="-60">-1m</button>
      </div>
      <h3>Rundown <small style="font-weight:400;color:#999">(checkbox = auto-start next)</small></h3>
      <table>${room.timers.map(t => `<tr class="${t.id === room.run.timerId ? 'cur' : ''}" data-id="${t.id}">
        <td><button data-a="startid">▶</button><button data-a="sched" title="schedule start (HH:MM today/tomorrow)">At</button></td>
        <td><input data-f="title" value="${esc(t.title)}"></td><td><input data-f="speaker" value="${esc(t.speaker)}" placeholder="speaker"></td>
        <td><input data-f="duration" type="number" min="0" value="${t.duration}" title="seconds" style="width:5em"></td>
        <td title="auto-start next"><input data-f="linked" type="checkbox" ${t.linked ? 'checked' : ''} style="width:auto"></td>
        <td><select data-f="mode">${['countdown', 'countup', 'clock'].map(m => `<option ${m === t.mode ? 'selected' : ''}>${m}</option>`).join('')}</select></td>
        <td><button data-a="up">↑</button><button data-a="down">↓</button><button data-a="del">✕</button></td></tr>`).join('')}</table>
      <button data-a="add">+ Add timer</button>
      <p style="color:#999">Shortcuts: Space start/pause, N next, P prev, R reset, ↑/↓ ±1 min</p>
      <h3>Message to the stage</h3>
      <div class="row"><input id="mt" placeholder="Wrap up please" value="${esc(room.message.text)}">
        <select id="mc">${['white', 'green', 'yellow', 'red'].map(c => `<option ${c === room.message.color ? 'selected' : ''}>${c}</option>`).join('')}</select>
        <label><input type="checkbox" id="mf" ${room.message.flash ? 'checked' : ''}> flash</label>
        <button data-a="show">Show</button><button data-a="hide">Hide</button></div>
      <h3>Share</h3>
      <p>Output (stage): <a href="${base}/output" target="_blank">${base}/output</a> <small>(options: ?theme=light|green &amp;title=0 &amp;size=10-100)</small><br>Agenda: <a href="${base}/agenda" target="_blank">${base}/agenda</a><br>Scheduled: ${room.schedule ? new Date(room.schedule.at).toLocaleString() : 'none'}<br>Control (keep private): ${base}/control?key=${key}</p></main>`;
    bindControls();
  }
  tick();
}
let lastPhase = null;
function beep(f, ms) { try { const c = beep.c ||= new AudioContext(); const o = c.createOscillator(); o.frequency.value = f; o.connect(c.destination); o.start(); o.stop(c.currentTime + ms / 1000); } catch {} }
function tick() {
  const d = display(room, now()); const big = $('#big'); if (!big) return;
  const key2 = (d.timer?.id || '') + d.phase;
  if (parts[2] === 'output' && key2 !== lastPhase) { if (lastPhase !== null && d.running) { if (d.phase === 'red') beep(660, 200); if (d.phase === 'overtime') beep(440, 600); } lastPhase = key2; }
  big.textContent = timerText(d); big.className = 'big ' + (parts[2] === 'output' ? '' : 'sm ') + (d.phase || '');
  if (parts[2] === 'output') { document.body.className = opt.theme; big.style.fontSize = (d.phase === 'clock' || big.textContent.length > 5 ? opt.size * 0.62 : opt.size) + 'vw'; }
  const t = $('#ttl'); if (t) t.textContent = d.timer ? `${d.timer.title}${d.timer.speaker ? ' · ' + d.timer.speaker : ''}` : '';
}
// Keyboard shortcuts on the control page (ignored while typing in a field):
// Space start/pause, N next, P prev, R reset, ArrowUp/ArrowDown +/-1 min
if (parts[2] === 'control') document.addEventListener('keydown', e => {
  if (!room || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === ' ') { act({ type: room.run.running ? 'pause' : 'start' }); }
  else if (k === 'n') act({ type: 'next' }); else if (k === 'p') act({ type: 'prev' }); else if (k === 'r') act({ type: 'reset' });
  else if (k === 'arrowup') act({ type: 'adjust', seconds: 60 }); else if (k === 'arrowdown') act({ type: 'adjust', seconds: -60 });
  else return;
  e.preventDefault();
});
function bindControls() {
  $('#name').onchange = e => act({ type: 'rename', name: e.target.value });
  app.querySelectorAll('button[data-a]').forEach(b => b.onclick = () => {
    const a = b.dataset.a, id = b.closest('tr')?.dataset.id;
    if (a === 'start') act({ type: 'start' });
    else if (a === 'pause' || a === 'reset' || a === 'next' || a === 'prev') act({ type: a });
    else if (a === 'adj') act({ type: 'adjust', seconds: +b.dataset.s });
    else if (a === 'startid') act({ type: 'start', id });
    else if (a === 'sched') { const v = prompt('Start at (HH:MM, 24h; empty clears)'); if (v === null) return; const mm = v.match(/^(\d{1,2}):(\d{2})$/);
      if (!v) act({ type: 'schedule', at: null }); else if (mm) { const d = new Date(now()); d.setHours(+mm[1], +mm[2], 0, 0); if (d.getTime() <= now()) d.setDate(d.getDate() + 1); act({ type: 'schedule', id, at: d.getTime() }); } }
    else if (a === 'up') act({ type: 'move', id, dir: -1 });
    else if (a === 'down') act({ type: 'move', id, dir: 1 });
    else if (a === 'del') act({ type: 'deleteTimer', id });
    else if (a === 'add') act({ type: 'addTimer', timer: {} });
    else if (a === 'show') act({ type: 'message', text: $('#mt').value, color: $('#mc').value, flash: $('#mf').checked, visible: true });
    else if (a === 'hide') act({ type: 'hideMessage' });
  });
  app.querySelectorAll('[data-f]').forEach(i => i.onchange = () => act({ type: 'updateTimer', id: i.closest('tr').dataset.id, [i.dataset.f]: i.type === 'checkbox' ? i.checked : i.value }));
}
