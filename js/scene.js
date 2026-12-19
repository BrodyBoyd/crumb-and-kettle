/* CB.scene: an original animated pixel-art farm header, drawn entirely in code.
 *
 *   var s = CB.scene.mount(container, { season, time, reducedMotion });
 *     season: spring | summer | autumn | winter      time: morning | day | evening | night
 *     reducedMotion: true = one still frame; leave out to follow the system setting
 *   s.setSeason(x), s.setTime(x)   dissolve to the new look (instant when still)
 *   s.setReducedMotion(bool)
 *   s.safeArea() -> {x, y, width, height} in CSS px, relative to the container: calm sky for a title sign
 *   s.onLayout = fn                called after the scene is laid out again (resize), to move the sign
 *   s.destroy()
 *
 * The container needs a height; its width can be anything. Good heights: 320px on phones, 380px on laptops,
 * 480px from 1900px up. The canvas sits behind the container's own children (they need position + z-index >= 1).
 *
 * Title-safe area: at 560 CSS px and wider, the left side from about 6% to just before the windmill, from the
 * top down to the hills. Narrower, the full width above the roof. Only clouds, stars and particles pass there.
 *
 * Art pixels are 2 to 8 CSS px, always whole numbers, so nothing is stretched: wide screens see more farm.
 * Land, sky, clouds and creatures are painted once per season/time/size and cached; each tick (15 fps) only
 * copies them and moves small things. It stops when the tab is hidden or the scene is off screen.
 */
