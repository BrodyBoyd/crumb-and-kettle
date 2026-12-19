/* Reusable pieces: photos, recipe cards, growing grids, search boxes, ingredient slots, star rating, plan dialog. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h;

  /* ---------- photo with a drawn fallback ---------- */
  function imageSources(r, size) {
    var u = r.image;
    if (!u) return [];
    if (/^https?:/i.test(u)) {
      u = ui.safeUrl(u); if (!u) return [];
      // TheMealDB serves a lighter copy of each photo, which suits cards.
      if (size === 'card' && /^https:\/\/www\.themealdb\.com\/images\/media\/meals\/[^/]+\.(jpe?g|png)$/i.test(u)) return [u + '/medium', u];
      return [u];
    }
    return /^[a-z][a-z0-9+.-]*:|^\/\//i.test(u) ? [] : [u];
  }
  ui.photo = function (r, size) {
    var el = h('div.photo', { class: 'photo-' + (size || 'card') + ' t-' + r.type }, h('span.photo-art', ui.icon(r.icon || 'pot', size === 'full' ? 8 : size === 'thumb' ? 3 : 5)));
    var src = imageSources(r, size === 'full' ? 'full' : 'card'), i = 0;
    if (src.length) {
      var img = h('img.photo-img', { alt: size === 'full' ? 'Photo of ' + r.title : '', loading: size === 'full' ? 'eager' : 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
      img.addEventListener('load', function () { el.classList.add('loaded'); });
      img.addEventListener('error', function () { i++; if (i < src.length) img.src = src[i]; else { img.remove(); el.classList.remove('loaded'); } });
      img.src = src[0];
      el.appendChild(img);
    }
    return el;
  };

  ui.flames = function (n) {
    n = Math.max(1, Math.min(3, n || 1));
    var s = h('span.flames', { title: ui.DIFF[n] });
    for (var i = 1; i <= 3; i++) { var f = ui.icon('flame', 1); if (i > n) f.classList.add('off'); s.appendChild(f); }
    return s;
  };

  ui.favButton = function (r, cls) {
    var b = h('button.fav', { type: 'button', class: cls || '' });
    function paint() {
      var on = CB.store.favorites.has(r.id);
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', (on ? 'Remove from favorites: ' : 'Add to favorites: ') + r.title);
      ui.fill(b, ui.icon(on ? 'heart' : 'heart-empty', 2), cls === 'btn' ? h('span', on ? 'Saved' : 'Save') : null);
    }
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); ui.toggleFav(r.id); paint();
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    });
    paint(); return b;
  };

  /* ---------- recipe card ---------- */
  function tipFor(r) {
    var keys = [];
    r.ingredients.forEach(function (i) { if (i.key && keys.indexOf(i.key) < 0) keys.push(i.key); });
    return [h('strong.tip-title', r.title), h('span.tip-kind', [ui.typeOne(r.type), r.cuisine].filter(Boolean).join(' · ')),
      h('span.tip-feels', r.feels.map(function (f) { return h('span', ui.icon('feel-' + f, 1), ui.feelLabel(f)); })),
      keys.length ? h('span.tip-ings', keys.slice(0, 10).map(function (k) { return ui.icon(ui.ingIcon(k), 2); })) : null,
      h('span.tip-text', 'With ' + ui.list(keys.slice(0, 6).map(ui.ingLabel)).toLowerCase() + (keys.length > 6 ? ' and ' + (keys.length - 6) + ' more' : '')),
      h('span.tip-foot', r.ingredients.length + ' ingredients · ' + (r.servings ? 'serves ' + r.servings + ' · ' : '') + ui.DIFF[r.difficulty])];
  }
  ui.card = function (r, opts) {
    opts = opts || {};
    var t = ui.timeText(r), cooked = CB.store.cooked.count(r.id), rate = CB.store.rating.get(r.id);
    var el = h('article.card',
      ui.photo(r, 'card'),
      h('div.card-body',
        h('h3.card-title', h('a', { href: ui.recipeHref(r) }, r.title)),
        h('p.card-kind', [ui.typeOne(r.type), r.cuisine].filter(Boolean).join(' · ')),
        opts.extra || null,
        h('div.card-meta',
          t ? h('span.meta', ui.icon('clock', 1), t) : null,
          h('span.meta', ui.flames(r.difficulty), h('span', ui.DIFF[r.difficulty])),
          rate ? h('span.meta', ui.icon('star', 1), rate + '/5') : null,
          cooked ? h('span.meta', ui.icon('chef-hat', 1), 'Cooked' + (cooked > 1 ? ' ×' + cooked : '')) : null)),
      ui.favButton(r));
    return ui.tip(el, function () { return tipFor(r); });
  };

  /* Grid that draws a screenful at a time. `start` restores the length it had before leaving. */
  ui.growGrid = function (items, make, opts) {
    opts = opts || {};
    var step = opts.step || 36, shown = 0, grid = h(opts.tag || 'div.grid');
    var more = h('button.btn', { type: 'button', onclick: function () { grow(step); } });
    var foot = h('div.grid-more', more), wrap = h('div', grid, foot);
    function grow(n) {
      var f = document.createDocumentFragment(), end = Math.min(items.length, shown + n);
      for (; shown < end; shown++) f.appendChild(make(items[shown]));
      grid.appendChild(f);
      foot.hidden = shown >= items.length;
      more.textContent = 'Show more (' + ui.num(items.length - shown) + ' left)';
      if (opts.onshown) opts.onshown(shown);
    }
    grow(Math.max(step, opts.start || 0));
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting || foot.hidden) return;
        grow(step); io.unobserve(foot); io.observe(foot); // re-arm in case it is still on screen
      }, { rootMargin: '900px' });
      io.observe(foot);
    }
    return wrap;
  };

  /* ---------- text box with suggestions ---------- */
  // o: {label, placeholder, value, icon, source(q) -> [{label, note, icon, value}], onpick(item), onsubmit(text), oninput(text), clearOnPick}
  ui.combo = function (o) {
    var id = ui.uid('combo'), active = -1, items = [];
    var input = h('input', { type: 'text', id: id, role: 'combobox', 'aria-expanded': 'false', 'aria-controls': id + '-list', 'aria-autocomplete': 'list', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: o.onsubmit ? 'search' : 'done', placeholder: o.placeholder || '', 'aria-label': o.label, value: o.value || '' });
    var pop = h('ul.combo-list', { role: 'listbox', id: id + '-list', 'aria-label': o.label + ' suggestions', hidden: true });
    var clear = h('button.combo-clear', { type: 'button', 'aria-label': 'Clear ' + o.label.toLowerCase(), hidden: true, onclick: function () { input.value = ''; changed(); input.focus(); } }, ui.icon('cross', 1));
    var wrap = h('div.combo', { class: o.class || '' }, ui.icon(o.icon || 'magnifier', 2), input, clear, pop);
    function close() { pop.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
    function show() {
      items = o.source ? o.source(input.value.trim()) : [];
      active = -1; input.removeAttribute('aria-activedescendant');
      if (!items.length) return close();
      ui.fill(pop, items.map(function (it, i) {
        return h('li', { role: 'option', id: id + '-' + i, 'aria-selected': 'false', onpointerdown: function (e) { e.preventDefault(); }, onclick: function () { pick(it); } },
          ui.icon(it.icon, 2), h('span.combo-label', it.label), it.note ? h('span.combo-note', it.note) : null);
      }));
      pop.hidden = false; input.setAttribute('aria-expanded', 'true');
    }
    function pick(it) {
      if (o.clearOnPick) input.value = '';
      clear.hidden = !input.value; close(); o.onpick(it);
      if (o.clearOnPick && input.isConnected) input.focus();
    }
    function move(d) {
      if (pop.hidden) { show(); if (pop.hidden) return; }
      if (active >= 0) pop.children[active].setAttribute('aria-selected', 'false');
      active = (active + d + items.length + (active < 0 && d < 0 ? 1 : 0)) % items.length;
      var li = pop.children[active]; li.setAttribute('aria-selected', 'true'); li.scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', li.id);
    }
    function changed() { clear.hidden = !input.value; if (o.oninput) o.oninput(input.value.trim()); if (o.source) show(); }
    input.addEventListener('input', changed);
    input.addEventListener('focus', function () { if (o.source && (input.value.trim() || o.openOnFocus)) show(); });
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && o.source) { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp' && o.source) { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (active >= 0 && !pop.hidden) pick(items[active]);
        else if (o.onsubmit) { close(); o.onsubmit(input.value.trim()); if (matchMedia('(pointer: coarse)').matches) input.blur(); }
        else if (items.length && input.value.trim()) pick(items[0]);
      } else if (e.key === 'Escape') { if (!pop.hidden) { e.preventDefault(); e.stopPropagation(); close(); } else if (input.value) { e.preventDefault(); input.value = ''; changed(); } }
    });
    clear.hidden = !input.value;
    wrap.input = input;
    wrap.setValue = function (v) { if (document.activeElement !== input) input.value = v; clear.hidden = !input.value; };
    return wrap;
  };
  ui.ingredientCombo = function (o) {
    return ui.combo({
      label: o.label, placeholder: o.placeholder, icon: o.icon || 'basket', clearOnPick: true,
      source: function (q) {
        if (!q) return [];
        var skip = o.skip ? o.skip() : [];
        return CB.engine.suggestIngredients(q, 10).filter(function (i) { return skip.indexOf(i.key) < 0; }).slice(0, 7).map(function (i) { return { label: i.label, note: ui.plural(i.count, 'recipe'), icon: i.icon, value: i.key }; });
      },
      onpick: function (it) { ui.sound('pick'); o.onpick(it.value); }
    });
  };

  /* ---------- ingredient slot ---------- */
  ui.slot = function (ing, on, fn, opts) {
    opts = opts || {};
    var b = h('button.slot', { type: 'button', 'aria-pressed': String(!!on), disabled: !!opts.disabled, 'data-key': ing.key, onclick: function () { ui.sound('pick'); fn(ing.key, b); } },
      h('span.slot-box', ui.icon(ing.icon, opts.scale || 3), on ? h('span.slot-check', ui.icon('check', 1)) : null),
      h('span.slot-label', ing.label.replace(/ \(.*\)$/, '')), opts.count !== undefined ? h('span.slot-count', ui.num(opts.count)) : null);
    return b;
  };
  ui.setSlot = function (b, on) {
    b.setAttribute('aria-pressed', String(!!on));
    var c = b.querySelector('.slot-check');
    if (on && !c) b.querySelector('.slot-box').appendChild(h('span.slot-check', ui.icon('check', 1)));
    if (!on && c) c.remove();
  };

  /* ---------- stars ---------- */
  ui.stars = function (id, onset) {
    var box = h('div.stars', { role: 'radiogroup', 'aria-label': 'Your rating' });
    function paint(focus) {
      var v = CB.store.rating.get(id) || 0;
      ui.clear(box);
      for (var i = 1; i <= 5; i++) (function (n) {
        box.appendChild(h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === n), 'aria-label': ui.plural(n, 'star'), tabindex: (v ? v === n : n === 1) ? '0' : '-1', onclick: function () { set(v === n ? 0 : n); } }, ui.icon(n <= v ? 'star' : 'star-empty', 2)));
      })(i);
      if (focus) box.children[Math.max(0, v - 1)].focus();
    }
    function set(n) { CB.store.rating.set(id, n); ui.sound('pick'); paint(true); if (onset) onset(n); }
    box.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return;
      e.preventDefault(); e.stopPropagation(); set(Math.max(1, Math.min(5, (CB.store.rating.get(id) || 0) + d)));
    });
    paint(); return box;
  };

  /* ---------- meal plan ---------- */
  ui.DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
  ui.today = function () { return ui.DAYS[(new Date().getDay() + 6) % 7][0]; };
  ui.planDialog = function (r, factor) {
    var plan = CB.store.plan.get();
    ui.dialog('Add to meal plan', function (close) {
      return [h('p', 'Which day would you like ', h('strong', r.title), '?'),
        h('div.day-picks', ui.DAYS.map(function (d) {
          var n = (plan[d[0]] || []).length;
          return h('button.btn', { type: 'button', onclick: function () {
            CB.store.plan.add(d[0], r.id, factor || 1); close(); ui.sound('pick'); ui.cat('plan');
            ui.toast({ icon: 'calendar', text: 'Added to ' + d[1] + '.', action: { label: 'See plan', fn: function () { ui.go('#/plan'); } } });
          } }, h('span', d[1], d[0] === ui.today() ? ' (today)' : ''), n ? h('small', ui.plural(n, 'dish', 'dishes')) : null);
        }))];
    });
  };

  ui.empty = function (icon, title, text, actions) {
    return h('div.empty', ui.icon(icon, 5), h('h2', title), text ? h('p', text) : null, actions ? h('div.row.center', actions) : null);
  };
  ui.pageHead = function (title, sub, icon) {
    return h('div.page-head', h('h1', { tabindex: '-1' }, icon ? ui.icon(icon, 3) : null, h('span', title)), sub ? h('p', sub) : null);
  };
})(window.CB);
