import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';

const start = async (port, file) => { const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: port, DATA_FILE: file } }); await once(p.stdout, 'data'); return p; };

test('rooms survive a restart; SIGTERM flushes immediately; no temp file left', async () => {
  const port = 3800 + Math.floor(Math.random() * 100), file = `/tmp/persist-${port}.json`;
  fs.rmSync(file, { force: true });
  let p = await start(port, file);
  const { id, key } = await (await fetch(`http://localhost:${port}/api/rooms`, { method: 'POST', body: '{}' })).json();
  await fetch(`http://localhost:${port}/api/v1/rooms/${id}/actions`, { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: '{"type":"rename","name":"Gala"}' });
  p.kill('SIGTERM'); await once(p, 'exit'); // before the 2s timer fires
  assert.equal(fs.existsSync(file + '.tmp'), false);
  p = await start(port, file);
  try {
    const st = await (await fetch(`http://localhost:${port}/api/v1/rooms/${id}`)).json();
    assert.equal(st.room.name, 'Gala');
  } finally { p.kill(); }
});
