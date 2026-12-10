import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ROLES, ACTIONS, SCREENS, can, canOpen } from '../roles.js';

// docs/API.md carries the human table; roles.js is the machine one. These two tests fail
// when they disagree, so the doc cannot drift from what the server actually enforces.
const doc = fs.readFileSync(new URL('../docs/API.md', import.meta.url), 'utf8');
const cells = line => line.split('|').slice(1, -1).map(c => c.trim());
const tableAfter = header => {
  const lines = doc.split('\n'), i = lines.findIndex(l => l.startsWith(header));
  assert.ok(i > 0, `docs/API.md must have a table starting with ${header}`);
  const out = [];
  for (let j = i + 1; j < lines.length && lines[j].startsWith('|'); j++) if (!/^\|[\s|:-]+\|$/.test(lines[j])) out.push(cells(lines[j]));
  return { head: cells(lines[i]), rows: out };
};

test('docs/API.md: the screen matrix matches roles.js for every key', () => {
  const { head, rows } = tableAfter('| `?view=`');
  assert.deepEqual(head.slice(1).map(h => h.replace(/ key$/i, '').toLowerCase()), ROLES, 'one column per role, in the order of roles.js');
  const seen = new Set();
  for (const row of rows) {
    const views = [...row[0].matchAll(/`([a-z]+)`/g)].map(m => m[1]);
    assert.ok(views.length, 'every row names its screens: ' + row[0]);
    for (const v of views) {
      seen.add(v);
      ROLES.forEach((role, i) => assert.equal(row[i + 1] === 'yes', canOpen(role, v), `docs/API.md says ${role} ${row[i + 1] === 'yes' ? 'can' : 'cannot'} open ${v}; roles.js says the opposite`));
    }
  }
  for (const s of SCREENS) assert.ok(seen.has(s), `docs/API.md must list the screen "${s}"`);
});

test('docs/API.md: every action says which keys may send it, and every action is listed', () => {
  const { head, rows } = tableAfter('| `type` |');
  const who = head.indexOf('Who');
  assert.ok(who > 0, 'the action table has a "Who" column');
  const seen = new Set();
  for (const row of rows) {
    const types = [...row[0].matchAll(/`([A-Za-z]+)`/g)].map(m => m[1]);
    const roles = row[who].split(',').map(s => s.trim());
    for (const type of types) {
      seen.add(type);
      for (const role of ROLES) assert.equal(roles.includes(role), can(role, type), `docs/API.md says ${role} ${roles.includes(role) ? 'can' : 'cannot'} send ${type}; roles.js says the opposite`);
    }
  }
  for (const a of ACTIONS) assert.ok(seen.has(a), `docs/API.md must list the action "${a}"`);
  assert.equal(seen.size, ACTIONS.length, 'no action in the docs that roles.js does not know');
});
