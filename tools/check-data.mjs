#!/usr/bin/env node
// Validates js/data/recipes.js against the contract in SPEC.md.   node tools/check-data.mjs
// The diet check uses its own word lists, deliberately not shared with build-data.mjs.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const w = (s) => s.trim().split(/\s+/);
const TYPES = w('breakfast main soup salad side pasta bread dessert snack drink sauce');
const FEELS = w('cozy fresh spicy indulgent quick hearty sweet light comfort fancy adventurous party');
const DIETS = w('vegetarian vegan gluten-free dairy-free nut-free');
const CATS = w('meat seafood dairy vegetable fruit grain spice pantry sweet nut drink other');
const ICONS = w(`chicken beef pork lamb fish shrimp egg cheese milk bread rice pasta noodles soup stew curry salad burger pizza taco sandwich
  pie cake cookie icecream pudding chocolate candy pancake donut fruit apple berry lemon carrot potato tomato mushroom corn pumpkin pepper onion
  garlic eggplant leafy bean nut honey jam coffee tea juice sauce skewer dumpling sushi shellfish herb spice oil flour sugar pot`);
const KEYS = w('id title source sourceUrl author image video intro cuisine type feels diets prepMin cookMin totalMin timeEstimated servings difficulty ingredients steps icon');

const problems = {}; let checks = 0;
const ok = (cond, name, detail) => { checks++; if (!cond) (problems[name] ??= []).push(detail); };

const file = path.join(ROOT, 'js/data/recipes.js');
const src = fs.readFileSync(file, 'utf8');
const ctx = { window: {} }; ctx.window.window = ctx.window;
ctx.CB = ctx.window.CB = {};
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: 'recipes.js' });
const D = (ctx.window.CB || ctx.CB).DATA;

ok(D && D.version === 1 && Array.isArray(D.recipes) && Array.isArray(D.ingredients), 'top-level shape', '');
ok(!/<\/script/i.test(src), 'no closing script tag in data', '');
ok(D.recipes.length >= 1000, 'at least 1000 recipes', D.recipes.length);

