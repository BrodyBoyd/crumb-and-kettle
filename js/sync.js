/* CB.sync: optional accounts. The cookbook always saves on the device first; signed in, it also keeps
 * the account's copy in step. Both sides are compared with the last version they agreed on ("base"),
 * so changes from two devices combine and things removed on one stay removed. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var KEY = 'cookbook.sync.v1', SHARED = ['extraItems', 'recent']; // other settings (season, sound) stay per device
  var MAPS = ['cooked', 'rating', 'notes', 'earned'], SETS = ['favorites', 'pantry', 'checked'];

  /* ---------- comparing and merging (plain data in, plain data out) ---------- */
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined; }
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function same(a, b) { return canon(a) === canon(b); }
  function arr(v) { return Array.isArray(v) ? v : []; }

  function mergeSet(base, mine, theirs) {
    var b = new Set(arr(base)), m = new Set(arr(mine)), t = new Set(arr(theirs));
    var out = arr(theirs).filter(function (k) { return m.has(k) || !b.has(k); });
    arr(mine).forEach(function (k) { if (!t.has(k) && !b.has(k)) out.push(k); });
    return out;
  }
  function mergeMap(base, mine, theirs, clash, shared) {
    var out = {}, keys = new Set(Object.keys(theirs || {}).concat(Object.keys(mine || {})));
    keys.forEach(function (k) {
      var b = own(base, k), m = own(mine, k), t = own(theirs, k), v;
      if (same(m, t) || same(m, b)) v = t; else if (same(t, b)) v = m; else v = clash(b, m, t, shared);
      if (v !== undefined) out[k] = v;
    });
    return out;
  }
  var CLASH = {
    // Both cooked it: add both. With no shared history, take the higher count so nothing is counted twice.
    cooked: function (b, m, t, shared) {
      m = m || { n: 0, last: 0 }; t = t || { n: 0, last: 0 };
      var n = shared ? Math.max(0, m.n + t.n - (b ? b.n : 0)) : Math.max(m.n, t.n);
      return n ? { n: n, last: Math.max(m.last || 0, t.last || 0) } : undefined;
    },
    rating: function (b, m, t) { return m === undefined ? t : m; },
    // Two different edits of one note: keep both rather than lose someone's words.
    notes: function (b, m, t) {
      if (!m || !t) return m || t;
      return m.indexOf(t) >= 0 ? m : t.indexOf(m) >= 0 ? t : t + '\n\n' + m;
    },
    earned: function (b, m, t) { return m && t ? Math.min(m, t) : m || t; }
  };
  function drop(list, c) { for (var i = 0; i < list.length; i++) if (canon(list[i]) === c) { list.splice(i, 1); return true; } return false; }
  // A day may hold the same dish twice, so work out what this device added and removed.
  function mergeDay(base, mine, theirs, shared) {
    var out = arr(theirs).slice(), left = arr(shared ? base : theirs).slice(), added = [];
    var theirNew = arr(theirs).slice();
    arr(shared ? base : []).forEach(function (e) { drop(theirNew, canon(e)); });
    arr(mine).forEach(function (e) { if (!drop(left, canon(e))) added.push(e); });
    if (shared) left.forEach(function (e) { drop(out, canon(e)); });
    // Both devices adding the same dish to a day means one dish.
    added.forEach(function (e) { if (!drop(theirNew, canon(e))) out.push(e); });
    return out.slice(0, 50);
  }
  function itemMap(list) { var o = {}; arr(list).forEach(function (x) { if (x && typeof x.text === 'string') o['i' + x.text.toLowerCase()] = x; }); return o; }
  function merge(base, mine, theirs) {
    var out = {}, shared = !!base;
    base = base || {}; theirs = theirs || {};
    SETS.forEach(function (a) { out[a] = mergeSet(base[a], mine[a], theirs[a]); });
    MAPS.forEach(function (a) { out[a] = mergeMap(base[a], mine[a], theirs[a], CLASH[a], shared); });
    out.plan = {};
    CB.store.DAYS.forEach(function (d) { out.plan[d] = mergeDay(own(base.plan, d), own(mine.plan, d), own(theirs.plan, d), shared); });
    var bs = base.settings || {}, ms = mine.settings || {}, ts = theirs.settings || {};
    var items = mergeMap(itemMap(bs.extraItems), itemMap(ms.extraItems), itemMap(ts.extraItems), function (b, m, t) { return m || t; });
    // Tastes are answered as a whole; if both devices changed them, the newer answers win.
    var mt = ms.taste, tt = ts.taste, taste = same(mt, tt) || same(mt, bs.taste) ? tt : same(tt, bs.taste) ? mt : !mt ? tt : !tt ? mt : (mt.at || 0) >= (tt.at || 0) ? mt : tt;
    out.settings = {
      extraItems: Object.keys(items).map(function (k) { return items[k]; }),
      recent: same(ms.recent, bs.recent) && ts.recent ? ts.recent : Array.from(new Set(arr(ms.recent).concat(arr(ts.recent)))).slice(0, 12)
    };
    if (taste) out.settings.taste = taste;
    return out;
  }

  /* ---------- this device's copy ---------- */
  function raw() { return JSON.parse(CB.store.exportJSON()).data; }
  function snapshot() {
    var d = raw(), s = {};
    SHARED.forEach(function (k) { s[k] = arr(own(d.settings, k)); });
    if (own(d.settings, 'taste')) s.taste = d.settings.taste;
    d.settings = s;
    return d;
  }
  // A new account's copy has no areas yet; give it the same shape as a snapshot.
  function fill(d) {
    d = d || {};
    var out = {}, s = d.settings || {};
    SETS.forEach(function (a) { out[a] = arr(d[a]); });
    MAPS.forEach(function (a) { out[a] = d[a] || {}; });
    out.plan = {};
    CB.store.DAYS.forEach(function (k) { out.plan[k] = arr(own(d.plan, k)); });
    out.settings = { extraItems: arr(s.extraItems), recent: arr(s.recent) };
    if (s.taste) out.settings.taste = s.taste;
    return out;
  }
  var quietUntil = 0, applying = false;
  function apply(next) {
    var now = snapshot(), changed = {}, any = false;
    Object.keys(next).forEach(function (a) { if (!same(next[a], now[a])) { changed[a] = next[a]; any = true; } });
    if (!any) return;
    if (changed.settings) { var mine = raw().settings; delete mine.taste; changed.settings = Object.assign(mine, changed.settings); }
    quietUntil = Date.now() + 1500; applying = true;
    try { CB.store.importJSON(JSON.stringify({ app: 'cozy-cookbook', version: 1, data: changed })); } finally { applying = false; }
  }
  function isEmpty(d) {
    return !SETS.some(function (a) { return d[a].length; }) &&
      !['cooked', 'rating', 'notes'].some(function (a) { return Object.keys(d[a]).length; }) &&
      !Object.keys(d.plan).some(function (k) { return d.plan[k].length; }) && !d.settings.extraItems.length && !d.settings.taste;
  }

  /* ---------- who is signed in: {user, uid, token, rev, base}; token is null after signing out ---------- */
  var memory = null;
  function account() {
    if (!CB.store.isPersistent()) return memory;
    try { var v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v.user === 'string' ? v : null; } catch (e) { return memory; }
  }
  function remember(a) {
    memory = a;
    try { if (a) localStorage.setItem(KEY, JSON.stringify(a)); else localStorage.removeItem(KEY); } catch (e) { /* this visit only */ }
  }

  /* ---------- talking to the server ---------- */
  function request(method, path, body, token, quick) {
    var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 90000); // a sleeping free server needs about a minute
    var text = body ? JSON.stringify(body) : undefined, headers = {};
    if (text) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    return fetch(CB.API_URL + '/api/' + path, { method: method, headers: headers, body: text, signal: stop.signal, keepalive: !!quick && (text || '').length < 60000 })
      .then(function (r) { return r.json().then(function (j) { j.status = r.status; return j; }); })
      .catch(function () { return { status: 0, error: 'The account server could not be reached. Check your connection and try again.' }; })
      .then(function (j) { clearTimeout(t); return j; });
  }

  var listeners = [], state = 'idle', lastSaved = 0, timer, retry;
  function tell(s) {
    if (s === 'saved') lastSaved = Date.now();
    state = s;
    listeners.slice().forEach(function (fn) { try { fn(s); } catch (e) { console.error(e); } });
  }
  // One tab at a time, so two open tabs never work from different versions.
  var chain = Promise.resolve();
  function alone(fn) {
    function run() { return navigator.locks ? navigator.locks.request('cookbook-sync', fn) : fn(); }
    var p = chain.then(run, run);
    chain = p.catch(function () {});
    return p;
  }

  function step(quick, tries) {
    var a = account();
    if (!a || !a.token) return 'idle';
    CB.store.reload(); // another tab may have saved since
    var sent = snapshot(), dirty = !!a.base && !same(sent, a.base); // first time: fetch, then combine
    if (dirty) { a.sent = [sent].concat(arr(a.sent)).slice(0, 4); remember(a); } // saves not yet answered
    var ask = dirty ? request('PUT', 'data', { baseRev: a.rev, data: sent, cuisines: CB.store.progress().cuisines }, a.token, quick) : request('GET', 'data?rev=' + a.rev, null, a.token);
    return ask.then(function (r) {
      var cur = account();
      if (!cur || cur.token !== a.token) return 'idle'; // signed out meanwhile
      if (r.status === 401) { cur.token = null; remember(cur); return 'expired'; }
      if (r.status === 200 && dirty) {
        a.rev = r.rev; a.base = sent; delete a.sent; remember(a);
        CB.store.reload();
        if (!same(snapshot(), sent)) later();
        return 'saved';
      }
      if (r.status === 200 && r.same) return 'saved';
      if (r.status === 200 || r.status === 409) {
        CB.store.reload();
        // An earlier save may have arrived without this device hearing back (a phone that locked, say).
        arr(a.sent).some(function (x) { if (!same(fill(r.data), x)) return false; a.base = x; return true; });
        apply(merge(a.base, snapshot(), r.data)); // includes anything changed while waiting
        a.rev = r.rev; a.base = fill(r.data); delete a.sent; remember(a);
        if (same(snapshot(), a.base)) return 'saved';
        return tries > 0 ? step(quick, tries - 1) : 'waiting';
      }
      return r.status === 413 ? 'full' : 'waiting';
    });
  }
  function now(quick) {
    var a = account();
    if (!a || !a.token) return Promise.resolve('idle');
    clearTimeout(timer); clearTimeout(retry); tell('syncing');
    return alone(function () { return step(quick === true, 4); }).catch(function (e) { console.error(e); return 'waiting'; }).then(function (s) {
      tell(s);
      if (s === 'waiting') { clearTimeout(retry); retry = setTimeout(now, 30000); }
      return s;
    });
  }
  function later() { clearTimeout(timer); timer = setTimeout(now, 1500); }
  function unsaved() { var a = account(); return !!a && !!a.token && (!a.base || !same(snapshot(), a.base)); }

  /* ---------- signing in and out ---------- */
  function enter(path, body, keepLocal) {
    return request('POST', path, body).then(function (r) {
      if (r.status !== 200) return { ok: false, error: r.error || 'That did not work. Try again.' };
      return alone(function () {
        var old = account(), again = keepLocal && old && old.uid === r.uid && !!old.base;
        if (!keepLocal) apply(fill({}));
        remember({ user: r.username, uid: r.uid, token: r.token, rev: again ? old.rev : -1, base: again ? old.base : null });
      }).then(function () { return now(); }).then(function (s) { return { ok: true, state: s, recoveryCode: r.recoveryCode }; });
    });
  }
  function leave(clear) {
    // Clearing is only safe once everything here is also in the account.
    return (clear ? now() : Promise.resolve('saved')).then(function (s) {
      if (clear && (s !== 'saved' || unsaved())) return { ok: false, error: 'Your latest changes have not reached your account yet, so nothing was removed. Try again when you are online.' };
      var token = null;
      return alone(function () {
        var a = account();
        token = a && a.token;
        if (clear) { remember(null); apply(fill({})); } else if (a) { a.token = null; remember(a); }
      }).then(function () {
        tell('idle');
        if (token) request('POST', 'logout', {}, token);
        return { ok: true };
      });
    });
  }

  CB.sync = {
    merge: merge, // exposed for tests
    user: function () { var a = account(); return a && a.token ? a.user : null; },
    lastUser: function () { var a = account(); return a ? a.user : null; },
    state: function () { return state; },
    lastSaved: function () { return lastSaved; },
    hasLocal: function () { return !isEmpty(snapshot()); },
    applying: function () { return applying; },
    quiet: function () { return Date.now() < quietUntil; },
    on: function (fn) { listeners.push(fn); },
    off: function (fn) { listeners = listeners.filter(function (x) { return x !== fn; }); },
    now: now,
    signup: function (u, p, hidden) { return enter('signup', { username: u, password: p, hidden: !!hidden }, true); },
    // Sends this device's latest dishes first, so your own place is up to date.
    leaderboard: function () {
      return now().then(function () {
        var a = account();
        return request('GET', 'leaderboard?cuisines=' + CB.store.progress().cuisines, null, a && a.token);
      });
    },
    setHidden: function (hidden) { var a = account(); return request('PUT', 'profile', { hidden: hidden }, a && a.token); },
    login: function (u, p, keepLocal) { return enter('login', { username: u, password: p }, keepLocal); },
    recover: function (u, code, p, keepLocal) { return enter('recover', { username: u, code: code, password: p }, keepLocal); },
    logout: leave,
    remove: function (p) {
      var a = account();
      return request('POST', 'delete', { password: p }, a && a.token).then(function (r) {
        if (r.status !== 200) return { ok: false, error: r.error };
        remember(null); tell('idle');
        return { ok: true };
      });
    },
    init: function () {
      CB.store.on(function () { if (!applying && CB.sync.user()) later(); });
      document.addEventListener('visibilitychange', function () { if (!document.hidden) now(); else if (unsaved()) now(true); });
      addEventListener('online', function () { now(); });
      addEventListener('storage', function (e) { if (e.key === KEY) tell(CB.sync.user() ? 'saved' : 'idle'); });
      setInterval(function () { if (!document.hidden) now(); }, 300000);
      now();
    }
  };
})(window.CB);
