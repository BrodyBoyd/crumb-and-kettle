import test from 'node:test';
import assert from 'node:assert/strict';
import { run, loadAll, fixture, fakeWindow, FakeStorage } from './helpers.mjs';

const open = (ls) => run('js/store.js', fakeWindow(ls)).store;
const P = 'cookbook.v1.';

test('everything survives a reload', () => {
  const ls = new FakeStorage(), s = open(ls);
  assert.equal(s.favorites.toggle('a'), true); s.favorites.toggle('b');
  assert.equal(s.favorites.toggle('c'), true); assert.equal(s.favorites.toggle('c'), false);
  assert.equal(s.cooked.add('a'), 1); assert.equal(s.cooked.add('a'), 2);
  s.rating.set('a', 4); s.notes.set('a', 'more garlic'); s.pantry.toggle('egg'); s.checked.toggle('milk');
  s.plan.add('mon', 'a', 1.5); s.settings.set('season', { name: 'fall' });
  const t = open(ls);
  assert.deepEqual(t.favorites.all(), ['b', 'a']);
  assert.equal(t.cooked.count('a'), 2);
  assert.ok(t.cooked.last('a') > 0);
  assert.deepEqual([t.rating.get('a'), t.notes.get('a'), t.pantry.all(), t.checked.has('milk')], [4, 'more garlic', ['egg'], true]);
  assert.deepEqual(t.plan.get().mon, [{ id: 'a', factor: 1.5 }]);
  assert.deepEqual(t.settings.get('season'), { name: 'fall' });
  assert.equal(t.settings.get('nope', 7), 7);
  assert.equal(t.isPersistent(), true);
});
test('odd values are refused or tidied', () => {
  const s = open();
  for (const bad of ['__proto__', '', null, 5]) assert.equal(s.favorites.toggle(bad), false);
  assert.deepEqual(s.favorites.all(), []);
  assert.equal(s.rating.set('a', 99), 5); assert.equal(s.rating.set('a', 0), 0); assert.equal(s.rating.set('a', NaN), 0); assert.equal(s.rating.get('a'), 0);
  s.notes.set('a', 'x'); s.notes.set('a', '   '); assert.equal(s.notes.get('a'), '');
  assert.equal(s.notes.set('a', 'y'.repeat(50000)).length, 10000);
  assert.equal(s.plan.add('someday', 'a'), false); assert.equal(s.plan.add('mon', 'a', -2), true); assert.equal(s.plan.get().mon[0].factor, 1);
  assert.equal(s.plan.remove('mon', 5), false); assert.equal(s.plan.remove('mon', 0), true);
  s.cooked.add('a'); assert.equal(s.cooked.remove('a'), 0); assert.equal(s.cooked.remove('a'), 0);
});
test('returned values cannot change what is saved', () => {
  const s = open();
  s.plan.add('tue', 'a', 2); s.plan.get().tue.push('x'); s.plan.get().tue[0].factor = 9;
  assert.deepEqual(s.plan.get().tue, [{ id: 'a', factor: 2 }]);
  s.settings.set('o', { a: [1] }); s.settings.get('o').a.push(2);
  assert.deepEqual(s.settings.get('o'), { a: [1] });
});
test('corrupted storage starts fresh but keeps a copy', () => {
  const ls = new FakeStorage({ [P + 'favorites']: '{oops', [P + 'plan']: '[1,2]', [P + 'cooked']: '{"a":{"n":-4},"b":{"n":2},"c":"x"}', [P + 'rating']: 'null' });
  const s = open(ls);
  assert.deepEqual(s.favorites.all(), []);
  assert.deepEqual(s.plan.get().sun, []);
  assert.deepEqual(s.cooked.all().map((c) => [c.id, c.count]), [['b', 2]]);
  assert.equal(ls.getItem(P + 'damaged.favorites'), '{oops');
});
test('blocked, missing and full storage fall back to memory', () => {
  const blocked = {};
  Object.defineProperty(blocked, 'localStorage', { get() { throw new Error('denied'); } });
  for (const w of [blocked, {}, { localStorage: null }]) {
    const s = run('js/store.js', w).store;
    s.favorites.toggle('a');
    assert.deepEqual([s.favorites.has('a'), s.isPersistent()], [true, false]);
  }
  const ls = new FakeStorage(), s = open(ls);
  ls.full = true; s.favorites.toggle('a');
  assert.deepEqual([s.favorites.has('a'), s.isPersistent()], [true, false]);
  ls.full = false; s.favorites.toggle('b');
  assert.deepEqual([open(ls).favorites.all(), s.isPersistent()], [['b', 'a'], true]);
});
test('events', () => {
  const w = fakeWindow(), s = run('js/store.js', w).store, seen = [], err = console.error;
  const fn = (e) => seen.push(e.area);
  console.error = () => {};
  s.on(() => { throw new Error('bad listener'); }); s.on(fn); s.on(fn); s.on(null);
  s.favorites.toggle('a'); s.notes.set('a', 'x'); s.notes.set('a', 'x'); s.checked.clear();
  assert.deepEqual(seen, ['favorites', 'notes']);
  w.localStorage.setItem(P + 'pantry', '["egg"]'); w.fireStorage({ key: P + 'pantry' }); w.fireStorage({ key: 'other' });
  assert.deepEqual([seen.at(-1), s.pantry.all()], ['pantry', ['egg']]);
  s.off(fn); s.off(fn); s.favorites.toggle('a');
  console.error = err;
  assert.equal(seen.length, 3);
});
test('export and import round trip', () => {
  const a = open(), b = open();
  a.favorites.toggle('x'); a.cooked.add('x'); a.plan.add('fri', 'x', 2); a.notes.set('x', 'hé 🥚'); b.favorites.toggle('old');
  const seen = []; b.on((e) => seen.push(e.area));
  const r = b.importJSON('\uFEFF' + a.exportJSON());
  assert.deepEqual([r.ok, r.skipped, seen.includes('plan')], [true, 0, true]);
  assert.deepEqual([b.favorites.all(), b.notes.get('x'), b.cooked.count('x'), b.plan.get().fri], [['x'], 'hé 🥚', 1, [{ id: 'x', factor: 2 }]]);
});
test('bad imports change nothing and never throw', () => {
  const s = open(), wrap = (data) => `{"app":"cozy-cookbook","version":1,"data":${data}}`;
  s.favorites.toggle('keep');
  const bad = [undefined, 42, '', 'nope', '[]', 'null', '{}', '{"app":"other","version":1,"data":{}}', '{"app":"cozy-cookbook","version":9,"data":{"favorites":[]}}',
    wrap('[]'), wrap('{}'), wrap('{"favorites":[],"plan":"x"}'), wrap('{"favorites":{"a":1}}'), '['.repeat(50000), 'x'.repeat(9 * 1024 * 1024)];
  for (const b of bad) { const r = s.importJSON(b); assert.equal(r.ok, false); assert.equal(typeof r.error, 'string'); }
  assert.deepEqual(s.favorites.all(), ['keep']);
});
test('hostile import cannot reach prototypes', () => {
  const s = open();
  const r = s.importJSON(`{"app":"cozy-cookbook","version":1,"__proto__":{"polluted":1},"data":{"__proto__":{"favorites":["evil"]},
    "rating":{"__proto__":{"polluted":5},"constructor":3,"a":4,"b":"5","c":1e999},
    "cooked":{"a":{"n":1e12},"__proto__":{"n":3}},"notes":{"a":{"html":1},"b":"<img src=x onerror=alert(1)>"},
    "settings":{"__proto__":{"polluted":1},"ok":{"__proto__":{"polluted":1},"fine":2}},
    "plan":{"__proto__":[{"id":"x"}],"mon":[{"id":"a","factor":"NaN"},{"id":7},null,{"id":"b","factor":1e9}],"tue":7}}}`);
  assert.equal(r.ok, true);
  assert.ok(r.skipped >= 8, String(r.skipped));
  assert.equal({}.polluted, undefined);
  assert.deepEqual(s.favorites.all(), []);
  assert.deepEqual(s.rating.all(), { a: 4 });
  assert.equal(s.cooked.count('a'), 99999);
  const ok = s.settings.get('ok');
  assert.deepEqual([Object.keys(ok), ok.polluted], [['fine'], undefined]);
  assert.deepEqual(s.plan.get().mon, [{ id: 'a', factor: 1 }, { id: 'b', factor: 100 }]);
  assert.equal(s.notes.get('b'), '<img src=x onerror=alert(1)>'); // kept as text; the page must use textContent
});
test('progress', () => {
  const s = loadAll(fixture()).store, p0 = s.progress();
  assert.deepEqual([p0.xp, p0.level, p0.intoLevel], [0, 1, 0]);
  assert.ok(p0.title && p0.needed > 0);
  assert.ok(p0.achievements.length >= 14 && p0.achievements.length <= 18);
  assert.equal(new Set(p0.achievements.map((a) => a.id)).size, p0.achievements.length);
  for (const a of p0.achievements) assert.ok(a.name && a.desc && a.icon && a.goal > 0 && a.progress === 0 && !a.done);
  const titles = new Set([p0.title]);
  let last = 0;
  for (let i = 0; i < 400; i++) {
    s.cooked.add(i % 2 ? 'r-curry' : 'gone-from-the-book');
    const p = s.progress();
    assert.ok(p.xp > last && p.intoLevel < p.needed && p.intoLevel >= 0 && p.title);
    last = p.xp; titles.add(p.title);
  }
  assert.ok(titles.size > 8);
  assert.ok(s.progress().achievements.find((a) => a.id === 'first-pot').done);
});
test('an achievement stays earned', () => {
  const ls = new FakeStorage(), s = open(ls), week = (x) => x.progress().achievements.find((a) => a.id === 'full-week');
  s.DAYS.forEach((d) => s.plan.add(d, 'a'));
  assert.equal(week(s).done, true);
  s.plan.clear();
  assert.deepEqual([week(s).done, week(s).progress, week(open(ls)).done], [true, 7, true]);
});
