import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, fixture, ids, rng, pick } from './helpers.mjs';

const CB = loadAll(fixture()), E = CB.engine;
const find = (q) => ids(E.search(q)), text = (t) => find({ text: t });

test('empty and junk queries return everything', () => {
  for (const q of [undefined, null, {}, { text: '' }, { text: '  !? ' }, { text: 'recipes' }, { include: [], types: null, maxMin: '', sort: 'nope' }]) {
    assert.equal(E.search(q).length, 12, JSON.stringify(q));
  }
});
test('exact title beats partial title beats ingredient beats steps', () => {
  assert.deepEqual(text('chicken'), ['r-chicken', 'r-curry', 'r-biryani', 'r-bread']); // the loaf only mentions it in a step
});
test('typos still find the dish', () => {
  for (const t of ['chiken', 'chikcen', 'chickn', 'CHICKEN!!']) assert.equal(text(t)[0], 'r-chicken', t);
  assert.ok(text('chiken').includes('r-biryani'));
  assert.equal(text('minestrne')[0], 'r-minestrone');
  assert.deepEqual(text('zzzzqqqq'), []);
});
test('pasta leads with pasta dishes', () => {
  const r = text('pasta');
  assert.deepEqual(r.slice(0, 2).sort(), ['r-carbonara', 'r-pastasalad']);
  assert.equal(r[2], 'r-minestrone');
});
test('accents, plurals, prefixes and split words', () => {
  assert.equal(text('creme brulee')[0], 'r-creme');
  assert.equal(text('CRÈME')[0], 'r-creme');
  assert.equal(text('pancake')[0], 'r-pancake');
  assert.equal(text('minest')[0], 'r-minestrone');
  assert.equal(text('cheese cake')[0], 'r-cheesecake');
});
test('synonyms reach the canonical ingredient', () => {
  assert.deepEqual(text('aubergine'), ['r-eggplant']);
  assert.deepEqual(text('green onions'), ['r-scallion']);
  assert.deepEqual(text('scallion'), ['r-scallion']);
});
test('multi-word ingredients are not matched piecemeal', () => {
  assert.deepEqual(text('coconut milk'), ['r-curry']);
  assert.deepEqual(text('cream cheese'), ['r-cheesecake']);
});
test('cuisine, tags and diet phrases match', () => {
  assert.deepEqual(text('indian').sort(), ['r-biryani', 'r-curry']);
  assert.deepEqual(text('gluten free').sort(), ['r-creme', 'r-curry', 'r-eggplant']);
  assert.ok(E.search({ text: 'vegan chicken' }).every((r) => r.diets.includes('vegan')));
  assert.deepEqual(text('nut free cheesecake'), []); // none exist, and a nut-free dip is no answer
  assert.ok(!text('dairy free cheesecake').includes('r-cheesecake'));
  assert.deepEqual(text('spicy chicken').sort(), ['r-biryani', 'r-curry']);
});
test('all words must match, else the closest recipes are offered', () => {
  assert.deepEqual(text('chicken curry'), ['r-curry']);
  assert.ok(text('chicken xylophone').includes('r-chicken'));
});
test('include, exclude and contradictions', () => {
  assert.deepEqual(find({ include: ['chicken', 'onion'] }).sort(), ['r-biryani', 'r-curry']);
  assert.deepEqual(find({ include: ['chicken'], exclude: ['onion'] }), ['r-chicken']);
  assert.deepEqual(find({ include: ['chicken'], exclude: ['chicken'] }), []);
  assert.deepEqual(find({ include: ['unobtainium'] }), []);
  assert.equal(find({ exclude: ['unobtainium'] }).length, 12);
  assert.equal(find({ include: ['chicken'] })[0], 'r-chicken');
  assert.deepEqual(find({ include: ['__proto__'] }), []);
});
test('any-of and all-of filters', () => {
  assert.deepEqual(find({ types: ['soup', 'salad'] }).sort(), ['r-minestrone', 'r-pastasalad']);
  assert.deepEqual(find({ types: 'soup' }), ['r-minestrone']);
  assert.deepEqual(find({ feels: ['sweet', 'fancy'] }), ['r-creme']);
  assert.deepEqual(find({ diets: ['vegan', 'nut-free'] }), ['r-eggplant']);
  assert.deepEqual(find({ cuisines: ['french', 'Lebanese'] }).sort(), ['r-creme', 'r-eggplant']);
  assert.equal(find({ difficulty: ['3'] }).length, 2);
  assert.deepEqual(find({ types: ['spaceship'] }), []);
  assert.deepEqual(find({ hasPhoto: true }), ['r-chicken']);
});
test('time limit leaves out unknown times', () => {
  assert.deepEqual(find({ maxMin: 20, sort: 'quickest' }), ['r-scallion', 'r-pastasalad', 'r-pancake']);
  assert.ok(!find({ maxMin: '9999' }).includes('r-creme'));
});
test('favorites, cooked and rating come from the store', () => {
  assert.deepEqual(find({ favoritesOnly: true }), []);
  CB.store.favorites.toggle('r-bread'); CB.store.cooked.add('r-curry'); CB.store.rating.set('r-creme', 5); CB.store.rating.set('r-bread', 2);
  assert.deepEqual(find({ favoritesOnly: true }), ['r-bread']);
  assert.deepEqual(find({ cookedOnly: true }), ['r-curry']);
  assert.deepEqual(find({ sort: 'rating' }).slice(0, 2), ['r-creme', 'r-bread']);
});
test('sorting', () => {
  assert.equal(find({ sort: 'name' })[0], 'r-carbonara');
  assert.equal(find({ sort: 'quickest' }).at(-1), 'r-creme');
  assert.equal(E.search({ sort: 'fewest' })[0].ingredients.length, 2);
  const a = find({ sort: 'random', seed: 1 });
  assert.deepEqual(a, find({ sort: 'random', seed: 1 }));
  assert.notDeepEqual(a, find({ sort: 'random', seed: 2 }));
  assert.equal(new Set(a).size, 12);
});

