import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, fixture, ids } from './helpers.mjs';

const E = loadAll(fixture()).engine;
const keys = (p, n) => E.suggestIngredients(p, n).map((g) => g.key);

test('pantry ranks what can be cooked now and ignores staples', () => {
  const r = E.pantry(['pasta', 'tomato'], { maxMissing: 1 });
  assert.equal(r[0].recipe.id, 'r-pastasalad');
  assert.deepEqual([r[0].have, r[0].missing, r[0].score], [['pasta', 'tomato'], [], 1]);
  const soup = r.find((x) => x.recipe.id === 'r-minestrone');
  assert.deepEqual(soup.missing, ['onion']); // not salt
  assert.ok(r.every((x) => x.missing.length <= 1));
});
test('pantry edge cases', () => {
  assert.deepEqual(E.pantry([]), []);
  assert.deepEqual(E.pantry(undefined, null), []);
  assert.deepEqual(E.pantry(['salt', 'water', 'nope']), []);
  assert.ok(E.pantry(['chicken'], { maxMissing: 0 }).every((x) => !x.missing.length));
  assert.ok(E.pantry(['chicken'], { maxMissing: -4 }).every((x) => !x.missing.length));
  const noodles = E.pantry(['green-onion', 'noodle'])[0];
  assert.deepEqual([noodles.extras, noodles.score < 1], [['moon dust'], true]);
});
test('suggestions: prefix, word, alias, typo, limit', () => {
  assert.equal(keys('chi')[0], 'chicken');
  assert.equal(keys('egg')[0], 'egg');
  assert.ok(keys('egg').includes('eggplant'));
  assert.ok(keys('cheese').includes('cream-cheese'));
  assert.equal(keys('aubergine')[0], 'eggplant');
  assert.equal(keys('auberg')[0], 'eggplant');
  assert.equal(keys('scallions')[0], 'green-onion');
  assert.equal(keys('spaghetti')[0], 'pasta');
  assert.equal(keys('chiken')[0], 'chicken');
  assert.equal(keys('tomatoe')[0], 'tomato');
  assert.equal(keys('', 3).length, 3);
  assert.equal(keys('', 1)[0], 'egg');
  assert.deepEqual(keys('egg', 0), []);
  assert.deepEqual(keys('qqqqqq'), []);
});
test('similar', () => {
  assert.equal(E.similar('r-curry', 1)[0].id, 'r-biryani');
  assert.equal(E.similar('r-curry', 99).length, 11);
  assert.ok(!ids(E.similar('r-curry')).includes('r-curry'));
  assert.equal(E.similar('r-curry').length, 6);
  assert.deepEqual(E.similar('nope'), []);
});
test('get and random', () => {
  assert.equal(E.get('r-curry').title, 'Chicken Curry');
  assert.equal(E.get('nope'), null);
  assert.equal(E.random({ types: ['soup'] }).id, 'r-minestrone');
  assert.equal(E.random({ include: ['nope'] }), null);
  assert.equal(E.random({ seed: 4 }), E.random({ seed: 4 }));
  assert.ok(E.random());
});
test('daily is stable through the day and changes between days', () => {
  assert.equal(E.daily(new Date(2026, 2, 5, 0, 1)), E.daily(new Date(2026, 2, 5, 23, 59)));
  assert.equal(E.daily('2026-03-05'), E.daily(new Date(2026, 2, 5, 12)));
  assert.ok(E.daily() && E.daily('garbage'));
  const data = fixture();
  data.recipes.forEach((r) => { r.image = 'images/x.png'; });
  const a = loadAll(data).engine;
  data.recipes.reverse();
  const b = loadAll(data).engine, seen = new Set();
  for (let d = 1; d <= 28; d++) {
    const day = new Date(2026, 1, d);
    assert.equal(a.daily(day).id, b.daily(day).id);
    seen.add(a.daily(day).id);
  }
  assert.ok(seen.size >= 6, String(seen.size));
});
