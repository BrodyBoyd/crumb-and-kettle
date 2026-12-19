/* Shared UI helpers: DOM building, labels, sprites, toasts, tooltips, dialogs, formatting. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui = CB.ui || {};
  ui.SITE = 'Crumb & Kettle';
  ui.pages = ui.pages || {};

  /* ---------- DOM ---------- */
  // h('button.btn', {onclick, 'aria-label'}, child, 'text', [more]): strings always become text nodes.
  ui.h = function h(tag, props) {
    var parts = tag.split('.');
    var el = document.createElement(parts[0] || 'div');
    if (parts.length > 1) el.className = parts.slice(1).join(' ');
    var i = 2;
    if (props && typeof props === 'object' && !Array.isArray(props) && !(props instanceof Node)) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') { if (v) el.className += (el.className ? ' ' : '') + v; }
        else if (k === 'style') Object.keys(v).forEach(function (p) { el.style.setProperty(p, v[p]); });
        else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
        else if (k === 'value' || k === 'checked' || k === 'selected' || k === 'disabled') el[k] = v;
        else el.setAttribute(k, v === true ? '' : String(v));
      });
    } else i = 1;
    for (; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  };
  function append(el, c) {
    if (c === null || c === undefined || c === false || c === true) return;
    if (Array.isArray(c)) c.forEach(function (x) { append(el, x); });
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  ui.append = append;
  ui.clear = function (el) { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  ui.fill = function (el) {
    ui.clear(el);
    for (var i = 1; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  };
  var uid = 0;
  ui.uid = function (p) { return (p || 'u') + (++uid); };
  var h = ui.h;

  /* ---------- sprites ---------- */
  ui.icon = function (name, scale) {
    scale = scale || 2;
    var img = h('img.px', { alt: '', 'aria-hidden': 'true', width: 16 * scale, height: 16 * scale, draggable: 'false' });
    try { img.src = CB.sprites.url(name, 1); } catch (e) { img.style.visibility = 'hidden'; }
    return img;
  };
  ui.anim = function (name, scale, ms) {
    var frames = [];
    try { frames = CB.sprites.frames(name) || []; } catch (e) { /* no frames */ }
    var img = ui.icon(name, scale);
    if (frames.length) img.src = frames[0];
    if (frames.length > 1 && !ui.reduced()) {
      var i = 0;
      var t = setInterval(function () {
        if (!img.isConnected && i > 3) { clearInterval(t); return; }
        if (document.hidden) return;
        i++; img.src = frames[i % frames.length];
      }, ms || 600);
    }
    return img;
  };
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  ui.reduced = function () { return rm.matches; };

  /* ---------- labels ---------- */
  // [key, plural label, icon, singular label]
  ui.TYPES = [
    ['main', 'Main dishes', 'pot', 'Main dish'], ['pasta', 'Pasta & noodles', 'pasta', 'Pasta & noodles'], ['soup', 'Soups & stews', 'soup', 'Soup or stew'],
    ['salad', 'Salads', 'salad', 'Salad'], ['side', 'Side dishes', 'corn', 'Side dish'], ['breakfast', 'Breakfast', 'egg', 'Breakfast'],
    ['bread', 'Breads', 'bread', 'Bread'], ['dessert', 'Desserts', 'cake', 'Dessert'], ['snack', 'Snacks', 'cookie', 'Snack'],
    ['drink', 'Drinks', 'tea', 'Drink'], ['sauce', 'Sauces', 'sauce', 'Sauce']
  ];
  ui.FEELS = [
    ['cozy', 'Cozy', 'Blanket weather'], ['comfort', 'Comfort food', 'Like a warm hug'], ['quick', 'Quick', 'On the table soon'],
    ['fresh', 'Fresh', 'Crisp and bright'], ['hearty', 'Hearty', 'Fills you right up'], ['spicy', 'Spicy', 'Brings some heat'],
    ['light', 'Light', 'Nothing too heavy'], ['sweet', 'Sweet', 'For the sweet tooth'], ['indulgent', 'Indulgent', 'Go on, treat yourself'],
    ['fancy', 'Fancy', 'Worth laying the table'], ['adventurous', 'Adventurous', 'Try something new'], ['party', 'Party', 'Made for sharing']
  ];
  ui.DIETS = [['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['gluten-free', 'Gluten-free'], ['dairy-free', 'Dairy-free'], ['nut-free', 'Nut-free']];
  ui.DIFF = { 1: 'Easy', 2: 'Medium', 3: 'Challenging' };
  ui.SORTS = [['relevance', 'Best match'], ['name', 'Name, A to Z'], ['quickest', 'Quickest first'], ['fewest', 'Fewest ingredients'], ['rating', 'My ratings'], ['random', 'Shuffled']];
  ui.CATS = [['vegetable', 'Vegetables', 'carrot'], ['fruit', 'Fruit', 'apple'], ['meat', 'Meat', 'beef'], ['seafood', 'Seafood', 'fish'], ['dairy', 'Dairy & eggs', 'cheese'],
    ['grain', 'Grains & pasta', 'bread'], ['pantry', 'Pantry', 'flour'], ['spice', 'Herbs & spices', 'herb'], ['nut', 'Nuts & seeds', 'nut'], ['sweet', 'Sweet things', 'sugar'], ['drink', 'Drinks', 'tea'], ['other', 'Other', 'basket']];
  function look(list, key, col) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === key) return list[i][col];
    return key ? String(key).charAt(0).toUpperCase() + String(key).slice(1) : '';
  }
  ui.typeLabel = function (k) { return look(ui.TYPES, k, 1); };
  ui.typeOne = function (k) { return look(ui.TYPES, k, 3); };
  ui.feelLabel = function (k) { return look(ui.FEELS, k, 1); };
  ui.dietLabel = function (k) { return look(ui.DIETS, k, 1); };
  ui.catLabel = function (k) { return look(ui.CATS, k, 1); };
  ui.sortLabel = function (k) { return look(ui.SORTS, k, 1); };

  // These two have their own picture.
  ((CB.DATA && CB.DATA.ingredients) || []).forEach(function (i) { if (i.key === 'lime' || i.key === 'butter') i.icon = i.key; });

  var ingMap = null;
  ui.ing = function (key) {
    if (!ingMap) {
      ingMap = new Map();
      ((CB.DATA && CB.DATA.ingredients) || []).forEach(function (i) { ingMap.set(i.key, i); });
    }
    return ingMap.get(key) || null;
  };
  ui.ingLabel = function (key) { var i = ui.ing(key); return i ? i.label : String(key).replace(/-/g, ' '); };
  ui.ingIcon = function (key) { var i = ui.ing(key); return (i && i.icon) || 'basket'; };

  /* ---------- formatting ---------- */
  ui.mins = function (m) {
    if (m === null || m === undefined || !isFinite(m) || m <= 0) return '';
    if (m < 1) return Math.round(m * 60) + ' sec';
    m = Math.round(m);
    if (m < 60) return m + ' min';
    var hr = Math.floor(m / 60), r = m % 60;
    if (hr >= 24 && r === 0 && hr % 24 === 0) return (hr / 24) + (hr === 24 ? ' day' : ' days');
    if (hr >= 10) return Math.round(m / 60) + ' hr';
    return hr + ' hr' + (r ? ' ' + r + ' min' : '');
  };
  ui.timeText = function (r) {
    var t = ui.mins(r.totalMin);
    return t ? (r.timeEstimated ? 'about ' : '') + t : '';
  };
  ui.clock = function (s) {
    s = Math.max(0, Math.ceil(s));
    var H = Math.floor(s / 3600), M = Math.floor(s % 3600 / 60), S = s % 60;
    return (H ? H + ':' + String(M).padStart(2, '0') : M) + ':' + String(S).padStart(2, '0');
  };
  ui.num = function (n) { return Number(n || 0).toLocaleString('en'); };
  ui.plural = function (n, one, many) { return ui.num(n) + ' ' + (n === 1 ? one : (many || one + 's')); };
  ui.list = function (a, conj) {
    if (a.length < 2) return a.join('');
    return a.slice(0, -1).join(', ') + ' ' + (conj || 'and') + ' ' + a[a.length - 1];
  };
  ui.safeUrl = function (u) {
    if (!u) return null;
    try { var x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href : null; } catch (e) { return null; }
  };
  ui.debounce = function (fn, ms) {
    var t; return function () { var a = arguments, me = this; clearTimeout(t); t = setTimeout(function () { fn.apply(me, a); }, ms); };
  };
  ui.recipeHref = function (r) { return '#/recipe/' + encodeURIComponent(typeof r === 'string' ? r : r.id); };
  ui.say = function (msg) { var l = document.getElementById('live'); l.textContent = ''; setTimeout(function () { l.textContent = msg; }, 40); };

  /* ---------- per-visit memory (survives reload, not a new visit) ---------- */
  var mem = {};
  ui.session = {
    get: function (k, d) { try { var v = sessionStorage.getItem('ck.' + k); return v === null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } },
    set: function (k, v) { mem[k] = v; try { sessionStorage.setItem('ck.' + k, JSON.stringify(v)); } catch (e) { /* memory only */ } }
  };

  /* ---------- toasts ---------- */
  ui.toast = function (opts) {
    if (typeof opts === 'string') opts = { text: opts };
    var box = document.getElementById('toasts');
    while (box.children.length > 2) box.removeChild(box.firstChild);
    var t = h('div.toast', { class: opts.kind || '' },
      ui.icon(opts.icon || 'book', 2),
      h('div.toast-body', opts.title ? h('strong', opts.title) : null, h('span', opts.text)),
      opts.action ? h('button.toast-action', { type: 'button', onclick: function () { opts.action.fn(); kill(); } }, opts.action.label) : null);
    function kill() { if (!t.parentNode) return; t.classList.add('out'); setTimeout(function () { t.remove(); }, ui.reduced() ? 0 : 220); }
    box.appendChild(t);
    var ms = opts.ms || (opts.action ? 7000 : 3600), timer = setTimeout(kill, ms);
    t.addEventListener('pointerenter', function () { clearTimeout(timer); });
    t.addEventListener('pointerleave', function () { timer = setTimeout(kill, 1500); });
    return kill;
  };

  /* ---------- item tooltips (mouse only; everything in them is also on the page) ---------- */
  var tip, tipFor = null, tipTimer;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  ui.tip = function (el, build) { el._tip = build; return el; };
  function hideTip() { clearTimeout(tipTimer); tipFor = null; if (tip) tip.hidden = true; }
  ui.hideTip = hideTip;
  function place(x, y) {
    var w = tip.offsetWidth, ht = tip.offsetHeight, pad = 10;
    var left = x + 18, top = y + 18;
    if (left + w > document.documentElement.clientWidth - pad) left = x - w - 14;
    if (top + ht > innerHeight - pad) top = Math.max(pad, innerHeight - ht - pad);
    tip.style.transform = 'translate(' + Math.round(Math.max(pad, left)) + 'px,' + Math.round(top) + 'px)';
  }
  ui.initTips = function () {
    tip = document.getElementById('tip');
    var lx = 0, ly = 0;
    document.addEventListener('pointerover', function (e) {
      if (!fine.matches || e.pointerType === 'touch') return;
      var el = e.target;
      while (el && el !== document && !el._tip) el = el.parentNode;
      if (!el || el === document) return hideTip();
      if (el === tipFor) return;
      hideTip(); tipFor = el;
      tipTimer = setTimeout(function () {
        if (tipFor !== el || !el.isConnected) return;
        var c = el._tip(); if (!c) return;
        ui.fill(tip, c); tip.hidden = false; place(lx, ly);
      }, 260);
    });
    document.addEventListener('pointermove', function (e) { lx = e.clientX; ly = e.clientY; if (tipFor && !tip.hidden) place(lx, ly); }, { passive: true });
    document.addEventListener('pointerdown', hideTip, true);
    document.addEventListener('keydown', hideTip, true);
    addEventListener('scroll', hideTip, { passive: true });
  };

  /* ---------- dialogs ---------- */
  ui.dialog = function (title, build, opts) {
    opts = opts || {};
    var id = ui.uid('dlg');
    var d = h('dialog.dialog', { 'aria-labelledby': id, class: opts.class || '' });
    var close = function () { if (d.open) d.close(); };
    var body = h('div.dialog-body');
    ui.append(d, h('div.dialog-inner',
      h('div.dialog-head', h('h2', { id: id }, title), h('button.btn-icon', { type: 'button', 'aria-label': 'Close', onclick: close }, ui.icon('cross', 2))), body));
    ui.append(body, build(close, d));
    d.addEventListener('click', function (e) { if (e.target === d) close(); });
    d.addEventListener('close', function () { d.remove(); if (ui.currentDialog === close) ui.currentDialog = null; if (opts.onclose) opts.onclose(); });
    document.body.appendChild(d);
    d.showModal();
    // Start in the search box with a keyboard; on touch screens avoid popping up the keyboard.
    var box = fine.matches && body.querySelector('input[type="text"]'); if (box) box.focus();
    ui.currentDialog = close;
    return close;
  };

  /* ---------- plain actions ---------- */
  ui.copy = function (text) {
    function old() {
      var t = h('textarea', { style: { position: 'fixed', top: '0', opacity: '0' } }); t.value = text;
      document.body.appendChild(t); t.select(); var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { /* unsupported */ }
      t.remove(); return ok;
    }
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { return true; }, old);
    return Promise.resolve(old());
  };
  ui.toggleFav = function (id) {
    CB.store.favorites.toggle(id);
    var on = CB.store.favorites.has(id);
    ui.sound(on ? 'heart' : 'tap');
    if (on) ui.cat('love');
    var r = CB.engine.get(id);
    ui.toast({ icon: on ? 'heart' : 'heart-empty', text: (on ? 'Added to favorites: ' : 'Removed from favorites: ') + (r ? r.title : id), ms: 2400 });
    return on;
  };

  // Extra shopping items typed or added from recipes, kept beside the meal-plan list.
  ui.extras = {
    all: function () { var a = CB.store.settings.get('extraItems', []); return Array.isArray(a) ? a.filter(function (x) { return x && typeof x.text === 'string'; }) : []; },
    add: function (items) {
      var a = ui.extras.all(), n = 0;
      items.forEach(function (t) {
        t = String(t).trim().slice(0, 200);
        if (t && !a.some(function (x) { return x.text.toLowerCase() === t.toLowerCase(); })) { a.push({ text: t, done: false }); n++; }
      });
      CB.store.settings.set('extraItems', a); return n;
    },
    save: function (a) { CB.store.settings.set('extraItems', a); }
  };
})(window.CB);
