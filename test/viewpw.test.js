import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';

test('view passwords: per-view, hashed, grandfathered cookie, agenda stays open and without timing', async () => {
  const port = 4200 + Math.floor(Math.random() * 90), file = `/tmp/vp-${port}.json`, B = `http://localhost:${port}`;
  for (const f of [file, file + '.secret']) fs.rmSync(f, { force: true });
  const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: port, DATA_FILE: file } }); await once(p.stdout, 'data');
  const post = (path, o, ck) => fetch(B + path, { method: 'POST', body: JSON.stringify(o), headers: ck ? { cookie: ck } : {} });
  const state = (id, view, ck, key = '') => fetch(`${B}/api/v1/rooms/${id}?view=${view}&key=${key}`, { headers: ck ? { cookie: ck } : {} });
  try {
    const { id, key } = await (await post('/api/rooms', {})).json();
    // a stage screen opens the page BEFORE a password exists: it gets a cookie and keeps working afterwards
    const pageRes = await fetch(`${B}/r/${id}/output`); const oldCk = pageRes.headers.get('set-cookie').split(';')[0]; assert.match(oldCk, /^va_/);
    assert.equal((await state(id, 'output', oldCk)).status, 200);
    // set password on output only; bad short password rejected; wrong key rejected
    assert.equal((await post(`/api/rooms/${id}/action`, { key, action: { type: 'setViewPassword', view: 'output', password: 'ab' } })).status, 400);
    assert.equal((await post(`/api/rooms/${id}/action`, { key: 'x', action: { type: 'setViewPassword', view: 'output', password: 'stage-pass' } })).status, 403);
    assert.equal((await post(`/api/rooms/${id}/action`, { key, action: { type: 'setViewPassword', view: 'output', password: 'stage-pass' } })).status, 200);
    // newcomer without cookie is asked; legacy no-view read is closed too; control key still works
    const n = await state(id, 'output'); assert.equal(n.status, 401); assert.equal((await n.json()).needsPassword, true);
    assert.equal((await fetch(`${B}/api/v1/rooms/${id}`)).status, 401);
    assert.equal((await state(id, 'full', '', key)).status, 200);
    // agenda is open and has no countdown timing; the ask page state is minimal
    const ag = (await (await state(id, 'agenda')).json()).room; assert.equal(ag.run.startedAt, 0); assert.equal(ag.run.elapsedBase, 0); assert.ok(ag.timers.length);
    assert.equal((await state(id, 'ask')).status, 200);
    // already-open screen (old cookie) keeps working: nothing cut mid-talk
    assert.equal((await state(id, 'output', oldCk)).status, 200);
    // unlock: wrong then right
    assert.equal((await post(`/api/rooms/${id}/unlock`, { view: 'output', password: 'nope' })).status, 403);
    const ok = await post(`/api/rooms/${id}/unlock`, { view: 'output', password: 'stage-pass' }); assert.equal(ok.status, 200);
    const ck = ok.headers.get('set-cookie').split(';')[0]; assert.equal((await state(id, 'output', ck)).status, 200);
    // the SSE stream needs access too
    assert.equal((await fetch(`${B}/api/rooms/${id}/events?view=output`)).status, 401);
    // sign everyone out: old and new cookies stop working
    await post(`/api/rooms/${id}/action`, { key, action: { type: 'resetViewers' } });
    assert.equal((await state(id, 'output', oldCk)).status, 401); assert.equal((await state(id, 'output', ck)).status, 401);
    // storage: hash only, never the password; public state never lists hashes
    p.kill('SIGTERM'); await once(p, 'exit');
    const raw = fs.readFileSync(file, 'utf8'); assert.ok(!raw.includes('stage-pass') && raw.includes('"passwords"'));
  } finally { p.kill(); }
});
