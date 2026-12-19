/* Start-up, routing, scroll memory, header and footer, season and sound settings. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h, main = document.getElementById('main');
  var page = null, shownHash = null, entry = null, views = {};
  var NAV = [['#/recipes', 'Recipes', 'book', 'browse'], ['#/pantry', 'Pantry', 'chest', 'pantry'], ['#/plan', 'Meal plan', 'calendar', 'plan'], ['#/shopping', 'Shopping', 'basket', 'shopping'], ['#/journal', 'Journal', 'trophy', 'journal']];

  /* ---------- routes ---------- */
  function parse(hash) {
    var m = /^#?\/?([^?]*)(?:\?(.*))?$/.exec(hash || '') || [], path = (m[1] || '').replace(/\/+$/, ''), params = new URLSearchParams(m[2] || '');
    if (path === '') return { name: 'home', params: params };
    if (path === 'recipes') return { name: 'browse', params: params };
    if (['pantry', 'plan', 'shopping', 'journal'].indexOf(path) >= 0) return { name: path, params: params };
    if (path.indexOf('recipe/') === 0) { var id = path.slice(7); try { id = decodeURIComponent(id); } catch (e) { /* use as is */ } return { name: 'recipe', id: id, params: params }; }
    return { name: 'missing', params: params };
  }
  ui.pages.missing = { title: 'Page not found', render: function (root) { ui.append(root, h('div.wrap', h('div.panel', ui.empty('leaf', 'There is no page here', 'The link may be old or mistyped.', h('a.btn.primary', { href: '#/' }, 'Go to the front page'))))); } };

  /* Each history entry remembers its scroll position and how many cards were drawn. */
  ui.view = { y: 0, shown: 0 };
  function newKey() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function keep() {
    if (!entry) return;
    views[entry] = { y: ui.view.y, shown: ui.view.shown };
    var k = Object.keys(views); if (k.length > 80) delete views[k[0]];
    ui.session.set('views', views);
  }
  // opts: replace, silent (address only, page already knows), state (extra history state)
  ui.go = function (hash, opts) {
    opts = opts || {};
    if (hash === shownHash && !opts.silent) { if (!opts.replace) scrollTo({ top: 0, behavior: ui.reduced() ? 'auto' : 'smooth' }); return; }
    keep();
    var st = history.state || {}, depth = (st.depth || 0) + (opts.replace ? 0 : 1), key = opts.replace ? (st.k || newKey()) : newKey();
    history[opts.replace ? 'replaceState' : 'pushState'](Object.assign({ k: key, depth: depth }, opts.state || {}), '', hash);
    entry = key; shownHash = hash;
    if (!opts.silent) show(null);
  };
  ui.back = function (fallback) { if (history.state && history.state.depth > 0) history.back(); else ui.go(fallback, { replace: true }); };
  ui.refresh = function () { var y = scrollY; show({ y: y, shown: ui.view.shown }, true); };

  function show(restore, force) {
    var r = parse(location.hash), name = r.name, p = ui.pages[name], ctx = { id: r.id, params: r.params, restore: restore };
    if (ui.currentDialog) ui.currentDialog();
    ui.hideTip();
    var go = function () {
      if (!force && page === name && p.update && p.update(ctx)) { if (restore) { scrollTo(0, restore.y); ui.view.y = restore.y; } nav(name); return; }
      if (page && ui.pages[page].leave) ui.pages[page].leave();
      ui.clear(main); page = name; ui.view = { y: 0, shown: 0 };
      var root = h('div.route', { class: 'route-' + name }); main.appendChild(root);
      if (p.title) ui.setTitle(name === 'home' ? ui.SITE + ': a farmhouse cookbook' : p.title + ' · ' + ui.SITE);
      try { p.render(root, ctx); }
      catch (e) {
        console.error(e);
        ui.fill(root, h('div.wrap', h('div.panel', ui.empty('pot', 'This page did not open', 'Something went wrong while drawing it. Your saved recipes and notes are safe.', [h('button.btn.primary', { type: 'button', onclick: function () { location.reload(); } }, 'Try again'), h('a.btn', { href: '#/' }, 'Go to the front page')]))));
      }
      var y = restore ? restore.y : 0; ui.view.y = y; scrollTo(0, y);
      if (y) requestAnimationFrame(function () { scrollTo(0, y); });
      if (!restore && !force && started && !ui.cook.isOpen()) { var t = root.querySelector('h1') || main; t.focus({ preventScroll: true }); }
      nav(name);
    };
    go();
  }
  var TITLES = { pantry: 'What can I make?', plan: 'Meal plan', shopping: 'Shopping list' };
  Object.keys(TITLES).forEach(function (k) { if (ui.pages[k]) ui.pages[k].title = TITLES[k]; });
  function nav(name) {
    document.querySelectorAll('[data-nav]').forEach(function (a) { if (a.getAttribute('data-nav') === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.setAttribute('data-page', name);
  }

  addEventListener('popstate', function () {
    if (location.hash === '#main') return;
    keep();
    var st = history.state;
    if (!st || !st.k) { st = { k: newKey(), depth: 0 }; history.replaceState(st, ''); }
    entry = st.k; shownHash = location.hash || '#/';
    show(views[entry] || { y: 0, shown: 0 });
  });
  addEventListener('scroll', function () { if (!document.documentElement.classList.contains('locked')) ui.view.y = scrollY; }, { passive: true });
  addEventListener('pagehide', keep);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    var href = a.getAttribute('href');
    if (href === '#main') { main.focus(); main.scrollIntoView(); return; }
    ui.sound('page'); ui.go(href);
  });

  /* ---------- season and time of day ---------- */
  var SEASONS = [['auto', 'By date'], ['spring', 'Spring'], ['summer', 'Summer'], ['autumn', 'Autumn'], ['winter', 'Winter']];
  var TIMES = [['auto', 'By clock'], ['morning', 'Morning'], ['day', 'Day'], ['evening', 'Evening'], ['night', 'Night']];
  function pick(list, k) { var v = CB.store.settings.get(k, 'auto'); return list.some(function (x) { return x[0] === v; }) ? v : 'auto'; }
  ui.season = {
    season: function () { var v = pick(SEASONS, 'season'); return v !== 'auto' ? v : ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][new Date().getMonth()]; },
    time: function () { var v = pick(TIMES, 'time'), H = new Date().getHours(); return v !== 'auto' ? v : H < 5 || H >= 21 ? 'night' : H < 10 ? 'morning' : H < 17 ? 'day' : 'evening'; },
    apply: function () {
      var d = document.documentElement; d.dataset.season = ui.season.season(); d.dataset.time = ui.season.time();
      var i = document.getElementById('season-icon'); if (i) ui.fill(i, ui.icon(d.dataset.time === 'night' ? 'moon' : { spring: 'flower', summer: 'sun', autumn: 'leaf', winter: 'snowflake' }[d.dataset.season], 2));
      if (page === 'home') ui.pages.home.reseason();
    }
  };
  function settings() {
    ui.dialog('Season, time and sound', function () {
      function group(title, list, key) {
        var box = h('div.chips');
        (function paint(focus) {
          ui.fill(box, list.map(function (x) { return h('button.chip', { type: 'button', 'aria-pressed': String(pick(list, key) === x[0]), onclick: function () { CB.store.settings.set(key, x[0]); ui.sound('pick'); ui.season.apply(); paint(true); } }, x[1]); }));
          if (focus) box.querySelector('[aria-pressed="true"]').focus();
        })();
        return h('section.fgroup', h('h3', title), box);
      }
      var snd = h('button.chip', { type: 'button', onclick: function () { CB.store.settings.set('sound', !CB.store.settings.get('sound', false)); paint(); ui.sound('heart'); } });
      function paint() { var on = CB.store.settings.get('sound', false); snd.setAttribute('aria-pressed', String(!!on)); snd.textContent = on ? 'Sound effects on' : 'Sound effects off'; }
      paint();
      return [group('Season', SEASONS, 'season'), group('Time of day', TIMES, 'time'),
        h('section.fgroup', h('h3', 'Sound'), h('div.chips', snd, h('button.chip', { type: 'button', onclick: function () { ui.unlockAudio().then(function (ok) { if (!ok || !ui.ring(0)) ui.toast('This browser is not allowing sound right now.'); }); } }, ui.icon('timer', 1), 'Test the timer alarm')), h('p.fine', 'Kitchen timers always ring, even with sound effects off.'))];
    });
  }

  /* ---------- frame ---------- */
  function link(n, cls) { return h('a', { href: n[0], 'data-nav': n[3], class: cls }, ui.icon(n[2], 2), h('span', n[1])); }
  function chrome() {
    ui.append(document.getElementById('topbar'), h('div.topbar-in',
      h('a.brand', { href: '#/', 'data-nav': 'home' }, ui.icon('pot', 2), h('span', ui.SITE)),
      h('nav.topnav', { 'aria-label': 'Main' }, NAV.map(function (n) { return link(n, 'topnav-a'); })),
      h('div.tools', ui.catButton(3), ui.accountButton(), h('button.btn-icon', { type: 'button', 'aria-label': 'Season, time and sound', onclick: settings }, h('span', { id: 'season-icon' })))));
    ui.append(document.getElementById('tabbar'), NAV.map(function (n) { return link(n, 'tab-a'); }));
    ui.append(document.getElementById('footer'), h('div.wrap',
      h('p', 'Recipes and photos from ', h('a', { href: 'https://www.themealdb.com/', target: '_blank', rel: 'noopener noreferrer' }, 'TheMealDB'), ', and from a public-domain collection. Each recipe page credits its source.'),
      h('p', 'Times marked “about” are estimates. Diet tags come from ingredient lists, so check labels if you have an allergy.')));
  }

  var started = false;
  function start() {
    var missing = ['DATA', 'sprites', 'store', 'engine'].filter(function (k) { return !CB[k]; });
    if (missing.length) { ui.fill(main, h('div.boot', h('p.boot-title', 'The cookbook could not open'), h('p', 'Some of its files are missing (' + missing.join(', ') + '). Keep index.html together with its js and css folders.'))); return; }
    CB.engine.init(CB.DATA);
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    views = ui.session.get('views', {}) || {};
    chrome(); ui.season.apply(); ui.initTips(); ui.timers.init(); ui.watchProgress(); ui.initAccount();
    var st = history.state; if (!st || !st.k) { st = { k: newKey(), depth: 0 }; history.replaceState(st, '', location.hash || '#/'); }
    entry = st.k; shownHash = location.hash || '#/';
    show(views[entry] || null); started = true;
    setInterval(ui.season.apply, 300000);
  }
  start();
})(window.CB);
