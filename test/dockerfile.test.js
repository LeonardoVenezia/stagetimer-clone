import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const copies = () => fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8').split('\n').filter(l => /^COPY\s/.test(l)).map(l => l.trim().split(/\s+/).slice(1));

test('Dockerfile copies every local import and every file read at runtime', () => {
  const copied = copies().flatMap(parts => parts.slice(0, -1)); // sources: files or directories
  const covered = f => copied.some(c => f === c || f.startsWith(c.replace(/\/$/, '') + '/'));
  const seen = new Set(), todo = ['server.js'];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    assert.ok(covered(f), `${f} is imported but not in the Dockerfile COPY lines`);
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    for (const m of src.matchAll(/(?:from|import\()\s*['"](\.\/[^'"]+)['"]/g)) todo.push(path.normalize(path.join(path.dirname(f), m[1])));
  }
  // files read at runtime with path.join(dir, '...'): served pages, docs, static assets
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  for (const m of server.matchAll(/path\.join\(dir,\s*'([^']+)'\)/g)) {
    if (m[1] === 'data.json') continue; // written at runtime, not shipped in the image
    assert.ok(covered(m[1]) || m[1] === 'public' || covered(m[1] + '/x'), `${m[1]} is read at runtime but not in the Dockerfile`);
  }
  assert.ok(copied.includes('package.json'));
});

test('a copy of the files exactly as the Dockerfile lists them starts and serves pages', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'img-'));
  for (const parts of copies()) {
    const dest = parts[parts.length - 1];
    for (const src of parts.slice(0, -1)) fs.cpSync(path.join(root, src), path.join(dir, dest.endsWith('/') ? path.join(dest, path.basename(src)) : src === dest ? dest : dest === './' ? src : dest), { recursive: true });
  }
  const port = 4400 + Math.floor(Math.random() * 90);
  const p = spawn('node', ['server.js'], { cwd: dir, env: { ...process.env, PORT: port, DATA_FILE: path.join(dir, 'data.json') } });
  let err = ''; p.stderr.on('data', d => err += d);
  try {
    await Promise.race([once(p.stdout, 'data'), once(p, 'exit').then(() => { throw new Error('server exited at start: ' + err); })]);
    for (const [u, re] of [['/healthz', /ok/], ['/', /app\.js/], ['/app.js', /i18n/], ['/i18n.js', /LANGS/], ['/engine.js', /parseDuration/], ['/docs/api', /Timedstage API/], ['/style.css', /\.big/]]) {
      const r = await fetch(`http://localhost:${port}${u}`); assert.equal(r.status, 200, u); assert.match(await r.text(), re, u);
    }
  } finally { p.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
});
