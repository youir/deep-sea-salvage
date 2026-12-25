// 原创珊瑚海精灵。以两逻辑像素为一格，静止部件只栅格化一次。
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
        for (let i = 0; i < crossings.length; i += 2) dot(color, crossings[i], y, crossings[i + 1] - crossings[i]);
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

  function whaleBody({ dot, poly, line }) {
    // Dorsal fin, arched back and knobbly upper jaw.
    poly(
      ink,
      -15,
      -4,
      -12,
      -12,
      -7,
      -10,
      -3,
      -7,
      6,
      -12,
      15,
      -15,
      23,
      -15,
      30,
      -13,
      35,
      -9,
      37,
      -4,
      37,
      4,
      34,
      9,
      29,
      13,
      22,
      15,
      11,
      16,
      1,
      15,
      -11,
      10,
      -21,
      5,
      -20,
      -1,
    );
    poly(
      shadow,
      -16,
      -2,
      -12,
      -10,
      -8,
      -9,
      -4,
      -6,
      7,
      -11,
      15,
      -14,
      23,
      -14,
      30,
      -12,
      34,
      -8,
      36,
      -4,
      36,
      4,
      32,
      8,
      23,
      12,
      9,
      13,
      -5,
      11,
      -19,
      5,
      -21,
      1,
    );
    poly(
      blue,
      -18,
      0,
      -12,
      -5,
      -5,
      -5,
      6,
      -11,
      14,
      -14,
      23,
      -14,
      30,
      -12,
      34,
      -8,
      36,
      -4,
      36,
      2,
      24,
      5,
      9,
      7,
      -8,
      6,
      -17,
      3,
    );
    poly(
      sky,
      -12,
      -3,
      -4,
      -6,
      7,
      -11,
      15,
      -14,
      23,
      -14,
      30,
      -12,
      34,
      -8,
      36,
      -4,
      34,
      -1,
      32,
      -3,
      28,
      -3,
      25,
      -6,
      20,
      -6,
      17,
      -4,
      12,
      -5,
      8,
      -3,
      2,
      -4,
      -7,
      -2,
    );
    poly(cyan, 0, -7, 8, -12, 15, -14, 23, -14, 30, -12, 34, -8, 26, -10, 20, -12, 12, -11);
    line(aqua, 1, -8, 11, -13, 17, -14, 23, -14, 30, -12);
    dot(sky, 23, -13, 3);
    dot(white, 13, -13, 6);
    dot(white, 21, -13, 2);
    dot(cyan, 6, -8, 4);
    dot(aqua, 9, -9, 4);
    line(cyan, -14, -6, -12, -10, -10, -9);
    for (const [x, y, w] of [
      [-12, 0, 2],
      [-9, -2, 1],
      [-8, 2, 2],
      [-5, 0, 1],
      [-3, 3, 2],
      [1, -2, 2],
      [5, 1, 1],
      [9, -1, 2],
      [12, 2, 1],
      [27, -6, 2],
      [31, -5, 1],
      [32, -2, 2],
      [26, -2, 1],
    ])
      dot(w === 1 ? aqua : cyan, x, y, w, w);
    // A pale pleated throat. The upper lip rises into a little smile.
    poly(
      '#71c2e0',
      -18,
      5,
      -4,
      8,
      9,
      8,
      18,
      6,
      23,
      4,
      27,
      5,
      32,
      5,
      36,
      2,
      34,
      7,
      29,
      12,
      22,
      14,
      11,
      15,
      2,
      14,
      -9,
      10,
    );
    poly(ice, -7, 8, 8, 8, 18, 6, 23, 4, 27, 5, 32, 5, 36, 2, 34, 7, 29, 11, 23, 13, 12, 14, 3, 13);
    poly(white, 10, 8, 23, 4, 29, 6, 35, 3, 32, 8, 27, 10, 20, 11);
    for (let i = 0; i < 5; i++) {
      const a = 12 + i * 4;
      line('#70b8d5', a, 8 - (i > 0 ? 1 : 0), a + 1, 10, a + 4, 13 - Math.max(0, i - 1));
    }
    line(deep, 21, 4, 23, 4, 26, 6, 31, 6, 35, 4, 36, 2);
    dot(ink, 22, 4, 2);
    dot(ink, 29, 6, 3);
    dot(white, 27, 7, 4);
    dot(rose, 12, 4, 5);
    dot(pink, 13, 5, 3);
  }
  function whale(c, t, b) {
    const { dot, poly, line, circle } = b;
    const a = round(4 * sin(t * 3.2)),
      f = round(2 * cos(t * 3.2));
    // The tail stock bends more slowly than the flukes.
    poly(
      ink,
      -12,
      -4,
      -20,
      -2,
      -25,
      -4 + a,
      -28,
      -9 + a,
      -34,
      -13 + a,
      -38,
      -12 + a,
      -36,
      -6 + a,
      -30,
      a,
      -36,
      4 + a,
      -38,
      9 + a,
      -32,
      9 + a,
      -26,
      6 + a,
      -20,
      6,
      -14,
      8,
    );
    poly(
      blue,
      -13,
      -3,
      -20,
      -1,
      -26,
      -3 + a,
      -29,
      -8 + a,
      -35,
      -12 + a,
      -37,
      -11 + a,
      -35,
      -6 + a,
      -28,
      a,
      -35,
      5 + a,
      -37,
      8 + a,
      -31,
      8 + a,
      -26,
      5 + a,
      -20,
      5,
      -13,
      7,
    );
    poly(sky, -36, -11 + a, -29, -7 + a, -25, -1 + a, -30, -3 + a, -35, -7 + a);
    line(cyan, -36, -11 + a, -32, -10 + a, -28, -6 + a, -26, -3 + a, -20, 0, -14, -2);
    line(aqua, -36, 7 + a, -32, 7 + a, -26, 4 + a, -20, 4, -15, 6);
    dot(aqua, -30, -5 + a, 2);
    dot(cyan, -32, 4 + a, 2);
    stamp(c, 'whale', 80, 38, whaleBody);
    if (t % 4.6 > 4.42) line(ink, 15, 1, 17, 0, 20, 0, 21, 1);
    else {
      circle(sky, 18, 0, 4);
      circle(ink, 18, 0, 3);
      dot(blue, 17, 2, 3);
      dot(cyan, 18, 2, 2);
      dot(white, 17, -2, 2, 2);
      dot(white, 20, 0);
    }
    // The long, scalloped pectoral flipper swings clear of the chin.
    poly(ink, 6, 5, 10, 8, 6, 13, -2, 17 + f, -11, 17 + f, -8, 13 + f, 0, 6);
    poly(shadow, 5, 5, 9, 8, 5, 12, -2, 16 + f, -9, 16 + f, -7, 13 + f, 1, 6);
    poly(blue, -8, 15 + f, 0, 7, 5, 5, 9, 7, 5, 9);
    line(cyan, -8, 15 + f, -4, 12 + f, 1, 7, 4, 6);
    line(ice, -8, 16 + f, -3, 16 + f, 2, 14 + round(f * 0.5), 5, 12);
    dot(aqua, -3, 13 + f, 2);
    dot(white, 2, 10);
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.56 + i / 3) % 1,
        x = 35 + round(4 * sin(i + u * 4)),
        y = -7 - round(u * 16);
      c.save();
      c.globalAlpha *= sin(PI * u);
      if (i === 0) {
        dot(aqua, x - 1, y - 2, 3);
        dot(cyan, x - 2, y - 1, 1, 3);
        dot(cyan, x + 2, y - 1, 1, 3);
        dot(aqua, x - 1, y + 2, 3);
        dot(white, x - 1, y - 1);
      } else dot(aqua, x, y, i, 2);
      c.restore();
    }
  }
  function turtle(c, t, { dot, line, circle, poly }) {
    const v = round(2 * sin(t * 3));
    poly(ink, -22, 2, -28, 0, -26, 5, -20, 7, -25, 12 - v, -18, 12 - v, -11, 7, 11, 7, 17, 11 - v, 21, 10 - v, 16, 3);
    poly(leaf, -19, 4, -26, 2, -20, 6, -23, 11 - v, -18, 11 - v, -11, 6, 11, 6, 17, 10 - v, 19, 9 - v, 14, 3);
    circle(ink, 20, -2, 8);
    circle(leaf, 20, -2, 7);
    circle(lime, 21, -3, 6);
    poly(cream, 12, 2, 18, 1, 23, 2, 27, 0, 25, 3, 21, 5, 11, 6);
    line(moss, 21, 0, 23, 1, 26, 0);
    circle(ink, 21, -3, 2);
    dot(white, 20, -4, 2);
    dot(rose, 19, 0, 2);
    dot(jade, 16, -4, 2, 2);
    dot(jade, 17, -1);
    dot(cream, 19, -8, 4);
    poly(ink, -25, 3, -20, -7, -14, -12, -6, -15, 2, -14, 9, -9, 14, 1, 15, 5, 7, 9, -13, 9, -22, 6);
    poly(lemon, -24, 3, -19, -6, -14, -11, -6, -14, 2, -13, 8, -8, 13, 1, 14, 4, 6, 8, -13, 8);
    poly(moss, -23, 3, -18, -6, -13, -11, -6, -14, 1, -13, 8, -7, 13, 3, -2, 5);
    poly(jade, -21, 1, -15, -9, -6, -13, 1, -12, 7, -7, 11, 0, -3, 2);
    poly(leaf, -17, -5, -13, -10, -6, -13, 1, -12, 6, -7, -5, -8);
    line(lime, -21, 1, -15, -2, -14, -8, -10, -10, -5, -7, -5, 0, -10, 4);
    line(lime, -15, -2, -10, 3, -10, 4, -5, 0, 3, 1, 6, -4, 3, -9, -5, -7);
    line(lemon, -14, -10, -7, -13, 0, -12, 5, -8);
    line(mint, -19, 5, -10, 6, 9, 5);
    poly(jade, -14, -6, -10, -9, -6, -6, -7, -2, -11, 0, -14, -2);
    line(leaf, -13, -6, -10, -8, -7, -6);
    line(leaf, -4, -6, -1, -8, 2, -7);
    dot(lime, -12, -6, 2);
    dot(lime, -2, -6, 2);
    dot(leaf, -9, -2, 2);
    dot(leaf, 2, -3, 2);
    line(lime, 6, -4, 9, -3, 11, 0);
    for (const x of [-17, -11, -5, 1]) dot(orange, x, 5, 1, 2);
    poly(ink, 4, 2, 10, 3, 9, 10, 3, 15 + v, -5, 17 + v, -3, 11 + v);
    poly(leaf, 4, 3, 9, 4, 8, 9, 2, 14 + v, -3, 16 + v, -2, 11 + v);
    line(lime, -2, 14 + v, 3, 7, 6, 4);
    dot(jade, 4, 8, 2, 2);
    dot(moss, 1, 12 + v, 2);
    dot(cream, 2, 10);
  }
  function animal(c, kind, x, y, t, scale = 1) {
    if (kind === 'ray') return globalThis.Sprites.ray(c, x, y, t, scale);
    start(c, x, y, scale);
    if (kind === 'whale') whale(c, t, brush(c));
    if (kind === 'turtle') turtle(c, t, brush(c));
    c.restore();
  }
  const shapes = {
    pearl({ circle, dot }) {
      circle(mint, 0, 0, 4);
      circle('#1996a9', 0, 0, 3);
      circle('#34efd2', 0, -1, 3);
      dot(ice, -2, -2, 4, 2);
      dot(white, -2, -2, 2, 2);
      dot(mint, 1, 2, 2);
    },
    burst({ circle, line, dot }) {
      for (let i = 0; i < 10; i++) {
        const a = (i * PI) / 5,
          x = round(8 * cos(a)),
          y = round(8 * sin(a));
        line('#ff3978', 0, 0, x, y);
        line(rose, 0, -1, x, y - 1);
        dot(pink, x, y);
      }
      circle('#69204e', 0, 0, 6);
      circle('#f32568', 0, 0, 5);
      circle(rose, 0, -1, 4);
      circle('#af1847', 0, 0, 3);
      dot(white, -1, -2, 2, 3);
      dot(cream, -1, 2, 2);
      dot(white, -3, -4, 2);
    },
    spring({ poly, line, dot }) {
      poly(ink, -11, 2, -10, -3, -7, -7, -3, -9, 4, -9, 9, -6, 11, -1, 11, 4, -11, 4);
      poly('#8045dc', -10, 2, -9, -3, -5, -7, 0, -8, 5, -7, 9, -3, 10, 3, -10, 3);
      poly('#bc7ffe', -9, -2, -6, -6, 0, -8, 6, -6, 9, -2, 1, -4);
      line('#ffd3fa', -9, -4, -5, -7, 0, -8, 5, -7, 8, -4);
      for (const i of [-1, 0]) line(white, -5, i, 0, -4 + i, 5, i);
      line('#ffacf9', -10, 2, -6, 1, 0, 2, 6, 1, 9, 2);
      dot(white, -6, -6, 3);
    },
    lock({ circle, line, dot }) {
      circle(ink, 0, 0, 9);
      circle(rust, 0, 0, 8);
      circle(gold, 0, -1, 8);
      circle(orange, 0, 0, 7);
      circle(brown, 0, 0, 6);
      circle(deep, 0, 0, 5);
      line(cream, -6, -5, -3, -8, 2, -8, 5, -6);
      for (const i of [-1, 1]) {
        line(lemon, -i, -i, -i, -2 * i, i, -4 * i, 3 * i, -4 * i, 4 * i, -3 * i, 4 * i, -i, 2 * i, i, i, i);
        dot(white, 2 * i, -4 * i);
        dot(cream, 4 * i, -2 * i);
      }
      line(white, -2, 2, 2, -2);
      dot(cream, -8, -1, 2, 2);
      dot(lemon, 7, -1, 2, 2);
    },
    chest({ poly, dot, line }) {
      poly(ink, -11, 8, -11, -5, -8, -8, 8, -8, 11, -5, 11, 8);
      poly(brown, -10, 7, -10, -4, -7, -7, 7, -7, 10, -4, 10, 7);
      dot(rust, -9, -5, 18, 3);
      dot(orange, -7, -6, 14);
      dot(rust, -9, 2, 18, 3);
      for (const i of [-9, 6]) {
        dot(gold, i, -5, 3, 12);
        dot(cream, i, -5, 2, 3);
        dot(brown, i + 1, 4);
      }
      dot(gold, -10, -2, 20, 2);
      dot(lemon, -10, -2, 20);
      dot(ink, -10, 0, 20);
      dot(ink, -4, -3, 8, 7);
      dot(gold, -3, -2, 6, 5);
      dot(cream, -3, -2, 6);
      dot(brown, -1, -1, 2, 3);
      line(lemon, -8, -6, -6, -7, 6, -7, 8, -6);
    },
    star({ poly, dot, line }) {
      poly(rust, -8, -2, -3, -3, 0, -8, 3, -3, 8, -2, 5, 2, 6, 8, 0, 5, -6, 8, -5, 2);
      poly(gold, -7, -2, -2, -2, 0, -8, 2, -2, 8, -2, 4, 1, 5, 6, 0, 3, -5, 6, -4, 1);
      line(cream, -6, -2, -2, -2, 0, -7, 1, -3);
      line(lemon, -4, 5, 0, -1, 4, 5);
      dot(orange, -2, 0);
      dot(orange, 2, 0);
      dot(white, -1, -2, 3, 2);
      dot(lemon, 3, -2, 3);
    },
  };
  const halos = {
    pearl: ['#2bffd6', 11],
    burst: ['#ff2169', 15],
    spring: ['#cc7bff', 18],
    lock: ['#ffac28', 16],
    chest: ['#ffc737', 16],
    star: ['#ffe02c', 15],
  };
  // 信号点共用悬浮灯，中心图形独立，静音时也能区分四种遭遇。
  const signals = {
    cache: [
      '#61faff',
      ({ dot: d, line: l, poly: p }) => {
        p(ink, -9, -3, -6, -8, 6, -8, 10, -3, 8, 7, 5, 9, -6, 9, -9, 6);
        p(moss, -8, -2, -5, -7, 5, -7, 9, -2, 7, 6, 4, 8, -5, 8, -8, 5);
        p('#1bc6bc', -7, -3, -5, -6, 5, -6, 8, -3);
        l(cream, -7, -3, -5, -6, 4, -6, 6, -4);
        for (const u of [-6, 5]) {
          d(gold, u, -4, 2, 10);
          d(cream, u, -3, 1, 7);
          d(ink, u, 4, 2);
        }
        d(ink, -8, -2, 17, 4);
        d(aqua, -8, -1, 17);
        d(sky, -7, 0, 15);
        p(ink, 0, -5, 5, 0, 0, 6, -5, 0);
        p(gold, 0, -4, 4, 0, 0, 5, -4, 0);
        p(cyan, 0, -3, 3, 0, 0, 4, -3, 0);
        d(white, -1, -2, 2, 3);
      },
    ],
    repair: [
      '#74ffab',
      ({ dot: d, circle: o, line: l }) => {
        o(ink, 0, 0, 9);
        o('#329c8c', 0, 0, 8);
        o(mint, 0, -1, 7);
        o(ink, 0, 0, 6);
        o(moss, 0, 0, 5);
        for (const i of [-1, 1]) {
          d(ink, i * 9 - 1, -3, 3, 7);
          d(lime, i * 9, -2, 1, 5);
          d(white, i * 9, -2);
          l(jade, i * 6, 4, i * 4, 6, i * 2, 7);
        }
        d(leaf, -2, -4, 5, 10);
        d(leaf, -4, -2, 9, 5);
        d(mint, -1, -4, 3, 9);
        d(mint, -4, -1, 9, 3);
        d(white, -1, -4, 2, 6);
        d(white, -4, -1, 9);
      },
    ],
    storm: [
      '#ce93ff',
      ({ dot: d, circle: o, poly: p, line: l }) => {
        o(ink, 0, 0, 9);
        o('#7340c5', 0, 0, 8);
        o('#451b73', 0, 0, 6);
        l('#dc9eff', -7, -3, -5, -6, -1, -8, 3, -8);
        l(rose, 7, 2, 5, 6, 1, 7);
        p(ink, 0, -10, 8, -10, 3, -2, 8, -2, -4, 11, -1, 3, -7, 3);
        p(orange, 1, -9, 7, -9, 2, -1, 7, -1, -4, 10, 0, 2, -6, 2);
        p(lemon, 1, -9, 6, -9, 1, -1, 6, -1, -3, 8, 0, 1, -5, 1);
        l(white, -4, 0, 1, -8, 5, -8);
        d(cream, 1, -1, 5);
      },
    ],
    swarm: [
      '#ff6c87',
      ({ dot: d, circle: o, line: l }) => {
        for (const [u, v] of [
          [-7, -2],
          [-3, -6],
          [3, -7],
          [7, 0],
        ]) {
          for (let i = -2; i <= 2; i++)
            l(Math.abs(i) === 2 ? ink : i === -1 ? pink : '#f84563', u + i, v, u + i, v + 3, i, 5, i, 8);
          o(ink, u, v, 3);
          o('#ff415d', u, v, 2);
          d(cream, u - 1, v - 1, 2);
        }
        o(ink, 0, 1, 4);
        o(orange, 0, 1, 3);
        o(lemon, 0, 0, 2);
        d(white, -1, -1, 2, 2);
        d(ink, -6, 7, 13, 3);
        d('#ef425b', -5, 7, 11);
        d(pink, -4, 7, 4);
      },
    ],
  };
  const signalKind = (event) => (Object.hasOwn(signals, event) ? event : 'cache');
  function beacon(c, event, x, y, t, scale) {
    const kind = signalKind(event),
      [color, paint] = signals[kind];
    start(c, x, y, scale);
    glow(c, color, 18, 0.56 + 0.18 * cos(t * 5));
    stamp(c, 'beacon-' + kind, 24, 24, paint);
    const { dot } = brush(c);
    for (const i of [-1, 1]) {
      const u = i * 10,
        v = i * round(7 + sin(t * 4) * 2);
      dot(color, u - 2, v, 5);
      dot(color, u, v - 2, 1, 5);
      dot(white, u, v);
    }
    c.restore();
  }
  function node(c, kind, x, y, t, scale = 1, event = 'cache') {
    if (kind === 'signal') return beacon(c, event, x, y, t, scale);
    if (!Object.hasOwn(shapes, kind)) return;
    start(c, x, y, scale);
    const [color, r] = halos[kind],
      pulse = sin(t * 4 + x * 0.05);
    glow(c, color, r, 0.46 + 0.15 * pulse);
    const { dot, line } = brush(c);
    if (kind === 'spring') {
      for (let i = -8; i <= 8; i += 4) {
        const a = round(sin(t * 5 + i) * 2);
        line('#9b5eee', i, 2, i + a, 5, i - a, 8);
        line('#ffd3ff', i + 1, 2, i + a + 1, 5, i - a + 1, 8);
        dot(white, i - a, 8, 2);
      }
    }
    stamp(c, kind, 24, 24, shapes[kind]);
    if (pulse > 0.77) {
      const a = kind === 'pearl' ? 3 : 6;
      dot(white, a - 1, -a, 3);
      dot(white, a, -a - 1, 1, 3);
    }
    c.restore();
  }
  // 新船体与原艇共用像素密度，机舱、翼面、尾喷管各自绘制。
  const steel = '#537995',
    alloy = '#8aaec7',
    silver = '#cee6ec',
    scarlet = '#ea4039',
    wine = '#8a2d3e';
  function reinforced({ dot: d, poly: p, line: l, circle: o }) {
    // 后掠背鳍、燕尾舵、深水耐压壳。
    p(
      ink,
      -21,
      -4,
      -35,
      -17,
      -27,
      -17,
      -15,
      -11,
      -11,
      -20,
      -5,
      -20,
      5,
      -10,
      20,
      -8,
      36,
      0,
      36,
      4,
      20,
      10,
      3,
      14,
      -15,
      10,
      -29,
      17,
      -34,
      17,
      -25,
      4,
    );
    p(shadow, -20, -5, -32, -16, -27, -16, -16, -10, -10, -19, -6, -19, 3, -9, -4, 4, -30, 16, -32, 16, -23, 3);
    p(silver, -16, -9, -10, -19, -7, -19, -1, -10);
    p(blue, -14, -10, -10, -17, -7, -17, -3, -9);
    l(white, -15, -12, -10, -19, -6, -19, -1, -13);
    l(orange, -31, -15, -28, -15, -18, -10);
    l(gold, -27, 14, -20, 9);
    p(ink, -31, -4, -16, -11, 2, -13, 14, -11, 27, -5, 36, 0, 36, 4, 19, 12, 3, 15, -17, 11, -31, 5);
    p(steel, -30, -3, -16, -10, 2, -12, 14, -10, 27, -4, 35, 1, 35, 3, 18, 11, 3, 14, -17, 10, -30, 4);
    p(silver, -30, -3, -15, -10, 3, -12, 14, -10, 27, -4, 35, 1, 23, 7, -16, 6, -30, 3);
    p(white, -24, -4, -15, -9, 1, -11, 12, -10, 20, -6, 1, -7, -21, -3);
    p(blue, -26, 0, -10, -4, 12, -3, 31, 1, 28, 5, 12, 10, -12, 8, -26, 4);
    p(shadow, -25, 2, 8, 0, 24, 4, 12, 9, -13, 8);
    // 一体式楔形风挡和水下探照灯。
    p(ink, -1, -5, 4, -12, 14, -11, 25, -5, 28, 1, 24, 5, 9, 7, 2, 4);
    p('#104375', 1, -5, 5, -11, 13, -10, 24, -4, 27, 1, 23, 4, 10, 6, 3, 3);
    p(blue, 2, -5, 6, -10, 13, -9, 23, -4, 25, 0, 22, 2, 10, 3, 4, 0);
    p(sky, 4, -6, 7, -9, 13, -8, 22, -4, 23, -2, 9, 0);
    p(cyan, 7, -9, 13, -8, 22, -4, 23, -2, 13, -4, 5, -3);
    l(white, 4, -5, 7, -9, 13, -9, 20, -5);
    l(aqua, 6, 2, 11, 4, 22, 2);
    l(ink, 13, -10, 9, -4, 9, 3, 11, 5);
    l(silver, 12, -10, 8, -4, 8, 1);
    l(white, 18, -6, 15, -3);
    l(ice, 20, -5, 17, -2);
    d(white, 21, -1, 2);
    p(ink, 1, 9, 15, 7, 28, 3, 36, 0, 36, 4, 18, 12, 5, 14);
    p(blue, 3, 9, 14, 8, 33, 2, 35, 3, 17, 11, 5, 13);
    l(white, 4, 9, 14, 8, 30, 3);
    l(gold, 15, 10, 27, 6, 31, 4);
    d(lemon, 31, 1, 4, 2);
    d(white, 32, 1, 3);
    for (let i = 0; i < 3; i++) {
      const x = -21 + i * 3;
      l(ink, x, -5, x + 2, -1);
      l(steel, x + 1, -5, x + 3, -1);
      l(ink, x, 6, x + 3, 8);
      d(white, x + 1, 6);
    }
    // 收窄尾锥和环形推进器。
    p(ink, -37, -5, -30, -7, -21, -4, -19, 0, -21, 5, -30, 8, -37, 6);
    p(blue, -36, -4, -30, -6, -22, -3, -20, 0, -22, 4, -30, 7, -36, 5);
    p(sky, -34, -4, -30, -6, -23, -3, -22, 0, -34, -1);
    l(ice, -34, -4, -30, -5, -23, -3);
    l(gold, -29, -4, -29, 5);
    d(ink, -35, -6, 4, 13);
    d(alloy, -34, -5, 2, 10);
    d(white, -34, -4, 2, 2);
    d(cyan, -36, -3, 1, 8);
    d(white, -36, -2, 1, 5);
    o(ink, -24, 0, 3);
    o(steel, -24, 0, 2);
    o(cyan, -24, 0, 1);
    d(white, -24, -1);
    d(ink, -7, -13, 5, 4);
    d(orange, -6, -13, 3, 2);
    d(lemon, -6, -13, 2);
  }
  function escort({ dot: d, poly: p, line: l, circle: o }) {
    // 短艏、上层指挥塔、两层螺栓防撞带。
    p(
      ink,
      -32,
      -7,
      -26,
      -14,
      -15,
      -14,
      -12,
      -20,
      4,
      -20,
      9,
      -14,
      22,
      -14,
      33,
      -8,
      36,
      2,
      34,
      11,
      24,
      16,
      -20,
      16,
      -33,
      8,
    );
    p(
      wine,
      -31,
      -7,
      -24,
      -13,
      -14,
      -13,
      -11,
      -19,
      3,
      -19,
      8,
      -13,
      21,
      -13,
      32,
      -7,
      35,
      2,
      33,
      10,
      23,
      15,
      -19,
      15,
      -32,
      8,
    );
    p(scarlet, -29, -7, -23, -13, -15, -13, -11, -19, 3, -19, 8, -13, 21, -13, 31, -7, 32, 1, -27, -3);
    d(ink, -11, -17, 15, 5);
    d(sky, -10, -16, 13, 3);
    d(aqua, -10, -16, 12);
    for (const u of [-7, -3, 1]) d(ink, u, -16, 1, 3);
    d(lemon, -11, -19, 13);
    d(ink, -10, -22, 4, 4);
    d(rose, -9, -21, 2, 2);
    d(white, -9, -21);
    d(ink, -27, -11, 50, 23);
    d(shadow, -26, -9, 47, 18);
    d('#324362', -24, -8, 41, 14);
    // 全景舷窗装在厚重的黄铜压力环里。
    o(ink, 14, 0, 14);
    o(brown, 14, 0, 13);
    o(orange, 14, -1, 12);
    o(gold, 14, -2, 11);
    o(ink, 14, 0, 10);
    o(shadow, 14, 0, 9);
    o(blue, 14, -1, 8);
    o(sky, 14, -2, 7);
    o(cyan, 14, -4, 5);
    p('#1882b0', 6, -1, 14, 2, 22, -2, 20, 5, 17, 7, 10, 6);
    l(ice, 7, -3, 11, -7, 16, -8, 20, -5);
    l(white, 9, -1, 13, -5);
    l(ice, 12, 0, 15, -3);
    l(sky, 9, 5, 13, 7, 18, 5);
    d(white, 18, -2, 3, 2);
    l(cream, 3, -5, 6, -10, 11, -13, 17, -13, 22, -10);
    for (let i = 0; i < 8; i++) {
      const u = round(14 + 11 * cos((i * PI) / 4)),
        v = round(11 * sin((i * PI) / 4));
      d(brown, u - 1, v - 1, 2, 2);
      d(cream, u - 1, v - 1);
    }
    // 鱼雷形舷侧护盾和艏灯。
    p(ink, 22, -12, 33, -10, 38, -3, 38, 9, 33, 14, 21, 14, 25, 7, 28, 3, 28, -5);
    p(wine, 25, -11, 32, -9, 37, -3, 37, 8, 32, 13, 23, 13, 29, 5, 29, -5);
    p(scarlet, 25, -11, 32, -9, 37, -3, 37, 3, 29, 5, 29, -5);
    l(orange, 26, -10, 31, -9, 36, -3, 36, 1);
    l(cream, 27, -10, 31, -9, 35, -4);
    d(ink, 29, -4, 9, 7);
    d(orange, 30, -3, 7, 5);
    d(lemon, 31, -3, 6, 4);
    d(white, 31, -2, 5, 2);
    for (let i = 0; i < 3; i++) l(ink, 28 + i * 3, 6, 25 + i * 3, 10);
    d(ink, -22, 8, 27, 6);
    d(scarlet, -22, 9, 26, 3);
    d(orange, -22, 9, 25);
    for (let i = -20; i < 3; i += 5) d(cream, i, 10, 2);
    // 两个独立的铆接式喷管。
    for (const v of [-9, 8]) {
      p(ink, -39, v - 5, -34, v - 7, -16, v - 7, -11, v - 3, -11, v + 3, -16, v + 7, -34, v + 7, -39, v + 5);
      p(wine, -38, v - 4, -33, v - 6, -17, v - 6, -12, v - 3, -12, v + 3, -17, v + 6, -33, v + 6, -38, v + 4);
      p(scarlet, -36, v - 4, -32, v - 6, -17, v - 6, -12, v - 3, -12, v + 1, -33, v + 2);
      d(orange, -31, v - 5, 15, 2);
      d(cream, -30, v - 5, 12);
      d(ink, -29, v - 2, 14, 6);
      d(steel, -28, v - 1, 12, 4);
      for (let x = -27; x < -16; x += 3) {
        d(ink, x, v - 1, 2, 4);
        d(gold, x, v - 1, 1, 3);
      }
      d(ink, -35, v - 7, 5, 14);
      d(alloy, -34, v - 6, 3, 11);
      d(white, -34, v - 5, 3, 2);
      d(steel, -34, v + 1, 3, 3);
      d(orange, -38, v - 4, 2, 8);
      d(lemon, -38, v - 3, 1, 6);
    }
  }
  const dyes = { magnet: '#39ffcb', wake: '#a2ff52', blast: '#ff6a99', lamp: '#ffdd63', eye: '#cc95ff' };
  const lamps = { nova: '#ff6846', charge: cyan, ward: mint, fortune: lemon };
  const dye = (perk, boons = [], livery = false) => dyes[perk] || lamps[boons[0]] || (livery ? '#56ffd6' : cyan);

  // 幽潮只改变船壳和推进器外圈，保留配件徽记、状态灯和稀有遗物的独立色彩。
  const tide = '#4bffd2',
    abyss = '#201751',
    indigo = '#42328a',
    violet = '#835be5',
    lilac = '#c7a1ff';
  const tidePaint = {
    [steel]: '#392668',
    [alloy]: violet,
    [silver]: '#493692',
    [white]: tide,
    [shadow]: abyss,
    [blue]: indigo,
    [sky]: '#2477a9',
    [cyan]: '#55e8d9',
    [brown]: abyss,
    [wine]: '#29195f',
    [scarlet]: indigo,
    [orange]: violet,
    [gold]: '#49dac0',
    [lemon]: tide,
    [cream]: '#d6ffff',
    '#1882b0': '#24528e',
  };
  function paintedHull(b, hull) {
    const { dot: d, line: l } = b;
    // 两艘改装艇沿用原来逐像素构建的轮廓，仅在首次缓存船身时重映射色板。
    const tools = {};
    for (const key of Object.keys(b)) tools[key] = (col, ...args) => b[key](tidePaint[col] || col, ...args);
    if (hull === 1) {
      reinforced(tools);
      l(lilac, -30, -15, -27, -15, -20, -10);
      l(tide, -24, 1, -17, 1, -14, 4, -4, 4, -1, 7, 8, 7);
      l(tide, -27, 12, -19, 7, -11, 7, -8, 10, 0, 10);
      l(lilac, 6, 11, 15, 10, 26, 6);
      l(ice, -12, -15, -10, -18, -7, -18);
      d(white, -21, 1, 3);
    } else {
      escort(tools);
      for (const y of [-9, 8]) {
        l(tide, -30, y - 4, -21, y - 4, -18, y - 1, -13, y - 1);
        l(lilac, -29, y + 4, -18, y + 4, -14, y + 2);
        d(white, -28, y - 4, 4);
      }
      l(tide, 30, 5, 34, 5, 34, 7, 30, 11, 26, 11);
      l(lilac, 27, -9, 31, -8, 34, -4);
      d(ice, -10, -19, 5);
    }
  }
  // 原艇的动态螺旋桨和舷窗由 Sprites 制作，逐块描绘护板以免遮住动态部件。
  function tidePanels({ dot: d, line: l, poly: p }) {
    p(abyss, -24, -4, -12, -11, 7, -11, 1, -4, 1, 4, 7, 12, -10, 12, -24, 5);
    p(indigo, -24, -4, -12, -11, 6, -11, 1, -4, 1, 3, -4, 8, -16, 6, -24, 3);
    p(violet, -21, -5, -12, -11, 7, -11, 3, -8, -12, -7);
    d(violet, -10, -13, 16, 2);
    d(tide, -11, -11, 15);
    p(indigo, 18, -10, 23, -10, 30, -4, 32, 1, 23, 1);
    l(tide, 21, -9, 23, -9, 29, -3);
    l(lilac, 23, -7, 28, -2);
    d(abyss, -11, 10, 31, 3);
    d(violet, -9, 11, 23);
    d(indigo, 23, 1, 2, 8);
    d(ink, -12, -5, 9, 8);
    for (let i = -4; i < 2; i += 2) d(lilac, -11, i, 7);
    for (const x of [-20, -16]) {
      d(ink, x, -5, 3, 11);
      d(violet, x, -5, 2, 9);
      d(ice, x, -5, 1, 3);
    }
    l(tide, -24, 0, -18, 0, -13, 5, -6, 5, -3, 8, 2, 8);
    l(lilac, -14, 7, -8, 7, -5, 10, 4, 10);
    // 压力环上的月牙。
    for (let a = 0; a < 80; a++) {
      const theta = (a * PI) / 40;
      for (const r of [9.8, 10.4, 11]) d(r === 11 ? indigo : violet, 13 + round(r * cos(theta)), round(r * sin(theta)));
    }
    l(tide, 3, -2, 6, -7, 10, -10, 16, -10, 20, -7);
    l(lilac, 15, 10, 20, 7, 23, 2);
    d(white, 9, -10, 4);
    d(indigo, -31, -9, 4, 19);
    d(violet, -31, -9, 2, 19);
    d(tide, -31, -5, 4, 2);
    d(tide, -31, 6, 4, 2);
    for (const x of [-30, 18]) {
      d(indigo, x, 9, 12, 7);
      d(violet, x, 9, 12, 2);
      d(ink, x + 2, 11, 8, 4);
      d(tide, x + 1, 9, 8);
      for (let i = 0; i < 3; i++) d(tide, x + 3 + i * 2, 12, 1, 2);
    }
  }
  function moduleBadge({ dot: d, line: l, circle: o }, perk) {
    const color = dyes[perk];
    d(ink, -7, -6, 14, 12);
    d(steel, -6, -5, 12, 10);
    d(ink, -5, -4, 10, 8);
    if (perk === 'wake') {
      for (const x of [-4, 0]) for (let i = 0; i < 2; i++) l(color, x + i, -3, x + i + 3, 0, x + i, 3);
    } else if (perk === 'blast') {
      for (let j = 0; j < 3; j++) l(color, -3 + j * 3, -3, -2 + j * 2, 2);
      d(white, -2, 2, 5);
    } else if (perk === 'lamp') {
      o(color, 0, -1, 3);
      d(white, -1, -3, 2, 4);
      d(gold, -2, 3, 5);
    } else if (perk === 'eye') {
      l(gold, -5, 0, -2, -3, 2, -3, 4, 0, 2, 3, -2, 3, -5, 0);
      o(color, 0, 0, 2);
      d(white, -1, -1);
    } else {
      d(color, -4, -3, 3, 5);
      d(color, 1, -3, 3, 5);
      d(color, -3, 1, 6, 2);
      d(white, -4, -3, 3);
      d(white, 1, -3, 3);
    }
  }
  // 艇腹收拢两组爪臂。发射后，对应的状态灯熄灭，冲刺充能后恢复。
  function sockets({ dot: d, line: l, circle: o }, level, left) {
    const color = level === 2 ? '#de9aff' : cyan;
    for (let i = 0; i < 2; i++) {
      const x = -9 + 19 * i,
        v = i < left ? color : steel;
      d(ink, x - 7, 11, 15, 7);
      d(steel, x - 6, 12, 13, 5);
      d(ink, x - 5, 13, 11, 3);
      d(v, x - 4, 13, 9, 2);
      d(white, x - 4, 13, 3);
      for (const j of [-1, 1]) {
        for (let k = -1; k <= 1; k++) l(k === 0 ? v : ink, x + j * 5 + k, 16, x + j * 5 + k, 18, x + j * 2 + k, 21);
      }
      if (level === 2) {
        o(ink, x, 18, 3);
        o(gold, x, 18, 2);
        o(v, x, 18, 1);
        d(white, x, 17);
      }
    }
  }
  function vessel(c, x, y, t, scale, kit) {
    const {
      hullLevel: hull = 0,
      livery = false,
      clawLevel: claw = 0,
      perk = '',
      boons = [],
      gear = 0,
      dash = false,
      clawLeft = 2,
    } = kit;
    const color = dye(perk, boons, livery),
      pulse = 0.5 + 0.5 * cos(5 * t);
    const sonar = kit.pulseUnlocked ?? (gear >= 2 || boons.includes('charge'));
    if (!hull) {
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      if (kit.preview) {
        // 收起场景用的探照灯光束和尾部气泡，避免在改装面板露出硬切边。
        c.beginPath();
        c.rect(-76, -58, 151, 92);
        c.rect(-14, 32, 28, 8);
        c.clip();
      }
      globalThis.Sprites.sub(c, 0, 0, t, { thruster: true, magnet: gear >= 1 && !perk, sonar, jet: dash ? 1 : 0 });
      c.restore();
    }
    start(c, x, y, scale);
    const b = brush(c),
      { dot: d, line: l, circle: o } = b;
    if (livery) {
      if (hull) stamp(c, 'tide-' + hull, 82, 48, (tools) => paintedHull(tools, hull));
      else {
        stamp(c, 'tide-base', 82, 48, tidePanels);
        if (gear >= 1 && !perk) {
          // 原装爪绞盘与吸珠配件分别使用线轴和磁铁图形。
          d(ink, -12, -5, 9, 8);
          for (const u of [-11, -9, -7, -5]) d(tide, u, -4, 1, 5);
          d(ice, -11, -3, 7);
        }
      }
      // 三款都在舷侧保留潮光，战斗时同样可辨。
      c.save();
      c.translate(hull === 2 ? -24 : -18, hull === 2 ? -13 : 0);
      glow(c, tide, 10, 0.2 + 0.34 * pulse);
      d(white, -1, 0, 3);
      if (pulse > 0.6) d(white, 0, -1, 1, 3);
      c.restore();
    } else if (hull) {
      stamp(c, hull === 2 ? 'escort' : 'reinforced', 82, 48, hull === 2 ? escort : reinforced);
    }
    if (hull) {
      if (sonar) {
        const v = hull === 2 ? -19 : -16;
        d(ink, 5, v, 5, 7);
        d(alloy, 6, v + 1, 3, 6);
        o(ink, 8, v, 4);
        o(steel, 8, v, 3);
        l(aqua, 6, v + 2, 10, v - 2, 13, v - 2);
        if (pulse > 0.32) l(aqua, 14, v - 4, 16, v - 3, 17, v - 1);
        if (pulse > 0.74) l(cyan, 15, v - 6, 18, v - 4, 19, v - 1);
      }
      if (gear >= 1 || claw) {
        d(ink, -7, 10, 14, 7);
        d(steel, -6, 11, 12, 4);
        for (let i = -5; i <= 4; i += 3) d(aqua, i, 12, 2, 2);
      }
    }
    if (perk || hull) {
      c.save();
      c.translate(hull === 2 ? -5 : -7, 0);
      if (perk) stamp(c, 'perk-' + perk, 16, 14, (tools) => moduleBadge(tools, perk));
      else {
        o(ink, 0, 0, 5);
        o(steel, 0, 0, 4);
        o(deep, 0, 0, 3);
        o(sky, 0, -1, 2);
        d(ice, -2, -2, 3);
      }
      c.restore();
    }
    if (claw) stamp(c, 'claw-' + claw + '-' + clawLeft, 38, 46, (tools) => sockets(tools, claw, clawLeft));
    // 航次祝福逐盏点亮。装备的颜色同时反映在引擎、舷徽与冲刺尾流。
    if (boons.length) {
      const u = hull === 2 ? -28 : -25,
        v = hull === 2 ? 0 : 6,
        n = Math.min(4, boons.length);
      d(ink, u - 1, v - 2, 4 * n + 1, 5);
      for (let i = 0; i < n; i++) {
        d(lamps[boons[i]] || mint, u + 4 * i, v - 1, 3, 3);
        d(white, u + 4 * i, v - 1, 2);
      }
    }
    if (hull || perk || boons.length) {
      for (const v of hull === 2 ? [-9, 8] : [0]) {
        const u = hull === 2 ? -38 : hull ? -36 : -35;
        c.save();
        c.translate(u, v);
        glow(c, color, 12, 0.38 + pulse * 0.26);
        for (let j = -2; j <= 2; j++) {
          const len = round(7 + 2 * sin(t * 25 + j) - 2 * Math.abs(j));
          d(color, -len, j, len + 1);
          if (Math.abs(j) < 2) d(white, -len + 2, j, len - 1);
        }
        c.restore();
      }
    }
    c.restore();
  }
  function grapple(c, level, t, closed) {
    if (!level) return globalThis.Sprites.hook(c, 0, -6, t, true, closed, true);
    const color = level === 2 ? '#dd94ff' : aqua,
      v = closed ? 5 : 9;
    start(c, 0, -6, 0.84);
    const { dot: d, line: l, circle: o } = brush(c);
    glow(c, color, 19, 0.6);
    d(ink, -4, -13, 9, 9);
    d(steel, -3, -12, 7, 8);
    d(white, -2, -12, 2, 6);
    for (const i of [-1, 1]) {
      for (const offset of [0, 4]) {
        const x = (v + offset) * i,
          tip = (closed ? offset : 4 + offset) * i;
        for (let k = -2; k <= 2; k++)
          l([ink, steel, silver, color, ink][k + 2], i * (4 + offset) + k, -5, x + k, 0, x + k, 5, tip + k, 10);
        o(ink, x, 1, 2);
        o(color, x, 1, 1);
      }
    }
    d(ink, -11, -8, 23, 7);
    d(steel, -10, -7, 21, 5);
    for (let i = -9; i < 10; i += 3) d(color, i, -6, 2, 3);
    o(ink, 0, -4, 5);
    o(level === 2 ? gold : alloy, 0, -4, 4);
    o(deep, 0, -4, 3);
    o(color, 0, -4, 2);
    d(white, -1, -5, 2);
    if (level === 2)
      for (const i of [-1, 1]) {
        const y = round(2 * sin(t * 26));
        l(color, 12 * i, -8, 15 * i, -4 + y, 12 * i, -2, 16 * i, 3 - y, 13 * i, 7);
      }
    c.restore();
  }
  globalThis.ReefArt = { animal, node, vessel, grapple, dye, signalColor: (event) => signals[signalKind(event)][0] };
})();
