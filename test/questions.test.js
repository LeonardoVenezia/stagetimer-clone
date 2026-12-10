import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';

test('audience questions: public ask, keyed moderator list, send to stage, rate limit, no leak', async () => {
  const port = 4000 + Math.floor(Math.random() * 90), B = `http://localhost:${port}`;
  fs.rmSync(`/tmp/q-${port}.json`, { force: true });
  const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: port, DATA_FILE: `/tmp/q-${port}.json` } }); await once(p.stdout, 'data');
  const post = (path, o) => fetch(B + path, { method: 'POST', body: JSON.stringify(o) });
  try {
    const { id, key } = await (await post('/api/rooms', {})).json();
    assert.equal((await post(`/api/rooms/${id}/ask`, { text: '   ' })).status, 400);
    assert.equal((await post(`/api/rooms/${id}/ask`, { text: 'Will slides be shared?', name: 'Ana' })).status, 200);
    assert.equal((await post(`/api/rooms/${id}/ask`, { text: 'again too fast' })).status, 429);
    assert.equal((await fetch(`${B}/api/rooms/${id}/questions`)).status, 403);
    assert.equal((await fetch(`${B}/api/rooms/${id}/questions?key=wrong`)).status, 403);
    const { questions } = await (await fetch(`${B}/api/rooms/${id}/questions?key=${key}`)).json();
    assert.equal(questions.length, 1); assert.equal(questions[0].status, 'pending');
    const pub = JSON.stringify(await (await fetch(`${B}/api/v1/rooms/${id}`)).json()); assert.ok(!pub.includes('slides'), 'questions must not be in the public state');
    // only the key holder can send it to the stage
    assert.equal((await post(`/api/rooms/${id}/action`, { key: 'wrong', action: { type: 'questionStatus', id: questions[0].id, status: 'shown' } })).status, 403);
    assert.equal((await post(`/api/rooms/${id}/action`, { key, action: { type: 'questionStatus', id: questions[0].id, status: 'shown' } })).status, 200);
    const st = (await (await fetch(`${B}/api/v1/rooms/${id}`)).json()).room;
    assert.equal(st.message.text, 'Will slides be shared?'); assert.equal(st.message.visible, true);
  } finally { p.kill(); }
});
