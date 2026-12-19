/* Cook mode: one large step at a time, with its ingredients and timers to hand. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h, C = null;
  var GENERIC = { fresh: 1, ground: 1, large: 1, small: 1, dried: 1, whole: 1, plain: 1, white: 1, black: 1, red: 1, green: 1, brown: 1, hot: 1, cold: 1, baking: 1, powder: 1, oil: 1, water: 1, sauce: 1, juice: 1, leaves: 1, leaf: 1, seeds: 1, seed: 1, chopped: 1, sliced: 1 };

  // Ingredients this step mentions, so nobody has to scroll back with floury hands.
  function usedIn(step, r) {
    var s = ' ' + step.toLowerCase() + ' ', seen = {};
    function says(w) {
      w = w.toLowerCase().replace(/[^a-zà-ÿ' -]/g, '').trim(); if (w.length < 3) return false;
      var stem = w.replace(/(?:ies|y)$/, '').replace(/(?:oes|es|s)$/, '');
      if (stem.length < 3) stem = w;
      return new RegExp('[^a-z]' + stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:s|es|oes|y|ies|e)?[^a-z]').test(s);
    }
    return r.ingredients.filter(function (ing) {
      var label = ing.key ? ui.ingLabel(ing.key) : ing.name || '', hit = says(label);
      if (!hit) { var words = label.split(/\s+/), last = words[words.length - 1] || ''; hit = !GENERIC[last.toLowerCase()] && says(last); }
      var id = ing.text; if (!hit || seen[id]) return false; seen[id] = 1; return true;
    });
  }

  function open(r, at) {
    var n = Math.max(0, Math.min(r.steps.length + 1, parseInt(at, 10) || 0));
    if (C && C.r === r) { if (C.n !== n) { C.n = n; draw(); } return; }
    close();
    var y = scrollY;
    C = { r: r, n: n, y: y, body: h('div.cook-body', { tabindex: '-1' }), bar: h('div.cook-progress', { 'aria-hidden': 'true' }), dock: h('div.cook-timers'), foot: h('div.cook-foot'), awake: h('span.cook-awake') };
    C.el = h('div.cook', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Cooking ' + r.title },
      h('div.cook-head', h('button.btn.small', { type: 'button', onclick: exit }, ui.icon('cross', 2), 'Close'), h('p.cook-title', r.title), C.awake), C.bar, C.dock, C.body, C.foot);
    document.body.appendChild(C.el);
    document.documentElement.classList.add('locked');
    ['topbar', 'main', 'footer', 'tabbar'].forEach(function (id) { document.getElementById(id).inert = true; });
    ui.cooking = true; ui.keepAwake(); ui.timers.mountIn(C.dock);
    document.addEventListener('keydown', keys); document.addEventListener('ck-awake', awake); awake();
    var x0 = null, y0;
    C.body.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
    C.body.addEventListener('touchend', function (e) {
      if (x0 === null) return; var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if (Math.abs(dx) > 80 && Math.abs(dy) < 50) go(C.n + (dx < 0 ? 1 : -1));
    }, { passive: true });
    draw();
  }
  function awake() { if (C) C.awake.textContent = ui.awake() ? 'Screen stays on' : ''; }
  function close() {
    if (!C) return;
    var y = C.y; ui.timers.mountIn(null); C.el.remove(); C = null;
    document.documentElement.classList.remove('locked');
    ['topbar', 'main', 'footer', 'tabbar'].forEach(function (id) { document.getElementById(id).inert = false; });
    ui.cooking = false; ui.keepAwake();
    document.removeEventListener('keydown', keys); document.removeEventListener('ck-awake', awake);
    scrollTo(0, y);
    var b = document.querySelector('.actions .btn.primary'); if (b) b.focus({ preventScroll: true });
  }
  function exit() { ui.back(ui.recipeHref(C.r)); }
  function go(n) {
    if (n < 0 || n > C.r.steps.length + 1) return;
    C.n = n; ui.sound('page'); ui.go(ui.recipeHref(C.r) + '?cook=' + n, { replace: true, silent: true }); draw();
  }
  function keys(e) {
    if (!C || ui.currentDialog || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.getAttribute('role') === 'radio') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(C.n + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(C.n - 1); }
    else if (e.key === 'Escape') exit();
    else if (e.key === 'Tab') { // keep focus inside
      var f = C.el.querySelectorAll('button:not([disabled]),a[href],input,[tabindex="0"]'), a = document.activeElement;
      if (!f.length) return;
      if (e.shiftKey && (a === f[0] || a === C.body)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  }

  function allIngredients() {
    var r = C.r;
    ui.dialog('Ingredients', function () { return h('div.cook-ings', ui.ingredientList(r, ui.factor.get(r.id))); });
  }
  function customTimer() {
    ui.dialog('Set a timer', function (shut) {
      function add(m) { ui.timers.start({ label: C && C.n && C.n <= C.r.steps.length ? 'Step ' + C.n : 'Timer', seconds: m * 60, recipeId: C ? C.r.id : null }); shut(); }
      var inp = h('input', { type: 'number', min: 1, max: 1440, inputmode: 'numeric', id: 'tmin', 'aria-label': 'Minutes' });
      return [h('div.day-picks', [1, 3, 5, 10, 15, 20, 30, 45, 60].map(function (m) { return h('button.btn', { type: 'button', onclick: function () { add(m); } }, ui.mins(m)); })),
        h('form.row', { onsubmit: function (e) { e.preventDefault(); var v = parseFloat(inp.value); if (v > 0 && v <= 1440) add(v); else inp.focus(); } }, h('label', { for: 'tmin' }, 'Other'), inp, h('span', 'minutes'), h('button.btn.primary', { type: 'submit' }, 'Start'))];
    });
  }

  function draw() {
    var r = C.r, n = C.n, last = r.steps.length, f = ui.factor.get(r.id);
    ui.clear(C.bar);
    for (var i = 1; i <= last; i++) C.bar.appendChild(h('span', { class: i < n ? 'done' : i === n ? 'now' : '' }));
    if (n === 0) {
      ui.fill(C.body, h('div.cook-page', h('h2.cook-h', 'Get everything ready'), h('p', 'Tick things off as you put them on the counter.'), ui.scaler(r, function () { draw(); }), h('div.cook-ings', ui.ingredientList(r, f))));
    } else if (n <= last) {
      var text = r.steps[n - 1], used = usedIn(text, r);
      ui.fill(C.body, h('div.cook-page', h('h2.cook-h', 'Step ' + n + ' of ' + last),
        h('p.cook-step', { class: text.length > 420 ? 'l3' : text.length > 200 ? 'l2' : '' }, ui.stepText(text, r, n)),
        used.length ? h('div.cook-used', h('h3', 'For this step'), h('ul', used.map(function (x) { return h('li', ui.icon(x.key ? ui.ingIcon(x.key) : 'basket', 2), h('span', ui.ingText(x, f))); }))) : null));
    } else {
      var did = h('button.btn.primary.big', { type: 'button', onclick: function () { ui.markCooked(r, function () { did.disabled = false; ui.fill(did, ui.icon('chef-hat', 2), 'I cooked this'); }); did.disabled = true; ui.fill(did, ui.icon('check', 2), 'Added to your journal'); confetti(C.body); } }, ui.icon('chef-hat', 2), 'I cooked this');
      ui.fill(C.body, h('div.cook-page.cook-end', ui.icon(r.icon, 6), h('h2.cook-h', 'Ready to serve!'), h('p', 'Enjoy your ' + r.title + '.'), did, h('h3', 'How was it?'), ui.stars(r.id)));
    }
    ui.fill(C.foot,
      h('div.cook-extra', h('button.btn.small', { type: 'button', onclick: allIngredients }, ui.icon('basket', 2), 'All ingredients'), h('button.btn.small', { type: 'button', onclick: customTimer }, ui.icon('timer', 2), 'Set a timer')),
      h('div.cook-nav', h('button.btn.big', { type: 'button', disabled: n === 0, onclick: function () { go(C.n - 1); } }, ui.icon('arrow-left', 2), 'Back'),
        n <= last ? h('button.btn.primary.big', { type: 'button', onclick: function () { go(C.n + 1); } }, n === 0 ? 'Start' : n === last ? 'Finish' : 'Next step', ui.icon('arrow-right', 2))
          : h('button.btn.big', { type: 'button', onclick: exit }, 'Back to recipe')));
    C.body.scrollTop = 0; C.body.focus({ preventScroll: true });
    ui.say(n === 0 ? 'Get everything ready' : n <= last ? 'Step ' + n + ' of ' + last : 'Ready to serve');
  }

  function confetti(box) {
    if (ui.reduced()) return;
    var names = ['star', 'heart', 'flower', 'leaf', 'cookie', 'carrot', C.r.icon];
    for (var i = 0; i < 22; i++) {
      var p = ui.icon(names[i % names.length], 2); p.classList.add('confetti');
      p.style.left = Math.random() * 96 + '%'; p.style.animationDelay = Math.random() * .5 + 's'; p.style.animationDuration = 1.4 + Math.random() * 1.2 + 's';
      box.appendChild(p); setTimeout(function (x) { x.remove(); }, 3400, p);
    }
  }

  ui.cook = { open: open, close: close, isOpen: function () { return !!C; } };
})(window.CB);
