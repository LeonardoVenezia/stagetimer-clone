import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';

test('API docs: every documented example works as written; read key cannot change anything', async () => {
  const port = 4300 + Math.floor(Math.random() * 90), B = `http://localhost:${port}`;
  fs.rmSync(`/tmp/ad-${port}.json`, { force: true });
  const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: port, DATA_FILE: `/tmp/ad-${port}.json` } }); await once(p.stdout, 'data');
  try {
    const { id, key: CTL } = await (await fetch(`${B}/api/rooms`, { method: 'POST', body: '{}' })).json();
    const H = k => ({ authorization: `Bearer ${k}` });
    // read key is created for the control key holder and is visible in the control state
    const ctl = await (await fetch(`${B}/api/v1/rooms/${id}`, { headers: H(CTL) })).json();
    const READ = ctl.room.readKey; assert.match(READ, /^[0-9a-f]{24}$/);
    // read: with read key, shape from the docs, no keys leaked to a read-key holder
    const rd = await fetch(`${B}/api/v1/rooms/${id}`, { headers: H(READ) }); assert.equal(rd.status, 200);
    const rj = await rd.json(); assert.equal(rj.current, null); assert.ok(rj.now > 0 && Array.isArray(rj.room.timers));
    assert.ok(!JSON.stringify(rj).includes(CTL), 'read key holder must not see the control key');
    // read key cannot do anything: start, message, rotate, delete, password, questions list
    for (const a of [{ type: 'start' }, { type: 'message', text: 'x', visible: true }, { type: 'rotateReadKey' }, { type: 'setViewPassword', view: 'output', password: 'abcd' }, { type: 'deleteTimer', id: rj.room.timers[0].id }]) {
      const r = await fetch(`${B}/api/v1/rooms/${id}/actions`, { method: 'POST', headers: H(READ), body: JSON.stringify(a) });
      assert.equal(r.status, 401, a.type); assert.deepEqual(await r.json(), { error: 'this token is read-only', code: 'unauthorized' });
    }
    assert.equal((await fetch(`${B}/api/rooms/${id}/questions`, { headers: H(READ) })).status, 403);
    assert.equal((await fetch(`${B}/api/v1/rooms/${id}`, { headers: H(READ) }).then(r => r.json())).room.run.running, false);
    // control: examples from the docs
    const act = (b, k = CTL) => fetch(`${B}/api/v1/rooms/${id}/actions`, { method: 'POST', headers: H(k), body: JSON.stringify(b) });
    for (const b of [{ type: 'start' }, { type: 'pause' }, { type: 'next' }, { type: 'message', text: '2 minutes left', color: 'yellow', flash: false, visible: true }]) assert.equal((await act(b)).status, 200, b.type);
    const after = await (await fetch(`${B}/api/v1/rooms/${id}`, { headers: H(READ) })).json();
    assert.equal(after.current.title, 'Keynote'); assert.equal(after.room.message.text, '2 minutes left'); assert.ok(['normal', 'yellow', 'red'].includes(after.current.phase));
    assert.equal((await act({ type: 'nope' })).status, 400);
    assert.equal((await act({ type: 'start' }, 'wrong')).status, 401);
    assert.equal((await fetch(`${B}/api/v1/rooms/zzzz`, { headers: H(READ) })).status, 404);
    // questions example
    assert.equal((await fetch(`${B}/api/rooms/${id}/ask`, { method: 'POST', body: JSON.stringify({ text: 'Will the slides be shared?', name: 'Ana' }) })).status, 200);
    assert.equal((await (await fetch(`${B}/api/rooms/${id}/questions`, { headers: H(CTL) })).json()).questions.length, 1);
    // rotate: old read key dies, new works
    await act({ type: 'rotateReadKey' });
    const oldRead = await fetch(`${B}/api/v1/rooms/${id}`, { headers: H(READ) });
    assert.equal(oldRead.status, 401, 'the rotated read key stops working'); assert.deepEqual(await oldRead.json(), { error: 'invalid token', code: 'unauthorized' });
    const ctl2 = await (await fetch(`${B}/api/v1/rooms/${id}`, { headers: H(CTL) })).json(); assert.notEqual(ctl2.room.readKey, READ);
    // role keys, exactly as docs/API.md shows them
    const ctl3 = await (await fetch(`${B}/api/v1/rooms/${id}`, { headers: H(CTL) })).json();
    const OP = ctl3.room.operatorKey, MOD = ctl3.room.moderatorKey;
    const act2 = (b, k) => fetch(`${B}/api/v1/rooms/${id}/actions`, { method: 'POST', headers: H(k), body: JSON.stringify(b) });
    assert.equal((await act2({ type: 'start' }, OP)).status, 200);
    assert.equal((await act2({ type: 'next' }, OP)).status, 200);
    const denied = await act2({ type: 'deleteTimer', id: ctl3.room.timers[0].id }, OP);
    assert.equal(denied.status, 403); assert.deepEqual(await denied.json(), { error: 'this key cannot do that (needs the control key)', code: 'forbidden' });
    const qres = await fetch(`${B}/api/rooms/${id}/questions`, { headers: H(MOD) }); assert.equal(qres.status, 200);
    const q = (await qres.json()).questions[0]; assert.ok(q, 'the moderator key reads the questions');
    assert.equal((await act2({ type: 'questionStatus', id: q.id, status: 'shown' }, MOD)).status, 200);
    const closed = await fetch(`${B}/api/v1/rooms/${id}?view=control&key=${OP}`);
    assert.equal(closed.status, 403); assert.deepEqual(await closed.json(), { error: 'this key cannot open that screen', code: 'forbidden' });
    assert.equal((await act2({ type: 'rotateRoleKey', role: 'operator' }, CTL)).status, 200);
    assert.equal((await act2({ type: 'start' }, OP)).status, 401);
    // docs served
    const d = await fetch(`${B}/docs/api`); assert.equal(d.status, 200); assert.match(await d.text(), /# Timedstage API/);
  } finally { p.kill(); }
});
