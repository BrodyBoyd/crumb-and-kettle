/* Synthesised sound. Effects are off by default; the timer alarm always sounds. */
window.CB = window.CB || {};
(function (CB) {
  'use strict';
  var ui = CB.ui, ctx = null;
  function audio() {
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ctx = new C(); } catch (e) { return null; } }
    return ctx;
  }
  ui.audioReady = function () { return !!ctx && ctx.state === 'running'; };
  ui.unlockAudio = function () {
    var c = audio(); if (!c) return Promise.resolve(false);
    return c.state === 'running' ? Promise.resolve(true) : c.resume().then(function () { return c.state === 'running'; }, function () { return false; });
  };
  // Plays one note; returns a function that stops it.
  function tone(c, f, at, len, vol, type) {
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, at);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + len + 0.02);
    return function () { try { o.stop(); o.disconnect(); } catch (e) { /* already ended */ } };
  }
  var FX = {
    tap: [[520, 0, .05, .035]], pick: [[660, 0, .05, .04], [880, .05, .07, .04]], heart: [[660, 0, .08, .045], [990, .08, .14, .045]],
    page: [[300, 0, .04, .03, 'triangle'], [420, .04, .06, .03, 'triangle']], meow: [[620, 0, .1, .035, 'triangle'], [820, .08, .12, .04, 'triangle'], [560, .19, .16, .03, 'triangle']],
    win: [[523, 0, .11, .05], [659, .1, .11, .05], [784, .2, .11, .05], [1047, .3, .3, .05]]
  };
  ui.sound = function (name) {
    try {
      if (!CB.store.settings.get('sound', false)) return;
      ui.unlockAudio().then(function (ok) {
        if (ok) (FX[name] || FX.tap).forEach(function (n) { tone(ctx, n[0], ctx.currentTime + n[1], n[2], n[3], n[4]); });
      });
    } catch (e) { /* sound is never essential */ }
  };
  // One alarm phrase: a bright kitchen-bell pattern. `delay` lets it be queued on the audio
  // clock ahead of time, so it is on time even if the browser throttles a background tab.
  ui.ring = function (delay) {
    if (!ctx || ctx.state !== 'running') return null;
    var t = ctx.currentTime + (delay || 0), stops = [];
    [0, .16, .32, .75, .91, 1.07].forEach(function (d, i) {
      stops.push(tone(ctx, i % 3 === 2 ? 1319 : 1047, t + d, .15, .28, 'square'));
      stops.push(tone(ctx, i % 3 === 2 ? 2637 : 2093, t + d, .3, .12, 'triangle'));
    });
    return function () { stops.forEach(function (s) { s(); }); };
  };
})(window.CB);
