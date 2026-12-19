/* Kitchen timers. They run against the wall clock, survive navigation and reload, and ring until dismissed. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h, KEY = 'ck.timers', list = [], dock, open = true, baseTitle = '', queued = {}, lastRing = 0, rows = {};

  function load() {
    try {
      var a = JSON.parse(localStorage.getItem(KEY) || '[]');
      list = Array.isArray(a) ? a.filter(function (t) { return t && t.id && t.total > 0 && (t.paused ? t.left > 0 : t.endAt > 0); }) : [];
    } catch (e) { list = []; }
    // A timer that finished long ago is history, not an alarm.
    list = list.filter(function (t) { return t.paused || t.endAt > Date.now() - 30 * 60000; });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* memory only */ } }
  function left(t) { return t.paused ? t.left : (t.endAt - Date.now()) / 1000; }
  function done(t) { return !t.paused && left(t) <= 0; }

  function unqueue(id) { if (queued[id]) { queued[id](); delete queued[id]; } }
  function queue(t) { unqueue(t.id); if (!t.paused && left(t) > 0) { var s = ui.ring(left(t)); if (s) queued[t.id] = s; } }
  function queueAll() { list.forEach(queue); }

  var T = ui.timers = {
    start: function (o) {
      var t = { id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), label: String(o.label || 'Timer').slice(0, 80), recipeId: o.recipeId || null, total: o.seconds, endAt: Date.now() + o.seconds * 1000, paused: false };
      list.push(t); save(); open = true;
      ui.unlockAudio().then(function () { if (find(t.id)) queue(t); render(); });
      ui.keepAwake(); render();
      ui.say('Timer started: ' + t.label + ', ' + ui.mins(o.seconds / 60));
      return t;
    },
    all: function () { return list.slice(); },
    // Cook mode borrows the dock so a timer is never hidden behind it.
    mountIn: function (el) { (el || document.body).appendChild(dock); dock.classList.toggle('inline', !!el); render(); }
  };
  function find(id) { return list.filter(function (t) { return t.id === id; })[0]; }
  function change(id, fn) { var t = find(id); if (t) { fn(t); save(); queue(t); ui.keepAwake(); render(); } }
  function remove(id) { unqueue(id); list = list.filter(function (t) { return t.id !== id; }); save(); ui.keepAwake(); render(); }

  function render() {
    var f = document.activeElement, fk = f && dock.contains(f) ? f.getAttribute('data-k') : null;
    ui.clear(dock); rows = {};
    dock.hidden = !list.length;
    document.body.classList.toggle('has-timers', !!list.length && !dock.classList.contains('inline'));
    if (!list.length) { if (baseTitle) document.title = baseTitle; return; }
    var ringing = list.some(done), show = open || ringing;
    dock.classList.toggle('ringing', ringing);
    rows.sum = h('span.timer-sum');
    dock.appendChild(h('button.timer-head', { type: 'button', 'data-k': 'head', 'aria-expanded': String(show), onclick: function () { open = !open; render(); } },
      ui.icon('timer', 2), h('span', list.length > 1 ? list.length + ' timers' : 'Timer'), rows.sum, h('span.chev', { 'aria-hidden': 'true' }, show ? '▾' : '▴')));
    if (show) {
      dock.appendChild(h('ul.timer-list', list.slice().sort(function (a, b) { return left(a) - left(b); }).map(function (t) {
        var time = h('span.timer-time'), bar = h('span.timer-fill'), dn = done(t);
        rows[t.id] = { time: time, bar: bar, done: dn };
        var r = t.recipeId && CB.engine.get(t.recipeId);
        return h('li.timer', { class: dn ? 'done' : '' },
          h('div.timer-info', time, h('span.timer-label', t.label), r ? h('a', { href: ui.recipeHref(r) }, r.title) : null, h('span.timer-bar', { 'aria-hidden': 'true' }, bar)),
          h('div.timer-btns', dn
            ? [h('button.btn.small.primary', { type: 'button', onclick: function () { remove(t.id); } }, 'Stop alarm'),
               h('button.btn.small', { type: 'button', onclick: function () { change(t.id, function (x) { x.endAt = Date.now() + 60000; x.total = 60; x.rang = false; }); } }, '+1 min')]
            : [h('button.btn.small', { type: 'button', 'data-k': 'p' + t.id, 'aria-label': (t.paused ? 'Resume ' : 'Pause ') + t.label, onclick: function () {
                change(t.id, function (x) { if (x.paused) { x.endAt = Date.now() + x.left * 1000; x.paused = false; } else { x.left = left(x); x.paused = true; } });
              } }, t.paused ? 'Resume' : 'Pause'),
              h('button.btn.small', { type: 'button', 'data-k': 'a' + t.id, 'aria-label': 'Add one minute to ' + t.label, onclick: function () { change(t.id, function (x) { if (x.paused) x.left += 60; else x.endAt += 60000; x.total += 60; }); } }, '+1 min'),
              h('button.btn-icon.small', { type: 'button', 'aria-label': 'Cancel timer ' + t.label, onclick: function () { remove(t.id); } }, ui.icon('cross', 2))]));
      })));
    }
    if (!ui.audioReady()) dock.appendChild(h('button.timer-sound', { type: 'button', onclick: function () { ui.unlockAudio().then(function () { queueAll(); render(); }); } }, 'Tap here so the alarm can make a sound'));
    if (fk) { var again = dock.querySelector('[data-k="' + fk + '"]'); if (again) again.focus(); }
    tick();
  }
  function tick() {
    if (!list.length) return;
    var soon = Infinity, rerender = false, ringing = false;
    list.forEach(function (t) {
      var s = left(t), w = rows[t.id], dn = done(t);
      if (!t.paused) soon = Math.min(soon, s);
      if (w) { w.time.textContent = s <= 0 ? 'Done!' : ui.clock(s); w.bar.style.width = Math.max(0, Math.min(100, 100 * (1 - s / t.total))) + '%'; if (dn !== w.done) rerender = true; }
      if (dn) {
        ringing = true;
        if (!w) rerender = true;
        if (!t.rang) {
          t.rang = true; save();
          if (queued[t.id]) { lastRing = Date.now(); delete queued[t.id]; }
          ui.say('Time is up: ' + t.label); ui.cat('timer');
          if (navigator.vibrate) try { navigator.vibrate([300, 120, 300, 120, 500]); } catch (e) { /* optional */ }
        }
      }
    });
    if (rows.sum) rows.sum.textContent = ringing ? 'Time’s up!' : soon < Infinity ? ui.clock(soon) : 'Paused';
    if (ringing && Date.now() - lastRing > 2600 && ui.ring(0)) lastRing = Date.now();
    document.title = ringing ? '⏰ Time’s up!' : soon < Infinity ? ui.clock(soon) + ' · ' + baseTitle : baseTitle;
    if (rerender) { rerender = false; render(); }
  }
  ui.setTitle = function (t) { baseTitle = t; document.title = t; tick(); };

  // Keep the screen on while cooking or while a timer runs, where the browser allows it.
  var lock = null, wanting = false;
  ui.cooking = false;
  function wantLock() { return ui.cooking || list.some(function (t) { return !t.paused; }); }
  ui.keepAwake = function () {
    if (wantLock()) {
      if (lock || wanting || !navigator.wakeLock || document.hidden) return;
      wanting = true;
      navigator.wakeLock.request('screen').then(function (l) {
        wanting = false; lock = l; l.addEventListener('release', function () { lock = null; });
        if (!wantLock()) l.release();
      }, function () { wanting = false; /* refused, e.g. low battery */ }).then(function () { document.dispatchEvent(new Event('ck-awake')); });
    } else if (lock) { lock.release(); lock = null; }
  };
  ui.awake = function () { return !!lock; };

  T.init = function () {
    dock = document.getElementById('timer-dock'); dock.setAttribute('role', 'region'); dock.setAttribute('aria-label', 'Kitchen timers');
    load(); render(); ui.keepAwake(); setInterval(tick, 250);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { ui.keepAwake(); tick(); } });
    // Browsers only allow sound after a touch or key press: use the first one.
    var first = function () { if (!list.length || ui.audioReady()) return; ui.unlockAudio().then(function (ok) { if (ok) { queueAll(); render(); } }); };
    document.addEventListener('click', first); document.addEventListener('keydown', first);
    addEventListener('storage', function (e) { if (e.key === KEY) { Object.keys(queued).forEach(unqueue); load(); queueAll(); render(); } });
  };
})(window.CB);
