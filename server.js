import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAccounts } from './accounts.js';
import { newRoom, apply, publicRoom, newTimer, autoAdvance } from './engine.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.DATA_FILE || path.join(dir, 'data.json');
const PORT = +process.env.PORT || 3000;
const rooms = new Map();
try { for (const r of JSON.parse(fs.readFileSync(DATA, 'utf8'))) rooms.set(r.id, r); }
catch (e) { if (e.code !== 'ENOENT') console.error('could not load', DATA, e.message); }
const accounts = createAccounts(DATA + '.users.json');
let dirty = false;
// Atomic save (write temp file, then rename) so a crash mid-write cannot corrupt data.json.
function save() {
  if (!dirty) return;
  const tmp = DATA + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify([...rooms.values()])); fs.renameSync(tmp, DATA); dirty = false;
}
setInterval(save, 2000).unref();
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { save(); accounts.save(); process.exit(0); });

const clients = new Map();
setInterval(() => { for (const r of rooms.values()) if (autoAdvance(r)) { dirty = true; broadcast(r); } }, 250).unref(); // roomId -> Set(res)
const broadcast = room => {
  const msg = `data: ${JSON.stringify({ room: publicRoom(room), now: Date.now() })}\n\n`;
  for (const res of clients.get(room.id) || []) res.write(msg);
};
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
const body = req => new Promise((ok, no) => {
  let s = ''; req.on('data', c => { s += c; if (s.length > 1e5) { no(new Error('too large')); req.destroy(); } });
  req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { no(e); } });
});
const cookie = req => Object.fromEntries((req.headers.cookie || '').split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; })).ts;
const me = req => accounts.user(cookie(req));
const setCookie = (req, res, tok, maxAge = 30 * 86400) => res.setHeader('set-cookie', `ts=${tok}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`);
const mine = (user, id) => { const r = rooms.get(id); return r && r.owner === user.id ? r : null; };
const askAt = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'); const p = url.pathname; let m;
  try {
    if ((m = p.match(/^\/api\/v1\/rooms\/(\w+)$/)) && req.method === 'GET') { // read-only public state
      const room = rooms.get(m[1]); if (!room) return json(res, 404, { error: 'not found' });
      return json(res, 200, { room: publicRoom(room), now: Date.now() });
    }
    if ((m = p.match(/^\/api\/v1\/rooms\/(\w+)\/actions$/)) && req.method === 'POST') { // Bearer-token action API
      const room = rooms.get(m[1]); if (!room) return json(res, 404, { error: 'not found' });
      const tok = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (tok !== room.key) return json(res, 401, { error: 'invalid token' });
      const b = await body(req);
      try { apply(room, b); } catch (e) { return json(res, 400, { error: e.message }); }
      dirty = true; broadcast(room); return json(res, 200, { ok: true, room: publicRoom(room) });
    }
    if (p === '/api/signup' && req.method === 'POST' || p === '/api/login' && req.method === 'POST') {
      const b = await body(req);
      try { const r = p === '/api/signup' ? accounts.signup(b.email, b.password) : accounts.login(b.email, b.password); setCookie(req, res, r.token); return json(res, 200, { user: r.user }); }
      catch (e) { return json(res, e.code === 'rate' ? 429 : 400, { error: e.message, code: e.code }); }
    }
    if (p === '/api/logout' && req.method === 'POST') { accounts.logout(cookie(req)); setCookie(req, res, '', 0); return json(res, 200, { ok: true }); }
    if (p === '/api/me') { const u = me(req); return json(res, 200, { user: u }); }
    if (p === '/api/my/rooms' && req.method === 'GET') {
      const u = me(req); if (!u) return json(res, 401, { error: 'login required' });
      return json(res, 200, { rooms: [...rooms.values()].filter(r => r.owner === u.id).map(r => ({ id: r.id, key: r.key, name: r.name, talks: r.timers.filter(t => !t.heading).length, startAt: r.startAt || null })) });
    }
    if ((m = p.match(/^\/api\/my\/rooms\/(\w+)(\/duplicate)?$/))) {
      const u = me(req); if (!u) return json(res, 401, { error: 'login required' });
      const r = mine(u, m[1]); if (!r) return json(res, 404, { error: 'not found' });
      if (m[2] && req.method === 'POST') {
        const c = newRoom(`${r.name} (copy)`.slice(0, 120)); c.owner = u.id; c.startAt = r.startAt || null;
        c.timers = r.timers.map(t => newTimer({ ...t })); rooms.set(c.id, c); dirty = true; return json(res, 201, { id: c.id, key: c.key });
      }
      if (req.method === 'DELETE') { rooms.delete(r.id); for (const c of clients.get(r.id) || []) c.end(); clients.delete(r.id); dirty = true; return json(res, 200, { ok: true }); }
    }
    if ((m = p.match(/^\/api\/rooms\/(\w+)\/ask$/)) && req.method === 'POST') { // audience question, no key
      const room = rooms.get(m[1]); if (!room) return json(res, 404, { error: 'not found' });
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim(), last = askAt.get(ip) || 0;
      if (Date.now() - last < 5000) return json(res, 429, { error: 'Wait a few seconds', code: 'rate' });
      const b = await body(req);
      try { apply(room, { type: 'ask', text: b.text, name: b.name }); } catch (e) { return json(res, 400, { error: e.message }); }
      askAt.set(ip, Date.now()); if (askAt.size > 5000) askAt.clear(); dirty = true; return json(res, 200, { ok: true });
    }
    if ((m = p.match(/^\/api\/rooms\/(\w+)\/questions$/)) && req.method === 'GET') {
      const room = rooms.get(m[1]); if (!room) return json(res, 404, { error: 'not found' });
      if (url.searchParams.get('key') !== room.key) return json(res, 403, { error: 'bad key' });
      return json(res, 200, { name: room.name, questions: room.questions || [] });
    }
    if (p === '/healthz') return json(res, 200, { ok: true, rooms: rooms.size });
    if (p === '/api/time') return json(res, 200, { now: Date.now() });
    if (p === '/api/rooms' && req.method === 'POST') {
      const b = await body(req); const r = newRoom(String(b.name || '').slice(0, 120) || undefined); const u = me(req); if (u) r.owner = u.id;
      const seed = Array.isArray(b.timers) && b.timers.length ? b.timers.slice(0, 10).map(t => ({ title: String(t.title || '').slice(0, 120) || 'Talk', speaker: String(t.speaker || '').slice(0, 120), duration: Math.min(86400, +t.duration || 300) }))
        : [{ title: 'Opening', duration: 300 }, { title: 'Keynote', speaker: 'Speaker', duration: 1200 }];
      for (const t of seed) r.timers.push(newTimer(t));
      rooms.set(r.id, r); dirty = true;
      return json(res, 201, { id: r.id, key: r.key });
    }
    if ((m = p.match(/^\/api\/rooms\/(\w+)\/events$/))) {
      const room = rooms.get(m[1]); if (!room) return json(res, 404, { error: 'not found' });
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify({ room: publicRoom(room), now: Date.now() })}\n\n`);
      if (!clients.has(room.id)) clients.set(room.id, new Set());
      clients.get(room.id).add(res);
      const ka = setInterval(() => res.write(': ka\n\n'), 20000);
      req.on('close', () => { clearInterval(ka); clients.get(room.id)?.delete(res); });
      return;
    }
    if ((m = p.match(/^\/api\/rooms\/(\w+)\/action$/)) && req.method === 'POST') {
      const room = rooms.get(m[1]); if (!room) return json(res, 404, { error: 'not found' });
      const b = await body(req);
      if (b.key !== room.key) return json(res, 403, { error: 'bad key' });
      try { apply(room, b.action || {}); } catch (e) { return json(res, 400, { error: e.message }); }
      dirty = true; broadcast(room); return json(res, 200, { ok: true });
    }
    if (p === '/' || p === '/login' || p === '/dashboard' || /^\/r\/\w+\/(control|output|agenda|ask|moderate|operator)$/.test(p)) { res.writeHead(200, { 'content-type': MIME['.html'] }); return res.end(fs.readFileSync(path.join(dir, 'public/index.html'))); }
    const f = path.join(dir, 'public', path.basename(p));
    if (fs.existsSync(f) && fs.statSync(f).isFile()) { res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); return res.end(fs.readFileSync(f)); }
    json(res, 404, { error: 'not found' });
  } catch (e) { json(res, 500, { error: e.message }); }
}).listen(PORT, () => console.log(`timedstage on http://localhost:${PORT}`));
