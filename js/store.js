/* CB.store: everything the cook has saved. localStorage when it works, memory when it does not. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';

  var PREFIX = 'cookbook.v1.';
  var APP = 'cozy-cookbook';
  var DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  var MAX_NOTE = 10000, MAX_ITEMS = 20000, MAX_PER_DAY = 50, MAX_FACTOR = 100;
  var MAX_IMPORT = 8 * 1024 * 1024;

  // ---------- validation: the same cleaners guard disk reads, imports and API calls ----------
  function unsafeKey(k) { return k === '__proto__' || k === 'constructor' || k === 'prototype'; }
  function okKey(k) {
    return typeof k === 'string' && k.length > 0 && k.length <= 200 && !unsafeKey(k);
  }
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function cleanFactor(f) {
    f = typeof f === 'string' ? parseFloat(f) : f;
    return typeof f === 'number' && isFinite(f) && f > 0 ? Math.min(f, MAX_FACTOR) : 1;
  }
  function cleanTime(t) { return typeof t === 'number' && isFinite(t) && t > 0 ? Math.floor(t) : 0; }
  function cleanRating(n) {
    n = typeof n === 'string' ? parseFloat(n) : n;
    return typeof n === 'number' && isFinite(n) && n >= 1 ? Math.min(5, Math.round(n)) : 0;
  }
  function jsonClone(v) {
    if (v === undefined) return undefined;
    try {
      var s = JSON.stringify(v);
      // A reviver drops keys that could be mistaken for a prototype by careless consumers.
      return s === undefined ? undefined : JSON.parse(s, function (k, x) { return k !== '' && unsafeKey(k) ? undefined : x; });
    } catch (e) { return undefined; }
  }

  // Each cleaner returns a fresh Map/Set/plan, or null when the shape is wrong altogether.
  // `skip` is called once for every entry that had to be dropped.
  function cleanSet(v, skip) {
    if (!Array.isArray(v)) return null;
    var out = new Set();
    v.forEach(function (k) { if (okKey(k) && out.size < MAX_ITEMS) out.add(k); else skip(); });
    return out;
  }
  function mapCleaner(value) {
    return function (v, skip) {
      if (!isObj(v)) return null;
      var out = new Map();
      Object.keys(v).forEach(function (k) {
        var x = okKey(k) && out.size < MAX_ITEMS ? value(v[k]) : undefined;
        if (x === undefined) skip(); else out.set(k, x);
      });
      return out;
    };
  }
  function cleanPlan(v, skip) {
    if (!isObj(v)) return null;
    var out = emptyPlan();
    Object.keys(v).forEach(function (d) { if (DAYS.indexOf(d) < 0) skip(); });
    DAYS.forEach(function (d) {
      if (!Object.prototype.hasOwnProperty.call(v, d)) return;
      if (!Array.isArray(v[d])) { skip(); return; }
      v[d].forEach(function (e) {
        if (isObj(e) && okKey(e.id) && out[d].length < MAX_PER_DAY) out[d].push({ id: e.id, factor: cleanFactor(e.factor) });
        else skip();
      });
    });
    return out;
  }
  function emptyPlan() { var p = {}; DAYS.forEach(function (d) { p[d] = []; }); return p; }
  function newMap() { return new Map(); }
  function newSet() { return new Set(); }

  var AREAS = {
    favorites: { empty: newSet, clean: cleanSet },
    cooked: {
      empty: newMap,
      clean: mapCleaner(function (x) {
        var n = isObj(x) ? x.n : x;
        if (typeof n !== 'number' || !isFinite(n) || n < 1) return undefined;
        return { n: Math.min(99999, Math.floor(n)), last: isObj(x) ? cleanTime(x.last) : 0 };
      })
    },
    rating: { empty: newMap, clean: mapCleaner(function (x) { return typeof x === 'number' && cleanRating(x) || undefined; }) },
    notes: { empty: newMap, clean: mapCleaner(function (x) { return typeof x === 'string' && x ? x.slice(0, MAX_NOTE) : undefined; }) },
    pantry: { empty: newSet, clean: cleanSet },
    plan: { empty: emptyPlan, clean: cleanPlan },
    checked: { empty: newSet, clean: cleanSet },
    settings: { empty: newMap, clean: mapCleaner(jsonClone) },
    earned: { empty: newMap, clean: mapCleaner(function (x) { return typeof x === 'number' ? cleanTime(x) || 1 : undefined; }) }
  };
  var NAMES = Object.keys(AREAS);

  function toPlain(v) {
    if (v instanceof Set) return Array.from(v);
    if (v instanceof Map) { var o = {}; v.forEach(function (x, k) { o[k] = x; }); return o; }
    return v;
  }

  // ---------- storage ----------
  var ls = null, persistent = false;
  try {
    ls = window.localStorage || null;
    if (ls) { ls.setItem(PREFIX + 'probe', '1'); ls.removeItem(PREFIX + 'probe'); persistent = true; }
  } catch (e) { /* blocked or full: reads below may still work */ }

  var state = {};
  function load(name) {
    var raw = null;
    try { raw = ls ? ls.getItem(PREFIX + name) : null; } catch (e) { raw = null; }
    if (typeof raw !== 'string') return AREAS[name].empty();
    var v = null;
    try { v = AREAS[name].clean(JSON.parse(raw), function () {}); } catch (e) { v = null; }
    if (v) return v;
    // Keep one copy of unreadable data rather than silently overwriting it.
    try { ls.setItem(PREFIX + 'damaged.' + name, raw); } catch (e) { /* no room */ }
    return AREAS[name].empty();
  }
  function write(name) {
    if (!ls) return;
    try { ls.setItem(PREFIX + name, JSON.stringify(toPlain(state[name]))); persistent = true; }
    catch (e) { persistent = false; }
  }
  NAMES.forEach(function (n) { state[n] = load(n); });

  // ---------- events ----------
  var listeners = [];
  function emit(area) {
    listeners.slice().forEach(function (fn) {
      try { fn({ area: area }); } catch (e) { if (typeof console !== 'undefined') console.error(e); }
    });
  }
  function changed(area) { write(area); emit(area); }

  try {
    window.addEventListener('storage', function (e) {
      if (e.key === null) { NAMES.forEach(function (n) { state[n] = AREAS[n].empty(); emit(n); }); return; }
      if (typeof e.key !== 'string' || e.key.indexOf(PREFIX) !== 0) return;
      var name = e.key.slice(PREFIX.length);
      if (NAMES.indexOf(name) < 0) return;
      state[name] = load(name);
      emit(name);
    });
  } catch (e) { /* not in a browser */ }

  // ---------- areas ----------
  function setApi(area) {
    return {
      has: function (k) { return state[area].has(k); },
      toggle: function (k) {
        if (!okKey(k)) return false;
        var on = !state[area].has(k);
        if (on) state[area].add(k); else state[area].delete(k);
        changed(area);
        return on;
      },
      all: function () { return Array.from(state[area]); },
      clear: function () { if (state[area].size) { state[area].clear(); changed(area); } }
    };
  }

  var favorites = setApi('favorites');
  favorites.all = function () { return Array.from(state.favorites).reverse(); };

  var cooked = {
    count: function (id) { var c = state.cooked.get(id); return c ? c.n : 0; },
    last: function (id) { var c = state.cooked.get(id); return c && c.last ? c.last : null; },
    add: function (id) {
      if (!okKey(id)) return 0;
      var n = cooked.count(id) + 1;
      state.cooked.delete(id); // re-insert so the newest is last
      state.cooked.set(id, { n: n, last: Date.now() });
      changed('cooked');
      return n;
    },
    remove: function (id) {
      var c = state.cooked.get(id);
      if (!c) return 0;
      if (c.n <= 1) state.cooked.delete(id); else state.cooked.set(id, { n: c.n - 1, last: c.last });
      changed('cooked');
      return cooked.count(id);
    },
    all: function () {
      var out = [];
      state.cooked.forEach(function (c, id) { out.push({ id: id, count: c.n, last: c.last || null }); });
      return out.reverse().sort(function (a, b) { return (b.last || 0) - (a.last || 0); });
    }
  };

  var rating = {
    get: function (id) { return state.rating.get(id) || 0; },
    set: function (id, n) {
      if (!okKey(id)) return 0;
      n = cleanRating(n);
      if (n === rating.get(id)) return n;
      if (n) state.rating.set(id, n); else state.rating.delete(id);
      changed('rating');
      return n;
    },
    all: function () { return toPlain(state.rating); }
  };

  var notes = {
    get: function (id) { return state.notes.get(id) || ''; },
    set: function (id, text) {
      if (!okKey(id)) return '';
      text = text === null || text === undefined ? '' : String(text).slice(0, MAX_NOTE);
      if (!text.trim()) text = '';
      if (text === notes.get(id)) return text;
      if (text) state.notes.set(id, text); else state.notes.delete(id);
      changed('notes');
      return text;
    },
    all: function () { return toPlain(state.notes); }
  };

  var plan = {
    get: function () {
      var out = {};
      DAYS.forEach(function (d) { out[d] = state.plan[d].map(function (e) { return { id: e.id, factor: e.factor }; }); });
      return out;
    },
    add: function (day, id, factor) {
      if (DAYS.indexOf(day) < 0 || !okKey(id) || state.plan[day].length >= MAX_PER_DAY) return false;
      state.plan[day].push({ id: id, factor: cleanFactor(factor) });
      changed('plan');
      return true;
    },
    remove: function (day, index) {
      if (DAYS.indexOf(day) < 0 || !Number.isInteger(index) || index < 0 || index >= state.plan[day].length) return false;
      state.plan[day].splice(index, 1);
      changed('plan');
      return true;
    },
    clear: function () { state.plan = emptyPlan(); changed('plan'); }
  };

  var settings = {
    get: function (k, dflt) { return state.settings.has(k) ? jsonClone(state.settings.get(k)) : dflt; },
    set: function (k, v) {
      if (!okKey(k)) return;
      v = jsonClone(v);
      if (v === undefined) state.settings.delete(k); else state.settings.set(k, v);
      changed('settings');
    }
  };

  // ---------- backup ----------
  function exportJSON() {
    var data = {};
    NAMES.forEach(function (n) { data[n] = toPlain(state[n]); });
    return JSON.stringify({ app: APP, version: 1, exportedAt: new Date().toISOString(), data: data }, null, 2);
  }
  // Replaces the areas present in the file. All or nothing: a bad file changes nothing. Never throws.
  function importJSON(str) {
    function fail(msg) { return { ok: false, error: msg, areas: [], skipped: 0 }; }
    if (typeof str !== 'string' || !str.trim()) return fail('That file is empty.');
    if (str.length > MAX_IMPORT) return fail('That file is too large to be a cookbook backup.');
    var doc;
    try { doc = JSON.parse(str.replace(/^\uFEFF/, '')); } catch (e) { return fail('That file is not valid JSON.'); }
    if (!isObj(doc) || doc.app !== APP || !Object.prototype.hasOwnProperty.call(doc, 'data') || !isObj(doc.data)) {
      return fail('That file is not a backup from this cookbook.');
    }
    if (doc.version !== 1) return fail('That backup was made by a different version of this cookbook.');
    var next = {}, skipped = 0, areas = [];
    for (var i = 0; i < NAMES.length; i++) {
      var n = NAMES[i];
      if (!Object.prototype.hasOwnProperty.call(doc.data, n)) continue;
      var v = AREAS[n].clean(doc.data[n], function () { skipped++; });
      if (!v) return fail('The "' + n + '" part of that backup is damaged.');
      next[n] = v;
      areas.push(n);
    }
    if (!areas.length) return fail('That backup has nothing in it.');
    areas.forEach(function (a) { state[a] = next[a]; write(a); });
    areas.forEach(emit);
    return { ok: true, error: null, areas: areas, skipped: skipped };
  }

  // ---------- progress ----------
  var TITLES = [
    'Kettle Minder', 'Crumb Sweeper', 'Turnip Peeler', 'Porridge Stirrer', 'Egg Basket Keeper',
    'Biscuit Cutter', 'Windowsill Baker', 'Keeper of the Ladle', 'Jam Shelf Captain', 'Orchard Cook',
    'Dumpling Whisperer', 'Harvest Table Host', 'Smokehouse Sage', 'Guardian of the Sourdough',
    'Barn Supper Maestro', 'Cook of Four Seasons', 'Legend of the Long Table'
  ];
  var TYPES = ['breakfast', 'main', 'soup', 'salad', 'side', 'pasta', 'bread', 'dessert', 'snack', 'drink', 'sauce'];

  function levelFor(xp) {
    var level = 1, needed = 60;
    while (xp >= needed) { xp -= needed; level++; needed = 60 + 30 * (level - 1); }
    return { level: level, into: xp, needed: needed };
  }

  function progress() {
    var total = 0, unique = 0, most = 0, cuisines = new Set(), types = new Set();
    var by = { bread: 0, dessert: 0, soup: 0, veg: 0, spicy: 0, hard: 0 };
    state.cooked.forEach(function (c, id) {
      total += c.n; unique++; most = Math.max(most, c.n);
      var r = CB.engine && CB.engine.get ? CB.engine.get(id) : null;
      if (!r) return;
      if (r.cuisine) cuisines.add(r.cuisine);
      if (TYPES.indexOf(r.type) >= 0) types.add(r.type);
      if (Object.prototype.hasOwnProperty.call(by, r.type)) by[r.type]++;
      if ((r.diets || []).some(function (d) { return d === 'vegetarian' || d === 'vegan'; })) by.veg++;
      if ((r.feels || []).indexOf('spicy') >= 0) by.spicy++;
      if (r.difficulty === 3) by.hard++;
    });
    var days = DAYS.filter(function (d) { return state.plan[d].length; }).length;

    var list = [
      ['first-pot', 'First Pot On', 'Cook your very first recipe.', 'pot', total, 1],
      ['regular', 'Apron Never Dries', 'Cook 10 dishes.', 'chef-hat', total, 10],
      ['hearth', 'The Hearth Stays Warm', 'Cook 50 dishes.', 'flame', total, 50],
      ['curious', 'Curious Spoon', 'Try 25 different recipes.', 'book', unique, 25],
      ['house-special', 'House Special', 'Cook the same recipe 5 times.', 'trophy', most, 5],
      ['neighbors', 'Over the Garden Fence', 'Cook from 5 different cuisines.', 'basket', cuisines.size, 5],
      ['far-fields', 'Far Fields, One Table', 'Cook from 12 different cuisines.', 'sun', cuisines.size, 12],
      ['flour', 'Flour on the Floorboards', 'Bake 5 different breads.', 'bread', by.bread, 5],
      ['sweet', 'Pie on the Windowsill', 'Make 10 different desserts.', 'pie', by.dessert, 10],
      ['ladle', 'Rainy Day Ladle', 'Simmer 5 different soups.', 'soup', by.soup, 5],
      ['garden', 'Straight From the Garden', 'Cook 10 different vegetarian recipes.', 'leaf', by.veg, 10],
      ['spicy', 'Smoke From the Ears', 'Survive 5 different spicy recipes.', 'pepper', by.spicy, 5],
      ['brave', 'Brave Little Whisk', 'Finish 3 of the hardest recipes.', 'timer', by.hard, 3],
      ['whole-larder', 'The Whole Larder', 'Cook at least one of every type of dish.', 'chest', types.size, TYPES.length],
      ['dog-ears', 'Dog-Eared Pages', 'Save 10 favorites.', 'heart', state.favorites.size, 10],
      ['margins', 'Scribbles in the Margins', 'Write notes on 5 recipes.', 'note', state.notes.size, 5],
      ['full-week', 'A Week Well Fed', 'Plan something for every day of the week.', 'calendar', days, 7]
    ];
    // Once earned, always earned: clearing the meal plan does not take a trophy away.
    var latched = false;
    var achievements = list.map(function (a) {
      var done = a[4] >= a[5];
      if (done && !state.earned.has(a[0])) { state.earned.set(a[0], Date.now()); latched = true; }
      done = done || state.earned.has(a[0]);
      return { id: a[0], name: a[1], desc: a[2], icon: a[3], done: done, progress: done ? a[5] : a[4], goal: a[5] };
    });
    if (latched) write('earned');

    var xp = total * 10 + unique * 15 + cuisines.size * 25;
    var lv = levelFor(xp);
    return {
      xp: xp, level: lv.level, title: TITLES[Math.min(lv.level, TITLES.length) - 1],
      intoLevel: lv.into, needed: lv.needed, achievements: achievements, cuisines: cuisines.size
    };
  }
  function rankFor(xp) { var l = levelFor(xp).level; return { level: l, title: TITLES[Math.min(l, TITLES.length) - 1] }; }

  CB.store = {
    DAYS: DAYS.slice(),
    favorites: favorites, cooked: cooked, rating: rating, notes: notes,
    pantry: setApi('pantry'), plan: plan, checked: setApi('checked'), settings: settings,
    on: function (fn) { if (typeof fn === 'function' && listeners.indexOf(fn) < 0) listeners.push(fn); },
    off: function (fn) { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); },
    // Picks up what other tabs saved, without waiting for their event.
    reload: function () { if (persistent) NAMES.forEach(function (n) { state[n] = load(n); }); },
    isPersistent: function () { return persistent; },
    exportJSON: exportJSON, importJSON: importJSON, progress: progress, rankFor: rankFor
  };
})(window.CB);
