import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';

test('accounts: signup, login, dashboard rooms, isolation, delete, hashed storage', async () => {
  const port = 3900 + Math.floor(Math.random() * 90), file = `/tmp/acc-${port}.json`, B = `http://localhost:${port}`;
  for (const f of [file, file + '.users.json']) fs.rmSync(f, { force: true });
  const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: port, DATA_FILE: file } }); await once(p.stdout, 'data');
  const call = async (path, o = {}, ck) => { const r = await fetch(B + path, { ...o, headers: { ...(ck ? { cookie: ck } : {}), ...(o.headers || {}) } }); return { r, j: await r.json().catch(() => ({})) }; };
  const post = (path, obj, ck) => call(path, { method: 'POST', body: JSON.stringify(obj) }, ck);
  try {
    assert.equal((await post('/api/signup', { email: 'bad', password: 'longenough' })).r.status, 400);
    assert.equal((await post('/api/signup', { email: 'a@x.com', password: 'short' })).r.status, 400);
    const a = await post('/api/signup', { email: 'Ana@Example.com', password: 'correct horse' });
    assert.equal(a.r.status, 200); assert.equal(a.j.user.email, 'ana@example.com');
    const setc = a.r.headers.get('set-cookie'); assert.match(setc, /HttpOnly/); const ckA = setc.split(';')[0];
    assert.equal((await post('/api/signup', { email: 'ana@example.com', password: 'another one' })).r.status, 400);
    assert.equal((await call('/api/me', {}, ckA)).j.user.email, 'ana@example.com');
    assert.equal((await call('/api/me')).j.user, null);
    // a room created while logged in shows in the dashboard; an anonymous one does not
    const mineR = (await post('/api/rooms', { name: 'Gala' }, ckA)).j; await post('/api/rooms', {});
    const list = (await call('/api/my/rooms', {}, ckA)).j.rooms; assert.deepEqual(list.map(r => r.name), ['Gala']); assert.equal(list[0].key, mineR.key);
    assert.equal((await call('/api/my/rooms')).r.status, 401);
    // second user cannot see or delete it
    const bob = await post('/api/signup', { email: 'bob@example.com', password: 'bobs password' }); const ckB = bob.r.headers.get('set-cookie').split(';')[0];
    assert.deepEqual((await call('/api/my/rooms', {}, ckB)).j.rooms, []);
    assert.equal((await call(`/api/my/rooms/${mineR.id}`, { method: 'DELETE' }, ckB)).r.status, 404);
    // public state never exposes owner or key
    const pub = JSON.stringify((await call(`/api/v1/rooms/${mineR.id}`)).j); assert.ok(!pub.includes(mineR.key) && !pub.includes('owner'));
    // duplicate then delete
    const dup = (await post(`/api/my/rooms/${mineR.id}/duplicate`, {}, ckA)).j; assert.notEqual(dup.id, mineR.id);
    assert.equal((await call('/api/my/rooms', {}, ckA)).j.rooms.length, 2);
    assert.equal((await call(`/api/my/rooms/${dup.id}`, { method: 'DELETE' }, ckA)).r.status, 200);
    assert.equal((await call('/api/my/rooms', {}, ckA)).j.rooms.length, 1);
    // login: wrong password, rate limit, right password; logout kills the session
    assert.equal((await post('/api/login', { email: 'ana@example.com', password: 'nope nope' })).j.code, 'bad');
    const ok = await post('/api/login', { email: 'ana@example.com', password: 'correct horse' }); assert.equal(ok.r.status, 200);
    const ck2 = ok.r.headers.get('set-cookie').split(';')[0];
    await post('/api/logout', {}, ck2); assert.equal((await call('/api/me', {}, ck2)).j.user, null);
    for (let i = 0; i < 5; i++) await post('/api/login', { email: 'bob@example.com', password: 'wrong wrong' });
    assert.equal((await post('/api/login', { email: 'bob@example.com', password: 'bobs password' })).r.status, 429);
    // storage: password is hashed, never plain
    p.kill('SIGTERM'); await once(p, 'exit');
    const raw = fs.readFileSync(file + '.users.json', 'utf8'); assert.ok(!raw.includes('correct horse') && raw.includes('scrypt') === false && raw.includes('"hash"'));
  } finally { p.kill(); }
});