test('every facet count equals the search it promises', () => {
  const rand = rng(7), base = E.facets({});
  const opt = {
    types: Object.keys(base.types), cuisines: Object.keys(base.cuisines), difficulty: [1, 2, 3], feels: Object.keys(base.feels),
    diets: Object.keys(base.diets), include: Object.keys(base.ingredients)
  };
  for (let n = 0; n < 150; n++) {
    const q = { text: pick(rand, ['', '', 'chicken', 'pasta', 'sweet', 'nothing here']) };
    for (const k of Object.keys(opt)) if (rand() < 0.25) q[k] = Array.from({ length: 1 + Math.floor(rand() * 2) }, () => pick(rand, opt[k]));
    if (rand() < 0.2) q.exclude = [pick(rand, opt.include)];
    if (rand() < 0.2) q.maxMin = 45;
    if (rand() < 0.1) q.favoritesOnly = true;
    if (rand() < 0.1) q.types = [...(q.types || []), 'unknown'];
    const f = E.facets(q);
    assert.equal(f.total, E.search(q).length);
    for (const k of Object.keys(opt)) {
      for (const [name, count] of Object.entries(k === 'include' ? f.ingredients : f[k])) {
        assert.equal(count, E.search({ ...q, [k]: [...(q[k] || []), name] }).length, `${k}=${name} on ${JSON.stringify(q)}`);
      }
    }
  }
});
test('init survives empty and broken data', () => {
  for (const d of [undefined, {}, { recipes: null }, { recipes: [null, { id: 5 }, { id: 'a' }, { id: 'a' }], ingredients: [null, {}] }]) {
    const e = loadAll().engine;
    e.init(d);
    e.search({ text: 'x', sort: 'name' }); e.facets({}); e.pantry(['x']); e.similar('a'); e.shoppingList([{ id: 'a' }]); e.daily(); e.random();
  }
  assert.deepEqual(loadAll().engine.search({}), []);
});
