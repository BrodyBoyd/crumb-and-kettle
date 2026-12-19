/* Recipe page: an open book with ingredients on the left page and the method on the right. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h;

  ui.recent = {
    all: function () { var a = CB.store.settings.get('recent', []); return Array.isArray(a) ? a : []; },
    add: function (id) { CB.store.settings.set('recent', [id].concat(ui.recent.all().filter(function (x) { return x !== id; })).slice(0, 12)); }
  };
  ui.factor = {
    get: function (id) { var f = Number(ui.session.get('f:' + id, 1)); return f > 0 && f <= 20 ? f : 1; },
    set: function (id, f) { ui.session.set('f:' + id, f); }
  };
  ui.ingText = function (ing, f) { return f === 1 ? ing.text : CB.engine.scaleIngredient(ing, f); };

  // Step text with its durations turned into timer buttons.
  ui.stepText = function (text, r, n) {
    var out = [], at = 0, list = [];
    try { list = CB.engine.timersIn(text) || []; } catch (e) { /* plain text is fine */ }
    list.forEach(function (t) {
      // Very short spans are usually prose ("spray a second time"), not something to time.
      if (!(t.seconds >= 10) || t.start < at || t.end > text.length) return;
      out.push(text.slice(at, t.start));
      out.push(h('button.timer-chip', { type: 'button', 'aria-label': 'Start a ' + text.slice(t.start, t.end) + ' timer', onclick: function (e) {
        e.stopPropagation(); ui.sound('pick');
        ui.timers.start({ label: 'Step ' + n + ', ' + (t.label || text.slice(t.start, t.end)), seconds: t.seconds, recipeId: r.id });
      } }, ui.icon('timer', 1), text.slice(t.start, t.end)));
      at = t.end;
    });
    out.push(text.slice(at));
    return out;
  };

  // Ticks are kept for this visit, shared between the page and cook mode.
  ui.ticks = function (kind, id) {
    var k = kind + ':' + id, a = ui.session.get(k, []);
    return { has: function (i) { return a.indexOf(i) >= 0; }, set: function (i, on) { a = a.filter(function (x) { return x !== i; }); if (on) a.push(i); ui.session.set(k, a); }, count: function () { return a.length; }, clear: function () { a = []; ui.session.set(k, a); } };
  };

  ui.ingredientList = function (r, f) {
    var ticks = ui.ticks('ing', r.id), out = [], group = null, ul = null;
    r.ingredients.forEach(function (ing, i) {
      if (!ul || (ing.group || '') !== group) {
        group = ing.group || '';
        if (group) out.push(h('h3.ing-group', group));
        ul = h('ul.ings'); out.push(ul);
      }
      ul.appendChild(h('li', h('label', h('input', { type: 'checkbox', checked: ticks.has(i), onchange: function () { ticks.set(i, this.checked); ui.sound('tap'); } }), ui.icon(ing.key ? ui.ingIcon(ing.key) : 'basket', 2), h('span', ui.ingText(ing, f)))));
    });
    return out;
  };

  ui.scaler = function (r, onchange) {
    var box = h('div.scaler'), base = r.servings;
    function set(f) { ui.factor.set(r.id, f); ui.sound('tap'); paint(); onchange(f); }
    function paint() {
      var f = ui.factor.get(r.id), focus = document.activeElement && box.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') : null;
      if (base) {
        var n = Math.max(1, Math.round(base * f));
        ui.fill(box, h('button.btn-icon', { type: 'button', 'data-k': 'm', 'aria-label': 'Fewer servings', disabled: n <= 1, onclick: function () { set((n - 1) / base); } }, ui.icon('minus', 2)),
          h('span.scaler-n', { 'aria-live': 'polite' }, 'Serves ', h('strong', n)),
          h('button.btn-icon', { type: 'button', 'data-k': 'p', 'aria-label': 'More servings', disabled: n >= base * 10, onclick: function () { set((n + 1) / base); } }, ui.icon('plus', 2)),
          f !== 1 ? h('button.linkish', { type: 'button', onclick: function () { set(1); } }, 'Back to ' + base) : null);
      } else {
        ui.fill(box, h('span.scaler-n', 'Batch size'), h('div.seg', [[0.5, '½'], [1, '1×'], [2, '2×'], [3, '3×']].map(function (x) {
          return h('button', { type: 'button', 'data-k': 's' + x[0], 'aria-pressed': String(f === x[0]), 'aria-label': x[0] === 0.5 ? 'Half batch' : x[0] === 1 ? 'Original batch' : x[0] + ' times the batch', onclick: function () { set(x[0]); } }, x[1]);
        })));
      }
      if (focus) { var el = box.querySelector('[data-k="' + focus + '"]'); if (el) el.focus(); }
    }
    paint(); return box;
  };

  ui.markCooked = function (r, after) {
    CB.store.cooked.add(r.id); ui.sound('win'); ui.cat('cooked');
    ui.toast({ icon: 'chef-hat', title: 'Nicely done!', text: r.title + ' is in your journal.', action: { label: 'Undo', fn: function () { CB.store.cooked.remove(r.id); if (after) after(); } } });
    if (after) after();
  };

  function facts(r) {
    var rows = [], t = ui.timeText(r);
    if (r.prepMin) rows.push(['clock', 'Prep', ui.mins(r.prepMin)]);
    if (r.cookMin) rows.push(['pot', 'Cook', ui.mins(r.cookMin)]);
    if (t) rows.push(['clock', 'Total', t]);
    rows.push(['flame', 'Difficulty', ui.DIFF[r.difficulty] || 'Easy']);
    rows.push(['basket', 'Ingredients', String(r.ingredients.length)]);
    return h('dl.facts', rows.map(function (x) { return h('div', ui.icon(x[0], 2), h('dt', x[1]), h('dd', x[2])); }));
  }

  function credit(r) {
    var link = ui.safeUrl(r.sourceUrl), video = ui.safeUrl(r.video);
    var by = r.source === 'mealdb' ? ['From ', h('a', { href: 'https://www.themealdb.com/', target: '_blank', rel: 'noopener noreferrer' }, 'TheMealDB')] : [r.author ? 'By ' + r.author + ', from' : 'From', ' the public-domain recipe collection'];
    return h('p.credit', by, r.source === 'mealdb' && r.author ? ', recipe by ' + r.author : null, '. ',
      link ? h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Original recipe') : null, link && video ? ' · ' : null,
      video ? h('a', { href: video, target: '_blank', rel: 'noopener noreferrer' }, 'Watch the video') : null);
  }

  var cur = null;

  function notFound(root, id) {
    ui.setTitle('Recipe not found · ' + ui.SITE);
    ui.append(root, h('div.wrap', h('div.panel', ui.empty('book', 'That recipe is not in this cookbook', 'The link may be old or mistyped.' + (id ? ' (' + String(id).slice(0, 60) + ')' : ''),
      [h('a.btn.primary', { href: '#/recipes' }, 'Browse all recipes'), h('button.btn', { type: 'button', onclick: function () { ui.surprise(); } }, ui.icon('dice', 2), 'Surprise me')]))));
  }

  ui.pages.recipe = {
    render: function (root, ctx) {
      var r = CB.engine.get(ctx.id);
      cur = r ? { r: r } : null;
      if (!r) return notFound(root, ctx.id);
      ui.recent.add(r.id);
      ui.setTitle(r.title + ' · ' + ui.SITE);
      var ingBox = h('div'), batch = h('p.fine', { hidden: true }, 'Cooking times may change with a bigger or smaller batch.');
      function drawIngs() { var f = ui.factor.get(r.id); ui.fill(ingBox, ui.ingredientList(r, f)); batch.hidden = f === 1; }
      cur.drawIngs = drawIngs;
      drawIngs();

      var steps = ui.ticks('step', r.id);
      var stepList = h('ol.steps', r.steps.map(function (s, i) {
        var li = h('li', { class: steps.has(i) ? 'done' : '' });
        var num = h('button.step-n', { type: 'button', 'aria-pressed': String(steps.has(i)), 'aria-label': 'Mark step ' + (i + 1) + ' as done', onclick: function () {
          var on = !steps.has(i); steps.set(i, on); li.classList.toggle('done', on); num.setAttribute('aria-pressed', String(on)); ui.sound('tap');
        } }, String(i + 1));
        ui.append(li, [num, h('p', ui.stepText(s, r, i + 1))]);
        return li;
      }));

      var saved = h('span.fine', { role: 'status' }), save = ui.debounce(function (v) { CB.store.notes.set(r.id, v); saved.textContent = 'Saved'; }, 400);
      var notes = h('textarea', { id: 'notes', rows: 4, maxlength: 5000, placeholder: 'Less salt next time? Grandma’s trick? Write it here.', oninput: function () { saved.textContent = ''; save(this.value); }, onchange: function () { CB.store.notes.set(r.id, this.value); saved.textContent = 'Saved'; } });
      notes.value = CB.store.notes.get(r.id) || '';
      var cookedLine = h('p.cooked-line');
      function paintCooked() { var n = CB.store.cooked.count(r.id); cookedLine.textContent = n ? 'You have cooked this ' + (n === 1 ? 'once.' : n === 2 ? 'twice.' : n + ' times.') : 'Not cooked yet.'; }
      cur.paintCooked = paintCooked; paintCooked();

      var keys = []; r.ingredients.forEach(function (i) { if (i.key && keys.indexOf(i.key) < 0 && !ui.isDull(i.key) && ui.ing(i.key)) keys.push(i.key); });
      keys.sort(function (a, b) { var g = function (k) { var c = ui.ing(k).category; return ['meat', 'seafood', 'vegetable', 'fruit', 'dairy', 'grain'].indexOf(c) < 0 ? 1 : 0; }; return g(a) - g(b); });

      var similar = CB.engine.similar(r.id, 4) || [];
      ui.append(root, h('div.wrap.recipe',
        h('div.crumbs', h('button.btn.small', { type: 'button', onclick: function () { ui.back('#/recipes'); } }, ui.icon('arrow-left', 2), 'Back')),
        h('article.book',
          h('div.page.page-left',
            ui.photo(r, 'full'),
            h('section.ing-section', { 'aria-labelledby': 'ing-h' },
              h('h2', { id: 'ing-h' }, 'Ingredients'), ui.scaler(r, drawIngs), batch, ingBox,
              h('div.row', h('button.btn.small', { type: 'button', onclick: function () {
                var f = ui.factor.get(r.id), n = ui.extras.add(r.ingredients.filter(function (i) { return i.key !== 'water'; }).map(function (i) { return ui.ingText(i, f); }));
                ui.toast({ icon: 'basket', text: n ? ui.plural(n, 'item') + ' added to your shopping list.' : 'Those are already on your shopping list.', action: { label: 'See list', fn: function () { ui.go('#/shopping'); } } });
              } }, ui.icon('basket', 2), 'Add to shopping list')))),
          h('div.page.page-right',
            h('header.recipe-head',
              h('h1', { tabindex: '-1', class: r.title.length > 60 ? 'very-long' : r.title.length > 32 ? 'long' : '' }, r.title),
              h('p.card-kind', h('a', { href: ui.q.href({ types: [r.type] }) }, ui.typeOne(r.type)), r.cuisine ? [' · ', h('a', { href: ui.q.href({ cuisines: [r.cuisine] }) }, r.cuisine)] : null),
              r.intro ? h('p.intro', r.intro) : null,
              h('div.chips', r.feels.map(function (f) { return h('a.chip', { href: ui.q.href({ feels: [f] }) }, ui.icon('feel-' + f, 1), ui.feelLabel(f)); }), r.diets.map(function (d) { return h('a.chip.diet', { href: ui.q.href({ diets: [d] }) }, ui.dietLabel(d)); })),
              r.diets.length ? h('p.fine', 'Check labels if you have an allergy: diet tags are worked out from the ingredient list.') : null,
              facts(r),
              h('div.row.actions', r.steps.length ? h('button.btn.primary.big', { type: 'button', onclick: function () { ui.go(ui.recipeHref(r) + '?cook=0'); } }, ui.icon('flame', 2), 'Start cooking') : null,
                ui.favButton(r, 'btn'),
                h('button.btn', { type: 'button', onclick: function () { ui.planDialog(r, ui.factor.get(r.id)); } }, ui.icon('calendar', 2), 'Plan a meal'),
                h('button.btn.print-btn', { type: 'button', onclick: function () { print(); } }, ui.icon('note', 2), 'Print'))),
            h('section', { 'aria-labelledby': 'steps-h' }, h('h2', { id: 'steps-h' }, 'Method'),
              r.steps.length ? stepList : h('p', 'This recipe came without written steps. The original page may have more.'), credit(r)))),
        h('div.recipe-low',
          h('section.panel.mine', h('h2', 'My notes'), h('label.sr-only', { for: 'notes' }, 'Notes for ' + r.title), notes, saved),
          h('section.panel.mine', h('h2', 'How was it?'), ui.stars(r.id), cookedLine,
            h('button.btn', { type: 'button', onclick: function () { ui.markCooked(r, paintCooked); } }, ui.icon('chef-hat', 2), 'I cooked this'))),
        keys.length ? h('section.panel.more-with', h('h2', 'More recipes with'), h('div.chips', keys.slice(0, 10).map(function (k) { return h('a.chip', { href: ui.q.href({ include: [k] }) }, ui.icon(ui.ingIcon(k), 2), ui.ingLabel(k)); }))) : null,
        similar.length ? h('section.shelf.similar', h('div.section-head', h('h2', 'You might also like')), h('div.grid.grid-4', similar.map(function (s) { return ui.card(s); }))) : null));
      // The ingredients stay beside a long method when they fit on the screen.
      var sec = root.querySelector('.ing-section');
      sec.classList.toggle('stay', sec.offsetHeight < innerHeight - 110);
      if (ctx.params.has('cook')) ui.cook.open(r, ctx.params.get('cook'));
    },
    // Entering, leaving or stepping through cook mode keeps the page underneath.
    update: function (ctx) {
      if (!cur || ctx.id !== cur.r.id) return false;
      if (ctx.params.has('cook')) ui.cook.open(cur.r, ctx.params.get('cook'));
      else if (ui.cook.isOpen()) { ui.cook.close(); cur.drawIngs(); cur.paintCooked(); }
      return true;
    },
    leave: function () { ui.cook.close(); cur = null; }
  };
})(window.CB);