(function () {
  'use strict';
  window.CB = window.CB || {};

  var SEASONS = ['spring', 'summer', 'autumn', 'winter'], TIMES = ['morning', 'day', 'evening', 'night'];
  var INK = 0x3a1d2e, FPS = 15;
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return (v + 0.5) / 16; });
  function bayer(x, y) { return BAYER[(y & 3) * 4 + (x & 3)]; }
  function rnd(x, y) {
    var n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function mix(a, b, t) {
    var r = (a >> 16) + ((b >> 16) - (a >> 16)) * t, g = (a >> 8 & 255) + ((b >> 8 & 255) - (a >> 8 & 255)) * t,
      l = (a & 255) + ((b & 255) - (a & 255)) * t;
    return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(l);
  }
  function css(c) { return '#' + ('00000' + c.toString(16)).slice(-6); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- pixel buffer: 0 = clear, bit 24 = solid, bit 25 = gives off its own light ---------- */
  var SOLID = 0x1000000, GLOW = 0x2000000;
  function Buf(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  Buf.prototype = {
    set: function (x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = SOLID | c; },
    get: function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; },
    lit: function (x, y, c) { this.set(x, y, GLOW | c); },
    rect: function (x, y, w, h, c) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.set(x + i, y + j, c); },
    litRect: function (x, y, w, h, c) { this.rect(x, y, w, h, GLOW | c); },
    grid: function (rows, pal, x, y) {
      for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) {
        var c = pal[rows[j][i]];
        if (c !== undefined) this.set(x + i, y + j, c);
      }
      return this;
    },
    outline: function (c) {
      var src = this.d.slice(), w = this.w, h = this.h;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        if (src[y * w + x]) continue;
        if ((x && src[y * w + x - 1]) || (x < w - 1 && src[y * w + x + 1]) || (y && src[y * w - w + x]) || (y < h - 1 && src[y * w + w + x])) this.d[y * w + x] = SOLID | c;
      }
      return this;
    },
    canvas: function () {
      var c = document.createElement('canvas');
      c.width = this.w; c.height = this.h;
      var g = c.getContext('2d'), im = g.createImageData(this.w, this.h), p = im.data;
      for (var i = 0, k = 0; i < this.d.length; i++, k += 4) {
        var v = this.d[i];
        if (v) { p[k] = v >> 16 & 255; p[k + 1] = v >> 8 & 255; p[k + 2] = v & 255; p[k + 3] = 255; }
      }
      g.putImageData(im, 0, 0);
      return c;
    }
  };

  /* ---------- colour ---------- */
  var SKY = {
    morning: [0x6fa8e0, 0xa9c6ea, 0xf3cdd0, 0xffdcae, 0xfff0c4],
    day: [0x3f98dc, 0x62b4e8, 0x93d2f0, 0xc4eaf0, 0xe6f6e4],
    evening: [0x41316f, 0x7d3f82, 0xc8557b, 0xf58455, 0xffc766],
    night: [0x0c0f30, 0x141b48, 0x202d63, 0x31457e, 0x486093]
  };
  var LAND = {
    spring: { far: 0x8fb6c9, hill3: 0x8cc28a, hill2: 0x78bd58, grass: [0xa6dc5c, 0x7cc24c, 0x5fa844, 0x47893f], leaf: [0xc8ee74, 0x8fcf52, 0x5fa844, 0x3c7a40], soil: [0xa86a42, 0x82492f, 0x5e3028], path: [0xf0cf94, 0xdcb277, 0xb98a5a] },
    summer: { far: 0x7faec4, hill3: 0x6fb37a, hill2: 0x5aa850, grass: [0x8fd14e, 0x60b142, 0x47953f, 0x33753c], leaf: [0x9fdc56, 0x5eb346, 0x3d8c40, 0x27613d], soil: [0x9c5f3c, 0x78432d, 0x552b26], path: [0xf0cc88, 0xdcae6c, 0xb88550] },
    autumn: { far: 0xa5a3bd, hill3: 0xc79a5c, hill2: 0xbf8a3e, grass: [0xe2c053, 0xc49a3e, 0xa37a36, 0x7d5a33], leaf: [0xffc94f, 0xf2922e, 0xcf5a2c, 0x8e3434], soil: [0x99593a, 0x74402e, 0x522a27], path: [0xeac48a, 0xd0a168, 0xa8784c] },
    winter: { far: 0xb3c6dc, hill3: 0xcfdcea, hill2: 0xdfe9f3, grass: [0xffffff, 0xeaf1f8, 0xcfdcec, 0xabbdd8], leaf: [0xffffff, 0xe4edf6, 0xb9cae0, 0x8c9fc0], soil: [0xd5e0ee, 0x9a7a72, 0x6d4a4c], path: [0xe3d8cf, 0xcbbab4, 0xa8979c] }
  };
  function toner(time) {
    var memo = new Map(), hazeTo = SKY[time][3];
    return function (c, haze) {
      var key = c * 32 + Math.round((haze || 0) * 31), v = memo.get(key);
      if (v !== undefined) return v;
      var r = c >> 16, g = c >> 8 & 255, b = c & 255;
      if (time === 'morning') { r = r * 1.02 + 6; g = g * 0.95 + 4; b = b * 0.94 + 6; }
      else if (time === 'evening') { r = r * 0.95 + 16; g = g * 0.79 + 4; b = b * 0.74 + 16; }
      else if (time === 'night') { var l = (r * 2 + g * 3 + b) / 6; r = (r * 0.86 + l * 0.14) * 0.43 + 8; g = (g * 0.88 + l * 0.12) * 0.46 + 12; b = (b * 0.6 + l * 0.4) * 0.60 + 44; }
      v = (clamp(Math.round(r), 0, 255) << 16) | (clamp(Math.round(g), 0, 255) << 8) | clamp(Math.round(b), 0, 255);
      if (haze) v = mix(v, hazeTo, haze);
      memo.set(key, v);
      return v;
    };
  }

  /* ---------- small hand-drawn things ---------- */
  var P = {
    k: 0x3a1d2e, w: 0xfffdf3, e: 0xeadbc4, r: 0xdc3b3b, R: 0x9e2440, '1': 0xff7d66, o: 0xf08a2c, O: 0xbf561f, '2': 0xffbe55,
    y: 0xffd84a, Y: 0xe5a32c, l: 0xa3db55, g: 0x5cab3c, G: 0x35733b, p: 0x9350ba, P: 0x5f3088, q: 0xcf93e6, i: 0xff9fb4, I: 0xdd6488,
    n: 0xbb7138, N: 0x834628, m: 0x57291f, s: 0xe5a75e, S: 0xf9d592, a: 0xc3cad6, A: 0x8b91a8, x: 0x5b5b78, b: 0x4a90e0, B: 0x3157a6
  };
  var CROP = {
    cabbage: ['..lll...', '.lgllgl.', 'lgllglgG', 'llgwlggG', 'glwwwlGG', '.GgwgGG.'],
    tulip: ['.i.i....', '.iIi..i.', '.iIi.iIi', '..g..iIi', '.lg.l.g.', '..gG.gG.', '..g...g.'],
    strawb: ['..l.ll..', '.lglglg.', 'lggrgglG', 'g1rgg1rG', '.rRGgrR.', '..G..G..'],
    corn: ['...y....', '..ySy...', '...g.l..', '.l.g.lg.', '.lgyYgG.', '..gyYGl.', 'l.gyYlg.', 'lg.gGg..', '.lggG...', '..gG....', '...G....'],
    tomato: ['...n....', '..lgl...', '.lggGl..', '.grgg1r.', 'lgRggrR.', '.g1rgGg.', '.grRnG..', '..g.nG..', '....n...'],
    sunflw: ['..yyy...', '.yYNYy..', '.yNNNy..', '.yYNYy..', '..yyy...', '...g....', '.l.g.l..', '.lgg.lg.', '..lgGg..', '...gG...'],
    pumpkin: ['...G....', '..Ggg...', '.ooGOoo.', 'o2oOo2oO', 'o2oOooOO', 'oooOooOO', '.oOOoOO.'],
    wheat: ['.y..y.y.', 'yYyyYyYy', '.Yy.YyY.', '.Yy.Yy..', '..s.s.s.', '..sns.s.', '...s.sn.', '...n.n..'],
    kale: ['.q..qq..', 'qpqqppq.', 'pqppqpPq', '.ppqpPP.', '..GpGP..', '...gG...'],
    snowy: ['........', '...ww...', '..wwwe..', '.ewwwwe.'],
    leek: ['l..l.g..', '.l.lg.g.', '.lglgG..', '..gwG...', '..www...', '.wwwwe..']
  };
  var CROPS = { spring: ['tulip', 'cabbage', 'strawb'], summer: ['sunflw', 'corn', 'tomato'], autumn: ['wheat', 'kale', 'pumpkin'], winter: ['snowy', 'leek', 'snowy'] };
  var HEN = [['..rr.......', '.www.....w.', 'ykww....ww.', '.rwww..www.', '..wwwwwwwe.', '..wwweewwe.', '...wwwwwe..', '....Y..Y...'],
    ['...........', '.........w.', '..rr....ww.', '.wwww..www.', 'ykwwwwwwwe.', '.rwwweewwe.', '...wwwwwe..', '....Y..Y...']];
  var CAT = [['o...o....', 'oooOo....', 'kookoo..o', 'owwooo..o', '.ooooooOo', '.owwoooO.', '.owwoOo..', '.wwowOO..'],
    ['o...o....', 'oooOo....', 'NooNoo...', 'owwooo.oo', '.oooooooO', '.owwoooO.', '.owwoOo..', '.wwowOO..']];
  var SCARECROW = ['....NNN.....', '...NnnnN....', '..NNNNNNN...', '...SSSS.....', '...SkSkS....', '...SSISS....', '....rrr.....', 'n.bbbbbbb.nn', 'nsbBbybBbsn.', 'n.bbbybb..nn', '...bBbBb....', '...bbbbb....', '...SbSbS....', '.....n......', '.....n......', '.....N......'];
  var SNOWMAN = ['....xx.....', '...xxxx....', '...rrrr....', '..xxxxxx...', '...wwww....', '..wkwkww...', '..wwoowe...', '..wwwwee...', '...rrrr....', 'n.wwwrwwe.n', '.nwwkwrwen.', '.wwwwwwwee.', '.wwwkwwwee.', '.wwwwwwwee.', '..wwwwwee..'];
  var WELL = ['....NNNNNN....', '..NnnnnnnnNN..', '.NnsnnsnnsnnN.', 'NNNNNNNNNNNNNN', '..n........N..', '..n...n....N..', '..n...n....N..', '..n..NNN...N..', '..n..nnN...N..', '.aaaaaaaaaaAA.', 'aWWAaaAaaAaaAx', 'aaAaaaaAaaaAxx', '.AaaAaaaAaaxx.', '.aaaaAaaaaAxx.', '.xAxxAxxAxxxx.'];
  P.W = 0xe6edf4;

  function sprite(rows, ink) {
    var w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    var b = new Buf(w + 2, rows.length + 2).grid(rows, P, 1, 1);
    return ink === false ? b : b.outline(ink || INK);
  }

  /* ---------- trees ---------- */
  // Canopy from overlapping balls of leaves, each lit from the top left.
  function canopy(b, balls, pal, seed) {
    for (var y = 0; y < b.h; y++) for (var x = 0; x < b.w; x++) {
      var best = -1, shade = 0;
      for (var i = 0; i < balls.length; i++) {
        var q = balls[i], dx = (x - q[0]) / q[2], dy = (y - q[1]) / (q[2] * 0.88), d = dx * dx + dy * dy;
        d += (rnd(x + seed, y * 3) - 0.5) * 0.16;
        if (d > 1) continue;
        var z = Math.sqrt(1 - d) * q[2] + i * 1.1;
        if (z > best) { best = z; shade = -dx * 0.42 - dy * 0.72 + Math.sqrt(1 - d) * 0.35; }
      }
      if (best < 0) continue;
      shade += (rnd((x >> 1) + seed, y) - 0.5) * 0.42;
      b.set(x, y, pal[shade > 0.62 ? 0 : shade > 0.2 ? 1 : shade > -0.28 ? 2 : 3]);
    }
  }
  function trunk(b, cx, top, bottom, w) {
    for (var y = top; y < bottom; y++) {
      var flare = y > bottom - 4 ? y - (bottom - 4) : 0, l = cx - (w >> 1) - (flare >> 1), n = w + flare;
      for (var i = 0; i < n; i++) b.set(l + i, y, i < n * 0.3 ? 0xa8683c : i < n * 0.65 ? 0x834628 : 0x5c2f26);
    }
  }
  function branch(b, x, y, ang, len, w, snow) {
    for (var t = 0; t <= len; t += 0.5) {
      var px = Math.round(x + Math.cos(ang) * t), py = Math.round(y + Math.sin(ang) * t);
      for (var i = 0; i < w; i++) b.set(px + i, py, i === 0 ? 0x8d5a44 : 0x6a3d36);
      if (snow && Math.abs(Math.cos(ang)) > 0.35) b.set(px, py - 1, 0xf6faff);
    }
    if (len < 5) return;
    var ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
    branch(b, ex, ey, ang - 0.5, len * 0.66, Math.max(1, w - 1), snow);
    branch(b, ex, ey, ang + 0.55, len * 0.6, Math.max(1, w - 1), snow);
  }
  function tree(size, season, kind, seed) {
    // size = full height in px
    var w = Math.round(size * 1.05), b = new Buf(w, size + 1), cx = w >> 1, pal = LAND[season].leaf;
    if (season === 'winter') {
      trunk(b, cx, Math.round(size * 0.5), size, Math.max(2, Math.round(size / 11)));
      var s = size / 50;
      branch(b, cx - 1, size * 0.62, -2.15, 15 * s, 2, true);
      branch(b, cx, size * 0.58, -1.0, 15 * s, 2, true);
      branch(b, cx, size * 0.55, -1.55, 13 * s, 2, true);
      return b.outline(INK);
    }
    if (season === 'spring' && kind === 'fruit') pal = [0xffe9ee, 0xffb9cb, 0xf08aaa, 0xb95586];
    if (season === 'autumn' && kind === 'fruit') pal = [0xff9a5a, 0xe25b38, 0xb5353a, 0x742640];
    if (season === 'autumn' && kind === 'gold') pal = [0xffe98a, 0xffc642, 0xdc8f2c, 0x9a552a];
    trunk(b, cx, Math.round(size * 0.55), size, Math.max(3, Math.round(size / 8)));
    var k = size / 50;
    canopy(b, [[25, 22, 15], [14, 25, 11], [38, 25, 11], [20, 12, 11], [32, 13, 10], [26, 28, 11], [10, 31, 7], [42, 31, 7], [26, 8, 7]]
      .map(function (q) { return [cx - 26 * k + q[0] * k, q[1] * k + 1, q[2] * k]; }), pal, seed);
    if (kind === 'fruit' && season === 'summer') for (var i = 0; i < 9; i++) {
      var fx = cx + Math.round((rnd(i, seed) - 0.5) * size * 0.6), fy = Math.round(size * (0.22 + rnd(seed, i) * 0.38));
      if (b.get(fx, fy) && b.get(fx + 1, fy + 1)) { b.rect(fx, fy, 2, 2, 0xdc3b3b); b.set(fx, fy, 0xff8d74); b.set(fx + 1, fy + 1, 0x9e2440); }
    }
    return b.outline(INK);
  }
  function pine(size, season) {
    var w = Math.round(size * 0.62) | 1, b = new Buf(w + 2, size + 1), cx = (w >> 1) + 1, snow = season === 'winter';
    var pal = snow ? [0x6f9c8c, 0x477a74, 0x335f63, 0x254a54] : [0x6fae55, 0x3f8550, 0x2b6548, 0x1f4a42];
    trunk(b, cx, size - 5, size, 3);
    var tiers = 4, th = (size - 4) / tiers;
    for (var t = tiers - 1; t >= 0; t--) {
      var y0 = Math.round(t * th * 0.92), y1 = Math.round((t + 1) * th + 2), half = (w / 2) * (0.42 + 0.58 * (t + 1) / tiers);
      for (var y = y0; y < y1; y++) {
        var hw = half * (y - y0 + 1) / (y1 - y0);
        for (var x = -Math.floor(hw); x <= hw; x++) {
          var u = x / (hw + 0.1), c = u < -0.35 ? 0 : u < 0.15 ? 1 : u < 0.65 ? 2 : 3;
          if (y > y1 - 3) c = Math.min(3, c + 1);
          if (y === y1 - 1 && ((x + 40) % 3 === 0)) continue;
          b.set(cx + x, y, snow && (y - y0) < (y1 - y0) * 0.55 - (rnd(x, y0) * 3) ? (u > 0.35 ? 0xc3d2e6 : 0xf8fbff) : pal[c]);
        }
      }
    }
    return b.outline(INK);
  }
  function bush(w, pal, seed, dots, soft) {
    var h = Math.round(w * 0.62), b = new Buf(w + 2, h + 2);
    canopy(b, [[w * 0.28 + 1, h * 0.65 + 1, w * 0.27], [w * 0.72 + 1, h * 0.68 + 1, w * 0.26], [w * 0.5 + 1, h * 0.5 + 1, w * 0.32]], pal, seed);
    b.rect(0, h, w + 2, 2, 0); for (var i = 0; i < (w + 2) * 2; i++) b.d[h * b.w + i] = 0;
    if (dots) for (i = 0; i < w / 3; i++) { var x = 2 + Math.floor(rnd(i, seed) * (w - 3)), y = 2 + Math.floor(rnd(seed, i) * (h - 4)); if (b.get(x, y)) b.set(x, y, dots[i % dots.length]); }
    return b.outline(soft ? pal[3] : INK);
  }

  /* ---------- the farmhouse kitchen ---------- */
  var HOUSE = { w: 84, h: 56, baseX: 6, chimney: [61, 1] };
  function house(season, time) {
    var b = new Buf(HOUSE.w, HOUSE.h), X = HOUSE.baseX, by = HOUSE.h - 1, x, y, i;
    var lit = time !== 'day', snow = season === 'winter';
    var wall = 0xf6dfb2, wallL = 0xfff1cf, wallD = 0xdcb583, beam = 0x9a5733, beamD = 0x6b3a2c;
    var roof = [0x7cc0c8, 0x4a94a8, 0x35718f, 0x27506f];

    // chimney, rough stones
    for (y = by - 52; y < by - 28; y++) for (x = X + 52; x < X + 61; x++) {
      var row = Math.floor((y - by + 60) / 3), joint = (y - by + 60) % 3 === 2 || (x + (row % 2) * 2) % 4 === 0;
      b.set(x, y, joint ? 0x7d6a7a : x < X + 55 ? 0xcbbcbc : x < X + 58 ? 0xab9aa2 : 0x8f7f8c);
    }
    b.rect(X + 51, by - 53, 11, 2, 0x9a5a48); b.rect(X + 51, by - 53, 11, 1, snow ? 0xffffff : 0xc97a5a);

    function boards(x0, y0, w, h) {
      for (var y = y0; y < y0 + h; y++) for (var x = x0; x < x0 + w; x++)
        b.set(x, y, (y - y0) % 4 === 3 ? wallD : x < x0 + 2 ? wallL : wall);
    }
    function shingles(y0, rows, left, right) {
      for (var j = 0; j < rows; j++) {
        var l = left(j), r = right(j), rr = Math.floor(j / 3), sub = j % 3;
        for (var x = l; x <= r; x++) {
          var tx = x + (rr % 2) * 3, c = 1;
          if (sub === 2) c = 2;
          if (((tx % 6) + 6) % 6 === 0) c = 3;
          else if (sub === 0 && rnd(Math.floor(tx / 6), rr) > 0.55) c = 0;
          else if (sub < 2 && rnd(Math.floor(tx / 6), rr + 9) > 0.8) c = 2;
          b.set(x, y0 + j, roof[c]);
        }
      }
    }
    // main wing
    boards(X + 22, by - 20, 51, 18);
    b.rect(X + 22, by - 20, 51, 2, 0xb98a62);                       // shade under the eaves
    b.rect(X + 71, by - 20, 2, 18, beam);
    shingles(by - 39, 19, function () { return X + 14; }, function (j) { return X + 68 + Math.floor(j * 0.42); });
    b.rect(X + 14, by - 39, 55, 1, 0xa5dbd8);
    b.rect(X + 22, by - 21, 54, 1, beamD);

    // front gable with the kitchen inside
    boards(X, by - 22, 27, 20);
    for (y = by - 42; y < by - 22; y++) { var hw = Math.floor((y - by + 45) * 0.66); for (x = -hw; x <= hw; x++) b.set(X + 13 + x, y, (y - by + 60) % 4 === 3 ? wallD : wall); }
    b.rect(X, by - 22, 2, 20, beam); b.rect(X + 25, by - 22, 2, 20, beam); b.rect(X, by - 22, 27, 2, beam); b.rect(X + 2, by - 20, 23, 1, 0xc9a070);
    for (y = by - 47; y < by - 18; y++) {
      hw = (y - by + 48) * 0.66;
      for (i = 0; i < 4; i++) {
        var o = Math.floor(hw) - i + 1;
        if (o < 0) continue;
        b.set(X + 13 - o, y, roof[i === 3 ? 3 : i === 0 ? 0 : 1]);
        b.set(X + 13 + o, y, roof[i === 3 ? 3 : i === 0 ? 2 : (y % 3 ? 1 : 2)]);
      }
    }
    // stone footing
    for (x = X; x < X + 73; x++) for (y = by - 2; y < by; y++) b.set(x, y, (x + (y & 1) * 2) % 5 === 0 ? 0x7d6a7a : y === by - 2 ? 0xbcaeb2 : 0x9c8d98);

    // windows
    function glass(x0, y0, w, h) {
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        if (lit) b.lit(x0 + x, y0 + y, y < h * 0.3 ? 0xffe9a0 : y < h * 0.72 ? 0xffcf62 : 0xf7a43e);
        else b.set(x0 + x, y0 + y, (x - y + 20) % 7 < 2 ? 0xd9f3f6 : y < h / 2 ? 0x8fcbe0 : 0x6fb0cc);
      }
    }
    function win(x0, y0, w, h, mx, my) {
      b.rect(x0 - 1, y0 - 1, w + 2, h + 2, beamD);
      glass(x0, y0, w, h);
      (mx || []).forEach(function (m) { b.rect(x0 + m, y0, 1, h, beam); });
      if (my) b.rect(x0, y0 + my, w, 1, beam);
      b.rect(x0 - 2, y0 + h + 1, w + 4, 1, 0xfff1cf);
    }
    function flowers(x0, y0, w) {
      var dots = { spring: [0xff9fb4, 0xffffff, 0xffd84a], summer: [0xdc3b3b, 0xffd84a, 0xff7d66], autumn: [0xf08a2c, 0xffd84a, 0xcf5a2c], winter: [0xffffff, 0xffffff, 0xdc3b3b] }[season];
      b.rect(x0, y0 + 1, w, 2, beam); b.rect(x0, y0 + 2, w, 1, beamD);
      for (var i = 0; i < w; i++) { b.set(x0 + i, y0, i % 2 ? 0x5cab3c : dots[(i >> 1) % 3]); if (i % 3 === 1) b.set(x0 + i, y0 - 1, dots[i % 3 ? 0 : 1]); }
    }
    win(X + 6, by - 17, 15, 9, [7], 3);
    // kitchen silhouettes: hanging pans above, a pie cooling on the sill
    [[8, 0], [10, 0], [16, 0], [18, 0]].forEach(function (p, n) { b.rect(X + p[0], by - 17, 1, n % 2 ? 2 : 3, 0x9a5733); });
    b.rect(X + 8, by - 10, 5, 1, 0xe5a75e); b.rect(X + 7, by - 9, 7, 1, 0xbb7138); b.set(X + 10, by - 11, 0xf9d592);
    b.rect(X + 17, by - 11, 2, 3, 0xdd6488); b.set(X + 17, by - 12, 0x5cab3c); b.set(X + 19, by - 12, 0x5cab3c);
    flowers(X + 4, by - 6, 19);
    win(X + 55, by - 15, 10, 7, [5], 3);
    b.rect(X + 52, by - 16, 2, 9, 0x35718f); b.rect(X + 66, by - 16, 2, 9, 0x35718f);
    flowers(X + 53, by - 6, 14);
    // round attic window
    for (y = -3; y <= 3; y++) for (x = -3; x <= 3; x++) {
      var d = x * x + y * y;
      if (d < 12) { if (d > 6) b.set(X + 13 + x, by - 29 + y, beamD); else if (lit) b.lit(X + 13 + x, by - 29 + y, 0xffd56e); else b.set(X + 13 + x, by - 29 + y, 0x8fcbe0); }
    }
    b.rect(X + 13, by - 31, 1, 5, beam); b.rect(X + 11, by - 29, 5, 1, beam);
    // door, step, lamp
    b.rect(X + 34, by - 17, 12, 16, beamD); b.rect(X + 35, by - 16, 10, 15, 0xc24a3c);
    b.rect(X + 35, by - 16, 2, 15, 0xe66e50); b.rect(X + 43, by - 16, 2, 15, 0x93303a); b.rect(X + 40, by - 8, 1, 7, 0x93303a); b.rect(X + 37, by - 7, 6, 1, 0x93303a);
    b.rect(X + 37, by - 14, 6, 5, beamD); glass(X + 38, by - 13, 4, 3); b.set(X + 43, by - 8, 0xffd84a);
    b.rect(X + 32, by - 19, 16, 2, roof[1]); b.rect(X + 32, by - 19, 16, 1, snow ? 0xffffff : roof[0]);
    b.rect(X + 48, by - 14, 3, 1, beamD);
    if (lit) { b.litRect(X + 48, by - 13, 3, 3, 0xffe08a); b.lit(X + 49, by - 12, 0xffffff); } else b.rect(X + 48, by - 13, 3, 3, 0xe5a32c);
    b.rect(X + 48, by - 10, 3, 1, beamD);

    if (snow) {
      for (x = X + 15; x < X + 70; x++) { var dep = 5 + Math.floor(rnd(x >> 2, 5) * 4); for (y = 0; y < dep; y++) if (b.get(x, by - 39 + y) && (x < X + 51 || x > X + 60 || y >= 0)) b.set(x, by - 39 + y, y > dep - 2 ? 0xc3d4ea : 0xfbfdff); }
      for (y = by - 47; y < by - 18; y++) { hw = Math.floor((y - by + 48) * 0.66); for (i = -1; i < 2; i++) { b.set(X + 13 - hw + i - 1, y - 1, i < 1 ? 0xffffff : 0xd5e2f2); b.set(X + 13 + hw - i + 1, y - 1, i < 1 ? 0xeaf1fa : 0xc3d4ea); } }
      for (x = X + 23; x < X + 76; x += 1) { if (rnd(x, 3) > 0.55) b.rect(x, by - 20, 1, 1 + Math.floor(rnd(x, 8) * 3), 0xdff0ff); }
    }
    return b.outline(INK);
  }
  function windmill(season) {
    var b = new Buf(22, 38), cx = 11, y, x;
    for (y = 8; y < 37; y++) { var hw = 4 + (y - 8) * 0.13; for (x = -Math.floor(hw); x <= hw; x++) b.set(cx + x, y, (y % 6 === 5) ? 0xd2b088 : x < -1 ? 0xfff6dd : x < 2 ? 0xf2ddb5 : 0xcfab82); }
    for (y = 1; y < 9; y++) for (x = -Math.ceil(y * 0.75); x <= y * 0.75; x++) b.set(cx + x, y, season === 'winter' && y < 5 ? 0xffffff : x < 0 ? 0xe0664e : 0xb03c44);
    b.rect(cx - 2, 29, 5, 8, 0x834628); b.rect(cx - 2, 29, 1, 8, 0xbb7138); b.rect(cx - 1, 18, 3, 4, 0x57405c);
    return b.outline(INK);
  }

  /* ---------- paint sky ---------- */
  function paintSky(W, H, season, time) {
    var b = new Buf(W, H), stops = SKY[time].slice(), horizon = H - 44, x, y;
    if (season === 'winter') stops = stops.map(function (c) { return mix(c, time === 'night' ? 0x5a6a98 : 0xe6ecf4, time === 'night' ? 0.12 : 0.28); });
    if (season === 'autumn' && time === 'day') stops = stops.map(function (c, i) { return mix(c, 0xffe2b0, i * 0.1); });
    var steps = 13, ramp = [];
    for (var i = 0; i < steps; i++) { var f = i / (steps - 1) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(f)); ramp.push(mix(stops[k], stops[k + 1], f - k)); }
    for (y = 0; y < H; y++) {
      var v = clamp(y / horizon, 0, 1) * (steps - 1), lo = Math.floor(v), fr = clamp((v - lo - 0.5) * 2.2 + 0.5, 0, 1);
      for (x = 0; x < W; x++) b.set(x, y, ramp[Math.min(steps - 1, lo + (fr > bayer(x, y) ? 1 : 0))]);
    }
    function disc(cx, cy, r, inner, halo, hr) {
      for (var y = -hr; y <= hr; y++) for (var x = -hr; x <= hr; x++) {
        var d = Math.sqrt(x * x + y * y);
        if (d <= r) b.set(cx + x, cy + y, inner(x, y, d));
        else if (d < hr) { var a = 1 - (d - r) / (hr - r), q = Math.floor(a * 3 + bayer(cx + x, cy + y)) / 3 * 0.42, o = b.get(cx + x, cy + y); if (o && q > 0) b.set(cx + x, cy + y, mix(o & 0xffffff, halo, q)); }
      }
    }
    var wide = W >= 260;
    if (time === 'day') disc(Math.round(W * (wide ? 0.93 : 0.86)), Math.round(Math.min(26, H * 0.2)), 9, function (x, y, d) { return d > 7.6 ? 0xffd84a : x + y < -4 ? 0xfffbe0 : 0xfff0a0; }, 0xfff6c8, 22);
    if (time === 'morning') disc(Math.round(W * 0.46), H - 66, 10, function (x, y, d) { return d > 8.4 ? 0xffc27a : 0xfff0c0; }, 0xfff0c0, 34);
    if (time === 'evening') disc(Math.round(W * 0.44), H - 60, 13, function (x, y) { return y > 3 && y % 3 === 0 ? 0xff9c58 : y < -5 ? 0xffe88e : 0xffd06a; }, 0xffc06a, 40);
    if (time === 'night') {
      for (var s = 0; s < W * H / 210; s++) {
        x = Math.floor(rnd(s, 11) * W); y = Math.floor(Math.pow(rnd(s, 23), 1.3) * (H - 60));
        b.set(x, y, rnd(s, 5) > 0.7 ? 0xfff3c4 : rnd(s, 6) > 0.5 ? 0x9fb2e0 : 0x6f82ba);
      }
      disc(Math.round(W * (wide ? 0.93 : 0.86)), Math.round(Math.min(26, H * 0.2)), 9, function (x, y) {
        var cr = [[-3, -2, 2], [3, 3, 2.3], [2, -5, 1.5], [-4, 4, 1.4]].some(function (c) { return (x - c[0]) * (x - c[0]) + (y - c[1]) * (y - c[1]) < c[2] * c[2]; });
        return cr ? 0xe0d3a8 : x + y > 8 ? 0xe9ddb4 : 0xfff8da;
      }, 0x8fa4e0, 24);
    }
    return b.canvas();
  }

  /* ---------- paint land ---------- */
  function layout(W, H) {
    var wide = W >= 260, hx = wide ? Math.min(Math.round(W * 0.69), W - 130) : W - HOUSE.w - 1;
    return { wide: wide, hx: hx, by: H - 31, mill: wide ? hx - 24 : -99, field0: wide ? 34 : 5, field1: hx + 1 };
  }
  function paintLand(W, H, season, time) {
    var b = new Buf(W, H), L = LAND[season], T = toner(time), at = layout(W, H), x, y, i;
    function put(x, y, c, haze) { b.set(x, y, T(c, haze)); }
    function blit(s, x, y, haze) {
      x = Math.round(x); y = Math.round(y);
      for (var j = 0; j < s.h; j++) for (var i = 0; i < s.w; i++) { var v = s.d[j * s.w + i]; if (v) b.set(x + i, y + j, v & GLOW ? v & 0xffffff : T(v & 0xffffff, haze)); }
    }
    function stand(s, cx, base, haze) { blit(s, cx - (s.w >> 1), base - s.h + 1, haze); }
    function ground(fn, cols, haze, tex) {
      for (var x = 0; x < W; x++) {
        var top = Math.round(fn(x));
        for (var y = Math.max(0, top); y < H; y++) {
          var t = y - top, c = t === 0 ? cols[0] : t < 9 && (9 - t) / 11 > bayer(x, y) ? cols[0] : t > 14 && (t - 14) / 16 > bayer(x, y) ? cols[2] : cols[1];
          if (tex && t > 2 && rnd(x >> 1, y) > 0.955) c = cols[2];
          put(x, y, c, haze);
        }
      }
    }
    // mountains, then two ranges of hills
    var far = function (x) { return H - 57 - 9 * Math.abs(Math.sin(x * 0.021 + 1)) - 6 * Math.abs(Math.sin(x * 0.047 + 2)); };
    ground(far, [mix(L.far, 0xffffff, 0.35), L.far, mix(L.far, 0x6a6a9a, 0.2)], 0.5);
    var h3 = function (x) { return H - 50 - 6 * Math.sin(x * 0.026 + 0.6) - 2.5 * Math.sin(x * 0.061); };
    ground(h3, [mix(L.hill3, 0xffffff, 0.25), L.hill3, mix(L.hill3, 0x3a5a5a, 0.22)], 0.3);
    var dotPal = season === 'winter' ? [0xf3f8ff, 0xcddaea, 0x8fa5bf, 0x6b84a4] : L.leaf;
    for (i = 0; i < W / 9; i++) { x = Math.floor(rnd(i, 77) * W); stand(bush(6 + Math.floor(rnd(i, 3) * 5), dotPal, i, null, true), x, Math.round(h3(x)) + 2 + Math.floor(rnd(i, 9) * 4), 0.34); }
    var h2 = function (x) { return H - 42 - 6 * Math.sin(x * 0.019 + 2.4) - 2 * Math.sin(x * 0.05 + 1); };
    ground(h2, [mix(L.hill2, 0xffffff, 0.28), L.hill2, mix(L.hill2, 0x2f5a4a, 0.22)], 0.13, true);
    // ploughed patches on the hill
    for (i = 0; i < W / 110; i++) {
      var px0 = Math.floor((i + 0.25 + rnd(i, 4) * 0.4) * 110), col = season === 'winter' ? 0xc3d1e4 : [0xe8c95a, 0xb9884a, 0x9fce5a][i % 3];
      for (x = 0; x < 34; x++) for (y = 0; y < 7; y++) { var yy = Math.round(h2(px0 + x)) + 3 + y; if (x < y || x > 33 - (6 - y)) continue; put(px0 + x, yy, (x - y * 1 + 40) % 4 < 2 ? col : mix(col, 0x5a3a30, 0.22), 0.16); }
    }
    for (i = 0; i < W / 34; i++) {
      x = Math.floor((i + rnd(i, 14)) * 34);
      if (Math.abs(x - at.mill) < 15) continue;
      var big = 13 + Math.floor(rnd(i, 8) * 9);
      stand(rnd(i, 2) > 0.5 ? pine(big + 3, season) : tree(big, season, rnd(i, 6) > 0.6 ? 'gold' : '', i), x, Math.round(h2(x)) + 4, 0.18);
    }
    if (at.wide) stand(windmill(season), at.mill, Math.round(h2(at.mill)) + 6, 0.1);

    // home meadow
    var g0 = function (x) { return H - 36 - 1.6 * Math.sin(x * 0.045) - Math.sin(x * 0.11); };
    ground(g0, [L.grass[0], L.grass[1], L.grass[2]], 0);
    for (i = 0; i < W * 0.9; i++) {
      x = Math.floor(rnd(i, 31) * W); y = H - 33 + Math.floor(rnd(i, 32) * 33);
      var lightTuft = rnd(i, 33) > 0.5;
      put(x, y, lightTuft ? L.grass[0] : L.grass[3]); put(x + 1, y - 1, lightTuft ? L.grass[0] : L.grass[2]); put(x + 2, y, lightTuft ? L.grass[1] : L.grass[3]);
    }
    // fence along the back of the field
    var snow = season === 'winter';
    for (x = at.wide ? 0 : 1; x < at.hx - 2; x++) {
      var fy = H - 36; if (x % 11 === 2 || x % 11 === 3) continue;
      put(x, fy, snow ? 0xffffff : 0xd79a5c); put(x, fy + 1, 0x834628); put(x, fy + 4, 0xbb7138); put(x, fy + 5, 0x6b3a2c);
    }
    for (x = 2; x < at.hx - 2; x += 11) { for (y = -3; y < 8; y++) { put(x, H - 36 + y, y === -3 && snow ? 0xffffff : 0xe0a566); put(x + 1, H - 36 + y, y === -3 && snow ? 0xffffff : 0x9a5733); put(x + 2, H - 36 + y, INK); } put(x, H - 40, INK); put(x + 1, H - 40, INK); }

    // path from the door to the front
    var doorX = at.hx + HOUSE.baseX + 40;
    for (y = at.by - 1; y < H; y++) {
      var t = (y - at.by) / 31, pc = doorX - Math.sin(t * 2.4) * 7, pw = 5 + t * 8;
      for (x = Math.floor(pc - pw); x <= pc + pw; x++) {
        var e = Math.abs(x - pc) / pw;
        if (e > 0.82 && rnd(x, y) > 0.5) continue;
        var stone = rnd(Math.floor((x + (y >> 2) * 3) / 6), y >> 2);
        put(x, y, e > 0.85 ? L.path[2] : stone > 0.55 ? ((y & 3) === 3 ? L.path[2] : L.path[0]) : L.path[1]);
      }
    }

    // trees round the house
    if (W - at.hx > 120) stand(tree(54, season, 'fruit', 3), at.hx + 106, at.by + 2);
    if (W - at.hx > 165) stand(pine(44, season), at.hx + 146, at.by + 1);
    if (W - at.hx > 200) stand(tree(48, season, 'gold', 8), at.hx + 178, at.by + 5);
    blit(house(season, time), at.hx, at.by - HOUSE.h + 1);
    var bp = season === 'winter' ? L.leaf : season === 'autumn' ? [0xf0c050, 0xc88a36, 0x96602e, 0x6b402c] : L.leaf;
    var dots = { spring: [0xff9fb4, 0xffffff], summer: [0xdc3b3b, 0xffd84a], autumn: [0xdc3b3b], winter: [0xdc3b3b] }[season];
    stand(bush(13, bp, 5, dots), at.hx + 30, at.by + 2); stand(bush(15, bp, 9, dots), at.hx + 82, at.by + 2);

    // crops, in plots with a grass gap between
    var rows = CROPS[season], span = at.field1 - at.field0, plots = Math.max(1, Math.round(span / 120)), pwid = span / plots;
    for (var p = 0; p < plots; p++) {
      var x0 = Math.round(at.field0 + p * pwid) + 4, x1 = Math.round(at.field0 + (p + 1) * pwid) - 7;
      for (var r = 0; r < 3; r++) {
        var base = H - 23 + r * 9 - 1, shift = -r * 2;
        for (x = x0 + shift; x <= x1 + r * 2; x++) for (y = 0; y < 6; y++) {
          if ((x < x0 + shift + 2 || x > x1 + r * 2 - 2) && (y === 0 || y === 5)) continue;
          put(x, base - 1 + y, y === 0 ? L.soil[0] : y === 5 ? L.soil[2] : rnd(x >> 1, y + r * 7) > 0.8 ? (y < 3 ? L.soil[0] : L.soil[2]) : L.soil[1]);
        }
        var name = rows[(r + p * 2) % 3], s = sprite(CROP[name], name === 'snowy' ? 0xa3b5d0 : INK);
        for (x = x0 + shift + 6; x < x1 + r * 2 - 2; x += 11) {
          if (snow && rnd(x, r) > 0.6) continue;
          stand(s, x, base + 2);
        }
      }
    }
    var mid = at.field0 + pwid;
    if (at.wide) {
      stand(sprite(snow ? SNOWMAN : SCARECROW), Math.round(plots > 1 ? mid - 1 : at.field0 + 2), H - 19);
      if (W - at.hx > 130) stand(sprite(WELL), at.hx + 100, H - 8);
    }
    // front: flowers, tufts and (in autumn) pumpkins
    for (i = 0; i < W / 7; i++) {
      x = Math.floor((i + rnd(i, 51)) * 7); y = H - 2 - Math.floor(rnd(i, 52) * 24);
      if (x > at.field0 - 4 && x < at.field1 && y < H - 0) continue;
      if (Math.abs(x - doorX) < 19) continue;
      if (snow) { put(x, y, L.grass[2]); put(x + 1, y, L.grass[2]); continue; }
      var f = { spring: [0xff9fb4, 0xffffff, 0xcf93e6], summer: [0xffd84a, 0xff7d66, 0xffffff], autumn: [0xf08a2c, 0xdc3b3b, 0xffd84a] }[season][i % 3];
      put(x, y - 1, f); put(x - 1, y, f); put(x + 1, y, f); put(x, y + 1, f); put(x, y, 0xffe98a === f ? 0xbf561f : 0xfff3a6); put(x, y + 2, L.grass[3]);
    }
    if (season === 'autumn') { stand(sprite(CROP.pumpkin), doorX - 13, at.by + 3); stand(sprite(CROP.pumpkin), doorX + 13, at.by + 4); }
    if (at.wide) stand(tree(48, season, 'fruit', 12), 5, H - 14); // frames the left edge

    // warm light spilling out after dark
    if (time === 'night' || time === 'evening') {
      var k = time === 'night' ? 1 : 0.5;
      [[at.hx + HOUSE.baseX + 13, at.by + 1, 30, 0.5], [doorX, at.by + 3, 30, 0.5], [at.hx + HOUSE.baseX + 60, at.by + 1, 24, 0.42]].forEach(function (q) {
        for (var y = -q[2]; y <= q[2]; y++) for (var x = -q[2]; x <= q[2]; x++) {
          var d = Math.sqrt(x * x + y * y * 2.2) / q[2], X = q[0] + x, Y = q[1] + y, v = b.get(X, Y);
          if (d >= 1 || !v || Y < at.by - 24) continue;
          var a = Math.floor((1 - d) * 4 + bayer(X, Y)) / 4 * q[3] * k;
          if (a > 0) b.set(X, Y, mix(v & 0xffffff, 0xffb34d, a * 0.62));
        }
      });
    }
    return { canvas: b.canvas(), tone: T, at: at, doorX: doorX, millY: at.wide ? Math.round(h2(at.mill)) + 6 - 38 + 1 + 8 : 0 };
  }

  function paintCloud(n, time, season) {
    var tones = { morning: [0xfffaf2, 0xffe3d6, 0xe8b9c4], day: [0xffffff, 0xeaf6fb, 0xbcdcec], evening: [0xffd9a0, 0xf0937c, 0xa8527f], night: [0x55689f, 0x3d4d85, 0x2b386b] }[time];
    var w = [46, 34, 58, 26][n % 4], h = [15, 12, 17, 9][n % 4], b = new Buf(w, h), balls = [];
    for (var i = 0; i < 6; i++) { var u = i / 5; balls.push([w * (0.2 + u * 0.6), h - 2 - Math.sin(u * 3.1) * h * 0.4 * (0.7 + rnd(n, i) * 0.5), h * (0.24 + Math.sin(u * 3.1) * 0.22)]); }
    for (var y = 0; y < h - 1; y++) for (var x = 0; x < w; x++) {
      var s = -9;
      for (i = 0; i < 6; i++) { var dx = x - balls[i][0], dy = y - balls[i][1], r = balls[i][2]; if (dx * dx + dy * dy < r * r) s = Math.max(s, (-dx * 0.35 - dy) / r); }
      if (s > -9) b.set(x, y, tones[s > 0.35 ? 0 : s > -0.25 ? (s > 0.15 && bayer(x, y) > 0.5 ? 0 : 1) : y > h - 4 ? 2 : 1]);
    }
    return b.canvas();
  }
  function tinted(rows, T) {
    var b = sprite(rows);
    for (var i = 0; i < b.d.length; i++) if (b.d[i]) b.d[i] = SOLID | T(b.d[i] & 0xffffff);
    return b.canvas();
  }
  function puff(r, level, col) {
    var n = r * 2 + 1, b = new Buf(n, n);
    for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) if (x * x + y * y <= r * r + 0.8 && bayer(x + r, y + r) < level) b.set(x + r, y + r, x + y < 0 ? col[0] : col[1]);
    return b.canvas();
  }

  /* ---------- mount ---------- */
  function mount(container, opts) {
    opts = opts || {};
    var season = pick(opts.season, SEASONS, 'spring'), time = pick(opts.time, TIMES, 'day');
    var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    var still = opts.reducedMotion === undefined ? !!(mq && mq.matches) : !!opts.reducedMotion;
    var wrap = document.createElement('div'), cv = document.createElement('canvas'), g = cv.getContext('2d');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.className = 'cb-scene';
    wrap.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0';
    cv.style.cssText = 'position:absolute;left:0;bottom:0;image-rendering:pixelated;display:block;max-width:none';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    wrap.appendChild(cv);
    container.insertBefore(wrap, container.firstChild);

    var W = 0, H = 0, S = 2, art = null, seen = true, dead = false, timer = 0, raf = 0, clock = 0, last = 0, old = null, fade = 0;
    var parts = [], clouds = [];
    var api = { setSeason: function (s) { change(pick(s, SEASONS, season), time); }, setTime: function (t) { change(season, pick(t, TIMES, time)); },
      setReducedMotion: function (v) { still = !!v; old = null; stop(); draw(); play(); },
      safeArea: safeArea, destroy: destroy, onLayout: null };

    function pick(v, list, d) { return list.indexOf(v) >= 0 ? v : d; }
    function size() {
      var cw = container.clientWidth, ch = container.clientHeight;
      if (!cw || !ch) return false;
      S = clamp(Math.min(Math.round(cw / 400), Math.floor(ch / 116)), ch < 210 ? 1 : 2, 8);
      var w = Math.ceil(cw / S), h = Math.ceil(ch / S);
      if (w === W && h === H) return false;
      W = w; H = h;
      cv.width = W; cv.height = H;
      cv.style.width = W * S + 'px'; cv.style.height = H * S + 'px';
      return true;
    }
    function paint() {
      var land = paintLand(W, H, season, time), T = land.tone;
      var smoke = { morning: [0xffffff, 0xf2d8d4], day: [0xffffff, 0xdfe9f0], evening: [0xf2b8a0, 0xb06a8c], night: [0x8794c0, 0x5f6da0] }[time];
      art = {
        sky: paintSky(W, H, season, time), land: land, T: T,
        clouds: [0, 1, 2, 3].map(function (n) { return paintCloud(n, time, season); }),
        hens: [null, { w: 's', e: 'n' }].map(function (coat) { // a white hen and a brown one, facing left and right
          var fs = HEN.map(function (f) { return f.map(function (r) { return r.replace(/[we]/g, function (c) { return coat ? coat[c] : c; }); }); });
          return { left: fs.map(function (f) { return tinted(f, T); }), right: fs.map(function (f) { return tinted(f.map(function (r) { return r.split('').reverse().join(''); }), T); }) };
        }),
        cat: CAT.map(function (f) { return tinted(f, T); }),
        smoke: [[1, 1], [2, 1], [3, 1], [3, 1], [3, 1], [2, 1], [2, 1], [1, 1]].map(function (q) { return puff(q[0], q[1], smoke); }),
        stars: [], blade: [css(T(0x834628, 0.1)), css(T(0xfffdf3, 0.1)), css(T(0xd2b088, 0.1))]
      };
      for (var i = 0; i < 14; i++) art.stars.push([Math.floor(rnd(i, 91) * W), Math.floor(rnd(i, 92) * (H - 74)), rnd(i, 93) * 6]);
      clouds = [];
      for (i = 0; i < Math.max(3, W / 90); i++) clouds.push({ x: (i + rnd(i, 61) * 0.7) * 90, y: 3 + rnd(i, 62) * Math.max(8, H - 96), n: i % 4, v: 0.9 + rnd(i, 63) * 1.4 });
      var count = { spring: W / 9, summer: W / 14, autumn: W / 11, winter: W / 3.4 }[season];
      parts = [];
      for (i = 0; i < count; i++) parts.push({ x: rnd(i, 71) * W, y: rnd(i, 72) * H, s: rnd(i, 73), p: rnd(i, 74) * 6.3 });
    }
    var LEAFC = { spring: [0xffc7d6, 0xff9fb4, 0xffffff], autumn: [0xf08a2c, 0xdc5a30, 0xffc94f], winter: [0xffffff, 0xffffff, 0xdfe9f6] };
    function fill(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }

    function frame() {
      var t = clock, a = art, at = a.land.at, i, p;
      g.drawImage(a.sky, 0, 0);
      if (time === 'night') for (i = 0; i < a.stars.length; i++) {
        p = a.stars[i];
        var tw = Math.sin(t * 1.7 + p[2] * 3);
        if (tw > 0.2) fill(p[0], p[1], 1, 1, '#ffffff');
        if (tw > 0.85) { fill(p[0] - 1, p[1], 3, 1, '#c8d4ff'); fill(p[0], p[1] - 1, 1, 3, '#c8d4ff'); fill(p[0], p[1], 1, 1, '#ffffff'); }
      }
      for (i = 0; i < clouds.length; i++) {
        p = clouds[i];
        var span = Math.max(W + 70, clouds.length * 90), cx = ((p.x + t * p.v) % span) - 62;
        g.drawImage(a.clouds[p.n], Math.round(cx), Math.round(p.y));
      }
      if (time === 'day' || time === 'morning') for (i = 0; i < 3; i++) { // birds
        var bx = Math.round(((t * 7 + i * 9) % (W * 2.2)) - 20), byy = Math.round(H * 0.3 + i * 5 % 8 + Math.sin(t * 0.6 + i) * 3), up = Math.sin(t * 7 + i * 2) > 0 ? -1 : 1;
        fill(bx, byy, 1, 1, '#4d4468'); fill(bx - 1, byy + up, 1, 1, '#4d4468'); fill(bx + 1, byy + up, 1, 1, '#4d4468'); fill(bx - 2, byy + up, 1, 1, '#4d4468'); fill(bx + 2, byy + up, 1, 1, '#4d4468');
      }
      g.drawImage(a.land.canvas, 0, 0);
      if (at.wide) { // windmill sails
        var ang = t * 0.45;
        for (i = 0; i < 4; i++) {
          var c = Math.cos(ang + i * Math.PI / 2), s = Math.sin(ang + i * Math.PI / 2);
          for (var r = 3; r < 14; r++) for (var k = 0; k < 4; k++) fill(Math.round(at.mill + c * r - s * k), Math.round(a.land.millY + s * r + c * k), 1, 1, a.blade[k === 0 ? 0 : (r % 4 === 0 || k === 3) ? 2 : 1]);
          for (r = 0; r < 4; r++) fill(Math.round(at.mill + c * r), Math.round(a.land.millY + s * r), 1, 1, a.blade[0]);
        }
        fill(at.mill - 1, a.land.millY - 1, 2, 2, a.blade[0]);
      }
      // chimney smoke
      var sx = at.hx + HOUSE.chimney[0] + 1, sy = at.by - HOUSE.h + HOUSE.chimney[1];
      for (i = 0; i < 7; i++) {
        var u = ((t * 0.13 + i / 7) % 1), im = a.smoke[Math.min(7, Math.floor(u * 8))];
        g.drawImage(im, Math.round(sx + u * u * 20 + Math.sin(u * 7 + i) * 2 - im.width / 2), Math.round(sy - u * 34 - im.height / 2));
      }
      // hearth flicker in the kitchen window
      if (time !== 'day' && Math.sin(t * 5) + Math.sin(t * 8.3) > 0.9) { g.globalAlpha = 0.35; fill(at.hx + HOUSE.baseX + 14, at.by - 13, 6, 3, '#fff3c0'); g.globalAlpha = 1; }
      creatures(t, a, at);
      particles(t);
    }
    function creatures(t, a, at) {
      var bx = a.land.doorX;
      if (time !== 'night') for (var i = 0; i < 2; i++) {
        // walk a little, stop, peck, turn back
        var cyc = (t * 0.06 + i * 0.47) % 1, go = cyc < 0.5 ? cyc * 2 : 2 - cyc * 2, walk = clamp(go * 1.6 - 0.3, 0, 1), moving = walk > 0 && walk < 1;
        var hx = Math.round(bx + (i ? 12 : -19) + (walk - 0.5) * 18), hy = H - (i ? 18 : 11) - 9, peck = !moving && Math.sin(t * 5 + i) > 0.2;
        g.drawImage(a.hens[i][cyc < 0.5 ? 'right' : 'left'][peck ? 1 : 0], hx, hy - (moving && Math.sin(t * 12) > 0 ? 1 : 0));
      }
      g.drawImage(a.cat[(t * 0.4 % 1) > 0.82 ? 1 : 0], bx + 9, at.by - 8);
    }
    function particles(t) {
      var i, p, x, y, n = parts.length, glow = season === 'summer' && (time === 'evening' || time === 'night');
      for (i = 0; i < n; i++) {
        p = parts[i];
        if (season === 'summer') {
          x = p.x + Math.sin(t * 0.4 + p.p) * 12 + Math.sin(t * 0.9 + p.p * 2) * 4; y = H - 8 - p.s * 62 + Math.sin(t * 0.7 + p.p * 3) * 6;
          x = Math.round(x); y = Math.round(y);
          if (glow) {
            var f = Math.sin(t * 1.6 + p.p * 4);
            if (f > 0) { fill(x, y, 1, 1, '#fffbc0'); if (f > 0.5) { g.globalAlpha = 0.5; fill(x - 1, y, 3, 1, '#d8f060'); fill(x, y - 1, 1, 3, '#d8f060'); g.globalAlpha = 1; fill(x, y, 1, 1, '#ffffe0'); } }
          } else if (i % 6 === 0) { // butterfly
            var o = Math.sin(t * 9 + p.p) > 0, c = ['#ffffff', '#ffbe55', '#ff9fb4'][i / 6 % 3 | 0];
            fill(x, y, 1, 2, '#3a1d2e'); fill(x - (o ? 2 : 1), y - 1, o ? 2 : 1, 2, c); fill(x + 1, y - 1, o ? 2 : 1, 2, c);
          } else fill(x, y, 1, 1, '#fff6c8');
          continue;
        }
        var v = season === 'winter' ? 7 + p.s * 10 : 5 + p.s * 6, drift = season === 'winter' ? 2 : 7;
        y = (p.y + t * v) % (H + 4) - 2;
        x = (p.x + t * drift + Math.sin(t * 1.3 + p.p) * (3 + p.s * 4) + W * 4) % (W + 4) - 2;
        var col = css(time === 'day' ? LEAFC[season][i % 3] : art.T(LEAFC[season][i % 3]));
        if (time === 'night') col = css(mix(art.T(LEAFC[season][i % 3]), 0xffffff, season === 'winter' ? 0.45 : 0.2));
        x = Math.round(x); y = Math.round(y);
        if (season === 'winter') fill(x, y, p.s > 0.72 ? 2 : 1, p.s > 0.72 ? 2 : 1, col);
        else { var turn = Math.sin(t * 3 + p.p); fill(x, y, turn > 0 ? 2 : 1, turn > 0 ? 1 : 2, col); if (season === 'autumn' && p.s > 0.4) fill(x + (turn > 0 ? 1 : 0), y + 1, 1, 1, col); }
      }
    }

    function draw() {
      if (!art) return;
      frame();
      if (old) { // ordered dissolve from the previous look
        var m = old.getContext('2d'), n = Math.min(16, Math.ceil(fade));
        m.globalCompositeOperation = 'destination-out'; m.fillStyle = m.createPattern(mask(n), 'repeat'); m.fillRect(0, 0, W, H);
        if (n >= 16) old = null; else g.drawImage(old, 0, 0);
        fade += 1.4;
      }
    }
    var masks = {};
    function mask(n) {
      if (masks[n]) return masks[n];
      var b = new Buf(4, 4);
      for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) if (bayer(x, y) < n / 16) b.set(x, y, 0);
      return (masks[n] = b.canvas());
    }
    function change(s, t) {
      if (dead || (s === season && t === time)) return;
      if (art && !still && !document.hidden && seen) {
        old = document.createElement('canvas'); old.width = W; old.height = H; old.getContext('2d').drawImage(cv, 0, 0); fade = 1;
      }
      season = s; time = t;
      if (!W) return;
      paint(); draw();
    }
    function tick() {
      timer = 0;
      raf = requestAnimationFrame(function (now) {
        raf = 0;
        clock += Math.min(0.15, last ? (now - last) / 1000 : 0);
        last = now;
        draw();
        play();
      });
    }
    function play() { if (!dead && !still && seen && !document.hidden && art && !timer && !raf) timer = setTimeout(tick, 1000 / FPS - 8); }
    function stop() { clearTimeout(timer); cancelAnimationFrame(raf); timer = raf = 0; last = 0; }
    function relayout() {
      if (dead || !size()) return;
      old = null;
      paint(); draw(); play();
      if (typeof api.onLayout === 'function') api.onLayout(safeArea());
    }
    function safeArea() {
      if (!W) return { x: 0, y: 0, width: container.clientWidth, height: container.clientHeight / 3 };
      var at = layout(W, H), top = 5, l = at.wide ? 24 : 6, r = at.wide ? at.mill - 17 : W - 6, bot = at.wide ? H - 62 : at.by - HOUSE.h - 3;
      return { x: l * S, y: top * S + container.clientHeight - H * S, width: (r - l) * S, height: Math.max(20, bot - top) * S };
    }
    function vis() { if (document.hidden) stop(); else play(); }
    function motion(e) { if (opts.reducedMotion === undefined) api.setReducedMotion(e.matches); }
    var ro = window.ResizeObserver ? new ResizeObserver(relayout) : null;
    var io = window.IntersectionObserver ? new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; if (seen) play(); else stop(); }) : null;
    function destroy() {
      dead = true; stop();
      if (ro) ro.disconnect(); else removeEventListener('resize', relayout);
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', vis);
      if (mq && mq.removeEventListener) mq.removeEventListener('change', motion);
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      art = old = null;
    }
    document.addEventListener('visibilitychange', vis);
    if (mq && mq.addEventListener) mq.addEventListener('change', motion);
    clock = 20;
    relayout();
    if (ro) ro.observe(container); else addEventListener('resize', relayout);
    if (io) io.observe(container);
    return api;
  }

  CB.scene = { mount: mount, seasons: SEASONS, times: TIMES };
})();
