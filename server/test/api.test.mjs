// Needs a throwaway MongoDB: TEST_MONGODB_URI=mongodb://127.0.0.1:27099 npm test
// Uses its own randomly named database and drops it afterwards.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { MongoClient } from 'mongodb';
import { createApp, prepare, cleanData, boardFrom } from '../app.mjs';

const uri = process.env.TEST_MONGODB_URI, skip = uri ? false : 'TEST_MONGODB_URI is not set';
let client, db, server, base, n = 0;
before(async () => {
  if (!uri) return;
  client = await new MongoClient(uri).connect();
  db = client.db('ck-test-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
  await prepare(db);
  server = http.createServer(createApp(db));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/api/`;
});
after(async () => { if (!uri) return; await db.dropDatabase(); await client.close(); server.close(); server.closeAllConnections(); });

async function call(method, path, body, token, ip = '10.0.0.' + (++n)) {
  const r = await fetch(base + path, { method, headers: { 'x-forwarded-for': ip, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) });
  return { status: r.status, ...(await r.json()) };
}
const PASS = 'a good long password';
const join = (username) => call('POST', 'signup', { username, password: PASS });

test('sign up, sign in on a second device, sign out', { skip }, async () => {
  const a = await join('Rosa'); assert.equal(a.status, 200); assert.equal(a.username, 'rosa');
  assert.match(a.recoveryCode, /^([A-Z2-9]{5}-){3}[A-Z2-9]{5}$/);
  const b = await call('POST', 'login', { username: 'ROSA', password: PASS });
  assert.equal(b.status, 200); assert.notEqual(a.token, b.token); assert.equal(a.uid, b.uid);
  await call('POST', 'logout', {}, a.token);
  assert.equal((await call('GET', 'data', null, a.token)).status, 401);
  assert.equal((await call('GET', 'data', null, b.token)).status, 200);
});
test('secrets are never stored readable', { skip }, async () => {
  const a = await join('secretive');
  const all = JSON.stringify([await db.collection('users').findOne({ _id: 'secretive' }), await db.collection('sessions').find().toArray()]);
  for (const s of [PASS, a.recoveryCode, a.recoveryCode.replace(/-/g, ''), a.token]) assert.ok(!all.includes(s));
});
test('refuses bad names, short passwords, taken names and wrong passwords', { skip }, async () => {
  await join('taken');
  assert.equal((await join('TAKEN')).status, 409);
  for (const username of ['ab', 'a b c', 'x'.repeat(25), '$ne', '', null, { $ne: null }, ['taken']]) assert.equal((await join(username)).status, 400);
  assert.equal((await call('POST', 'signup', { username: 'shorty', password: 'short' })).status, 400);
  const wrong = await call('POST', 'login', { username: 'taken', password: 'not it at all' });
  const nobody = await call('POST', 'login', { username: 'nobody-here', password: 'not it at all' });
  assert.equal(wrong.status, 401); assert.equal(wrong.error, nobody.error);
  for (const password of [{ $gt: '' }, null, 5, ['x']]) assert.equal((await call('POST', 'login', { username: 'taken', password })).status, 400);
  for (const raw of ['', 'nope', '[]', 'null']) assert.equal((await call('POST', 'login', raw || ' ')).status, 400);
});
test('two sign-ups for one name at once: exactly one wins', { skip }, async () => {
  const r = await Promise.all([join('race'), join('race'), join('race')]);
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 409, 409]);
});
test('a stale save is refused and returns the newer copy', { skip }, async () => {
  const { token } = await join('saver');
  assert.deepEqual((await call('PUT', 'data', { baseRev: 0, data: { favorites: ['a'] } }, token)).rev, 1);
  const late = await call('PUT', 'data', { baseRev: 0, data: { favorites: ['b'] } }, token);
  assert.equal(late.status, 409); assert.equal(late.rev, 1); assert.deepEqual(late.data, { favorites: ['a'] });
  assert.equal((await call('GET', 'data?rev=1', null, token)).same, true);
  assert.deepEqual((await call('GET', 'data?rev=0', null, token)).data, { favorites: ['a'] });
});
test('one account cannot reach another', { skip }, async () => {
  const a = await join('anna'), b = await join('bert');
  await call('PUT', 'data', { baseRev: 0, data: { notes: { x: 'private' } }, username: 'bert', user: 'bert', _id: 'bert' }, a.token);
  assert.deepEqual((await call('GET', 'data?username=anna', null, b.token)).data, {});
  for (const t of ['', 'x', 'a'.repeat(43), a.token.slice(0, -1)]) assert.equal((await call('GET', 'data', null, t)).status, 401);
});
test('recovery code resets the password once and signs out every device', { skip }, async () => {
  const a = await join('forgetful'), next = 'another long password';
  const bad = { username: 'forgetful', code: 'AAAAA-AAAAA-AAAAA-AAAAA', password: next };
  assert.equal((await call('POST', 'recover', bad)).status, 401);
  const good = { ...bad, code: a.recoveryCode.toLowerCase().replace(/-/g, ' ') };
  const r = await call('POST', 'recover', good);
  assert.equal(r.status, 200); assert.notEqual(r.recoveryCode, a.recoveryCode);
  assert.equal((await call('POST', 'recover', good)).status, 401);
  assert.equal((await call('GET', 'data', null, a.token)).status, 401);
  assert.equal((await call('POST', 'login', { username: 'forgetful', password: PASS })).status, 401);
  assert.equal((await call('POST', 'login', { username: 'forgetful', password: next })).status, 200);
});
test('guessing is cut off, even in a burst, without locking out other places', { skip }, async () => {
  await join('target');
  const r = await Promise.all(Array.from({ length: 14 }, () => call('POST', 'login', { username: 'target', password: 'guess guess' }, null, '9.9.9.9')));
  assert.equal(r.filter((x) => x.status === 401).length, 8); assert.equal(r.filter((x) => x.status === 429).length, 6);
  assert.equal((await call('POST', 'login', { username: 'target', password: PASS }, null, '8.8.8.8')).status, 200);
});
test('deleting needs the password, removes everything, and old sessions cannot see a new account', { skip }, async () => {
  const a = await join('leaver');
  assert.equal((await call('POST', 'delete', { password: 'wrong password' }, a.token)).status, 403);
  assert.equal((await call('POST', 'delete', { password: PASS }, a.token)).status, 200);
  assert.equal(await db.collection('users').countDocuments({ _id: 'leaver' }), 0);
  assert.equal(await db.collection('sessions').countDocuments({ user: 'leaver' }), 0);
  const again = await join('leaver'); assert.notEqual(again.uid, a.uid);
  assert.equal((await call('GET', 'data', null, a.token)).status, 401);
});
test('leaderboard: order, ties, opting out, and nothing private', { skip }, async () => {
  const c = (n, last = 1) => ({ n, last }), save = (u, cooked, cuisines) => call('PUT', 'data', { baseRev: 0, cuisines, data: { cooked, notes: { x: 'private words' } } }, u.token);
  const hi = await join('lb-high'), t1 = await join('lb-tie1'), t2 = await join('lb-tie2'), none = await join('lb-none');
  const shy = await call('POST', 'signup', { username: 'lb-shy', password: PASS, hidden: true });
  await save(hi, { 'mdb-1': c(3), 'pd-2': c(900) }, 2); await save(t1, { 'mdb-1': c(400) }, 1); await save(t2, { 'mdb-1': c(400) }, 1); await save(shy, { 'mdb-1': c(5000) }, 1);
  const get = async (u) => { const r = await call('GET', 'leaderboard?cuisines=1', null, u.token); return { ...r, mine: r.cooks.filter((x) => x.username.startsWith('lb-')) }; };
  let r = await get(t1);
  assert.deepEqual(r.mine.map((x) => [x.username, x.rank]), [['lb-high', 1], ['lb-tie1', 2], ['lb-tie2', 2]]);
  assert.deepEqual(r.cooks[0], { rank: 1, username: 'lb-high', xp: 9030 + 30 + 50, top: 'pd-2', topCount: 900 });
  assert.equal(r.me.rank, 2); assert.ok(!/private|password|recovery|uid/.test(JSON.stringify(r)));
  assert.equal((await get(shy)).me.hidden, true); assert.equal((await get(none)).me.xp, 0);
  await call('PUT', 'profile', { hidden: true }, hi.token); assert.deepEqual((await get(t1)).mine.map((x) => x.username), ['lb-tie1', 'lb-tie2']);
  await call('PUT', 'profile', { hidden: false }, shy.token); assert.equal((await get(t1)).mine[0].username, 'lb-shy');
  assert.equal((await call('PUT', 'profile', { hidden: 'no' }, hi.token)).status, 400);
  assert.equal((await call('GET', 'leaderboard')).status, 401);
});
test('leaderboard fills in accounts made before it existed', { skip }, async () => {
  const a = await join('lb-old');
  await db.collection('users').updateOne({ _id: 'lb-old' }, { $set: { data: { cooked: { 'mdb-9': { n: 2, last: 1 } } } }, $unset: { board: 1, hidden: 1 } });
  const r = await call('GET', 'leaderboard?cuisines=1', null, a.token);
  assert.ok(r.cooks.some((x) => x.username === 'lb-old' && x.xp === 60 && x.top === 'mdb-9'));
});
test('leaderboard numbers ignore junk', () => {
  assert.deepEqual(boardFrom({ cooked: { 'buy my thing': { n: 9 }, 'mdb-1': { n: -4 }, 'mdb-2': 'x', 'mdb-3': { n: 2.7 } } }, 999), { xp: 60, top: 'mdb-3', topCount: 2, cuisines: 1 });
  assert.equal(boardFrom(null).xp, 0); assert.equal(boardFrom({ cooked: [] }, -1).xp, 0);
});
test('an expired session is refused', { skip }, async () => {
  const { token } = await join('sleepy');
  await db.collection('sessions').updateMany({ user: 'sleepy' }, { $set: { expires: new Date(Date.now() - 1000) } });
  assert.equal((await call('GET', 'data', null, token)).status, 401);
});
test('oversized and unknown requests', { skip }, async () => {
  const { token } = await join('big');
  const r = await call('PUT', 'data', { baseRev: 0, data: { notes: { x: 'y'.repeat(1100000) } } }, token).catch(() => ({ status: 413 }));
  assert.equal(r.status, 413);
  assert.equal((await call('GET', 'nothing')).status, 404); assert.equal((await call('GET', 'health')).ok, true);
});
test('saved data is cleaned', () => {
  const d = cleanData(JSON.parse('{"favorites":["a",null],"notes":{"ok":"x","$where":"bad","a.b":"bad","__proto__":{"p":1},"constructor":"bad"},"evil":{"x":1}}'));
  assert.deepEqual(Object.keys(d), ['favorites', 'notes']); assert.deepEqual(Object.keys(d.notes), ['ok']); assert.equal({}.p, undefined);
  for (const v of [null, [], 'x', { favorites: {} }, { notes: [] }]) assert.throws(() => cleanData(v));
});
