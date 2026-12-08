import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

test('bearer action API: 401 without token, 200 with, state updates', async () => {
  const port = 3150 + Math.floor(Math.random() * 500);
  const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: port, DATA_FILE: `/tmp/api-test-${port}.json` } });
  await once(p.stdout, 'data');
  try {
    const base = `http://localhost:${port}`;
    const { id, key } = await (await fetch(`${base}/api/rooms`, { method: 'POST', body: '{}' })).json();
    const url = `${base}/api/v1/rooms/${id}/actions`;
    assert.equal((await fetch(url, { method: 'POST', body: '{"type":"start"}' })).status, 401);
    assert.equal((await fetch(url, { method: 'POST', headers: { authorization: 'Bearer wrong' }, body: '{"type":"start"}' })).status, 401);
    const ok = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: '{"type":"start"}' });
    assert.equal(ok.status, 200);
    const st = await (await fetch(`${base}/api/v1/rooms/${id}`)).json();
    assert.equal(st.room.run.running, true);
    assert.equal(JSON.stringify(st).includes(key), false, 'state must not leak key');
    assert.equal((await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: '{"type":"zzz"}' })).status, 400);
  } finally { p.kill(); }
});

test('healthz', async () => {
  const port = 3700 + Math.floor(Math.random() * 100);
  const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: port, DATA_FILE: `/tmp/hz-${port}.json` } });
  await once(p.stdout, 'data');
  try { assert.equal((await (await fetch(`http://localhost:${port}/healthz`)).json()).ok, true); } finally { p.kill(); }
});
