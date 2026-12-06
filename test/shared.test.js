import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('public/engine.js is in sync and browser-safe', () => {
  const a = fs.readFileSync(new URL('../engine.js', import.meta.url), 'utf8');
  assert.equal(fs.readFileSync(new URL('../public/engine.js', import.meta.url), 'utf8'), a, 'run: cp engine.js public/engine.js');
  assert.equal(/from\s+['"]node:/.test(a), false, 'engine.js is served to browsers: no node: imports');
});
