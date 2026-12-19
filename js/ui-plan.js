/* Weekly meal plan and the shopping list made from it. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h;

  function entries() {
    var p = CB.store.plan.get(), out = [];
    ui.DAYS.forEach(function (d) { (p[d[0]] || []).forEach(function (e) { if (CB.engine.get(e.id)) out.push(e); }); });
    return out;
  }
  // The store can only append, so changing one entry rewrites the rest of its day in order.
  function rewrite(day, list) {
    var n = (CB.store.plan.get()[day] || []).length;
    while (n--) CB.store.plan.remove(day, n);
    list.forEach(function (e) { CB.store.plan.add(day, e.id, e.factor); });
  }

  function chooser(day, label, done) {
    ui.dialog('Add a dish for ' + label, function (close) {
      var list = h('div.pick-list'), favs = CB.store.favorites.all().map(CB.engine.get).filter(Boolean);
      function show(q) {
        var rs = q ? CB.engine.search({ text: q }).slice(0, 20) : favs.length ? favs.slice(0, 20) : CB.engine.search({ types: ['main'], hasPhoto: true, sort: 'random', seed: new Date().getDate() }).slice(0, 12);
        ui.fill(list, q ? null : h('h3', favs.length ? 'Your favorites' : 'A few ideas'), rs.length ? rs.map(function (r) {
          return h('button.pick-row', { type: 'button', onclick: function () { CB.store.plan.add(day, r.id, 1); ui.sound('pick'); ui.cat('plan'); close(); done(); } }, ui.photo(r, 'thumb'), h('span', h('strong', r.title), h('small', [ui.typeOne(r.type), ui.timeText(r)].filter(Boolean).join(' · '))));
        }) : h('p', 'No dishes match that. Try a shorter word.'));
      }
      show('');
      return [ui.combo({ label: 'Search recipes to plan', placeholder: 'Search a dish or ingredient', oninput: ui.debounce(show, 140) }), list];
    });
  }

  ui.pages.plan = {
    render: function (root) {
      var board = h('div.board');
      function change(day, fn) { var l = (CB.store.plan.get()[day] || []).slice(); fn(l); rewrite(day, l); draw(); }
      function draw() {
        var plan = CB.store.plan.get(), today = ui.today();
        ui.fill(board, ui.DAYS.map(function (d) {
          var list = plan[d[0]] || [];
          return h('section.day', { class: d[0] === today ? 'today' : '', 'aria-labelledby': 'day-' + d[0] },
            h('h2', { id: 'day-' + d[0] }, d[1], d[0] === today ? h('span.today-tag', 'Today') : null),
            h('ul', list.map(function (e, i) {
              var r = CB.engine.get(e.id); if (!r) return null;
              var f = e.factor || 1, n = r.servings ? Math.max(1, Math.round(r.servings * f)) : null;
              function scale(step) { change(d[0], function (l) { l[i] = { id: e.id, factor: n ? Math.max(1, n + step) / r.servings : Math.max(.5, f + step * .5) }; }); }
              return h('li.plan-item', ui.photo(r, 'thumb'), h('a', { href: ui.recipeHref(r), onclick: function () { ui.factor.set(r.id, f); } }, r.title),
                h('div.plan-ctl',
                  h('button.btn-icon.small', { type: 'button', 'aria-label': 'Less ' + r.title, disabled: n ? n <= 1 : f <= .5, onclick: function () { scale(-1); } }, ui.icon('minus', 1)),
                  h('span', n ? 'Serves ' + n : f + '×'),
                  h('button.btn-icon.small', { type: 'button', 'aria-label': 'More ' + r.title, onclick: function () { scale(1); } }, ui.icon('plus', 1)),
                  h('select', { 'aria-label': 'Move ' + r.title + ' to another day', onchange: function () { var to = this.value; change(d[0], function (l) { l.splice(i, 1); }); CB.store.plan.add(to, e.id, f); draw(); } }, ui.DAYS.map(function (x) { return h('option', { value: x[0], selected: x[0] === d[0] }, x[1].slice(0, 3)); })),
                  h('button.btn-icon.small', { type: 'button', 'aria-label': 'Remove ' + r.title + ' from ' + d[1], onclick: function () {
                    change(d[0], function (l) { l.splice(i, 1); });
                    ui.toast({ icon: 'calendar', text: 'Removed ' + r.title + '.', action: { label: 'Undo', fn: function () { change(d[0], function (l) { l.splice(i, 0, e); }); } } });
                  } }, ui.icon('cross', 1))));
            })),
            h('button.add-dish', { type: 'button', 'aria-label': 'Add a dish for ' + d[1], onclick: function () { chooser(d[0], d[1], draw); } }, ui.icon('plus', 1), 'Add a dish'));
        }));
      }
      draw();
      ui.append(root, h('div.wrap', ui.pageHead('Meal plan', 'Plan the week, then turn it into a shopping list.', 'calendar'),
        h('div.row.toolbar',
          h('a.btn.primary', { href: '#/shopping' }, ui.icon('basket', 2), 'Make shopping list'),
          h('button.btn', { type: 'button', onclick: function () {
            var plan = CB.store.plan.get(), empty = ui.DAYS.filter(function (d) { return !(plan[d[0]] || []).length; });
            if (!empty.length) return ui.toast({ icon: 'calendar', text: 'Every day already has a dish.' });
            CB.engine.search({ types: ['main', 'pasta', 'soup'], sort: 'random', seed: Math.floor(Math.random() * 1e6) }).slice(0, empty.length).forEach(function (r, i) { CB.store.plan.add(empty[i][0], r.id, 1); });
            ui.sound('pick'); ui.cat('plan'); draw();
          } }, ui.icon('dice', 2), 'Fill the empty days'),
          h('button.btn', { type: 'button', onclick: function () {
            var old = CB.store.plan.get(); if (!entries().length) return; old = JSON.parse(JSON.stringify(old)); CB.store.plan.clear(); draw();
            ui.toast({ icon: 'calendar', text: 'Meal plan cleared.', action: { label: 'Undo', fn: function () { ui.DAYS.forEach(function (d) { rewrite(d[0], old[d[0]] || []); }); draw(); } } });
          } }, 'Clear plan')),
        board));
    }
  };

  ui.pages.shopping = {
    render: function (root) {
      var box = h('div'), K = CB.store.checked;
      function tickRow(id, on, set, label, detail, extra) {
        return h('li', h('label', h('input', { type: 'checkbox', checked: on, onchange: function () { set(this.checked); ui.sound('tap'); paintCount(); } }), h('span', h('strong', label), detail ? h('small', detail) : null)), extra || null);
      }
      var count = h('p.result-count', { role: 'status' });
      function paintCount() { var a = box.querySelectorAll('input[type=checkbox]'), n = 0; a.forEach(function (x) { if (x.checked) n++; }); count.textContent = a.length ? n + ' of ' + a.length + ' ticked off' : ''; }
      var add = h('input', { type: 'text', id: 'extra', maxlength: 120, placeholder: 'Paper towels, candles…', autocomplete: 'off' });
      var groups = [];
      function draw() {
        var es = entries(), ex = ui.extras.all();
        groups = es.length ? CB.engine.shoppingList(es) : [];
        var lists = groups.filter(function (g) { return g.items.length; }).map(function (g) {
          return h('section.panel.shop-group', h('h2', ui.icon((ui.CATS.filter(function (c) { return c[0] === g.category; })[0] || [0, 0, 'basket'])[2], 2), ui.catLabel(g.category)), h('ul.ticks', g.items.map(function (it) {
            var lines = it.lines || [], detail = it.total ? it.total + (lines.length > 1 ? ' (' + lines.join('; ') + ')' : '') : lines.join('; ');
            return tickRow(it.key, K.has(it.key), function () { K.toggle(it.key); }, it.label, detail);
          })));
        });
        if (ex.length) lists.push(h('section.panel.shop-group', h('h2', ui.icon('note', 2), 'Added by you'), h('ul.ticks', ex.map(function (x, i) {
          return tickRow('x' + i, x.done, function (on) { var a = ui.extras.all(); if (a[i]) { a[i].done = on; ui.extras.save(a); } }, x.text, null,
            h('button.btn-icon.small', { type: 'button', 'aria-label': 'Remove ' + x.text, onclick: function () { var a = ui.extras.all(); a.splice(i, 1); ui.extras.save(a); draw(); } }, ui.icon('cross', 1)));
        }))));
        ui.fill(box, lists.length ? h('div.shop', lists) : h('div.panel', ui.empty('basket', 'Nothing to buy yet', 'Add dishes to your meal plan and their ingredients will be gathered here.', [h('a.btn.primary', { href: '#/plan' }, 'Open meal plan'), h('a.btn', { href: '#/recipes' }, 'Browse recipes')])));
        tools.hidden = !lists.length; paintCount();
      }
      function asText() {
        return groups.map(function (g) { return ui.catLabel(g.category).toUpperCase() + '\n' + g.items.filter(function (i) { return !K.has(i.key); }).map(function (i) { return '- ' + i.label + (i.total ? ': ' + i.total : (i.lines || []).length ? ': ' + i.lines.join('; ') : ''); }).join('\n'); })
          .concat(ui.extras.all().some(function (x) { return !x.done; }) ? 'ALSO\n' + ui.extras.all().filter(function (x) { return !x.done; }).map(function (x) { return '- ' + x.text; }).join('\n') : []).filter(function (s) { return s.indexOf('- ') >= 0; }).join('\n\n');
      }
      var tools = h('div.row.toolbar',
        h('button.btn', { type: 'button', onclick: function () { ui.copy(asText()).then(function (ok) { ui.toast({ icon: 'note', text: ok ? 'List copied. Paste it anywhere.' : 'Your browser would not allow copying.' }); }); } }, ui.icon('note', 2), 'Copy list'),
        h('button.btn', { type: 'button', onclick: function () { print(); } }, 'Print'),
        h('button.btn', { type: 'button', onclick: function () { K.clear(); ui.extras.save(ui.extras.all().map(function (x) { return { text: x.text, done: false }; })); draw(); } }, 'Untick all'),
        h('button.btn', { type: 'button', onclick: function () { var old = ui.extras.all(); if (!old.length) return ui.toast('There are no items of your own to clear.'); ui.extras.save([]); draw(); ui.toast({ icon: 'basket', text: 'Your own items were cleared.', action: { label: 'Undo', fn: function () { ui.extras.save(old); draw(); } } }); } }, 'Clear my items'));
      ui.append(root, h('div.wrap', ui.pageHead('Shopping list', 'Everything in your meal plan, added up and sorted by aisle.', 'basket'),
        h('form.panel.wood.add-item', { onsubmit: function (e) { e.preventDefault(); if (!add.value.trim()) return add.focus(); ui.extras.add([add.value]); add.value = ''; draw(); ui.sound('pick'); add.focus(); } }, h('label', { for: 'extra' }, 'Add something else'), add, h('button.btn.primary', { type: 'submit' }, 'Add')),
        tools, count, box));
      draw();
    }
  };
})(window.CB);
