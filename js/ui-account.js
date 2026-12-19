/* Account: sign in, sign up, recovery code, sync status, sign out, delete. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, h = ui.h, sync = CB.sync, HREF = '#/journal?tab=account';
  var mode = 'in', freshCode = null;

  function field(label, name, type, auto, hint) {
    var id = ui.uid('f');
    var input = h('input', { id: id, name: name, type: type, autocomplete: auto, autocapitalize: 'none', spellcheck: 'false', required: true, maxlength: type === 'password' ? 200 : 60 });
    return { input: input, el: h('div.field', h('label', { for: id }, label), input, hint ? h('p.fine', hint) : null) };
  }
  // A form that shows progress, then an error or the result. `send` returns a promise of {ok, error}.
  function form(fields, label, send, after) {
    var msg = h('p.form-msg', { role: 'alert' }), go = h('button.btn.primary', { type: 'submit' }, label), busy = false;
    return h('form.account-form', { onsubmit: function (e) {
      e.preventDefault();
      if (busy) return;
      busy = true; go.disabled = true; go.textContent = 'One moment…'; ui.clear(msg);
      var slow = setTimeout(function () { ui.fill(msg, 'The server is waking up. This can take up to a minute.'); }, 4000);
      send().then(function (r) {
        clearTimeout(slow); busy = false; go.disabled = false; go.textContent = label; ui.clear(msg);
        if (r.ok) return after(r);
        ui.fill(msg, r.error || 'That did not work. Try again.');
      });
    } }, fields, msg, h('div.row', go));
  }
  function keepBox() {
    if (!sync.hasLocal()) return { el: null, on: function () { return true; } };
    var box = h('input', { type: 'checkbox', checked: true });
    return { on: function () { return box.checked; }, el: h('label.keep', box, h('span', 'Add what is saved on this device to my account', h('small', 'If you untick this, it is removed from this device.'))) };
  }
  function swap(to, text) {
    return h('button.linkish', { type: 'button', onclick: function () { mode = to; ui.refresh(); var f = document.querySelector('.account-form input'); if (f) f.focus(); } }, text);
  }
  function arrived(r) {
    freshCode = r.recoveryCode || null; mode = 'in';
    ui.toast({ icon: 'check', text: 'You are signed in as ' + sync.user() + '.' });
    ui.refresh();
  }

  function signedOut() {
    var up = mode === 'up', keep = keepBox();
    var name = field('Username', 'username', 'text', 'username', up ? '3 to 24 letters, numbers, dashes or underscores.' : null);
    if (sync.lastUser() && !up) name.input.value = sync.lastUser();
    if (up) {
      var p = field('Password', 'password', 'password', 'new-password', 'At least 10 characters.');
      var show = h('input', { type: 'checkbox', checked: true });
      return h('div.panel.account', h('h2', 'Create an account'), h('p', 'What is saved on this device goes into your new account.'),
        form([name.el, p.el, h('label.keep', show, h('span', 'Show me on the leaderboard', h('small', 'Other signed-in cooks see your username, level and most-cooked recipe. You can change this later.')))],
          'Create account', function () { return sync.signup(name.input.value, p.input.value, !show.checked); }, arrived),
        h('p', 'Already have one? ', swap('in', 'Sign in')));
    }
    if (mode === 'lost') {
      var code = field('Recovery code', 'code', 'text', 'off', 'The four groups of letters and numbers you were given.');
      var np = field('New password', 'password', 'password', 'new-password', 'At least 10 characters.');
      return h('div.panel.account', h('h2', 'Reset your password'), h('p', 'This signs out all your other devices and gives you a new recovery code.'),
        form([name.el, code.el, np.el, keep.el], 'Reset password', function () { return sync.recover(name.input.value, code.input.value, np.input.value, keep.on()); }, arrived),
        h('p', swap('in', 'Back to sign in')));
    }
    var pw = field('Password', 'password', 'password', 'current-password');
    return h('div.panel.account', h('h2', 'Sign in'), h('p', 'Keep the same favorites, notes, pantry and plans on all your devices. The cookbook works without an account too.'),
      form([name.el, pw.el, keep.el], 'Sign in', function () { return sync.login(name.input.value, pw.input.value, keep.on()); }, arrived),
      h('p', 'New here? ', swap('up', 'Create an account')), h('p', swap('lost', 'Forgot your password?')));
  }

  function codeCard() {
    return h('div.code-card', h('h3', 'Save your recovery code'), h('p', 'It is the only way back in if you forget your password, and it is shown just this once.'), h('p.code', freshCode),
      h('div.row',
        h('button.btn', { type: 'button', onclick: function () { ui.copy(freshCode).then(function (ok) { ui.toast(ok ? 'Recovery code copied.' : 'Select the code and copy it by hand.'); }); } }, 'Copy code'),
        h('button.btn.primary', { type: 'button', onclick: function () { freshCode = null; ui.refresh(); if (!ui.taste.get()) ui.tasteQuiz(); } }, 'I have saved it')));
  }
  function status() {
    var s = sync.state(), at = sync.lastSaved();
    if (s === 'syncing') return 'Syncing…';
    if (s === 'waiting') return 'Saved on this device. It will sync when the server can be reached.';
    if (s === 'full') return 'Your account is full, so new changes stay on this device. Shortening some notes will help.';
    return at ? 'Everything is synced. Last checked at ' + new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.' : 'Not checked yet.';
  }
  function askOut() {
    ui.dialog('Sign out', function (close) {
      var msg = h('p.form-msg', { role: 'alert' });
      function out(clear) {
        return function () {
          var b = this; b.disabled = true; ui.clear(msg);
          sync.logout(clear).then(function (r) {
            b.disabled = false;
            if (!r.ok) return ui.fill(msg, r.error);
            close(); freshCode = null; ui.toast('You are signed out.'); ui.refresh();
          });
        };
      }
      return [h('p', 'Your account keeps everything. What should happen to the copy on this device?'), msg,
        h('div.row', h('button.btn.primary', { type: 'button', onclick: out(false) }, 'Keep it here'), h('button.btn', { type: 'button', onclick: out(true) }, 'Remove it from this device')),
        h('p.fine', 'Remove it if other people use this device.')];
    });
  }
  function askDelete() {
    ui.dialog('Delete account', function (close) {
      var pw = field('Password', 'password', 'password', 'current-password');
      return [h('p', 'This deletes your account and its saved copy for good. What is on this device stays.'),
        form([pw.el], 'Delete my account', function () { return sync.remove(pw.input.value); }, function () { close(); freshCode = null; ui.toast('Your account is deleted.'); ui.refresh(); })];
    });
  }
  function signedIn() {
    var line = h('p.sync-line', { role: 'status' }, status());
    function paint() { if (!line.isConnected) return sync.off(paint); line.textContent = status(); }
    setTimeout(function () { sync.on(paint); paint(); }, 0);
    return h('div.panel.account', h('h2', 'Signed in as ' + sync.user()), line, freshCode ? codeCard() : null,
      h('div.row',
        h('button.btn', { type: 'button', onclick: function () { sync.now(); } }, 'Sync now'),
        h('button.btn', { type: 'button', onclick: askOut }, 'Sign out'),
        h('button.linkish', { type: 'button', onclick: askDelete }, 'Delete account')),
      h('p.fine', 'To show or hide yourself on the leaderboard, use the switch on the ', h('a', { href: '#/journal?tab=leaderboard' }, 'Leaderboard page'), '.'));
  }
  /* ---------- leaderboard ---------- */
  function cookRow(c, mine) {
    var r = CB.store.rankFor(c.xp), dish = c.top && CB.engine.get(c.top);
    return h('li.cook-row', { class: mine ? 'me' : '', 'aria-current': mine ? 'true' : null },
      h('span.cook-rank', c.rank <= 3 && !c.off ? ui.icon('trophy', 2) : null, h('b', c.off ? '–' : String(c.rank))),
      h('div.cook-who', h('strong', c.username, mine ? h('span.you', 'You') : null), h('span', 'Level ' + r.level + ' · ' + r.title)),
      h('div.cook-dish', h('small', 'Most cooked'), dish ? h('a', { href: ui.recipeHref(dish) }, dish.title) : h('span', 'Nothing yet'), dish ? h('small', ui.plural(c.topCount, 'time')) : null));
  }
  ui.leaderboard = function () {
    if (!sync.user()) return h('div.panel', ui.empty('trophy', 'Sign in to see the leaderboard', 'See how your level compares with other cooks, and what they make most.', h('a.btn.primary', { href: HREF }, 'Sign in or create an account')));
    var box = h('div.panel.ranks', { 'aria-busy': 'true' }, h('p', { role: 'status' }, 'Fetching the leaderboard…'));
    var slow = setTimeout(function () { ui.fill(box, h('p', { role: 'status' }, 'The server is waking up. This can take up to a minute.')); }, 4000);
    function draw(r) {
      clearTimeout(slow); box.removeAttribute('aria-busy');
      if (r.status !== 200) return ui.fill(box, ui.empty('leaf', 'The leaderboard did not load', r.error || 'Try again soon.', h('button.btn.primary', { type: 'button', onclick: function () { ui.refresh(); } }, 'Try again')));
      var me = r.me, listed = r.cooks.some(function (c) { return c.username === me.username; });
      var sw = h('input', { type: 'checkbox', checked: !me.hidden, onchange: function () {
        var want = !sw.checked; sw.disabled = true;
        sync.setHidden(want).then(function (x) {
          sw.disabled = false;
          if (x.status !== 200) { sw.checked = want; ui.toast({ icon: 'cross', text: x.error || 'That did not save. Try again.' }); return; }
          ui.toast(want ? 'You are off the leaderboard.' : 'You are on the leaderboard.'); sw.blur(); ui.refresh();
        });
      } });
      ui.fill(box, h('h2', 'Leaderboard'),
        r.cooks.length ? h('ol.cooks', r.cooks.map(function (c) { return cookRow(c, c.username === me.username); })) : h('p', 'Nobody is here yet. Cook a dish to take first place.'),
        !listed && !me.hidden && me.xp > 0 ? h('ol.cooks', cookRow(me, true)) : null,
        !me.xp && !me.hidden ? h('p', 'You will appear here once you press “I cooked this” on a recipe.') : null,
        h('label.keep', sw, h('span', 'Show me on the leaderboard', h('small', 'Signed-in cooks see your username, level and most-cooked recipe. Nothing else is shared.'))));
    }
    sync.leaderboard().then(draw);
    return box;
  };

  ui.accountPanel = function () { return sync.user() ? signedIn() : signedOut(); };

  ui.accountButton = function () {
    var a = h('a.btn-icon.account-btn', { href: HREF }, ui.icon('chef-hat', 2));
    function paint() {
      var u = sync.user(), s = sync.state();
      a.setAttribute('aria-label', u ? 'Account: ' + u : 'Sign in'); a.title = u ? 'Account: ' + u : 'Sign in';
      a.dataset.sync = !u ? 'out' : s === 'waiting' || s === 'full' ? 'waiting' : 'ok';
    }
    sync.on(paint); paint();
    return a;
  };

  ui.initAccount = function () {
    var pending = false, was = sync.user();
    function busy() { var a = document.activeElement; return ui.currentDialog || ui.cook.isOpen() || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
    function flush() { if (pending && !busy()) { pending = false; ui.season.apply(); ui.refresh(); } }
    // Redraw only when another device changed something, and never under someone's fingers.
    CB.store.on(function () { if (sync.applying()) pending = true; });
    sync.on(function (s) {
      if (s === 'expired') ui.toast({ icon: 'chef-hat', text: 'You have been signed out. Sign in again to keep syncing.', ms: 8000, action: { label: 'Sign in', fn: function () { ui.go(HREF); } } });
      var u = sync.user();
      if (u !== was) { was = u; pending = true; }
      if (s !== 'syncing') flush();
    });
    document.addEventListener('focusout', function () { setTimeout(flush, 200); });
    sync.init();
  };
})(window.CB);
