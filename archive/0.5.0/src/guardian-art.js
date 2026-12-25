// 秘宫守护者。背景、面甲和石板只栅格化一次，触须沿会呼吸的样条逐帧绘制。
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
  const skins = [
    ['#231340', '#472469', '#7941a6', '#ac6ed3', '#e1a5ed', '#fd8a91', '#59fcea'],
    ['#371533', '#762146', '#ad3357', '#e96165', '#ffad82', '#ff9974', '#ffd95d'],
    ['#0f2346', '#164d71', '#217e99', '#35bec2', '#7df6db', '#e38bda', '#df98ff'],
  ];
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
      // 每条边只访问它穿过的行。盘绕的腕足可能在一行里出现不止一次。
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
  const seals = ['sun', 'moon', 'wave'];
  function rune(c, id, tile = true) {
    const b = brush(c),
      { d, l, p, o } = b;
    // 斜切石板，纹样的轮廓和颜色都能区分。
    const shade = id === 'sun' ? '#8c4013' : id === 'moon' ? '#613490' : '#006571';
    const mid = id === 'sun' ? gold : id === 'moon' ? '#c28dff' : mint;
    const hi = id === 'sun' ? sun : id === 'moon' ? '#fff0ff' : '#d6ffff';
    if (tile) {
      p(ink, 5, 0, 27, 0, 32, 5, 32, 27, 27, 32, 5, 32, 0, 27, 0, 5);
      p('#20384e', 5, 1, 27, 1, 31, 5, 31, 26, 26, 31, 5, 31, 1, 26, 1, 5);
      p('#52738a', 6, 1, 26, 1, 31, 6, 31, 23, 26, 28, 6, 28, 1, 23, 1, 6);
      l('#aed5cf', 2, 9, 2, 5, 6, 1, 25, 1, 29, 5);
      p(ink, 6, 3, 26, 3, 29, 6, 29, 23, 25, 27, 6, 27, 3, 24, 3, 6);
      d('#395572', 6, 27, 20);
      d('#789ea4', 7, 28, 9);
      halo(c, 16, 14, 15, mid, 0.26);
      for (const i of [5, 26]) for (const j of [5, 24]) d(mid, i, j, 1);
    }
    if (id === 'sun') {
      for (let i = 0; i < 8; i++) {
        const u = cos((PI * i) / 4),
          v = sin((PI * i) / 4);
        for (let j = -1; j <= 1; j++)
          l(j === 0 ? hi : mid, 15 + u * 8 - v * j, 14 + v * 8 + u * j, 15 + u * 11, 14 + v * 11);
      }
      o(shade, 15, 15, 7);
      o(mid, 15, 14, 6);
      o(amber, 15, 14, 4);
      o(hi, 15, 14, 3);
      d(white, 13, 12, 3);
      d(hi, 10, 11, 2);
      d(white, 9, 14);
    } else if (id === 'moon') {
      p(shade, 17, 5, 12, 9, 12, 14, 17, 20, 22, 19, 26, 16, 25, 22, 21, 25, 14, 26, 8, 23, 5, 17, 6, 12, 10, 7);
      p(mid, 17, 4, 13, 9, 13, 14, 17, 18, 22, 18, 26, 15, 24, 20, 20, 23, 14, 24, 8, 21, 6, 16, 7, 11, 10, 7);
      l(hi, 7, 17, 7, 11, 11, 7, 15, 5, 12, 8, 10, 12, 10, 17, 13, 21);
      l(white, 8, 14, 9, 10, 12, 7);
      l('#ffe0ff', 15, 18, 18, 19, 22, 18, 24, 17);
      pin(b, 21, 10, hi, 3);
      d(mid, 18, 14, 2);
      d(mid, 24, 6);
    } else {
      p(shade, 4, 20, 9, 16, 12, 10, 17, 7, 22, 7, 27, 12, 21, 13, 19, 17, 24, 21, 28, 20, 24, 24, 19, 25, 12, 23, 5, 24);
      p(
        mid,
        4,
        19,
        8,
        16,
        12,
        9,
        17,
        6,
        23,
        7,
        27,
        12,
        22,
        10,
        18,
        12,
        17,
        16,
        21,
        20,
        26,
        19,
        24,
        22,
        18,
        23,
        12,
        21,
        5,
        23,
      );
      p('#239ac5', 8, 20, 14, 14, 16, 13, 16, 18, 20, 22, 13, 20);
      l(hi, 6, 18, 11, 11, 15, 7, 19, 6, 23, 7, 26, 11, 22, 9, 19, 9, 16, 11);
      l(white, 5, 20, 9, 17, 13, 17, 17, 19, 22, 20, 26, 18);
      d(hi, 7, 10, 2, 2);
      d(white, 10, 6, 2);
      d(white, 21, 14, 2, 2);
      d(mid, 24, 15, 2);
    }
  }
  function icon(c, id, x, y, scale = 1) {
    if (!seals.includes(id)) return;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.translate(-16, -16);
    c.imageSmoothingEnabled = false;
    stamp(c, id, 32, 32, (d) => rune(d, id));
    c.restore();
  }
  function shrine(c) {
    const { d, o, l, p } = brush(c);
    const sea = c.createLinearGradient(0, 0, 0, H);
    sea.addColorStop(0, '#095579');
    sea.addColorStop(0.5, '#042a54');
    sea.addColorStop(1, '#070e2b');
    d(sea, 0, 0, W, H);
    for (const x of [55, 139, 243]) halo(c, x, -13, 90, '#15d6d7', 0.38);
    for (let i = 0; i < 11; i++) {
      const x = (i * 137) % 360;
      p(i % 2 ? '#69fffd13' : '#69dfff12', x, 0, x + 13, 0, x - 17, 98, x - 55, 98);
    }
    // 遥远的残垣和坍塌拱廊。
    for (let i = 0; i < 24; i++) {
      const x = i * 14,
        y = 43 + floor(16 * sin(i * 27) + 10 * cos(i * 5));
      d('#092747', x, y, 9, 84);
      d('#124764', x + 1, y - 3, 8, 3);
      d('#185374', x + 2, y, 2, 21);
      if (i % 3) d('#072445', x, y + 3, 14, 6);
    }
    o('#061533', 160, 67, 75);
    o('#205572', 160, 67, 72);
    o(dark, 160, 67, 70);
    o('#12435a', 160, 67, 64);
    o('#28697b', 160, 67, 62);
    o('#061528', 160, 67, 60);
    halo(c, 160, 54, 74, '#12a9a6', 0.56);
    for (let i = 0; i < 42; i++) {
      const a = (i * TAU) / 42,
        x = cos(a),
        y = sin(a);
      l('#37747c', 160 + 62 * x, 67 + 62 * y, 160 + 70 * x, 67 + 70 * y);
      if (i % 2 === 0) d('#47c8b9', 159 + 66 * cos(a + 0.07), 66 + 66 * sin(a + 0.07), 2, 2);
    }
    for (const side of [-1, 1]) {
      c.save();
      if (side < 0) {
        c.translate(320, 0);
        c.scale(-1, 1);
      }
      for (const x of [6, 75]) {
        const y = x === 6 ? -26 : side < 0 ? -8 : -13;
        d('#061631', x - 6, y, 23, 135);
        for (let j = 0; j < 6; j++) {
          const v = y + 12 + j * 19;
          d('#163c54', x - 4, v, 19, 18);
          d('#275567', x - 2, v, 7, 18);
          d('#3c7482', x + 3, v, 2, 17);
          d('#091f3a', x + 8, v, 3, 18);
          d('#235169', x + 13, v, 2, 18);
          d('#1d444d', x - 3, v, 17, 2);
          d('#307476', x - 3, v, 12);
          if (j % 2) l(dark, x + 2, v, x + 8, v + 4, x + 4, v + 7, x + 6, v + 11);
        }
        for (const v of [y + 12, y + 30, y + 96]) {
          d('#061632', x - 9, v, 29, 8);
          d('#2d6568', x - 8, v + 1, 27, 4);
          d('#5d9a90', x - 8, v + 1, 20);
          for (let u = -6; u < 17; u += 5) d('#113248', x + u, v + 2, 3, 3);
        }
        l('#267f77', x + 7, 0, x + 4, 5, x + 4, 13, x, 19);
        l('#3b9a80', x + 8, 0, x + 5, 6, x + 5, 11);
      }
      for (let i = 0; i < 10; i++) {
        const y = i * 5,
          x = 25 + round(2 * sin(i * 0.25));
        d(dark, x - 1, y, 4, 5);
        d('#3e7a85', x, y, 2, 4);
        if (i % 2) d('#0a3e55', x, y + 1, 2, 2);
      }
      d(ink, 19, 46, 16, 4);
      d('#3c6473', 20, 46, 13, 2);
      p(ink, 19, 49, 34, 49, 33, 63, 26, 69, 20, 63);
      d('#9c582d', 21, 50, 11, 11);
      d(gold, 23, 51, 7, 10);
      d(sun, 25, 51, 3, 10);
      d(ink, 20, 54, 13);
      d(bronze, 24, 61, 6, 2);
      d(gold, 25, 64, 3);
      for (let k = 0; k < 5; k++) {
        const x = round(4 + k * 7),
          v = round(98 + 6 * sin(k * 99));
        p('#07132b', x - 13, 133, x - 4, v, x + 7, v - 6, x + 14, v + 13, x + 19, 127);
        l('#225069', x - 4, v, x + 7, v - 6, x + 10, v);
      }
      c.restore();
    }
    for (let i = 0; i < 6; i++) {
      const x = 113 - i * 17,
        v = 101 + 6 * i,
        w = 320 - 2 * x;
      d(ink, x, v, w, 8);
      d('#1b4255', x + 1, v, w - 2, 3);
      d('#3d7070', x + 2, v, w - 4);
      for (let j = 0; j < w; j += 27) d(ink, x + j, v, 2, 4);
    }
  }
  // 四对触须各有不同的盘绕轨迹。第四个参数控制近端与吸盘末端的摆幅。
  const limbs = [
    [
      [18, 68, 10, 0],
      [49, 61, 9, 1],
      [83, 52, 8, 3],
      [99, 22, 6, 7],
      [117, 18, 5, 8],
      [126, 29, 4, 7],
      [120, 38, 3, 7],
      [114, 35, 1, 6],
    ],
    [
      [15, 72, 15, 0],
      [60, 85, 14, 2],
      [103, 75, 12, 4],
      [132, 54, 9, 8],
      [148, 63, 7, 8],
      [146, 80, 5, 6],
      [135, 84, 4, 6],
      [131, 76, 2, 5],
      [135, 73, 1, 5],
    ],
    [
      [16, 79, 14, 0],
      [36, 96, 13, 1],
      [68, 103, 11, 3],
      [100, 99, 10, 4],
      [116, 108, 8, 4],
      [110, 124, 6, 5],
      [91, 125, 4, 5],
      [88, 117, 2, 6],
      [96, 115, 1, 5],
    ],
    [
      [5, 77, 11, 0],
      [22, 83, 10, 1],
      [34, 102, 9, 2],
      [51, 116, 8, 2],
      [69, 115, 6, 3],
      [78, 103, 5, 4],
      [73, 94, 4, 4],
      [64, 96, 2, 4],
      [65, 101, 1, 4],
    ],
  ];
  function arm(c, t, skin, k, side, lift, attack) {
    const { p, d } = brush(c);
    const points = limbs[k].map(([x, y, r, w], j) => {
      const q = t * 2.25 + 0.58 * j + side * 1.35 + k * 2.6,
        jolt = attack * w;
      return [
        x + w * cos(q * 0.83) * 0.6 - jolt * 0.65,
        y + w * 0.59 * sin(q) - lift * w * (k === 0 ? 1.2 : 0.85) + jolt * (k < 2 ? 3 : 1.6),
        r,
      ];
    });
    const curve = [];
    for (let j = 0; j < points.length - 1; j++) {
      const a = points[max(0, j - 1)],
        b = points[j],
        n = points[j + 1],
        u = points[min(points.length - 1, j + 2)];
      for (let f = 0; f < 1; f += 0.25) {
        const val = (z) =>
          b[z] +
          0.5 * f * (n[z] - a[z] + f * (2 * a[z] - 5 * b[z] + 4 * n[z] - u[z] + f * (-a[z] + 3 * b[z] - 3 * n[z] + u[z])));
        curve.push([val(0), val(1), val(2)]);
      }
    }
    curve.push(points[points.length - 1]);
    for (let j = 0; j < curve.length; j++) {
      const a = curve[max(0, j - 1)],
        b = curve[min(curve.length - 1, j + 1)];
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = max(0.1, hypot(dx, dy));
      curve[j].push(-dy / len, dx / len);
    }
    function ribbon(col, start, end, extra = 0) {
      const flat = [];
      for (let i = 0; i < curve.length * 2; i++) {
        const reverse = i >= curve.length;
        const [x, y, r, a, b] = curve[reverse ? 2 * curve.length - 1 - i : i];
        const h = reverse ? r * end + extra : r * start - extra;
        flat.push(round(x + a * h), round(y + b * h));
      }
      p(col, ...flat);
    }
    ribbon(ink, -1, 1, 1.5);
    ribbon(skin[0], -1, 1);
    ribbon(skin[1], -0.98, 0.55);
    ribbon(skin[2], -0.91, -0.08);
    ribbon(skin[3], -0.81, -0.59);
    ribbon(skin[4], -0.79, -0.74);
    ribbon(skin[5], 0.51, 0.84);
    let gap = 0;
    for (let i = 1; i < curve.length - 1; i++) {
      const [x, y, r, a, b] = curve[i],
        prev = curve[i - 1];
      gap += hypot(x - prev[0], y - prev[1]);
      if (gap < max(3, r * 0.73)) continue;
      gap = 0;
      const h = max(1, round(0.25 * r)),
        u = x + 0.73 * r * a,
        v = y + 0.73 * r * b;
      stamp(
        c,
        skin[0] + h,
        12,
        12,
        (ctx) => {
          const b = brush(ctx);
          b.o(skin[0], 6, 6, h + 1);
          b.o(skin[5], 6, 6, h);
          if (h >= 2) b.o(skin[1], 6, 6, h - 1);
          b.d(sun, 5, 6 - h, 2);
        },
        round(u) - 6,
        round(v) - 6,
      );
      if (i % 3 === 0) d(skin[6], x - a * 0.48 * r, y - b * 0.48 * r, 2, 1);
      else d(skin[3], x - a * 0.43 * r, y - b * 0.43 * r);
    }
  }
  function both(c, paint) {
    c.save();
    paint(1);
    c.scale(-1, 1);
    paint(-1);
    c.restore();
  }
  function mantle(c, index, skin) {
    c.save();
    c.translate(52, 0);
    const { d, p, o, l } = brush(c);
    const [base, middle, light, lit, rim, , aura] = skin;
    o(ink, 0, 54, 42, 43);
    o(base, 0, 54, 40, 41);
    o(middle, 0, 45, 37, 33);
    o(light, 0, 40, 35, 27);
    o(lit, -3, 38, 30, 24);
    o(light, 2, 45, 31, 22);
    o(base, 0, 84, 27, 16);
    both(c, () => {
      // 颅顶后方由种子选择弯角、棘冠或扇形鳍。
      if (index === 0) {
        p(ink, 26, 33, 37, 28, 44, 14, 47, 14, 47, 34, 37, 50);
        p(middle, 29, 34, 38, 30, 45, 18, 45, 33, 37, 47);
        l(rim, 30, 33, 39, 29, 45, 18);
        l(lit, 37, 40, 43, 32, 44, 24);
      } else if (index === 1) {
        for (let i = 0; i < 3; i++) {
          const x = 22 + 6 * i,
            y = 22 + 8 * i;
          p(ink, x - 6, y + 3, x + 9, y - 12, x + 6, y + 18, x - 4, y + 22);
          p(light, x - 4, y + 3, x + 7, y - 8, x + 5, y + 14, x - 2, y + 17);
          l(rim, x - 4, y + 3, x + 7, y - 8);
        }
      } else {
        p(ink, 29, 30, 49, 21, 46, 34, 51, 34, 44, 47, 49, 47, 39, 60, 31, 45);
        p(middle, 30, 32, 47, 24, 43, 36, 48, 36, 40, 49, 44, 49, 37, 56);
        l(rim, 32, 32, 47, 24, 35, 41, 46, 37);
      }
      p(base, 6, 21, 18, 16, 33, 25, 40, 39, 40, 52, 32, 47, 25, 33);
      p(light, 9, 21, 16, 18, 29, 24, 36, 33, 38, 44, 31, 37, 24, 27);
      l(rim, 11, 19, 17, 18, 27, 23, 34, 31);
      l(lit, 32, 32, 37, 43, 37, 47);
      for (const [x, y, r] of [
        [34, 40, 2],
        [31, 35, 1],
        [26, 40, 2],
        [29, 46, 1],
        [37, 49, 2],
        [34, 52, 1],
      ]) {
        o(middle, x, y, r);
        d(rim, x - 1, y - r, 2);
      }
      // 深褶和延伸到触须的缘膜。
      p(ink, 0, 65, 11, 53, 32, 49, 40, 43, 47, 64, 44, 76, 33, 89, 23, 90, 12, 84, 0, 85);
      p(middle, 10, 74, 34, 60, 42, 54, 45, 66, 40, 78, 32, 85, 23, 86, 7, 81);
      p(light, 23, 79, 35, 69, 42, 56, 42, 68, 36, 79, 27, 84, 18, 82);
      l(rim, 39, 68, 34, 75, 26, 79, 19, 79);
      l(base, 18, 84, 32, 83, 40, 76);
      p(ink, 1, 62, 13, 51, 37, 49, 42, 43, 43, 59, 37, 71, 27, 77, 12, 77, 2, 72);
      p(middle, 0, 44, 13, 43, 23, 51, 34, 50, 40, 46, 37, 54, 22, 61, 11, 64, 2, 73);
      p(light, 0, 44, 13, 45, 25, 53, 35, 50, 23, 57, 9, 61, 1, 68);
      l(lit, 3, 63, 13, 56, 22, 55, 32, 52, 39, 48);
      l(rim, 14, 56, 22, 55, 30, 52);
      // 青铜眉冠镶入头部，不同方向的边缘高光。
      p(ink, 0, 12, 14, 11, 26, 6, 23, 24, 19, 36, 0, 52);
      p(bronze, 0, 14, 14, 13, 24, 9, 21, 23, 15, 36, 0, 49);
      p(gold, 2, 15, 15, 14, 23, 10, 18, 23, 14, 29, 3, 41);
      p(base, 4, 19, 14, 17, 19, 14, 15, 23, 11, 28);
      l(sun, 1, 15, 15, 14, 23, 10);
      l(amber, 21, 19, 17, 27, 10, 35);
      l(ink, 7, 40, 16, 37, 21, 29);
      l(gold, 7, 41, 17, 38, 22, 29);
      l(aura, 10, 45, 20, 41, 24, 33);
      d(white, 20, 40, 2);
      d(aura, 21, 46, 2, 2);
      d(aura, 25, 43, 2);
    });
    p(ink, 0, 2, 14, 21, 0, 46, -14, 21);
    p(amber, 0, 5, 12, 21, 0, 43, -12, 21);
    p(gold, 0, 5, 10, 21, 0, 39, -10, 21);
    p(ink, 0, 10, 8, 22, 0, 36, -8, 22);
    l(sun, -9, 19, 0, 6, 4, 12);
    p(light, 0, 60, 7, 69, 5, 80, 0, 88, -5, 80, -7, 69);
    p(middle, 0, 68, 5, 71, 4, 80, 0, 84, -4, 80, -5, 71);
    l(lit, -4, 70, 0, 65, 4, 70);
    d(aura, -1, 53, 3, 4);
    d(rim, 0, 59);
    // 触须之间露出角质喙。
    p(ink, -10, 83, 0, 79, 10, 83, 6, 94, 0, 105, -7, 94);
    p(bronze, -6, 85, 0, 82, 7, 85, 4, 94, 0, 101);
    p(gold, -6, 85, 0, 82, 5, 84, 1, 89, 0, 95);
    l(sun, -5, 85, 0, 82, 4, 84);
    c.restore();
  }
  function face(c, t, skin, warning, hp, hit) {
    const b = brush(c),
      { d, p, l, o } = b;
    const fire = warning ? '#ff3229' : '#ff8c21',
      focus = warning ? '#ff4955' : skin[6];
    const flash = (1 + sin((warning ? 9 : 3) * t)) / 2,
      blink = !warning && (t + 1) % 5.5 < 0.11;
    halo(c, 0, 22, 23, focus, 0.46 + 0.38 * flash);
    p(focus, 0, 12, 6, 22, 0, 34, -6, 22);
    p(sun, 0, 16, 2, 23, 0, 29, -3, 22);
    l(white, -4, 21, 0, 14);
    d(white, -2, 20, 3, 4);
    if (hp < 0.7) l(ink, -21, 20, -14, 23, -16, 29, -12, 32);
    if (hp < 0.4) {
      l(ink, 16, 20, 23, 26, 22, 31, 30, 34, 27, 40);
      l(amber, 20, 25, 21, 25, 24, 30);
    }
    both(c, (side) => {
      halo(c, 20, 65, 24, fire, 0.52 + 0.23 * flash);
      if (blink) {
        l(gold, 7, 70, 16, 66, 28, 60, 35, 58);
        return;
      }
      const u = 18 + side * round(1.5 * sin(t * 1.2));
      p('#6b1638', 4, 69, 13, 62, 35, 55, 38, 54, 34, 66, 28, 73, 16, 76, 7, 73);
      p(fire, 5, 69, 15, 62, 36, 56, 33, 66, 26, 72, 14, 75);
      p(warning ? '#ff7458' : gold, 7, 69, 17, 63, 35, 57, 31, 65, 25, 70, 15, 73);
      p(warning ? '#ffecd2' : sun, 10, 69, 18, 64, 33, 58, 29, 65, 21, 70, 15, 71);
      o(warning ? '#d10e31' : '#ee5223', u, 67, 5, 5);
      p(ink, u, 61, u + 3, 65, u + 1, 72, u - 1, 72, u - 3, 65);
      d(white, u - 1, 64, 2, 2);
      l(white, 14, 64, 20, 61, 30, 58);
      l(ink, 6, 68, 13, 63, 23, 59, 34, 56);
      if (warning) {
        d('#ff3c4aa3', 31, 64, 31, 1);
        d('#ff938988', 64, 64, 8);
      }
    });
    if (hit < 0.32) {
      const f = hit / 0.32;
      halo(c, 0, 39, 44, white, 0.64 * (1 - f));
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12 + 0.32,
          r = 13 + 40 * f;
        pin(b, cos(a) * r, 43 + sin(a) * r, gold, round(3 - 2 * f));
      }
    }
  }
  function reward(c, t, age, seal) {
    const b = brush(c),
      { d, l, p, o } = b;
    const f = ease((age - 0.24) / 0.75);
    if (!f) return;
    c.save();
    c.globalAlpha = f;
    const y = round(110 - 45 * f - 4 * sin(t * 3));
    for (let i = 0; i < 13; i++) {
      const a = (TAU * i) / 13 + t * 0.2,
        r = (72 + 20 * sin(i)) * f;
      p(
        i % 2 ? '#fac84b40' : '#fceb6e24',
        160,
        y,
        160 + cos(a) * r,
        y + sin(a) * r,
        160 + cos(a + 0.22) * r,
        y + sin(a + 0.22) * r,
      );
    }
    halo(c, 160, y, 85, '#ffbe32', 0.82);
    c.translate(160, y);
    o(ink, 0, 0, 28);
    o(bronze, 0, 0, 26);
    o(gold, 0, -1, 25);
    o(amber, 0, 0, 22);
    o(ink, 0, 0, 20);
    o(seal === 'moon' ? '#392564' : seal === 'wave' ? '#10415b' : '#632437', 0, 1, 18);
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12;
      o(sun, round(23 * cos(a)), round(23 * sin(a)), 1);
    }
    if (seals.includes(seal)) {
      c.save();
      c.imageSmoothingEnabled = false;
      c.scale(1.5, 1.5);
      stamp(c, 'seal-' + seal, 32, 32, (ctx) => rune(ctx, seal, false), -15, -14);
      c.restore();
    } else {
      // 未指定守印时使用八腕金印，宝石与王冠对应。
      both(c, () => {
        p(bronze, 0, -10, 10, -5, 15, -1, 13, 9, 8, 14, 0, 10);
        p(gold, 0, -13, 7, -8, 16, -10, 12, 5, 8, 12, 0, 8);
        l(sun, 1, -12, 7, -7, 15, -10);
        p(ink, 4, 1, 12, -2, 9, 4, 4, 5);
        l(mint, 5, 3, 10, 1);
        d(white, 8, 1, 2);
        l(ink, 3, 11, 6, 7, 8, 7, 10, 10);
        l(sun, 3, 12, 6, 8, 8, 8);
      });
      p(ink, 0, -19, 7, -7, 0, 1, -7, -7);
      p(mint, 0, -17, 5, -7, 0, -1, -5, -7);
      p(white, 0, -14, 2, -8, 0, -5, -2, -8);
      d(sun, -1, 4, 3, 9);
    }
    for (let i = 0; i < 18; i++) {
      const a = (TAU * i) / 18 + t * 0.3,
        r = 36 + 12 * sin(i * 7);
      pin(b, r * cos(a), r * sin(a), gold, 1 + round(2 * abs(sin(t * 3 + i))));
    }
    c.restore();
  }
  function scene(c, t, { hp = 1, max: limit = 1, warning = false, hit = 99, fury = 99, seed = 1, seal } = {}) {
    const index = ((seed >>> 0) + 2) % 3,
      skin = skins[index],
      dead = hp <= 0;
    const hurt = cap(1 - hit / 0.32),
      attack = dead ? 0 : cap(1 - fury / 0.47),
      sink = dead ? ease(hit / 0.68) : 0;
    const threat = !dead && (warning || attack > 0);
    stamp(c, 'shrine', W, H, shrine);
    const b = brush(c),
      { d, l, o } = b;
    for (let i = 0; i < 42; i++) {
      const x = (i * 149 + (seed % 71) + 5 * sin(t + i)) % 320,
        y = 136 - ((i * 61 + t * (3 + (i % 5))) % 136);
      d(i % 3 ? '#95ffe6aa' : '#c9f7ff6a', x, y, i % 4 ? 1 : 2);
    }
    for (const x of [26, 294]) halo(c, x, 55, 27, threat ? '#ff2d3f' : '#ff9e3c', 0.63 + 0.18 * sin(t * 5 + x));
    if (threat) {
      halo(c, 160, 39, 120, '#ff1845', 0.43 + 0.14 * sin(t * 8));
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 + t * 0.2;
        l('#ff6b6b99', 160 + 53 * cos(a), 67 + 53 * sin(a), 160 + 73 * cos(a + 0.07), 67 + 73 * sin(a + 0.07));
      }
    }
    if (sink < 1) {
      c.save();
      c.globalAlpha = 1 - sink;
      const shift = attack * 8 + hurt * 5;
      c.translate(
        160 + round(sin(t * 1.3) * 2 + cos(t * 75) * shift),
        round(1.8 * sin(t * 2) + sink * 89 + attack * 12 - hurt * 5),
      );
      const lift = threat ? 0.7 + 0.36 * sin(t * 7) : 0;
      const armPair = (k) => both(c, (side) => arm(c, t, skin, k, side, lift, attack));
      armPair(0);
      armPair(1);
      armPair(2);
      c.save();
      c.translate(-52, 0);
      stamp(c, 'mask-' + index, 104, 108, (ctx) => mantle(ctx, index, skin));
      c.restore();
      armPair(3);
      face(c, t, skin, threat, cap(hp / max(1, limit)), hit);
      c.restore();
    }
    if (attack > 0) {
      c.save();
      c.globalAlpha = attack;
      for (const side of [-1, 1]) {
        const start = 160 + 35 * side;
        for (let i = 0; i < 3; i++) {
          const x = start + i * 19 * side,
            z = round(5 * sin(t * 68 + i));
          l('#ff764e', x, 74, x + side * (26 + z), 90, x + side * 12, 100, x + side * 49, 135);
          l(sun, x, 75, x + side * (25 + z), 90, x + side * 11, 100, x + side * 48, 135);
        }
      }
      halo(c, 160, 136, 110, '#ff342e', 0.64);
      c.restore();
    }
    if (dead) reward(c, t, hit, seal);
    for (let i = 0; i < 15; i++) {
      const x = (i % 2 ? 0 : 260) + ((i * 37) % 56) + 4 * sin(i + t),
        y = 136 - ((t * (7 + (i % 6)) + i * 13) % 136);
      o('#a2e8ff6f', x, y, (i % 2) + 1);
      o('#093567a0', x, y, i % 2);
      d(white, x - 1, y - 1);
    }
  }
  let frame;
  function draw(c, t = 0, opts = {}) {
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
  globalThis.GuardianArt = { draw, icon };
})();
