import { display, fmt, parseDuration } from '/engine.js';
const $ = s => document.querySelector(s), app = $('#app');
const parts = location.pathname.split('/').filter(Boolean); // r, id, view
const qs = new URLSearchParams(location.search);
const key = qs.get('key');
// Output view options: ?theme=dark|light|green  &title=0 (hide title)  &size=10..100 (vw)
const opt = { theme: ['light', 'green'].includes(qs.get('theme')) ? qs.get('theme') : 'dark', title: qs.get('title') !== '0',
  size: Math.min(100, Math.max(10, +qs.get('size') || 22)) };
let room = null, offset = 0, pending = false;
const now = () => Date.now() + offset;
const act = action => fetch(`/api/rooms/${parts[1]}/action`, { method: 'POST', body: JSON.stringify({ key, action }) });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TYPES = { countdown: 'Countdown', countup: 'Count up', clock: 'Clock (time of day)' };

const durText = s => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, p = n => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(x)}` : `${m}:${p(x)}`; };

if (!parts.length) {
  document.title = 'Timedstage: keep every speaker on time';
  app.innerHTML = `<header class="top"><b>Timedstage</b></header>
  <main class="home">
    <h1>Keep every speaker on time.</h1>
    <p class="lead">One countdown, shown on every screen: the stage monitor, the crew, the control desk. Works in any browser. No signup.</p>
    <button id="go" class="cta">Start a free timer</button>
    <p class="hint">Takes 5 seconds. You get a private control link and a screen link for the stage.</p>
    <div class="demo"><div class="demo-t">07:42</div><div class="demo-s">Keynote · Ana</div><div class="demo-m">Please wrap up</div></div>
    <ol class="steps">
      <li><b>1. Create a room</b><span>One click. Add your talks and how long each one gets.</span></li>
      <li><b>2. Open the stage screen</b><span>Put it fullscreen on the monitor the speaker can see.</span></li>
      <li><b>3. Press Start</b><span>Change the time, send a message ("2 minutes left"), or jump to the next talk, from your phone or laptop.</span></li>
    </ol>
  </main>`;
  $('#go').onclick = async () => {
    $('#go').disabled = true; $('#go').textContent = 'Creating...';
    const r = await (await fetch('/api/rooms', { method: 'POST', body: '{}' })).json();
    location.href = `/r/${r.id}/control?key=${r.key}&welcome=1`;
  };
} else {
  fetch(`/api/v1/rooms/${parts[1]}`).then(r => r.json()).then(d => { if (d.room && !room) { offset = d.now - Date.now(); room = d.room; render(); } }).catch(() => {});
  const es = new EventSource(`/api/rooms/${parts[1]}/events`);
  es.onmessage = e => { const d = JSON.parse(e.data); offset = d.now - Date.now(); room = d.room; render(); };
  setInterval(() => room && tick(), 200);
  // never rebuild the page while the user is typing in a field
  document.addEventListener('focusout', () => setTimeout(() => { if (pending && !editing()) render(); }, 50));
}
const editing = () => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '') && app.contains(document.activeElement);

function timerText(d) {
  if (d.phase === 'clock') return new Date(now()).toLocaleTimeString([], { hour12: false });
  return d.timer ? fmt(d.remainingMs) : '--:--';
}
function msgHtml() {
  const m = room.message; if (!m.visible) return '';
  return `<div class="msg ${m.color} ${m.flash ? 'flash' : ''}">${esc(m.text)}</div>`;
}
function render() {
  document.title = room.name + ' · Timedstage';
  const view = parts[2];
  if (view !== 'output' && view !== 'agenda' && editing()) { pending = true; return; }
  pending = false;
  if (view === 'output') {
    app.innerHTML = `<div class="out ${opt.theme}"><div id="big" class="big" style="font-size:${opt.size}vw"></div>${opt.title ? '<div id="ttl" class="ttl"></div>' : ''}${msgHtml()}</div>`;
  } else if (view === 'agenda') {
    app.innerHTML = `<header class="top"><b>Timedstage</b><span>Agenda</span></header><main><h1>${esc(room.name)}</h1>
      <p class="hint">What is on now and what comes next. Updates live.</p>
      <ol class="agenda">${room.timers.map(t => `<li class="${t.id === room.run.timerId ? 'cur' : ''}"><div><b>${esc(t.title)}</b>${t.speaker ? ` <span class="sp">${esc(t.speaker)}</span>` : ''}${t.id === room.run.timerId ? ' <em class="now">NOW</em>' : ''}</div><span class="dur">${durText(t.duration)}</span></li>`).join('')}</ol>${msgHtml()}</main>`;
  } else {
    if (!key) { app.innerHTML = '<main><h1>This is not a control link</h1><p>The control link has a secret key at the end (<code>?key=...</code>). Open the one you saved when you created the room, or create a new room from the home page.</p><p><a href="/">Go to home</a></p></main>'; return; }
    const base = `${location.origin}/r/${room.id}`;
    const link = (label, desc, url, secret) => `<div class="share"><div><b>${label}</b><div class="hint">${desc}</div><input readonly value="${esc(url)}" onfocus="this.select()"></div><div class="sbtns"><button data-copy="${esc(url)}">Copy</button>${secret ? '' : `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Open</a>`}</div></div>`;
    app.innerHTML = `<header class="top"><b>Timedstage</b><span>Control panel</span></header><main>
      <label class="lbl" for="name">Event name</label>
      <input id="name" value="${esc(room.name)}" class="name" placeholder="e.g. Annual Conference 2026">
      <details class="guide" ${qs.get('welcome') ? 'open' : ''}><summary>How this works (30 seconds)</summary>
        <ol><li><b>Open the stage screen</b> on the monitor the speaker looks at (copy its link below, open it, press F11 for fullscreen).</li>
        <li><b>Press Start</b> in "Now running". The stage screen counts down by itself.</li>
        <li><b>Talk to the speaker</b> with a short message ("2 minutes left"). It shows on the stage screen.</li>
        <li><b>Next talk?</b> Press Next, or tick "Start next automatically" on a talk.</li></ol></details>

      <section><h2><span class="n">1</span> Share the screens</h2>
        ${link('Stage screen', 'For the speaker. Open it fullscreen on the monitor. Anyone with this link can watch, nobody can change anything.', base + '/output')}
        ${link('Agenda', 'For the crew or the audience: the list of talks, with the one on now highlighted.', base + '/agenda')}
        ${link('Your control link (private)', 'This page. Whoever has this link can control the timer. Save it: it is the only way back in.', `${base}/control?key=${key}`, true)}
        <p class="hint">Stage screen options: add <code>?theme=light</code> or <code>?theme=green</code> (for video mixers), <code>&amp;title=0</code> to hide the title, <code>&amp;size=30</code> to change the digit size.</p>
      </section>

      <section><h2><span class="n">2</span> Now running</h2>
        <div id="status" class="status"></div>
        <div id="big" class="big sm"></div>
        <div class="row ctl">
          <button data-a="start" class="primary">▶ Start</button><button data-a="pause">⏸ Pause</button><button data-a="reset" title="Back to the full time">↺ Restart this talk</button>
          <button data-a="prev">⏮ Previous talk</button><button data-a="next">Next talk ⏭</button>
          <button data-a="adj" data-s="60" title="Give the speaker one more minute">+1 min</button><button data-a="adj" data-s="-60" title="Take one minute away">−1 min</button>
        </div>
        <p class="hint">Keyboard: Space start/pause, N next, P previous, R restart, ↑/↓ add or remove a minute.</p>
      </section>

      <section><h2><span class="n">3</span> Schedule</h2>
        <p class="hint">Your talks, in order. Press ▶ on a talk to run it. Times are minutes:seconds, for example 10:00 or 5:30 (a plain number means minutes).</p>
        <div class="tl">${room.timers.map((t, i) => `<div class="trow ${t.id === room.run.timerId ? 'cur' : ''}" data-id="${t.id}">
          <div class="tplay"><button data-a="startid" title="Run this talk now">▶</button><div class="idx">${i + 1}</div></div>
          <label>Title<input data-f="title" value="${esc(t.title)}" placeholder="Talk title"></label>
          <label>Speaker<input data-f="speaker" value="${esc(t.speaker)}" placeholder="Optional"></label>
          <label>Time (min:sec)<input data-f="duration" value="${durText(t.duration)}" inputmode="numeric" placeholder="10:00"></label>
          <label>Type<select data-f="mode">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === t.mode ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="chk"><input data-f="linked" type="checkbox" ${t.linked ? 'checked' : ''}> Start next automatically</label>
          <div class="tact"><button data-a="sched" title="Start this talk at a set time of day">Schedule</button><button data-a="up" title="Move up">↑</button><button data-a="down" title="Move down">↓</button><button data-a="del" title="Delete this talk" class="danger">Delete</button></div>
        </div>`).join('')}</div>
        <button data-a="add">+ Add a talk</button>
        <p class="hint">${room.schedule ? `Scheduled start: ${new Date(room.schedule.at).toLocaleString()} (<a href="#" data-a="unsched">cancel</a>)` : 'Types: Countdown counts down to zero (turns yellow, then red, then flashes when over). Count up shows time elapsed. Clock shows the time of day.'}</p>
      </section>

      <section><h2><span class="n">4</span> Message to the speaker</h2>
        <p class="hint">Shows big on the stage screen until you hide it.</p>
        <div class="row"><input id="mt" placeholder='e.g. "2 minutes left"' value="${esc(room.message.text)}" class="grow">
          <select id="mc"><option value="white">White</option><option value="green">Green: all good</option><option value="yellow">Yellow: warning</option><option value="red">Red: stop</option></select>
          <label class="chk"><input type="checkbox" id="mf" ${room.message.flash ? 'checked' : ''}> Flash</label>
          <button data-a="show" class="primary">Show on stage</button><button data-a="hide">Hide</button></div>
        <div class="row quick">Quick:${['5 min left', '2 min left', '1 min left', 'Wrap up'].map(m => `<button data-q="${m}">${m}</button>`).join('')}</div>
      </section>
      <p class="foot">Timedstage demo. Rooms are kept only while the server is awake.</p></main>`;
    $('#mc').value = room.message.color;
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
  const s = $('#status'); if (s) s.innerHTML = !d.timer ? 'Nothing running yet. Press <b>Start</b> to run the first talk.' :
    `${d.running ? '<span class="dot on"></span> Running' : '<span class="dot"></span> Paused'}: <b>${esc(d.timer.title)}</b>${d.timer.speaker ? ' · ' + esc(d.timer.speaker) : ''}` + (d.phase === 'overtime' ? ' <em class="now">OVER TIME</em>' : '');
}
document.addEventListener('keydown', e => {
  if (parts[2] !== 'control' || !room || editing() || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === ' ') act({ type: room.run.running ? 'pause' : 'start' });
  else if (k === 'n') act({ type: 'next' }); else if (k === 'p') act({ type: 'prev' }); else if (k === 'r') act({ type: 'reset' });
  else if (k === 'arrowup') act({ type: 'adjust', seconds: 60 }); else if (k === 'arrowdown') act({ type: 'adjust', seconds: -60 });
  else return;
  e.preventDefault();
});
function bindControls() {
  $('#name').onchange = e => act({ type: 'rename', name: e.target.value });
  app.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); } catch { const i = b.closest('.share').querySelector('input'); i.select(); document.execCommand('copy'); }
    b.textContent = 'Copied ✓'; setTimeout(() => (b.textContent = 'Copy'), 1500);
  });
  app.querySelectorAll('[data-q]').forEach(b => b.onclick = () => act({ type: 'message', text: b.dataset.q, color: b.dataset.q === 'Wrap up' ? 'red' : 'yellow', flash: false, visible: true }));
  app.querySelectorAll('[data-a]').forEach(b => b.onclick = ev => {
    ev.preventDefault();
    const a = b.dataset.a, id = b.closest('[data-id]')?.dataset.id;
    if (a === 'start') act({ type: 'start' });
    else if (['pause', 'reset', 'next', 'prev'].includes(a)) act({ type: a });
    else if (a === 'adj') act({ type: 'adjust', seconds: +b.dataset.s });
    else if (a === 'startid') act({ type: 'start', id });
    else if (a === 'up') act({ type: 'move', id, dir: -1 });
    else if (a === 'down') act({ type: 'move', id, dir: 1 });
    else if (a === 'del') { if (confirm('Delete this talk?')) act({ type: 'deleteTimer', id }); }
    else if (a === 'add') act({ type: 'addTimer', timer: { title: 'New talk', duration: 600 } });
    else if (a === 'unsched') act({ type: 'schedule', at: null });
    else if (a === 'sched') { const v = prompt('Start this talk at what time today? Use 24h, like 14:30. Leave empty to cancel a scheduled start.'); if (v === null) return; const mm = v.match(/^(\d{1,2}):(\d{2})$/);
      if (!v) act({ type: 'schedule', at: null }); else if (mm) { const d = new Date(now()); d.setHours(+mm[1], +mm[2], 0, 0); if (d.getTime() <= now()) d.setDate(d.getDate() + 1); act({ type: 'schedule', id, at: d.getTime() }); } else alert('Please use the format 14:30'); }
    else if (a === 'show') act({ type: 'message', text: $('#mt').value, color: $('#mc').value, flash: $('#mf').checked, visible: true });
    else if (a === 'hide') act({ type: 'hideMessage' });
  });
  app.querySelectorAll('[data-f]').forEach(i => i.onchange = () => {
    const id = i.closest('[data-id]').dataset.id, f = i.dataset.f;
    if (f === 'duration') { const s = parseDuration(i.value); if (s == null) { alert('Use minutes:seconds, like 10:00 or 5:30'); render(); return; } return act({ type: 'updateTimer', id, duration: s }); }
    act({ type: 'updateTimer', id, [f]: i.type === 'checkbox' ? i.checked : i.value });
  });
}
