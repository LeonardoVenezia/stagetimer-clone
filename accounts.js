// Accounts: email + password (scrypt hash), cookie sessions. Stored in a JSON file next to the rooms file.
import crypto from 'node:crypto';
import fs from 'node:fs';

export const hashPw = (pw, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
export const checkPw = (pw, stored) => {
  const [salt, h] = stored.split(':'); const a = Buffer.from(h, 'hex'), b = crypto.scryptSync(pw, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
export const validEmail = e => typeof e === 'string' && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export function createAccounts(file) {
  let db = { users: [], sessions: {} }, dirty = false;
  try { db = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.error('could not load', file, e.message); }
  const save = () => { if (!dirty) return; fs.writeFileSync(file + '.tmp', JSON.stringify(db), { mode: 0o600 }); fs.renameSync(file + '.tmp', file); dirty = false; };
  setInterval(save, 2000).unref();
  const fails = new Map(); // email -> {n, until}
  const SESSION_MS = 30 * 864e5;
  const newSession = uid => { const tok = crypto.randomBytes(32).toString('hex'); db.sessions[crypto.createHash('sha256').update(tok).digest('hex')] = { uid, exp: Date.now() + SESSION_MS }; dirty = true; return tok; };
  return {
    save,
    signup(email, password) {
      if (!validEmail(email)) throw Object.assign(new Error('Enter a valid email'), { code: 'email' });
      if (typeof password !== 'string' || password.length < 8 || password.length > 200) throw Object.assign(new Error('Password must have at least 8 characters'), { code: 'password' });
      email = email.trim().toLowerCase();
      if (db.users.some(u => u.email === email)) throw Object.assign(new Error('That email already has an account'), { code: 'exists' });
      const u = { id: crypto.randomBytes(6).toString('hex'), email, hash: hashPw(password), created: Date.now() };
      db.users.push(u); dirty = true; return { user: { id: u.id, email }, token: newSession(u.id) };
    },
    login(email, password) {
      email = String(email || '').trim().toLowerCase();
      const f = fails.get(email); if (f && f.n >= 5 && Date.now() < f.until) throw Object.assign(new Error('Too many attempts. Try again in a few minutes.'), { code: 'rate' });
      const u = db.users.find(x => x.email === email);
      const ok = u ? checkPw(String(password || ''), u.hash) : (hashPw('x'), false); // same work either way
      if (!ok) { const n = (f && Date.now() < f.until ? f.n : 0) + 1; fails.set(email, { n, until: Date.now() + 10 * 60e3 }); throw Object.assign(new Error('Wrong email or password'), { code: 'bad' }); }
      fails.delete(email); return { user: { id: u.id, email }, token: newSession(u.id) };
    },
    user(token) {
      if (!token) return null;
      const h = crypto.createHash('sha256').update(token).digest('hex'), s = db.sessions[h];
      if (!s || s.exp < Date.now()) { if (s) { delete db.sessions[h]; dirty = true; } return null; }
      const u = db.users.find(x => x.id === s.uid); return u ? { id: u.id, email: u.email } : null;
    },
    logout(token) { if (token) { delete db.sessions[crypto.createHash('sha256').update(token).digest('hex')]; dirty = true; } },
  };
}
