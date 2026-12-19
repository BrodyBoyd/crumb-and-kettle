/* Home: animated scene, search, pick-your-ingredients, recipe of the day, feels, types, cuisines. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h, scene = null;
  var DULL = { salt: 1, water: 1, sugar: 1, 'black-pepper': 1, pepper: 1, oil: 1, 'olive-oil': 1, 'vegetable-oil': 1, flour: 1, 'baking-powder': 1, 'baking-soda': 1, ice: 1 };
  ui.isDull = function (k) { return !!DULL[k]; };

  function popular(n) {
    var per = {}, out = [];
    CB.DATA.ingredients.some(function (i) {
      if (DULL[i.key] || ['spice', 'pantry', 'drink', 'other', 'sweet'].indexOf(i.category) >= 0) return false;
      per[i.category] = (per[i.category] || 0) + 1;
      if (per[i.category] <= n / 3) out.push(i);
      return out.length >= n;
    });
    return out;
  }

  ui.searchSuggestions = function (q) {
    if (q.length < 2) return [];
    var ings = CB.engine.suggestIngredients(q, 3).map(function (i) { return { label: 'Recipes with ' + i.label.toLowerCase(), note: ui.num(i.count), icon: i.icon, value: '#/recipes?with=' + encodeURIComponent(i.key) }; });
    var recs = CB.engine.search({ text: q }).slice(0, 5).map(function (r) { return { label: r.title, note: ui.typeOne(r.type), icon: r.icon, value: ui.recipeHref(r) }; });
    return ings.slice(0, 2).concat(recs);
  };
  ui.surprise = function (q) {
    var r = CB.engine.random(q || { hasPhoto: true }) || CB.engine.random({});
    if (!r) return;
    ui.sound('page'); ui.cat('surprise'); ui.go(ui.recipeHref(r));
  };

  function feature(r) {
    var t = ui.timeText(r);
    return h('section.panel.daily', { 'aria-labelledby': 'daily-h' },
      h('h2.ribbon', { id: 'daily-h' }, 'Recipe of the day'),
      h('a.daily-link', { href: ui.recipeHref(r) }, ui.photo(r, 'wide'),
        h('div.daily-text', h('h3', r.title),
          h('p.card-kind', [ui.typeOne(r.type), r.cuisine, t].filter(Boolean).join(' · ')),
          h('p.feel-line', r.feels.map(function (f) { return h('span.tag', ui.icon('feel-' + f, 1), ui.feelLabel(f)); })))));
  }

  function slotsPanel() {
    var chosen = ui.session.get('homePick', []).filter(ui.ing), base = popular(24);
    var grid = h('div.slots.home-slots'), bar = h('div.pick-bar');
    function toggle(k) {
      var i = chosen.indexOf(k);
      if (i >= 0) chosen.splice(i, 1); else chosen.push(k);
      ui.session.set('homePick', chosen);
      var b = grid.querySelector('[data-key="' + CSS.escape(k) + '"]');
      if (b) ui.setSlot(b, i < 0); else draw();
      paint();
    }
    function draw() {
      var extra = chosen.filter(function (k) { return !base.some(function (b) { return b.key === k; }); }).map(ui.ing);
      ui.fill(grid, extra.concat(base).map(function (i) { return ui.slot(i, chosen.indexOf(i.key) >= 0, toggle); }));
    }
    function paint() {
      if (!chosen.length) return ui.fill(bar, h('p', 'Tap one or more to see what you could cook.'), h('a.btn', { href: '#/pantry' }, 'See every ingredient'));
      var n = CB.engine.search({ include: chosen }).length, names = ui.list(chosen.map(ui.ingLabel)).toLowerCase();
      ui.fill(bar,
        h('p', { 'aria-live': 'polite' }, n ? [h('strong', ui.plural(n, 'recipe')), ' with ' + names + '.'] : 'Nothing uses ' + names + ' all together. The pantry page finds near matches.'),
        n ? h('a.btn.primary', { href: ui.q.href({ include: chosen }) }, 'Show ' + ui.plural(n, 'recipe'))
          : h('button.btn.primary', { type: 'button', onclick: function () { var have = CB.store.pantry.all(); chosen.forEach(function (k) { if (have.indexOf(k) < 0) CB.store.pantry.toggle(k); }); ui.go('#/pantry'); } }, 'Find near matches'),
        h('button.btn', { type: 'button', onclick: function () { chosen = []; ui.session.set('homePick', chosen); draw(); paint(); } }, 'Clear'));
    }
    draw(); paint();
    return h('section.panel.pick', { 'aria-labelledby': 'pick-h' },
      h('h2', { id: 'pick-h' }, 'What would you like to cook with?'),
      ui.ingredientCombo({ label: 'Add an ingredient', placeholder: 'Type an ingredient', skip: function () { return chosen; }, onpick: function (k) { if (chosen.indexOf(k) < 0) toggle(k); } }),
      grid, bar);
  }

  function shelf(title, recipes, href, linkText) {
    if (!recipes.length) return null;
    return h('section.shelf', h('div.section-head', h('h2', title), href ? h('a', { href: href }, linkText) : null), h('div.grid.grid-4', recipes.map(function (r) { return ui.card(r); })));
  }

  var MOOD = {
    spring: ['fresh', 'Fresh ideas for spring'], summer: ['light', 'Light plates for summer'], autumn: ['cozy', 'Cozy cooking for autumn'], winter: ['hearty', 'Hearty suppers for winter']
  };

  ui.pages.home = {
    title: 'Home',
    render: function (root) {
      var f = CB.engine.facets({}), n = CB.DATA.recipes.length;
      var sceneBox = h('div.scene', { 'aria-hidden': 'true' });
      var now = new Date(), day = Math.floor((now - now.getTimezoneOffset() * 60000) / 86400000);
      var mood = MOOD[ui.season.season()];
      var recent = ui.recent.all().map(CB.engine.get).filter(Boolean).slice(0, 4);
      ui.append(root, [
        h('section.hero', sceneBox,
          h('div.sign-hang', h('div.sign', h('h1', { tabindex: '-1' }, ui.SITE), h('p', 'A farmhouse cookbook with ' + ui.num(n) + ' recipes')))),
        h('div.wrap.home',
          h('section.panel.wood.search-panel', { role: 'search', 'aria-label': 'Recipes' },
            ui.combo({
              label: 'Search recipes', placeholder: 'Dish or ingredient', class: 'big', source: ui.searchSuggestions,
              onpick: function (it) { ui.go(it.value); }, onsubmit: function (t) { ui.go(ui.q.href({ text: t })); }
            }),
            h('a.btn', { href: '#/recipes' }, ui.icon('book', 2), 'All recipes'),
            h('button.btn.primary', { type: 'button', onclick: function () { ui.surprise(); } }, ui.icon('dice', 2), 'Surprise me')),
          h('div.home-top', slotsPanel(), feature(CB.engine.daily(now))),
          ui.tasteShelf(day),
          h('section.panel', { 'aria-labelledby': 'feel-h' }, h('h2', { id: 'feel-h' }, 'What are you in the mood for?'),
            h('div.feel-grid', ui.FEELS.map(function (x) {
              return h('a.feel', { href: ui.q.href({ feels: [x[0]] }), class: 'f-' + x[0] }, ui.icon('feel-' + x[0], 3), h('span', h('strong', x[1]), h('small', x[2])), h('span.count', ui.num(f.feels[x[0]])));
            }))),
          shelf(mood[1], CB.engine.search({ feels: [mood[0]], hasPhoto: true, sort: 'random', seed: day }).slice(0, 4), ui.q.href({ feels: [mood[0]] }), 'See all ' + ui.feelLabel(mood[0]).toLowerCase() + ' recipes'),
          h('section.panel', { 'aria-labelledby': 'type-h' }, h('h2', { id: 'type-h' }, 'Pick a kind of dish'),
            h('div.type-grid', ui.TYPES.filter(function (x) { return f.types[x[0]]; }).map(function (x) {
              return h('a.type-tile', { href: ui.q.href({ types: [x[0]] }) }, h('span.slot-box', ui.icon(x[2], 4)), h('strong', x[1]), h('small', ui.plural(f.types[x[0]], 'recipe')));
            }))),
          shelf('Opened recently', recent),
          h('section.panel', { 'aria-labelledby': 'cui-h' }, h('h2', { id: 'cui-h' }, 'Cook your way around the world'),
            h('div.chips', Object.keys(f.cuisines).filter(function (c) { return f.cuisines[c] > 0; }).sort(function (a, b) { return f.cuisines[b] - f.cuisines[a] || a.localeCompare(b); }).map(function (c) {
              return h('a.chip', { href: ui.q.href({ cuisines: [c] }) }, c, h('span.count', ui.num(f.cuisines[c])));
            })))
        )]);
      if (CB.scene) scene = CB.scene.mount(sceneBox, { season: ui.season.season(), time: ui.season.time(), reducedMotion: ui.reduced() });
    },
    reseason: function () { if (scene) { scene.setSeason(ui.season.season()); scene.setTime(ui.season.time()); } },
    leave: function () { if (scene) { scene.destroy(); scene = null; } }
  };
})(window.CB);
