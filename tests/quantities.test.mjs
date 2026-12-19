import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, fixture, ing } from './helpers.mjs';

const E = loadAll(fixture()).engine;
const scale = (text, amount, factor, unit = '', name = 'thing') => E.scaleIngredient({ text, amount, unit, name }, factor);

const cases = [
  // text, amount, factor, expected
  ['1 cup flour', 1, 1.5, '1 1/2 cups flour'],
  ['2 cups flour', 2, 0.5, '1 cup flour'],
  ['1 1/2 cups milk', 1.5, 2, '3 cups milk'],
  ['1-1/2 cups milk', 1.5, 2, '3 cups milk'],
  ['1½ cups milk', 1.5, 2, '3 cups milk'],
  ['½ tsp salt', 0.5, 3, '1 1/2 tsp salt'],
  ['1⁄2 cup rice', 0.5, 2, '1 cup rice'],
  ['2 tsp sugar', 2, 3, '2 tbsp sugar'],
  ['2 teaspoons sugar', 2, 3, '2 tablespoons sugar'],
  ['1/4 cup oil', 0.25, 0.5, '2 tbsp oil'],
  ['1 tbsp oil', 1, 1 / 3, '1 tsp oil'],
  ['1/4 tsp cayenne', 0.25, 0.25, 'a dash of cayenne'],
  ['2-3 carrots', 2, 2, '4-6 carrots'],
  ['2-3 carrots, sliced', null, 2, '4-6 carrots, sliced'],
  ['2 to 3 cloves garlic', 2, 0.5, '1 to 1 1/2 cloves garlic'],
  ['1 egg', 1, 2, '2 eggs'],
  ['2 eggs, beaten', 2, 0.5, '1 egg, beaten'],
  ['1 egg', 1, 0.5, '1/2 egg'],
  ['1 egg', 1, 0.01, '1/8 egg'],
  ['1 large egg yolk', 1, 2, '2 large egg yolks'],
  ['1 packet egg noodles', 1, 2, '2 packets egg noodles'],
  ['1 bay leaf', 1, 3, '3 bay leaves'],
  ['1 pinch salt', 1, 0.5, '1 pinch salt'],
  ['200g flour', 200, 1.5, '300g flour'],
  ['200g/7oz flour', 200, 2, '400g/14oz flour'],
  ['1 cup (240 ml) milk', 1, 2, '2 cups (480 ml) milk'],
  ['1 cup plus 2 tbsp sugar', 1, 2, '2 cups plus 4 tbsp sugar'],
  ['1 (14 oz) can tomatoes', 1, 2, '2 (14 oz) cans tomatoes'],
  ['2 x 400g cans beans', 2, 2, '4 x 400g cans beans'],
  ['1 1/2-inch piece ginger', 1, 2, '2 1/2-inch pieces ginger'],
  ['Juice of 2 lemons', 2, 2, 'Juice of 4 lemons'],
  ['1 lb beef', 1, 2, '2 lb beef'],
  ['2 lbs beef', 2, 0.5, '1 lb beef'],
  ['1 litre stock', 1, 2, '2 litres stock'],
  ['1.5 kg lamb', 1.5, 0.5, '0.75 kg lamb'],
  ['one cup sugar', 1, 2, '2 cups sugar'],
  ['half a cup of sugar', 0.5, 2, '1 cup of sugar'],
  ['Half an onion', 0.5, 2, '1 onion'],
  ['1,000 g flour', 1000, 2, '2000 g flour'],
  ['1 Pinch cayenne', 1, 2, '2 Pinches cayenne'],
  ['Half a pound of butter.', null, 3, '1 1/2 pounds of butter.'],
  ['A quarter of a pound of sugar.', null, 2, '1/2 pound of sugar.'],
  ['Eight table-spoonfuls of flour.', null, 0.5, '4 table-spoonfuls of flour.'],
  ['A tea-spoonful of mace.', null, 2, '2 tea-spoonfuls of mace.'],
  ['Three ounces and a half of butter.', null, 2, '7 ounces of butter.'],
  ['Six eggs.', null, 0.5, '3 eggs.'],
  ['A bay leaf', null, 2, '2 bay leaves'],
  ['4 Cloves', null, 2, '8 Cloves'],
  ['A little sugar', null, 2, 'A little sugar'],
  ['A whole raw chicken', null, 2, 'A whole raw chicken'],
  ['Salt to taste', null, 3, 'Salt to taste'],
  ['7-Up, a splash', null, 2, '7-Up, a splash'],
  ['2% milk', null, 2, '2% milk'],
  ['5 spice powder', null, 2, '5 spice powder']
];
for (const [text, amount, f, want] of cases) test(`scale ${text} x${+f.toFixed(2)}`, () => assert.equal(scale(text, amount, f), want));

