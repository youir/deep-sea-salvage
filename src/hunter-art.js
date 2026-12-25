// 暗潮灯笼鱼，每格两个逻辑像素。尾鳍、鳃盖、上下颌和诱饵灯各自运动。
(() => {
  'use strict';
  const { PI, sin, cos, floor, round, abs, max, min, sqrt, atan2, hypot } = Math;
  const ink = '#070f27',
    deep = '#121632',
    white = '#fffce5',
    gold = '#ffd448',
    cherry = '#ff6050';
  const skins = {
    shoal: [
      '#23204a',
      '#3c3172',
      '#564699',
      '#8164c2',
      '#ae91ef',
      '#324da0',
      '#2589bd',
      '#45d5cf',
      '#99ffde',
      '#b3ff4f',
    ],
    vent: [
      '#391736',
      '#63203e',
      '#952847',
      '#dc4233',
      '#ff8762',
      '#a7302c',
      '#fe6728',
      '#ffac2d',
      '#fff086',
      '#ffbd3e',
    ],
    ice: [
      '#172554',
      '#1d3972',
      '#2359a2',
      '#2798cf',
      '#76e4ff',
      '#3352a4',
      '#697aea',
      '#87c9ff',
      '#ecffff',
      '#44fff4',
    ],
    trench: [
      '#1a0c33',
      '#311659',
      '#51238c',
      '#8538cc',
      '#cf7bff',
      '#441a75',
      '#8b35d4',
      '#e16dff',
      '#ffd9ff',
      '#ff4e88',
    ],
  };
  const cap = (n) => max(0, min(1, n));
  // 延续海底物件的扫描线笔刷。崎岖的鳍缘允许同一行上出现多个区间。
  function brush(c) {
    function d(col, x, y, w = 1, h = 1) {
      c.fillStyle = col;
      c.fillRect(round(x), round(y), w, h);
    }
    function o(col, x, y, w, h = w) {
      for (let j = -h; j <= h; j++) {
        const k = floor((w + 0.3) * sqrt(1 - (j * j) / (h + 0.3) ** 2));
        d(col, x - k, y + j, k * 2 + 1);
      }
    }
    function l(col, x, y, ...pts) {
      for (let i = 0; i < pts.length; i += 2) {
        const dx = pts[i] - x,
          dy = pts[i + 1] - y,
          n = max(1, abs(dx), abs(dy));
        for (let j = 0; j <= n; j++) d(col, x + (dx * j) / n, y + (dy * j) / n);
        x = pts[i];
        y = pts[i + 1];
      }
    }
    function p(col, ...pts) {
      let a = Infinity,
        b = -Infinity;
      for (let i = 1; i < pts.length; i += 2) {
        a = min(a, pts[i]);
        b = max(b, pts[i]);
      }
      const xs = [];
      for (let y = a; y < b; y++) {
        xs.length = 0;
        for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
          const m = pts[i + 1],
            n = pts[j + 1];
          if (m > y === n > y) continue;
          const x = round(pts[i] + ((pts[j] - pts[i]) * (y - m)) / (n - m));
          let k = xs.length;
          while (k && xs[k - 1] > x) {
            xs[k] = xs[k - 1];
            k--;
          }
          xs[k] = x;
        }
        for (let i = 0; i < xs.length; i += 2) d(col, xs[i], y, xs[i + 1] - xs[i]);
      }
    }
    function glow(col, x, y, r, k) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, col + '00');
      const alpha = c.globalAlpha;
      c.globalAlpha *= k;
      d(g, x - r, y - r, r * 2, r * 2);
      c.globalAlpha = alpha;
    }
    return { d, o, p, l, glow };
  }
  const trunks = new Map();
  function trunk(c, b, biome, f) {
    if (typeof document === 'undefined') {
      body(b, biome, f);
      return;
    }
    if (!trunks.has(biome)) {
      const a = document.createElement('canvas');
      a.width = 58;
      a.height = 46;
      const g = a.getContext('2d');
      g.translate(26, 26);
      body(brush(g), biome, f);
      trunks.set(biome, a);
    }
    c.drawImage(trunks.get(biome), -26, -26);
  }
  function body({ p, l, d, o }, biome, f) {
    // 热泉是烟囱状的岩板，冰渊是长冰晶，浅滩是条纹棘鳍。
    const spines =
      biome === 'ice'
        ? [
            [-15, -15],
            [-12, -21],
            [-5, -24],
            [2, -20],
          ]
        : biome === 'vent'
          ? [
              [-16, -13],
              [-13, -18],
              [-5, -21],
              [2, -18],
            ]
          : [
              [-18, -13],
              [-15, -18],
              [-8, -21],
              [-1, -19],
            ];
    for (let i = 0; i < 4; i++) {
      const [x, y] = spines[i],
        u = i * 5 - 13,
        h = biome === 'vent' ? 4 : 1;
      p(ink, u - 4, -4, x - 1, y, x + h, y, u + 9, -5);
      p(f[5], u - 3, -5, x, y + 1, x + h, y + 2, u + 7, -6);
      p(f[6], u + 1, -7, x, y + 2, x + h, y + 2, u + 5, -8);
      l(f[7], x, y + 1, x + h - 1, y + 1, u + 4, -10);
      d(f[8], x, y + 1, h, 1);
      if (biome === 'ice') l(f[8], x, y + 1, u + 1, -12);
      if (biome === 'vent') d(f[0], x + 1, y + 3, 3, 1);
    }
    p(
      ink,
      -22,
      -4,
      -17,
      -6,
      -11,
      -11,
      -4,
      -14,
      6,
      -15,
      13,
      -14,
      19,
      -11,
      25,
      -7,
      27,
      -4,
      19,
      9,
      10,
      15,
      2,
      16,
      -8,
      13,
      -16,
      7,
      -22,
      4,
    );
    p(
      f[0],
      -22,
      -3,
      -16,
      -5,
      -10,
      -10,
      -4,
      -13,
      6,
      -14,
      13,
      -13,
      19,
      -10,
      24,
      -6,
      25,
      -4,
      17,
      8,
      10,
      14,
      2,
      15,
      -8,
      12,
      -17,
      5,
      -22,
      3,
    );
    p(f[1], -21, -2, -13, -7, -1, -13, 9, -13, 16, -11, 22, -6, 18, 5, 11, 12, 0, 12, -9, 9, -16, 3, -21, 2);
    p(f[2], -19, -3, -10, -9, -4, -12, 3, -14, 12, -13, 18, -10, 24, -6, 20, -3, 11, 1, -1, 3, -14, 1);
    p(f[3], -15, -6, -5, -12, 3, -14, 11, -13, 19, -10, 23, -6, 18, -7, 6, -9, -6, -8);
    l(f[4], -12, -8, -5, -12, 2, -13, 9, -13, 14, -11);
    l(f[4], 16, -10, 19, -9, 23, -6);
    d(f[8], 1, -13, 4);
    d(f[4], -6, -10, 3);
    // 鳃裂和下颚的辉光侧线。
    for (let i = 0; i < 3; i++) {
      const x = -3 - i * 3,
        y = -7 + i;
      l(f[0], x, y, x - 2, 0, x, 5);
      l(f[3], x + 1, y, x - 1, -1, x + 1, 4);
      d(f[6], x, -3, 1, 3);
      d(f[8], x, -3);
    }
    l(f[5], -6, 8, -1, 11, 6, 12);
    l(f[6], -4, 7, 0, 9, 5, 10, 11, 9);
    for (const [x, y, w] of [
      [-18, -3, 2],
      [-15, -5, 2],
      [-12, -6, 1],
      [-8, -8, 2],
      [-3, -10, 1],
      [1, -11, 2],
      [16, -9, 1],
      [19, -7, 2],
      [1, 3, 2],
      [3, 5, 1],
    ]) {
      d(f[7], x, y, w);
      d(f[4], x - 1, y + 1);
    }
    if (biome === 'vent') {
      l(f[6], -13, -7, -10, -8, -10, -5, -7, -3, -8, 1);
      l(f[7], -10, -6, -7, -7, -6, -10);
      l(f[7], 15, -10, 14, -8, 18, -6, 17, -4);
    }
    if (biome === 'ice') {
      p(f[8], -14, -4, -10, -8, -12, -4);
      p(f[4], 14, -11, 19, -9, 16, -7);
    }
    o(ink, 7, -5, 7, 6);
    o(f[0], 7, -5, 6, 6);
    l(f[3], 1, -8, 4, -11, 10, -11, 14, -8);
    d(f[4], 4, -11, 4);
    d(ink, 20, -6, 2);
    d(f[8], 20, -7);
  }
  function fins({ p, l, d }, f, q) {
    // 尾鳍转到侧面时向内收，尾尖的位移比鳍根大。
    const v = round(3 * sin(q)),
      x = -34 + round(3 * abs(cos(q))),
      w = v + round(2 * sin(q - 1));
    p(
      ink,
      -17,
      -3,
      -23,
      v - 4,
      x,
      w - 12,
      x + 2,
      w - 5,
      x + 1,
      w,
      x + 1,
      w + 4,
      x,
      w + 11,
      -23,
      v + 4,
      -17,
      3,
    );
    p(
      f[5],
      -17,
      -2,
      -23,
      v - 3,
      x + 2,
      w - 9,
      x + 4,
      w - 4,
      x + 3,
      w,
      x + 3,
      w + 4,
      x + 2,
      w + 9,
      -23,
      v + 3,
      -17,
      2,
    );
    p(f[6], -23, v, x + 2, w - 9, x + 4, w - 5, x + 5, w, x + 3, w + 6, x + 2, w + 9);
    for (let i = -1; i <= 1; i++) {
      l(f[7], -22, v + i, x + 5, w + 5 * i, x + 2, w + 8 * i);
      d(f[8], x + 3, w + 7 * i, 2);
    }
    p(f[0], -18, -3, -24, v - 3, -28, w, -24, v + 3, -18, 3);
    l(f[2], -26, w, -22, v - 1, -17, -2);
    d(f[7], -23, v, 2, 2);
    const y = 15 + round(2 * sin(q * 0.7));
    p(ink, -15, 3, -19, y, -11, y - 2, -8, y + 2, 1, 7);
    p(f[5], -14, 4, -17, y - 1, -10, y - 4, -8, y, 0, 7);
    l(f[7], -10, 6, -16, y - 2);
    l(f[6], -7, 7, -8, y - 1);
  }
  function flipper({ p, l, d }, f, q) {
    const x = -18 + round(2 * cos(q)),
      y = 6 + round(3 * sin(q));
    p(ink, -5, 1, -10, 0, x - 3, y - 1, x + 1, y + 1, x - 1, y + 4, x + 4, y + 3, x + 5, y + 6, -6, 7, -3, 4);
    p(f[5], -6, 2, -10, 1, x, y - 1, x + 3, y + 1, x + 1, y + 3, x + 5, y + 2, x + 5, y + 5, -6, 6, -4, 4);
    p(f[6], -5, 3, -10, 2, x + 1, y - 1, x + 3, y + 1, -9, 4, x + 5, y + 4, -6, 5);
    l(f[7], -7, 2, -11, 2, x + 1, y - 1);
    l(f[7], -7, 4, x + 3, y + 2);
    d(f[8], -10, 2, 3);
    d(f[3], -4, 5, 2);
  }
  function jaw({ p, l, d, o }, f, j) {
    const k = round(j * 11),
      tip = 28 - round(j * 2);
    // 牙床随下颌转动，闭口时两排牙齿交错。
    p(ink, 5, 3, 12, 0, 22, -5, 26, -5, 28, -3, tip, 1 + k, tip - 2, 5 + k, 14, 15, 7, 15, 3, 10);
    p(f[2], 6, 5, tip - 1, k, tip - 3, k + 5, 13, 14, 7, 14, 4, 9);
    p(f[5], 6, 6, tip - 1, 1 + k, tip - 3, 4 + k, 15, 13, 7, 13);
    p('#180d27', 5, 3, 13, -1, 22, -4, 27, -4, tip - 1, 1 + k, 18, 7 + round(k * 0.55), 8, 9);
    p(
      '#5f1c46',
      6,
      4,
      15,
      0,
      12,
      4,
      14,
      5 + round(k * 0.4),
      20,
      4 + round(k * 0.54),
      18,
      7 + round(k * 0.58),
      8,
      9,
    );
    l('#ae3158', 8, 6, 14, 6 + round(k * 0.42), 20, 4 + round(k * 0.53));
    // 闭口的初始下唇和张口后的下唇之间插值。
    function lip(x) {
      return round(9 - (x - 9) * 0.45 + (k * (x - 8)) / 18);
    }
    for (let x = 10; x < 26; x += 4) {
      const y = lip(x),
        h = x === 22 ? 4 : 3;
      p('#83c7e2', x - 1, y + 1, x, y - h, x + 2, y + 1);
      l('#e2ffff', x, y - h, x + 1, y);
    }
    for (let x = 8; x <= 24; x += 4) {
      const y = round(3 - (x - 8) * 0.44),
        h = x === 20 || x === 24 ? 6 : x === 12 ? 5 : 4;
      p('#77a6bd', x - 2, y, x + 2, y, x, y + h);
      l(white, x - 1, y, x, y + h - 1);
      d(white, x, y, 2, 2);
    }
    l(f[4], 5, 3, 13, -1, 22, -5, 26, -5);
    l(ink, 6, 4, 13, 0, 22, -4, 26, -4);
    l(ink, 7, 9, 12, lip(12) + 1, 21, lip(21) + 1, tip - 1, k + 1);
    l(f[7], 7, 10, 12, lip(12) + 2, 20, lip(20) + 2, tip - 1, k + 2);
    l(f[4], 9, 14, 16, 13, tip - 3, k + 5);
    d(f[8], tip - 4, k + 3, 3);
    d(f[8], 8, 10, 3);
    o(ink, 5, 4, 1);
  }
  function eye({ p, o, d, l, glow }, f, mode, t, attack) {
    if (mode === 'sleep' || ((t + 0.71) % 5 < 0.09 && !attack && mode !== 'stun')) {
      o(f[1], 7, -5, 5, 4);
      l(ink, 2, -5, 5, -3, 9, -3, 12, -5);
      l(f[7], 3, -4, 6, -2, 9, -2, 11, -4);
      return;
    }
    if (mode === 'stun') {
      o(f[1], 7, -5, 5);
      l(white, 3, -5, 5, -8, 9, -8, 11, -6, 11, -4, 9, -2, 6, -2, 5, -4, 6, -6, 8, -6, 8, -5);
      return;
    }
    const bait = mode === 'bait';
    glow(attack ? cherry : gold, 8, -5, 10, 0.53);
    o(ink, 8, -5, 6, 5);
    o(attack ? '#fa432b' : '#ec771f', 8, -5, 5);
    o(gold, 9, -5, 4);
    o('#fff49c', 9, -5, 3, 4);
    if (bait) {
      o('#e93557', 8, -6, 1);
      o('#e93557', 11, -6, 1);
      p('#e93557', 7, -6, 13, -6, 10, -1);
    } else {
      o(ink, 10, -5, attack ? 1 : 2, 3);
      d(white, 8, -8, 2, 2);
      d(white, 12, -4);
    }
    if (attack) {
      p(ink, 0, -9, 1, -13, 8, -11, 15, -6, 14, -5, 7, -9);
      l(f[4], 1, -12, 8, -10, 14, -6);
    }
    d(white, 5, -6);
    d('#ffed7d', 6, -3);
  }
  function lantern({ l, d, o, glow }, f, t, q, mode, attack, bite) {
    const col = attack ? cherry : mode === 'bait' ? '#ff81b9' : mode === 'stun' ? gold : f[9];
    const sleep = mode === 'sleep',
      wobble = round(sin(q * 0.56) * 2),
      dip = round(bite * 5) + wobble + (sleep ? 4 : 0);
    const x = 28 + wobble,
      y = -14 + dip;
    for (let j = -1; j <= 1; j++)
      l(j === 0 ? f[7] : ink, 6, -13 + j, 10, -21 + j, 16, -24 + j, 23, -24 + j, x, -20 + j, x, y + j);
    l(f[4], 6, -13, 10, -21, 16, -24, 21, -24);
    l(f[7], 22, -24, 23, -24, x, -20, x, y);
    l(ink, x - 1, -19, x - 1, y);
    l(ink, x + 1, -19, x + 1, y);
    o(ink, x, y, 4);
    o(f[5], x, y, 3);
    glow(col, x, y, 12, sleep ? 0.28 : 0.67 + 0.18 * sin(t * (attack ? 12 : 4)));
    o(col, x, y, sleep ? 2 : 3);
    o(sleep ? f[8] : white, x - 1, y - 1, sleep ? 1 : 2);
    if (!sleep) {
      d(white, x + 2, y + 1);
      d(col, x + 5, y);
      d(col, x, y + 5);
    }
  }
  function draw(c, s) {
    const beast = s.hunt?.beast;
    if (!beast) return;
    const { x, y, angle = 0, mode = 'watch', biteAt } = beast,
      t = s.t || 0;
    const biome = Object.hasOwn(skins, s.mods?.biome) ? s.mods.biome : 'shoal',
      f = skins[biome];
    const attack = mode === 'chase',
      sleep = mode === 'sleep',
      dizzy = mode === 'stun',
      bait = mode === 'bait';
    const dt = biteAt == null ? 99 : max(0, t - biteAt);
    const snap = cap(1 - dt / 0.16),
      bite = cap(1 - dt / 0.38);
    const q = t * (attack ? 13 : bait ? 8 : sleep ? 2.5 : 4.5),
      side = cos(angle) < 0 ? -1 : 1;
    const gaze = atan2(sin(angle), abs(cos(angle)));
    const pitch = gaze * (sleep ? 0.18 : dizzy ? 0.46 : attack || bait ? 1 : 0.68) + sin(q * 0.67) * 0.042;
    const dist = Number.isFinite(s.x) && Number.isFinite(s.y) ? hypot(x - s.x, y - s.y) : 100;
    const open = attack
      ? 0.67 + cap((132 - dist) / 72) * 0.26
      : bait
        ? 0.52
        : sleep
          ? 0.04
          : dizzy
            ? 0.42
            : 0.22;
    c.save();
    c.imageSmoothingEnabled = false;
    c.translate(round(x), round(y) + round(1.5 * sin(q * 0.6)));
    c.scale(1.5 * side, 1.5);
    c.rotate(pitch + (dizzy ? 0.16 * sin(q * 2) : 0));
    const b = brush(c),
      { l, d, o } = b;
    fins(b, f, q);
    trunk(c, b, biome, f);
    flipper(b, f, q * 0.77);
    jaw(b, f, cap((open + 0.06 * sin(q + 1)) * (1 - snap) - snap * 0.5));
    eye(b, f, mode, t, attack);
    lantern(b, f, t, q, mode, attack, bite);
    if (sleep) {
      const v = (t * 0.68) % 1,
        r = round(1 + 2.8 * v);
      c.globalAlpha *= 0.68;
      o(f[7], 28, -4 - round(v * 2), r);
      o(f[1], 28, -4 - round(v * 2), r - 1);
      d(white, 28, -4 - r - round(v * 2), 2);
    }
    if (dizzy) {
      for (let j = 0; j < 3; j++) {
        const a = t * 4 + (2 * PI * j) / 3,
          dx = round(16 * cos(a)),
          dy = -24 + round(4 * sin(a));
        d(gold, dx - 2, dy, 5);
        d(gold, dx, dy - 2, 1, 5);
        d(white, dx, dy);
      }
    }
    if (dt < 0.28) {
      const v = dt / 0.28;
      c.globalAlpha *= 1 - v;
      for (let i = -2; i <= 2; i++) {
        const a = i * 0.63,
          u = round(27 + v * 9 * cos(a)),
          w = round(13 * v * sin(a));
        l(i % 2 ? gold : white, u, w, u + round(4 * cos(a)), w + round(4 * sin(a)));
      }
    }
    c.restore();
  }
  globalThis.HuntArt = { draw };
})();
