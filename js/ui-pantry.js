/* Pantry: say what you have, see what you can make and what is missing. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h;
  var BASICS = ['egg', 'milk', 'butter', 'flour', 'sugar', 'onion', 'garlic', 'potato', 'carrot', 'rice', 'cheese', 'lemon', 'tomato'];

  ui.pages.pantry = {
    render: function (root, ctx) {
      var P = CB.store.pantry, view = ui.session.get('pantryView', {}), cat = view.cat || 'vegetable', near = null, type = view.type || '';
      var byCat = {};
      CB.DATA.ingredients.forEach(function (i) { (byCat[i.category] = byCat[i.category] || []).push(i); });
      var cats = ui.CATS.filter(function (c) { return byCat[c[0]]; });
      Object.keys(byCat).forEach(function (k) { if (!cats.some(function (c) { return c[0] === k; })) { cats.push([k, ui.catLabel(k), 'basket']); } });
      var tabs = h('div.chips.cat-tabs', { role: 'group', 'aria-label': 'Ingredient groups' }), slots = h('div.slots'), out = h('div'), head = h('div'), START = innerWidth < 860 ? 12 : 28, limit = START;
      var see = h('button.btn.primary.see-results', { type: 'button', hidden: true, onclick: function () { head.parentNode.scrollIntoView({ behavior: ui.reduced() ? 'auto' : 'smooth' }); } });

      function have() { return P.all().filter(ui.ing); }
      function toggle(k) { P.toggle(k); refresh(k); }
      function remember() { ui.session.set('pantryView', { cat: cat, type: type, near: near }); }
      function drawTabs() {
        var mine = have();
        ui.fill(tabs, [['mine', 'In my pantry', 'chest']].concat(cats).map(function (c) {
          var n = c[0] === 'mine' ? mine.length : mine.filter(function (k) { return ui.ing(k).category === c[0]; }).length;
          return h('button.chip', { type: 'button', 'aria-pressed': String(cat === c[0]), onclick: function () { cat = c[0]; limit = START; remember(); drawTabs(); drawSlots(); var b = tabs.querySelector('[aria-pressed="true"]'); if (b) b.focus(); } }, ui.icon(c[2], 1), c[1], n ? h('span.count', n) : null);
        }));
      }
      function drawSlots() {
        var mine = have(), list = cat === 'mine' ? mine.map(ui.ing) : byCat[cat] || [];
        if (!list.length) return ui.fill(slots, h('p.slots-note', 'Nothing here yet. Pick a group above and tap what you have.'));
        ui.fill(slots, list.slice(0, limit).map(function (i) { return ui.slot(i, mine.indexOf(i.key) >= 0, toggle); }),
          list.length > limit ? h('button.btn.small.slots-more', { type: 'button', onclick: function () { limit = 999; drawSlots(); } }, 'Show ' + (list.length - limit) + ' more') : null);
      }
      function refresh(k) {
        drawTabs();
        var b = k && slots.querySelector('[data-key="' + CSS.escape(k) + '"]');
        if (b && cat !== 'mine') ui.setSlot(b, have().indexOf(k) >= 0); else drawSlots();
        results();
      }
      function results(restore) {
        var keys = have(); see.hidden = !keys.length;
        ui.fill(head, h('h2', 'What you can make'));
        if (!keys.length) {
          ui.fill(out, ui.empty('chest', 'Your pantry is empty', 'Tap the ingredients you have at home. Recipes you can make will appear here.',
            h('button.btn.primary', { type: 'button', onclick: function () { BASICS.forEach(function (k) { if (ui.ing(k) && !P.has(k)) P.toggle(k); }); refresh(); } }, 'Start with the basics')));
          return;
        }
        var all = CB.engine.pantry(keys, { maxMissing: 3 }).filter(function (x) { return !type || x.recipe.type === type; });
        var g = [[], [], [], []]; all.forEach(function (x) { if (g[x.missing.length]) g[x.missing.length].push(x); });
        var want = near !== null && g[near].length ? near : g.findIndex(function (a) { return a.length; });
        ui.append(head, h('label.sort', h('span', 'Kind of dish'), h('select', { onchange: function () { type = this.value; remember(); results(); } }, h('option', { value: '' }, 'Any'), ui.TYPES.map(function (t) { return h('option', { value: t[0], selected: t[0] === type }, t[1]); }))));
        see.textContent = want < 0 ? 'No matches yet' : 'See ' + ui.plural(all.length, 'match', 'matches');
        if (want < 0) return ui.fill(out, ui.empty('basket', 'Not quite enough yet', type ? 'Try another kind of dish, or add a few more ingredients.' : 'Add a few more ingredients and matches will appear.'));
        ui.append(head, h('div.seg.seg-near', { role: 'group', 'aria-label': 'How many ingredients are missing' }, ['Have it all', 'Missing 1', 'Missing 2', 'Missing 3'].map(function (t, i) {
          return h('button', { type: 'button', 'aria-pressed': String(i === want), disabled: !g[i].length, onclick: function () { near = i; remember(); results(); } }, t, h('span.count', ui.num(g[i].length)));
        })));
        ui.fill(out, ui.growGrid(g[want], function (x) {
          return ui.card(x.recipe, { extra: x.missing.length ? h('p.needs', h('span', 'Needs ' + ui.list(x.missing.map(ui.ingLabel)).toLowerCase()), h('button.linkish', { type: 'button', 'aria-label': 'Add ' + ui.list(x.missing.map(ui.ingLabel)) + ' to shopping list', onclick: function () {
            var n = ui.extras.add(x.missing.map(ui.ingLabel)); ui.sound('pick');
            ui.toast({ icon: 'basket', text: n ? 'Added to your shopping list.' : 'Already on your shopping list.', action: { label: 'See list', fn: function () { ui.go('#/shopping'); } } });
          } }, 'Add to list')) : x.extras && x.extras.length ? h('p.needs', h('span', 'Also uses ' + ui.list(x.extras.slice(0, 3)).toLowerCase() + (x.extras.length > 3 ? ' and more' : ''))) : h('p.needs.ok', 'You have everything') });
        }, { step: 24, start: restore && restore.shown, onshown: function (n) { ui.view.shown = n; } }));
      }
      near = view.near === undefined ? null : view.near;
      ui.append(root, h('div.wrap.pantry-page', ui.pageHead('What can I make?', 'Pick what you have. Salt, pepper, oil and water are assumed.', 'chest'),
        h('div.pantry',
          h('section.panel.pantry-pick', { 'aria-label': 'My ingredients' },
            h('div.row.between', h('h2', 'I have…'), h('button.btn.small', { type: 'button', onclick: function () {
              var old = P.all(); if (!old.length) return; P.clear(); refresh();
              ui.toast({ icon: 'chest', text: 'Pantry cleared.', action: { label: 'Undo', fn: function () { old.forEach(function (k) { if (!P.has || !P.has(k)) P.toggle(k); }); refresh(); } } });
            } }, 'Clear pantry')),
            ui.ingredientCombo({ label: 'Add an ingredient you have', placeholder: 'Type an ingredient', skip: function () { return P.all(); }, onpick: function (k) { P.toggle(k); cat = ui.ing(k).category; refresh(); } }),
            tabs, slots, see),
          h('section.pantry-out', { 'aria-label': 'Matching recipes' }, h('div.pantry-head', head), out))));
      drawTabs(); drawSlots(); results(ctx.restore);
    }
  };
})(window.CB);
