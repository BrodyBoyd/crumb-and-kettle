/* Tastes: a short quiz, and the "Picked for you" shelf it fills. Saved as the "taste" setting. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h;
  var CUISINES = ['Italian', 'Mexican', 'Chinese', 'Indian', 'Thai', 'Japanese', 'French', 'Spanish', 'Greek', 'American', 'British', 'Turkish', 'Vietnamese', 'Jamaican', 'Polish', 'Moroccan', 'Brazilian', 'Korean'];
  var LIKES = ['chicken', 'beef', 'pork', 'fish', 'shrimp', 'egg', 'cheese', 'pasta', 'rice', 'potato', 'tomato', 'mushroom', 'garlic', 'lemon', 'chocolate', 'apple'];
  var AVOIDS = ['mushroom', 'onion', 'tomato', 'eggplant', 'olive', 'cilantro', 'fish', 'shrimp', 'pork', 'beef', 'egg', 'cheese', 'coconut', 'peanut', 'chili'];
  var TIMES = [[30, '30 minutes or less', 'Quick and easy'], [60, 'Up to an hour', 'A proper supper'], [0, 'As long as it takes', 'I enjoy it']];

  function list(v) { return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }) : []; }
  ui.taste = {
    get: function () {
      var t = CB.store.settings.get('taste', null);
      if (!t || typeof t !== 'object') return null;
      return { feels: list(t.feels), cuisines: list(t.cuisines), likes: list(t.likes), avoid: list(t.avoid), diets: list(t.diets), maxMin: Number(t.maxMin) || 0 };
    },
    set: function (t) { CB.store.settings.set('taste', t ? Object.assign({}, t, { at: Date.now() }) : undefined); }
  };

  function flip(a, k) { var i = a.indexOf(k); if (i >= 0) a.splice(i, 1); else a.push(k); return i < 0; }
  function chips(items, chosen) { // items: [key, label, icon]
    return h('div.chips', items.map(function (x) {
      return h('button.chip', { type: 'button', 'aria-pressed': String(chosen.indexOf(x[0]) >= 0), onclick: function () { this.setAttribute('aria-pressed', String(flip(chosen, x[0]))); ui.sound('pick'); } }, x[2] ? ui.icon(x[2], 1) : null, x[1]);
    }));
  }
  // Suggested ingredients as item slots, plus a box to add any other.
  function ingredients(keys, chosen, other, label) {
    var box = h('div.slots');
    function draw() {
      var all = chosen.concat(keys.filter(function (k) { return chosen.indexOf(k) < 0; }));
      all = all.filter(function (k, i) { return ui.ing(k) && all.indexOf(k) === i && other.indexOf(k) < 0; });
      ui.fill(box, all.map(function (k) { return ui.slot(ui.ing(k), chosen.indexOf(k) >= 0, function (key, b) { ui.setSlot(b, flip(chosen, key)); }); }));
    }
    draw();
    return [ui.ingredientCombo({ label: label, placeholder: 'Type any ingredient', skip: function () { return chosen.concat(other); }, onpick: function (k) { if (chosen.indexOf(k) < 0) chosen.push(k); draw(); } }), box];
  }

  ui.tasteQuiz = function () {
    var a = ui.taste.get() || { feels: [], cuisines: [], likes: [], avoid: [], diets: [], maxMin: 0 }, at = 0;
    var have = CB.engine.facets({}).cuisines;
    var STEPS = [
      ['What sounds good to you?', 'Pick as many as you like.', function () { return chips(ui.FEELS.map(function (f) { return [f[0], f[1], 'feel-' + f[0]]; }), a.feels); }],
      ['Which cuisines do you love?', 'Pick as many as you like.', function () { return chips(CUISINES.filter(function (c) { return have[c]; }).map(function (c) { return [c, c]; }), a.cuisines); }],
      ['Any favorite ingredients?', 'You will see more dishes that use them.', function () { return ingredients(LIKES, a.likes, a.avoid, 'Add a favorite ingredient'); }],
      ['Anything you do not eat?', 'Dishes with these will not be picked for you.', function () {
        return [chips(ui.DIETS, a.diets), ingredients(AVOIDS, a.avoid, a.likes, 'Add an ingredient to avoid'), h('p.fine', 'Diet tags are worked out from ingredient lists. If you have an allergy, always check the recipe and the labels.')];
      }],
      ['How long do you like to cook?', null, function () {
        return h('div.time-picks', { role: 'radiogroup', 'aria-label': 'Cooking time' }, TIMES.map(function (t) {
          return h('label.time-pick', h('input', { type: 'radio', name: 'taste-time', checked: a.maxMin === t[0], onchange: function () { a.maxMin = t[0]; ui.sound('pick'); } }), h('span', h('strong', t[1]), h('small', t[2])));
        }));
      }]
    ];
    ui.dialog('Your tastes', function (close) {
      var box = h('div.quiz');
      function finish() {
        ui.taste.set(a); close(); ui.sound('win'); ui.cat('love');
        if (parseHome()) ui.refresh(); else ui.go('#/');
        setTimeout(function () { var el = document.getElementById('picked'); if (el) { el.scrollIntoView({ block: 'start', behavior: ui.reduced() ? 'auto' : 'smooth' }); el.querySelector('h2').focus({ preventScroll: true }); } }, 120);
      }
      function show(n) {
        at = n;
        var s = STEPS[n], last = n === STEPS.length - 1, title = h('h3', { tabindex: '-1' }, s[0]);
        ui.fill(box,
          h('div.quiz-steps', { 'aria-hidden': 'true' }, STEPS.map(function (x, i) { return h('span', { class: i <= n ? 'on' : '' }); })),
          h('p.fine', 'Question ' + (n + 1) + ' of ' + STEPS.length), title, s[1] ? h('p', s[1]) : null, h('div.quiz-body', s[2]()),
          h('div.row.between', n ? h('button.btn', { type: 'button', onclick: function () { show(n - 1); } }, 'Back') : h('button.btn', { type: 'button', onclick: close }, 'Not now'),
            h('button.btn.primary', { type: 'button', onclick: function () { if (last) finish(); else show(at + 1); } }, last ? 'See my picks' : 'Next')));
        if (box.isConnected) { box.parentNode.scrollTop = 0; title.focus(); }
      }
      show(0);
      return box;
    });
  };
  function parseHome() { return document.body.getAttribute('data-page') === 'home'; }

  function because(why) {
    var bits = [];
    if (why.feel) bits.push(ui.feelLabel(why.feel).toLowerCase().replace(' food', '') + ' food');
    if (why.cuisine) bits.push(why.cuisine + ' dishes');
    why.likes.slice(0, 2).forEach(function (k) { bits.push(ui.ingLabel(k).toLowerCase()); });
    if (bits.length) return 'You like ' + ui.list(bits.slice(0, 2));
    return why.time ? 'Fits the time you have' : 'Something new to try';
  }

  var SHOW = 4;
  // day: changes the picks once a day. Returns the shelf, or an invitation when there are no tastes yet.
  ui.tasteShelf = function (day) {
    var t = ui.taste.get();
    if (!t) {
      if (CB.store.settings.get('tasteLater', false)) return null;
      var ask = h('section.panel.taste-ask', { 'aria-labelledby': 'taste-h' }, ui.icon('chef-hat', 4),
        h('div', h('h2', { id: 'taste-h' }, 'Want some suggestions?'), h('p', 'Answer five quick questions and we will pick dishes for you.')),
        h('div.row', h('button.btn.primary', { type: 'button', onclick: ui.tasteQuiz }, 'Start'),
          h('button.btn', { type: 'button', onclick: function () { CB.store.settings.set('tasteLater', true); ask.remove(); ui.toast('You can find this later under Journal, Account.'); } }, 'No thanks')));
      return ask;
    }
    var turn = ui.session.get('tasteTurn', 0), grid = h('div.grid.grid-4'), note = h('p.sr-only', { 'aria-live': 'polite' });
    var all = CB.engine.recommend(t, { n: SHOW * 6, seed: day });
    function draw() {
      var from = turn * SHOW % Math.max(1, all.length), some = all.slice(from, from + SHOW);
      ui.fill(grid, some.map(function (x) { return ui.card(x.recipe, { extra: h('p.why', because(x.why)) }); }));
    }
    draw();
    return h('section.shelf', { id: 'picked' },
      h('div.section-head', h('h2', { tabindex: '-1' }, 'Picked for you'),
        h('div.row', all.length > SHOW ? h('button.headlink', { type: 'button', onclick: function () { turn++; ui.session.set('tasteTurn', turn); ui.sound('page'); draw(); note.textContent = 'New picks shown.'; } }, 'Show others') : null,
          h('button.headlink', { type: 'button', onclick: ui.tasteQuiz }, 'Change my tastes'))),
      all.length ? grid : h('div.panel', ui.empty('leaf', 'Nothing fits all of that', 'Try avoiding fewer things, or removing a diet.', h('button.btn.primary', { type: 'button', onclick: ui.tasteQuiz }, 'Change my tastes'))), note);
  };

  // For the account page.
  ui.tastePanel = function () {
    var t = ui.taste.get();
    return h('div.panel.account', h('h2', 'Your tastes'), h('p', t ? 'The front page picks dishes using your answers. Only you can see them.' : 'Answer five quick questions to get dishes picked for you on the front page.'),
      h('div.row', h('button.btn', { type: 'button', onclick: ui.tasteQuiz }, t ? 'Change my tastes' : 'Take the quiz'),
        t ? h('button.linkish', { type: 'button', onclick: function () { ui.taste.set(null); CB.store.settings.set('tasteLater', true); ui.toast('Your answers are removed.'); ui.refresh(); } }, 'Remove my answers') : null));
  };
})(window.CB);
