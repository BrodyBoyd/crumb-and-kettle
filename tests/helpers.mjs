// Loads the classic browser scripts into a private window, in this realm so deepEqual works.
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const file = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const cache = {};
export const exists = (p) => fs.existsSync(file(p));
export function run(p, window) {
  cache[p] ??= vm.compileFunction(fs.readFileSync(file(p), 'utf8'), ['window', 'CB'], { filename: file(p) });
  cache[p](window, (window.CB ??= {})); // in a browser, CB is simply window.CB
  return window.CB;
}

export class FakeStorage {
  constructor(seed = {}) { this.map = new Map(Object.entries(seed)); this.full = false; }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) {
    if (this.full) throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    this.map.set(k, String(v));
  }
  removeItem(k) { this.map.delete(k); }
}
export function fakeWindow(localStorage = new FakeStorage()) {
  const handlers = [];
  return { localStorage, addEventListener: (t, fn) => t === 'storage' && handlers.push(fn), fireStorage: (e) => handlers.forEach((h) => h(e)) };
}
export function loadAll(data, window = fakeWindow()) {
  run('js/store.js', window);
  run('js/engine.js', window);
  if (data) window.CB.engine.init(data);
  return window.CB;
}

export const ing = (amount, unit, name, key = null, text) =>
  ({ text: text ?? [amount ?? '', unit, name].filter((x) => x !== '').join(' '), key, amount, unit, name, group: '' });
const R = (id, title, type, cuisine, feels, diets, totalMin, difficulty, ingredients, steps = ['Cook it.'], more = {}) => ({
  id, title, source: 'mealdb', sourceUrl: null, author: null, image: null, video: null, intro: '', cuisine, type, feels, diets,
  prepMin: null, cookMin: null, totalMin, timeEstimated: false, servings: 4, difficulty, ingredients, steps, icon: 'pot', ...more
});
const I = (key, label, category, count) => ({ key, label, category, count, icon: 'pot' });

export const fixture = () => ({
  version: 1,
  recipes: [
    R('r-chicken', 'Chicken', 'main', 'American', ['comfort'], [], 60, 1,
      [ing(1, '', 'whole chicken', 'chicken'), ing(1, 'tsp', 'salt', 'salt')], ['Roast the chicken.'], { image: 'https://x.test/a.jpg' }),
    R('r-curry', 'Chicken Curry', 'main', 'Indian', ['spicy', 'cozy'], ['gluten-free'], 45, 2,
      [ing(500, 'g', 'chicken thighs', 'chicken'), ing(400, 'ml', 'coconut milk', 'coconut-milk'), ing(2, '', 'onions', 'onion'), ing(2, 'tbsp', 'oil', 'oil')]),
    R('r-biryani', 'Lucknow Biryani', 'main', 'Indian', ['spicy', 'fancy'], [], 120, 3,
      [ing(1, 'kg', 'chicken', 'chicken'), ing(2, 'cups', 'rice', 'rice'), ing(1, '', 'onion', 'onion')]),
    R('r-carbonara', 'Carbonara', 'pasta', 'Italian', ['indulgent', 'quick'], [], 25, 2,
      [ing(200, 'g', 'spaghetti', 'pasta'), ing(3, '', 'eggs', 'egg'), ing(100, 'g', 'bacon', 'bacon')]),
    R('r-pastasalad', 'Pasta Salad', 'salad', 'American', ['fresh', 'party'], ['vegetarian'], 20, 1,
      [ing(300, 'g', 'pasta', 'pasta'), ing(2, '', 'tomatoes', 'tomato'), ing(2, 'tbsp', 'olive oil', 'olive-oil')]),
    R('r-minestrone', 'Minestrone', 'soup', 'Italian', ['cozy', 'hearty'], ['vegetarian', 'vegan'], 50, 1,
      [ing(100, 'g', 'small pasta', 'pasta'), ing(3, '', 'tomatoes', 'tomato'), ing(1, '', 'onion', 'onion'), ing(null, '', 'salt, to taste', 'salt')]),
    R('r-creme', 'Crème Brûlée', 'dessert', 'French', ['sweet', 'fancy'], ['vegetarian', 'gluten-free'], null, 3,
      [ing(4, '', 'egg yolks', 'egg'), ing(2, 'cups', 'cream', 'cream'), ing(0.5, 'cup', 'sugar', 'sugar')]),
    R('r-cheesecake', 'Cheesecake', 'dessert', 'American', ['sweet', 'indulgent'], ['vegetarian'], 90, 2,
      [ing(450, 'g', 'cream cheese', 'cream-cheese'), ing(4, 'tbsp', 'sugar', 'sugar'), ing(2, '', 'eggs', 'egg')]),
    R('r-eggplant', 'Smoky Dip', 'snack', 'Lebanese', ['light', 'party'], ['vegan', 'vegetarian', 'gluten-free', 'dairy-free', 'nut-free'], 40, 1,
      [ing(2, '', 'eggplants', 'eggplant'), ing(1, '', 'lemon', 'lemon')]),
    R('r-bread', 'Farmhouse Loaf', 'bread', null, ['cozy', 'comfort'], ['vegan', 'vegetarian', 'dairy-free'], 180, 2,
      [ing(3, 'cups', 'flour', 'flour'), ing(300, 'ml', 'warm water', 'water'), ing(1, 'tsp', 'salt', 'salt')], ['Serve with chicken.']),
    R('r-pancake', 'Weekend Pancakes', 'breakfast', 'American', ['sweet', 'quick', 'comfort'], ['vegetarian'], 20, 1,
      [ing(1.5, 'cups', 'flour', 'flour'), ing(1, '', 'egg', 'egg'), ing(1, 'cup', 'milk', 'milk'), ing(1, 'kg', 'flour for the neighbors', 'flour')]),
    R('r-scallion', 'Midnight Noodles', 'main', 'Chinese', ['quick', 'light'], ['vegan'], 15, 1,
      [ing(6, '', 'spring onions', 'green-onion'), ing(200, 'g', 'noodles', 'noodle'), ing(1, 'pinch', 'moon dust', null)])
  ],
  ingredients: [
    I('pasta', 'Pasta', 'grain', 3), I('chicken', 'Chicken', 'meat', 3), I('onion', 'Onion', 'vegetable', 3), I('egg', 'Egg', 'dairy', 4),
    I('salt', 'Salt', 'spice', 3), I('flour', 'Flour', 'grain', 2), I('sugar', 'Sugar', 'sweet', 2), I('tomato', 'Tomato', 'vegetable', 2),
    I('coconut-milk', 'Coconut Milk', 'pantry', 1), I('milk', 'Milk', 'dairy', 1), I('rice', 'Rice', 'grain', 1), I('bacon', 'Bacon', 'meat', 1),
    I('cream', 'Cream', 'dairy', 1), I('cream-cheese', 'Cream Cheese', 'dairy', 1), I('eggplant', 'Eggplant', 'vegetable', 1),
    I('lemon', 'Lemon', 'fruit', 1), I('water', 'Water', 'other', 1), I('green-onion', 'Green Onion', 'vegetable', 1),
    I('noodle', 'Noodles', 'grain', 1), I('oil', 'Oil', 'pantry', 1), I('olive-oil', 'Olive Oil', 'pantry', 1)
  ]
});
export const ids = (list) => list.map((r) => r.id);
// Small seeded generator so property tests repeat exactly.
export function rng(seed) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }
export const pick = (rand, list) => list[Math.floor(rand() * list.length)];
