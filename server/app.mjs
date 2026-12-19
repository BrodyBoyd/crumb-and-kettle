// The API itself. Everything a browser sends is untrusted: types are checked before anything reaches MongoDB.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const DAY = 86400000, SESSION_MS = 90 * DAY, MAX_BODY = 1024 * 1024;
const AREAS = { favorites: 'array', cooked: 'object', rating: 'object', notes: 'object', pantry: 'array', plan: 'object', checked: 'array', settings: 'object', earned: 'object' };

class Fail extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}

// ---------- passwords ----------
const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
let hashing = 0; const queue = [];
// Each hash needs about 32 MB, so only two run at once on a small server.
async function derive(secret, salt) {
  if (hashing >= 2) {
    if (queue.length >= 40) throw new Fail(503, 'The kitchen is very busy. Try again in a minute.');
    await new Promise((go) => queue.push(go)); // the finishing hash hands over its place
  } else hashing++;
  try { return await new Promise((ok, no) => scrypt(secret.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? no(e) : ok(k)))); }
  finally { const next = queue.shift(); if (next) next(); else hashing--; }
}
async function makeHash(secret) {
  const salt = randomBytes(16);
  return salt.toString('base64') + '$' + (await derive(secret, salt)).toString('base64');
}
async function checkHash(secret, stored) {
  const [salt, hash] = stored.split('$').map((x) => Buffer.from(x, 'base64'));
  return timingSafeEqual(await derive(secret, salt), hash);
}
// Checked when a name does not exist, so that takes as long as a wrong password.
const DECOY = randomBytes(16).toString('base64') + '$' + randomBytes(32).toString('base64');

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
function newRecoveryCode() {
  let s = '';
  while (s.length < 20) { const b = randomBytes(1)[0]; if (b < 248) s += ALPHABET[b % 31]; }
  return s.match(/.{5}/g).join('-');
}
const plainCode = (c) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
const sha = (s) => createHash('sha256').update(s).digest('hex');

// ---------- limits (in memory: they reset when the server restarts) ----------
function limiter() {
  const hits = new Map();
  const live = (key, ms) => {
    const now = Date.now(), list = (hits.get(key) || []).filter((t) => now - t < ms);
    if (list.length) hits.set(key, list); else hits.delete(key);
    return list;
  };
  return {
    check(key, max, ms) { if (live(key, ms).length >= max) throw new Fail(429, 'Too many tries. Wait a little while, then try again.'); },
    hit(key, ms) {
      if (hits.size > 20000) hits.clear();
      hits.set(key, [...live(key, ms), Date.now()]);
    },
    forget(key) { hits.delete(key); }
  };
}
const QUARTER = 15 * 60000, HOUR = 3600000;

// ---------- input ----------
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function username(v) {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (!/^[a-z0-9_-]{3,24}$/.test(s)) throw new Fail(400, 'Usernames are 3 to 24 letters, numbers, dashes or underscores.');
  return s;
}
function password(v, fresh) {
  if (typeof v !== 'string' || !v || v.length > 200) throw new Fail(400, 'Enter your password.');
  if (fresh && v.length < 10) throw new Fail(400, 'Use at least 10 characters for your password.');
  return v;
}
function tidy(v, depth) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string') return v.slice(0, 10000);
  if (typeof v !== 'object' || depth > 6) return undefined;
  if (Array.isArray(v)) return v.slice(0, 20000).map((x) => tidy(x, depth + 1)).filter((x) => x !== undefined);
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    if (!/^[^$.\0][^.\0]{0,199}$/.test(k) || ['__proto__', 'constructor', 'prototype'].includes(k)) continue;
    const t = tidy(x, depth + 1);
    if (t !== undefined) out[k] = t;
  }
  return out;
}
export function cleanData(v) {
  if (!isObj(v)) throw new Fail(400, 'That saved data could not be read.');
  const out = {};
  for (const [area, kind] of Object.entries(AREAS)) {
    if (!Object.hasOwn(v, area)) continue;
    if (kind === 'array' ? !Array.isArray(v[area]) : !isObj(v[area])) throw new Fail(400, 'That saved data could not be read.');
    out[area] = tidy(v[area], 0);
  }
  return out;
}
// What the leaderboard shows, worked out from the saved dishes. Experience matches CB.store.progress().
// Only the number of cuisines comes from the browser, because the server does not hold the recipes.
export function boardFrom(data, cuisines) {
  let total = 0, unique = 0, top = null, topCount = 0, topLast = 0;
  for (const [id, c] of Object.entries(isObj(data?.cooked) ? data.cooked : {})) {
    if (!/^(?:mdb|pd)-[\w-]{1,150}$/.test(id) || !isObj(c) || !(c.n >= 1)) continue;
    const n = Math.min(99999, Math.floor(c.n)), last = Number(c.last) || 0;
    total += n; unique++;
    if (n > topCount || (n === topCount && last > topLast)) { top = id; topCount = n; topLast = last; }
  }
  const places = Math.min(unique, Number.isInteger(cuisines) && cuisines > 0 ? cuisines : 0);
  return { xp: total * 10 + unique * 15 + places * 25, top, topCount, cuisines: places };
}
async function body(req) {
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new Fail(413, 'That is more than an account can hold.');
    chunks.push(c);
  }
  let v;
  try { v = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new Fail(400, 'That request could not be read.'); }
  if (!isObj(v)) throw new Fail(400, 'That request could not be read.');
  return v;
}

