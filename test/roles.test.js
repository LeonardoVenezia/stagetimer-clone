import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import { ROLES } from '../roles.js';

test('role keys: operator runs the show, moderator handles questions, neither reaches the rest', async () => {
  const port = 4500 + Math.floor(Math.random() * 90), B = `http://localhost:${port}`, file = `/tmp/roles-${port}.json`;
  fs.rmSync(file, { force: true });
  const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: port, DATA_FILE: file } }); await once(p.stdout, 'data');
  const H = k => ({ authorization: `Bearer ${k}` });
  try {
    const { id, key: CTL } = await (await fetch(`${B}/api/rooms`, { method: 'POST', body: '{}' })).json();
    const state = async k => (await (await fetch(`${B}/api/v1/rooms/${id}`, { headers: H(k) })).json()).room;
    const ctl = await state(CTL), { operatorKey: OP, moderatorKey: MOD, readKey: READ } = ctl;
    for (const [n, k] of [['operator', OP], ['moderator', MOD], ['read', READ]]) assert.match(k, /^[0-9a-f]{16,}$/, n);
    assert.equal(new Set([CTL, OP, MOD, READ]).size, 4, 'four different keys');
    // a key holder never sees another key
    for (const [k, v, who] of [[OP, 'operator', 'operator'], [MOD, 'moderator', 'moderator'], [READ, 'full', 'read']]) {
      const r = await fetch(`${B}/api/v1/rooms/${id}?view=${v}&key=${k}`); assert.equal(r.status, 200, v);
      const j = JSON.stringify(await r.json()); for (const s of [CTL, OP, MOD, READ]) assert.ok(!j.includes(s), 'key leaked to a ' + who + ' key holder');
    }
    const act = (b, k) => fetch(`${B}/api/v1/rooms/${id}/actions`, { method: 'POST', headers: H(k), body: JSON.stringify(b) });
    const opState = await state(OP), timerId = opState.timers[0].id;
    assert.equal(opState.role, 'operator');
    // operator: the show
    for (const b of [{ type: 'start' }, { type: 'pause' }, { type: 'next' }, { type: 'prev' }, { type: 'adjust', seconds: 60 }, { type: 'reset' }, { type: 'start', id: timerId }]) assert.equal((await act(b, OP)).status, 200, 'operator may ' + b.type);
    // operator: not the agenda, not the keys, not passwords, not the message
    for (const b of [{ type: 'deleteTimer', id: timerId }, { type: 'addTimer', timer: { title: 'x' } }, { type: 'updateTimer', id: timerId, title: 'x' }, { type: 'message', text: 'x', visible: true }, { type: 'setViewPassword', view: 'output', password: 'abcd' }, { type: 'rotateRoleKey', role: 'operator' }, { type: 'rotateReadKey' }, { type: 'rename', name: 'x' }, { type: 'questionStatus', id: 'q', status: 'shown' }]) {
      const r = await act(b, OP); assert.equal(r.status, 403, 'operator must not ' + b.type); assert.equal((await r.json()).code, 'forbidden');
    }
    // moderator: questions only
    assert.equal((await fetch(`${B}/api/rooms/${id}/ask`, { method: 'POST', body: JSON.stringify({ text: 'Will the slides be shared?', name: 'Ana' }) })).status, 200);
    const qs = await (await fetch(`${B}/api/rooms/${id}/questions`, { headers: H(MOD) })).json();
    assert.equal(qs.questions.length, 1);
    assert.equal((await act({ type: 'questionStatus', id: qs.questions[0].id, status: 'shown' }, MOD)).status, 200);
    for (const b of [{ type: 'start' }, { type: 'pause' }, { type: 'next' }, { type: 'deleteTimer', id: timerId }, { type: 'setViewPassword', view: 'output', password: 'abcd' }]) assert.equal((await act(b, MOD)).status, 403, 'moderator must not ' + b.type);
    // read key: read only, as documented
    assert.deepEqual(await (await act({ type: 'start' }, READ)).json(), { error: 'this token is read-only', code: 'unauthorized' });
    assert.equal((await fetch(`${B}/api/rooms/${id}/questions`, { headers: H(READ) })).status, 403);
    // control key: everything
    for (const b of [{ type: 'message', text: '2 min', visible: true }, { type: 'rename', name: 'Gala' }]) assert.equal((await act(b, CTL)).status, 200, b.type);
    // each key opens only its own screen
    const view = (v, k) => fetch(`${B}/api/v1/rooms/${id}?view=${v}&key=${k}`);
    for (const [v, k, want] of [['control', OP, 403], ['control', MOD, 403], ['operator', OP, 200], ['operator', MOD, 403], ['moderator', MOD, 200], ['moderator', OP, 403], ['full', MOD, 403], ['control', CTL, 200], ['moderator', CTL, 200]]) assert.equal((await view(v, k)).status, want, `${v} with ${k === CTL ? 'control' : k === OP ? 'operator' : 'moderator'} key`);
    const opScreen = (await (await view('operator', OP)).json()).room;
    assert.ok(opScreen.timers.length && opScreen.run, 'the operator screen gets the talks and the run, not a stripped state');
    assert.ok(!JSON.stringify(opScreen).includes(CTL), 'and still no keys');
    const mod = (await (await view('moderator', MOD)).json()).room;
    assert.deepEqual(Object.keys(mod).sort(), ['id', 'name', 'role'], 'the moderator gets the name and nothing else');
    // the live stream follows the same rule
    assert.equal((await fetch(`${B}/api/rooms/${id}/events?view=operator&key=${OP}`)).status, 200);
    assert.equal((await fetch(`${B}/api/rooms/${id}/events?view=operator&key=${MOD}`)).status, 403);
    // the page endpoint (the one the operator and moderator screens use) enforces roles too
    const post = (b, k) => fetch(`${B}/api/rooms/${id}/action`, { method: 'POST', body: JSON.stringify({ key: k, action: b }) });
    assert.equal((await post({ type: 'next' }, OP)).status, 200);
    assert.equal((await post({ type: 'deleteTimer', id: timerId }, OP)).status, 403);
    assert.equal((await post({ type: 'questionStatus', id: qs.questions[0].id, status: 'pending' }, MOD)).status, 200);
    assert.equal((await post({ type: 'start' }, MOD)).status, 403);
    assert.equal((await post({ type: 'start' }, 'x')).status, 403);
    // rotating one role key: the old one dies, everyone else keeps working
    assert.equal((await act({ type: 'rotateRoleKey', role: 'operator' }, CTL)).status, 200);
    const newOp = (await state(CTL)).operatorKey;
    assert.notEqual(newOp, OP);
    assert.equal((await act({ type: 'start' }, OP)).status, 401);
    assert.equal((await act({ type: 'start' }, newOp)).status, 200);
    assert.equal((await act({ type: 'start' }, CTL)).status, 200);
    assert.equal((await act({ type: 'questionStatus', id: qs.questions[0].id, status: 'shown' }, MOD)).status, 200);
    assert.equal((await act({ type: 'rotateRoleKey', role: 'control' }, CTL)).status, 400, 'the control key cannot be rotated by action');
    // the whole matrix, straight from roles.js: every action, every screen, all four keys
    const { ACTIONS, SCREENS, can, canOpen } = await import('../roles.js');
    const fresh = await state(CTL), keys = { control: CTL, operator: fresh.operatorKey, moderator: fresh.moderatorKey, read: fresh.readKey };
    for (const role of ['operator', 'moderator', 'read']) {
      for (const type of ACTIONS) {
        const r = await act({ type }, keys[role]);
        if (!can(role, type)) assert.equal(r.status, role === 'read' ? 401 : 403, `${role} must not send ${type} (got ${r.status})`);
        else assert.notEqual(r.status, 403, `${role} may send ${type} (got ${r.status})`);
      }
      for (const screen of SCREENS) assert.equal((await fetch(`${B}/api/v1/rooms/${id}?view=${screen}&key=${keys[role]}`)).status, canOpen(role, screen) ? 200 : 403, `${role} / ${screen}`);
    }
    const rotates = ['rotateReadKey', 'rotateRoleKey', 'resetViewers']; // these would change the keys the loop above uses
    for (const type of ACTIONS.filter(t => !rotates.includes(t))) assert.notEqual((await act({ type }, CTL)).status, 403, 'control may send ' + type);
    for (const screen of SCREENS) assert.equal((await fetch(`${B}/api/v1/rooms/${id}?view=${screen}&key=${CTL}`)).status, 200, 'control / ' + screen);
    for (const type of rotates) assert.notEqual((await act({ type }, CTL)).status, 403, 'control may send ' + type);
    // a key that is not this room's is not a free pass to the public view
    assert.equal((await fetch(`${B}/api/v1/rooms/${id}?key=deadbeefdeadbeef`)).status, 401);
    assert.equal((await fetch(`${B}/api/v1/rooms/${id}?view=output&key=deadbeefdeadbeef`)).status, 401);
    assert.equal((await fetch(`${B}/api/rooms/${id}/events?key=deadbeefdeadbeef`)).status, 401);
    // keys survive a restart
    p.kill('SIGTERM'); await once(p, 'exit');
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))[0];
    assert.equal(raw.operatorKey, newOp); assert.equal(raw.moderatorKey, MOD); assert.equal(raw.key, CTL);
  } finally { p.kill(); }
});
