import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('public/engine.js and public/roles.js are in sync and browser-safe', () => {
  for (const f of ['engine.js', 'roles.js']) {
    const a = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.equal(fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), a, `run: cp ${f} public/${f}`);
    assert.equal(/from\s+['"]node:/.test(a), false, `${f} is served to browsers: no node: imports`);
  }
});

import { spawn as spawn2 } from 'node:child_process';
import { once as once2 } from 'node:events';
test('operator, ask and moderate pages are served', async () => {
  const port = 4100 + Math.floor(Math.random() * 90);
  const p = spawn2('node', ['server.js'], { env: { ...process.env, PORT: port, DATA_FILE: `/tmp/pg-${port}.json` } }); await once2(p.stdout, 'data');
  try { for (const v of ['operator', 'ask', 'moderate']) { const r = await fetch(`http://localhost:${port}/r/abcd1234/${v}`); assert.equal(r.status, 200, v); assert.match(await r.text(), /app\.js/); } } finally { p.kill(); }
});
