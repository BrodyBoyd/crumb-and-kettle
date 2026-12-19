#!/usr/bin/env node
// Builds js/data/recipes.js and images/recipes/ from the raw recipe sources.
//   node tools/build-data.mjs <rawDir> [--report <file.json>]
// rawDir holds mealdb/a.json..z.json (TheMealDB), pd/repo (public-domain-recipes) and
// based/repo (based.cooking). Deterministic, no dependencies. Sources are only read as data.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TABLE, FLUFF, NOT_INGREDIENT, CATS } from './ingredient-table.mjs';
import { classify, cuisineOf, OVERRIDES } from './classify.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = process.argv[2];
const REPORT = process.argv.includes('--report') ? process.argv[process.argv.indexOf('--report') + 1] : null;
if (!RAW || !fs.existsSync(RAW)) {
  console.error('usage: node tools/build-data.mjs <rawDir> [--report <file.json>]');
  process.exit(1);
}

/* ---------------- text helpers ---------------- */
const CP1252 = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f };
const utf8 = new TextDecoder('utf-8', { fatal: true });
// Undo "UTF-8 read as Windows-1252" runs (Ã© -> é, â€™ -> ’) only where they decode cleanly.
function fixMojibake(s) {
  return s.replace(/[ÃÂâÅÄ][\u0080-\u00bf€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]{1,3}/g, (run) => {
    for (let n = run.length; n >= 2; n--) {
      const part = run.slice(0, n);
      const bytes = [...part].map((c) => CP1252[c] ?? c.codePointAt(0));
      if (bytes.some((b) => b > 255)) continue;
      try { return utf8.decode(Uint8Array.from(bytes)) + run.slice(n); } catch { /* try shorter */ }
    }
    return run;
  });
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', ndash: '–', mdash: '—', rsquo: '’', eacute: 'é' };
function clean(s) {
  if (!s) return '';
  s = String(s).replace(/\u0441(?=rab)/g, 'c'); // stray Cyrillic look-alike in one source line
  s = fixMojibake(String(s).normalize('NFC'));
  s = s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([a-z]+\d*);/gi, (m, n) => ENT[n] ?? m);
  s = s.replace(/[\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060\ufeff\ufe0f\u00ad\ufffc]/g, '').replace(/\ufffd/g, '');
  return s.replace(/[\u00a0\u2000-\u200a\u202f\u3000\t]/g, ' ');
}
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const deaccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ł/g, 'l');
const httpUrl = (u) => {
  u = (u || '').trim();
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(u)) return null;
  try { return new URL(u).href; } catch { return null; }
};
const cap = (s) => s.replace(/^(["'“‘(]*)(\p{Ll})/u, (m, a, b) => a + b.toUpperCase());

/* ---------------- ingredient matcher ---------------- */
const IRREG = { leaves: 'leaf', loaves: 'loaf', halves: 'half', knives: 'knife', potatoes: 'potato', tomatoes: 'tomato', mangoes: 'mango', mangos: 'mango', molasses: 'molasse', radishes: 'radish', avocadoes: 'avocado', calves: 'calf', geese: 'goose', feet: 'foot', children: 'child', chillies: 'chilli', chilies: 'chili', chilis: 'chili', chiles: 'chile', chillis: 'chilli', cookies: 'cookie', brownies: 'brownie', veggies: 'veggie', smoothies: 'smoothie', zucchinis: 'zucchini', pies: 'pie', leafs: 'leaf', calories: 'calorie' };
const KEEP_S = /(?:ss|us|is)$/;
export function singular(w) {
  if (IRREG[w]) return IRREG[w];
  if (w.length < 4 || KEEP_S.test(w) || !w.endsWith('s')) return w;
  if (/ies$/.test(w)) return w.length > 5 || w === 'fries' ? w.slice(0, -3) + 'y' : w.slice(0, -1);
  if (/(?:sh|ch|x|ss|zz)es$/.test(w)) return w.slice(0, -2);
  return w.slice(0, -1);
}
const toks = (s) => (deaccent(s.toLowerCase()).replace(/[’`´]/g, "'").match(/[a-z]+(?:'[a-z]+)?|\d+(?:[.,/]\d+)?/g) || [])
  .map((w) => singular(w.replace(/'s$/, '').replace(/s'$/, 's')));

const ING = new Map();      // key -> row
const ALIAS = new Map();    // "word word" -> key
let maxWords = 1;
const conflicts = [];
for (const line of TABLE.trim().split('\n')) {
  const [key, label, category, icon, flags, aliases] = line.split('|');
  if (!CATS.includes(category)) throw new Error(`bad category: ${line}`);
  if (ING.has(key)) throw new Error(`duplicate key ${key}`);
  ING.set(key, { key, label, category, icon, flags: flags || '' });
  for (const a of [key.replace(/-/g, ' '), ...(aliases || '').split(';')]) {
    const t = toks(a);
    if (!t.length) continue;
    const p = t.join(' ');
    if (ALIAS.has(p) && ALIAS.get(p) !== key) conflicts.push(`"${p}": ${ALIAS.get(p)} / ${key}`);
    ALIAS.set(p, key);
    maxWords = Math.max(maxWords, t.length);
  }
}
if (conflicts.length) throw new Error(`ambiguous aliases: ${conflicts.join(", ")}`);
const FLUFFSET = new Set(toks(FLUFF));

// Find every ingredient phrase in a piece of text. Returns [{key, at, len}], unknown words.
// Prep words inside a phrase ("red bell sliced pepper") are not bridged on purpose.
function scan(text) {
  const t = toks(text);
  const hits = [], unknown = [];
  for (let i = 0; i < t.length;) {
    let n = Math.min(maxWords, t.length - i), found = null;
    for (; n > 0; n--) { const k = ALIAS.get(t.slice(i, i + n).join(' ')); if (k) { found = k; break; } }
    if (found) { hits.push({ key: found, at: i, len: n, phrase: t.slice(i, i + n).join(' ') }); i += n; }
    else { if (!/^\d/.test(t[i]) && !FLUFFSET.has(t[i]) && t[i].length > 1) unknown.push(t[i]); i++; }
  }
  return { hits, unknown, words: t };
}

// Pick the one canonical key for an ingredient line, given its name (amount removed).
function pickKey(name, unit, amount) {
  let s = name.replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ');
  const cutters = [/[,;:]|\.\s/, /\s[-–—]\s/, /\b(?:or|such as|like|e\.g\.?|eg\.?|i\.e\.?|preferably|for|plus|with|from|in|instead of|and\/or|per|without|to|used|using|if|that|which|because|mixed with)\b/i, /\//, /\+|&|\band\b/i];
  const parts = [s];
  for (const c of cutters) { const m = parts[0].match(c); if (m && m.index > 0) parts[0] = parts[0].slice(0, m.index); }
  let key = null, from = null;
  // "juice of 2 lemons", "salt and pepper" and the like: fall back to the whole line.
  for (const p of [parts[0], s.replace(/[,;:/]/g, ' '), name]) {
    const { hits } = scan(p);
    if (!hits.length) continue;
    const real = hits.filter((h) => !(h.key === 'water' && hits.length > 1));
    // Last phrase is the head noun in English ("parmesan cheese", "lemon marmalade")
    // when only looking at the leading segment; on the wider line the first one wins.
    const h = p === parts[0] ? (real[real.length - 1] || hits[0]) : (real[0] || hits[0]);
    key = h.key; from = h; break;
  }
  if (!key) return null;
  const low = deaccent(name.toLowerCase());
  // "beef or chicken stock"
  const st = low.match(/^\W*(beef|chicken|vegetable|veggie|mushroom|fish|lamb)s?\s*(?:or|\/|and)\s*\w+\s+(?:stock|broth|bouillon)/);
  if (st) return { beef: 'beef-stock', lamb: 'beef-stock', chicken: 'chicken-stock', fish: 'fish-stock' }[st[1]] || 'vegetable-stock';
  if (key === 'pepper' && from.phrase === 'pepper') {
    if (/\bpeppers\b/.test(low) || (amount && !unit && !/ground|black|white|taste|pinch|corn|grind|turn|twist/.test(low)) || /\b(?:chopped|sliced|diced|deseeded|seeded|julienned)\b/.test(low)) key = 'bell-pepper';
  }
  // UK "coriander" is the herb, unless measured by the spoon as a dry spice.
  if (key === 'cilantro' && from.phrase === 'coriander' && /^(?:tsp|tbsp)$/.test(unit) && !/fresh|chop|lea|finely|stalk|stem|bunch|root/.test(low)) key = 'coriander-seed';
  if (key === 'fennel' && /^(?:tsp|tbsp)$/.test(unit)) key = 'fennel-seed';
  if (key === 'ginger' && from.phrase === 'ginger' && (/\b(?:ground|powder(?:ed)?)\b/.test(low) || (/^(?:tsp|pinch)$/.test(unit) && !/fresh|grat|minc|chop|root|paste|peel|slice|knob/.test(low)))) key = 'ground-ginger';
  if (/\b(?:rye|wheat|spelt) or .*flour/.test(low)) key = 'whole-wheat-flour';
  return key;
}

/* ---------------- amounts and units ---------------- */
const FRAC = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
const FR = Object.keys(FRAC).join('');
const NUMRE = `(?:\\d+\\s+\\d+\\s*[/⁄]\\s*\\d+|\\d+\\s*[/⁄]\\s*\\d+|\\d+[.,]\\d+|\\d+\\s*[${FR}]|[${FR}]|\\d+)`;
function num(s) {
  s = s.trim().replace('⁄', '/');
  let m;
  if ((m = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/))) return +m[3] ? +m[1] + m[2] / m[3] : null;
  if ((m = s.match(/^(\d+)\s*\/\s*(\d+)$/))) return +m[2] ? m[1] / m[2] : null;
  if ((m = s.match(new RegExp(`^(\\d*)\\s*([${FR}])$`)))) return (+m[1] || 0) + FRAC[m[2]];
  if (/^\d{1,3},\d{3}$/.test(s)) return +s.replace(',', '');
  return +s.replace(',', '.');
}
const UNITS = {
  g: 'g|gr|grs|gm|gms|gram|grams|gramme|grammes', kg: 'kg|kgs|kilo|kilos|kilogram|kilograms', mg: 'mg',
  ml: 'ml|mls|millilitre|millilitres|milliliter|milliliters|mililiters|mililitres|cc', cl: 'cl', dl: 'dl|deciliter|deciliters|decilitre|decilitres',
  l: 'l|lt|ltr|litre|litres|liter|liters', oz: 'oz|ozs|ounce|ounces', 'fl oz': 'fl oz|fluid ounce|fluid ounces|fl ounces|fluid oz', lb: 'lb|lbs|pound|pounds',
  tsp: 'tsp|tsps|tsp.|teaspoon|teaspoons|teaspoonful|teaspons|teapoons|teaspon|tea spoon|tea spoons', tbsp: 'tbsp|tbsps|tbs|tblsp|tblsps|tbls|tblspn|tablespoon|tablespoons|tablespon|tablepsoon|tbp|tbl|tb|table spoon|table spoons|tablespoonful',
  cup: 'cup|cups|cupful', pint: 'pint|pints|pt|pts', quart: 'quart|quarts|qt|qts', gallon: 'gallon|gallons|gal',
  stick: 'stick|sticks', clove: 'clove|cloves', can: 'can|cans', tin: 'tin|tins', jar: 'jar|jars', packet: 'packet|packets|pack|packs|package|packages|pkg|pkt|sachet|sachets|packages', bag: 'bag|bags', box: 'box|boxes', bottle: 'bottle|bottles', carton: 'carton|cartons|tub|tubs',
  pinch: 'pinch|pinches|pinchs', dash: 'dash|dashes', splash: 'splash|splashes', drop: 'drop|drops', handful: 'handful|handfuls|handfull|hand full', knob: 'knob|knobs', bunch: 'bunch|bunches', sprig: 'sprig|sprigs|sprinking', stalk: 'stalk|stalks', rib: 'rib|ribs', head: 'head|heads', bulb: 'bulb|bulbs', leaf: 'leaf|leaves',
  slice: 'slice|slices', piece: 'piece|pieces|pcs|pc', strip: 'strip|strips', sheet: 'sheet|sheets', rasher: 'rasher|rashers', fillet: 'fillet|fillets|filet|filets', cube: 'cube|cubes', block: 'block|blocks', shot: 'shot|shots', glass: 'glass|glasses', scoop: 'scoop|scoops', part: 'part|parts', inch: 'inch|inches', cm: 'cm', wedge: 'wedge|wedges', dozen: 'dozen', ball: 'ball|balls', loaf: 'loaf|loaves', drizzle: 'drizzle', ring: 'ring|rings',
};
const UNITMAP = {};
for (const [u, v] of Object.entries(UNITS)) for (const w of v.split('|')) UNITMAP[w] = u;
const UNITRE = Object.keys(UNITMAP).filter((w) => !w.endsWith('.')).sort((a, b) => b.length - a.length).join('|');
const SOFT_UNIT = new Set(['pinch', 'dash', 'splash', 'handful', 'knob', 'bunch', 'sprig', 'drizzle', 'drop']);
const LEAD = new RegExp(`^(?:about|approx\\.?|approximately|around|circa|ca\\.|c\\.|roughly|~|≈|\\+|up to|at least|\\*)?\\s*(${NUMRE})(?:\\s*(?:-|–|—|to|or|~)\\s*(${NUMRE}))?\\s*(?:-\\s*)?`, 'i');
const UNIT_AT = new RegExp(`^(?:(heaped|heaping|level|scant|generous|large|small|big|good|medium|rounded|full)\\s+)?(${UNITRE})(?:\\b|(?=\\d))\\.?\\s*(?:of\\s+(?:the\\s+)?)?`, 'i');
const ALT = new RegExp(`^(?:\\(\\s*(?:about|approx\\.?|approximately|around|~|or)?\\s*${NUMRE}(?:\\s*(?:-|–|to)\\s*${NUMRE})?\\s*-?\\s*(?:${UNITRE})?s?\\b\\.?[^)]{0,18}\\)|[/|]\\s*~?\\s*${NUMRE}(?:\\s*(?:-|–|to)\\s*${NUMRE})?\\s*(?:${UNITRE})\\b\\.?)\\s*`, 'i');

const TRAIL = new RegExp(`^([^\\d(]{2,60}?)(?::\\s*(?:about\\s+|~\\s*)?|\\s+)(${NUMRE})(?:\\s*(${UNITRE}))\\b\\.?\\s*(?:[|(].*)?$|^([^\\d(]{2,60}?):\\s*(${NUMRE})$`, 'i');
const round = (n) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 1000) / 1000);
// "1 1/2 cups (200g) flour, sifted" -> {amount:1.5, unit:"cup", name:"flour, sifted"}
const WN = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
function parseAmount(text) {
  let s = text.trim(), amount = null, unit = '';
  s = s.replace(/^(\d+)\s*-\s*([1-9]\s*[/⁄]\s*\d+)(?=\s)/, '$1 $2') // "1-1/2 cups"
    .replace(/^half (?:a |an )/i, '1/2 ').replace(/^a quarter of (?:a |an )/i, '1/4 ').replace(/^three quarters of (?:a |an )/i, '3/4 ')
    .replace(/^(one|two|three|four|five|six|seven|eight|nine|ten|twelve)(?: or (?:two|three|four|five|six))?\s+(?=[a-z(])(?!cups? and|and a)/i, (m, w) => `${WN[w.toLowerCase()]} `)
    .replace(/^or (?=\d)/i, '');
  // "Bacon: 150 g", "Oil 2 tbsp", "Bay leaves: 2"
  const tr = s.match(TRAIL);
  if (tr && !LEAD.test(s)) {
    const p = parseAmount(tr[1] ? `${tr[2]} ${tr[3]} ${tr[1]}` : `${tr[5]} ${tr[4]}`);
    if (p.amount != null) return p;
  }
  let m = s.match(LEAD);
  if (m) {
    const lo = num(m[1]), hi = m[2] ? num(m[2]) : null;
    let rest = s.slice(m[0].length);
    if (/^(?:%|°|-?\s*(?:year|month|day|week|minute|hour|min)\b|\/|x\s*\d+\s*(?:cm|mm|in)\b)/i.test(rest)) return { amount: null, unit: '', name: s };
    amount = hi && hi > lo ? hi : lo; // ranges use the upper figure so shopping lists never fall short
    let mult = rest.match(new RegExp(`^(?:x|×|\\*)\\s*(${NUMRE})\\s*(${UNITRE})\\b\\.?\\s*`, 'i'));
    if (mult) { // "2 x 400g tins tomatoes"
      const size = `${mult[1]}${UNITMAP[mult[2].toLowerCase()]}`;
      rest = rest.slice(mult[0].length);
      const u = rest.match(UNIT_AT);
      if (u) return { amount: round(amount), unit: UNITMAP[u[2].toLowerCase()], name: squash(`(${size}) ${rest.slice(u[0].length)}`) };
      return { amount: round(amount), unit: '', name: squash(`(${size}) ${rest}`) };
    }
    rest = rest.replace(/^(?:x|×)\s+/i, '');
    const size = rest.match(new RegExp(`^(\\(\\s*${NUMRE}\\s*-?\\s*(?:${UNITRE})\\.?\\s*(?:each)?\\s*\\)|${NUMRE}\\s*-?\\s*(?:g|oz|ounce|ml|kg|lb)\\.?)\\s*(${UNITRE})\\b\\.?\\s*(?:of\\s+)?`, 'i'));
    if (size && /^(?:can|tin|jar|packet|bag|box|bottle|carton|block|stick|ball|loaf)$/.test(UNITMAP[size[2].toLowerCase()])) {
      const z = size[1].replace(/^\(|\)$/g, '').trim();
      return { amount: round(amount), unit: UNITMAP[size[2].toLowerCase()], name: squash(`(${z}) ${rest.slice(size[0].length)}`) };
    }
    const u = rest.match(UNIT_AT);
    if (u) {
      let w = UNITMAP[u[2].toLowerCase()];
      if (u[2] === 'T') w = 'tbsp';
      const after = rest.slice(u[0].length);
      if (after.trim() || true) { unit = w; rest = after; }
      // "1 lb 4 oz" / "1 lb 4oz"
      const second = rest.match(new RegExp(`^(?:and\\s+)?(${NUMRE})\\s*(oz|ounces?)\\b\\.?\\s*`, 'i'));
      if (unit === 'lb' && second) { amount += num(second[1]) / 16; rest = rest.slice(second[0].length); }
    } else if (/^T\b\.?\s/.test(rest)) { unit = 'tbsp'; rest = rest.replace(/^T\b\.?\s*/, ''); }
    else if (/^t\b\.?\s/.test(rest)) { unit = 'tsp'; rest = rest.replace(/^t\b\.?\s*/, ''); }
    // Things that do not scale as one number: "1/4 cup + 2 tbsp", "4 1/4-inch thick steaks".
    if (/^(?:\+|plus\b|and (?:a |1\/|½|\d))/i.test(rest) || (/^(?:inch|cm)$/.test(unit) && /^-?\s*(?:thick|wide|long|diameter|round|square|deep)/i.test(rest))) return { amount: null, unit: '', name: text.trim() };
    if (!/^(?:can|tin|jar|packet|bag|box|bottle|carton|block)$/.test(unit)) for (let a; (a = rest.match(ALT)); ) rest = rest.slice(a[0].length); // drop the second measuring system
    if (unit) rest = rest.replace(/^of\s+(?:the\s+)?/i, '');
    const name = squash(rest.replace(/^[,.)\]]+\s*/, ''));
    if (!name) return { amount: null, unit: '', name: s };
    return { amount: round(amount), unit, name };
  }
  m = s.match(/^(?:a|an|one|some|a few|few|a couple of|several)\s+(?:(?:good|large|small|big|generous|tiny|little)\s+)?/i);
  const rest = m ? s.slice(m[0].length) : s;
  const u = rest.match(UNIT_AT);
  if (u && (SOFT_UNIT.has(UNITMAP[u[2].toLowerCase()]) || (m && /^(?:a|an|one)\b/i.test(m[0])))) {
    const w = UNITMAP[u[2].toLowerCase()];
    const name = squash(rest.slice(u[0].length));
    if (name && /[a-z]/i.test(name)) return { amount: !m || /^(?:a|an|one)\b(?! few| couple)/i.test(m[0]) ? (u[2].toLowerCase() === w ? 1 : null) : null, unit: w, name };
  }
  return { amount: null, unit: '', name: s };
}

/* ---------------- time parsing ---------------- */
const TU = { s: 1 / 60, sec: 1 / 60, secs: 1 / 60, second: 1 / 60, seconds: 1 / 60, m: 1, min: 1, mins: 1, minute: 1, minutes: 1, minuets: 1, h: 60, hr: 60, hrs: 60, hour: 60, hours: 60, d: 1440, day: 1440, days: 1440, week: 10080, weeks: 10080, month: 43200, months: 43200 };
const WORDNUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10, fifteen: 15, twenty: 20, thirty: 30, half: 0.5 };
const DUR = new RegExp(`(?:(${NUMRE})(?:\\s*(?:-|–|—|to|or|~)\\s*(${NUMRE}))?|\\b(half an|an?|one|two|three|four|five|six|seven|eight|ten|fifteen|twenty|thirty)(?: to (?:two|three|four|five|ten))?)\\s*-?\\s*(?:(?:more|further|additional|extra)\\s+)?(seconds?|secs?|minutes?|minuets|mins?|hours?|hrs?|hr|h|m|days?|weeks?|months?)\\b`, 'gi');
function durations(text) {
  const out = [];
  for (const m of text.matchAll(DUR)) {
    const u = TU[m[4].toLowerCase()];
    if (m[4].length === 1 && !m[1]) continue;
    let lo, hi;
    if (m[1]) { lo = num(m[1]); hi = m[2] ? num(m[2]) : lo; } else { const w = m[3].toLowerCase(); lo = hi = w === 'half an' ? 0.5 : WORDNUM[w]; }
    if (hi < lo) hi = lo;
    out.push({ min: ((lo + hi) / 2) * u, max: hi * u, at: m.index, end: m.index + m[0].length, unit: m[4].toLowerCase() });
  }
  return out;
}
function statedTime(s) {
  if (!s) return null;
  const d = durations(s.replace(/~/g, ' ').replace(/\(.*?\)/g, (x) => (/\d/.test(x) ? ' ' : x)));
  if (!d.length) { const n = s.match(/^\D{0,3}(\d+)\s*$/); return n ? +n[1] : /overnight/i.test(s) ? 480 : null; }
  let t = 0, prevEnd = -1;
  for (const x of d) { // "1 hour 30 min" adds; "20 min - 1 hour" takes the top
    const gap = s.slice(Math.max(0, prevEnd), x.at);
    if (prevEnd >= 0 && /-|–|\bto\b|\bor\b/.test(gap)) t = Math.max(t, x.max); else t += x.max;
    prevEnd = x.end;
  }
  return t > 0 ? Math.max(1, Math.round(t)) : null;
}
// Rough total: active work from the number of ingredients and steps, plus waiting named in the text.
function estimate(steps, nIng) {
  let wait = 0;
  for (const st of steps) for (const sent of st.split(/(?<=[.!?;])\s+/)) {
    const low = sent.toLowerCase();
    if (/\b(?:keeps?|stored?|will last|lasts?|up to \d+ (?:days|weeks|months)|in advance|ahead|best within|use within|shelf|freeze for up|leftovers)\b/.test(low) && /day|week|month/.test(low)) continue;
    const slow = /ferment|marinat|soak|cure|brin|infus|steep|prov(?:e|ing)|proof|rise|rest |dry |age |brew|bottle|sour|macerat|pickl/.test(low);
    const ds = durations(sent).filter((d) => {
      const before = low.slice(Math.max(0, d.at - 26), d.at);
      if (d.min >= 10080) return /ferment|cure|infus|steep|brew|age |macerat|pickl/.test(low) && !/\b(?:up to|max|keep|last)/.test(before);
      if (d.min >= 300 && /\b(?:up to|max\.?|maximum|within|keeps?|at most)\b/.test(before)) return false;
      if (d.min >= 1440) return slow;
      return !(/frozen|freeze/.test(low) && d.min >= 1440);
    });
    if (/\bovernight\b/.test(low) && !ds.some((d) => d.min >= 30)) wait += 480;
    const meanwhile = /\bmeanwhile\b|\bwhile (?:the|that|this|it|they)\b/.test(low) ? 0.3 : 1;
    let best = 0, sum = 0;
    ds.forEach((d, i) => {
      const before = low.slice(Math.max(0, d.at - 18), d.at), after = low.slice(d.end, d.end + 28);
      if (/every\s*$|each\s*$|last\s*$|final\s*$|halfway|before (?:the )?end/.test(before) || /^\s*(?:before|or so before|in advance|ahead|from the end|per (?:lb|pound|kg|500g|450g))/.test(after)) return;
      let v = d.min;
      if (/^\s*(?:on |per |for |a |\(?)\s*(?:each|both|per|a|either) side|^\s*(?:each|per) side|^\s*a side/.test(after)) v *= 2;
      if (i && /\bor\b|\bthen check\b/.test(low.slice(ds[i - 1].end, d.at)) && !/\bthen\b/.test(low.slice(ds[i - 1].end, d.at))) { best = Math.max(best, v); return; }
      sum += best; best = v;
    });
    sum += best;
    wait += Math.min(sum, 7 * 1440) * meanwhile;
  }
  const active = 4 + nIng * 0.9 + Math.min(steps.length, 14) * 1.1;
  const t = active + wait;
  const r = t < 60 ? 5 : t < 180 ? 10 : t < 600 ? 30 : 60;
  return Math.max(5, Math.round(t / r) * r);
}

/* ---------------- step cleaning ---------------- */
const ABBR = /\b(?:approx|tbsp|tbs|tsp|oz|lb|lbs|min|mins|hr|hrs|approx|e\.g|i\.e|etc|no|vs|fl|pt|deg|mr|mrs|dr|st|temp|cm|in|c)\.$/i;
function sentences(s) {
  const raw = s.split(/(?<=[.!?][)"”’]?)\s+(?=[("“‘A-ZÀ-Ý0-9¼½¾])/);
  const out = [];
  for (const p of raw) {
    if (out.length && (ABBR.test(out[out.length - 1]) && !/^[A-Z][a-z]+ /.test(p))) out[out.length - 1] += ' ' + p;
    else out.push(p);
  }
  return out;
}
const LONG = 360, AIM = 210;
function splitLong(s) {
  if (s.length <= LONG) return [s];
  const sents = sentences(s);
  if (sents.length < 2) return [s];
  const n = Math.max(2, Math.round(s.length / AIM)), target = s.length / n;
  const out = []; let cur = '';
  for (const x of sents) {
    if (cur && cur.length + x.length / 2 > target) { out.push(cur); cur = x; } else cur = cur ? cur + ' ' + x : x;
  }
  if (cur) { if (out.length && cur.length < 45) out[out.length - 1] += ' ' + cur; else out.push(cur); }
  return out;
}
const JUNK_STEP = /^(?:did you (?:love|make|like|enjoy|try).*|(?:please )?(?:rate|share|pin|save) this.*|.*\blet us know\b.*|.*\b(?:subscribe|follow (?:me|us) on|leave a (?:comment|review|rating))\b.*|to see a video of.*|serves:?\s*\d.*|prep:?\s*\d+\s*min.*|.*\b\d+ calories, .*|this recipe has been provided.*|https?:\/\/\S+|www\.\S+|enjoy[.!]*|bon app[eé]tit[.!]*|video|watch .*video.*|advertisement|print|source:?.*|recipe (?:by|from|source|adapted).*|(?:calories|nutrition(?:al)?(?: facts| information)?|kcal|per serving)\b.*|share this.*|instructions?:?|directions?:?|method:?|preparation:?|steps:?|[\W\d_]+|undefined|null)$/i;
function finishSteps(list) {
  const out = []; let head = '';
  // "1 Preheat the oven", "2 Add the sugar": numbering without punctuation, only if it really counts up.
  const lead = list.map((s) => s.match(/^(\d{1,2})\s+(?=[A-Z])/)).filter(Boolean).map((m) => +m[1]);
  const counted = lead.length >= 3 && lead.every((n, i) => !i || n === lead[i - 1] + 1);
  for (let s of list) {
    if (counted) s = s.replace(/^\d{1,2}\s+(?=[A-Z])/, '');
    s = unmd(s).replace(/^[.,;]\s+/, '');
    s = squash(s.replace(/[▢☐□■◻◼●•·▪▫◦‣►▶✓✔★☆\u0000-\u001f\u007f-\u009f]+/g, ' '));
    s = s.replace(/^(?:step|stage)\s*\d+\s*[:.)\-–]*\s*/i, '').replace(/^\(?\d{1,2}\s*(?:[.)\]:]|-(?=\s))\s*(?![\d])/, '').replace(/^[-–—*>#]+\s*/, '').trim();
    if (!s || JUNK_STEP.test(s)) continue;
    s = s.replace(/\s+([,.;:!?])(?=\s|$)/g, '$1').replace(/([a-z]{2})([.!?])(?=[A-Z][a-z])/g, '$1$2 ').replace(/,(?=[A-Za-z]{2})/g, ', ').replace(/(?<=\d)\s*º\s*(?=[CF]\b)/g, '°').replace(/\.{2}(?!\.)/g, '.');
    const isHead = s.length < 60 && (/:$/.test(s) || (/^[^a-z]+$/.test(s) && /[A-Z]{3}/.test(s) && !/[.!]$/.test(s)));
    if (isHead) { const h = s.replace(/:$/, ''); head = /^[^a-z]+$/.test(h) ? cap(h.toLowerCase()) : h; continue; }
    const letters = s.replace(/[^A-Za-z]/g, '');
    if (letters.length > 30 && letters === letters.toUpperCase()) s = s.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
    s = cap(s);
    if (head) { if (!s.toLowerCase().startsWith(head.toLowerCase())) s = `${cap(head)}: ${s}`; head = ''; }
    out.push(...splitLong(s));
  }
  // Glue fragments too short to stand alone onto the previous step.
  const res = [];
  for (const s of out) {
    if (res.length && s.length < 18 && res[res.length - 1].length < 300) res[res.length - 1] = res[res.length - 1].replace(/([^.!?:;,)])$/, '$1.') + ' ' + s;
    else res.push(s);
  }
  // A method given as one lump reads better as a few steps.
  if (res.length <= 2 && res.join(' ').length > 170) {
    const short = res.flatMap((s) => { const a = []; for (const x of sentences(s)) { if (a.length && a[a.length - 1].length + x.length < 110) a[a.length - 1] += ' ' + x; else a.push(x); } return a; });
    res.splice(0, res.length, ...short);
  }
  return res.map((s) => squash(s)).filter((s, i, a) => s !== a[i - 1]);
}

// Some MealDB methods start by repeating the ingredient list, or carry bare section titles.
const ING_LINE = new RegExp(`^(?:${NUMRE})\\s*(?:${UNITRE})?\\b\\.?[^.!]{2,90}$|^[A-Z][a-z]+(?: and [a-z]+)? (?:to taste|for serving)$`, 'i');
function dropIngredientBlock(lines) {
  const marker = lines.findIndex((l) => /^(?:instructions?|directions?|method|steps)\s*:?$/i.test(l));
  if (marker > 1 && lines.slice(0, marker).filter((l) => ING_LINE.test(l)).length >= 2) return lines.slice(marker + 1);
  const like = lines.filter((l) => ING_LINE.test(l) && !/^\d{1,2}[.)]?\s+[A-Z][a-z]+ (?:the|a|in|with|to)\b/.test(l));
  if (like.length < 3) return lines;
  return lines.filter((l) => !like.includes(l) && !/^ingredients?:?$/i.test(l));
}
function markHeadings(lines) {
  const ended = lines.filter((l) => /[.!?:)]$/.test(l)).length;
  const tidy = ended >= lines.length * 0.5;
  return lines.map((l, i) => {
    const bare = l.replace(/^(?:step\s*)?\d{0,2}\s*[.):-]?\s*/i, '');
    const title = bare.split(/\s+/).filter((w) => w.length > 3).every((w) => /^[A-Z&(]/.test(w));
    const next = lines[i + 1] || '';
    return l.length < 48 && !/[.!?:,]$/.test(l) && next.length > 35 && bare.split(/\s+/).length <= 7 && ((title && (tidy || bare.split(/\s+/).length >= 3)) || /\binstructions$|^(?:for|making|to make) the /i.test(bare)) ? `${bare}:` : l;
  });
}

/* ---------------- MealDB ---------------- */
const PROPER = /\b(?:worcestershire|parmesan|thai|english|greek|italian|mexican|chinese|japanese|jamaican|dijon|gruy[eè]re|cheddar|monterey|jack|gouda|brie|swiss|stilton|jersey|royal|sichuan|shaoxing|scotch|bramley|braeburn|charlotte|kampot|jerusalem|turkish|polish|german|cuban|dutch|kaffir|makrut|parma|serrano|savoy|iceberg|medjool|tabasco|grand marnier|oreo|maria|mars|guinness|christmas|colby|emmentaler|stilton|panang|massaman|madras|danish|feta|aleppo|spanish|french|lizano|goya|v[aä]sterbottensost|ib[eé]rico|cajun)\b/gi;
const lowName = (s) => s.toLowerCase().replace(PROPER, (w) => (w === 'feta' ? w : w.replace(/(^|\s)\S/g, (c) => c.toUpperCase()))).replace(/\btobasco\b/gi, 'Tabasco').replace(/\btomatos\b/g, 'tomatoes').replace(/\bchallots\b/g, 'shallots').replace(/\bcrab meay\b/g, 'crab meat').replace(/\bmillk\b/g, 'milk').replace(/\bcardomom\b/g, 'cardamom').replace(/\bhazlenuts\b/g, 'hazelnuts').replace(/\bzuchini\b/g, 'zucchini').replace(/\begg plants\b/g, 'eggplants').replace(/\bskirty steak\b/g, 'skirt steak');
function mealIngredient(nameRaw, measRaw) {
  const name = lowName(squash(clean(nameRaw)));
  let meas = squash(clean(measRaw)).replace(/^[-–•,.\s]+/, '').replace(/\s*[,;]$/, '');
  if (/^(?:null|undefined|-+)$/i.test(meas)) meas = '';
  let text;
  const nt = toks(name), mt = toks(meas);
  const dup = nt.length && nt.every((w) => mt.includes(w)); // measure already says the ingredient
  const unitOnly = new RegExp(`^(?:a\\s+|an\\s+)?(?:(?:good|large|small|big|generous)\\s+)?(?:${UNITRE})(?:\\s+of)?$`, 'i');
  if (!meas) text = cap(name);
  else if (dup && /\d|^(?:a|juice|zest|pinch)/i.test(meas)) text = cap(meas);
  else if (/^(?:juice|zest|grated zest|finely grated zest|rind)\b.*(?:of|\d)/i.test(meas)) text = cap(`${/\bof\b/i.test(meas) ? meas : meas.replace(/^(\D+?)\s*(\d)/, '$1 of $2')} ${name}`);
  else if (new RegExp(`^(?:${NUMRE})`).test(meas) || /^(?:~|about|approx)/i.test(meas)) {
    const i = meas.search(/,(?!\d)/);
    text = i > 0 ? `${meas.slice(0, i).trim()} ${name}, ${meas.slice(i + 1).trim().toLowerCase()}` : `${meas} ${name}`;
    const tail = text.match(new RegExp(`^(${NUMRE}\\s*(?:${UNITRE})?)\\s+(to taste|to serve|to garnish|for garnish|garnish|for frying|for dusting|topping)\\s+${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
    if (tail) text = `${tail[1]} ${name}, ${tail[2].toLowerCase()}`;
  } else if (unitOnly.test(meas)) text = `${cap(meas.toLowerCase().replace(/\s+of$/, ''))} of ${name}`;
  else if (/^(?:a |an |one |two |three |half |some |few |handful|pinch|dash|splash|bunch|sprig|knob|drizzle|large handful|small )/i.test(meas) && !/to serve|garnish|taste/i.test(meas)) text = `${cap(meas.toLowerCase())} ${name}`;
  else text = `${cap(name)}, ${meas.toLowerCase()}`;
  return squash(text.replace(/\s+,/g, ',').replace(/(\d)\s*(Tbs?p?|Tsp|TBSP|TSP|Tblsp|Cups?|Oz|Lb|G|Kg|KG|ML|Ml)\b/g, (m, d, u) => `${d} ${u.toLowerCase()}`));
}

function readMealdb() {
  const out = new Map(), dropped = [];
  for (const l of 'abcdefghijklmnopqrstuvwxyz') {
    const f = path.join(RAW, 'mealdb', `${l}.json`);
    if (!fs.existsSync(f)) continue;
    for (const m of JSON.parse(fs.readFileSync(f, 'utf8')).meals || []) {
      if (out.has(m.idMeal)) continue;
      const ings = [];
      for (let i = 1; i <= 20; i++) {
        const n = (m['strIngredient' + i] || '').trim();
        if (n) ings.push({ line: mealIngredient(n, m['strMeasure' + i] || ''), canonName: clean(n), group: '' });
      }
      const body = clean(m.strInstructions).replace(/\r\n?/g, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
      let lines = body.split('\n').map((s) => s.trim()).filter(Boolean);
      if (lines.length < 3) lines = lines.flatMap((s) => s.split(/\s+(?=(?:\d{1,2}[.)]|step \d+[:.]?)\s+[A-Z])/i));
      // "1" alone on a line is just numbering; a line broken mid-sentence is glued back.
      const merged = [];
      for (const s of lines) {
        const prev = merged[merged.length - 1];
        if (prev && /[a-z,]$/.test(prev) && /^[a-z]/.test(s) && prev.length > 30) merged[merged.length - 1] += ' ' + s; else merged.push(s);
      }
      const steps = finishSteps(dropIngredientBlock(markHeadings(merged)));
      if (!ings.length || !steps.length) { dropped.push(`mdb-${m.idMeal} ${m.strMeal}`); continue; }
      out.set(m.idMeal, {
        id: `mdb-${m.idMeal}`, title: squash(clean(m.strMeal)), source: 'mealdb', sourceUrl: httpUrl(m.strSource), author: null,
        image: httpUrl(m.strMealThumb), video: httpUrl(m.strYoutube), intro: '', steps, rawIngs: ings,
        prepMin: null, cookMin: null, servings: +(body.match(/\b(?:serves|servings?|to serve):?\s*(\d{1,2})(?=\s*(?:-|–|\(|:|$|\n))/im)?.[1] || 0) || null,
        hints: { category: m.strCategory || '', area: m.strArea || '', country: m.strCountry || '', tags: (m.strTags || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean) },
      });
    }
  }
  // MealDB rarely states servings; take it only when the method says so outright.
  for (const r of out.values()) {
    if (r.servings) continue;
    const m = r.steps.join(' ').match(/\b(?:serves|makes enough for|enough for|serving)\s+(\d{1,2})(?:\s*(?:-|–|to)\s*(\d{1,2}))?(?:\s+(?:people|persons|guests))?\b(?!\s*(?:min|hour|tbsp|tsp|g\b|ml|cup))/i);
    if (m && +m[1] > 0 && +m[1] <= 24) r.servings = +m[1];
  }
  return { list: [...out.values()], dropped };
}

/* ---------------- Markdown recipes ---------------- */
const unmd = (s) => squash(clean(s)
  .replace(/<!--.*?-->/g, '').replace(/\{\{[<%].*?[%>]\}\}/g, '')
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/!\[[^\]]*\]\[[^\]]*\]/g, '')
  .replace(/\[([^\]]+)\]\((?:[^()]|\([^)]*\))*\)/g, '$1').replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1').replace(/\[\^?\d+\]/g, '')
  .replace(/<(https?:[^>]+)>/g, '$1').replace(/<\/?[a-z][^>]*>/gi, '')
  .replace(/(\*\*|__)(.+?)\1/g, '$2').replace(/(^|[\s(])[*_]([^*_]+)[*_](?=[\s).,;:!?]|$)/g, '$1$2')
  .replace(/`([^`]*)`/g, '$1').replace(/~~([^~]*)~~/g, '').replace(/\\([*_~#\[\]().+\-!])/g, '$1').replace(/\*\*/g, ''));

function frontmatter(src) {
  const m = src.replace(/^\ufeff/, '').match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  const fm = {};
  if (!m) return { fm, body: src };
  let last = null;
  for (const l of m[1].split('\n')) {
    const kv = l.match(/^(\w+)\s*:\s*(.*)$/);
    if (kv) { last = kv[1].toLowerCase(); fm[last] = kv[2].trim(); } else if (last && /^\s*-\s+/.test(l)) fm[last] = (fm[last] ? fm[last] + ',' : '') + l.replace(/^\s*-\s+/, '');
  }
  const un = (s) => (s || '').replace(/^["']|["']$/g, '').trim();
  return { fm: { title: un(fm.title), author: un(fm.author), tags: (fm.tags || '').replace(/[[\]'"]/g, '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean) }, body: src.slice(m[0].length) };
}

function parseMd(file, slug, authorsDir, pixDirs) {
  const { fm, body } = frontmatter(fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n'));
  if (!fm.title) return null;
  const R = { slug, title: squash(clean(fm.title)), tags: fm.tags, intro: '', ings: [], steps: [], prep: null, cook: null, total: null, servings: null, image: null };
  let section = 'intro', group = '', stepHead = '', lastItem = null;
  const intro = [], notes = [], rawSteps = [];
  let para = false;
  for (const line of body.replace(/<!--[\s\S]*?-->/g, '').replace(/```[^\n]*\n?/g, '').split('\n')) {
    const img = line.match(/!\[[^\]]*\]\(\s*<?([^)\s>]+)/) || line.match(/<img[^>]+src=["']([^"']+)/);
    if (img && !R.image) {
      const base = path.basename(img[1]);
      for (const d of pixDirs) if (/^[\w.\-]+\.(?:webp|jpe?g|png|gif)$/i.test(base) && fs.existsSync(path.join(d, base))) { R.image = path.join(d, base); break; }
    }
    const h = line.match(/^(#{1,6})\s*(.+?)\s*#*$/);
    if (h) {
      const t = unmd(h[2]).replace(/:$/, ''), low = t.toLowerCase();
      para = false; lastItem = null;
      if (h[1].length <= 2) {
        stepHead = ''; group = '';
        if (/^ingredients?\b|^spice blend/.test(low)) { section = 'ing'; if (/spice blend/.test(low)) group = t; }
        else if (/direction|instruction|^method|^prep(?:aration)?\b|^cooking|^frying|^steps/.test(low)) { section = 'steps'; if (!/^(?:directions?|instructions?|method|steps|preparation)$/.test(low)) stepHead = t.replace(/\s*directions?\s*/i, ' ').trim(); }
        else section = /note|tip|serv|consum|storage|season|remark|snoot/.test(low) ? 'notes' : 'skip';
      } else if (section === 'ing') {
        if (/^(?:note|a note)/.test(low)) section = 'skip'; else group = t.replace(/\s*ingredients?$/i, '').replace(/^(?:for )(?:the )?/i, (x) => x);
      } else if (section === 'steps') { if (/^notes?$/.test(low)) section = 'notes'; else stepHead = t; }
      else if (section === 'intro' && /^ingredient/.test(low)) section = 'ing';
      continue;
    }
    const li = line.match(/^(\s*)(?:[-*+]|\d{1,2}[.)])\s+(.*)$/);
    const txt = unmd(li ? li[2] : line);
    if (!txt) { if (!li) para = false; continue; }
    const tm = txt.match(/^\W*(prep(?:aration)?|cook(?:ing)?|bak(?:e|ing)|total|rest(?:ing)?|serving|servings|serves|yield|portions)\b[^:]*:\s*(.+)$/iu);
    if (tm && section !== 'steps' && section !== 'ing') {
      const k = tm[1].toLowerCase(), v = tm[2];
      if (/^prep/.test(k)) R.prep = statedTime(v); else if (/^(?:cook|bak)/.test(k)) R.cook = statedTime(v);
      else if (/^total/.test(k)) R.total = statedTime(v); else if (/^rest/.test(k)) R.rest = statedTime(v);
      else { const n = v.match(/(\d+)(?:\s*(?:-|–|~|to)\s*(\d+))?/); if (n && +n[1] <= 60 && !/^\D*\d+\s*(?:g|ml|l|cm|kg|oz|lb|liters?|litres?|cups?|gallons?|quarts?|inch)\b/i.test(v)) R.servings = +n[1] || null; R.yieldText = v; }
      continue;
    }
    if (/^\W*[⏲🍳🍽]/u.test(txt)) continue;
    if (section === 'ing') {
      if (li) {
        if (/:$/.test(txt) && !/\d/.test(txt)) { group = txt.replace(/:$/, ''); lastItem = null; continue; }
        if (lastItem && !/^[\d½¼¾⅓⅔]/.test(txt) && /^(?:i've|i |if |most |you |consider|make sure)|\b(?:should be|should do|you can|doesn't|don't have)\b/i.test(txt)) { lastItem.line += ` (${txt.replace(/[.]$/, '')})`; continue; }
        R.ings.push({ line: txt, group }); lastItem = R.ings[R.ings.length - 1];
      } else if (lastItem && /^\s{2,}/.test(line)) lastItem.line += ' ' + txt;
      else if (txt.length < 60 && (/:$/.test(txt) || (txt.length < 30 && !/[\d.()]|feel free/.test(txt)))) group = /^(?:main )?ingredients$/i.test(txt) ? '' : txt.replace(/:$/, '').replace(/^(.{0,12}ingredients .* for .*|.*following.*)$/i, '');
      else notes.push(txt);
    } else if (section === 'steps') {
      const nested = li && li[1].length >= 2 && rawSteps.length;
      if (li && !nested) { rawSteps.push((stepHead ? `${stepHead}: ` : '') + txt); stepHead = ''; para = true; }
      else if (nested) rawSteps[rawSteps.length - 1] = rawSteps[rawSteps.length - 1].replace(/([^.!?:;,)])$/, '$1.') + ' ' + txt;
      else if (para || (/^\s{2,}/.test(line) && rawSteps.length)) rawSteps[rawSteps.length - 1] += ' ' + txt;
      else { rawSteps.push((stepHead ? `${stepHead}: ` : '') + txt); stepHead = ''; para = true; }
    } else if (section === 'intro') { if (para && !li) intro[intro.length - 1] += ' ' + txt; else { intro.push(txt); para = true; } }
    else if (section === 'notes') notes.push(txt);
  }
  const join = (a) => a.map((s) => s.replace(/([^.!?:;,)…])$/, '$1.')).join(' ');
  R.intro = join(intro.filter((s) => !/^https?:/.test(s)));
  if (R.intro.length > 700) { const k = sentences(R.intro); let t = ''; for (const s of k) { if (t.length + s.length > 600) break; t += (t ? ' ' : '') + s; } R.intro = t; }
  const n = join(notes);
  if (n && n.length <= 500) R.intro = squash(`${R.intro}${R.intro ? ' ' : ''}Note: ${n}`);
  R.steps = finishSteps(markHeadings(rawSteps));
  if (fm.author) {
    const af = path.join(authorsDir, `${fm.author}.json`);
    let name = null;
    if (/^[\w.-]+$/.test(fm.author) && fs.existsSync(af)) { try { name = JSON.parse(fs.readFileSync(af, 'utf8')).name; } catch { /* keep slug */ } }
    R.author = squash(clean(name || fm.author.replace(/-/g, ' ').replace(/(^|\s)\S/g, (c) => c.toUpperCase())));
  }
  return R;
}

function readMarkdown() {
  const src = [
    { name: 'pd', dir: path.join(RAW, 'pd/repo'), url: (s) => `https://publicdomainrecipes.com/${s}/` },
    { name: 'based', dir: path.join(RAW, 'based/repo'), url: (s) => `https://based.cooking/${s}/` },
  ].filter((s) => fs.existsSync(path.join(s.dir, 'content')));
  const pix = src.map((s) => path.join(s.dir, 'static/pix'));
  const seen = new Map(), dropped = [];
  const norm = (s) => deaccent(s.toLowerCase()).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').sort().join(' ');
  const quality = (r) => r.ings.length + r.steps.length + (r.image ? 5 : 0) + (r.prep ? 1 : 0) + (r.cook ? 1 : 0) + (r.servings ? 1 : 0) + (r.intro ? 1 : 0);
  for (const s of src) for (const f of fs.readdirSync(path.join(s.dir, 'content')).sort()) {
    if (f.startsWith('_') || /^(?:index|about)\b/i.test(f)) continue;
    const file = path.join(s.dir, 'content', f);
    if (!fs.statSync(file).isFile()) continue;
    const slug = deaccent(f.replace(/\.md$/i, '').toLowerCase()).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const r = parseMd(file, slug, path.join(s.dir, 'data/authors'), s.name === 'pd' ? pix : [...pix].reverse());
    if (!r || !r.ings.length || !r.steps.length) { dropped.push(`${s.name}/${f} (${!r ? 'no title' : !r.ings.length ? 'no ingredients' : 'no steps'})`); continue; }
    r.url = s.url(f.replace(/\.md$/i, ''));
    r.src = s.name;
    const key = [...seen.keys()].find((k) => seen.get(k).slug === slug || seen.get(k).norm === norm(r.title));
    r.norm = norm(r.title);
    if (!key) seen.set(slug, r);
    else if (s.name !== seen.get(key).src && quality(r) > quality(seen.get(key)) + 2) { r.slug = seen.get(key).slug; seen.set(key, r); }
  }
  const list = [...seen.values()].map((r) => ({
    id: `pd-${r.slug}`, title: r.title, source: 'public-domain', sourceUrl: httpUrl(r.url), author: r.author || null,
    imageFile: r.image, image: null, video: null, intro: r.intro, steps: r.steps, rawIngs: r.ings,
    prepMin: r.prep, cookMin: r.cook, statedTotal: r.total, rest: r.rest || null, servings: r.servings, hints: { category: '', area: '', country: '', tags: r.tags },
  }));
  return { list, dropped };
}

/* ---------------- diets ---------------- */
// Words that rule out a diet anywhere in the title or ingredients, independent of the table, so a
// gap in the table cannot produce a false claim.
const DANGER = {
  M: /\b(?:meat|meaty|chicken|beef|pork|bacon|ham|lamb|mutton|veal|turkey|duck|goose|sausage|chorizo|steak|mince|liver|kidney|rabbit|venison|goat(?!'?s? ?(?:cheese|milk))|lard|suet|dripping|gelatin[e]?|bone|stock(?! ?pot)|broth|bouillon|prosciutto|pancetta|salami|pepperoni|oxtail|tallow|trotter|brisket|rib|ribs|carcass|giblets|hot ?dogs?|burger|marrowbone|foie|pate)s?\b/,
  F: /\b(?:fish|anchov\w+|salmon|tuna|cod|shrimps?|prawns?|crabs?|lobsters?|clams?|mussels?|oysters?|squid|octopus|worcester\w*|sardines?|mackerel|herrings?|trout|seafood|scallops?|caviar|dashi|bonito|shellfish|haddock|eels?|roe|caesar|surimi|snails?|conchs?)\b/,
  D: /\b(?:milks?|milky|butter(?:ed|y|milk|s)?|creams?|creamy|creme|cheeses?|cheesy|bechamel|yogh?urts?|ghee|whey|curds?|quark|custard|feta|mozzarella|parmesan|ricotta|cheddar|mascarpone|paneer|halloumi|kefir|labneh|brie|gruyere|caramel|dulce|margarine|chocolate|bechamel|alfredo|pate|pesto|half ?(?:and|&) ?half)\b/,
  E: /\b(?:eggs?|yolks?|mayo\w*|aioli|meringues?|hollandaise|omelet\w*|custard|quiche|frittata)\b/,
  H: /\bhoney\w*\b/,
  W: /\b(?:flour(?:ed|s|ing)?|wheat\w*|bread(?:s|ed|ing)?|battered|bread ?crumbs?|toast|pasta|spaghetti|macaroni|lasagn[ae]|noodles?|couscous|bulgh?[ua]r|barley|rye|oats?|oatmeal|semolina|soy|soya sauce|beer|ale|stout|lager|malt|panko|crackers?|pretzels?|pastry|dough|crust|pie|cake|cookies?|biscuits?|buns?|tortillas?|pita|pitta|naan|baguette|ciabatta|wraps?|filo|phyllo|seitan|roux|crumbs?|croutons?|sandwich|pizza|burger|dumplings?|stock|broth|bouillon|gravy|muffins?|brownies?|waffles?|pancakes?|batter|bagels?|scones?|gnocchi|spelt|durum)\b/,
  N: /\b(?:nuts?|almonds?|walnuts?|pecans?|peanuts?|cashews?|hazelnuts?|pistachios?|macadamias?|marzipan|praline|nutella|pesto|satay|coconuts?|chestnuts?|frangipane|amaretto|amaretti|nougat|brazil nuts?|pine ?nuts?|pinenuts?|groundnuts?)\b/,
};
// Plant foods whose names contain an animal, dairy or grain word.
const SAFE_PHRASES = [
  [/\b(?:coconut|soya?|almond|oat|rice|plant(?:[- ]based)?|vegetable|nut|cashew)[- ](?:milk|cream|yogh?urt)s?\b/g, 'D'], [/\bcream of coconut\b/g, 'D'], [/\bcreamed corn\b/g, 'D'],
  [/\b(?:peanut|almond|cashew|nut|cocoa|cacao|shea|apple|vegan|plant|dairy[- ]free)[- ]butter\b/g, 'D'], [/\bbutter ?(?:beans?|nut)\b/g, 'D'], [/\bbutternut\b/g, 'DN'], [/\bcream of tartar\b/g, 'D'], [/\bbutter lettuce\b/g, 'D'],
  [/\bwater chestnuts?\b/g, 'N'], [/\bchestnut mushrooms?\b/g, 'N'], [/\bdough ?nuts?\b/g, 'N'], [/\bnutmeg\b/g, 'N'], [/\b(?:tiger|king|button|oyster) mushrooms?\b/g, 'F'],
  [/\begg ?plants?\b/g, 'E'], [/\b(?:rice|corn|chickpea|gram|almond|coconut|tapioca|potato|cassava|maize|buckwheat|garbanzo(?: bean)?|chick pea) flours?\b/g, 'W'], [/\bflour,? (?:rice|corn|almond)\b/g, 'W'],
  [/\b(?:rice|glass|cellophane|mung bean)(?: stick| vermicelli)? noodles?\b/g, 'W'], [/\bvegetable (?:stock|broth|bouillon)(?: cubes?)?\b/g, 'MF'], [/\bmushroom (?:stock|broth)\b/g, 'MF'], [/\bbeef(?:steak)? tomato(?:es)?\b/g, 'M'], [/\bfish mint\b/g, 'F'], [/\bcelery ribs?\b|\bribs? (?:of )?celery\b|\bribs?\b(?=[^.]{0,20}celery)/g, 'M'], [/\bginger ale\b/g, 'W'], [/\bkidney beans?\b/g, 'M'],
];
function dangers(text) {
  let found = '';
  const base = deaccent(text.toLowerCase()).replace(/[’`]/g, "'");
  for (const [f, re] of Object.entries(DANGER)) {
    let t = base;
    for (const [p, skip] of SAFE_PHRASES) if (skip.includes(f)) t = t.replace(p, ' ');
    if (re.test(t)) found += f;
  }
  return found;
}
function dietsOf(r) {
  const flags = new Set();
  for (const i of r.rawIngs) {
    if (i.unknown) flags.add('X');
    for (const f of i.flags) flags.add(f);
  }
  for (const f of dangers([r.title, ...r.rawIngs.map((i) => `${i.line} ; ${i.group || ''}`), ...r.hints.tags].join(' . '))) flags.add(f);
  // Ingredients that only show up in the method ("top with cheese", "dust with flour").
  const method = r.steps.join(' . ') + ' . ' + r.intro;
  for (const f of dangers(method)) flags.add(f.toUpperCase());
  for (const h of scan(method).hits) for (const f of ING.get(h.key).flags) if (f !== 'X') flags.add(f);
  if (/\b(?:any|your|favou?rite) (?:toppings?|fillings?|sauces?|sides?|meats?|proteins?|choice)\b|\bof (?:your )?choice\b|\byour (?:favou?rite|preferred)\b/i.test([r.title, ...r.rawIngs.map((i) => i.line)].join(' . '))) flags.add('X');
  const has = (s) => [...s].some((c) => flags.has(c));
  const d = [];
  const unknown = flags.has('X');
  if (!unknown && !has('MFGR')) d.push('vegetarian');
  if (!unknown && !has('MFGRDEHV')) d.push('vegan');
  if (!unknown && !has('W')) d.push('gluten-free');
  if (!unknown && !has('D')) d.push('dairy-free');
  if (!unknown && !has('N')) d.push('nut-free');
  return d;
}

/* ---------------- assemble ---------------- */
const meal = readMealdb(), md = readMarkdown();
let all = [...meal.list, ...md.list].filter((r) => !OVERRIDES[r.id]?.drop);
// Same dish entered twice in MealDB: identical title and ingredient list.
const dupKey = new Set();
all = all.filter((r) => {
  const k = r.title.toLowerCase() + '|' + r.rawIngs.map((i) => (i.canonName || i.line).toLowerCase()).sort().join(',');
  if (dupKey.has(k)) return false; dupKey.add(k); return true;
});

const unmatched = {}, unknownWords = {}, sampleUnknown = {};
const lineLog = [];
let nLines = 0, nMatched = 0;
for (const r of all) {
  r.rawIngs = r.rawIngs.filter((i) => !NOT_INGREDIENT.test(i.line.replace(/\(.*?\)/g, '').trim()));
  r.ingredients = r.rawIngs.map((i) => {
    const line = cap(i.line).replace(/([a-z)])\.$/, '$1');
    const p = parseAmount(line);
    const forKey = i.canonName || p.name;
    const key = pickKey(forKey, p.unit, p.amount) || (i.canonName ? null : pickKey(line, '', null));
    const s = scan(line);
    i.segHits = scan((i.canonName || p.name).replace(/\([^)]*\)/g, ' ').split(/[,;:(]/)[0]).hits;
    nLines++;
    if (key) nMatched++; else unmatched[forKey.toLowerCase()] = (unmatched[forKey.toLowerCase()] || 0) + 1;
    i.unknown = !key || s.unknown.length > 0;
    for (const w of s.unknown) { unknownWords[w] = (unknownWords[w] || 0) + 1; sampleUnknown[w] ??= line; }
    i.flags = s.hits.map((h) => ING.get(h.key).flags).join('') + (key ? ING.get(key).flags : '');
    if (REPORT) lineLog.push([forKey, key, i.segHits.length, s.unknown.join(' ')]);
    return { text: line, key, amount: p.amount, unit: p.unit, name: p.name, group: cap(i.group || '') };
  });
  // MealDB writes "mincemeat" for minced meat in savoury dishes.
  if (r.ingredients.some((i) => i.key === 'garlic' || i.key === 'onion')) for (const i of r.ingredients) if (i.key === 'mincemeat') i.key = 'ground-beef';
  r.diets = dietsOf(r);
}
all = all.filter((r) => r.ingredients.length);

const IMG = path.join(ROOT, 'images/recipes');
fs.mkdirSync(IMG, { recursive: true });
let imgBytes = 0, imgCount = 0;
const keepImg = new Set();

const recipes = [];
for (const r of all) {
  if (r.imageFile) {
    const buf = fs.readFileSync(r.imageFile), ext = path.extname(r.imageFile).toLowerCase();
    const ok = (buf.toString('latin1', 8, 12) === 'WEBP') || (buf[0] === 0xff && buf[1] === 0xd8) || (buf[0] === 0x89 && buf[1] === 0x50) || buf.toString('latin1', 0, 3) === 'GIF';
    if (ok && buf.length < 900000) {
      const name = `${r.id.slice(3)}${ext}`;
      const dest = path.join(IMG, name);
      keepImg.add(name);
      if (!fs.existsSync(dest) || !fs.readFileSync(dest).equals(buf)) fs.writeFileSync(dest, buf);
      r.image = `images/recipes/${name}`; imgBytes += buf.length; imgCount++;
    }
  }
  const est = estimate(r.steps, r.ingredients.length);
  let totalMin, timeEstimated = true;
  if (r.statedTotal) { totalMin = r.statedTotal; timeEstimated = false; }
  else if (r.cookMin != null && r.prepMin != null) { totalMin = r.prepMin + r.cookMin + (r.rest || 0); timeEstimated = false; }
  else if (r.cookMin != null || r.prepMin != null) totalMin = Math.max((r.cookMin || 0) + (r.prepMin || 0) + 5, est);
  else totalMin = est;
  const o = {
    id: r.id, title: r.title, source: r.source, sourceUrl: r.sourceUrl, author: r.author, image: r.image, video: r.video, intro: r.intro,
    cuisine: cuisineOf(r), type: '', feels: [], diets: r.diets, prepMin: r.prepMin ?? null, cookMin: r.cookMin ?? null, totalMin, timeEstimated,
    servings: r.servings ?? null, difficulty: 1, ingredients: r.ingredients, steps: r.steps, icon: '',
  };
  Object.assign(o, classify(o, r.hints, ING));
  recipes.push(o);
}
recipes.sort((a, b) => a.title.localeCompare(b.title, 'en') || (a.id < b.id ? -1 : 1));

for (const f of fs.readdirSync(IMG)) if (!keepImg.has(f)) fs.rmSync(path.join(IMG, f), { force: true, maxRetries: 5, retryDelay: 100 });

const count = {};
for (const r of recipes) for (const k of new Set(r.ingredients.map((i) => i.key).filter(Boolean))) count[k] = (count[k] || 0) + 1;
const ingredients = [...ING.values()].filter((i) => count[i.key]).map((i) => ({ key: i.key, label: i.label, category: i.category, count: count[i.key], icon: i.icon }))
  .sort((a, b) => b.count - a.count || (a.key < b.key ? -1 : 1));

const outFile = path.join(ROOT, 'js/data/recipes.js');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
const safe = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
fs.writeFileSync(outFile, `// Generated by tools/build-data.mjs. Do not edit by hand. Sources and licences: CREDITS.md\nwindow.CB = window.CB || {};\nCB.DATA = {"version":1,"recipes":[\n${recipes.map(safe).join(',\n')}\n],"ingredients":[\n${ingredients.map(safe).join(',\n')}\n]};\n`);

const tally = (f) => { const o = {}; for (const r of recipes) for (const v of [].concat(f(r))) o[v] = (o[v] || 0) + 1; return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1])); };
console.log(JSON.stringify({
  recipes: recipes.length, source: tally((r) => r.source), type: tally((r) => r.type), feels: tally((r) => r.feels), diets: tally((r) => r.diets), difficulty: tally((r) => r.difficulty),
  icons: tally((r) => r.icon), cuisines: Object.keys(tally((r) => r.cuisine || 'none')).length, noCuisine: recipes.filter((r) => !r.cuisine).length,
  ingredientKeys: ingredients.length, usedOnce: ingredients.filter((i) => i.count === 1).length, linesMatched: `${nMatched}/${nLines} = ${((100 * nMatched) / nLines).toFixed(2)}%`,
  images: `${imgCount} files, ${(imgBytes / 1e6).toFixed(1)} MB`, dataFile: `${(fs.statSync(outFile).size / 1e6).toFixed(2)} MB`, dropped: [...meal.dropped, ...md.dropped],
}, null, 1).replace(/\n\s{2,}/g, ' '));
if (REPORT) {
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  fs.writeFileSync(REPORT, JSON.stringify({ unmatched: top(unmatched), lineLog, unknownWords: top(unknownWords).map(([w, n]) => [w, n, sampleUnknown[w]]), usedOnce: ingredients.filter((i) => i.count === 1).map((i) => i.key) }, null, 1));
}
