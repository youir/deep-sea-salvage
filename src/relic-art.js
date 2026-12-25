// 海底遗迹。与珊瑚海共用两像素一格的画法，离线和单独预览均可绘制。
(() => {
  'use strict';
  const { round, sin, cos, PI } = Math;
  const ink = '#071832',
    deep = '#183765',
    shadow = '#205393',
    blue = '#227fc8',
    sky = '#25b7e5',
    cyan = '#56e9f2',
    aqua = '#a2fbff',
    white = '#f4fff2',
    ice = '#cbf7f5',
    brown = '#78312d',
    rust = '#bd5223',
    orange = '#fb8925',
    gold = '#ffbd27',
    lemon = '#ffe865',
    cream = '#fff5ba',
    rose = '#ff7796',
    pink = '#ffb5ba',
    moss = '#12505c',
    jade = '#128274',
    leaf = '#38ba7c',
    lime = '#9ae472',
    mint = '#b2ffe0';
  const cache = new Map();
  function start(c, x, y, scale) {
    c.save();
    c.translate(round(x), round(y));
    c.scale(2 * scale, 2 * scale);
    c.imageSmoothingEnabled = false;
  }
  function glow(c, color, r, amount) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    c.save();
    c.globalAlpha *= amount;
    c.fillStyle = g;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  }
  function brush(c) {
    function dot(color, x, y, w = 1, h = 1) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    function circle(color, x, y, r) {
      for (let i = -r; i <= r; i++) {
        const dx = Math.floor(Math.sqrt((r + 0.26) ** 2 - i * i));
        dot(color, x - dx, y + i, 2 * dx + 1);
      }
    }
    function line(color, x, y, ...p) {
      for (let i = 0; i < p.length; i += 2) {
        const dx = p[i] - x,
          dy = p[i + 1] - y,
          n = Math.max(1, Math.abs(dx), Math.abs(dy));
        for (let k = 0; k <= n; k++) dot(color, x + round((k * dx) / n), y + round((k * dy) / n));
        x += dx;
        y += dy;
      }
    }
    function poly(color, ...p) {
      const ys = p.filter((v, i) => i % 2);
      for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
        const crossings = [];
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          if (p[i + 1] > y !== p[j + 1] > y)
            crossings.push(round(p[i] + ((y - p[i + 1]) * (p[j] - p[i])) / (p[j + 1] - p[i + 1])));
        }
        crossings.sort((a, b) => a - b);
        for (let i = 0; i < crossings.length; i += 2)
          dot(color, crossings[i], y, crossings[i + 1] - crossings[i]);
      }
    }
    return { dot, circle, line, poly };
  }
  function stamp(c, id, w, h, paint) {
    if (typeof document === 'undefined') return paint(brush(c));
    if (!cache.has(id)) {
      const image = document.createElement('canvas');
      image.width = w;
      image.height = h;
      const d = image.getContext('2d');
      d.translate(w / 2, h / 2);
      paint(brush(d));
      cache.set(id, image);
    }
    c.drawImage(cache.get(id), -w / 2, -h / 2);
  }

  const basalt = '#18324b',
    slate = '#294b61',
    stone = '#497384',
    verdigris = '#649c9a',
    edge = '#a3ceba',
    copper = '#8c522f',
    bronze = '#d88a36',
    brass = '#ffd46c',
    patina = '#175453',
    turq = '#32d1ac',
    wine = '#78275d',
    violet = '#c65ae9',
    crimson = '#f34168';
  // Masonry and ornament are painted once. The gap, rays and floating silt remain animated.
  function ruin({ dot: d, line: l, poly: p, circle: o }) {
    function slab(x, y, w, h, col = stone) {
      d(ink, x, y, w, h);
      d(slate, x + 1, y + 1, w - 2, h - 2);
      d(col, x + 1, y + 1, w - 3, h - 3);
      d(verdigris, x + 1, y + 1, 1, h - 3);
      d(edge, x + 2, y + 1, Math.floor(w * 0.52));
      d(basalt, x + w - 3, y + 2, 1, h - 3);
      d(slate, x + 3, y + h - 3, 2);
    }
    // Wing walls with mismatched blocks left by the collapse.
    for (let i = 0; i < 4; i++) {
      slab(-35 + (i % 2), -6 + i * 6, 11, 7);
      slab(24 + (i % 2), -9 + i * 7, 11, 8);
    }
    slab(-32, -10, 10, 6);
    slab(24, -12, 8, 5);
    for (const x of [-28, 17]) {
      slab(x, -12, 12, 31);
      d(basalt, x + 2, -9, 8, 24);
      for (const ofs of [2, 5, 8]) {
        d(stone, x + ofs, -8, 2, 22);
        d(verdigris, x + ofs, -7, 1, 16);
      }
      l(slate, x + 1, 3, x + 5, 5, x + 4, 7, x + 7, 9);
      l(edge, x + 2, 4, x + 4, 5);
      slab(x - 2, -15, 16, 5);
      slab(x - 1, -11, 14, 4, verdigris);
      slab(x - 1, 13, 14, 4);
      slab(x - 3, 16, 18, 5);
      for (const y of [-6, 10]) {
        d(copper, x + 1, y, 10, 3);
        d(bronze, x + 2, y, 8);
        d(brass, x + 3, y, 4);
        d(patina, x + 4, y + 1, 3);
        d(turq, x + 5, y + 1);
      }
      o(ink, x + 5, 1, 4);
      o(bronze, x + 5, 1, 3);
      o(patina, x + 5, 1, 2);
      l(mint, x + 4, 1, x + 5, -1, x + 6, 1, x + 5, 2, x + 4, 1);
    }
    // Lintel with a sun disk and two sea dragons.
    slab(-29, -18, 59, 6);
    slab(-24, -21, 49, 5);
    for (const x of [-27, -19, -11, 4, 12, 20]) {
      d(basalt, x, -16, 7, 3);
      l(bronze, x, -16, x + 1, -14, x + 3, -14, x + 5, -16, x + 6, -14);
      d(brass, x + 3, -14);
    }
    p(ink, -17, -18, -9, -23, -5, -23, -3, -26, 4, -26, 8, -22, 13, -21, 17, -17);
    p(stone, -13, -18, -8, -22, 9, -21, 14, -18);
    for (const dir of [-1, 1]) {
      l(turq, dir * 5, -18, dir * 9, -18, dir * 12, -19, dir * 15, -19, dir * 17, -18);
      l(edge, dir * 7, -20, dir * 9, -20, dir * 11, -21);
    }
    o(ink, 0, -18, 7);
    o(copper, 0, -18, 6);
    o(brass, 0, -19, 5);
    o(bronze, 0, -18, 5);
    o(patina, 0, -18, 4);
    o(ink, 0, -18, 3);
    l(brass, -4, -18, 0, -20, 4, -18, 0, -16, -4, -18);
    o(lemon, 0, -18, 1);
    d(white, 0, -19);
    // Worn, broken steps in front of the threshold.
    slab(-18, 16, 37, 4);
    slab(-24, 19, 21, 4);
    slab(-4, 19, 29, 4);
    slab(-33, 22, 17, 4);
    slab(-17, 22, 29, 4);
    slab(11, 22, 21, 4);
    for (const x of [-37, -33, 27, 31]) {
      slab(x, 18 + (Math.abs(x) % 3), 7, 5, slate);
    }
    l(basalt, 11, 20, 14, 22, 13, 24);
    l(basalt, -19, -20, -16, -18, -17, -16);
    for (const [x, y, h] of [
      [-29, -16, 8],
      [-24, -17, 4],
      [21, -20, 6],
      [25, -18, 11],
      [-33, 2, 12],
      [32, -2, 13],
    ]) {
      l(patina, x, y, x + 2, y + 3, x, y + h);
      for (let j = 0; j < h; j += 3) {
        const a = x + round(2 * sin(j * 0.55));
        d(jade, a - 1, y + j, 3, 3);
        d(leaf, a - 2, y + j, 3);
        d(lime, a - 1, y + j);
        d(turq, a + 1, y + j + 1, 2);
      }
    }
    for (const x of [-36, 34]) {
      for (let i = -1; i <= 1; i++) {
        const a = x + i * 2,
          y = 7 + i * i * 5;
        l(jade, x, 20, a, 15, a - 1, y + 3, a + 1, y);
        l(leaf, x + 1, 20, a + 1, 15, a, y + 3, a + 2, y);
        d(lime, a + 1, y + 1);
      }
    }
  }
  function door({ dot: d, line: l, poly: p }) {
    d(ink, -17, -14, 35, 32);
    for (const dir of [-1, 1]) {
      const x = dir < 0 ? -16 : 1;
      d(patina, x, -13, 16, 29);
      d(slate, x + 2, -11, 12, 25);
      d(basalt, x + 3, -10, 10, 23);
      const rune = (col, ...pts) => l(col, ...pts.map((n, i) => (i % 2 ? n : n * dir)));
      rune(bronze, 2, -11, 14, -11, 14, -3, 11, -3, 11, -7, 8, -7, 8, -5);
      rune(bronze, 2, 14, 14, 14, 14, 7, 10, 7, 10, 11, 7, 11);
      rune(verdigris, 3, 11, 3, 8, 9, 2, 14, 2);
      rune(slate, 4, -10, 4, -6, 9, -1, 15, -1);
      rune(brass, 2, -9, 2, -5, 8, 1, 2, 7, 2, 12);
      rune(copper, 1, -6, 7, 1, 1, 7);
      rune(bronze, 1, -3, 4, 1, 1, 5);
      rune(lemon, 1, -1, 3, 1, 1, 3);
    }
    d(orange, -1, -13, 3, 29);
    d(lemon, 0, -13, 1, 29);
    d(cream, 0, -4, 1, 10);
    d(gold, -12, 15, 25);
    d(cream, -5, 15, 11);
  }
  function vault(c, x, y, t, open = false, scale = 1) {
    start(c, x, y, scale);
    const { dot: d, poly: p } = brush(c),
      pulse = 0.5 + 0.5 * cos(t * 3);
    if (open) {
      d(ink, -17, -14, 35, 32);
      const g = c.createLinearGradient(0, -13, 0, 16);
      g.addColorStop(0, '#130f29');
      g.addColorStop(0.55, '#7b4128');
      g.addColorStop(0.83, orange);
      g.addColorStop(1, lemon);
      d(g, -15, -13, 31, 30);
      for (let j = -2; j <= 2; j++) {
        c.save();
        c.globalAlpha *= 0.14 + 0.12 * sin(j * 2 + t * 3);
        p(lemon, -6, 16, j * 6 - 2, -13, j * 6 + 3, -13, 6, 16);
        c.restore();
      }
      for (let j = 0; j < 21; j++) {
        const u = (j * 0.382 + t * 0.29) % 1;
        d(j % 2 ? lemon : cream, round(sin(j * 19 + t) * 12), 14 - round(u * 23), j % 3 ? 1 : 2, 1);
      }
      p(white, -14, 16, -8, 13, -5, 13, 0, 11, 5, 13, 9, 12, 15, 16);
    } else stamp(c, 'door', 40, 40, door);
    stamp(c, 'ruin', 82, 56, ruin);
    if (open) {
      c.save();
      c.translate(0, 13);
      glow(c, lemon, 24, 0.5 + 0.15 * pulse);
      c.globalAlpha *= 0.34;
      p(cream, -12, 3, 13, 3, 23, 13, -23, 13);
      c.restore();
    } else glow(c, gold, 11, 0.22 + 0.14 * pulse);
    c.translate(0, -18);
    glow(c, lemon, 6, 0.3 + 0.3 * pulse);
    c.restore();
  }
  function eel(c, x, y, t, scale = 1) {
    start(c, x, y, scale);
    const { dot: d, line: l, circle: o, poly: p } = brush(c);
    const f = t * 6;
    glow(c, crimson, 16, 0.24);
    for (let i = 0; i <= 29; i++) {
      const x = i - 20,
        h = round(1 + i * 0.15),
        y = round(sin(f + i * 0.25) * (4 - i * 0.12));
      d(ink, x, y - h - 1, 1, 2 * h + 3);
      d(wine, x, y - h, 1, 2 * h + 1);
      d(crimson, x, y - h, 1, h);
      d(rose, x, y - h, 1, 1);
      d(violet, x, y + h);
      if (i % 4 === 0) d(pink, x, y - h, 1, h);
      if (i > 8) d(crimson, x, y - h - (i % 4), 1, i % 4);
    }
    p(ink, 5, -5, 10, -7, 16, -7, 20, -4, 20, -1, 13, 1, 20, 3, 18, 6, 8, 6, 5, 4);
    p(crimson, 6, -4, 11, -6, 16, -6, 19, -4, 19, -2, 12, 0, 7, 1);
    p(wine, 6, -1, 13, 0, 11, 2, 18, 4, 17, 5, 6, 5);
    d(crimson, 5, -4, 2, 4);
    d(wine, 5, 0, 2, 5);
    d(rose, 5, -4, 2);
    l(rose, 8, 4, 15, 5, 18, 4);
    l(pink, 9, -5, 13, -6, 16, -6, 18, -4);
    o(ink, 12, -3, 2);
    o(lemon, 12, -3, 1);
    d(ink, 13, -3);
    d(white, 11, -4);
    d(ink, 17, -4);
    for (const i of [14, 17]) {
      d(white, i, -1, 1, 2);
      d(cream, i + 1, 2, 1, 2);
    }
    const a = round(1.7 * cos(f * 2));
    l(aqua, -17, -7, -10, -9 + a, -12, -6 + a, -3, -8, 0, -9 + a);
    l(lemon, -9, 7 + a, -3, 6, -6, 9, 3, 7 + a, 4, 8);
    d(white, -5, 8);
    d(white, -11, -8 + a);
    c.restore();
  }
  function coin({ circle: o, dot: d }, x, y, r) {
    o(ink, x, y, r);
    o(copper, x, y, r - 1);
    o(brass, x, y - 1, r - 2);
    o(bronze, x, y, r - 2);
    o(ink, x, y, r - 3);
    o(patina, x, y, r - 4);
    d(cream, x - 2, y + 1 - r, 5);
  }
  const relics = {
    // 黑潮珠的核心嵌在裂开的金环里。
    orb({ circle: o, dot: d, line: l, poly: p }) {
      for (const i of [-1, 1]) {
        p(ink, 0, 16, i * 12, 9, i * 16, -5, i * 10, 0);
        p(bronze, 0, 15, i * 12, 7, i * 15, -3, i * 9, 2);
        l(cream, 0, 14, i * 11, 6, i * 14, -2);
        o(turq, i * 12, 7, 2);
      }
      o(ink, 0, -2, 12);
      o(violet, 0, -2, 11);
      o('#422184', 0, -2, 10);
      o('#161634', 2, 0, 8);
      o('#7b47c8', 2, 0, 6);
      o('#180d42', 0, -1, 5);
      p(rose, 0, -10, 3, -2, 0, 5, -3, -2);
      p(white, 0, -9, 1, -2, 0, 2, -1, -2);
      d(ice, -6, -10, 4, 2);
      d(white, -5, -11, 1, 5);
      d(mint, 6, 4, 2, 2);
      o(gold, 0, 13, 3);
      o(cream, 0, 12, 1);
    },
    compass(b) {
      const { circle: o, dot: d, line: l, poly: p } = b;
      o(copper, 0, -12, 4);
      o(brass, 0, -12, 3);
      o(ink, 0, -12, 2);
      coin(b, 0, 1, 13);
      for (let k = 0; k < 16; k++) {
        const a = (k * PI) / 8,
          r = k % 4 ? 8 : 6;
        l(
          k % 4 ? bronze : lemon,
          round(sin(a) * 9),
          1 + round(cos(a) * 9),
          round(sin(a) * r),
          1 + round(cos(a) * r),
        );
      }
      o(slate, 0, 1, 5);
      p(turq, -7, 9, -2, -1, 2, 3);
      p(mint, -7, 9, 0, 1, 3, 2);
      p(crimson, 6, -8, 2, 3, -3, 0);
      p(rose, 6, -8, 0, 1, -3, 0);
      o(ink, 0, 1, 2);
      o(brass, 0, 1, 1);
      d(white, 0, 0);
    },
    claw(b) {
      const { line: l, circle: o, poly: p, dot: d } = b;
      d(copper, -4, -14, 9, 8);
      d(brass, -3, -14, 7, 7);
      for (let j = -13; j < -8; j += 2) d(patina, -4, j, 9);
      for (const i of [-1, 1]) {
        const shape = (col, ...a) => p(col, ...a.map((z, k) => (k % 2 ? z : i * z)));
        shape(ink, 3, -8, 11, -7, 16, -1, 16, 7, 9, 14, 3, 14, 9, 6, 9, 0, 4, -2);
        shape(copper, 3, -7, 11, -6, 15, 0, 15, 7, 8, 13, 5, 13, 10, 6, 10, -1, 4, -3);
        shape(bronze, 4, -7, 11, -6, 15, 0, 13, 6, 6, 12, 11, 6, 11, -1, 4, -4);
        l(cream, i * 8, -6, i * 11, -5, i * 14, 0, i * 13, 6, i * 6, 12);
        o(ink, i * 12, 1, 3);
        o(patina, i * 12, 1, 2);
        o(cyan, i * 12, 1, 1);
      }
      d(bronze, -6, -8, 13, 6);
      coin(b, 0, -5, 7);
      o(turq, 0, -5, 2);
      d(white, -1, -6);
    },
    bell(b) {
      const { dot: d, line: l, circle: o, poly: p } = b;
      o(brass, 0, -12, 4);
      o(copper, 0, -12, 3);
      o(ink, 0, -12, 2);
      o(ink, 0, 10, 4);
      o(gold, 0, 10, 3);
      d(cream, -1, 9, 2);
      p(ink, -14, 12, -11, 5, -10, -7, -5, -11, 5, -11, 11, -7, 12, 5, 14, 12);
      p(bronze, -13, 11, -10, 4, -9, -7, -5, -10, 5, -10, 10, -7, 11, 5, 13, 11);
      p(deep, -10, 8, -8, -6, -4, -8, 4, -8, 8, -6, 10, 8);
      d(shadow, -6, -5, 6, 11);
      d(blue, -5, -5, 2, 11);
      for (let x = -6; x < 8; x += 4)
        for (let y = -4; y < 2; y += 4) {
          o(bronze, x, y, 1);
          d(lemon, x - 1, y - 1);
        }
      d(brass, -9, -7, 19);
      d(brass, -11, 6, 23);
      d(lemon, -12, 9, 24);
      l(turq, -8, 4, -5, 2, 0, 4, 4, 2, 8, 4);
      d(cream, -6, -7, 5);
      d(cream, -11, 9, 8);
    },
    eye(b) {
      const { poly: p, line: l, circle: o, dot: d } = b;
      p(ink, -16, -11, -7, -7, 0, -15, 7, -7, 16, -11, 14, 4, 6, 12, 0, 15, -6, 12, -14, 4);
      p(bronze, -15, -9, -6, -5, 0, -14, 7, -6, 15, -10, 13, 4, 6, 11, 0, 14, -6, 11, -13, 4);
      p(brass, -14, -8, -5, -4, 0, -11, 5, -4, 14, -8, 11, -2, 0, 6, -11, -2);
      p(deep, -14, -4, 0, -7, 14, -4, 10, 4, 2, 8, -2, 8, -10, 4);
      p(cream, -12, -2, 0, -5, 12, -2, 0, 5);
      o(brown, 0, -1, 6);
      o(gold, 0, -1, 5);
      o(lemon, 0, -1, 4);
      p(ink, 0, -5, 2, -1, 0, 4, -2, -1);
      d(white, -3, -3, 2, 2);
      for (const i of [-1, 1]) {
        l(turq, i * 13, 1, i * 10, 5, i * 4, 8, i * 2, 12);
        l(cream, i * 10, 7, i * 5, 10, i * 2, 11);
      }
      o(turq, 0, -10, 2);
      d(mint, 0, -11);
      d(cream, -1, 9, 3, 2);
    },
    shell({ circle: o, dot: d, line: l, poly: p }) {
      p(ink, -15, 4, -15, -3, -9, -8, -5, -12, 3, -13, 10, -10, 15, -3, 13, 7, 5, 14, -5, 14);
      o(wine, 2, -1, 12);
      o(rose, 2, -2, 11);
      o(pink, 1, -3, 9);
      o(cream, 0, -3, 7);
      l(white, -6, -9, 0, -12, 6, -11, 10, -8, 12, -3);
      p(rose, -15, 3, -7, -4, 9, 3, 11, 7, 5, 14, -5, 14);
      p(cream, -14, 3, -8, -3, 7, 3, 9, 7, 3, 12, -5, 12);
      o(violet, -4, 3, 8);
      o(sky, -4, 3, 7);
      o(cyan, -4, 2, 6);
      o(ice, -5, 1, 5);
      d(white, -8, -2, 4, 3);
      l(mint, -9, 6, -6, 8, -1, 8, 1, 6);
      l(pink, -14, 3, -13, 7, -7, 11, 2, 11, 9, 6);
      l(white, -10, 9, -5, 11, 1, 11);
      l(rose, 4, -6, 8, -4, 7, 0, 5, 1, 3, -1, 5, -3);
    },
    jade({ circle: o, dot: d, line: l }) {
      o(ink, 0, 0, 14);
      o(moss, 0, 0, 13);
      o(turq, 0, -1, 12);
      o(jade, 0, 0, 11);
      o(leaf, 0, -1, 10);
      o(moss, 0, 0, 6);
      o(mint, 0, 0, 5);
      o(ink, 0, 0, 4);
      l(mint, -11, -5, -7, -10, -2, -12, 4, -12, 8, -9);
      l(patina, -9, 3, -7, 7, -2, 9, 2, 8, 5, 9, 9, 5, 8, 2, 10, 0);
      l(mint, -9, 2, -7, 6, -2, 8, 2, 7, 5, 8, 8, 5, 7, 2, 9, 0);
      l(moss, -10, -2, -8, -6, -4, -7, -2, -9, 2, -8, 3, -6);
      o(patina, 7, -6, 5);
      o(turq, 7, -6, 4);
      l(lemon, 5, -9, 4, -13, 2, -14, 3, -11, 0, -10);
      l(brass, 8, -9, 10, -12, 13, -12);
      o(ink, 6, -6, 2);
      o(gold, 6, -6, 1);
      d(mint, 2, -6, 3, 3);
      d(moss, 3, -5);
      d(cream, 6, -7);
    },
    lamp({ circle: o, dot: d, line: l, poly: p }) {
      o(ink, 0, -11, 4);
      o(gold, 0, -11, 3);
      o(ink, 0, -11, 2);
      p(patina, -14, -4, -5, -10, 5, -10, 14, -4, 9, 6, 3, 10, -3, 10, -9, 6);
      p(brass, -14, -4, -4, -9, 4, -9, 14, -4, 8, -3, -8, -3);
      p(moss, -11, -5, -4, -8, 4, -8, 10, -5);
      o(jade, 0, 1, 8);
      o(turq, 0, 1, 6);
      p(mint, -5, 4, -3, 0, 1, -5, 1, 0, 4, -2, 5, 4, 1, 7);
      o(white, 0, 3, 3);
      for (const i of [-1, 1]) l(bronze, i * 9, -4, i * 7, 4, i * 4, 8);
      d(bronze, -9, 7, 19, 3);
      d(lemon, -9, 7, 19);
      d(brass, -2, 10, 5, 2);
      d(gold, -1, 12, 3, 3);
      d(mint, -4, -7, 3);
    },
  };
  function item(c, id, x, y, t, scale = 1) {
    if (['sun', 'moon', 'wave'].includes(id)) {
      start(c, x, y, scale);
      const { circle: o, poly: p, dot: d } = brush(c);
      glow(c, brass, 18, 0.45);
      p(ink, 0, -17, 17, 0, 0, 17, -17, 0);
      p(bronze, 0, -16, 16, 0, 0, 16, -16, 0);
      o(lemon, 0, 0, 14);
      o(copper, 0, 0, 13);
      o(brass, 0, 0, 12);
      GuardianArt.icon(c, id, 0, 0, 0.7);
      for (const a of [-1, 1]) {
        d(cream, a * 14 - 1, -1, 3, 3);
        d(cream, -1, a * 14 - 1, 3, 3);
      }
      c.restore();
      return;
    }
    if (!Object.hasOwn(relics, id)) return;
    start(c, x, y, scale);
    const color = id === 'lamp' || id === 'jade' ? turq : gold;
    glow(c, color, 21, 0.26 + 0.08 * cos(t * 3));
    stamp(c, id, 36, 36, relics[id]);
    if (sin(t * 4) > 0.55) {
      const { dot: d } = brush(c);
      d(white, -11, -8, 5);
      d(white, -9, -10, 1, 5);
    }
    c.restore();
  }
  globalThis.RelicArt = { vault, eel, item };
})();