test('bad factors leave the line alone', () => {
  for (const f of [0, -1, NaN, Infinity, undefined, null, 'x', 1]) assert.equal(scale('2 eggs', 2, f), '2 eggs');
  assert.equal(E.scaleIngredient(null, 2), '');
  assert.equal(E.scaleIngredient('2 to 3 apples', 2), '4-6 apples');
  assert.equal(scale('Flour', 2, 2, 'cups', 'flour'), '4 cups flour');
});
test('never zero, never NaN, whatever the factor', () => {
  for (const [text, amount] of cases) {
    for (const f of [0.001, 0.01, 0.1, 0.2, 0.25, 1 / 3, 0.66, 0.9, 1.1, 1.25, 3, 7, 12.5, 100]) {
      const out = scale(text, amount, f);
      assert.doesNotMatch(out, /(^|[\s(/-])0+(\.0+)?(?![\d./])|NaN|Infinity|undefined|null/, `${text} x${f} -> ${out}`);
    }
  }
});

// ---------- shopping ----------
function shop(...lines) {
  const d = fixture();
  d.recipes = [{ id: 'a', title: 'A', ingredients: lines }];
  const e = loadAll(d).engine;
  return (factor = 1) => e.shoppingList([{ id: 'a', factor }]).flatMap((g) => g.items);
}
const total = (...lines) => shop(...lines)()[0].total;
test('compatible units are summed, others kept apart', () => {
  const sugar = (a, u, t) => ing(a, u, 'sugar', 'sugar', t);
  assert.equal(total(sugar(4, 'tbsp'), sugar(0.5, 'cup')), '3/4 cup');
  assert.equal(total(sugar(1, 'kg'), sugar(250, 'g')), '1.25 kg');
  assert.equal(total(sugar(8, 'oz'), sugar(0.5, 'lb')), '1 lb');
  assert.equal(total(sugar(500, 'ml'), sugar(1, 'l')), '1.5 l');
  assert.equal(total(sugar(1, 'cup'), sugar(200, 'g')), '1 cup + 200 g');
  assert.equal(total(sugar(1, 'tsp'), sugar(null, '', 'sugar, to taste')), '1 tsp + a little extra');
  assert.equal(total(sugar(null, '', 'some sugar')), 'as needed');
  assert.equal(total(sugar(1, 'cup', '1 cup plus 2 tbsp sugar')), '1 1/8 cups');
  assert.equal(total(sugar(1, 'cup', '1 cup (240 ml) sugar')), '1 cup');
});
test('counts round up to something you can buy', () => {
  const egg = (a, t) => ing(a, '', 'eggs', 'egg', t);
  assert.equal(shop(egg(1))(0.5)[0].total, '1');
  assert.equal(shop(egg(3))(1.5)[0].total, '5');
  assert.equal(total(egg(2, '2-3 eggs')), '3');
  assert.equal(total(egg(1, '1 dozen eggs')), '12');
  assert.equal(total(ing(5, 'cm', 'ginger', 'ginger')), '5 cm');
  assert.equal(total(ing(2, 'cans', 'tomatoes', 'tomato'), ing(3, '', 'tomatoes', 'tomato')), '2 cans + 3');
});
test('tap water is left off, ice is not', () => {
  assert.deepEqual(shop(ing(1, 'cup', 'hot water', 'water'))(), []);
  assert.equal(total(ing(2, 'cups', 'ice cubes', 'water')), '2 cups');
});
test('shopping list across recipes', () => {
  const list = E.shoppingList([{ id: 'r-bread', factor: 2 }, { id: 'r-pancake' }, { id: 'nope' }, null, { id: 'r-scallion', factor: -3 }]);
  const items = list.flatMap((g) => g.items), flour = items.find((i) => i.key === 'flour');
  assert.equal(flour.total, '7 1/2 cups + 1 kg');
  assert.deepEqual(flour.lines, ['6 cups flour', '1.5 cups flour', '1 kg flour for the neighbors']);
  assert.deepEqual(flour.recipes, ['r-bread', 'r-pancake']);
  assert.ok(!items.some((i) => i.key === 'water'));
  assert.equal(items.find((i) => i.label === 'Moon dust').total, '1 pinch');
  assert.equal(list.at(-1).category, 'other');
  assert.equal(new Set(items.map((i) => i.key)).size, items.length);
  assert.deepEqual(E.shoppingList(), []);
});
