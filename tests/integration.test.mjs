// Runs against the real recipe data when it has been built; skips when it has not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { exists, run, loadAll, fakeWindow, rng, pick } from './helpers.mjs';

const skip = exists('js/data/recipes.js') ? false : 'js/data/recipes.js not built yet';
test('real data', { skip }, async (t) => {
  const w = fakeWindow();
  run('js/data/recipes.js', w);
  const t0 = performance.now();
  const D = w.CB.DATA, E = loadAll(D, w).engine;
  t.diagnostic(`${D.recipes.length} recipes, ${D.ingredients.length} ingredients, init ${(performance.now() - t0).toFixed(0)} ms`);
  const top = (text, n = 10) => E.search({ text }).slice(0, n);

  await t.test('search speed', (s) => {
    const texts = ['chicken', 'chiken', 'pasta', 'creme brulee', 'spicy chicken curry', 'choclate cake', 'gluten free bread', 'zzzqqq', 'b', 'be',
      'bee', 'beef', 'mushrom risoto', 'apple pie', 'coconut milk', 'tomatoe soup with basil'];
    const timed = (q) => { const a = performance.now(); E.search(q); return performance.now() - a; };
    texts.forEach((x) => timed({ text: x }));
    const times = [];
    // The added stop words change nothing but the cache key, so every search does the full work.
    for (let i = 0; i < 6; i++) for (const x of texts) times.push(timed({ text: x + ' with'.repeat(i + 1), types: i % 2 ? ['main', 'dessert'] : [] }));
    for (const sort of ['relevance', 'name', 'quickest', 'fewest', 'rating', 'random']) times.push(timed({ sort }));
    times.sort((a, b) => a - b);
    const avg = times.reduce((a, b) => a + b) / times.length;
    const a = performance.now();
    for (let i = 0; i < 20; i++) E.facets({ types: ['main'] });
    const facet = (performance.now() - a) / 20;
    s.diagnostic(`search avg ${avg.toFixed(1)} ms, median ${times[times.length >> 1].toFixed(1)} ms, max ${times.at(-1).toFixed(1)} ms over ${times.length}; facets ${facet.toFixed(1)} ms`);
    assert.ok(avg < 30, `average ${avg}`);
  });
  await t.test('ranking feels right', () => {
    const uses = (r, key) => r.ingredients.some((i) => i.key === key);
    for (const q of ['chicken', 'chiken']) assert.ok(top(q).every((r) => /chicken/i.test(r.title)), q);
    assert.ok(top('pasta', 8).every((r) => r.type === 'pasta' || /pasta/i.test(r.title)));
    assert.ok(top('soup').every((r) => r.type === 'soup' || /soup/i.test(r.title)));
    assert.ok(top('chicken curry', 3).every((r) => uses(r, 'chicken') || /chicken/i.test(r.title)));
    const rand = rng(3);
    for (let i = 0; i < 60; i++) {
      const r = pick(rand, D.recipes);
      assert.equal(E.search({ text: r.title })[0]?.title.toLowerCase(), r.title.toLowerCase());
    }
  });
  await t.test('facets agree with search', () => {
    const rand = rng(11), base = E.facets({});
    const opt = {
      types: Object.keys(base.types), cuisines: Object.keys(base.cuisines), difficulty: [1, 2, 3], feels: Object.keys(base.feels),
      diets: Object.keys(base.diets), include: Object.keys(base.ingredients)
    };
    for (let n = 0; n < 60; n++) {
      const q = { text: pick(rand, ['', 'chicken', 'cake', 'spicy']) };
      for (const k of Object.keys(opt)) if (rand() < 0.2) q[k] = [pick(rand, opt[k])];
      const f = E.facets(q);
      assert.equal(f.total, E.search(q).length);
      for (const k of Object.keys(opt)) {
        const v = pick(rand, opt[k]);
        assert.equal((k === 'include' ? f.ingredients : f[k])[v], E.search({ ...q, [k]: [...(q[k] || []), v] }).length);
      }
    }
  });
  await t.test('every ingredient scales sanely and every timer is usable', () => {
    for (const r of D.recipes) {
      for (const g of r.ingredients) {
        for (const f of [0.25, 0.5, 0.75, 1.5, 2, 3]) {
          const out = E.scaleIngredient(g, f);
          assert.ok(out.length > 0);
          if (out !== g.text) assert.doesNotMatch(out, /^0+(\.0+)?(?![\d./])|NaN|Infinity|undefined|\bnull\b/, `${g.text} x${f} -> ${out}`);
        }
      }
      for (const s of r.steps) {
        for (const x of E.timersIn(s)) assert.ok(x.seconds > 0 && x.maxSeconds >= x.seconds && s.slice(x.start, x.end) === x.label, s);
      }
    }
  });
  await t.test('pantry, similar, shopping, daily', () => {
    const keys = D.ingredients.filter((i) => !E.isStaple(i.key)).slice(0, 15).map((i) => i.key);
    assert.ok(E.pantry(keys, { maxMissing: 2 }).length > 0);
    for (const r of D.recipes.slice(0, 40)) assert.equal(E.similar(r.id, 4).length, 4);
    const list = E.shoppingList(D.recipes.slice(0, 30).map((r) => ({ id: r.id, factor: 1.5 })));
    for (const g of list) for (const i of g.items) assert.ok(i.label && i.total && i.lines.length && !/NaN|Infinity/.test(i.total), JSON.stringify(i));
    assert.ok(E.daily(new Date()));
  });
});