const str = (x) => typeof x === 'string', nstr = (x) => x === null || (str(x) && x.length > 0);
const cnt = (x) => x === null || (Number.isInteger(x) && x >= 0);
const url = (x) => { try { return /^https?:$/.test(new URL(x).protocol); } catch { return false; } };
const JUNK = /[\u0000-\u001f\u007f-\u009f\ufffd\u200b-\u200f\ufeff]|Ã.|â€|Â[ °½¼]|\{\{|<\/?(?:p|br|b|i|div|span|a|img|li|ul)\b|\]\(|\*\*|&(?:amp|nbsp|quot|#\d+);/;

const ingByKey = new Map(D.ingredients.map((i) => [i.key, i]));
ok(ingByKey.size === D.ingredients.length, 'ingredient keys unique', '');
D.ingredients.forEach((i, n) => {
  ok(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(i.key), 'ingredient key format', i.key);
  ok(str(i.label) && i.label.trim() === i.label && i.label, 'ingredient label', i.key);
  ok(CATS.includes(i.category), 'ingredient category', i.key); ok(ICONS.includes(i.icon), 'ingredient icon', i.key);
  ok(Object.keys(i).sort().join() === 'category,count,icon,key,label', 'ingredient fields', i.key);
  ok(!n || D.ingredients[n - 1].count >= i.count, 'ingredients sorted by count', i.key);
});
ok(ingByKey.size >= 250 && ingByKey.size <= 450, '250-450 ingredient keys', ingByKey.size);
for (const s of ['salt', 'pepper', 'water', 'oil']) ok(ingByKey.has(s), 'staple keys exist', s);

// Independent diet words. Phrases in OKAY are removed first.
const OKAY = /\b(?:peanut|almond|cashew|nut|cocoa|apple|vegan|plant|shea) butter\b|\bbutter ?(?:beans?|nut)\b|\bbutternut\b|\b(?:coconut|soya?|almond|oat|rice|plant|vegetable|cashew) (?:milk|cream|yogh?urt)\b|\bcream of (?:tartar|coconut)\b|\bcreamed corn\b|\bcream style corn\b|\b(?:vegetable|vegetarian|mushroom|veggie) (?:stock|broth|bouillon)\b|\begg ?plants?\b|\bchestnut mushrooms?\b|\boyster mushrooms?\b|\bbeef(?:steak)? tomato(?:es)?\b/g;
const BAD = {
  vegetarian: /\b(?:chicken|beef|pork|bacon|ham|lamb|mutton|veal|turkey|duck|goose|sausages?|chorizo|steaks?|mince|fish|salmon|tuna|cod|anchov(?:y|ies)|prawns?|shrimps?|crab|lobster|clams?|mussels?|squid|octopus|oysters?|gelatine?|lard|suet|pancetta|prosciutto|pepperoni|salami|worcestershire|parmesan|pecorino|dashi|bone broth|broth|stock|meat|marshmallows?|venison|rabbit|liver|kidney(?! beans?))\b/,
  'dairy-free': /\b(?:milk|butter|cream|cheese|yogh?urt|ghee|whey|curd|feta|mozzarella|parmesan|cheddar|ricotta|mascarpone|custard|caramel|chocolate|buttermilk|quark|paneer|gruyere|brie|kefir|margarine)\b/,
  'gluten-free': /\b(?:flour(?<!(?:rice|corn|maize|chickpea|gram|almond|coconut|tapioca|potato|cassava|chick pea|bean) flour)|wheat|bread|breadcrumbs?|pasta|spaghetti|macaroni|lasagn[ae]|couscous|bulgh?ur|barley|rye|oats?|semolina|soy sauce|soya sauce|beer|stout|ale|malt|stock|broth|bouillon|noodles?(?<!(?:rice|glass) noodles?)|pastry|biscuits?|cookies?|crackers?|tortillas?|panko|buns?|baguette|pitt?a|naan|filo|phyllo|worcestershire|hoisin|miso|mustard)\b/,
  'nut-free': /\b(?:nuts?|almonds?|walnuts?|pecans?|peanuts?|cashews?|hazelnuts?|pistachios?|macadamias?|marzipan|pesto|nutella|praline|chestnuts?(?<!water chestnuts?)|coconut|amaretto|frangipane)\b/,
};
BAD.vegan = new RegExp(`${BAD.vegetarian.source}|${BAD['dairy-free'].source}|\\b(?:eggs?|yolks?|honey|mayonnaise|mayo|meringue)\\b`);

const ids = new Set(), counts = {}, tally = { type: {}, feels: {}, diets: {}, source: {} };
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
let lines = 0, matched = 0, imgBytes = 0;
for (const r of D.recipes) {
  ok(Object.keys(r).sort().join() === [...KEYS].sort().join(), 'recipe fields exact', r.id);
  ok(/^(?:mdb-\d+|pd-[a-z0-9-]+)$/.test(r.id) && !ids.has(r.id), 'id unique and url-safe', r.id); ids.add(r.id);
  ok(str(r.title) && r.title.trim() === r.title && r.title.length > 1, 'title', r.id);
  ok(r.source === (r.id.startsWith('mdb-') ? 'mealdb' : 'public-domain'), 'source', r.id);
  ok(r.sourceUrl === null || url(r.sourceUrl), 'sourceUrl', r.id); ok(r.video === null || url(r.video), 'video', r.id);
  ok(nstr(r.author), 'author', r.id); ok(nstr(r.cuisine), 'cuisine', r.id); ok(str(r.intro), 'intro', r.id);
  if (r.image && !/^https:\/\//.test(r.image)) {
    const p = path.join(ROOT, r.image);
    ok(/^images\/recipes\/[a-z0-9-]+\.(?:webp|jpe?g|png|gif)$/.test(r.image) && fs.existsSync(p), 'local image exists', `${r.id} ${r.image}`);
  } else ok(r.image === null || url(r.image), 'image url', r.id);
  ok(TYPES.includes(r.type), 'type', r.id);
  ok(r.feels.length >= 1 && r.feels.length <= 4 && r.feels.every((f) => FEELS.includes(f)) && new Set(r.feels).size === r.feels.length, 'feels', r.id);
  ok(r.diets.every((d) => DIETS.includes(d)) && new Set(r.diets).size === r.diets.length, 'diets', r.id);
  ok(ICONS.includes(r.icon), 'icon', `${r.id} ${r.icon}`);
  ok(cnt(r.prepMin) && cnt(r.cookMin) && cnt(r.servings) && r.servings !== 0, 'times and servings', r.id);
  ok(r.totalMin === null || (Number.isInteger(r.totalMin) && r.totalMin > 0), 'totalMin', r.id);
  ok(typeof r.timeEstimated === 'boolean' && [1, 2, 3].includes(r.difficulty), 'timeEstimated/difficulty', r.id);
  ok(r.ingredients.length > 0 && r.steps.length > 0, 'has ingredients and steps', r.id);
  for (const i of r.ingredients) {
    lines++; if (i.key) matched++;
    ok(Object.keys(i).sort().join() === 'amount,group,key,name,text,unit', 'ingredient line fields', r.id);
    ok(str(i.text) && i.text.trim() && str(i.name) && i.name.trim() && str(i.unit) && str(i.group), 'ingredient line strings', `${r.id} ${i.text}`);
    ok(i.amount === null || (typeof i.amount === 'number' && Number.isFinite(i.amount) && i.amount > 0), 'amount', `${r.id} ${i.text}`);
    ok(i.key === null || ingByKey.has(i.key), 'ingredient key known', `${r.id} ${i.key}`);
    ok(!JUNK.test(i.text + i.name + i.group), 'ingredient text clean', `${r.id} ${i.text}`);
  }
  for (const k of new Set(r.ingredients.map((i) => i.key).filter(Boolean))) bump(counts, k);
  for (const s of r.steps) {
    ok(str(s) && s.trim() === s && s.length > 1, 'step non-empty', r.id);
    ok(!/^(?:step\s*\d+|\d{1,2}[.)]\s)/i.test(s), 'step not numbered', `${r.id} ${s.slice(0, 50)}`);
    ok(!JUNK.test(s) && !/[▢☐□•]/.test(s), 'step clean', `${r.id} ${s.slice(0, 60)}`);
  }
  ok(!JUNK.test(r.title + r.intro), 'title and intro clean', r.id);
  // diets
  const text = [r.title, ...r.ingredients.map((i) => i.text)].join(' . ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/-/g, ' ').replace(OKAY, ' ');
  const method = r.steps.join(' . ').toLowerCase();
  ok(!(r.diets.includes('gluten-free') && /\b(?:floured|wheat|soy sauce|breadcrumbs|beer)\b/.test(method)), 'gluten-free contradicted by method', r.id);
  ok(!(r.diets.includes('dairy-free') && /\b(?:buttered|cheese|yogh?urt|sour cream)\b/.test(method)), 'dairy-free contradicted by method', r.id);
  ok(!(r.diets.includes('vegetarian') && /\b(?:chicken|beef|pork|bacon|anchov\w+|fish|shrimps?|prawns?|gelatine?)\b/.test(method)), 'vegetarian contradicted by method', r.id);
  for (const d of r.diets) { const m = text.match(BAD[d]); ok(!m, `diet ${d} contradicted`, `${r.id} ${r.title}: "${m && m[0]}"`); }
  ok(!r.diets.includes('vegan') || (r.diets.includes('vegetarian') && r.diets.includes('dairy-free')), 'vegan implies vegetarian and dairy-free', r.id);
  ok(!r.diets.length || r.ingredients.every((i) => i.key), 'no diet claim with an unmatched ingredient', r.id);
  bump(tally.type, r.type); bump(tally.source, r.source); r.feels.forEach((f) => bump(tally.feels, f)); r.diets.forEach((d) => bump(tally.diets, d));
}
for (const i of D.ingredients) ok(i.count === counts[i.key], 'ingredient count correct', i.key);
for (const t of TYPES) ok((tally.type[t] || 0) >= 20 && tally.type[t] / D.recipes.length < 0.45, 'type useful size', `${t} ${tally.type[t]}`);
for (const f of FEELS) ok((tally.feels[f] || 0) >= 40 && tally.feels[f] / D.recipes.length < 0.45, 'feel useful size', `${f} ${tally.feels[f]}`);
for (const d of DIETS) ok((tally.diets[d] || 0) >= 30, 'diet useful size', `${d} ${tally.diets[d]}`);
ok(matched / lines >= 0.97, 'at least 97% of ingredient lines matched', matched / lines);

const imgDir = path.join(ROOT, 'images/recipes');
const used = new Set(D.recipes.map((r) => r.image).filter((i) => i && !/^https/.test(i)).map((i) => path.basename(i)));
for (const f of fs.existsSync(imgDir) ? fs.readdirSync(imgDir) : []) { ok(used.has(f), 'no orphan images', f); imgBytes += fs.statSync(path.join(imgDir, f)).size; }
ok(imgBytes <= 22e6, 'images within about 20 MB', imgBytes);
const credits = path.join(ROOT, 'CREDITS.md');
ok(fs.existsSync(credits) && /TheMealDB/.test(fs.readFileSync(credits, 'utf8')) && /Public Domain Recipes/i.test(fs.readFileSync(credits, 'utf8')), 'CREDITS.md names both sources', '');

console.log(`${D.recipes.length} recipes, ${D.ingredients.length} ingredient keys, ${(100 * matched / lines).toFixed(2)}% of ${lines} lines matched, data ${(src.length / 1e6).toFixed(2)} MB, images ${(imgBytes / 1e6).toFixed(1)} MB`);
for (const [k, v] of Object.entries(tally)) console.log(`${k}: ${Object.entries(v).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${b}`).join(', ')}`);
const bad = Object.entries(problems);
if (bad.length) {
  for (const [n, d] of bad) console.error(`FAIL ${n} (${d.length})\n   ${d.slice(0, 12).join('\n   ')}`);
  process.exit(1);
}
console.log(`PASS: all ${checks} checks`);
