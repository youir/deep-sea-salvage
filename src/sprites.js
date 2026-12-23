/* Hand-drawn, two logical pixels per texel. All artwork stays local to the game. */
(() => {
  'use strict';
  const ink = '#08182f',
    indigo = '#132a46',
    slate = '#294767',
    steel = '#517c94',
    alloy = '#8cb9bf',
    silver = '#cbebe2',
    ice = '#f1fff3',
    brown = '#753a31',
    copper = '#b9562a',
    orange = '#f08a21',
    gold = '#ffbd2f',
    sun = '#ffe667',
    cream = '#fff4b3',
    ruby = '#a12e36',
    red = '#ff4e40',
    coral = '#ff9271',
    sea = '#08628a',
    blue = '#0e9eb9',
    teal = '#21e3dc',
    mint = '#95fff0';
  const cache = new Map();
  // Axis-aligned strokes, circles and stepped silhouettes. No antialiased vector outlines.
  function brush(c) {
    function r(x, y, w, h, color) {
      if (w <= 0 || h <= 0) return;
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    function row(x, y, w, h, color, k = 1) {
      k = Math.min(k, (h - 1) >> 1, (w - 1) >> 1);
      if (k < 1) {
        r(x, y, w, h, color);
        return;
      }
      r(x, y + k, w, h - k * 2, color);
      for (let i = 0; i < k; i++) {
        r(x + k - i, y + i, w - 2 * (k - i), 1, color);
        r(x + k - i, y + h - 1 - i, w - 2 * (k - i), 1, color);
      }
    }
    function disc(x, y, rad, color) {
      for (let i = -rad; i <= rad; i++) {
        const a = Math.floor(Math.sqrt((rad + 0.28) ** 2 - i * i));
        r(x - a, y + i, 2 * a + 1, 1, color);
      }
    }
    function line(color, x, y, ...points) {
      for (let i = 0; i < points.length; i += 2) {
        const dx = points[i] - x,
          dy = points[i + 1] - y;
        const n = Math.max(1, Math.abs(dx), Math.abs(dy));
        for (let j = 0; j <= n; j++) r(x + Math.round((dx * j) / n), y + Math.round((dy * j) / n), 1, 1, color);
        x += dx;
        y += dy;
      }
    }
    function bolt(x, y) {
      r(x, y, 2, 2, indigo);
      r(x, y, 1, 1, silver);
    }
    return { r, row, disc, line, bolt };
  }
  // Cache static machinery separately from breathing lights, prop wash and beams.
  function stamp(c, key, w, h, paint) {
    let img = cache.get(key);
    if (!img && typeof document !== 'undefined') {
      img = document.createElement('canvas');
      img.width = w;
      img.height = h;
      const d = img.getContext('2d');
      d.translate(w / 2, h / 2);
      paint(brush(d));
      cache.set(key, img);
    }
    if (img) c.drawImage(img, -w / 2, -h / 2);
    else paint(brush(c));
  }
  function start(c, x, y, s = 1) {
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.scale(2 * s, 2 * s);
    c.imageSmoothingEnabled = false;
  }
  function glow(c, x, y, size, color, strength) {
    const g = c.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    c.save();
    c.globalAlpha *= strength;
    c.fillStyle = g;
    c.fillRect(x - size, y - size, 2 * size, 2 * size);
    c.restore();
  }
  function hull({ r, row, disc, line, bolt }) {
    // Ventral cable guide, skids and topside instrumentation.
    row(-19, 11, 41, 5, ink, 2);
    r(-16, 13, 35, 1, steel);
    r(-9, 13, 20, 1, alloy);
    row(-6, 12, 13, 7, ink);
    r(-4, 14, 9, 3, steel);
    r(-3, 15, 7, 2, indigo);
    r(-1, 16, 3, 2, gold);
    r(0, 16, 1, 1, cream);
    row(-13, -14, 22, 7, ink, 2);
    r(-11, -13, 17, 3, copper);
    r(-10, -13, 15, 2, gold);
    row(-7, -19, 5, 8, ink);
    row(-6, -20, 10, 5, ink);
    r(-6, -17, 2, 5, steel);
    r(-6, -17, 1, 5, silver);
    r(-5, -19, 7, 3, steel);
    r(-5, -19, 6, 1, silver);
    r(1, -19, 2, 3, indigo);
    r(2, -18, 1, 2, teal);
    r(-18, -16, 2, 10, ink);
    r(-18, -14, 1, 5, alloy);
    row(-20, -18, 6, 5, ink);
    r(-19, -17, 4, 3, ruby);
    r(-19, -17, 3, 2, red);
    // Tail assembly. Profile steps get tighter towards the round bow.
    row(-33, -5, 13, 12, ink, 2);
    r(-32, -3, 8, 8, slate);
    r(-31, -3, 6, 2, steel);
    row(-32, -11, 6, 24, ink, 2);
    r(-31, -9, 4, 20, copper);
    r(-31, -8, 2, 18, gold);
    r(-31, -9, 3, 1, sun);
    r(-31, -4, 4, 2, cream);
    r(-31, 6, 4, 2, cream);
    row(-35, -2, 7, 6, ink);
    r(-34, -1, 4, 4, steel);
    r(-34, -1, 4, 1, silver);
    r(-33, 2, 4, 1, slate);
    r(-29, -4, 2, 10, steel);
    r(-29, -3, 1, 7, alloy);
    row(-26, -8, 23, 19, ink, 3);
    row(-24, -7, 22, 17, copper, 3);
    r(-24, -4, 10, 9, orange);
    r(-23, -5, 7, 2, sun);
    r(-23, 6, 8, 2, brown);
    row(-21, -11, 49, 25, ink, 6);
    row(-14, -12, 37, 27, ink, 3);
    row(16, -8, 16, 20, ink, 5);
    row(21, -5, 13, 14, ink, 4);
    row(-20, -10, 47, 23, brown, 5);
    row(-13, -11, 35, 25, copper, 2);
    row(14, -7, 17, 18, copper, 5);
    row(20, -4, 12, 12, orange, 3);
    row(-20, -10, 47, 20, orange, 5);
    row(-13, -11, 35, 21, gold, 2);
    row(-20, -9, 49, 15, gold, 5);
    row(-14, -10, 37, 9, sun, 2);
    row(-17, -8, 43, 10, gold, 3);
    r(-13, -10, 29, 1, cream);
    r(-17, -8, 5, 1, cream);
    r(-15, -7, 2, 1, sun);
    r(-18, 5, 44, 2, orange);
    r(-15, 9, 38, 1, copper);
    r(-10, 12, 27, 1, brown);
    r(-9, 11, 15, 1, orange);
    // Vertical armour bands, intake grille, stamped white chevrons and fasteners.
    for (const x of [-20, -16]) {
      r(x, -6, 3, 14, brown);
      r(x, -6, 2, 13, slate);
      r(x, -5, 1, 9, steel);
      r(x, -4, 1, 3, silver);
      r(x, 6, 2, 2, indigo);
    }
    row(-12, -5, 9, 8, copper);
    row(-12, -6, 9, 8, sun);
    row(-11, -5, 7, 6, brown);
    for (let yy = -5; yy < 1; yy += 2) {
      r(-10, yy, 6, 1, indigo);
      r(-10, yy + 1, 5, 1, orange);
    }
    for (const x of [-12, -8]) {
      line(cream, x, 4, x + 2, 6, x, 8);
      line(cream, x + 1, 4, x + 3, 6, x + 1, 8);
    }
    r(-1, -8, 2, 18, copper);
    r(-1, -8, 1, 15, orange);
    bolt(-1, -6);
    bolt(-1, 6);
    bolt(-15, 3);
    r(-23, -1, 2, 3, ruby);
    r(-23, -1, 2, 1, coral);
    // Brass pressure ring and deep glass. Curved bands mirror the surface light.
    disc(13, 0, 12, ink);
    disc(13, 0, 11, brown);
    disc(13, -1, 10, sun);
    disc(13, 0, 10, orange);
    disc(13, 0, 9, indigo);
    disc(13, 0, 8, steel);
    disc(13, 0, 7, ink);
    disc(13, 0, 6, sea);
    disc(13, -1, 5, blue);
    row(9, -5, 8, 5, teal, 2);
    row(9, -4, 5, 3, mint);
    line(sea, 8, 1, 10, 3, 15, 3, 18, 0);
    line(indigo, 9, 3, 11, 5, 15, 5, 18, 2);
    line(teal, 11, 5, 15, 5, 18, 2);
    r(17, 1, 1, 2, mint);
    r(10, -4, 3, 2, ice);
    r(9, -3, 2, 3, ice);
    r(14, -5, 2, 1, ice);
    r(12, -1, 1, 1, ice);
    for (const [x, y] of [
      [6, -7],
      [19, -7],
      [6, 6],
      [19, 6],
    ])
      bolt(x, y);
    r(10, -11, 6, 1, cream);
    r(3, -2, 1, 4, cream);
    r(12, 10, 4, 1, copper);
    // Angled lamp cowl.
    row(25, 1, 10, 10, ink, 2);
    row(26, 2, 8, 8, slate, 2);
    line(alloy, 26, 5, 29, 2, 31, 2);
    line(gold, 26, 7, 30, 3, 32, 3);
    line(sun, 27, 8, 31, 4, 33, 4);
    line(cream, 28, 9, 33, 4);
    line(ice, 29, 9, 33, 5);
    r(32, 7, 2, 2, ice);
    r(30, 9, 2, 1, mint);
  }
  function sub(c, x, y, t) {
    start(c, x, y);
    c.save();
    c.translate(31, 8);
    c.rotate(-0.38 + 0.075 * Math.sin(t * 1.3));
    const g = c.createLinearGradient(0, 0, 0, 176);
    g.addColorStop(0, 'rgba(255,255,185,.34)');
    g.addColorStop(0.23, 'rgba(161,248,219,.13)');
    g.addColorStop(1, 'rgba(103,255,249,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-3, 0);
    c.lineTo(3, -2);
    c.lineTo(58, 173);
    c.lineTo(-51, 173);
    c.fill();
    c.restore();
    const { r, row } = brush(c);
    for (let i = 0; i < 9; i++) {
      const u = (t * (0.37 + i * 0.014) + i * 0.39) % 1;
      const a = Math.round(-34 - u * 24),
        b = Math.round(1 - 15 * u * u + Math.sin(i * 9 + t * 4) * 3);
      c.save();
      c.globalAlpha *= 0.8 * (1 - u);
      if (i % 3 === 0) {
        r(a, b - 1, 2, 1, mint);
        r(a - 1, b, 1, 2, mint);
        r(a + 2, b, 1, 2, teal);
        r(a, b + 2, 2, 1, teal);
      } else r(a, b, 1 + (i % 2), 1, mint);
      c.restore();
    }
    const blade = 2 + Math.round(5 * Math.abs(Math.sin(t * 12)));
    row(-35, -blade, 3, 2 * blade + 2, ink);
    r(-34, 1 - blade, 1, 2 * blade, alloy);
    stamp(c, 'hull', 76, 42, hull);
    const pulse = 0.5 + 0.5 * Math.cos(t * 4);
    glow(c, -17, -16, 6, '#ff4629', pulse * 0.65);
    r(-18, -17, 2, 1, pulse > 0.42 ? cream : coral);
    glow(c, 31, 8, 9, '#fffca8', 0.28 + 0.12 * pulse);
    c.restore();
  }
  function hook(c, x, y, t, magnet, carrying) {
    start(c, x, y);
    const { r, row, line, disc } = brush(c);
    const main = magnet ? teal : gold,
      hi = magnet ? mint : sun,
      shade = magnet ? sea : copper;
    if (magnet) glow(c, 0, 1, 17, '#36ffee', 0.42 + 0.1 * Math.cos(t * 6));
    for (let i = 0; i < 2; i++) {
      c.save();
      if (i) c.scale(-1, 1);
      const a = carrying ? 5 : 8,
        b = carrying ? 0 : 4;
      for (let j = -2; j <= 2; j++) {
        const col = [ink, slate, alloy, silver, ink][j + 2];
        line(col, 3 + j, -4, a + j, 0, a + j, 4, b + j, 8);
      }
      line(ink, b - 2, 8, b + 2, 8);
      line(alloy, 4, -3, a, 0, a, 4, b, 7);
      line(silver, 5, -3, a + 1, 0, a + 1, 4, b + 1, 7);
      line(ice, a + 1, 3, b + 1, 7);
      disc(a, 1, 2, ink);
      disc(a, 1, 1, main);
      r(a, 1, 1, 1, ice);
      r(a - 1, 3, 2, 1, steel);
      c.restore();
    }
    row(-3, -11, 7, 7, ink);
    r(-2, -10, 5, 5, steel);
    r(-1, -10, 2, 4, silver);
    row(-7, -7, 15, 7, ink, 2);
    row(-6, -6, 13, 5, shade);
    r(-5, -6, 11, 3, main);
    r(-5, -6, 11, 1, hi);
    for (let a = -4; a < 5; a += 4) line(indigo, a, -2, a + 2, -5);
    disc(0, -4, 3, ink);
    disc(0, -4, 2, steel);
    disc(0, -4, 1, magnet ? teal : cream);
    c.restore();
  }

  const treasures = [
    // Flight recorder, crash-resistant casing and retroreflective stripes.
    ({ r, row, bolt }) => {
      row(-5, -10, 11, 5, ink);
      r(-4, -9, 9, 3, steel);
      r(-3, -8, 7, 2, indigo);
      row(-13, -7, 26, 16, ink, 2);
      row(-12, -6, 24, 14, ruby);
      row(-12, -6, 24, 11, red);
      r(-11, -6, 22, 1, coral);
      for (const a of [-9, 6]) {
        r(a, -6, 3, 14, alloy);
        r(a, -5, 3, 10, cream);
        r(a, -6, 3, 2, ice);
        r(a, 4, 3, 2, orange);
      }
      r(-12, -1, 24, 2, brown);
      r(-12, -1, 24, 1, ink);
      row(-6, -4, 12, 9, indigo);
      r(-5, -3, 10, 7, slate);
      r(-4, -2, 8, 3, ink);
      r(-3, -1, 3, 1, teal);
      r(2, -1, 1, 1, gold);
      for (let a = -4; a < 4; a += 2) r(a, 2, 1, 2, alloy);
      bolt(-12, 5);
      bolt(10, 5);
      r(-10, -6, 4, 1, ice);
    },
    // Sonar scope and control bank.
    ({ r, row, disc, line }) => {
      row(-13, -8, 26, 18, ink, 3);
      row(-12, -7, 24, 16, slate, 2);
      row(-12, -7, 24, 13, steel, 2);
      r(-9, -7, 18, 1, silver);
      disc(-3, 0, 9, ink);
      disc(-3, 0, 8, alloy);
      disc(-3, 0, 7, indigo);
      disc(-3, 0, 6, sea);
      disc(-3, 0, 5, indigo);
      disc(-3, 0, 3, sea);
      disc(-3, 0, 2, indigo);
      r(-9, 0, 13, 1, sea);
      r(-3, -6, 1, 13, sea);
      for (let a = 0; a < 5; a++) line(blue, -3, 0, 1, -a);
      line(mint, -3, 0, 1, -4);
      r(-7, 2, 2, 2, teal);
      r(-1, 3, 1, 1, ice);
      row(6, -5, 5, 11, ink);
      r(7, -4, 3, 2, teal);
      r(7, 0, 3, 1, gold);
      r(7, 3, 3, 1, coral);
      r(-6, -8, 6, 1, ice);
    },
    // Copper windings between blue electromagnet poles.
    ({ r, row, line }) => {
      row(-13, -5, 26, 11, ink);
      r(-12, -4, 24, 9, steel);
      for (const a of [-10, 6]) {
        row(a, -9, 5, 19, ink);
        r(a + 1, -8, 3, 17, sea);
        r(a + 1, -7, 2, 13, blue);
        r(a + 1, -7, 2, 5, teal);
        r(a + 1, -7, 1, 3, ice);
        r(a + 1, 4, 3, 2, mint);
      }
      row(-7, -7, 15, 15, brown);
      for (let a = -7; a <= 5; a += 3) {
        row(a, -7, 3, 15, copper);
        r(a, -6, 2, 11, orange);
        r(a, -4, 2, 3, gold);
        r(a, -4, 2, 1, cream);
        r(a, 4, 2, 1, gold);
      }
      line(mint, -3, -8, 0, -11, -1, -9, 3, -10, 0, -7);
    },
    // Waterproof leather field log with a brass compass rose.
    ({ r, row, line, disc }) => {
      row(-11, -9, 21, 19, ink, 2);
      row(-10, -7, 19, 16, copper);
      row(-9, -5, 18, 13, cream);
      r(-8, 7, 16, 1, orange);
      row(-11, -9, 21, 16, brown);
      row(-10, -8, 19, 13, '#ba6441');
      r(-9, -8, 17, 1, coral);
      r(-8, -8, 3, 14, brown);
      r(-7, -8, 1, 13, copper);
      r(6, -8, 3, 3, sun);
      r(6, 2, 3, 3, gold);
      disc(1, -1, 5, brown);
      disc(1, -1, 4, gold);
      disc(1, -1, 3, slate);
      line(ice, -1, 1, 3, -3);
      r(1, -2, 2, 2, mint);
      r(0, -1, 2, 2, teal);
      for (const a of [-6, -2, 2]) {
        r(-12, a, 6, 3, ink);
        r(-11, a, 5, 1, sun);
      }
      r(2, 6, 3, 5, ruby);
      r(2, 6, 2, 4, red);
    },
    // Rescue transponder.
    ({ r, row, disc, line }) => {
      row(-7, -10, 14, 12, ink, 4);
      row(-6, -9, 12, 11, ruby, 4);
      row(-5, -8, 10, 9, red, 3);
      r(-3, -7, 3, 5, coral);
      r(-3, -6, 2, 3, ice);
      row(-11, -1, 22, 11, ink, 2);
      row(-10, 0, 20, 9, copper);
      r(-9, 0, 18, 6, gold);
      r(-9, 0, 18, 1, cream);
      r(-9, 6, 18, 1, brown);
      for (let a = -8; a <= 6; a += 4) line(indigo, a, 5, a + 2, 2);
      row(-4, 0, 8, 8, indigo);
      r(-2, 1, 4, 5, steel);
      r(-1, 2, 2, 3, mint);
      for (const a of [-1, 1]) {
        line(orange, 8 * a, -8, 9 * a, -7, 9 * a, -4, 8 * a, -3);
        line(cream, 10 * a, -10, 12 * a, -8, 12 * a, -4, 11 * a, -3);
      }
    },
  ];
  function loot(c, index, x, y, t, scale = 1) {
    start(c, x, y, scale);
    const id = treasures[index] ? Number(index) : 0;
    stamp(c, 'item' + id, 30, 24, treasures[id]);
    const { r } = brush(c);
    const p = 0.5 + 0.5 * Math.sin(t * 5 + id);
    if (id === 4 || id === 0) {
      const a = id === 4 ? 0 : 3,
        b = id === 4 ? -5 : -7;
      glow(c, a, b, id === 4 ? 10 : 5, '#ff5930', 0.75 * p);
      r(a - 1, b - 1, 3, 2, p > 0.55 ? cream : red);
    }
    if (id === 1) r(-6, -3, 2, 2, p > 0.5 ? mint : blue);
    if (id === 2) glow(c, -8, 0, 7, '#0eefff', 0.42 * p);
    c.restore();
  }
  function bar(c, rect, t) {
    const { x, y, w, h } = rect;
    start(c, x, y);
    const W = w / 2,
      H = h / 2;
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    const { r, row, line, bolt } = brush(c);
    r(0, 0, W, H, ink);
    r(1, 1, W - 2, H - 2, slate);
    for (let i = 3; i < W - 6; i += 11) {
      r(i, 2, 9, H - 4, indigo);
      line(steel, i, Math.round(H) - 3, i + 8, 2);
      line(slate, i + 1, Math.round(H) - 3, i + 9, 2);
    }
    r(1, 1, W - 2, 2, steel);
    r(1, 1, W - 2, 1, alloy);
    r(1, H - 3, W - 2, 2, slate);
    r(1, H - 3, W - 2, 1, steel);
    for (const a of [1, Math.round(W) - 10]) {
      r(a, 1, 9, H - 2, indigo);
      r(a, 1, 9, 1, silver);
      for (let j = 0; j < H - 4; j++)
        for (let i = 0; i < 9; i++) if ((i + j) % 6 < 3) r(a + i, j + 2, 1, 1, j < H / 2 ? gold : copper);
      bolt(a + 1, 2);
      bolt(a + 6, Math.round(H) - 4);
    }
    for (let a = 18; a < W - 14; a += 26) {
      r(a, 1, 4, H - 2, slate);
      r(a, 1, 1, H - 3, steel);
      bolt(a + 1, 1);
      bolt(a + 1, Math.round(H) - 4);
    }
    c.restore();
  }
  globalThis.Sprites = { sub, hook, loot, bar };
})();
