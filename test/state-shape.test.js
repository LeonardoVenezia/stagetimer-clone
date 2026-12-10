import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';

// A 200 with the wrong shape is a bug that a status-only test cannot see: the operator screen
// once got the question page's state and its readout showed "—". This pins every screen's state.
test('every screen gets the shape it needs, and none of them gets a key', async () => {
  const port = 4600 + Math.floor(Math.random() * 90), B = `http://localhost:${port}`, file = `/tmp/shape-${port}.json`;
  for (const f of [file, file + '.secret']) fs.rmSync(f, { force: true });
  const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: port, DATA_FILE: file } }); await once(p.stdout, 'data');
  try {
    const { id, key: CTL } = await (await fetch(`${B}/api/rooms`, { method: 'POST', body: JSON.stringify({ name: 'Gala', timers: [{ title: 'Apertura', speaker: 'Ana', duration: 300 }, { title: 'Charla', duration: 600 }] }) })).json();
    const act = a => fetch(`${B}/api/rooms/${id}/action`, { method: 'POST', body: JSON.stringify({ key: CTL, action: a }) });
    await act({ type: 'setViewPassword', view: 'output', password: 'stage-pass' }); // the stage screen is protected, like in a real show
    await act({ type: 'updateTimer', id: (await (await fetch(`${B}/api/v1/rooms/${id}`, { headers: { authorization: `Bearer ${CTL}` } })).json()).room.timers[0].id, notes: 'Esperar el video' });
    await act({ type: 'start' });
    assert.equal((await fetch(`${B}/api/rooms/${id}/ask`, { method: 'POST', body: JSON.stringify({ text: 'Pregunta', name: 'Ana' }) })).status, 200);
    const { operatorKey: OP, moderatorKey: MOD, readKey: READ } = (await (await fetch(`${B}/api/v1/rooms/${id}`, { headers: { authorization: `Bearer ${CTL}` } })).json()).room;
    const who = k => k === CTL ? 'control' : k === OP ? 'operator' : k === MOD ? 'moderator' : 'read';
    const get = async (view, k) => { const r = await fetch(`${B}/api/v1/rooms/${id}?view=${view}&key=${k}`); assert.equal(r.status, 200, `${view} with the ${who(k)} key`); return r.json(); };
    // control: everything the panel draws, keys included
    const ctl = (await get('control', CTL)).room;
    assert.equal(ctl.role, 'control');
    for (const f of ['id', 'name', 'timers', 'run', 'message', 'style', 'version', 'locked', 'readKey', 'operatorKey', 'moderatorKey', 'startAt', 'startShiftMs']) assert.ok(f in ctl, 'the control state carries ' + f);
    assert.equal(ctl.timers.length, 2); assert.equal(ctl.run.running, true); assert.deepEqual(ctl.locked, ['output']);
    assert.deepEqual(ctl.blackout, { on: false, show: 'black' }, 'a room starts out of blackout');
    const noScreens = { control: 0, operator: 0, stage: 0, agenda: 0, questions: 0, moderator: 0 };
    assert.deepEqual(ctl.screens, noScreens, 'the control state counts the open screens, and nothing is open in this test');
    // operator: the talks and the run, never the keys
    const op = (await get('operator', OP)).room;
    assert.equal(op.role, 'operator');
    for (const f of ['timers', 'run', 'message', 'style', 'startShiftMs']) assert.ok(f in op, 'the operator state carries ' + f);
    for (const k of ['readKey', 'operatorKey', 'moderatorKey', 'key', 'owner']) assert.ok(!(k in op), 'the operator state must not carry ' + k);
    assert.equal(op.run.timerId, op.timers[0].id); assert.equal(op.timers[1].title, 'Charla');
    assert.equal(op.timers[0].notes, 'Esperar el video', 'the operator screen gets the notes of the current talk');
    assert.deepEqual(op.screens, noScreens, 'the operator screen sees the same count');
    // moderator: the name and nothing else
    assert.deepEqual((await get('moderator', MOD)).room, { id, name: 'Gala', role: 'moderator' });
    // agenda: the list, no countdown timing, no scheduled start
    const ag = (await get('agenda', READ)).room;
    assert.equal(ag.timers.length, 2); assert.equal(ag.run.startedAt, 0); assert.equal(ag.run.elapsedBase, 0); assert.equal(ag.schedule, null);
    assert.equal(ag.timers[0].notes, 'Esperar el video', 'the agenda can show the notes for the crew (?notes=1)');
    // ask: nothing but the event name
    const ask = (await get('ask', READ)).room;
    assert.deepEqual(ask.timers, []); assert.equal(ask.message.visible, false); assert.deepEqual(ask.style, {}); assert.equal(ask.name, 'Gala');
    // stage screen: the timer and the message, no keys
    const out = (await get('output', CTL)).room;
    assert.equal(out.timers.length, 2); for (const k of ['readKey', 'operatorKey', 'moderatorKey', 'screens']) assert.ok(!(k in out));
    assert.deepEqual(out.blackout, { on: false, show: 'black' }, 'the stage screen knows the blackout state, so it comes back dark');
    // read key: the raw room, no keys anywhere in it
    const rd = (await get('full', READ)).room;
    assert.equal(rd.role, 'read'); assert.equal(rd.timers.length, 2);
    for (const k of [CTL, OP, MOD, READ]) assert.ok(!JSON.stringify(rd).includes(k), 'the read state must not contain a key');
    assert.ok(!('screens' in rd), 'the raw state does not tell a reader who else is watching');
    // blackout reaches the stage state, and the audience screens stay clean of keys while carrying it
    await act({ type: 'blackout', on: true, show: 'clock' });
    const outB = (await get('output', CTL)).room;
    assert.deepEqual(outB.blackout, { on: true, show: 'clock' }, 'the stage state carries the blackout that was set');
    assert.equal(outB.run.running, true, 'a blackout does not stop the show');
    assert.deepEqual((await get('agenda', READ)).room.blackout, { on: true, show: 'clock' }, 'the agenda knows it too');
    await act({ type: 'blackout', on: false });

    // current is computed for the screens that show timing, and withheld from the moderator
    const cur = (await get('operator', OP)).current;
    assert.equal(cur.title, 'Apertura'); assert.equal(cur.running, true); assert.ok(cur.remainingMs > 0 && cur.remainingMs <= 300000);
    assert.equal((await get('moderator', MOD)).current, undefined, 'the moderator gets no timer data');
  } finally { p.kill(); }
});
