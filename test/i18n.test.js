import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('i18n: every language has the same keys as English', async () => {
  const src = readFileSync(new URL('../public/i18n.js', import.meta.url), 'utf8');
  const blocks = [...src.matchAll(/^  (\w\w): \{([\s\S]*?)^  \}/gm)].map(m => [m[1], new Set([...m[2].matchAll(/(?:^|[{,])\s*(\w+): '/g)].map(x => x[1]))]);
  assert.ok(blocks.length >= 2);
  const en = blocks.find(b => b[0] === 'en')[1];
  for (const [l, keys] of blocks) for (const k of en) assert.ok(keys.has(k), `${l} missing ${k}`);
});
test('i18n: every t() key used in app.js exists', () => {
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  const i18n = readFileSync(new URL('../public/i18n.js', import.meta.url), 'utf8');
  for (const m of app.matchAll(/\bt\('(\w+)'\)/g)) assert.ok(i18n.includes(` ${m[1]}:`) || i18n.includes(`{ ${m[1]}:`) || i18n.includes(`${m[1]}: `), m[1]);
});
