import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const w = {}; w.window = w; vm.createContext(w);
for (const f of ['store', 'engine']) vm.runInContext(readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), w);
const E = w.CB.engine;
const line = (key, text = key) => ({ text, key, amount: null, unit: '', name: text, group: '' });
const rec = (id, ...ings) => ({ id, title: id, type: 'main', feels: ['cozy'], diets: [], steps: ['Cook.'], totalMin: 10, difficulty: 1, ingredients: ings });
const keys = ['beef', 'ground-beef', 'beef-stock', 'fish', 'salmon', 'fish-sauce', 'cheese', 'parmesan', 'lime'];
E.init({ recipes: [
  rec('steak', line('beef')), rec('burger', line('ground-beef')), rec('broth', line('beef-stock')),
  rec('salmon', line('salmon')), rec('noodles', line('fish-sauce')), rec('pasta', line('parmesan')), rec('gratin', line('cheese'), line('fish')),
  rec('limes', line('lime', 'Juice of 1 lime')), rec('limes2', line('lime', 'Zest and juice of 2 lime')), rec('limes3', line('lime', 'Juice of 1/2 lime'))
], ingredients: keys.map(key => ({ key, label: key, category: 'other', count: 1, icon: 'pot' })) });
const ids = q => Array.from(E.search(q), r => r.id).sort();

test('a general ingredient finds its specific kinds, not things made from it', () => {
  assert.deepEqual(ids({ include: ['beef'] }), ['burger', 'steak']);
  assert.deepEqual(ids({ include: ['fish'] }), ['gratin', 'salmon']);
  assert.deepEqual(ids({ include: ['cheese'] }), ['gratin', 'pasta']);
  assert.deepEqual(ids({ include: ['ground-beef'] }), ['burger']);
});
test('leaving an ingredient out also drops kinds and things made from it', () => {
  const left = ids({ exclude: ['beef', 'fish', 'cheese'] });
  assert.deepEqual(left, ['limes', 'limes2', 'limes3']);
});
test('counts match what picking the ingredient finds', () => {
  for (const k of keys) {
    const n = ids({ include: [k] }).length;
    assert.equal(E.facets({}).ingredients[k] || 0, n, k);
    if (n) assert.equal(E.ingredient(k).count, n, k);
  }
});
test('"juice of n" adds up to whole fruit to buy', () => {
  const total = (...r) => E.shoppingList(r.map(([id, factor]) => ({ id, factor })))[0].items[0].total;
  assert.equal(total(['limes', 1], ['limes2', 1]), '3');
  assert.equal(total(['limes3', 1]), '1');
  assert.equal(total(['limes', 2], ['limes2', 1]), '4');
});
