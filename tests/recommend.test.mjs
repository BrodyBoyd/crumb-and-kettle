import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, loadAll, fakeWindow } from './helpers.mjs';

const skip = fs.existsSync(new URL('../js/data/recipes.js', import.meta.url)) ? false : 'no recipe data';
let CB;
if (!skip) { const w = fakeWindow(); run('js/data/recipes.js', w); CB = loadAll(null, w); CB.engine.init(CB.DATA); }
const rec = (t, o) => CB.engine.recommend(t, { n: 24, seed: 1, ...o });

test('diets and avoided ingredients are never broken', { skip }, () => {
  for (const diet of CB.engine.DIETS) for (const x of rec({ diets: [diet], feels: ['cozy'], likes: ['chicken'] })) assert.ok(x.recipe.diets.includes(diet), x.recipe.title);
  for (const avoid of ['cheese', 'fish', 'onion', 'egg', 'peanut']) {
    const bad = new Set(CB.DATA.recipes.map((r) => r.id)); CB.engine.search({ exclude: [avoid] }).forEach((r) => bad.delete(r.id));
    for (const x of rec({ avoid: [avoid], cuisines: ['Italian', 'Thai'] })) assert.ok(!bad.has(x.recipe.id), avoid + ': ' + x.recipe.title);
  }
});
test('answers shape the picks, and every reason given is true', { skip }, () => {
  const t = { feels: ['spicy'], cuisines: ['Thai', 'Indian'], likes: ['chicken'], maxMin: 60 }, r = rec(t);
  assert.equal(r.length, 24); assert.equal(new Set(r.map((x) => x.recipe.id)).size, 24);
  assert.ok(r.slice(0, 8).every((x) => x.why.feel || x.why.cuisine || x.why.likes.length));
  assert.ok(r.filter((x) => x.recipe.totalMin <= 60).length >= 20);
  for (const { recipe, why } of r) {
    if (why.feel) assert.ok(recipe.feels.includes(why.feel)); if (why.cuisine) assert.equal(recipe.cuisine, why.cuisine);
    if (why.likes.length) assert.ok(CB.engine.search({ include: why.likes }).includes(recipe)); if (why.time) assert.ok(recipe.totalMin <= 60);
  }
});
test('picks are varied, steady within a day, and different the next', { skip }, () => {
  const t = { feels: ['hearty', 'comfort'], cuisines: ['Italian'] }, ids = (seed) => rec(t, { seed, n: 8 }).map((x) => x.recipe.id);
  assert.deepEqual(ids(5), ids(5)); assert.notDeepEqual(ids(5), ids(6));
  assert.ok(new Set(rec(t, { n: 8 }).map((x) => x.recipe.type)).size >= 2); assert.ok(rec(t, { n: 8 }).some((x) => x.recipe.cuisine !== 'Italian'));
});
test('low-rated dishes are left out; empty or odd answers still work', { skip }, () => {
  const first = rec({}, { n: 1 })[0].recipe; CB.store.rating.set(first.id, 1);
  assert.notEqual(rec({}, { n: 1 })[0].recipe.id, first.id); CB.store.rating.set(first.id, 0);
  for (const t of [null, undefined, {}, { feels: 'x', likes: [null], maxMin: 'abc' }]) assert.ok(CB.engine.recommend(t).length === 8);
  assert.deepEqual(CB.engine.recommend({ diets: ['made-up'] }), []);
});
test('quick enough to run on every visit', { skip }, () => {
  const t0 = performance.now(); for (let i = 0; i < 10; i++) rec({ feels: ['cozy'], likes: ['garlic'] }, { seed: i });
  assert.ok((performance.now() - t0) / 10 < 80);
});
