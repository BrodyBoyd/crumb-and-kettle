/* Browse: every filter lives in the URL, so Back, reload and sharing a link all work. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h;

  /* ---------- query <-> URL ---------- */
  var LISTS = [['include', 'with'], ['exclude', 'without'], ['types', 'type'], ['feels', 'feel'], ['cuisines', 'cuisine'], ['diets', 'diet'], ['difficulty', 'level']];
  var FLAGS = [['favoritesOnly', 'fav'], ['cookedOnly', 'cooked'], ['hasPhoto', 'photo']];
  var known = function (list) { return function (k) { return list.some(function (x) { return x[0] === k; }); }; };
  ui.q = {
    parse: function (p) {
      var q = { text: (p.get('q') || '').slice(0, 200), maxMin: null, sort: '', seed: null };
      LISTS.forEach(function (l) {
        q[l[0]] = (p.get(l[1]) || '').split(',').map(function (s) { return s.trim(); }).filter(function (s, i, a) { return s && a.indexOf(s) === i; });
      });
      q.types = q.types.filter(known(ui.TYPES)); q.feels = q.feels.filter(known(ui.FEELS)); q.diets = q.diets.filter(known(ui.DIETS));
      q.difficulty = q.difficulty.map(Number).filter(function (n) { return n >= 1 && n <= 3; });
      FLAGS.forEach(function (f) { q[f[0]] = p.get(f[1]) === '1'; });
      var m = parseInt(p.get('max'), 10); if (m > 0) q.maxMin = m;
      if (ui.SORTS.some(function (s) { return s[0] === p.get('sort'); })) q.sort = p.get('sort');
      var s = parseInt(p.get('seed'), 10); if (s >= 0) q.seed = s;
      return q;
    },
    href: function (q) {
      var out = [];
      function put(k, v) { out.push(k + '=' + encodeURIComponent(v).replace(/%2C/g, ',').replace(/%20/g, '+')); }
      if (q.text) put('q', q.text);
      LISTS.forEach(function (l) { if (q[l[0]] && q[l[0]].length) put(l[1], q[l[0]].join(',')); });
      if (q.maxMin) put('max', q.maxMin);
      FLAGS.forEach(function (f) { if (q[f[0]]) put(f[1], 1); });
      if (q.sort) put('sort', q.sort);
      if (q.sort === 'random' && q.seed !== null && q.seed !== undefined) put('seed', q.seed);
      return '#/recipes' + (out.length ? '?' + out.join('&') : '');
    },
    // What the engine should run.
    run: function (q) { return CB.engine.search(Object.assign({}, q, { sort: q.sort || 'relevance' })); },
    copy: function (q) {
      var c = Object.assign({}, q); LISTS.forEach(function (l) { c[l[0]] = (q[l[0]] || []).slice(); }); return c;
    },
    // Every active filter with a way to take it off.
    active: function (q) {
      var a = [];
      function list(name, label, icon) {
        (q[name] || []).forEach(function (v) { a.push({ label: label(v), icon: icon && icon(v), no: name === 'exclude', off: function (c) { c[name] = c[name].filter(function (x) { return x !== v; }); } }); });
      }
      if (q.text) a.push({ label: '“' + q.text + '”', icon: 'magnifier', off: function (c) { c.text = ''; } });
      list('include', function (k) { return 'With ' + ui.ingLabel(k).toLowerCase(); }, ui.ingIcon);
      list('exclude', function (k) { return 'No ' + ui.ingLabel(k).toLowerCase(); }, ui.ingIcon);
      list('types', ui.typeLabel); list('feels', ui.feelLabel, function (f) { return 'feel-' + f; });
      if (q.maxMin) a.push({ label: 'Up to ' + ui.mins(q.maxMin), icon: 'clock', off: function (c) { c.maxMin = null; } });
      list('cuisines', String); list('diets', ui.dietLabel); list('difficulty', function (d) { return ui.DIFF[d]; });
      if (q.favoritesOnly) a.push({ label: 'Favorites', icon: 'heart', off: function (c) { c.favoritesOnly = false; } });
      if (q.cookedOnly) a.push({ label: 'Cooked before', icon: 'chef-hat', off: function (c) { c.cookedOnly = false; } });
      if (q.hasPhoto) a.push({ label: 'Has a photo', off: function (c) { c.hasPhoto = false; } });
      return a;
    }
  };

  var B = null; // live page state

  function build(root, q, restore) {
    var b = B = { q: q, drawer: false, typing: false };
    var results = b.results = h('div'), chips = b.chips = h('div.chips.active-chips'), count = b.count = h('p.result-count', { role: 'status' });

    b.search = ui.combo({
      label: 'Search recipes', placeholder: 'Dish or ingredient', value: q.text, class: 'big',
      oninput: ui.debounce(function (t) { if (B !== b || t === b.q.text) return; change(function (c) { c.text = t; }, true); }, 160),
      onsubmit: function (t) { if (t !== b.q.text) change(function (c) { c.text = t; }, true); scrollToResults(); }
    });
    b.sort = h('select', { 'aria-label': 'Sort recipes', onchange: function () {
      var v = this.value; change(function (c) { c.sort = v; if (v === 'random') c.seed = Math.floor(Math.random() * 1e6); });
    } }, ui.SORTS.map(function (s) { return h('option', { value: s[0] }, s[1]); }));
    b.shuffle = h('button.btn', { type: 'button', onclick: function () { change(function (c) { c.seed = Math.floor(Math.random() * 1e6); }, true); } }, ui.icon('dice', 2), 'Shuffle again');
    b.filterBtn = h('button.btn.filter-open', { type: 'button', 'aria-haspopup': 'dialog', onclick: openDrawer });

    /* filter groups: built once, then only their counts and pressed states change */
    b.groups = [];
    function toggles(title, name, opts, facet, more) {
      var btns = opts.map(function (o) {
        var c = h('span.count');
        var el = h('button.chip', { type: 'button', 'aria-pressed': 'false', onclick: function () {
          ui.sound('pick');
          change(function (q2) { var a = q2[name], i = a.indexOf(o[0]); if (i >= 0) a.splice(i, 1); else a.push(o[0]); });
        } }, o[2] ? ui.icon(o[2], 1) : null, o[1], c);
        return { key: o[0], el: el, count: c };
      });
      var box = h('div.chips', btns.map(function (x) { return x.el; })), open = false;
      var moreBtn = more && btns.length > more ? h('button.linkish', { type: 'button', onclick: function () { open = !open; paint(); } }) : null;
      function paint(q2, f) {
        btns.forEach(function (x, i) {
          if (f) {
            var on = b.q[name].indexOf(x.key) >= 0, n = (f[facet] && f[facet][x.key]) || 0;
            x.el.setAttribute('aria-pressed', String(on)); x.on = on;
            x.count.textContent = ui.num(n); x.el.disabled = !on && n === 0;
          }
          x.el.hidden = !!more && !open && i >= more && !x.on;
        });
        if (moreBtn) moreBtn.textContent = open ? 'Show fewer' : 'Show all ' + btns.length;
      }
      b.groups.push(paint);
      return h('section.fgroup', h('h3', title), box, moreBtn);
    }

    var slots = h('div.slots.side-slots'), outs = h('div.chips');
    b.groups.push(function (q2, f) {
      var focus = document.activeElement && slots.contains(document.activeElement) ? document.activeElement.getAttribute('data-key') : null;
      var pop = Object.keys(f.ingredients).filter(function (k) { return f.ingredients[k] > 0 && q2.include.indexOf(k) < 0 && q2.exclude.indexOf(k) < 0 && !ui.isDull(k) && ui.ing(k); })
        .sort(function (a, c) { return f.ingredients[c] - f.ingredients[a]; }).slice(0, Math.max(3, 12 - q2.include.length));
      ui.fill(slots, q2.include.concat(pop).map(function (k) {
        var on = q2.include.indexOf(k) >= 0;
        return ui.slot(ui.ing(k) || { key: k, label: ui.ingLabel(k), icon: 'basket' }, on, function () { change(function (c) { var i = c.include.indexOf(k); if (i >= 0) c.include.splice(i, 1); else c.include.push(k); }); }, { scale: 2, count: on ? undefined : f.ingredients[k] });
      }));
      if (focus) { var s = slots.querySelector('[data-key="' + CSS.escape(focus) + '"]'); if (s) s.focus({ preventScroll: true }); }
      ui.fill(outs, q2.exclude.map(function (k) { return h('button.chip.no', { type: 'button', 'aria-label': 'Stop leaving out ' + ui.ingLabel(k), onclick: function () { change(function (c) { c.exclude = c.exclude.filter(function (x) { return x !== k; }); }); } }, ui.icon(ui.ingIcon(k), 1), ui.ingLabel(k), ui.icon('cross', 1)); }));
    });
    var used = function () { return b.q.include.concat(b.q.exclude); };
    var times = [[null, 'Any'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [120, '2 hours']].map(function (t) {
      return { v: t[0], el: h('button.chip', { type: 'button', onclick: function () { ui.sound('pick'); change(function (c) { c.maxMin = t[0]; }); } }, t[1]) };
    });
    b.groups.push(function (q2) { times.forEach(function (t) { t.el.setAttribute('aria-pressed', String(t.v === q2.maxMin)); }); });
    var flags = [['favoritesOnly', 'Favorites', 'heart'], ['cookedOnly', 'Cooked before', 'chef-hat'], ['hasPhoto', 'Has a photo', null]].map(function (x) {
      return { k: x[0], el: h('button.chip', { type: 'button', onclick: function () { ui.sound('pick'); change(function (c) { c[x[0]] = !c[x[0]]; }); } }, x[2] ? ui.icon(x[2], 1) : null, x[1]) };
    });
    b.groups.push(function (q2) { flags.forEach(function (x) { x.el.setAttribute('aria-pressed', String(!!q2[x.k])); }); });
    var all = CB.engine.facets({}), cuisines = Object.keys(all.cuisines).filter(function (c) { return all.cuisines[c] > 0; }).sort(function (x, y) { return all.cuisines[y] - all.cuisines[x] || x.localeCompare(y); });

    b.done = h('button.btn.primary', { type: 'button', onclick: function () { closeDrawer(); scrollToResults(); } });
    b.reset = h('button.btn', { type: 'button', onclick: clearAll }, 'Clear all');
    b.aside = h('aside.filters.panel', { 'aria-label': 'Filters' },
      h('div.drawer-head', h('h2', { tabindex: '-1' }, 'Filters'), h('button.btn-icon', { type: 'button', 'aria-label': 'Close filters', onclick: closeDrawer }, ui.icon('cross', 2))),
      h('div.filters-scroll',
        h('section.fgroup', h('h3', 'Ingredients to use'),
          ui.ingredientCombo({ label: 'Ingredient to use', placeholder: 'Add an ingredient', skip: used, onpick: function (k) { change(function (c) { c.include.push(k); }); } }),
          slots),
        h('section.fgroup', h('h3', 'Ingredients to leave out'),
          ui.ingredientCombo({ label: 'Ingredient to leave out', placeholder: 'Leave something out', icon: 'minus', skip: used, onpick: function (k) { change(function (c) { c.exclude.push(k); }); } }), outs),
        toggles('Kind of dish', 'types', ui.TYPES.map(function (t) { return [t[0], t[1], t[2]]; }), 'types'),
        toggles('Feel', 'feels', ui.FEELS.map(function (t) { return [t[0], t[1], 'feel-' + t[0]]; }), 'feels'),
        h('section.fgroup', h('h3', 'Ready in'), h('div.chips', times.map(function (t) { return t.el; }))),
        toggles('Diet', 'diets', ui.DIETS, 'diets'),
        h('p.fine', 'Diet tags are worked out from the ingredient list. Check labels if you have an allergy.'),
        toggles('Cuisine', 'cuisines', cuisines.map(function (c) { return [c, c]; }), 'cuisines', 10),
        toggles('Difficulty', 'difficulty', [[1, 'Easy'], [2, 'Medium'], [3, 'Challenging']], 'difficulty'),
        h('section.fgroup', h('h3', 'Only show'), h('div.chips', flags.map(function (t) { return t.el; })))),
      h('div.drawer-foot', b.reset, b.done));
    b.shade = h('div.shade', { hidden: true, onclick: closeDrawer });
    b.aside.addEventListener('keydown', function (e) { if (e.key === 'Escape' && b.drawer && !e.defaultPrevented) closeDrawer(); });

    b.main = h('section.results', { 'aria-label': 'Recipes' },
      h('div.browse-bar.panel.wood', { role: 'search' }, b.search, h('div.browse-tools', b.filterBtn, h('label.sort', h('span', 'Sort by'), b.sort), b.shuffle)),
      h('div.result-head', count, chips), results);
    ui.append(root, h('div.wrap', ui.pageHead('Find a recipe'), h('div.browse', b.aside, b.shade, b.main)));
    paint(restore);
  }

  function paint(restore) {
    var b = B, q = b.q, t0 = performance.now();
    var list = ui.q.run(q), f = CB.engine.facets(q), act = ui.q.active(q);
    b.ms = performance.now() - t0;
    b.groups.forEach(function (g) { g(q, f); });
    b.search.setValue(q.text);
    b.sort.value = q.sort || 'relevance';
    b.shuffle.hidden = q.sort !== 'random';
    ui.fill(b.filterBtn, ui.icon('basket', 2), 'Filters' + (act.length ? ' (' + act.length + ')' : ''));
    b.count.textContent = ui.plural(list.length, 'recipe');
    b.done.textContent = list.length ? 'Show ' + ui.plural(list.length, 'recipe') : 'No recipes match';
    b.reset.disabled = !act.length;
    ui.fill(b.chips, act.map(function (a) {
      return h('button.chip.on', { type: 'button', class: a.no ? 'no' : '', 'aria-label': 'Remove filter: ' + a.label, onclick: function () { change(a.off); } }, a.icon ? ui.icon(a.icon, 1) : null, a.label, ui.icon('cross', 1));
    }), act.length > 1 ? h('button.linkish', { type: 'button', onclick: clearAll }, 'Clear all') : null);

    if (list.length) ui.fill(b.results, ui.growGrid(list, function (r) { return ui.card(r); }, { start: restore && restore.shown, onshown: function (n) { ui.view.shown = n; } }));
    else { zero(b, q, act); ui.cat('none'); }
    ui.setTitle((act.length ? act.slice(0, 3).map(function (a) { return a.label; }).join(', ') : 'All recipes') + ' · ' + ui.SITE);
  }

  function zero(b, q, act) {
    var ways = act.map(function (a) { var c = ui.q.copy(q); a.off(c); return { a: a, n: ui.q.run(c).length }; }).filter(function (w) { return w.n > 0; }).sort(function (x, y) { return y.n - x.n; }).slice(0, 4);
    ui.fill(b.results, h('div.panel', ui.empty('basket', 'No recipes match all of that',
      ways.length ? 'Taking away one filter would help:' : act.length > 1 ? 'Even with one filter fewer there is nothing. Try starting again.' : 'Check the spelling, or try a single ingredient.',
      ways.map(function (w) { return h('button.btn', { type: 'button', onclick: function () { change(w.a.off); } }, 'Remove ' + w.a.label, h('small', ui.plural(w.n, 'recipe'))); })
        .concat(h('button.btn', { class: ways.length ? '' : 'primary', type: 'button', onclick: clearAll }, 'Clear all filters')))));
  }

  function change(fn, typing) {
    var b = B, c = ui.q.copy(b.q); fn(c);
    var href = ui.q.href(c), same = href === ui.q.href(b.q);
    b.q = c; if (same) return;
    // Typing, and choices made inside the mobile drawer, count as one step for the Back button.
    ui.go(href, { silent: true, replace: b.drawer || (typing && b.typing), state: b.drawer ? { drawer: 1 } : null });
    b.typing = !!typing;
    paint();
    if (!b.drawer) { var top = b.main.getBoundingClientRect().top; if (top < -40) scrollToResults(); }
  }
  function clearAll() { change(function (c) { LISTS.forEach(function (l) { c[l[0]] = []; }); FLAGS.forEach(function (f) { c[f[0]] = false; }); c.text = ''; c.maxMin = null; }); B.search.input.value = ''; B.search.setValue(''); }
  function scrollToResults() {
    var y = B.main.getBoundingClientRect().top + scrollY - document.getElementById('topbar').offsetHeight - 12;
    if (scrollY > y) scrollTo(0, y);
  }

  function setDrawer(on) {
    var b = B; b.drawer = on;
    b.aside.classList.toggle('open', on); b.shade.hidden = !on;
    document.documentElement.classList.toggle('locked', on);
    [b.main, document.getElementById('topbar'), document.getElementById('tabbar'), document.getElementById('footer')].forEach(function (e) { e.inert = on; });
    if (on) { b.aside.setAttribute('role', 'dialog'); b.aside.setAttribute('aria-modal', 'true'); b.aside.querySelector('h2').focus(); }
    else { b.aside.removeAttribute('role'); b.aside.removeAttribute('aria-modal'); b.filterBtn.focus({ preventScroll: true }); }
  }
  function openDrawer() { ui.go(ui.q.href(B.q), { silent: true, state: { drawer: 1 } }); setDrawer(true); }
  function closeDrawer() { if (!B.drawer) return; setDrawer(false); ui.go(ui.q.href(B.q), { silent: true, replace: true }); }

  ui.pages.browse = {
    render: function (root, ctx) { build(root, ui.q.parse(ctx.params), ctx.restore); },
    // Back or Forward between two filter states: redraw in place.
    update: function (ctx) {
      if (B.drawer) {
        setDrawer(false);
        var mine = ui.q.href(B.q);
        if (mine !== ui.q.href(ui.q.parse(ctx.params))) ui.go(mine, { silent: true });
        return true;
      }
      B.q = ui.q.parse(ctx.params); B.typing = false; B.search.input.value = B.q.text; paint(ctx.restore); return true;
    },
    leave: function () { if (B && B.drawer) setDrawer(false); B = null; }
  };
})(window.CB);
