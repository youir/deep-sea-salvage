// 热泉和冰渊秘宫。沿用守墓巨章的像素笔刷，岩壁、甲壳和头冠分别离屏缓存。
(() => {
  'use strict';
  const { PI, sin, cos, min, max, round, floor, abs, sqrt, hypot } = Math;
  const TAU = PI * 2,
    W = 320,
    H = 136;
  const ink = '#060e29',
    dark = '#101f3b',
    gold = '#ffc951',
    sun = '#fff6aa',
    white = '#ffffef';
  const bronze = '#91452e',
    amber = '#e57b29',
    mint = '#67ffe2';
  const cap = (n) => max(0, min(1, n));
  function ease(x) {
    const n = cap(x);
    return n * n * (3 - 2 * n);
  }
  const cache = new Map();
  function buffer(w, h) {
    const canvas =
      typeof document !== 'undefined'
        ? document.createElement('canvas')
        : typeof OffscreenCanvas !== 'undefined'
          ? new OffscreenCanvas(w, h)
          : null;
    if (canvas) {
      canvas.width = w;
      canvas.height = h;
    }
    return canvas;
  }
  function stamp(c, id, w, h, paint, x = 0, y = 0) {
    let img = cache.get(id);
    if (!img) {
      img = buffer(w, h);
      if (!img) {
        c.save();
        c.translate(x, y);
        paint(c);
        c.restore();
        return;
      }
      paint(img.getContext('2d'));
      cache.set(id, img);
    }
    c.drawImage(img, x, y);
  }
  // 整像素线和扫描线填充，不依赖外部图像、字体或滤镜。
  const spans = Array.from({ length: H }, () => []);
  function brush(c) {
    function d(col, x, y, w = 1, h = 1) {
      c.fillStyle = col;
      c.fillRect(round(x), round(y), w, h);
    }
    function l(col, x, y, ...p) {
      c.fillStyle = col;
      for (let i = 0; i < p.length; i += 2) {
        const dx = p[i] - x,
          dy = p[i + 1] - y,
          n = max(1, abs(dx), abs(dy));
        for (let j = 0; j <= n; j++) c.fillRect(round(x + (dx * j) / n), round(y + (dy * j) / n), 1, 1);
        x = p[i];
        y = p[i + 1];
      }
    }
    function o(col, x, y, r, h = r) {
      const a = round(x),
        b = round(y);
      c.fillStyle = col;
      for (let j = -h; j <= h; j++) {
        const k = floor((r + 0.34) * sqrt(1 - (j * j) / ((h + 0.34) * (h + 0.34))));
        c.fillRect(a - k, b + j, 2 * k + 1, 1);
      }
    }
    function p(col, ...pts) {
      // 每条边只访问它穿过的行。弯曲的钳尖可能在一行里出现不止一次。
      let hi = -Infinity,
        lo = Infinity;
      for (let i = 1; i < pts.length; i += 2) {
        hi = max(hi, pts[i]);
        lo = min(lo, pts[i]);
      }
      lo = Math.ceil(lo);
      for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
        const v = pts[i + 1],
          w = pts[j + 1];
        if (v === w) continue;
        const stop = max(v, w);
        for (let y = Math.ceil(min(v, w)); y < stop; y++) {
          const xs = spans[y - lo] || (spans[y - lo] = []);
          const x = round(pts[i] + ((pts[j] - pts[i]) * (y - v)) / (w - v));
          let k = xs.length;
          while (k > 0 && xs[k - 1] > x) {
            xs[k] = xs[k - 1];
            k--;
          }
          xs[k] = x;
        }
      }
      c.fillStyle = col;
      for (let y = lo; y < hi; y++) {
        const xs = spans[y - lo];
        for (let i = 0; i < xs.length; i += 2) if (xs[i + 1] > xs[i]) c.fillRect(xs[i], y, xs[i + 1] - xs[i], 1);
        xs.length = 0;
      }
    }
    return { d, l, p, o };
  }
  function halo(c, x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col + '00');
    const alpha = c.globalAlpha;
    c.globalAlpha *= a;
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.globalAlpha = alpha;
  }
  function pin(b, x, y, col, r = 2) {
    b.d(col, x - r, y, 2 * r + 1);
    b.d(col, x, y - r, 1, 2 * r + 1);
    b.d(white, x, y);
  }

  const black = '#140e27',
    soot = '#37192a',
    basalt = '#542131',
    ember = '#ab3030',
    red = '#ec4c26',
    fire = '#ff852a';
  const sea = '#102e69',
    blue = '#235ab6',
    frost = '#40cce7',
    snow = '#baffff',
    lilac = '#b69bff';
  function pair(c, fn) {
    c.save();
    fn(1);
    c.scale(-1, 1);
    fn(-1);
    c.restore();
  }
  function crystal(b, x, y, w, h, col, edge) {
    const { p, l, d } = b;
    p(ink, x, y - h - 2, x + w + 2, y, x, y + h + 2, x - w - 2, y);
    p(col, x, y - h, x + w, y, x, y + h, x - w, y);
    p(edge, x, y - h, x, y + 2, x - w, y);
    p('#ffffff60', x, y + 1, x + w, y, x, y + h);
    l(white, x - w + 1, y - 1, x, y - h + 1, x + 2, y - h + 4);
    d(white, x - 2, y - 2, 3, 2);
  }
  // 远景共用沉城的同心环，冰渊有裂开的冰盖，热泉带熔岩烟囱。
  function chamber(c, ice) {
    const { d, l, o, p } = brush(c);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, ice ? '#0c6193' : '#14304a');
    g.addColorStop(0.53, ice ? '#0c3263' : '#321f37');
    g.addColorStop(1, ice ? '#0a1137' : '#a13a26');
    d(g, 0, 0, W, H);
    if (ice) {
      halo(c, 161, -4, 130, frost, 0.56);
      for (let i = 0; i < 13; i++) {
        const x = i * 31;
        p(i % 2 ? '#77cfff1a' : '#bbffff14', x, 0, x + 6, 0, x - 34, 128, x - 62, 128);
        p('#0b4371', x - 17, 0, x + 18, 0, x + 12, 6, x + 4, 11, x, 7, x - 10, 8);
        l('#4caac1', x - 8, 6, x - 2, 5, x + 4, 9, x + 11, 5);
      }
    } else {
      for (let i = 0; i < 15; i++) {
        const x = i * 23,
          y = 45 + round(27 * sin(i * 19));
        p('#191930', x - 18, 116, x - 9, y + 23, x - 5, y, x + 3, y + 3, x + 8, y + 30, x + 22, 117);
        l('#633448', x - 8, y + 20, x - 5, y, x + 3, y + 3);
        halo(c, x, y + 4, 23, red, 0.4);
        d(fire, x - 5, y + 1, 9);
        d(gold, x - 4, y + 1, 4);
      }
    }
    o(ink, 160, 70, 72);
    o(ice ? '#2e7095' : '#82302b', 160, 70, 70);
    o(ice ? '#113863' : black, 160, 70, 67);
    o(ice ? '#2f91ac' : '#97362c', 160, 70, 63);
    o(ink, 160, 70, 61);
    halo(c, 160, 65, 70, ice ? blue : ember, 0.62);
    for (let i = 0; i < 42; i++) {
      const a = (i * TAU) / 42;
      l(ink, 160 + 63 * cos(a), 70 + 63 * sin(a), 160 + 71 * cos(a), 70 + 71 * sin(a));
      if (i % 2) d(ice ? mint : gold, 159 + 66 * cos(a + 0.076), 69 + 66 * sin(a + 0.076), 2, 2);
    }
    c.save();
    c.translate(160, 0);
    pair(c, (side) => {
      for (const x of [86, 136]) {
        const y = 18 + (side === 1 ? 8 : -3) + (x === 86 ? 0 : 18);
        d(ink, x - 9, y, 18, 118 - y);
        for (let v = y; v < 109; v += 16) {
          d(ice ? '#12395b' : '#282238', x - 8, v, 16, 15);
          d(ice ? '#215a76' : '#4a2937', x - 7, v, 6, 15);
          d(ice ? '#3489a3' : '#5d3338', x - 7, v, 2, 13);
          d(ink, x + 2, v, 2, 15);
          l(ice ? '#3885a2' : '#6b3a40', x - 5, v + 1, x + 3, v + 1);
        }
        d(ink, x - 12, y - 4, 24, 9);
        d(ice ? '#2e7892' : '#66323a', x - 11, y - 3, 22, 4);
        d(ice ? '#59c3da' : '#b85332', x - 10, y - 3, 20);
        for (let j = -9; j < 11; j += 5) d(ink, x + j, y, 2, 3);
        if (ice) {
          p('#4889bb', x - 11, y - 4, x - 3, y - 9, x + 8, y - 7, x + 12, y - 4, x + 3, y - 3);
          l('#85dce2', x - 9, y - 5, x - 3, y - 9, x + 6, y - 7);
        } else {
          halo(c, x, y - 5, 20, fire, 0.72);
          d(gold, x - 5, y - 6, 10, 2);
        }
      }
      for (let i = 0; i < 10; i++) {
        const x = 7 + 16 * i,
          y = 120 - round(i * i * 0.45) + round(8 * sin(i * 4 + side));
        if (ice) {
          const top = round(14 + 14 * cos(i + side) + max(0, i - 7) * 20);
          p('#194477', x - 14, 130, x - 9, y + 3, x + 8, y - top, x + 11, 130);
          p('#407fa7', x - 11, 129, x - 7, y + 1, x + 8, y - top, x, 123);
          l('#7fd2e7', x - 8, y + 1, x + 8, y - top, x + 9, y);
        } else {
          p('#15142a', x - 12, 136, x - 9, y, x + 4, y - 12, x + 13, 129, x + 20, 136);
          l('#81262a', x - 10, y, x + 4, y - 12, x + 6, y);
          l(fire, x - 7, y + 2, x - 2, y + 7, x - 6, y + 15);
        }
      }
    });
    c.restore();
    for (let j = 0; j < 10; j++) {
      const x = j * 32,
        v = 126 + round(4 * sin(j * 19));
      p(ice ? dark : black, x - 9, H, x, v, x + 20, v - 2, x + 42, H);
      l(ice ? '#376d98' : ember, x - 8, H, x, v, x + 19, v - 2);
      l(ice ? '#63c4cc' : fire, x, v, x + 9, v - 1);
    }
  }
  function currents(c, t, ice, seed) {
    const b = brush(c),
      { d, o, l } = b;
    for (let i = 0; i < 55; i++) {
      const u = (i * 0.38197 + t * (0.073 + (i % 4) * 0.024)) % 1;
      const x = ((seed % 41) + i * 71 + 5 * sin(t * 2 + i)) % 320,
        y = ice ? u * 136 : 135 - u * 127;
      if (ice) {
        if (i % 12 === 0) pin(b, x, y, snow, 2);
        else l(i % 3 ? '#7ee6ff9c' : '#d4ffffb0', x, y, x - 1, y + 2);
      } else {
        if (i % 6 === 0) {
          o('#f58b56bb', x, y, 2);
          o('#261835cc', x, y, 1);
          d('#fffca3', x - 1, y - 1);
        } else d(i % 2 ? fire : gold, x, y, 1 + (i % 2), 2);
      }
    }
    if (!ice) for (const x of [23, 74, 246, 297]) halo(c, x, 115, 39, red, 0.25 + 0.16 * cos(x + t * 4));
  }
  function carapace(c, variant) {
    c.save();
    c.translate(75, 0);
    const b = brush(c),
      { p, d, o, l } = b;
    o(ink, 0, 72, 64, 32);
    o(soot, 0, 72, 60, 29);
    o(black, 0, 78, 46, 20);
    pair(c, () => {
      // 肩甲与火山岩尖刺。
      p(ink, 0, 31, 16, 29, 25, 13, 35, 33, 51, 24, 51, 43, 70, 37, 63, 54, 73, 54, 64, 72, 52, 91, 26, 102, 0, 104);
      p(soot, 0, 35, 17, 33, 25, 19, 33, 37, 49, 28, 48, 47, 66, 41, 60, 55, 70, 56, 62, 70, 46, 90, 22, 100, 0, 101);
      p(ember, 13, 40, 25, 22, 29, 38, 42, 38, 49, 30, 48, 43, 65, 42, 57, 56, 24, 60);
      p(red, 20, 35, 25, 22, 28, 35, 34, 42, 44, 36, 46, 33, 47, 46, 63, 43, 57, 49, 42, 54);
      l(fire, 19, 34, 25, 22, 25, 30, 31, 38);
      l(gold, 20, 31, 25, 21, 27, 28);
      l(fire, 36, 37, 48, 30, 47, 43);
      l(sun, 50, 45, 64, 42, 57, 54);
      p(black, 6, 61, 23, 43, 33, 40, 44, 47, 61, 48, 54, 58, 67, 57, 59, 72, 49, 83, 30, 89, 17, 96, 0, 88);
      p(basalt, 15, 61, 33, 42, 42, 48, 58, 49, 50, 60, 64, 59, 56, 72, 47, 80, 32, 87, 16, 84);
      p(ember, 26, 57, 33, 43, 39, 49, 57, 49, 47, 61, 30, 71);
      l(fire, 30, 52, 36, 48, 46, 54, 55, 50);
      p(red, 40, 69, 48, 63, 62, 60, 57, 67, 52, 75, 37, 82);
      l(gold, 41, 69, 49, 63, 62, 60);
      d(sun, 44, 70, 3);
      d(gold, 48, 69, 2);
      d(sun, 51, 68);
      // 沿甲缝分流的熔岩。
      l(orangeFlare, 48, 46, 40, 41, 43, 35, 38, 38, 35, 35);
      l(gold, 47, 46, 39, 41, 41, 36);
      l(red, 57, 79, 49, 83, 48, 89, 38, 88, 33, 96, 19, 99);
      l(fire, 54, 81, 48, 84, 46, 88, 39, 87, 32, 94, 24, 95);
      // 抬高眼窝，交叠的眉骨在眼睛上方留出锋利斜线。
      p(ink, 5, 62, 21, 53, 44, 54, 48, 62, 38, 74, 17, 78, 7, 72);
      p(ink, 5, 53, 36, 34, 44, 31, 41, 45, 35, 51, 15, 62);
      p(ember, 6, 52, 36, 36, 42, 34, 34, 47, 13, 60);
      p(red, 6, 51, 32, 39, 41, 34, 33, 44, 15, 54);
      l(sun, 9, 50, 21, 46, 41, 34, 35, 42);
      l(orangeFlare, 16, 57, 30, 50, 34, 46);
      p(black, 3, 74, 18, 76, 36, 72, 32, 87, 18, 94, 5, 87);
      p(ember, 7, 75, 22, 78, 34, 73, 30, 83, 16, 91, 9, 85);
      l(fire, 10, 76, 22, 79, 33, 74, 24, 82);
      p(gold, 15, 79, 20, 81, 22, 91, 13, 101, 16, 91, 11, 85);
      p(sun, 14, 80, 18, 83, 18, 92, 14, 97, 15, 89, 12, 85);
      l(ink, 22, 83, 25, 88, 20, 97);
    });
    // 熔火王冠的中心由一块黑曜石包住。
    const peak = variant === 1 ? 7 : 13;
    p(ink, 0, peak, -22, 38, -9, 64, 0, 75, 9, 64, 22, 38);
    p(ember, 0, peak + 4, -19, 38, -8, 62, 0, 72, 8, 62, 19, 38);
    p(red, 0, peak + 4, -18, 38, 0, 51, 17, 38);
    crystal(b, 0, 39, 13, 17, fire, gold);
    crystal(b, 0, 38, 7, 10, ember, red);
    d(sun, -1, 34, 3, 8);
    d(white, 0, 36, 1, 4);
    l(gold, -8, 57, 0, 65, 8, 57);
    p(ink, -13, 75, 0, 70, 13, 75, 6, 91, -6, 91);
    p(ember, -11, 76, 0, 72, 11, 76, 5, 83, -4, 83);
    l(gold, -11, 76, -1, 78, 9, 75);
    for (let x = -6; x < 8; x += 3) d(bronze, x, 81, 2, 6);
    c.restore();
  }
  const orangeFlare = '#ff6926';
  function pincer(c, open) {
    c.save();
    c.translate(48, 47);
    const { p, l, d, o } = brush(c);
    // 带缺口的钩状螯掌，钳口留空，内指独立闭合。
    p(
      ink,
      -44,
      -6,
      -42,
      -20,
      -34,
      -30,
      -20,
      -37,
      8,
      -35,
      20,
      -25,
      30,
      -27,
      29,
      -18,
      39,
      -13,
      35,
      -6,
      40,
      0,
      32,
      18,
      21,
      27,
      4,
      31,
      -14,
      21,
      -9,
      4,
      -11,
      -6,
      -19,
      -12,
      -25,
      -10,
      -29,
      -15,
      -36,
      -12,
    );
    p(
      soot,
      -42,
      -11,
      -39,
      -21,
      -33,
      -28,
      -20,
      -34,
      7,
      -33,
      19,
      -22,
      27,
      -24,
      26,
      -16,
      36,
      -11,
      32,
      -5,
      37,
      0,
      30,
      15,
      20,
      24,
      5,
      28,
      -11,
      20,
      -6,
      4,
      -9,
      -8,
      -19,
      -15,
      -24,
      -12,
      -28,
      -18,
      -37,
      -14,
    );
    p(
      ember,
      -39,
      -15,
      -35,
      -25,
      -20,
      -33,
      5,
      -32,
      21,
      -19,
      33,
      -10,
      28,
      -6,
      33,
      1,
      24,
      14,
      13,
      23,
      -6,
      19,
      -3,
      4,
      -8,
      -10,
      -20,
      -18,
      -32,
      -19,
    );
    p(red, -35, -19, -28, -29, -14, -33, 4, -30, 19, -20, 27, -5, 22, 6, 11, 14, 1, 12, -4, -8, -12, -17, -23, -21);
    p(fire, -36, -19, -30, -27, -16, -32, 2, -29, 16, -19, 22, -10, 8, -15, -5, -23, -21, -24);
    p('#ffbf49', -35, -21, -28, -27, -13, -31, 3, -28, 12, -22, 1, -23, -12, -27, -27, -24);
    l(sun, -36, -21, -29, -28, -17, -33, 3, -30, 13, -23);
    l(gold, -36, -15, -27, -19, -24, -14, -18, -17, -11, -12, -9, -7);
    l(orangeFlare, -3, -4, -8, -12, -17, -19, -28, -21);
    d(sun, -34, -16, 3);
    d(gold, -31, -24, 2);
    d(white, -26, -26, 2);
    for (let i = 0; i < 3; i++) {
      const x = 4 + i * 6,
        y = -17 + i * 3;
      l(ember, x, y, x + 4, y + 5, x + 3, y + 12);
      l(orangeFlare, x + 1, y, x + 5, y + 5, x + 4, y + 10);
    }
    l(gold, 30, -12, 25, -7, 27, -2, 20, 1, 21, 8, 10, 14);
    d(sun, 22, -2, 2, 2);
    d(gold, 18, 2, 2);
    d(sun, 24, -7, 2);
    const tip = open ? 9 : -6;
    p(ink, 4, 3, -9, -1, -15, 3, -20, 0, -26, 6, -33, tip + 1, -43, tip, -37, tip + 10, -26, tip + 16, -11, 22, 4, 20);
    p(ember, 3, 5, -9, 2, -15, 6, -20, 3, -24, 9, -34, tip + 4, -40, tip + 2, -34, tip + 10, -26, tip + 14, -10, 20, 3, 18);
    p(red, 1, 6, -9, 4, -18, 8, -27, 9, -34, tip + 5, -29, tip + 10, -10, 16, 0, 15);
    p(fire, -8, 3, -15, 7, -20, 4, -25, 10, -34, tip + 5, -22, 13, -10, 10);
    l(gold, -37, tip + 4, -26, 10, -20, 4, -16, 8, -9, 3);
    l(sun, -27, 10, -20, 5, -17, 8);
    o(ink, 8, 15, 9);
    o(ember, 8, 15, 7);
    o(fire, 8, 15, 5);
    o(soot, 8, 15, 4);
    o(gold, 8, 15, 2);
    d(sun, 6, 13, 2, 2);
    c.restore();
  }
  function crab(c, t, variant, alert, strike, health) {
    const b = brush(c),
      { l, p, d, o } = b;
    pair(c, (side) => {
      // 四对步足沿落点交错屈伸。
      for (let i = 3; i >= 0; i--) {
        const x = 56 + i * 14,
          y = 87 - i * 4 + round(2 * sin(t * 2.6 + side + i)),
          tip = x + 14 + i * 7;
        const foot = 125 - i * 4 - round(5 * max(0, sin(t * 3 + i * 2 + side * 0.5)));
        p(ink, 29, 79, x, y - 8, x + 13, y - 5, tip, foot + 4, tip - 10, foot - 4, x, y + 10, 34, 98);
        p(soot, 32, 81, x, y - 6, x + 11, y - 3, tip - 2, foot, tip - 7, foot - 5, x - 1, y + 7, 36, 95);
        p(ember, 32, 81, x, y - 5, x + 10, y - 3, x - 3, y + 2, 36, 89);
        p(red, x + 2, y + 3, x + 10, y, tip - 4, foot - 5, x + 11, y + 13);
        l(fire, x + 11, y + 1, tip - 5, foot - 10, tip - 3, foot - 4);
        l(amber, x + 6, y + 7, x + 12, y + 13, tip - 11, foot - 7);
        o(ink, x, y, 7);
        o(ember, x, y, 5);
        o(gold, x, y, 3);
        o(soot, x, y, 2);
        d(white, x - 1, y - 2, 2);
        l(gold, x - 13, y - 2, x - 5, y - 4);
      }
      const raised = alert ? 6 + round(2 * cos(t * 8)) : 0;
      const px = 112 - round(16 * strike) + round(2 * sin(t + side)),
        py = 50 - raised + round(4 * sin(t * 2 + side) + strike * 21);
      p(ink, 38, 72, 87, 69, px - 5, py + 5, px + 16, py + 22, 96, 94, 76, 97, 48, 87);
      p(ember, 46, 73, 87, 72, px - 5, py + 10, px + 12, py + 21, 94, 92, 76, 94, 51, 85);
      p(red, 49, 73, 88, 72, px - 3, py + 10, px + 3, py + 17, 88, 82, 53, 79);
      l(gold, 54, 76, 87, 74, px - 5, py + 12);
      l(soot, 81, 77, 84, 87, 94, 90);
      o(ink, 93, 81, 11);
      o(soot, 93, 81, 9);
      o(red, 93, 81, 7);
      o(fire, 93, 81, 5);
      o(gold, 93, 81, 3);
      if (alert) halo(c, px - 18, py, 40, red, 0.82);
      const open = strike < 0.22 && (alert || sin(t * 2.7 + side) > 0.25);
      stamp(c, 'pincer' + open, 96, 94, (ctx) => pincer(ctx, open), px - 48, py - 47);
      halo(c, px + 8, py + 15, 17, fire, 0.38 + 0.12 * sin(4 * t));
    });
    stamp(c, 'shell' + variant, 150, 111, (ctx) => carapace(ctx, variant), -75, 0);
    const col = alert ? '#ff2727' : gold;
    halo(c, 0, 39, 29, col, 0.34 + 0.16 * cos(t * 5));
    pair(c, () => {
      p(ember, 8, 65, 17, 59, 39, 54, 42, 59, 31, 71, 16, 74);
      p(col, 9, 65, 20, 59, 39, 55, 35, 64, 26, 69, 15, 71);
      p(alert ? '#ff9886' : sun, 12, 65, 23, 60, 35, 57, 31, 64, 22, 68, 16, 69);
      p(ink, 21, 59, 25, 62, 23, 69, 20, 69, 18, 62);
      d(white, 21, 61, 2, 2);
      l(white, 12, 63, 20, 59, 32, 57);
      halo(c, 23, 63, 20, col, alert ? 0.62 : 0.27);
      if (alert) {
        d('#ff5e477c', 16, 63, 40);
        d('#ffc774', 36, 63, 9);
      }
      if (health < 0.56) l(ink, 18, 39, 24, 41, 25, 34, 34, 37, 32, 31);
      if (health < 0.32) l(sun, 30, 75, 40, 82, 45, 77, 51, 79);
    });
  }
  // 冰鳐的翼根、翼中段、翼尖以不同相位起伏。腹缘带动透明翼膜，冰脉依附翼膜移动。
  function wing(c, t, dir, warn, attack, variant) {
    const b = brush(c),
      { p, l, o, d } = b;
    const up = warn ? 10 : 0;
    const tip = round(23 + 13 * sin(t * 2.6 - 0.9 + dir * 0.17) - up + attack * 47);
    const mid = round(36 + 6 * sin(t * 2.6 - 0.3) + attack * 19 - up * 0.4);
    const edge = round(75 + 5 * sin(t * 2.6 + 0.5) + attack * 9);
    const spark = variant === 1 ? lilac : mint;
    p(
      '#061a3cbf',
      14,
      48,
      48,
      39,
      83,
      mid - 5,
      118,
      mid - 7,
      151,
      tip - 3,
      145,
      tip + 12,
      128,
      tip + 26,
      105,
      edge - 7,
      86,
      edge + 3,
      56,
      edge + 10,
      21,
      96,
    );
    p(
      '#3769cb99',
      16,
      48,
      51,
      40,
      81,
      mid - 3,
      121,
      mid - 5,
      147,
      tip,
      141,
      tip + 12,
      127,
      tip + 24,
      102,
      edge - 7,
      81,
      edge + 4,
      40,
      85,
      19,
      95,
    );
    p('#28bfd58c', 21, 48, 54, 41, 82, mid - 2, 120, mid - 5, 147, tip, 127, tip + 21, 89, edge - 12, 66, edge - 4, 35, 84);
    // 细长的折面与薄冰下的暗纹。
    p('#aaffff50', 37, 56, 83, mid - 3, 116, mid - 4, 96, mid + 9, 66, 63);
    p('#26338fac', 36, 83, 56, 51, 83, mid + 3, 62, 65, 88, edge, 52, 82);
    p('#50d4ff66', 53, 81, 79, mid + 12, 89, edge - 3, 65, edge - 1);
    p('#39e7ff6b', 80, mid + 8, 121, mid, 100, edge - 9);
    p('#81fff65f', 106, mid + 4, 146, tip + 1, 128, tip + 18);
    p('#c4ffffb3', 26, 47, 53, 39, 83, mid - 4, 113, mid - 5, 148, tip - 1, 122, mid + 1, 85, mid + 3, 59, 47, 35, 54);
    p('#ffffff7f', 84, mid - 3, 116, mid - 5, 101, mid - 1, 80, mid + 1);
    l(snow, 36, 44, 56, 39, 84, mid - 5, 113, mid - 6, 149, tip - 2, 138, tip + 8);
    l(frost, 31, 52, 58, 46, 83, mid + 1, 113, mid - 1, 140, tip + 3);
    l('#95bbff', 20, 94, 37, 87, 57, edge + 8, 82, edge + 4, 104, edge - 6, 128, tip + 24, 143, tip + 10);
    l('#4defff', 23, 90, 41, 83, 66, edge + 3, 90, edge - 5, 118, tip + 21, 132, tip + 12);
    for (let i = 0; i < 6; i++) {
      const x = 52 + i * 14,
        y = round(mid + 3 + ((tip - mid) * max(0, i - 3)) / 3);
      const v = round(edge + 9 - 4 * i);
      l('#85ebff9f', 28 + i * 6, 74 + (i % 2) * 4, x - 9, y + 14, x, y);
      l('#a9beff88', x - 9, y + 14, x + 5, min(v, y + 25));
      const u = round(x - 8 + sin(t * 2 + i)),
        w = round(y + 11);
      o('#64d6ffe0', u, w, (i % 2) + 1);
      d(white, u, w);
      if (i < 4) d(spark, u - 2, w + 5, 2);
    }
    // 半透明的眼斑和细小星点会随双翼移动。
    const q = mid + 17;
    p('#123264aa', 69, q, 87, q - 11, 110, q - 7, 94, q + 5, 75, q + 8);
    l(spark, 70, q, 87, q - 11, 110, q - 7, 94, q + 5, 75, q + 8, 70, q);
    p(blue, 76, q, 87, q - 8, 102, q - 6, 91, q + 3, 80, q + 4);
    crystal(b, 87, q - 2, 5, 6, frost, spark);
    halo(c, 87, q, 14, frost, 0.48);
    for (let i = 0; i < 5; i++) {
      const x = 50 + 14 * i,
        y = round(mid + 2 + 5 * sin(t * 0.91 + dir * i));
      if (sin(i + t * 2) > 0.65) pin(b, x, y, snow);
    }
  }
  function iceHead(c, variant) {
    c.save();
    c.translate(60, 0);
    const b = brush(c),
      { p, l, d, o } = b;
    p(ink, 0, 19, 27, 32, 45, 51, 43, 79, 25, 92, 0, 105, -25, 92, -43, 79, -45, 51, -27, 32);
    p(sea, 0, 23, 27, 36, 41, 54, 40, 78, 22, 92, 0, 102, -22, 92, -40, 78, -41, 54, -27, 36);
    p(blue, 0, 25, 30, 40, 43, 62, 29, 74, 1, 83, -29, 74, -43, 62, -30, 40);
    p('#40b6dc', 0, 28, 19, 36, 29, 56, 0, 78, -29, 56, -19, 36);
    p('#227cae', 0, 39, 19, 53, 9, 70, 0, 76, -9, 70, -19, 53);
    pair(c, () => {
      p('#17356b', 2, 35, 12, 19, 15, 33, 25, 23, 27, 40, 40, 50, 54, 52, 42, 65, 31, 67, 20, 57);
      p('#33a1cf', 4, 34, 12, 22, 15, 37, 24, 26, 25, 44, 39, 52, 51, 53, 42, 61, 32, 63, 17, 52);
      p('#91faff', 4, 34, 12, 22, 9, 35, 20, 46, 14, 33, 25, 25, 21, 39, 35, 54);
      l(white, 4, 33, 12, 21, 14, 35, 25, 25, 25, 43);
      l(frost, 10, 43, 23, 55, 43, 59, 51, 54);
      p(ink, 7, 66, 22, 55, 36, 55, 43, 63, 36, 75, 18, 79, 8, 76);
      p('#1a5592', 0, 89, 12, 79, 21, 80, 41, 70, 30, 87, 10, 99, 0, 102);
      p(frost, 0, 85, 12, 79, 27, 77, 18, 91, 0, 100);
      p(snow, 0, 90, 12, 84, 21, 82, 14, 92, 0, 99);
      for (let i = 0; i < 3; i++) {
        const x = 9 + 4 * i,
          y = 91 - 4 * i;
        l(blue, x - 4, y, x + 2, y - 1, x + 6, y - 4);
      }
      // 两枚向前突出的头鳍围出鳐口。
      p(ink, 30, 76, 45, 68, 49, 83, 43, 99, 30, 109, 20, 111, 15, 106, 25, 96, 26, 83);
      p(blue, 32, 77, 44, 71, 47, 83, 41, 98, 28, 108, 19, 109, 27, 98, 28, 86);
      p(frost, 42, 74, 44, 84, 39, 96, 26, 106, 20, 108, 31, 94, 35, 83);
      p(snow, 43, 76, 43, 84, 37, 96, 23, 106, 35, 91);
      l(white, 45, 77, 45, 87, 41, 96, 29, 106, 21, 109);
      l(lilac, 31, 81, 30, 93, 24, 101);
      l(snow, 10, 57, 16, 46, 22, 52, 37, 54);
      d(mint, 15, 40, 2, 2);
      d(snow, 27, 49, 3);
      d(mint, 33, 51, 2);
    });
    p(ink, -18, 78, -9, 74, 0, 75, 9, 74, 18, 78, 10, 85, 0, 88, -10, 85);
    l(mint, -17, 77, -8, 74, 0, 75, 8, 74, 17, 77);
    l(lilac, -10, 83, 0, 85, 10, 83);
    crystal(b, 0, 43, 11, 16, variant === 1 ? lilac : frost, snow);
    crystal(b, 0, 44, 6, 10, sea, blue);
    d(white, -1, 40, 3, 7);
    d(mint, -2, 45, 5, 2);
    d(white, -1, 62, 3, 3);
    c.restore();
  }
  function manta(c, t, variant, alert, strike, health) {
    const { p, l, o, d } = brush(c);
    // 鞭尾向远处回旋，翼尖运动滞后于躯干。
    let previous = [0, 36];
    for (let i = 1; i <= 22; i++) {
      const f = i / 22,
        x = round(88 * f * f + 4 * sin(t * 2 + f * 9)),
        y = round(36 - 28 * sin(f * PI * 0.78) + 2 * cos(t * 2 + f * 6));
      const w = round(4 * (1 - f));
      for (let j = -w; j <= w; j++) l(j === 0 ? mint : blue, previous[0], previous[1] + j, x, y + j);
      previous = [x, y];
    }
    pair(c, (side) => wing(c, t, side, alert, strike, variant));
    stamp(c, 'ice-' + variant, 120, 114, (ctx) => iceHead(ctx, variant), -60, 0);
    const col = alert ? '#ff4b8b' : mint;
    halo(c, 0, 43, 28, col, 0.32 + 0.14 * cos(t * 5));
    pair(c, () => {
      p(alert ? '#a82768' : blue, 11, 69, 21, 58, 34, 57, 40, 63, 35, 72, 19, 76);
      p(col, 13, 69, 22, 61, 32, 59, 38, 62, 31, 70, 22, 73);
      p(white, 18, 68, 23, 62, 33, 60, 29, 67, 23, 69);
      o(ink, 25, 66, 3, 5);
      d(white, 24, 63, 2, 2);
      l(white, 12, 68, 22, 60, 34, 58);
      halo(c, 25, 66, 22, col, alert ? 0.68 : 0.26);
      if (alert) {
        d('#ff568ba3', 27, 65, 31);
        d('#ffd1fb', 37, 65, 11);
      }
      if (health < 0.55) l(ink, 12, 29, 17, 37, 15, 42, 23, 48);
      if (health < 0.33) l(white, 30, 51, 35, 47, 42, 48, 48, 40);
    });
  }
  function prize(c, t, age, seal, ice) {
    const f = ease((age - 0.23) / 0.77);
    if (!f) return;
    const b = brush(c),
      { o, p, d } = b;
    const color = ice ? mint : gold;
    c.save();
    c.globalAlpha = f;
    c.translate(160, round(111 - 46 * f + 3 * sin(t * 3)));
    halo(c, 0, 0, 78, color, 0.76);
    for (let i = 0; i < 14; i++) {
      const a = (TAU * i) / 14 + t * 0.23,
        r = 75 + 14 * cos(i * 4);
      p(ice ? '#99faff36' : '#ffe15c42', 0, 0, r * cos(a), r * sin(a), r * cos(a + 0.19), r * sin(a + 0.19));
      pin(b, round(42 * cos(a)), round(42 * sin(a)), color, 1 + round(2 * abs(cos(i * 2 + t * 3))));
    }
    o(ink, 0, 0, 30);
    o(bronze, 0, 0, 28);
    o(gold, 0, -1, 27);
    o(amber, 0, 0, 25);
    o(ink, 0, 0, 22);
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12;
      o(sun, round(24 * cos(a)), round(24 * sin(a)), 1);
    }
    if (globalThis.GuardianArt && ['sun', 'moon', 'wave'].includes(seal)) {
      globalThis.GuardianArt.icon(c, seal, 0, 0, 1.17);
    } else {
      crystal(b, 0, 0, 12, 18, ice ? blue : fire, color);
      d(white, -1, -6, 3, 12);
    }
    c.restore();
  }
  function scene(c, t, { biome, hp = 1, max: limit = 1, warning = false, hit = 99, fury = 99, seed = 1, seal }) {
    const ice = biome === 'ice',
      variant = (seed >>> 0) % 3,
      dead = hp <= 0;
    const sink = dead ? ease(hit / 0.69) : 0,
      hurt = cap(1 - hit / 0.34),
      strike = dead ? 0 : cap(1 - fury / 0.5);
    const alert = !dead && (warning || strike > 0),
      health = cap(hp / max(1, limit));
    const b = brush(c),
      { d, l, p, o } = b;
    stamp(c, biome, W, H, (ctx) => chamber(ctx, ice));
    currents(c, t, ice, seed);
    if (alert) {
      halo(c, 160, 53, 104, '#ff264a', 0.45 + 0.16 * sin(t * 8));
      for (let i = 0; i < 14; i++) {
        const a = (TAU * i) / 14 + t * 0.23;
        l('#ff7b81bc', 160 + 64 * cos(a), 67 + 64 * sin(a), 160 + 76 * cos(a + 0.13), 67 + 76 * sin(a + 0.13));
      }
    }
    if (sink < 1) {
      c.save();
      const shake = (hurt * 5 + strike * 5) * sin(t * 66);
      const drift = ice ? sin(t * 2.6) * 5 : sin(t * 2.2) * 1.9;
      c.translate(160 + round(shake), round(drift + strike * 9 - hurt * 5 + sink * (ice ? -119 : 107)));
      c.globalAlpha = 1 - sink;
      if (ice) manta(c, t, variant, alert, strike, health);
      else crab(c, t, variant, alert, strike, health);
      if (hurt > 0) {
        halo(c, 0, 51, 64, white, hurt * 0.64);
        for (let i = 0; i < 15; i++) {
          const a = (i * TAU) / 15 + 0.26,
            r = 14 + 47 * (1 - hurt);
          pin(b, round(cos(a) * r), round(49 + sin(a) * r), ice ? snow : gold, 1 + round(hurt * 2));
        }
      }
      c.restore();
    }
    if (strike > 0) {
      c.save();
      c.globalAlpha = strike;
      for (let i = 0; i < 10; i++) {
        const x = 18 + 31 * i,
          y = round(72 + 16 * sin(i * 6 + fury * 12));
        if (ice) {
          p('#7dcfffbd', x - 6, y, x + 10, y + 7, x - 2, 132);
          l(snow, x - 6, y, x - 2, 132, x + 2, y + 15);
        } else {
          l(fire, x, y, x - 17, y + 24, x - 4, y + 20, x + 13, 134);
          l(sun, x + 1, y, x - 15, y + 23, x - 3, y + 19, x + 14, 134);
        }
      }
      halo(c, 160, 136, 132, ice ? frost : red, 0.72);
      c.restore();
    }
    if (dead) prize(c, t, hit, seal, ice);
  }
  let frame;
  function draw(c, t = 0, opts = {}) {
    if (opts.biome !== 'ice' && opts.biome !== 'vent') return globalThis.GuardianArt?.draw(c, t, opts);
    c.save();
    c.imageSmoothingEnabled = false;
    frame ||= buffer(W, H);
    if (frame) {
      scene(frame.getContext('2d'), t, opts);
      c.drawImage(frame, 0, 0);
    } else {
      c.beginPath();
      c.rect(0, 0, W, H);
      c.clip();
      scene(c, t, opts);
    }
    c.restore();
  }
  globalThis.WildArt = { draw };
})();
