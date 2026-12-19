/* CB.engine: search, facets, pantry matching, scaling, shopping lists, timers. No DOM. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';

  var TYPES = ['breakfast', 'main', 'soup', 'salad', 'side', 'pasta', 'bread', 'dessert', 'snack', 'drink', 'sauce'];
  var FEELS = ['cozy', 'fresh', 'spicy', 'indulgent', 'quick', 'hearty', 'sweet', 'light', 'comfort', 'fancy', 'adventurous', 'party'];
  var DIETS = ['vegetarian', 'vegan', 'gluten-free', 'dairy-free', 'nut-free'];
  var CATEGORIES = ['vegetable', 'fruit', 'meat', 'seafood', 'dairy', 'grain', 'pantry', 'spice', 'sweet', 'nut', 'drink', 'other'];

  // =====================================================================
  // Text helpers
  // =====================================================================
  function fold(s) {
    return String(s === null || s === undefined ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/ß/g, 'ss').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ı/g, 'i')
      .replace(/['’‘`]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  var STEMS = {
    loaves: 'loaf', leaves: 'leaf', halves: 'half', knives: 'knife', quiches: 'quiche', brioches: 'brioche',
    ceviches: 'ceviche', chilli: 'chili', chillies: 'chili', chilies: 'chili', chile: 'chili', chiles: 'chili', chillis: 'chili',
    yoghurt: 'yogurt', yoghurts: 'yogurt', doughnut: 'donut', doughnuts: 'donut', omelette: 'omelet', omelettes: 'omelet',
    barbeque: 'barbecue', bbq: 'barbecue', veggie: 'vegetarian', veggies: 'vegetable', veg: 'vegetable'
  };
  function stem(w) {
    if (Object.prototype.hasOwnProperty.call(STEMS, w)) return STEMS[w];
    if (w.length <= 3) return w;
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
    if (w.length > 4 && /ie$/.test(w)) return w.slice(0, -2) + 'y';
    if (/oes$/.test(w)) return w.slice(0, -2);
    if (/(ch|sh|x|ss|zz)es$/.test(w)) return w.slice(0, -2);
    if (/(ss|us|is)$/.test(w)) return w;
    return /s$/.test(w) ? w.slice(0, -1) : w;
  }
  function stemPhrase(s) { return fold(s).split(' ').filter(Boolean).map(stem).join(' '); }

  var STOP = new Set(('a an the and or of in on for to with recipe recipes dish dishes food foods meal meals some my me i ' +
    'want something make making').split(' '));

  // Optimal string alignment distance, giving up once it must exceed max.
  function distance(a, b, max) {
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    var prev2 = [], prev = [], cur, i, j;
    for (j = 0; j <= lb; j++) prev[j] = j;
    for (i = 1; i <= la; i++) {
      cur = [i];
      var best = i;
      for (j = 1; j <= lb; j++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        var v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v;
        if (v < best) best = v;
      }
      if (best > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[lb];
  }
  function typoBudget(len) { return len < 4 ? 0 : len < 8 ? 1 : 2; }

  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
    return h >>> 0;
  }

  var collator = typeof Intl !== 'undefined' && Intl.Collator ? new Intl.Collator('en', { sensitivity: 'base', numeric: true }) : null;
  function compareText(a, b) { return collator ? collator.compare(a, b) : a < b ? -1 : a > b ? 1 : 0; }

  // Words cooks use for the same thing. Each is matched against whatever keys the data really has.
  var SYNONYMS = [
    ['eggplant', 'aubergine', 'egg plant', 'brinjal'], ['zucchini', 'courgette'],
    ['green onion', 'scallion', 'spring onion', 'salad onion'], ['cilantro', 'coriander leaf', 'fresh coriander', 'coriander'],
    ['arugula', 'rocket'], ['bell pepper', 'capsicum', 'sweet pepper'], ['shrimp', 'prawn'],
    ['chickpea', 'garbanzo', 'garbanzo bean', 'chick pea'], ['ground beef', 'minced beef', 'beef mince', 'hamburger meat'],
    ['cornstarch', 'corn starch', 'cornflour', 'corn flour'], ['powdered sugar', 'icing sugar', 'confectioners sugar'],
    ['baking soda', 'bicarbonate of soda', 'bicarb'], ['beetroot', 'beet'], ['rutabaga', 'turnip', 'swede'],
    ['snow pea', 'mangetout'], ['fava bean', 'broad bean'], ['green bean', 'french bean', 'string bean', 'runner bean'],
    ['chili', 'chilli pepper', 'hot pepper', 'chili pepper'], ['ketchup', 'tomato ketchup', 'catsup'], ['molasses', 'treacle'],
    ['oat', 'oatmeal', 'rolled oat', 'porridge oat'], ['raisin', 'sultana'], ['tomato paste', 'tomato puree'],
    ['soy sauce', 'soya sauce', 'shoyu'], ['hazelnut', 'filbert'], ['potato', 'spud'], ['breadcrumb', 'bread crumb'], ['celeriac', 'celery root']
  ];
  // Particular kinds of the first word. They help autocomplete only: a search for spaghetti should not pull in penne.
  var KINDS = [
    ['pasta', 'spaghetti', 'penne', 'macaroni', 'linguine', 'fettuccine', 'rigatoni', 'farfalle'], ['beef', 'steak', 'ground beef', 'mince'],
    ['pork', 'ground pork', 'pork mince'], ['lamb', 'mutton'], ['sugar', 'caster sugar', 'granulated sugar', 'white sugar'],
    ['brown sugar', 'muscovado sugar', 'demerara sugar'], ['flour', 'plain flour', 'all purpose flour', 'self raising flour'],
    ['cream', 'heavy cream', 'double cream', 'whipping cream'], ['bell pepper', 'red pepper', 'green pepper', 'yellow pepper'],
    ['bacon', 'pancetta', 'lardon'], ['breadcrumb', 'panko'], ['yogurt', 'greek yogurt', 'curd'], ['parmesan', 'parmigiano reggiano', 'pecorino'],
    ['lettuce', 'salad leaf', 'romaine', 'iceberg']
  ];

  // =====================================================================
  // Index
  // =====================================================================
  // Field bits. A word's value in a recipe comes from the best field it appears in.
  var F = { title: 1, type: 2, ingredient: 4, cuisine: 8, tag: 16, intro: 32, step: 64 };
  var WEIGHTS = [[1, 100], [2, 60], [4, 30], [8, 25], [16, 22], [32, 10], [64, 6]];
  var KEY_SCORE = 50; // recipe really uses the ingredient (beats merely mentioning the word)
  var MASK_SCORE = new Float32Array(128);
  for (var mask_ = 1; mask_ < 128; mask_++) {
    var top_ = 0, rest_ = 0;
    WEIGHTS.forEach(function (f) { if (mask_ & f[0]) { if (top_) rest_ += f[1]; else top_ = f[1]; } });
    MASK_SCORE[mask_] = top_ + rest_ * 0.1;
  }

  // Picking (or leaving out) the general ingredient also covers these specific ones.
  var FAMILY = {
    beef: 'ground-beef corned-beef veal oxtail',
    pork: 'bacon ham sausage chorizo salami black-pudding',
    fish: 'salmon tuna trout mackerel sardine anchovy smoked-fish salt-cod',
    cheese: 'parmesan mozzarella cheddar feta gruyere ricotta mascarpone cream-cheese cottage-cheese goat-cheese blue-cheese brie paneer',
    onion: 'red-onion',
    shrimp: 'dried-shrimp',
    chocolate: 'chocolate-chips',
    milk: 'buttermilk evaporated-milk condensed-milk'
  };
  // Made from the ingredient: not a match when you want it, but left out when you avoid it.
  var MADE_FROM = {
    beef: 'beef-stock', chicken: 'chicken-stock', fish: 'fish-stock fish-sauce',
    peanut: 'peanut-butter peanut-oil mixed-nuts', coconut: 'coconut-milk coconut-oil',
    onion: 'green-onion onion-powder fried-onion',
    milk: 'cream sour-cream creme-fraiche yogurt custard ice-cream whey'
  };
  function widen(keys, map) {
    var out = new Set(keys);
    Object.keys(map).forEach(function (k) {
      if (ingByKey.has(k) && map[k].split(' ').some(function (c) { return keys.has(c); })) out.add(k);
    });
    return out;
  }

  var recipes, N, byId, ingredients, ingByKey, textCache;
  var meta;         // per recipe: {keys:Set, stemTitle, titleWords, fullTitle, cuisine, photo, shelf}
  var vocab;        // raw word -> entry {w, stem, idx:[], mask:[], df}; df ignores intro and steps
  var stemMap;      // stem -> [entry]
  var keyPostings, dietPostings, idf;
  var phraseKeys;   // stemmed phrase -> ingredient key
  var aliasList;    // [{text, key, learned}]
  var cuisineNames, typeNames, dietNames, feelNames;
  var ready = false;

  function reset() {
    recipes = []; N = 0; byId = new Map(); ingredients = []; ingByKey = new Map(); textCache = new Map();
    meta = []; vocab = new Map(); stemMap = new Map(); keyPostings = new Map(); dietPostings = new Map(); idf = new Map();
    phraseKeys = new Map(); aliasList = [];
    cuisineNames = []; typeNames = TYPES; dietNames = DIETS; feelNames = FEELS;
  }
  reset();

  function arr(v) { return Array.isArray(v) ? v : []; }
  function push(map, k, v) { var a = map.get(k); if (a) a.push(v); else map.set(k, [v]); }
  function union(base, extra) {
    var s = new Set(base);
    extra.forEach(function (x) { if (x) s.add(x); });
    return Array.from(s);
  }
  function ensure() { if (!ready && CB.DATA) init(CB.DATA); }

  function init(data) {
    data = data || {};
    reset();
    ready = true;

    arr(data.recipes).forEach(function (r) {
      if (r && typeof r.id === 'string' && r.id && !byId.has(r.id)) { byId.set(r.id, r); recipes.push(r); }
    });
    N = recipes.length;
    arr(data.ingredients).forEach(function (g) {
      if (g && typeof g.key === 'string' && g.key && !ingByKey.has(g.key)) { ingByKey.set(g.key, g); ingredients.push(g); }
    });
    ingredients.sort(function (a, b) { return (b.count || 0) - (a.count || 0); });

    var learned = new Map(), types = [], feels = [], diets = [], cuisines = [];
    recipes.forEach(function (r, i) {
      var words = new Map(), keys = new Set();
      function add(text, bit) {
        if (text) fold(text).split(' ').forEach(function (w) { if (w) words.set(w, (words.get(w) || 0) | bit); });
      }
      add(r.title, F.title); add(r.type, F.type); add(r.cuisine, F.cuisine); add(r.intro, F.intro);
      arr(r.feels).concat(arr(r.diets)).forEach(function (t) { add(t, F.tag); });
      arr(r.steps).forEach(function (s) { add(s, F.step); });
      arr(r.ingredients).forEach(function (g) {
        if (!g) return;
        add(g.name || g.text, F.ingredient);
        if (!g.key) return;
        keys.add(g.key);
        add(ingByKey.has(g.key) ? ingByKey.get(g.key).label : g.key, F.ingredient);
        var name = stemPhrase(g.name);
        if (name && name.split(' ').length <= 3) {
          if (!learned.has(name)) learned.set(name, new Map());
          learned.get(name).set(g.key, (learned.get(name).get(g.key) || 0) + 1);
        }
      });
      words.forEach(function (mask, w) {
        var e = vocab.get(w);
        if (!e) { e = { w: w, stem: stem(w), idx: [], mask: [], df: 0 }; vocab.set(w, e); push(stemMap, e.stem, e); }
        e.idx.push(i); e.mask.push(mask);
        if (mask & ~(F.step | F.intro)) e.df++;
      });
      keys.forEach(function (k) { push(keyPostings, k, i); });
      arr(r.diets).forEach(function (d) { push(dietPostings, d, i); diets.push(d); });
      arr(r.feels).forEach(function (f) { feels.push(f); });
      types.push(r.type); cuisines.push(r.cuisine);

      var st = stemPhrase(r.title), found = widen(keys, FAMILY);
      meta.push({
        keys: keys, found: found, avoid: widen(found, MADE_FROM), stemTitle: st, titleWords: st.split(' ').filter(function (w) { return !STOP.has(w); }),
        fullTitle: fold(r.title), cuisine: fold(r.cuisine), photo: !!r.image, shelf: hash(r.id)
      });
    });
    // Counts shown beside an ingredient should match what picking it finds.
    var found = new Map();
    meta.forEach(function (m) { m.found.forEach(function (k) { found.set(k, (found.get(k) || 0) + 1); }); });
    ingredients.forEach(function (g) { if (found.has(g.key)) g.count = found.get(g.key); });
    ingredients.sort(function (a, b) { return (b.count || 0) - (a.count || 0); });
    typeNames = union(TYPES, types); feelNames = union(FEELS, feels); dietNames = union(DIETS, diets);
    cuisineNames = union([], cuisines).sort(compareText);
    keyPostings.forEach(function (p, k) { idf.set(k, Math.log(1 + N / p.length)); });

    // Phrases that name an ingredient: its label, its key, common synonyms, then names seen in the data.
    ingredients.forEach(function (g) {
      [g.label, g.key].forEach(function (p) { p = stemPhrase(p); if (p && !phraseKeys.has(p)) phraseKeys.set(p, g.key); });
    });
    [[SYNONYMS, true], [KINDS, false]].forEach(function (set) {
      set[0].forEach(function (group) {
        var stems = group.map(stemPhrase), known = set[1] ? stems.filter(function (s) { return phraseKeys.has(s); })[0] : stems[0];
        if (!phraseKeys.has(known)) return;
        var key = phraseKeys.get(known);
        stems.forEach(function (s) {
          if (phraseKeys.has(s)) return;
          if (set[1]) phraseKeys.set(s, key);
          aliasList.push({ text: s, key: key, learned: false });
        });
      });
    });
    learned.forEach(function (m, name) {
      if (phraseKeys.has(name) || m.size !== 1) return;
      m.forEach(function (n, key) { if (n >= 2 && ingByKey.has(key)) aliasList.push({ text: name, key: key, learned: true }); });
    });
    return CB.engine;
  }

  // =====================================================================
  // Text scoring
  // =====================================================================
  function addEntry(out, e, quality, dropMask) {
    for (var i = 0; i < e.idx.length; i++) {
      var s = MASK_SCORE[e.mask[i] & ~dropMask] * quality;
      if (s > out[e.idx[i]]) out[e.idx[i]] = s;
    }
  }
  function strongCount(word) {
    return (stemMap.get(stem(word)) || []).reduce(function (n, e) { return n + e.df; }, 0);
  }

  // Exact and plural forms first. Only when those are rare does it reach for prefixes, then typos.
  function wordScores(tok) {
    var out = new Float32Array(N), st = stem(tok), weak = F.step | F.intro, found = strongCount(tok);
    (stemMap.get(st) || []).forEach(function (e) { addEntry(out, e, e.w === tok ? 1 : 0.98, 0); });
    if (found >= 3) return out;
    vocab.forEach(function (e) {
      if (!e.df || e.stem === st || e.w.length <= tok.length || e.w.lastIndexOf(tok, 0) !== 0) return;
      found += e.df;
      addEntry(out, e, 0.8, tok.length < 2 ? 127 & ~F.title : weak);
    });
    var budget = typoBudget(tok.length), best = budget + 1, close = [];
    if (found >= 3 || !budget || /\d/.test(tok)) return out;
    vocab.forEach(function (e) {
      if (!e.df || e.stem === st || e.w.length < 4) return;
      var d = distance(tok, e.w, budget);
      if (d > budget && e.stem !== e.w) d = distance(st, e.stem, budget);
      // A changed first letter is usually a different word ("bean" is not "lean").
      if (d > budget || (e.w[0] !== tok[0] && (tok.length < 5 || d > 1))) return;
      if (d < best) { best = d; close = [e]; } else if (d === best) close.push(e);
    });
    close.forEach(function (e) { addEntry(out, e, best === 1 ? 0.65 : 0.5, weak); });
    return out;
  }
  function both(a, b) {
    var out = new Float32Array(N);
    for (var i = 0; i < N; i++) if (a[i] && b[i]) out[i] = (a[i] + b[i]) / 2;
    return out;
  }
  function raise(out, list_, score) { (list_ || []).forEach(function (i) { if (out[i] < score) out[i] = score; }); }

  function segments(norm) {
    var toks = norm.split(' '), segs = [], i = 0;
    function read(len) {
      var raw = toks.slice(i, i + len), phrase = raw.map(stem).join(' ');
      if (len > 1) {
        var diet = dietNames.filter(function (d) { return stemPhrase(d) === phrase; })[0];
        if (diet) return { size: len, diet: diet, must: true };
      }
      if (phraseKeys.has(phrase)) return { size: len, words: raw, key: phraseKeys.get(phrase) };
      // "cheese cake" also finds cheesecake
      if (len === 2 && !STOP.has(raw[0]) && !STOP.has(raw[1]) && strongCount(raw.join(''))) return { size: 2, words: raw, joined: raw.join('') };
      return len === 1 && !STOP.has(raw[0]) ? { size: 1, words: raw, must: dietNames.indexOf(phrase) >= 0 } : null;
    }
    while (i < toks.length) {
      var seg = null;
      for (var len = Math.min(4, toks.length - i); len >= 1 && !seg; len--) seg = read(len);
      if (seg) segs.push(seg);
      i += seg ? seg.size : 1;
    }
    return segs;
  }

  function segmentScores(seg) {
    var out, i;
    if (seg.diet) { out = new Float32Array(N); raise(out, dietPostings.get(seg.diet), 45); return out; }
    out = wordScores(seg.words[0]);
    if (seg.words.length === 1) {
      var w = seg.words[0];
      if (seg.key) raise(out, keyPostings.get(seg.key), KEY_SCORE);
      else if (w.length >= 6 && !out.some(Boolean)) { // "porkchop" -> pork + chop
        for (i = 3; i <= w.length - 3; i++) {
          var a = w.slice(0, i), b = w.slice(i);
          if (strongCount(a) && strongCount(b)) return both(wordScores(a), wordScores(b));
        }
      }
      return out;
    }
    seg.words.slice(1).forEach(function (x) { if (!STOP.has(x)) out = both(out, wordScores(x)); });
    if (seg.key) {
      // "coconut milk" must not match a recipe with a coconut and, separately, some milk.
      var phrase = ' ' + seg.words.map(stem).join(' ') + ' ';
      for (i = 0; i < N; i++) if (out[i] && (' ' + meta[i].stemTitle + ' ').indexOf(phrase) < 0) out[i] = 0;
      raise(out, keyPostings.get(seg.key), KEY_SCORE);
    } else {
      var j = wordScores(seg.joined);
      for (i = 0; i < N; i++) if (j[i] > out[i]) out[i] = j[i];
    }
    return out;
  }

  // Returns null when the text asks for nothing, else a score per recipe (0 = no match).
  function textScores(text) {
    var norm = fold(text);
    if (!norm) return null;
    if (textCache.has(norm)) return textCache.get(norm);
    var segs = segments(norm), result = null, i;
    if (segs.length) {
      var size = 0, sum = new Float32Array(N), hits = new Uint8Array(N), most = 0, barred = new Uint8Array(N);
      segs = segs.slice(0, 20);
      segs.forEach(function (seg) {
        var s = segmentScores(seg);
        size += seg.size;
        // Never answer "vegan cake" with a cake that is not vegan.
        if (seg.must) for (i = 0; i < N; i++) if (!s[i]) barred[i] = 1;
        for (i = 0; i < N; i++) if (s[i]) { sum[i] += s[i] * seg.size; hits[i]++; }
      });
      for (i = 0; i < N; i++) { if (barred[i]) hits[i] = 0; if (hits[i] > most) most = hits[i]; }
      // All words must match. If no recipe has them all, show the closest rather than nothing.
      var musts = segs.filter(function (g) { return g.must; }).length;
      var need = most >= segs.length / 2 && (most > musts || musts === segs.length) ? Math.max(1, most) : segs.length;
      var q = norm.split(' ').map(stem).join(' '), qWords = q.split(' ').filter(function (w) { return !STOP.has(w); }).length;
      result = new Float32Array(N);
      for (i = 0; i < N; i++) {
        if (hits[i] < need) continue;
        var m = meta[i], score = sum[i] / size, at = (' ' + m.stemTitle + ' ').indexOf(' ' + q + ' ');
        if (score >= 55) score += 30 * Math.min(1, qWords / Math.max(1, m.titleWords.length));
        if (at >= 0) score += at === 0 ? 35 : 25;
        if (m.stemTitle === q) score += m.fullTitle === norm ? 210 : 200;
        result[i] = score;
      }
    }
    if (textCache.size >= 30) textCache.delete(textCache.keys().next().value);
    textCache.set(norm, result);
    return result;
  }

  // =====================================================================
  // Filtering
  // =====================================================================
  function list(v) {
    if (typeof v === 'string' || typeof v === 'number') v = [v];
    return arr(v).filter(function (x) { return x !== null && x !== undefined && x !== ''; });
  }
  function parseQuery(q) {
    q = q && typeof q === 'object' ? q : {};
    var max = Number(q.maxMin), st = CB.store;
    return {
      scores: textScores(q.text),
      include: list(q.include).map(String), exclude: list(q.exclude).map(String),
      types: new Set(list(q.types).map(String)), cuisines: new Set(list(q.cuisines).map(fold)),
      difficulty: new Set(list(q.difficulty).map(Number)),
      feels: list(q.feels).map(String), diets: list(q.diets).map(String),
      maxMin: max > 0 ? max : null, // also covers null, '' and NaN
      fav: q.favoritesOnly ? new Set(st ? st.favorites.all() : []) : null,
      cooked: !!q.cookedOnly, photo: !!q.hasPhoto
    };
  }
  function hasAll(have, want) {
    for (var i = 0; i < want.length; i++) if (arr(have).indexOf(want[i]) < 0) return false;
    return true;
  }

  // Everything except the three "any of" filters, which facets needs to look at one at a time.
  function passesBase(p, r, i) {
    var m = meta[i], k;
    if (p.scores && !p.scores[i]) return false;
    for (k = 0; k < p.include.length; k++) if (!m.found.has(p.include[k])) return false;
    for (k = 0; k < p.exclude.length; k++) if (m.avoid.has(p.exclude[k])) return false;
    if (!hasAll(r.feels, p.feels) || !hasAll(r.diets, p.diets)) return false;
    if (p.maxMin !== null && !(typeof r.totalMin === 'number' && r.totalMin <= p.maxMin)) return false;
    if (p.photo && !m.photo) return false;
    if (p.fav && !p.fav.has(r.id)) return false;
    return !p.cooked || !!CB.store && CB.store.cooked.count(r.id) > 0;
  }
  function inAny(set, v) { return !set.size || set.has(v); }

  function matches(q) {
    ensure();
    var p = parseQuery(q), idx = [];
    for (var i = 0; i < N; i++) {
      var r = recipes[i];
      if (inAny(p.types, r.type) && inAny(p.cuisines, meta[i].cuisine) && inAny(p.difficulty, r.difficulty) && passesBase(p, r, i)) idx.push(i);
    }
    return { p: p, idx: idx };
  }

  function search(q) {
    var found = matches(q), p = found.p, idx = found.idx, sort = (q && q.sort) || 'relevance';
    function title(a, b) { return compareText(String(recipes[a].title), String(recipes[b].title)) || a - b; }
    function by(get) { // ascending, unknown values last
      var val = new Map();
      idx.forEach(function (i) { var v = get(recipes[i], i); val.set(i, typeof v === 'number' && isFinite(v) ? v : Infinity); });
      idx.sort(function (a, b) { var x = val.get(a), y = val.get(b); return x === y ? title(a, b) : x - y; });
    }
    if (sort === 'name') idx.sort(title);
    else if (sort === 'quickest') by(function (r) { return r.totalMin; });
    else if (sort === 'fewest') by(function (r) { return arr(r.ingredients).length || null; });
    else if (sort === 'rating') by(function (r) { var n = CB.store ? CB.store.rating.get(r.id) : 0; return n ? -n : null; });
    else if (sort === 'random') {
      var seed = q.seed === undefined || q.seed === null ? '0' : String(q.seed);
      by(function (r) { return hash(seed + '|' + r.id); });
    } else {
      var wanted = p.include.map(function (k) { return stemPhrase(ingByKey.has(k) ? ingByKey.get(k).label : k); }).filter(Boolean);
      by(function (r, i) {
        var s = p.scores ? p.scores[i] : 0;
        // Filtering by chicken should lead with dishes that are about chicken.
        wanted.forEach(function (w) { if ((' ' + meta[i].stemTitle + ' ').indexOf(' ' + w + ' ') >= 0) s += 20; });
        if (meta[i].photo) s += p.scores ? 1 : 10;
        // With nothing to rank by, a fixed shuffle keeps the shelf varied but the same every visit.
        return -s + (p.scores ? 0 : meta[i].shelf / 4294967296);
      });
    }
    return idx.map(function (i) { return recipes[i]; });
  }

  // Each number is exactly search({...q, plus that option}).length.
  function facets(q) {
    ensure();
    var p = parseQuery(q);
    var out = { total: 0, types: {}, feels: {}, cuisines: {}, diets: {}, ingredients: {}, difficulty: {} };
    function zero(o, names) { names.forEach(function (k) { o[k] = 0; }); }
    zero(out.types, typeNames); zero(out.feels, feelNames); zero(out.diets, dietNames); zero(out.cuisines, cuisineNames);
    zero(out.difficulty, [1, 2, 3]); zero(out.ingredients, ingredients.map(function (g) { return g.key; }));
    function bump(o, k) { if (Object.prototype.hasOwnProperty.call(o, k)) o[k]++; }
    // In an "any of" filter, recipes matched by the options already chosen stay; a new option adds its own.
    var kept = { types: 0, cuisines: 0, difficulty: 0 };
    for (var i = 0; i < N; i++) {
      var r = recipes[i], m = meta[i];
      if (!passesBase(p, r, i)) continue;
      var t = inAny(p.types, r.type), c = inAny(p.cuisines, m.cuisine), d = inAny(p.difficulty, r.difficulty);
      if (c && d) { if (p.types.has(r.type)) kept.types++; else bump(out.types, r.type); }
      if (t && d) { if (p.cuisines.has(m.cuisine)) kept.cuisines++; else bump(out.cuisines, r.cuisine); }
      if (t && c) { if (p.difficulty.has(r.difficulty)) kept.difficulty++; else bump(out.difficulty, r.difficulty); }
      if (!(t && c && d)) continue;
      out.total++;
      new Set(arr(r.feels)).forEach(function (k) { bump(out.feels, k); });
      new Set(arr(r.diets)).forEach(function (k) { bump(out.diets, k); });
      m.found.forEach(function (k) { bump(out.ingredients, k); });
    }
    Object.keys(kept).forEach(function (dim) { Object.keys(out[dim]).forEach(function (k) { out[dim][k] += kept[dim]; }); });
    return out;
  }

  // =====================================================================
  // Pantry, suggestions, similar, daily
  // =====================================================================
  var STAPLE = new RegExp('^(?:(?:(?:fine |coarse |flaky )?(?:sea |table |kosher |rock )?salt)(?: and (?:black )?pepper)?|' +
    '(?:black |white |ground |ground black |freshly ground black |cracked black )?pepper|(?:black )?peppercorn|' +
    '(?:hot |cold |warm |boiling |ice |iced |lukewarm |tap )?water|' +
    '(?:olive |vegetable |sunflower |canola |rapeseed |cooking |extra virgin olive |light olive |frying |neutral )?oil)$');
  function isStaple(key, name) {
    return STAPLE.test(key ? stemPhrase(key) : stemPhrase(String(name || '').split(/[,(]/)[0]).replace(/ (?:to|for) .*$/, ''));
  }

  function pantry(keys, opts) {
    ensure();
    var mine = new Set(list(keys)), given = opts ? opts.maxMissing : null;
    var max = given === undefined || given === null || isNaN(given) ? 3 : Math.max(0, Number(given));
    var out = [];
    recipes.forEach(function (r, i) {
      var have = [], missing = [], extras = [];
      meta[i].keys.forEach(function (k) { if (!isStaple(k)) (mine.has(k) ? have : missing).push(k); });
      if (!have.length || missing.length > max) return;
      arr(r.ingredients).forEach(function (g) { if (g && !g.key && !isStaple(null, g.name || g.text)) extras.push(g.name || g.text); });
      var score = have.length / (have.length + missing.length + extras.length * 0.5);
      out.push({ recipe: r, have: have, missing: missing, extras: extras, score: Math.round(score * 1000) / 1000 });
    });
    return out.sort(function (a, b) {
      return b.score - a.score || b.have.length - a.have.length || compareText(a.recipe.title, b.recipe.title);
    });
  }

  function suggestIngredients(prefix, limit) {
    ensure();
    limit = limit === undefined || limit === null ? 8 : Math.max(0, Math.floor(Number(limit)) || 0);
    var q = fold(prefix), qs = stemPhrase(q), best = new Map();
    if (!q) return ingredients.slice(0, limit);
    function offer(key, tier) { if (!best.has(key) || best.get(key) > tier) best.set(key, tier); }
    ingredients.forEach(function (g) {
      var label = fold(g.label);
      if (label === q || stemPhrase(label) === qs) offer(g.key, 0);
      else if (label.lastIndexOf(q, 0) === 0) offer(g.key, 1);
      else if ((' ' + label + ' ' + fold(g.key)).indexOf(' ' + q) >= 0) offer(g.key, 2);
    });
    aliasList.forEach(function (a) {
      if (a.text === qs) offer(a.key, a.learned ? 1.5 : 0);
      else if (a.text.lastIndexOf(q, 0) === 0) offer(a.key, a.learned ? 3.5 : 1.5);
    });
    var budget = typoBudget(q.length);
    if (best.size < 3 && budget) {
      var near = function (text) {
        // Compare with the whole name, and with its beginning so half-typed words work too.
        var d = distance(q, text, budget);
        for (var n = q.length - 1; n <= q.length + 1 && n < text.length; n++) d = Math.min(d, distance(q, text.slice(0, n), budget) + 0.25);
        return d;
      };
      ingredients.forEach(function (g) { var d = near(fold(g.label)); if (d < budget + 0.5) offer(g.key, 4 + d); });
      aliasList.forEach(function (a) { var d = a.learned ? 9 : near(a.text); if (d < budget + 0.5) offer(a.key, 4.1 + d); });
    }
    return Array.from(best.keys()).sort(function (a, b) {
      return best.get(a) - best.get(b) || (ingByKey.get(b).count || 0) - (ingByKey.get(a).count || 0) || compareText(a, b);
    }).slice(0, limit).map(function (k) { return ingByKey.get(k); });
  }

  function similar(id, n) {
    ensure();
    var me = byId.get(id), out = [];
    n = n === undefined || n === null ? 6 : Math.max(0, Math.floor(Number(n)) || 0);
    if (!me) return out;
    var mi = recipes.indexOf(me), mm = meta[mi];
    function weight(m) { var t = 0; m.keys.forEach(function (k) { if (!isStaple(k)) t += idf.get(k); }); return t; }
    var mine = weight(mm);
    recipes.forEach(function (r, i) {
      if (i === mi) return;
      var m = meta[i], shared = 0, s = 0;
      mm.keys.forEach(function (k) { if (m.keys.has(k) && !isStaple(k)) shared += idf.get(k); });
      if (shared) s += 5 * shared / (mine + weight(m) - shared);
      var words = mm.titleWords.filter(function (w) { return m.titleWords.indexOf(w) >= 0; }).length;
      s += 2 * words / Math.max(1, mm.titleWords.length + m.titleWords.length - words);
      if (r.type === me.type) s += 1;
      if (r.cuisine && r.cuisine === me.cuisine) s += 0.6;
      s += 0.15 * arr(r.feels).filter(function (f) { return arr(me.feels).indexOf(f) >= 0; }).length;
      if (m.photo) s += 0.05;
      out.push({ r: r, s: s });
    });
    return out.sort(function (a, b) { return b.s - a.s || (a.r.id < b.r.id ? -1 : 1); }).slice(0, n).map(function (x) { return x.r; });
  }

  function get(id) { ensure(); return byId.get(id) || null; }

  function random(q) {
    var idx = matches(q).idx;
    if (!idx.length) return null;
    var seeded = q && q.seed !== undefined && q.seed !== null;
    var x = seeded ? hash('pick|' + q.seed) / 4294967296 : Math.random();
    return recipes[idx[Math.floor(x * idx.length)]];
  }

  // Dishes for a set of tastes: {feels, cuisines, likes, avoid, diets, maxMin}. Diets and avoided
  // ingredients are strict. The rest is a score, with variety, so one answer never fills the whole list.
  // Returns [{recipe, why: {feel, cuisine, likes, time}}].
  function recommend(t, opts) {
    ensure();
    t = t || {}; opts = opts || {};
    var n = opts.n > 0 ? Math.floor(opts.n) : 8, seed = String(opts.seed === undefined ? '' : opts.seed), st = CB.store;
    var p = parseQuery({ exclude: t.avoid, diets: t.diets }), feels = arr(t.feels), likes = arr(t.likes), max = Number(t.maxMin) || 0;
    var cuisines = new Set(arr(t.cuisines).map(fold)), loved = new Set(), pool = [];
    var fav = new Set(st ? st.favorites.all() : []);
    recipes.forEach(function (r, i) { if (meta[i].cuisine && (fav.has(r.id) || st && st.rating.get(r.id) >= 4)) loved.add(meta[i].cuisine); });
    recipes.forEach(function (r, i) {
      if (!passesBase(p, r, i)) return;
      var m = meta[i], rated = st ? st.rating.get(r.id) : 0;
      if (rated && rated <= 2) return;
      var f = feels.filter(function (x) { return arr(r.feels).indexOf(x) >= 0; }), l = likes.filter(function (k) { return m.found.has(k); });
      var why = { feel: f.length ? f[hash(seed + r.id) % f.length] : null, cuisine: cuisines.has(m.cuisine) ? r.cuisine : null, likes: l, time: false };
      var s = (f.length ? 3 + Math.min(1, f.length - 1) * 1.5 : 0) + (why.cuisine ? 4 : 0) + (l.length ? 2.5 + Math.min(2, l.length - 1) : 0);
      if (max && typeof r.totalMin === 'number') { if (r.totalMin <= max) { s += 2; why.time = true; } else s -= r.totalMin > max * 1.5 ? 4 : 1; }
      if (loved.has(m.cuisine)) s += 1;
      if (m.photo) s += 1;
      if (r.type === 'sauce' || r.type === 'drink') s -= 4;
      if (r.type === 'dessert' && feels.length && feels.indexOf('sweet') < 0 && feels.indexOf('indulgent') < 0) s -= 2.5;
      if (fav.has(r.id)) s -= 2; // already found
      if (st && st.cooked.count(r.id)) s -= 3;
      pool.push({ recipe: r, why: why, s: s + hash(seed + '|' + r.id) / 4294967296 * 2.5, c: m.cuisine });
    });
    pool.sort(function (a, b) { return b.s - a.s || compareText(a.recipe.id, b.recipe.id); });
    pool = pool.slice(0, Math.max(150, n * 4));
    var res = [], types = {}, places = {};
    while (res.length < n && pool.length) {
      var best = 0, top = -Infinity;
      pool.forEach(function (x, i) { var v = x.s - (types[x.recipe.type] || 0) * 0.8 - (x.c ? (places[x.c] || 0) * (x.why.cuisine ? 0.4 : 1.2) : 0); if (v > top) { top = v; best = i; } });
      var x = pool.splice(best, 1)[0];
      types[x.recipe.type] = (types[x.recipe.type] || 0) + 1; places[x.c] = (places[x.c] || 0) + 1;
      res.push({ recipe: x.recipe, why: x.why });
    }
    return res;
  }

  function daily(date) {
    ensure();
    var day, iso = typeof date === 'string' && /^(\d{4})-(\d\d)-(\d\d)/.exec(date);
    if (iso) day = +iso[1] + '-' + (+iso[2]) + '-' + (+iso[3]);
    else {
      var d = date === undefined || date === null ? new Date() : new Date(date);
      if (isNaN(d.getTime())) d = new Date();
      day = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }
    // Highest hash wins, so adding or reordering recipes rarely changes the pick.
    var best = null, bestRank = -1;
    recipes.forEach(function (r, i) {
      var rank = hash(day + '|' + r.id) / 4294967296 + (meta[i].photo ? 2 : 0) + (r.type !== 'sauce' && r.type !== 'drink' ? 1 : 0);
      if (rank > bestRank) { bestRank = rank; best = r; }
    });
    return best;
  }

  // =====================================================================
  // Quantities
  // =====================================================================
  var VULGAR = {
    '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8,
    '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8, '⅙': 1 / 6, '⅚': 5 / 6
  };
  var WORDNUM = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15,
    twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90, a: 1, an: 1
  };
  var V = '[' + Object.keys(VULGAR).join('') + ']';
  var DIGITS = '(?:\\d+\\s+\\d+\\/\\d+|\\d+-\\d+\\/\\d+|\\d+\\s*(?:and|&)\\s*(?:\\d+\\/\\d+|a\\s+half(?![a-z]))|\\d+\\s*' + V + '|\\d+\\/\\d+|' + V +
    '|\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)?|\\.\\d+)';
  var FRACWORD = '(?:one[- ]half|one[- ]third|two[- ]thirds|one[- ](?:fourth|quarter)|three[- ](?:fourths|quarters)|(?:a\\s+)?half(?:\\s+an?(?![a-z]))?|(?:a\\s+)?quarter(?:\\s+of\\s+an?(?![a-z]))?)';
  var ONES = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen';
  var TENS = 'twenty|thirty|forty|fifty|sixty|ninety';
  var WORDS = '(?:' + FRACWORD + '|(?:(?:' + TENS + ')-(?:five|one|two|three|four|six|seven|eight|nine)|' + ONES + '|' + TENS + ')' +
    '(?:\\s+and\\s+(?:a|one)[- ]half)?)(?![a-z])';

  function num(s) {
    s = s.toLowerCase().trim();
    var m, t = 0;
    if ((m = /^(\d+)(?:\s+|-|\s*(?:and|&)\s*)(\d+)\/(\d+)$/.exec(s))) return +m[1] + m[2] / m[3];
    if ((m = /^(\d+)\/(\d+)$/.exec(s))) return m[1] / m[2];
    if (VULGAR[s.slice(-1)]) return (parseInt(s, 10) || 0) + VULGAR[s.slice(-1)];
    if (/^\d{1,3}(,\d{3})+$/.test(s)) return +s.replace(/,/g, '');
    if (/^[\d.,]+$/.test(s)) return +s.replace(',', '.');
    if (/^two[- ]thirds$/.test(s)) return 2 / 3;
    if (/^three[- ](fourths|quarters)$/.test(s)) return 3 / 4;
    if (/^one[- ]third$/.test(s)) return 1 / 3;
    if (/^((one|a)[- ])?(fourth|quarter)(\s+of\s+an?)?$/.test(s)) return 1 / 4;
    if (/^((one|a)[- ]|a\s+)?half(\s+an?)?$/.test(s)) return 1 / 2;
    if ((m = /\s*(?:and|&)\s+(?:a|one)[- ]half$/.exec(s))) { t = 0.5; s = s.slice(0, m.index); }
    if (/^\d+$/.test(s)) return +s + t;
    s.split('-').forEach(function (w) { t += WORDNUM[w.trim()] || NaN; });
    return t;
  }

  // Sizes in ml or g. 16 oz must equal 1 lb exactly, hence 28.35 and 453.6.
  function U(fam, us, f, one, many, alt) { return { fam: fam, us: us, f: f, one: one, many: many, alt: alt }; }
  var UNITS = {
    tsp: U('vol', true, 5, 'teaspoon', 'teaspoons', 'tsp tsps teaspoonful teaspoonfuls teaspoonsful'),
    tbsp: U('vol', true, 15, 'tablespoon', 'tablespoons', 'tbsp tbsps tbs tbls tblsp tblspn tablespoonful tablespoonfuls tablespoonsful'),
    cup: U('vol', true, 240, 'cup', 'cups', 'cupful cupfuls cupsful'),
    floz: U('vol', true, 30, 'fluid ounce', 'fluid ounces', 'floz'),
    gill: U('vol', true, 120, 'gill', 'gills', ''),
    pint: U('vol', true, 480, 'pint', 'pints', 'pt pts'),
    quart: U('vol', true, 960, 'quart', 'quarts', 'qt qts'),
    gallon: U('vol', true, 3840, 'gallon', 'gallons', 'gal'),
    ml: U('vol', false, 1, 'milliliter', 'milliliters', 'ml mls millilitre millilitres cc'),
    cl: U('vol', false, 10, 'centiliter', 'centiliters', 'cl centilitre centilitres'),
    dl: U('vol', false, 100, 'deciliter', 'deciliters', 'dl decilitre decilitres'),
    l: U('vol', false, 1000, 'liter', 'liters', 'l lt ltr litre litres'),
    g: U('wt', false, 1, 'gram', 'grams', 'g gm gms gr gs gramme grammes'),
    kg: U('wt', false, 1000, 'kilogram', 'kilograms', 'kg kgs kilo kilos'),
    oz: U('wt', true, 28.35, 'ounce', 'ounces', 'oz ozs'),
    lb: U('wt', true, 453.6, 'pound', 'pounds', 'lb lbs'),
    cm: U('len', false, 1, 'centimeter', 'centimeters', 'cm cms centimetre centimetres'),
    inch: U('len', true, 2.54, 'inch', 'inches', '')
  };
  var UNIT_WORDS = new Map();
  Object.keys(UNITS).forEach(function (u) {
    [UNITS[u].one, UNITS[u].many].concat(UNITS[u].alt.split(' ')).forEach(function (w) { if (w) UNIT_WORDS.set(w, u); });
  });
  function unitOf(word) {
    word = String(word || '').trim().replace(/\.$/, '');
    if (word === 'T') return 'tbsp';
    if (word === 't') return 'tsp';
    word = word.toLowerCase().replace(/\s+/g, ' ').replace('-spoon', 'spoon');
    return /^fl\.? ?oz$/.test(word) ? 'floz' : UNIT_WORDS.get(word) || null;
  }

  // Things you can count that also act like units, then foods whose plural we are sure of.
  var CONTAINERS = new Set(('can tin jar packet package pack pkg bunch head stick clove slice piece sprig stalk rib bottle box bag sheet knob fillet ' +
    'cube strip ear block tub carton sachet envelope spoonful loaf shot handful pinch dash splash drop drizzle wedge rasher square scoop').split(' '));
  var FOODS = ('egg yolk white onion shallot leek carrot potato tomato lemon lime orange apple banana pear peach plum cucumber zucchini courgette ' +
    'eggplant aubergine avocado pepper chili chilli chile breast thigh drumstick wing leg chop steak sausage tortilla bun roll biscuit cracker ' +
    'mushroom radish turnip parsnip beet beetroot cabbage cauliflower lettuce mango pineapple pumpkin squash anchovy olive date fig bean pod ' +
    'scallion jalapeno leaf bulb ball').split(' ');
  var IRREGULAR = {
    leaf: 'leaves', loaf: 'loaves', potato: 'potatoes', tomato: 'tomatoes', mango: 'mangoes', chili: 'chilies', chilli: 'chillies', anchovy: 'anchovies',
    radish: 'radishes', zucchini: 'zucchini'
  };
  var WHOLE_ONLY = new Set(['pinch', 'dash', 'handful', 'splash', 'drop', 'drizzle', 'sprig', 'knob']); // half a pinch is silly
  var SINGULAR = new Map();
  function pluralOf(w) { return Object.prototype.hasOwnProperty.call(IRREGULAR, w) ? IRREGULAR[w] : w + (/(?:ch|sh|x|ss)$/.test(w) ? 'es' : 's'); }
  Array.from(CONTAINERS).concat(FOODS).forEach(function (w) { SINGULAR.set(pluralOf(w), w); SINGULAR.set(w, w); });

  function matchCase(like, word) { return /^[A-Z]/.test(like) ? word[0].toUpperCase() + word.slice(1) : word; }
  function unitWord(word, unit, v) {
    var lower = word.toLowerCase(), many = v > 1.001, u = UNITS[unit];
    if (lower === u.one || lower === u.many) return matchCase(word, many ? u.many : u.one);
    if (/-spoon/.test(lower)) return word.replace(/(?:sful|fuls?|s)?$/i, '') + (/ful/.test(lower) ? 'ful' : '') + (many ? 's' : '');
    if (/fuls?$/.test(lower)) return matchCase(word, u.one + (many ? 'fuls' : 'ful'));
    if (/(?:re|me|lo)$/.test(lower) && many) return word + 's';                                        // litre, gramme, kilo
    if (/^(?:tsps|tbsps|lbs|ozs|kgs|pts|qts|kilos|.*litres|grammes)$/.test(lower) && !many) return word.slice(0, -1);
    return word;
  }

  var EIGHTHS = [[0, ''], [1 / 8, '1/8'], [1 / 4, '1/4'], [1 / 3, '1/3'], [3 / 8, '3/8'], [1 / 2, '1/2'], [5 / 8, '5/8'], [2 / 3, '2/3'], [3 / 4, '3/4'], [7 / 8, '7/8'], [1, '']];
  var QUARTERS = [[0, ''], [1 / 4, '1/4'], [1 / 3, '1/3'], [1 / 2, '1/2'], [2 / 3, '2/3'], [3 / 4, '3/4'], [1, '']];
  var HALVES = [[0, ''], [1 / 2, '1/2'], [1, '']];
  // Nearest kitchen fraction (or the next one up). Never returns zero.
  function fraction(v, steps, up) {
    var whole = Math.floor(v + 1e-6), rest = Math.max(0, v - whole), pick = null;
    steps.forEach(function (s) {
      if (up ? !pick && s[0] >= rest - 0.012 : !pick || Math.abs(s[0] - rest) < Math.abs(pick[0] - rest) - 1e-9) pick = s;
    });
    if (pick[0] === 1) { whole++; pick = steps[0]; }
    if (!whole && !pick[1]) pick = steps[1];
    return (whole || '') + (whole && pick[1] ? ' ' : '') + pick[1];
  }
  function decimal(v, places, up) {
    var p = Math.pow(10, places), r = (up ? Math.ceil(v * p - 1e-6) : Math.round(v * p)) / p;
    return String(r || 1 / p);
  }
  function amountText(v, unit, noun) {
    if (unit && !UNITS[unit].us) {
      if (UNITS[unit].f >= 10) return decimal(v, 2);
      if (v >= 100) return String(Math.round(v / 5) * 5);
      return decimal(v, v >= 10 ? 0 : 1);
    }
    if (unit) return fraction(v, v >= 20 ? HALVES : v >= 5 ? QUARTERS : EIGHTHS);
    if (WHOLE_ONLY.has(noun)) return String(Math.max(1, Math.round(v)));
    if (v >= 10) return String(Math.round(v));
    return fraction(v, v >= 3 ? HALVES : v < 0.22 ? EIGHTHS : QUARTERS);
  }
  function rangeText(lo, hi, unit, noun) {
    var a = amountText(lo, unit, noun), b = hi === null ? a : amountText(hi, unit, noun);
    return a === b ? a : a + (/[/ ]/.test(a + b) ? ' to ' : '-') + b;
  }

  var LEAD = new RegExp('^(\\s*(?:(?:about|approx\\.?|approximately|around|roughly|heaping|scant|generous)\\s+|~\\s*)?)' +
    '(' + DIGITS + '|' + WORDS + '|an?(?=\\s))(?:\\s*(?:-|–|—|to|or)\\s*(' + DIGITS + '|(?:' + ONES + ')(?![a-z])))?', 'i');
  var BAD_TAIL = /^(?:\s*%|-\s*[a-z]|\s*°|[\d/.]*\d)/i; // "2% milk", "1/2-inch piece"

  // "Half a pound of butter", "Six eggs", "A bay leaf" scale; "A little sugar" and "5 spice powder" do not.
  function readable(number, article, rest) {
    if (!article && /^[a-z]/i.test(number)) return true;
    var um = UNIT_AFTER.exec(rest);
    return !!(um && unitOf(um[2])) || !!nounAfter(rest);
  }
  // "Three ounces and a half"
  var HALF_MORE = /^\s+and\s+a\s+half(?![a-z])/i;

  // Finds the amount inside the original line so everything else in it can be kept.
  function locate(text, amount) {
    var m = LEAD.exec(text), known = typeof amount === 'number' && isFinite(amount) && amount > 0;
    if (m) {
      var lo = num(m[2]), hi = m[3] ? num(m[3]) : null, start = m[1].length, end = m[0].length, article = /^an?$/i.test(m[2]);
      if (hi !== null && (!(hi > lo && isFinite(hi)) || BAD_TAIL.test(text.slice(end)))) { hi = null; end = start + m[2].length; }
      if (lo > 0 && isFinite(lo) && !BAD_TAIL.test(text.slice(end)) && (known ? !article || amount === 1 : hi !== null || readable(m[2], article, text.slice(end)))) {
        return { start: start, end: end, lo: lo, hi: hi };
      }
    }
    if (!known) return null;
    // "1 1/2-inch piece" means one piece; "Juice of 2 lemons" has its amount in the middle.
    var whole = /^(\s*)(\d+)(?=\s)/.exec(text);
    if (whole && +whole[2] === amount) return { start: whole[1].length, end: whole[0].length, lo: amount, hi: null };
    var any = new RegExp(DIGITS, 'g');
    while ((m = any.exec(text))) {
      end = m.index + m[0].length;
      if (Math.abs(num(m[0]) - amount) < 0.01 && !BAD_TAIL.test(text.slice(end)) && !/[\w.]$/.test(text.slice(0, m.index))) {
        return { start: m.index, end: end, lo: num(m[0]), hi: null };
      }
    }
    return null;
  }

  var UNIT_PATTERN = '(fl\\.?\\s*oz|fluid\\s+ounces?|(?:tea|table)-spoon[a-z]*|[a-z]+)(?![a-z])';
  var UNIT_AFTER = new RegExp('^(\\s*-?\\s*(?:(?:heaped|heaping|level|scant|rounded|generous|good|big|large|small|medium|full)\\s+)?)' + UNIT_PATTERN, 'i');
  var SECOND = new RegExp('^(\\s*(?:\\/|\\+|plus|and|or|,?\\s*[(\\[]\\s*(?:(?:about|approx\\.?|or|around)\\s*)?)\\s*)(' + DIGITS + ')(\\s*)' + UNIT_PATTERN, 'i');

  // First countable word after the amount: {noun, at, word}, or null when unsure.
  function nounAfter(rest) {
    // Blank out brackets, keeping positions: "(14 oz) can tomatoes".
    var head = rest.replace(/\([^)]*\)/g, function (s) { return ' '.repeat(s.length); }).split(/[,;]/)[0], re = /[a-z]+/gi, m, count = 0;
    while ((m = re.exec(head)) && count++ < 6) {
      var w = m[0].toLowerCase(), s = SINGULAR.get(w), after = head.slice(m.index + m[0].length);
      if (/^(?:of|and|or|with|for|in|to|from|plus)$/.test(w)) return null;
      if (!s) continue;
      // Foods count only as the last word of the phrase, so "egg" in "egg noodles" is left alone.
      if (CONTAINERS.has(s) || /^\s*(?:$|(?:[a-z]+ed|[a-z]+ly|cut|or|and|to|into|for|at|plus|about|with|very)(?![a-z]))/i.test(after)) {
        return { noun: s, at: m.index, word: m[0] };
      }
    }
    return null;
  }

  // Sizes nobody owns a spoon for: 1/8 cup becomes 2 tbsp, 6 tsp becomes 2 tbsp.
  function tidyUnit(v, unit) {
    if (unit === 'cup' && v < 0.24) { v *= 16; unit = 'tbsp'; }
    if (unit === 'tbsp' && v < 0.49) { v *= 3; unit = 'tsp'; }
    if (unit === 'tsp' && v >= 3 && Math.abs(v / 1.5 - Math.round(v / 1.5)) < 1e-6) { v /= 3; unit = 'tbsp'; }
    return { v: v, unit: unit };
  }

  // Same length as the original, so positions still line up.
  function plainText(s) { return String(s === null || s === undefined ? '' : s).replace(/[\u2044\u2215]/g, '/').replace(/[\u00a0\u2009\u202f]/g, ' '); }

  function scaleIngredient(ing, factor) {
    if (typeof ing === 'string') ing = { text: ing, amount: null, unit: '', name: '' };
    if (!ing) return '';
    var text = String(ing.text || [ing.amount, ing.unit, ing.name].filter(Boolean).join(' '));
    factor = Number(factor);
    if (!isFinite(factor) || factor <= 0 || Math.abs(factor - 1) < 1e-9) return text;
    var src = plainText(text), at = locate(src, ing.amount);
    if (!at) {
      if (!(typeof ing.amount === 'number' && isFinite(ing.amount) && ing.amount > 0) || !ing.name) return text;
      src = ing.amount + ' ' + (ing.unit ? ing.unit + ' ' : '') + ing.name;
      at = { start: 0, end: String(ing.amount).length, lo: ing.amount, hi: null };
    }
    var before = src.slice(0, at.start), rest = src.slice(at.end);
    var lo = at.lo * factor, hi = at.hi === null ? null : at.hi * factor, top = hi === null ? lo : hi;
    var um = UNIT_AFTER.exec(rest), unit = um ? unitOf(um[2]) : null;

    if (!unit) {
      var f = nounAfter(rest), noun = f ? f.noun : null;
      if (f) {
        var many = (WHOLE_ONLY.has(noun) ? Math.round(top) : top) > 1.001;
        rest = rest.slice(0, f.at) + matchCase(f.word, many ? pluralOf(noun) : noun) + rest.slice(f.at + f.word.length);
      }
      return before + rangeText(lo, hi, null, noun) + rest;
    }

    var word = um[2], tail = rest.slice(um[0].length), extra = '', m;
    if (hi === null && (m = HALF_MORE.exec(tail))) { lo += factor / 2; top = lo; tail = tail.slice(m[0].length); }
    while ((m = SECOND.exec(tail))) { // "1 cup (240 ml)", "200g/7oz", "1 cup plus 2 tbsp"
      var u2 = unitOf(m[4]), v2 = num(m[2]) * factor;
      if (!u2 || !(v2 > 0)) break;
      extra += m[1] + amountText(v2, u2) + m[3] + unitWord(m[4], u2, v2);
      tail = tail.slice(m[0].length);
    }
    if (!extra && hi === null) {
      if (UNITS[unit].us && UNITS[unit].fam === 'vol' && lo * UNITS[unit].f < 0.5) return before + 'a dash of ' + tail.replace(/^\.?\s*(?:of\s+)?/i, '');
      var tidy = tidyUnit(lo, unit);
      if (tidy.unit !== unit) {
        word = /spoon/i.test(word) ? UNITS[tidy.unit].one : tidy.unit;
        unit = tidy.unit; lo = top = tidy.v;
      }
    }
    return before + rangeText(lo, hi, unit) + um[1] + unitWord(word, unit, top) + extra + tail;
  }

  // =====================================================================
  // Shopping list
  // =====================================================================
  // One line as something to add up: volume in ml, weight in g, or a count of some noun. Null if unmeasured.
  function quantity(ing) {
    var src = plainText(ing.text), at = locate(src, ing.amount), v, unit, noun = '';
    if (at) {
      v = at.hi || at.lo; // enough for the top of a range
      var rest = src.slice(at.end), um = UNIT_AFTER.exec(rest), f;
      unit = um ? unitOf(um[2]) : null;
      if (!unit && /^\s*dozen/i.test(rest)) v *= 12;
      else if (!unit && (f = nounAfter(rest)) && CONTAINERS.has(f.noun)) noun = f.noun;
      if (unit) {
        if (HALF_MORE.test(rest.slice(um[0].length))) v += 0.5;
        // "1 cup plus 2 tbsp" needs both; "1 cup (240 ml)" says the same thing twice.
        var more = SECOND.exec(rest.slice(um[0].length)), u2 = more && /^\s*(?:plus|and|\+)/i.test(more[1]) ? unitOf(more[4]) : null;
        if (u2 && UNITS[u2].fam === UNITS[unit].fam) v += num(more[2]) * UNITS[u2].f / UNITS[unit].f;
      }
    } else if (typeof ing.amount === 'number' && isFinite(ing.amount) && ing.amount > 0) {
      v = ing.amount; unit = unitOf(ing.unit);
      var s = SINGULAR.get(String(ing.unit || '').toLowerCase());
      if (CONTAINERS.has(s)) noun = s;
    } else return null;
    return unit ? { fam: UNITS[unit].fam, metric: !UNITS[unit].us, v: v * UNITS[unit].f } : { fam: 'count:' + noun, metric: false, v: v };
  }
  // Rounds up: better a spoonful over than short.
  function buyText(fam, v, metric) {
    if (fam === 'vol') {
      if (metric) return v >= 1000 ? decimal(v / 1000, 2, true) + ' l' : Math.max(1, Math.ceil(v - 0.05)) + ' ml';
      if (v >= 59.9) return fraction(v / 240, EIGHTHS, true) + (v > 240.5 ? ' cups' : ' cup');
      return v >= 14.9 ? fraction(v / 15, HALVES, true) + ' tbsp' : fraction(v / 5, EIGHTHS, true) + ' tsp';
    }
    if (fam === 'wt') {
      if (metric) return v >= 1000 ? decimal(v / 1000, 2, true) + ' kg' : Math.max(1, Math.ceil(v - 0.05)) + ' g';
      return v >= 453.5 ? fraction(v / 453.6, EIGHTHS, true) + ' lb' : fraction(v / 28.35, QUARTERS, true) + ' oz';
    }
    if (fam === 'len') return metric ? decimal(v, 1, true) + ' cm' : fraction(v / 2.54, HALVES, true) + (v > 2.55 ? ' inches' : ' inch');
    var noun = fam.slice(6), n = Math.max(1, Math.ceil(v - 0.01)); // nobody sells half an egg
    return n + (noun ? ' ' + (n > 1 ? pluralOf(noun) : noun) : '');
  }

  function shoppingList(entries) {
    ensure();
    var items = new Map(), groups = new Map();
    arr(entries).forEach(function (e) {
      var r = e && byId.get(e.id);
      if (!r) return;
      var factor = Number(e.factor);
      if (!isFinite(factor) || factor <= 0) factor = 1;
      arr(r.ingredients).forEach(function (g) {
        var name = g ? fold(g.name || g.text) : '', info = g && g.key ? ingByKey.get(g.key) : null;
        if (!name && !(g && g.key)) return;
        // Water comes from the tap, but ice and soda water (same key) have to be bought or made.
        if (/(?:^| )water$|^water /.test(g.key ? fold(g.key) : name) && !/\b(?:ice|soda|seltzer|sparkling|mineral|club|tonic|coconut|rose|blossom|flower)\b/.test(name)) return;
        var key = g.key || 'other:' + stemPhrase(name), it = items.get(key);
        if (!it) {
          var label = info ? info.label : String(g.name || g.text).trim();
          it = {
            key: key, label: label.charAt(0).toUpperCase() + label.slice(1), category: info && info.category || 'other',
            lines: [], recipes: [], sums: new Map(), loose: false
          };
          items.set(key, it);
        }
        it.lines.push(scaleIngredient(g, factor));
        if (it.recipes.indexOf(r.id) < 0) it.recipes.push(r.id);
        var q = quantity(g);
        if (!q) { // "Juice of 2 limes" means buying 2 limes
          var whole = /^(?:(?:finely )?(?:grated )?(?:zest|rind)(?: and | & ))?juice of (\d+(?:\.\d+)?|\d+\/\d+)(?: (?:small |large |medium )?[a-z]+)?$/i.exec(String(g.text || '').trim());
          if (whole) { var f = whole[1].split('/'); q = { fam: 'count:', v: f[1] ? f[0] / f[1] : +f[0], metric: false }; }
          if (q && !(q.v > 0 && isFinite(q.v))) q = null;
        }
        if (!q) { it.loose = true; return; }
        var sum = it.sums.get(q.fam) || { v: 0, metric: false };
        sum.v += q.v * factor;
        sum.metric = sum.metric || q.metric;
        it.sums.set(q.fam, sum);
      });
    });
    items.forEach(function (it) {
      var parts = [];
      it.sums.forEach(function (s, fam) { parts.push(buyText(fam, s.v, s.metric)); });
      if (it.loose) parts.push(parts.length ? 'a little extra' : 'as needed');
      push(groups, it.category, { key: it.key, label: it.label, lines: it.lines, total: parts.join(' + '), recipes: it.recipes });
    });
    function rank(c) { var i = CATEGORIES.indexOf(c); return i < 0 ? 99 : i; }
    return Array.from(groups.keys()).sort(function (a, b) { return rank(a) - rank(b) || compareText(a, b); }).map(function (c) {
      return { category: c, items: groups.get(c).sort(function (a, b) { return compareText(a.label, b.label); }) };
    });
  }

  // =====================================================================
  // Timers
  // =====================================================================
  var T_NUM = '(?:' + DIGITS + '|' + WORDS + ')';
  var T_SUB = '(?:minutes?|mins?|seconds?|secs?)(?![a-z])';
  var T_UNIT = '(?:hours?|hrs?|h|minutes?|mins?|seconds?|secs?)(?![a-z])';
  var T_TO = '\\s*(?:-|–|—|to|or)\\s*(?:up\\s+to\\s+)?';
  var T_MORE = '(?:(?:more|further|extra|additional|full|whole|good)\\s+)?';
  // Spoken forms and their seconds.
  var SPOKEN = [
    ['(?:three|3)[- ]quarters\\s+of\\s+an\\s+hour', 2700], ['(?:(?:a|one)[- ])?quarter(?:\\s+of)?\\s+(?:an\\s+)?hour', 900], ['(?:a\\s+)?couple(?:\\s+of)?\\s+min(?:ute)?s', 120], ['(?:a\\s+)?couple(?:\\s+of)?\\s+hours', 7200],
    ['another\\s+minute', 60], ['another\\s+hour', 3600],
    ['(?:an|one)\\s+hour\\s+and\\s+a\\s+half', 5400], ['(?:a\\s+)?half[- ](?:an\\s+|a\\s+)?hour', 1800],
    ['(?:a|one)\\s+minute\\s+and\\s+a\\s+half', 90], ['half\\s+a\\s+minute', 30]
  ].map(function (x) { return { src: x[0], re: new RegExp('^' + x[0] + '$', 'i'), sec: x[1] }; });
  var T_PART = '(?:(?:' + SPOKEN.map(function (x) { return x.src; }).join('|') + ')(?![a-z])|' +
    '(?:' + T_NUM + '|an?(?=\\s))(?:' + T_TO + T_NUM + ')?[\\s-]*' + T_MORE + T_UNIT +
    '(?:,?\\s*(?:and\\s+)?' + T_NUM + '\\s*' + T_SUB + '|(?<=\\dh)\\s?[0-5]\\d(?!\\w))?)';
  // The look-behind stops a match from starting inside another number or word.
  var TIMER = new RegExp('(?<![a-z0-9./' + V.slice(1, -1) + '])(?:(between\\s+)(' + T_NUM + ')\\s+and\\s+(' + T_NUM + ')\\s*(' + T_UNIT + ')|(' +
    T_PART + ')(?:' + T_TO + '(' + T_PART + '))?)', 'gi');

  function unitSeconds(u) { u = u.charAt(0).toLowerCase(); return u === 'h' ? 3600 : u === 'm' ? 60 : 1; }
  function partSeconds(s) {
    var spoken = SPOKEN.filter(function (x) { return x.re.test(s); })[0];
    if (spoken) return [spoken.sec, spoken.sec];
    var re = new RegExp('(' + T_NUM + '|an?(?=\\s))(?:' + T_TO + '(' + T_NUM + '))?[\\s-]*' + T_MORE + '(' + T_UNIT + '|h(?=\\s?\\d))', 'gi');
    var lo = 0, hi = 0, end = 0, m;
    while ((m = re.exec(s))) {
      var a = num(m[1]), b = m[2] ? num(m[2]) : a, k = unitSeconds(m[3]);
      lo += a * k; hi += Math.max(a, b) * k; end = m.index + m[0].length;
    }
    var bare = /^\s?([0-5]\d)$/.exec(s.slice(end)); // 1h30
    if (bare) { lo += bare[1] * 60; hi += bare[1] * 60; }
    return [lo, hi];
  }

  function timersIn(step) {
    var original = String(step === null || step === undefined ? '' : step), s = plainText(original), out = [], m;
    TIMER.lastIndex = 0;
    while ((m = TIMER.exec(s))) {
      var start = m.index, end = start + m[0].length, lo, hi;
      if (m[1]) {
        var k = unitSeconds(m[4]);
        start += m[1].length; lo = num(m[2]) * k; hi = num(m[3]) * k;
      } else {
        var a = partSeconds(m[5]), b = m[6] ? partSeconds(m[6]) : a;
        lo = a[0]; hi = b[1];
        if (b[0] < a[0]) { hi = a[1]; end = start + m[5].length; TIMER.lastIndex = end; } // "1 hour or 30 minutes" is two choices
      }
      lo = Math.round(lo); hi = Math.max(lo, Math.round(hi));
      if (!(lo >= 5) || !isFinite(hi) || hi > 72 * 3600) continue;
      // Counts down the short end of a range, so the cook looks in before it burns.
      out.push({ label: original.slice(start, end), seconds: lo, maxSeconds: hi, start: start, end: end });
    }
    return out;
  }

  CB.engine = {
    TYPES: TYPES.slice(), FEELS: FEELS.slice(), DIETS: DIETS.slice(), CATEGORIES: CATEGORIES.slice(),
    init: init, search: search, facets: facets, pantry: pantry, suggestIngredients: suggestIngredients, similar: similar,
    get: get, random: random, daily: daily, recommend: recommend, scaleIngredient: scaleIngredient, shoppingList: shoppingList, timersIn: timersIn,
    ingredient: function (key) { ensure(); return ingByKey.get(key) || null; },
    isStaple: function (key) { return isStaple(key); }
  };
})(window.CB);