// ---------- the app ----------
export async function prepare(db) {
  // MongoDB removes expired sessions by itself.
  await db.collection('sessions').createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
  await db.collection('sessions').createIndex({ user: 1 });
  await db.collection('users').createIndex({ 'board.xp': -1 });
}

export function createApp(db) {
  const users = db.collection('users'), sessions = db.collection('sessions'), limit = limiter();

  async function startSession(user) {
    const token = randomBytes(32).toString('base64url');
    await sessions.insertOne({ _id: sha(token), user: user._id, uid: user.uid, expires: new Date(Date.now() + SESSION_MS) });
    return { token, username: user._id, uid: user.uid };
  }
  async function signedIn(req) {
    const m = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization || '');
    const s = m && await sessions.findOne({ _id: sha(m[1]), expires: { $gt: new Date() } });
    if (!s) throw new Fail(401, 'Please sign in again.');
    if (s.expires - Date.now() < SESSION_MS - 7 * DAY) await sessions.updateOne({ _id: s._id }, { $set: { expires: new Date(Date.now() + SESSION_MS) } });
    return s;
  }
  // Counts the try before the slow check, so a burst of guesses cannot slip through together.
  async function guarded(name, ip, check) {
    const pair = `try:${name}:${ip}`, all = `try:${name}`, from = `try-ip:${ip}`;
    limit.check(pair, 8, QUARTER); limit.check(all, 60, QUARTER); limit.check(from, 40, QUARTER);
    for (const k of [pair, all, from]) limit.hit(k, QUARTER);
    const user = await check();
    limit.forget(pair);
    return user;
  }

  const routes = {
    'GET /api/health': async () => ({ ok: true }),

    'POST /api/signup': async (req, ip) => {
      const b = await body(req), name = username(b.username), pass = password(b.password, true);
      limit.check(`new:${ip}`, 10, HOUR); limit.check('new', 200, HOUR);
      limit.hit(`new:${ip}`, HOUR); limit.hit('new', HOUR);
      if (await users.findOne({ _id: name }, { projection: { _id: 1 } })) throw new Fail(409, 'That username is taken.');
      const code = newRecoveryCode();
      const user = { _id: name, uid: randomBytes(9).toString('base64url'), password: await makeHash(pass), recovery: await makeHash(plainCode(code)), rev: 0, data: {}, hidden: b.hidden === true, board: boardFrom({}), created: new Date(), updated: new Date() };
      try { await users.insertOne(user); }
      catch (e) { if (e.code === 11000) throw new Fail(409, 'That username is taken.'); throw e; }
      return { ...(await startSession(user)), recoveryCode: code };
    },

    'POST /api/login': async (req, ip) => {
      const b = await body(req), name = username(b.username), pass = password(b.password);
      const user = await guarded(name, ip, async () => {
        const u = await users.findOne({ _id: name }, { projection: { data: 0 } });
        if (!await checkHash(pass, u ? u.password : DECOY) || !u) throw new Fail(401, 'That username and password do not match.');
        return u;
      });
      return startSession(user);
    },

    // Forgotten password: the code works once, and every device is signed out.
    'POST /api/recover': async (req, ip) => {
      const b = await body(req), name = username(b.username), pass = password(b.password, true);
      const given = plainCode(typeof b.code === 'string' ? b.code.slice(0, 100) : '');
      const user = await guarded(name, ip, async () => {
        const u = await users.findOne({ _id: name }, { projection: { data: 0 } });
        if (!await checkHash(given, u ? u.recovery : DECOY) || !u) throw new Fail(401, 'That username and recovery code do not match.');
        return u;
      });
      const code = newRecoveryCode();
      const done = await users.updateOne({ _id: name, recovery: user.recovery }, { $set: { password: await makeHash(pass), recovery: await makeHash(plainCode(code)) } });
      if (!done.matchedCount) throw new Fail(401, 'That recovery code was already used.');
      await sessions.deleteMany({ user: name });
      return { ...(await startSession(user)), recoveryCode: code };
    },

    'POST /api/logout': async (req) => {
      const s = await signedIn(req);
      await sessions.deleteOne({ _id: s._id });
      return { ok: true };
    },

    'GET /api/data': async (req, ip, url) => {
      const s = await signedIn(req), known = Number(url.searchParams.get('rev') ?? -1);
      const u = await users.findOne({ _id: s.user, uid: s.uid }, { projection: { rev: 1, data: 1 } });
      if (!u) throw new Fail(401, 'Please sign in again.');
      return u.rev === known ? { rev: u.rev, same: true } : { rev: u.rev, data: u.data };
    },

    // Saves only if nothing changed since `baseRev`; otherwise returns the newer copy to merge with.
    'PUT /api/data': async (req) => {
      const s = await signedIn(req), b = await body(req);
      if (!Number.isInteger(b.baseRev)) throw new Fail(400, 'That request could not be read.');
      const data = cleanData(b.data), who = { _id: s.user, uid: s.uid };
      const r = await users.updateOne({ ...who, rev: b.baseRev }, { $set: { data, board: boardFrom(data, b.cuisines), updated: new Date() }, $inc: { rev: 1 } });
      if (r.matchedCount) return { rev: b.baseRev + 1 };
      const u = await users.findOne(who, { projection: { rev: 1, data: 1 } });
      if (!u) throw new Fail(401, 'Please sign in again.');
      throw new Fail(409, 'Another device saved first.', { rev: u.rev, data: u.data });
    },

    // Shows or hides this account on the leaderboard.
    'PUT /api/profile': async (req) => {
      const s = await signedIn(req), b = await body(req);
      if (typeof b.hidden !== 'boolean') throw new Fail(400, 'That request could not be read.');
      const r = await users.updateOne({ _id: s.user, uid: s.uid }, { $set: { hidden: b.hidden } });
      if (!r.matchedCount) throw new Fail(401, 'Please sign in again.');
      return { hidden: b.hidden };
    },

    // For signed-in cooks only. People who opted out or have not cooked yet are left off.
    'GET /api/leaderboard': async (req, ip, url) => {
      const s = await signedIn(req), who = { _id: s.user, uid: s.uid };
      let me = await users.findOne(who, { projection: { hidden: 1, board: 1, rev: 1, 'data.cooked': 1 } });
      if (!me) throw new Fail(401, 'Please sign in again.');
      // Accounts saved before the leaderboard existed have nothing worked out yet.
      const board = boardFrom(me.data, Number(url.searchParams.get('cuisines')));
      if (!me.board || me.board.xp !== board.xp) await users.updateOne({ ...who, rev: me.rev }, { $set: { board } });
      const shown = { hidden: { $ne: true }, 'board.xp': { $gt: 0 } };
      const list = await users.find(shown, { projection: { hidden: 0, data: 0, password: 0, recovery: 0 } }).sort({ 'board.xp': -1, _id: 1 }).limit(50).toArray();
      const ahead = await users.countDocuments({ ...shown, 'board.xp': { $gt: board.xp } });
      let rank = 0;
      const cooks = list.map((u, i) => {
        if (!i || u.board.xp < list[i - 1].board.xp) rank = i + 1; // equal scores share a place
        return { rank, username: u._id, xp: u.board.xp, top: u.board.top, topCount: u.board.topCount };
      });
      return { cooks, me: { username: s.user, hidden: me.hidden === true, rank: ahead + 1, xp: board.xp, top: board.top, topCount: board.topCount } };
    },

    'POST /api/delete': async (req, ip) => {
      const s = await signedIn(req), pass = password((await body(req)).password);
      await guarded(s.user, ip, async () => {
        const u = await users.findOne({ _id: s.user, uid: s.uid }, { projection: { password: 1 } });
        if (!u || !await checkHash(pass, u.password)) throw new Fail(403, 'That password is not right.');
      });
      await users.deleteOne({ _id: s.user, uid: s.uid });
      await sessions.deleteMany({ user: s.user });
      return { ok: true };
    }
  };

  return async function handle(req, res) {
    // Sign-in uses a header, never cookies, so any page may call this without acting as someone else.
    const headers = {
      'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PUT', 'Access-Control-Max-Age': '86400',
      'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff'
    };
    const send = (status, value) => { if (!res.headersSent) { res.writeHead(status, headers); res.end(value === undefined ? undefined : JSON.stringify(value)); } };
    if (req.method === 'OPTIONS') return send(204);
    try {
      const url = new URL(req.url, 'http://localhost');
      const key = `${req.method} ${url.pathname}`, route = Object.hasOwn(routes, key) ? routes[key] : null;
      if (!route) throw new Fail(404, 'There is nothing here.');
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim().slice(0, 60);
      send(200, await route(req, ip, url));
    } catch (e) {
      if (e instanceof Fail) { if (e.status === 413) headers.Connection = 'close'; return send(e.status, { error: e.message, ...e.extra }); }
      console.error(`${req.method} ${String(req.url).split('?')[0]}: ${e.message}`);
      send(500, { error: 'Something went wrong in the kitchen. Try again soon.' });
    }
  };
}
