/* The kitchen cat: sits in the top bar, reacts to what you do, likes being petted. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h, cats = [], quietUntil = 0, pets = 0;
  var LINES = {
    pet: ['Purrrr.', 'Mrrp!', 'More, please.', 'Is it dinner yet?', 'You smell like butter.', 'I tested the sunny spot. It works.'],
    love: ['Good pick.', 'Saved that one!', 'Ooh, yes.'],
    cooked: ['Smells wonderful!', 'Did you save me a bite?', 'Best supper yet. Mrrp.'],
    timer: ['Time’s up!'],
    none: ['Nothing in that cupboard…', 'Hmm. Try one filter fewer?'],
    level: ['Look at you go!'], plan: ['A tidy week. I approve.'], surprise: ['Ooh, what’s this?']
  };
  ui.catButton = function (scale) {
    var bubble = h('span.cat-bubble', { hidden: true, 'aria-hidden': 'true' });
    var c;
    var btn = h('button.cat', { type: 'button', 'aria-label': 'Pet the cat', onclick: function () {
      pets++; ui.sound('meow'); react(c, 'pet', pets % 10 === 0 ? 'That is ' + pets + ' pets. Best day.' : null);
    } }, ui.anim('cat', scale || 3, 700));
    c = { el: h('span.cat-wrap', btn, bubble), btn: btn, bubble: bubble, n: 0 };
    cats.push(c);
    return c.el;
  };
  function react(c, kind, text) {
    var lines = LINES[kind] || LINES.pet;
    c.bubble.textContent = text || lines[c.n++ % lines.length];
    c.bubble.hidden = false;
    c.btn.classList.remove('hop'); void c.btn.offsetWidth; c.btn.classList.add('hop');
    if ((kind === 'pet' || kind === 'love' || kind === 'cooked') && !ui.reduced()) {
      var ht = ui.icon('heart', 1); ht.className = 'px cat-heart'; ht.style.left = (20 + Math.random() * 50) + '%';
      c.el.appendChild(ht); setTimeout(function () { ht.remove(); }, 900);
    }
    clearTimeout(c.t); c.t = setTimeout(function () { c.bubble.hidden = true; }, kind === 'timer' ? 6000 : 2600);
  }
  ui.cat = function (kind) {
    var now = Date.now(); if (now < quietUntil && kind !== 'timer' && kind !== 'cooked') return;
    quietUntil = now + 4000;
    cats = cats.filter(function (c) { return c.el.isConnected; });
    if (cats[0]) react(cats[0], kind);
  };
})(window.CB);
