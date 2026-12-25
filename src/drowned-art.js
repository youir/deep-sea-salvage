// 海底古迹，210×380 原生像素。静景仅在换海域或换种子时重绘，水流与生物独立运动。
(() => {
  'use strict';
  const { sin, cos, PI, round, floor, abs, max, min, sqrt } = Math;
  const W = 210,
    H = 380,
    TAU = 2 * PI;
  const palettes = {
    shoal: {
      water: ['#61e1d4', '#209eb0', '#126781', '#123f5d', '#0e294b', '#071429'],
      ray: '#a2ffeb',
      mist: '#2394a5',
      fire: '#50ffe3',
      ink: '#05162e',
      rock: ['#09213b', '#123650', '#1d5265', '#34787b', '#79bc96'],
      weed: ['#0c374a', '#156054', '#209475', '#56cb88'],
      coral: ['#833955', '#d26565', '#ff9f79'],
    },
    vent: {
      water: ['#54c7d3', '#267c96', '#33436a', '#4b2c54', '#662642', '#190e2a'],
      ray: '#bcedff',
      mist: '#844156',
      fire: '#ff8b32',
      ink: '#160e26',
      rock: ['#271731', '#45243a', '#703549', '#ad5244', '#f89756'],
      weed: ['#3c243d', '#7a3148', '#b84f44', '#ff8959'],
      coral: ['#a53c38', '#f26034', '#ffbc47'],
    },
    ice: {
      water: ['#9eeffc', '#46a7d7', '#265193', '#323577', '#222658', '#101435'],
      ray: '#c2faff',
      mist: '#487bc7',
      fire: '#a0fcff',
      ink: '#080f32',
      rock: ['#101e4b', '#22386e', '#30559b', '#478cbd', '#9ee6ee'],
      weed: ['#252758', '#39519b', '#4a8ebd', '#7ce7ed'],
      coral: ['#514293', '#977dea', '#dfb8ff'],
    },
    trench: {
      water: ['#4b7fa8', '#22386b', '#1b2050', '#1a143e', '#120b2c', '#060416'],
      ray: '#8fd2ff',
      mist: '#583b9e',
      fire: '#e07bff',
      ink: '#050414',
      rock: ['#0d0a26', '#1c1544', '#2f2466', '#4c3e8f', '#8d80d9'],
      weed: ['#1b113d', '#312066', '#4e3994', '#8e7dff'],
      coral: ['#5e1d6e', '#b543c7', '#ff9cff'],
    },
  };

  function brush(c) {
    function px(col, x, y, w = 1, h = 1) {
      c.fillStyle = col;
      c.fillRect(round(x), round(y), round(w), round(h));
    }
    function line(col, x, y, ...points) {
      c.fillStyle = col;
      for (let i = 0; i < points.length; i += 2) {
        const dx = points[i] - x,
          dy = points[i + 1] - y;
        const n = max(1, abs(dx), abs(dy));
        for (let j = 0; j <= n; j++) c.fillRect(round(x + (dx * j) / n), round(y + (dy * j) / n), 1, 1);
        x += dx;
        y += dy;
      }
    }
    function oval(col, x, y, rx, ry = rx) {
      for (let j = -ry; j <= ry; j++) {
        const w = floor((rx + 0.38) * sqrt(1 - (j / (ry + 0.4)) ** 2));
        px(col, x - w, y + j, 2 * w + 1);
      }
    }
    // 用整数扫描线画断帆、桁架和晶体的斜边，避免缩放产生细缝。
    function poly(col, ...pts) {
      const rows = [];
      for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
        const a = pts[i + 1],
          b = pts[j + 1];
        for (let k = max(0, Math.ceil(min(a, b))); k < min(H, max(a, b)); k++) {
          const x = round(pts[i] + (pts[j] - pts[i]) * ((k - a) / (b - a)));
          (rows[k] ||= []).push(x);
        }
      }
      rows.forEach((xs, y) => {
        xs.sort((a, b) => a - b);
        for (let i = 0; i < xs.length; i += 2) px(col, xs[i], y, xs[i + 1] - xs[i]);
      });
    }
    function glow(x, y, r, col, amount) {
      const gradient = c.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, col);
      gradient.addColorStop(1, col + '00');
      const a = c.globalAlpha;
      c.globalAlpha *= amount;
      px(gradient, x - r, y - r, 2 * r, 2 * r);
      c.globalAlpha = a;
    }
    return { px, line, oval, poly, glow };
  }
  function paint(c, type, seed) {
    const { px, line, oval, poly, glow } = brush(c);
    const P = palettes[type],
      hot = type === 'vent',
      ice = type === 'ice';
    const [dark, mid, rock, rim, edge] = P.rock;
    let r = seed ^ 0x67add5;
    const random = (lo, hi) => {
      r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
      return lo + floor((r / 4294967296) * (hi - lo + 1));
    };
    const water = c.createLinearGradient(0, 0, 0, H);
    P.water.forEach((color, i) => water.addColorStop([0, 0.13, 0.37, 0.58, 0.79, 1][i], color));
    px(water, 0, 0, W, H);
    glow(121, -4, 184, P.ray, 0.43);
    glow(96, 202, 121, P.mist, 0.32);
    const light = c.createLinearGradient(0, 0, 0, 247);
    light.addColorStop(0, P.ray + '66');
    light.addColorStop(0.5, P.ray + '22');
    light.addColorStop(1, P.ray + '00');
    for (const [x, w, drift] of [
      [49, 8, 51],
      [75, 4, 53],
      [91, 24, 56],
      [119, 6, 51],
      [134, 8, 53],
      [157, 30, 47],
      [190, 3, 46],
      [199, 15, 47],
    ]) {
      poly(light, x, 0, x + w, 0, x + w - drift + 9, 246, x - drift - 7, 246);
    }
    for (let i = 0; i < 380; i++) {
      const x = random(-10, 208),
        y = random(0, 36),
        w = random(2, 21);
      px(i % 3 ? P.ray + '46' : P.water[2] + '28', x, y, w);
      if (i % 4 === 0) px(P.ray + '43', x + w, y + 1, w / 2);
    }
    // 远处的山脊与横向残拱，留出出口前的大片明水。
    for (let layer = 0; layer < 3; layer++) {
      const col = [P.water[3] + '45', P.water[4] + '60', P.ink + '55'][layer];
      const silhouette = [0, 320];
      for (let x = 0; x <= 216; x += 8) {
        const y = 191 + 32 * layer - abs(105 - x) * 0.83 + random(-14, 15);
        silhouette.push(x, y, x + 5, y + random(-4, 4));
      }
      poly(col, ...silhouette, 215, 320);
      if (layer === 0) {
        for (let i = 0; i < 11; i++) {
          const x = 5 + 20 * i,
            y = 148 + round(7 * sin(i * 0.7));
          px(col, x, y, 5, 94);
          px(col, x - 2, y - 4, 9, 4);
          if (i === 5 || i === 8) continue;
          for (let k = 0; k < 16; k++) {
            const h = 3 + round(13 - sqrt(1 - ((k - 7.5) / 8) ** 2) * 13);
            px(col, x + 5 + k, y - 4, 1, h);
          }
        }
      }
    }
    for (let i = 0; i < 290; i++) px(P.ray + '40', random(1, 209), random(45, 315));
    function weed(x, y, len, col) {
      for (let i = 0; i < len; i++) {
        const u = x + round(sin(i * 0.45));
        px(col, u, y + i);
        if (i % 3 === 0) px(col, u + (i % 2 ? -1 : 1), y + i, 1, 2);
      }
    }
    function crystal(x, y, w, h, tilt, down = 1) {
      const a = x + tilt,
        b = y - down * h;
      poly(
        '#172a61',
        x - w - 1,
        y,
        x - w - 1 + tilt * 0.7,
        b + down * 6,
        a,
        b - 3 * down,
        a + w,
        b + down * 9,
        x + w,
        y,
      );
      poly('#367aba', x - w, y, a - w + 2, b + down * 7, a, b, x, y);
      poly('#3853a6', x, y, a, b, a + w - 1, b + down * 9, x + w - 1, y);
      poly('#68cfe5', x - w, y, a - w + 2, b + down * 7, a, b, x - 2, y);
      line('#beffff', a - w + 2, b + down * 7, a, b, a + w - 1, b + down * 9);
      line('#95e3f4', a, b, x - 1, y);
    }
    function pillar(x, y, w, h) {
      const top = y - h;
      px(P.ink, x - w, top, 2 * w + 1, h);
      px(mid, x - w + 1, top, 2 * w - 2, h - 1);
      px(rock, x - w + 1, top, 3, h - 1);
      for (let j = 0; j < h - 6; j += 10) {
        px(dark, x - w + 1, top + j, w * 2 - 1);
        px(rim, x - w + 2, top + j + 1, random(1, w));
        px(dark, x + 1, top + j + 2, 2, 7);
        if (!(j % 30)) line(dark, x - w + 2, top + j + 1, x - 1, top + j + 4, x - 3, top + j + 7);
      }
      for (const v of [top - 3, y - 6]) {
        px(P.ink, x - w - 2, v, 2 * w + 5, 6);
        px(rock, x - w - 1, v + 1, 2 * w + 3, 3);
        px(rim, x - w, v + 1, 2 * w);
        px(edge, x - w + 1, v, 3);
        px(mid, x - w + 1, v + 3, 2 * w);
      }
      if (!ice) weed(x + w - 1, top, random(9, 23), P.weed[1]);
    }
    // 沉船有两段断开的龙骨。破帆边缘与磨损木板分别按纤维方向绘制。
    function shipwreck() {
      const black = '#09233b',
        wood = '#204357',
        plank = '#325666',
        trim = '#59817b';
      const rope = '#173f53',
        sail = '#3d7980';
      function cable(x, y, u, v, drop) {
        for (let i = 0; i <= 94; i++) {
          const k = i / 94;
          px(rope, x + (u - x) * k, y + (v - y) * k + 4 * k * (1 - k) * drop);
        }
      }
      cable(44, 209, 103, 108, 26);
      cable(103, 111, 163, 180, 20);
      cable(103, 115, 146, 238, 29);
      cable(163, 180, 192, 224, 6);
      cable(70, 229, 36, 196, 15);
      poly(black, 65, 247, 100, 111, 106, 106, 105, 116, 107, 111, 73, 247);
      line(plank, 68, 244, 101, 115);
      line(trim, 67, 234, 94, 141);
      poly(black, 127, 240, 160, 179, 164, 176, 165, 182, 132, 241);
      line(plank, 132, 235, 161, 181);
      // 三块被海流撕开的帆布。
      poly(
        sail,
        56,
        125,
        126,
        145,
        116,
        160,
        114,
        177,
        119,
        190,
        108,
        186,
        107,
        179,
        104,
        184,
        94,
        179,
        90,
        158,
        90,
        178,
        81,
        176,
        77,
        171,
        76,
        176,
        68,
        173,
        65,
        163,
        65,
        171,
        58,
        169,
        54,
        153,
        53,
        164,
        49,
        159,
        48,
        143,
      );
      poly('#558989', 56, 127, 78, 134, 71, 146, 68, 159, 68, 170, 62, 169, 59, 147);
      poly('#285c6b', 123, 147, 114, 159, 113, 173, 118, 188, 110, 184, 105, 163, 110, 146);
      poly('#286173', 89, 146, 86, 155, 78, 157, 81, 151);
      poly('#286173', 57, 137, 55, 145, 60, 148);
      for (let j = 0; j < 7; j++) {
        const x = 61 + j * 9,
          y = 129 + round(j * 2.6);
        line('#2d6573', x, y, x - 6, y + 16, x - 5, y + 32);
      }
      poly(rope, 48, 121, 132, 144, 131, 148, 47, 124);
      line(trim, 49, 121, 131, 144);
      for (let j = 0; j < 5; j++) weed(52 + j * 19, 124 + round(j * 5.3), random(3, 9), '#21555e');
      poly(wood, 89, 119, 112, 125, 107, 131, 92, 127);
      line(trim, 88, 118, 112, 124);
      for (let j = 0; j < 5; j++) line(rope, 90, 142, 29 + j * 9, 215);
      for (let j = 0; j < 12; j++) {
        const y = 151 + j * 5;
        line(rope, 90 - round((y - 142) * 0.84), y, 90 - round((y - 142) * 0.34), y);
      }
      poly(
        '#3a7278',
        140,
        184,
        179,
        198,
        169,
        207,
        164,
        216,
        163,
        209,
        159,
        215,
        152,
        212,
        151,
        204,
        148,
        209,
        141,
        206,
        144,
        193,
        137,
        202,
      );
      line(rope, 135, 181, 184, 198);
      line(trim, 135, 180, 184, 197);
      for (let j = 0; j < 3; j++) weed(139 + j * 19, 183 + j * 7, 8, '#124c53');
      // 船尾楼、栏杆与半塌的窗格。
      poly(black, 17, 194, 56, 201, 53, 220, 75, 223, 79, 238, 14, 234);
      poly(wood, 21, 197, 53, 202, 50, 216, 24, 213);
      for (let i = 0; i < 5; i++) {
        const x = 24 + i * 5,
          y = 199 + i;
        px(black, x, y, 4, 10);
        px('#28717a', x + 1, y + 1, 2, 6);
        px('#4c938a', x + 1, y + 2, 1, 3);
        px(wood, x, y + 4, 4);
      }
      line(trim, 15, 193, 58, 200, 57, 202);
      line(trim, 21, 212, 55, 218);
      for (let i = 0; i < 10; i++) {
        const x = 60 + i * 7,
          y = 218 + i;
        if (i !== 5) px(black, x, y, 2, 13);
      }
      line(wood, 57, 217, 88, 222);
      line(wood, 105, 224, 128, 227);
      poly(
        black,
        12,
        210,
        90,
        229,
        135,
        234,
        129,
        242,
        142,
        243,
        125,
        248,
        129,
        262,
        120,
        256,
        115,
        275,
        45,
        280,
        22,
        252,
      );
      poly(wood, 18, 219, 86, 232, 123, 237, 107, 255, 114, 268, 64, 276, 38, 260);
      for (let i = 0; i < 7; i++) {
        const a = 24 + i * 3,
          y = 225 + i * 5;
        line(i === 1 ? trim : black, a, y, 103 + (i % 4) * 3, y + 15);
        line(plank, a + 3, y + 1, 101, y + 16);
      }
      for (let j = 0; j < 6; j++) {
        const x = 32 + j * 12,
          y = 239 + 2 * j;
        oval(black, x, y, 4);
        oval(trim, x, y, 3);
        oval('#0b2a40', x, y, 2);
      }
      poly(black, 76, 276, 79, 261, 85, 262, 88, 251, 99, 252, 95, 258, 106, 261, 102, 282);
      line(trim, 15, 211, 78, 227, 131, 234);
      line(plank, 15, 213, 78, 229, 131, 236);
      poly(
        black,
        121,
        279,
        137,
        268,
        131,
        260,
        145,
        247,
        136,
        245,
        144,
        238,
        171,
        222,
        167,
        214,
        199,
        195,
        180,
        219,
        174,
        247,
        155,
        273,
      );
      poly(wood, 139, 266, 152, 238, 173, 225, 169, 247, 151, 265);
      line(trim, 140, 238, 177, 218, 197, 198);
      for (let i = 0; i < 5; i++) line(plank, 144 - i, 245 + i * 4, 171 - i * 3, 230 + i * 5);
      for (let x = 24; x < 185; x += 9) {
        const y = x < 136 ? 213 + (x - 20) * 0.2 : 239 - (x - 139) * 0.58;
        weed(x, round(y), random(4, 15), '#12434b');
      }
      for (let i = 0; i < 3; i++) pillar(169 + i * 13, 282, 4, random(16, 29));
    }
    function sanctum() {
      // 熔岩庙由石阶层层升高，背后悬着断裂的日轮。
      const bronze = '#ad5a4d',
        ember = '#fb8442';
      glow(104, 165, 85, '#ff5620', 0.37);
      for (const [radius, col] of [
        [42, dark],
        [40, bronze],
        [38, mid],
        [33, bronze],
        [32, dark],
        [29, P.water[3]],
      ])
        oval(col, 105, 158, radius);
      for (let i = 0; i < 36; i++) {
        const a = (i * TAU) / 36,
          x = cos(a),
          y = sin(a);
        line(dark, 105 + x * 33, 158 + y * 33, 105 + x * 41, 158 + y * 41);
        if (i % 3) px(ember, 104 + x * 36, 157 + y * 36, 2, 2);
        else
          poly(
            mid,
            105 + x * 40 - y * 4,
            158 + y * 40 + x * 4,
            105 + x * 48,
            158 + y * 48,
            105 + x * 40 + y * 4,
            158 + y * 40 - x * 4,
          );
      }
      for (let i = 0; i < 7; i++) {
        const x = 14 + i * 10,
          y = 253 - 14 * i,
          w = 210 - 2 * x;
        px(dark, x, y, w, 23);
        px(mid, x + 1, y, w - 2, 15);
        for (let j = 0; j < w - 4; j += 8) {
          px(dark, x + j, y + 3, 2, 10);
          px(rock, x + j + 3, y + 4, 3, 4);
          px(bronze, x + j + 3, y + 4, 2);
        }
        px(dark, x - 3, y - 3, w + 6, 6);
        px(rock, x - 3, y - 3, w + 6, 2);
        px(rim, x - 2, y - 3, w + 4);
      }
      for (const side of [-1, 1]) {
        const x = 105 + side * 37;
        pillar(x, 241, 7, 70);
        pillar(105 + side * 57, 268, 7, 64);
        pillar(105 + side * 73, 277, 6, 43);
        poly(dark, x - 7, 168, x, 143, x + 7, 168);
        poly(rock, x - 3, 167, x, 150, x + 3, 167);
        for (let j = 0; j < 5; j++) {
          const y = 178 + j * 10;
          px(dark, x - 3, y - 1, 7, 7);
          line(bronze, x, y, x + 2, y + 2, x, y + 4, x - 2, y + 2, x, y);
        }
        let u = x + side * 7;
        for (let i = 0; i < 94; i++) {
          if (i % 14 === 0) u += side * 8;
          px('#893539', u, 193 + i, 6, 1);
          px('#dc492f', u + 1, 193 + i, 4, 1);
          px('#ff9f44', u + 1 + (i % 4 === 0 ? 1 : 0), 193 + i, 2);
          if (i % 14 === 0) px('#ffa349', u + 2, 193 + i, -side * 9, 2);
          if (i % 22 === 0) glow(u, 193 + i, 20, '#ff4516', 0.49);
        }
      }
      px(dark, 78, 177, 55, 65);
      poly('#170e26', 87, 245, 87, 198, 96, 184, 114, 184, 123, 198, 123, 245);
      line(bronze, 85, 238, 85, 197, 96, 182, 114, 182, 125, 197, 125, 238);
      for (let i = 0; i < 10; i++) {
        const w = 18 + 3 * i,
          y = 236 + i * 4;
        px(dark, 105 - w, y, w * 2, 5);
        px(rock, 105 - w, y, w * 2, 2);
        px(rim, 105 - w, y, w * 2);
        px(mid, 99 + (i % 3) * 7, y, 2, 3);
      }
      // 顶部嵌入石兽浮雕，双颊压着门楣。
      px(dark, 74, 173, 63, 5);
      px(bronze, 74, 173, 63);
      poly(dark, 83, 152, 95, 152, 105, 139, 115, 152, 127, 152, 122, 174, 112, 184, 98, 184, 88, 174);
      poly(rock, 87, 155, 96, 155, 105, 144, 114, 155, 123, 155, 120, 171, 111, 180, 99, 180, 90, 171);
      for (const side of [-1, 1]) {
        const x = 105 + side * 4;
        line(ember, x, 158, x + side * 5, 155, x + side * 11, 156);
        px(dark, x, 160, side * 11, 7);
        px(bronze, x + side * 2, 161, side * 6, 3);
        px(ember, x + side * 3, 161, side * 3);
        px(dark, x, 170, side * 7, 5);
        px(rock, x + side * 2, 171, side * 2, 3);
        px(ember, x + side * 7, 167, side * 3, 1);
      }
      line(bronze, 105, 155, 109, 167, 105, 171, 101, 167, 105, 155);
      glow(105, 233, 39, '#e95226', 0.3);
    }

    // 冰宫的玫瑰窗、尖拱与塔尖采用同一套冷色石材。
    function basilica() {
      function arch(x, y, w, h) {
        poly(dark, x - w, y, x - w, y - h + w, x, y - h - 4, x + w, y - h + w, x + w, y);
        poly('#215082', x - w + 3, y, x - w + 3, y - h + w, x, y - h + 1, x + w - 3, y - h + w, x + w - 3, y);
        line(rim, x - w, y - h + w, x, y - h - 4, x + w, y - h + w);
        px(mid, x - 1, y - h + 3, 2, h - 3);
        for (let k = 0; k < w; k += 4) line(rock, x - w + 3, y - h + w + k, x + w - 3, y - h + w + k);
      }
      glow(105, 160, 94, '#4ea0ff', 0.45);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const x = 105 + side * (43 + i * 16),
            top = 139 + i * 25 + side * 7;
          px(dark, x - 8, top, 17, 281 - top);
          px(mid, x - 7, top, 11, 281 - top);
          poly(dark, x - 11, top, x, top - 43, x + 11, top);
          poly('#2977ac', x - 8, top, x, top - 38, x + 2, top);
          line('#74c4d6', x - 9, top, x, top - 39);
          px(rim, x - 10, top, 21, 2);
          arch(x, top + 41, 6, 34);
          pillar(x, 278, 6, 226 - top);
        }
      }
      poly(dark, 62, 279, 62, 167, 105, 115, 148, 167, 148, 279);
      poly(mid, 68, 279, 68, 166, 105, 122, 142, 166, 142, 279);
      line(rim, 61, 165, 105, 114, 149, 165);
      line(rock, 68, 164, 105, 121, 142, 164);
      for (let j = 0; j < 9; j++) {
        const x = 71 + j * 8;
        px(rock, x, 195, 4, 63);
        px(rim, x, 195, 1, 39);
      }
      for (const [radius, col] of [
        [30, dark],
        [28, rim],
        [26, dark],
        [24, '#1a3476'],
      ])
        oval(col, 105, 167, radius);
      for (let k = 0; k < 12; k++) {
        const a = (k * TAU) / 12,
          u = cos(a),
          v = sin(a);
        poly(
          k % 2 ? '#4989ca' : '#6f77c4',
          105 + u * 5,
          167 + v * 5,
          105 + u * 15 - v * 3,
          167 + v * 15 + u * 3,
          105 + u * 23,
          167 + v * 23,
          105 + u * 15 + v * 3,
          167 + v * 15 - u * 3,
        );
        line('#74d8ef', 105 + u * 9, 167 + v * 9, 105 + u * 21, 167 + v * 21);
        oval('#6ab8d6', 105 + u * 27, 167 + v * 27, 1);
      }
      oval(dark, 105, 167, 7);
      oval('#449dcf', 105, 167, 5);
      glow(105, 167, 41, '#5ccfff', 0.4);
      arch(105, 270, 21, 68);
      for (const side of [-1, 1]) {
        arch(105 + side * 31, 269, 8, 53);
        pillar(105 + side * 21, 267, 4, 49);
        pillar(105 + side * 42, 261, 5, 98);
        for (let j = 0; j < 7; j++) {
          const x = 105 + side * (5 + j * 5),
            y = 120 + j * 6;
          crystal(x, y, 2, random(6, 15), 0, -1);
        }
      }
      for (let i = 0; i < 6; i++) {
        const x = 79 - 3 * i,
          y = 261 + 3 * i;
        px(rock, x, y, 210 - x * 2, 3);
        px(rim, x, y, 210 - x * 2);
      }
      for (const d of [-1, 1])
        for (let i = 0; i < 6; i++)
          crystal(105 + d * (62 + i * 6), 288, random(4, 12), random(28, 83), random(-14, 14));
    }

    if (hot) sanctum();
    else if (ice) basilica();
    else shipwreck();
    const haze = c.createLinearGradient(0, 100, 0, 303);
    haze.addColorStop(0, P.water[1] + '00');
    haze.addColorStop(0.43, P.water[2] + '33');
    haze.addColorStop(0.85, P.water[3] + '5c');
    haze.addColorStop(1, P.water[4] + 'b0');
    px(haze, 0, 100, W, 203);
    function boulder(x, y, w, h, lit = false) {
      poly(
        P.ink,
        x - w,
        y,
        x - w,
        y - h / 2,
        x - w + 4,
        y - h,
        x + w - 5,
        y - h - 1,
        x + w,
        y - h / 2,
        x + w,
        y,
      );
      poly(
        lit ? mid : dark,
        x - w + 1,
        y - 2,
        x - w + 2,
        y - h / 2,
        x - w + 5,
        y - h + 1,
        x + w - 6,
        y - h,
        x + w - 2,
        y - h / 2,
        x + 3,
        y - 3,
      );
      poly(
        lit ? rock : mid,
        x - w + 3,
        y - h / 2,
        x - w + 5,
        y - h,
        x + w - 6,
        y - h - 1,
        x + w - 3,
        y - h + 3,
        x + 2,
        y - h + 5,
      );
      line(lit ? edge : rim, x - w + 4, y - h, x + w - 6, y - h - 1);
      line(P.ink, x + 3, y - h, x, y - h + 3, x + 1, y - h + 5, x - 3, y - h + 9);
      px(rock, x - w + 4, y - h + 5, 2, 2);
    }
    function coral(x, y, len, tilt, depth) {
      const a = x + round(tilt * len),
        b = y - len;
      const col = P.coral;
      for (let i = 0; i < depth + 1; i++) line(col[0], x + i, y, a + i, b + 1);
      line(col[1], x, y, a, b);
      if (depth) {
        coral(a, b, round(len * 0.68), tilt * 0.45 + 0.58, depth - 1);
        coral(a, b, round(len * 0.83), tilt * 0.65 - 0.57, depth - 1);
      } else px(col[2], a - 1, b, 2, 2);
    }
    for (let i = 0; i < 20; i++) {
      const x = i * 12,
        y = round(289 + 4 * sin(i * 1.4));
      boulder(x, y, random(9, 16), random(9, 20));
    }
    const floorColor = c.createLinearGradient(0, 274, 0, 350);
    floorColor.addColorStop(0, mid);
    floorColor.addColorStop(0.6, dark);
    floorColor.addColorStop(1, P.ink);
    px(floorColor, 0, 281, 210, 99);
    for (let i = 0; i < 480; i++) {
      const x = random(0, 209),
        y = random(281, 334);
      px(i % 2 ? rock + '94' : P.ink + '82', x, y, random(1, 6));
    }
    for (let i = 0; i < 37; i++) {
      const x = random(0, 209),
        y = random(282, 316),
        w = random(1, 5);
      oval(dark, x, y, w, 2);
      px(rock, x - w + 1, y - 2, w + 1);
    }
    for (const side of [-1, 1]) {
      const at = (k) => (side < 0 ? k : 209 - k);
      pillar(at(22), 277, 6, side < 0 ? 92 : 57);
      for (let j = 0; j < 12; j++) {
        const x = at(random(-6, 4)),
          y = 135 + j * 16;
        boulder(x, y, random(12, 22), random(20, 42), true);
        if (j % 2 === 1) coral(at(8), y - 4, random(6, 10), -side * 0.6, 2);
      }
      for (let j = 0; j < 8; j++) {
        const x = at(j * 14),
          y = round(315 + 12 * sin(j * 1.7) + j * 2);
        boulder(x, y, random(13, 21), random(15, 28), j < 4);
        if (j === 1 || j === 4) coral(x, y - 14, random(9, 14), side * 0.44, 3);
        if (ice && j < 6) crystal(x, y - 13, random(5, 9), random(12, 28), -side * 6);
      }
      for (let j = 0; j < 5; j++) {
        const x = at(j * 8),
          h = random(19, 48);
        if (ice) {
          px(dark, x - 8, 0, 16, 49);
          crystal(x, 45, 8, h + 21, random(-4, 4), -1);
          crystal(x + 3, 0, 7, random(46, 62), -3, -1);
          crystal(x - 5, 0, 5, random(55, 73), 3, -1);
        } else {
          const bottom = 64 + h - j * 4;
          poly(dark, x - 12, 0, x + 12, 0, x + 8, bottom - 8, x, bottom, x - 9, bottom - 5);
          poly(mid, x - 5, 0, x + 6, 0, x + 4, bottom - 8, x, bottom - 2);
          line(rock, x + 6, 0, x + 4, bottom - 8, x, bottom - 2);
          weed(x, 55 + h - j * 4, random(11, 34), P.weed[1]);
        }
      }
    }
    for (let j = 0; j < 17; j++) boulder(j * 14, 356 + random(-9, 7), random(11, 21), random(23, 39));
    for (let j = 0; j < 14; j++) boulder(j * 16, 383, random(16, 26), random(30, 49));
    for (let j = 0; j < 8; j++) coral(j * 31, 377, random(9, 17), sin(j), 3);
    const shade = c.createLinearGradient(0, 313, 0, 380);
    shade.addColorStop(0, P.ink + '00');
    shade.addColorStop(1, P.ink + 'cd');
    px(shade, 0, 313, W, 67);
  }

  let cache;
  function canvas() {
    const img =
      typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(W, H) : document.createElement('canvas');
    img.width = W;
    img.height = H;
    return img;
  }
  function draw(c, s) {
    const type = s.mods?.biome === 'vent' ? 'vent' : s.mods?.biome === 'ice' ? 'ice' : 'shoal';
    const seed = s.seed >>> 0,
      frame = floor((s.t || 0) * 12);
    if (!cache || cache.type !== type || cache.seed !== seed) {
      const image = canvas();
      paint(image.getContext('2d'), type, seed);
      cache = { type, seed, image, water: canvas() };
    }
    // 海草和游鱼以 12 帧像素动画刷新，光照、玩家与镜头保持游戏原帧率。
    if (cache.frame !== frame) {
      const layer = cache.water.getContext('2d');
      layer.drawImage(cache.image, 0, 0);
      currents(layer, frame / 12, seed, type);
      cache.frame = frame;
    }
    c.save();
    c.imageSmoothingEnabled = false;
    c.drawImage(cache.water, 0, 0, 420, 760);
    c.restore();
  }
  function currents(c, t, seed, type) {
    const { px, glow } = brush(c),
      P = palettes[type];
    c.save();
    if (type === 'vent') {
      for (const side of [-1, 1]) {
        glow(105 + side * 47, 198, 26, '#fd662b', 0.17 + 0.09 * sin(t * 3 + side));
        for (let j = 0; j < 7; j++) {
          const f = (j * 0.62 + t * 0.2) % 1;
          px('#ffac5377', 105 + side * (47 + 5 * sin(j + t)), 204 - f * 30, 1, 2);
        }
      }
    } else if (type === 'ice') {
      glow(105, 167, 35, '#97eaff', 0.12 + 0.09 * sin(t * 1.6));
    } else {
      for (let i = 0; i < 5; i++) glow(25 + i * 5, 202 + i, 5, '#64ffda', 0.15 + 0.13 * sin(t * 1.2 + i));
    }
    for (let i = 0; i < 19; i++) {
      const u = round((i * 83 + 24) % 103) + 54,
        v = round(11 + (i % 4) * 4 + 2 * sin(i + t));
      px(P.ray + '87', u + sin(t * 0.47 + i) * 8, v, 7 + (i % 12));
    }
    // 远处洄游的小鱼群，大小和饱和度远低于前景角色。
    for (let i = 0; i < 9; i++) {
      const x = round((t * 6 + 20 + i * 9 + sin(i * 7) * 9 + (seed % 37)) % 286) - 34;
      const y = round(102 + ((i * 13) % 19) + 3 * sin(t + i));
      px(P.water[3] + '99', x, y, 4, 2);
      px(P.water[3] + '99', x - 1, y, 1, 1);
      px(P.water[3] + '99', x - 2, y - (i % 2), 1, 3);
    }
    for (let i = 0; i < 42; i++) {
      const f = (i * 0.618 + t * (0.038 + (i % 3) * 0.012)) % 1;
      const x = (((seed % 23) + i * 79) % 210) + 3 * sin(t + 7 * f + i),
        y = 320 - f * 271;
      c.globalAlpha = sin(f * PI) * (0.5 + 0.24 * sin(t * 2 + i));
      if (i % 7 === 0) {
        px(P.ray, x, y, 2);
        px(P.ray, x - 1, y + 1);
        px(P.ray, x + 2, y + 1);
        px(P.ray, x, y + 2, 2);
      } else px(P.ray, x, y);
    }
    c.globalAlpha = 1;
    for (const side of [-1, 1]) {
      for (let j = 0; j < 11; j++) {
        const x = 105 + side * (j < 8 ? 101 - j * 8 : 92);
        const y = j < 8 ? 307 + round(9 * sin(j * 1.6 + side)) + j * 3 : 177 + (j - 8) * 43;
        for (let m = 0; m < 3; m++) {
          const h = 13 + ((j * 11 + 5 * m + side * 3 + 19) % 24);
          const stalk = [];
          c.fillStyle = P.weed[m];
          for (let k = 0; k < h; k += 2) {
            const u = round(
              x + (m - 1 + side * 0.22) * 0.27 * k + (1 + k / h) * sin(k * 0.21 + t * 1.38 + j + m),
            );
            c.fillRect(u, y - k, 3, 3);
            stalk.push(u);
          }
          c.fillStyle = P.weed[m + 1];
          for (let k = 0; k < stalk.length; k++) {
            c.fillRect(stalk[k] + 1, y - k * 2, 1, 2);
            if (k % 3 === 0) c.fillRect(stalk[k] + 1, y - k * 2, k % 6 === 0 ? -3 : 4, 1);
          }
        }
        if (j % 2) {
          const f = 0.5 + 0.5 * cos(2.5 * t + j * 23 + side);
          glow(x, y - 20, 15, P.fire, 0.17 + 0.36 * f);
          for (let i = 0; i < 5; i++) {
            const u = x + 6 * sin(i * 4 + 0.3 * t),
              v = y - 22 + round(5 * cos(i * 8) + sin(t + i));
            px(P.fire, u, v, 2);
            if (f > 0.66) px('#edfff2', u, v - 1);
          }
        }
      }
    }
    c.restore();
  }

  // 船坞。检修台是独立的前景，中心留给本次出航的潜水员。
  let dockImage;
  function buildDock(c) {
    const { px, line, poly, oval, glow } = brush(c);
    const ink = '#050e25',
      dark = '#0a1a39',
      blue = '#183153',
      steel = '#32516c',
      rim = '#5c879a';
    const brass = '#b05b31',
      gold = '#ffab41',
      bright = '#ffe888',
      shine = '#ffffc9';
    const sky = c.createLinearGradient(0, 0, 0, 98);
    sky.addColorStop(0, '#030d2b');
    sky.addColorStop(0.51, '#12346b');
    sky.addColorStop(0.8, '#246698');
    sky.addColorStop(1, '#ed9f83');
    px(ink, 0, 0, W, H);
    px(sky, 0, 0, W, 98);
    for (let i = 0; i < 140; i++) {
      const x = (i * 71) % 210,
        y = (i * 39 + i * i * 3) % 79;
      px(i % 3 ? '#80bcdd' : '#ffffff', x, y);
    }
    glow(58, 57, 51, '#55d9ff', 0.44);
    glow(58, 57, 25, '#a2faff', 0.56);
    oval('#a4efff', 58, 57, 11);
    oval('#effff5', 58, 56, 10);
    oval('#c3ecec', 53, 58, 2);
    px('#c3ecec', 57, 63, 4);
    px('#c3ecec', 54, 61, 2);
    for (let i = 0; i < 28; i++) {
      const x = 13 + ((i * 67) % 178),
        y = 65 + ((i * 11) % 22);
      px(i % 3 ? '#92d7ec85' : '#2867a0bb', x, y, 8 + (i % 13));
      px('#c6e7ea52', x + 3, y + 1, 6);
    }
    // 三层岛屿、避风港灯塔和锚地。
    for (let i = 0; i < 3; i++) {
      const col = ['#3c6191', '#254775', '#14294e'][i];
      const p = [0, 98];
      for (let x = 0; x <= 210; x += 7) {
        const y = round(80 + i * 6 + 4 * sin(x * 0.08 + i) + 2 * cos(x * 0.34));
        p.push(x, y);
      }
      poly(col, ...p, 210, 98);
    }
    for (let i = 0; i < 40; i++) {
      const u = i * 6,
        v = 87 + ((i * 5) % 8);
      px('#0d2743', u, v, 5 + (i % 4), 97 - v);
      if (i % 3) px(i % 2 ? bright : '#6aeee4', u + 2, v + 3, 2);
    }
    poly(blue, 68, 90, 70, 76, 73, 76, 75, 90);
    px('#416987', 71, 77, 2, 11);
    px(ink, 68, 75, 7, 2);
    px(ink, 69, 71, 5, 4);
    px(bright, 70, 72, 3, 2);
    px(ink, 71, 68, 1, 4);
    glow(71, 73, 12, '#ffc150', 0.66);
    const sea = c.createLinearGradient(0, 96, 0, 129);
    sea.addColorStop(0, '#397896');
    sea.addColorStop(0.25, '#18547e');
    sea.addColorStop(1, '#09213e');
    px(sea, 0, 96, W, 34);
    for (let i = 0; i < 128; i++) {
      const x = (i * 43) % 210,
        y = 96 + ((i * 11) % 31);
      px(i % 3 ? '#66ceeb80' : '#0e3e67', x, y, 2 + (i % 11));
    }
    for (let y = 96; y < 118; y++) {
      const w = round(3 + (y - 96) * 0.21 + 3 * sin(y * 32));
      px('#8feaffb5', 58 - w + cos(y) * 4, y, w * 2);
    }
    // 右舷一艘停泊的拖轮。
    poly(ink, 131, 93, 152, 94, 165, 91, 165, 99, 157, 103, 138, 103);
    px(brass, 137, 100, 26, 2);
    px('#649ab0', 131, 93, 28);
    px(blue, 141, 85, 14, 9);
    px('#86babd', 141, 85, 14, 1);
    px(dark, 139, 84, 17, 2);
    px(dark, 143, 78, 4, 6);
    px(brass, 143, 80, 4, 2);
    px(ink, 150, 71, 1, 13);
    px(ink, 147, 76, 7);
    line(ink, 150, 71, 161, 91);
    for (let j = 0; j < 3; j++) px(j === 1 ? gold : bright, 143 + j * 4, 87, 2, 3);
    glow(148, 89, 11, '#ffaa43', 0.41);
    // 两侧吊机以桁架和悬垂吊钩框住港口。
    for (const sign of [-1, 1]) {
      const side = (k) => 105 + sign * (105 - k);
      const x = side(29),
        y = sign < 0 ? 56 : 48,
        arm = sign < 0 ? 21 : 31;
      poly(ink, x - 5, 98, x - 1, y, x + 3, y, x + 5, 98);
      px(blue, x, y, 2, 42);
      px(ink, x - 8, y + 12, 16, 9);
      px('#388095', x - 6, y + 13, 5, 3);
      px('#eebc67', x + 1, y + 13, 2, 3);
      const end = x - sign * arm;
      line(ink, x + sign * 13, y + 17, end, y - 5, x + sign * 10, y + 21);
      line(ink, x, y - 2, end, y - 5);
      for (let k = 0; k < arm + 9; k += 4)
        line(ink, end + sign * k, y - 5 + k * 0.63, end + sign * (k + 3), y + k * 0.63);
      line(dark, end + sign * 3, y - 3, end + sign * 3, y + 16, end + sign * 2, y + 17, end, y + 16);
      px(ink, end + sign * 2 - 1, y + 13, 3, 3);
      px(gold, end + sign * 2 - 1, y + 13, 3);
      // 仓库钢梁和锚链。
      const u = side(7);
      px(ink, u - 9, 0, 19, 138);
      px(blue, u - 6, 0, 12, 138);
      px(steel, u - sign * 4, 0, 2, 136);
      px(dark, u - 1, 0, 3, 136);
      for (let k = 0; k < 5; k++) {
        const v = 26 + k * 21;
        px(ink, u - 9, v, 19, 5);
        px(steel, u - 9, v, 19);
        for (const a of [-4, 4]) px(rim, u + a, v + 1, 2);
      }
      poly(ink, u, 18, side(50), 20, u, 69);
      poly(blue, u, 21, side(44), 21, u, 63);
      line(steel, u, 61, side(48), 20);
      for (let k = 0; k < 7; k++) {
        const v = 29 + k * 3;
        px(ink, side(18), v, 3, 4);
        px(steel, side(18) + 1, v, 1, 3);
      }
      for (let j = 0; j < 2; j++) {
        const a = side(18 + j * 4),
          b = side(83 + j * 4);
        for (let k = 0; k <= 64; k++) {
          const f = k / 64;
          px(j ? blue : ink, a + (b - a) * f, 26 + 4 * f * (1 - f) * (j ? 16 : 21));
        }
      }
      // 铜质壁灯与其下的护栏。
      const lamp = side(16);
      px(ink, lamp - 5, 64, 11, 16);
      px(brass, lamp - 3, 62, 7, 18);
      px(gold, lamp - 3, 66, 7, 10);
      px(bright, lamp - 2, 67, 5, 8);
      px(shine, lamp - 1, 68, 3, 6);
      for (const v of [64, 76]) {
        px(ink, lamp - 5, v, 11, 2);
        px(gold, lamp - 4, v, 9);
      }
      px(brass, lamp - 1, 79, 3, 2);
      glow(lamp, 70, 25, '#ff9630', 0.55);
      px(ink, side(15), 100, -sign * 51, 3);
      px(rim, side(15), 100, -sign * 51);
      px(blue, side(15), 109, -sign * 49, 2);
      for (let j = 0; j < 4; j++) {
        const a = side(15 + j * 16);
        px(ink, a, 99, 3, 21);
        px(steel, a, 99, 1, 20);
        px(brass, a, 101, 2, 3);
      }
    }
    // 头顶横梁与暖色吊灯。
    px(ink, 0, 0, W, 27);
    px(blue, 0, 17, W, 6);
    px(steel, 0, 23, W, 1);
    for (let i = 0; i < 13; i++) {
      px(dark, i * 18, 16, 3, 10);
      px(rim, 1 + i * 18, 18, 1, 2);
    }
    for (const x of [90, 118]) {
      px(ink, x, 25, 2, 17);
      px(steel, x, 28, 1, 10);
    }
    px(ink, 86, 38, 38, 7);
    px(brass, 88, 39, 34, 2);
    px(gold, 94, 40, 22);
    poly(ink, 81, 52, 88, 42, 121, 42, 129, 52);
    poly(steel, 84, 50, 89, 43, 120, 43, 126, 50);
    px(blue, 91, 44, 28, 5);
    for (let x = 95; x < 118; x += 4) px(ink, x, 44, 2, 4);
    px(ink, 81, 50, 48, 5);
    px(brass, 83, 51, 44, 2);
    px(gold, 84, 53, 42, 2);
    px(shine, 86, 53, 38, 2);
    // 下层防滑甲板与检修平台。
    px(ink, 0, 117, W, 86);
    for (let j = 0; j < 9; j++) {
      const v = 118 + j * 8;
      px(j < 3 ? blue : dark, 0, v, W, 7);
      px(steel, 0, v, W);
      for (let x = (j % 2) * 22; x < W; x += 53) {
        px(ink, x, v, 1, 7);
        px(rim, x + 2, v + 2, 2);
        px(dark, x + 5, v + 2, 28);
      }
    }
    for (const u of [10, 171]) {
      px(ink, u, 104, 28, 20);
      px(blue, u + 1, 105, 26, 15);
      px(rim, u + 1, 105, 26);
      px(steel, u + 2, 107, 23, 6);
      px(dark, u + 3, 108, 21, 4);
      for (let k = 0; k < 4; k++) px('#3d6d7b', u + 4 + k * 5, 109, 3, 2);
      px(brass, u + 2, 115, 7, 3);
      px(gold, u + 3, 115, 4);
    }
    poly(ink, 46, 131, 57, 117, 153, 117, 164, 131, 164, 146, 46, 146);
    poly(steel, 48, 131, 58, 118, 152, 118, 162, 131);
    poly('#67898d', 52, 129, 60, 119, 150, 119, 158, 129);
    poly('#4d535d', 58, 128, 63, 120, 147, 120, 152, 128);
    for (let i = 0; i < 10; i++) line('#a78f73', 67 + i * 8, 121, 65 + i * 8, 127);
    oval('#31293c', 105, 125, 27, 3);
    px(brass, 48, 131, 114, 3);
    px(bright, 49, 131, 112);
    px(blue, 48, 135, 114, 8);
    px(steel, 49, 135, 112, 2);
    for (const u of [49, 133]) {
      px(ink, u, 136, 28, 6);
      for (let j = 0; j < 3; j++)
        poly(gold, u + 1 + j * 9, 141, u + 5 + j * 9, 137, u + 10 + j * 9, 137, u + 6 + j * 9, 141);
    }
    px(ink, 84, 134, 42, 10);
    px(steel, 85, 135, 40, 7);
    px(dark, 86, 136, 38, 5);
    for (let i = 0; i < 8; i++) px(i < 6 ? '#48eae0' : '#326489', 88 + i * 4, 137, 3, 3);
    px(gold, 121, 137, 2, 2);
    const cone = c.createLinearGradient(0, 54, 0, 130);
    cone.addColorStop(0, '#fff3a797');
    cone.addColorStop(0.55, '#ffba682e');
    cone.addColorStop(1, '#ffbf3f54');
    poly(cone, 86, 55, 124, 55, 162, 129, 48, 129);
    glow(105, 55, 50, '#ffaf33', 0.49);
    glow(105, 105, 61, '#ffb240', 0.19);
    const fade = c.createLinearGradient(0, 141, 0, 196);
    fade.addColorStop(0, '#06142a00');
    fade.addColorStop(1, '#06142a');
    px(fade, 0, 141, W, H - 141);
  }
  function dock(c, t = 0) {
    if (!dockImage) {
      dockImage = canvas();
      buildDock(dockImage.getContext('2d'));
    }
    c.save();
    c.scale(2, 2);
    c.imageSmoothingEnabled = false;
    c.drawImage(dockImage, 0, 0);
    const { px, glow } = brush(c);
    for (let j = 0; j < 28; j++) {
      const f = t * 2 + j * 7;
      const x = 48 + ((j * 37) % 114) + 4 * sin(t + j);
      const y = 98 + ((j * 13) % 18);
      if (x > 128 && y < 104) continue;
      if (y < 103 && (x < 68 || x > 142)) continue;
      if (y === 109 || y === 110) continue;
      c.globalAlpha = 0.18 + 0.17 * sin(f);
      px(x < 76 ? '#cffbff' : '#8bcfdc', x, y, 3 + (j % 7));
    }
    for (let j = 0; j < 18; j++) {
      const f = (t * 0.12 + 0.618 * j) % 1;
      c.globalAlpha = 0.57 * sin(f * PI);
      px('#fff7b3', 105 + sin(j * 14 + 0.3 * t) * (26 + f * 17), 57 + f * 68);
    }
    c.globalAlpha = 1;
    for (const u of [16, 194]) glow(u, 70, 15, '#ffe683', 0.26 + 0.1 * sin(t * 3 + u));
    glow(105, 55, 36, '#ffdd83', 0.38 + 0.03 * sin(4 * t));
    glow(71, 73, 10, '#ffb957', 0.8 * max(0, cos(t * 1.4)) ** 8);
    c.restore();
  }
  globalThis.DrownedArt = { draw, dock };
})();
