import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, fakeWindow } from './helpers.mjs';

const w = fakeWindow(); run('js/store.js', w); run('js/sync.js', w);
const M = w.CB.sync.merge;
const D = (o = {}) => ({ favorites: [], pantry: [], checked: [], cooked: {}, rating: {}, notes: {}, earned: {}, plan: {}, settings: {}, ...o });
const X = { id: 'x', factor: 1 }, Y = { id: 'y', factor: 1 };

test('additions combine and removals stick, whichever device made them', () => {
  const base = D({ favorites: ['a', 'b', 'c'] });
  assert.deepEqual(M(base, D({ favorites: ['b', 'c', 'd'] }), D({ favorites: ['a', 'b', 'e'] })).favorites, ['b', 'e', 'd']);
});
test('first sign-in keeps everything from both sides', () => {
  const r = M(null, D({ favorites: ['a'], notes: { n: 'mine' }, plan: { mon: [X] } }), D({ favorites: ['b'], rating: { n: 4 }, plan: { mon: [X, Y] } }));
  assert.deepEqual(r.favorites, ['b', 'a']); assert.equal(r.notes.n, 'mine'); assert.equal(r.rating.n, 4); assert.deepEqual(r.plan.mon, [X, Y]);
});
test('a brand new account with no data yet takes what the device has', () => {
  const mine = D({ favorites: ['a'], plan: { tue: [X, X] } }), r = M(null, mine, {});
  assert.deepEqual(r.favorites, ['a']); assert.deepEqual(r.plan.tue, [X, X]);
});
test('cooking counts add up once', () => {
  const c = (n, last = 1) => D({ cooked: { x: { n, last } } });
  assert.deepEqual(M(c(2), c(3, 5), c(4, 9)).cooked.x, { n: 5, last: 9 });
  assert.equal(M(D(), c(1, 5), c(1, 9)).cooked.x.n, 2); // first time on both devices
  assert.equal(M(null, c(3), c(3, 2)).cooked.x.n, 3);
  assert.equal(M(c(2), c(2), D()).cooked.x, undefined);
});
test('clashing note edits keep both; a one-sided edit or removal wins', () => {
  const n = (x) => D({ notes: x === undefined ? {} : { x } });
  assert.equal(M(n('a'), n('salt'), n('pepper')).notes.x, 'pepper\n\nsalt');
  assert.equal(M(n('a'), n('a'), n('b')).notes.x, 'b');
  assert.equal(M(n('a'), n(), n('a')).notes.x, undefined);
  assert.equal(M(n('a'), n(), n('b')).notes.x, 'b');
});
test('meal plan: repeats, additions and removals', () => {
  const p = (...mon) => D({ plan: { mon } });
  assert.deepEqual(M(p(X, X), p(X), p(X, X, Y)).plan.mon, [X, Y]);
  assert.deepEqual(M(p(), p(X), p(X)).plan.mon, [X]);
  assert.deepEqual(M(p(X), p(), p()).plan.mon, []);
  assert.deepEqual(M(p(X), p(X, Y), p()).plan.mon, [Y]);
});
test('shopping extras merge by item', () => {
  const s = (...extraItems) => D({ settings: { extraItems, recent: [] } }), a = (text, done) => ({ text, done });
  const r = M(s(a('Foil', false), a('Bags', false)), s(a('Foil', true), a('Bags', false)), s(a('Foil', false), a('Salt', false)));
  assert.deepEqual(r.settings.extraItems, [a('Foil', true), a('Salt', false)]);
});
test('tastes: one-sided changes and removals win, newer answers win a clash', () => {
  const t = (taste) => D({ settings: { extraItems: [], recent: [], ...(taste && { taste }) } }), a = { at: 1, feels: ['cozy'] }, b = { at: 2, feels: ['spicy'] }, c = { at: 3, feels: ['light'] };
  assert.deepEqual(M(t(a), t(b), t(a)).settings.taste, b); assert.deepEqual(M(t(a), t(a), t(b)).settings.taste, b);
  assert.deepEqual(M(t(a), t(c), t(b)).settings.taste, c); assert.deepEqual(M(null, t(a), t(b)).settings.taste, b);
  assert.deepEqual(M(null, t(a), {}).settings.taste, a); assert.ok(!('taste' in M(t(a), t(), t(a)).settings)); assert.ok(!('taste' in M(t(a), t(a), t()).settings));
});
test('merging settles: once applied, merging again changes nothing', () => {
  const base = D({ favorites: ['a'], notes: { x: '1' } }), mine = D({ favorites: ['b'], notes: { x: '2' } }), theirs = D({ favorites: ['a', 'c'], notes: { x: '3' } });
  const once = M(base, mine, theirs);
  assert.deepEqual(M(theirs, once, theirs), once); assert.deepEqual(M(once, once, once), once);
});
