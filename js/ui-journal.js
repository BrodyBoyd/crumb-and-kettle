/* Journal: level, favorites, cooked dishes, achievements, backup. Also announces new achievements. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h;
  var TABS = [['favorites', 'Favorites', 'heart'], ['cooked', 'Cooked', 'chef-hat'], ['achievements', 'Achievements', 'trophy'], ['leaderboard', 'Leaderboard', 'star'], ['account', 'Account', 'chest']];

  function recipes(ids) { return ids.map(function (x) { return CB.engine.get(x && x.id ? x.id : x); }).filter(Boolean); }
  function cookedIds() {
    var a = CB.store.cooked.all();
    // Accept a list of ids, a list of {id,count}, or an {id: count} map.
    return Array.isArray(a) ? a : Object.keys(a || {});
  }

  function backup() {
    var file = h('input', { type: 'file', accept: '.json,application/json', id: 'imp', class: 'sr-only', onchange: function () {
      var f = this.files[0], me = this; if (!f) return;
      f.text().then(function (t) {
        var res, ok = true; try { res = CB.store.importJSON(t); if (res === false || (res && res.ok === false)) ok = false; } catch (e) { ok = false; }
        ui.toast({ icon: ok ? 'check' : 'cross', text: ok ? 'Your cookbook data is back.' : 'That file is not a backup from this cookbook. Nothing was changed.' });
        me.value = ''; if (ok) ui.refresh();
      });
    } });
    return h('div.panel.backup', h('h2', 'Keep a copy'), h('p', 'Save your favorites, notes, ratings, pantry and meal plan to a file. You do not need an account for this.'),
      h('div.row', h('button.btn.primary', { type: 'button', onclick: function () {
        var a = h('a', { download: 'cookbook-backup-' + new Date().toISOString().slice(0, 10) + '.json' }), url = URL.createObjectURL(new Blob([CB.store.exportJSON()], { type: 'application/json' }));
        a.href = url; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      } }, 'Save a copy'), file, h('label.btn', { for: 'imp' }, 'Load a copy')), h('p.fine', 'Loading a copy replaces what is here now, and in your account if you are signed in.'));
  }

  ui.pages.journal = {
    title: 'Journal',
    render: function (root, ctx) {
      var p = CB.store.progress(), tab = ctx.params.get('tab');
      if (tab === 'backup') tab = 'account';
      if (!TABS.some(function (t) { return t[0] === tab; })) tab = 'favorites';
      var pct = p.needed ? Math.min(100, Math.round(100 * p.intoLevel / p.needed)) : 100, body;
      if (tab === 'favorites') {
        var fav = recipes(CB.store.favorites.all());
        body = fav.length ? ui.growGrid(fav, function (r) { return ui.card(r); }) : h('div.panel', ui.empty('heart-empty', 'No favorites yet', 'Tap the heart on any recipe to keep it here.', h('a.btn.primary', { href: '#/recipes' }, 'Browse recipes')));
      } else if (tab === 'cooked') {
        var ck = recipes(cookedIds().slice().reverse());
        body = ck.length ? ui.growGrid(ck, function (r) { return ui.card(r); }) : h('div.panel', ui.empty('chef-hat', 'Nothing cooked yet', 'When you finish a dish, press “I cooked this” on its page.', h('a.btn.primary', { href: '#/recipes?sort=quickest' }, 'Find something quick')));
      } else if (tab === 'achievements') {
        body = h('ul.awards', p.achievements.slice().sort(function (a, b) { return (b.done ? 1 : 0) - (a.done ? 1 : 0); }).map(function (a) {
          var v = Math.min(a.progress || 0, a.goal || 1), g = a.goal || 1;
          return h('li.award', { class: a.done ? 'got' : '' }, h('span.slot-box', ui.icon(a.icon || 'trophy', 3)), h('div', h('h3', a.name), h('p', a.desc),
            a.done ? h('p.got-it', ui.icon('check', 1), 'Earned') : h('div.meter', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': g, 'aria-valuenow': v, 'aria-label': a.name }, h('span', { style: { width: 100 * v / g + '%' } }), h('em', v + ' / ' + g))));
        }));
      } else if (tab === 'leaderboard') body = ui.leaderboard();
      else body = h('div.account-page', ui.accountPanel(), ui.tastePanel(), backup());
      ui.append(root, h('div.wrap', ui.pageHead('Journal', null, 'book'),
        h('section.panel.wood.level', { 'aria-label': 'Cooking level' }, h('span.level-badge', h('small', 'Level'), String(p.level)), h('div.level-text', h('strong', p.title), h('div.meter', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': 'Progress to next level' }, h('span', { style: { width: pct + '%' } }), h('em', p.needed ? p.intoLevel + ' / ' + p.needed + ' to level ' + (p.level + 1) : 'Top level')), h('p', 'Cook dishes and try new cuisines to level up.'))),
        h('nav.seg.tabs', { 'aria-label': 'Journal sections' }, TABS.map(function (t) { return h('a', { href: '#/journal?tab=' + t[0], 'aria-current': t[0] === tab ? 'page' : null }, ui.icon(t[2], 2), t[1]); })),
        body));
      ui.setTitle(TABS.filter(function (t) { return t[0] === tab; })[0][1] + ' · ' + ui.SITE);
    }
  };

  /* New achievements and levels are announced once, whatever caused them. */
  ui.watchProgress = function () {
    var p = CB.store.progress(), seen = {}, level = p.level, busy = false;
    p.achievements.forEach(function (a) { if (a.done) seen[a.id] = 1; });
    var check = ui.debounce(function () {
      if (busy) return; busy = true;
      var q = CB.store.progress(), quiet = CB.sync.quiet(); // earned on another device: already celebrated there
      q.achievements.forEach(function (a) { if (a.done && !seen[a.id]) { seen[a.id] = 1; if (quiet) return; ui.sound('win'); ui.toast({ kind: 'award-toast', icon: a.icon || 'trophy', title: 'Achievement: ' + a.name, text: a.desc, ms: 6000 }); } });
      if (q.level > level && !quiet) { ui.cat('level'); ui.toast({ kind: 'award-toast', icon: 'star', title: 'Level ' + q.level + '!', text: 'You are now: ' + q.title, ms: 6000 }); }
      level = q.level; busy = false;
    }, 250);
    CB.store.on(check);
  };
})(window.CB);
