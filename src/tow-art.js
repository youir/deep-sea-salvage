/* 拖箱在雾下绘制，返航浮标留在雾上。所有运动由当前快照和游戏时间决定。 */
(() => {
  'use strict';

  const { PI, sin, cos, hypot, min, max, round, sqrt } = Math;
  const tau = 2 * PI;
  const ink = '#07152e',
    wine = '#672541',
    brown = '#73321e';
  const bronze = '#cc6b22',
    gold = '#ffb529',
    lemon = '#ffe45a',
    ivory = '#fffab7';
  const foam = '#edffff',
    mint = '#5affdc';
  const palettes = {
    plain: { base: '#682d25', mid: '#ac4e24', top: '#e38a38', shine: '#ffc868', aura: '#ffae27' },
    signal: { base: '#064353', mid: '#087d84', top: '#15d3be', shine: '#9effe9', aura: '#1bffe5' },
    royal: { base: '#731934', mid: '#c11e3b', top: '#f9423d', shine: '#ff9561', aura: '#ff6041' },
    hidden: { base: '#381366', mid: '#7529bd', top: '#c34df8', shine: '#ffc9ff', aura: '#cc5bff' },
    abyss: { base: '#15205e', mid: '#2f49b5', top: '#5fa4ff', shine: '#e0f8ff', aura: '#7ee6ff' },
  };
  const sprites = new Map();

  function pixel(c, color, x, y, w = 1, h = 1) {
    c.fillStyle = color;
    c.fillRect(round(x), round(y), w, h);
  }
  function glow(c, color, x, y, r, strength) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    const a = c.globalAlpha;
    c.globalAlpha *= strength;
    pixel(c, g, x - r, y - r, r * 2, r * 2);
    c.globalAlpha = a;
  }
  function spark(c, color, x, y, size) {
    const r = round(size);
    if (r < 1) return;
    pixel(c, color, x - r, y - 1, r * 2, 2);
    pixel(c, color, x - 1, y - r - 1, 2, r * 2 + 2);
    if (r > 2) pixel(c, foam, x - 1, y - 1, 2, 2);
  }
  function ring(c, x, y, radius, color, alpha, phase, count = 28) {
    const a = c.globalAlpha;
    c.globalAlpha *= alpha;
    for (let i = 0; i < count; i++) {
      const angle = phase + (i * tau) / count;
      pixel(c, color, x + radius * cos(angle) - 1, y + radius * sin(angle) - 1, 2, 2);
    }
    c.globalAlpha = a;
  }

  // 每箱一枚独立箱扣。圆拱箱盖与箱身之间留出透金光的缝隙。
  function paintChest(c, kind) {
    const p = palettes[kind],
      sea = kind === 'signal',
      rare = kind === 'hidden';
    const rim = sea ? '#69ffe8' : lemon,
      trim = sea ? '#19bbc1' : gold;
    const d = (col, x, y, w, h) => pixel(c, col, x, y, w, h);
    d(ink, -8, -6, 17, 14);
    d(ink, -6, -8, 13, 2);
    d(ink, -7, -7, 15, 2);
    d(ink, -9, -4, 19, 6);
    d(p.base, -7, -5, 15, 12);
    d(p.mid, -7, -5, 14, 4);
    d(p.top, -6, -6, 12, 3);
    d(p.shine, -5, -7, 10, 1);
    d(p.shine, -6, -6, 7, 1);
    d(p.top, -6, 2, 13, 4);
    d(p.mid, -6, 3, 13, 3);
    d(p.base, -6, 4, 13);
    d(p.shine, -4, 3, 3);
    d(ink, -8, -2, 17, 4);
    d(trim, -8, -2, 17);
    d(rare ? '#ffadff' : ivory, -7, -1, 15);
    d(bronze, -8, 1, 17);
    d(trim, -7, 1, 14);
    d(trim, -7, 6, 15);
    d(ink, -7, 8, 4);
    d(ink, 4, 8, 4);
    for (const side of [-1, 1]) {
      const x = side < 0 ? -6 : 5;
      d(trim, x, -5, 2, 4);
      d(rim, x, -5, 1, 3);
      d(rim, x, -6, 2);
      d(ivory, side * 5, -5);
      d(trim, x, 1, 2, 6);
      d(rim, x, 1, 1, 5);
      d(sea ? p.base : brown, x + 1, 3);
      d(rim, x, 6, 2);
      d(gold, side * 8, -1, 1, 2);
    }
    if (kind === 'plain') {
      d(ink, -3, -2, 7, 6);
      d(brown, -2, 4, 5);
      d(gold, -2, -1, 5, 5);
      d(ivory, -2, -1, 5);
      d(lemon, -2, 0, 1, 3);
      d(ink, -1, 0, 3, 2);
      d(ink, 0, 2);
    } else if (rare) {
      // 紫金箱的太阳面具，有放射状金冠、黑曜眼缝和额心紫晶。
      for (const side of [-1, 1]) {
        d(ink, side * 9 - 1, -5, 3, 4);
        d(gold, side * 9, -4, 1, 3);
        d(rim, side * 8, -3, 1, 4);
        d(gold, side * 4, -9, 1, 4);
        d(ivory, side * 4, -9);
        d(gold, side * 3, -7, 1, 3);
      }
      d(ink, -4, -3, 9, 7);
      d(ink, -3, -4, 7, 9);
      d(ink, -2, 5, 5);
      d(gold, -3, -3, 7, 7);
      d(lemon, -2, -4, 5, 6);
      d(gold, -2, 4, 5);
      d(ivory, -1, 0, 3, 3);
      for (const side of [-1, 1]) {
        d(lemon, side * 4, -2, 1, 3);
        d(ivory, side * 3, -2, 1, 2);
        d('#3d135e', side * 3, -1, 1, 3);
        d('#3d135e', side * 2, 0, 1, 3);
        d('#3d135e', side, 0, 1, 2);
        d('#ea6bff', side * 2, 1);
      }
      d(gold, -1, -8, 3, 5);
      d(ivory, 0, -10, 1, 4);
      d('#8c1cc3', -1, -4, 3, 3);
      d('#f7a2ff', 0, -4);
      d(wine, -1, 4, 3);
    } else {
      if (sea) {
        for (const side of [-1, 1]) {
          d('#085267', side * 9, -4, 1, 5);
          d(mint, side * 9, -5, 1, 3);
          d(foam, side * 9, -5);
        }
        d(mint, -2, -8, 5);
        d(foam, 0, -9);
      } else {
        d(ink, -5, -8, 11, 4);
        d(ink, -1, -11, 3, 4);
        d(gold, -4, -7, 9, 3);
        for (const x of [-4, 0, 4]) {
          const top = x ? -9 : -11;
          d(lemon, x, top, 1, -6 - top);
          d(ivory, x, top);
        }
        d(lemon, -1, -8, 3, 2);
        d('#c21a3b', 0, -7, 1, 2);
        d(rim, -4, -5, 9);
      }
      for (let y = -4; y <= 4; y++) {
        const r = 4 - Math.abs(y);
        d(ink, -r, y + 1, 2 * r + 1);
        if (r) d(y < 0 ? ivory : gold, 1 - r, y + 1, 2 * r - 1);
        if (r > 1) d(sea ? '#008ea6' : '#bd1540', 2 - r, y + 1, 2 * r - 3);
      }
      d(sea ? '#43ffe6' : '#ff5261', -1, 0, 2, 3);
      d(foam, 0, 0);
    }
  }

  function chest(c, kind, size) {
    let sprite = sprites.get(kind);
    if (!sprite && typeof document !== 'undefined') {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = 24;
      const brush = sprite.getContext('2d');
      brush.translate(12, 12);
      paintChest(brush, kind);
      sprites.set(kind, sprite);
    }
    if (sprite) c.drawImage(sprite, -size / 2, -size / 2, size, size);
    else {
      c.save();
      c.scale(size / 24, size / 24);
      paintChest(c, kind);
      c.restore();
    }
  }

  function treasure(c, box, time, attached) {
    const { kind } = box,
      rare = kind === 'hidden',
      plain = kind === 'plain';
    const p = palettes[kind],
      t = time + (Number(box.id) || box.x) * 0.71;
    const pulse = 0.5 + 0.5 * sin(t * 3.1);
    c.save();
    c.translate(round(box.x), round(box.y));
    if (!attached) {
      pixel(c, '#06153278', -18, 13, 36, 6);
      pixel(c, '#06153299', -14, 16, 28, 5);
      for (const x of [-19, -14, 12, 17]) {
        const y = x === 12 || x === -19 ? 15 : 17;
        pixel(c, brown, x - 2, y, 6, 4);
        pixel(c, gold, x - 2, y, 6, 2);
        pixel(c, ivory, x - 1, y, 3);
      }
      c.translate(0, round(1.6 * sin(t * 2.6)));
      glow(c, p.aura, 0, 0, rare ? 41 : 32, (plain ? 0.28 : 0.45) + pulse * 0.18);
      if (!plain) {
        for (let j = -2; j <= 2; j++) {
          const f = (t * 0.67 + j * 0.37 + 1) % 1;
          const h = round((j === 0 ? 21 : 13) * sin(PI * f));
          const top = -8 - h - 6 * f;
          pixel(c, p.aura + '42', j * 6, top, 2, h);
          if (h > 6) pixel(c, p.shine, j * 6, top, 2, 2);
        }
      }
      if (rare) {
        for (let i = 0; i < 12; i++) {
          const a = t * 0.36 + (i * tau) / 12;
          for (let j = 0; j < 4; j++) {
            const r = 20 + j * 2 + pulse * 2;
            pixel(c, j < 2 ? '#d27bffba' : '#ffdc8a99', cos(a) * r, sin(a) * r, 2, 2);
          }
        }
      }
    } else glow(c, p.aura, 0, 0, 20, 0.3);
    chest(c, kind, attached ? 36 : 48);
    const gleam = Math.max(0, sin(3 * t)) ** 5;
    spark(c, ivory, attached ? -7 : -10, attached ? -8 : -11, 5 * gleam);
    if (!attached) {
      for (let i = 0; i < (plain ? 2 : 4); i++) {
        const f = (t * 0.56 + i * 0.38) % 1;
        spark(
          c,
          kind === 'signal' ? mint : ivory,
          (i % 2 ? 1 : -1) * (14 + i * 2),
          7 - 35 * f,
          (i ? 2 : 4) * sin(PI * f),
        );
      }
    }
    c.restore();
  }

  // 端点使用物理引擎算出的实际船位和箱位。缆绳拉紧时变直，松弛时随水流下垂。
  function cable(c, a, b, t) {
    const x = b.x - a.x,
      y = b.y - a.y,
      span = hypot(x, y);
    if (span < 1) return;
    const slack = min(9, 0.32 * sqrt(max(0, 38 * 38 - span * span)));
    const sway = slack * sin(2.2 * t + a.y * 0.05);
    const steps = Math.ceil(span);
    for (const outline of [true, false]) {
      for (let i = 0; i <= steps; i++) {
        const f = i / steps,
          bow = 4 * f * (1 - f);
        const u = a.x + x * f + sway * bow,
          v = a.y + y * f + slack * bow;
        if (outline) pixel(c, ink, u - 2, v - 2, 5, 5);
        else {
          pixel(c, i % 6 < 3 ? '#a66a35' : '#ffe284', u - 1, v - 1, 3, 3);
          if (i % 6 === 4) pixel(c, ivory, u - 1, v - 1, 2, 2);
        }
      }
    }
  }

  function lure(c, bait, t) {
    c.save();
    c.translate(round(bait.x), round(bait.y));
    const pulse = sin(7 * t);
    glow(c, '#ff594b', 0, 0, 33, 0.46 + 0.2 * pulse);
    for (const offset of [0, 0.5]) {
      const f = (t * 1.08 + offset) % 1;
      ring(c, 0, 0, 16 + 21 * f, '#ff896c', 1 - f, t * 0.3, 24);
    }
    c.save();
    c.rotate(-0.22 + 0.09 * pulse);
    for (let i = 0; i < 4; i++) {
      const u = -23 + i * 3,
        v = 4 + round(sin(i * 0.9 + t * 3) * 3);
      pixel(c, ink, u - 1, v - 1, 6, 5);
      pixel(c, i % 2 ? bronze : ivory, u, v, 4, 2);
      if (!i) {
        pixel(c, gold, u - 3, v - 2, 4, 2);
        pixel(c, gold, u - 3, v + 2, 4, 2);
      }
    }
    if (bait.fake) {
      glow(c, mint, 0, 0, 22, 0.65);
      ring(c, 0, 0, 14, mint, 1, t, 20);
      pixel(c, ink, -7, -8, 15, 17);
      pixel(c, '#299aa4', -5, -6, 11, 13);
      pixel(c, mint, -5, -6, 11, 5);
      pixel(c, foam, -3, -6, 5, 3);
      pixel(c, mint, -3, 2, 7, 2);
      c.restore();
      c.restore();
      return;
    }
    chest(c, bait.kind, 38);
    c.restore();
    // 断开的缆头、漂散的金币和声波使诱饵区别于可回收的箱子。
    for (let j = 0; j < 5; j++) {
      const f = (t * 0.88 + j * 0.37) % 1;
      const x = (j % 2 ? -1 : 1) * (6 + 18 * f),
        y = -8 - 19 * sin(f * PI) + 18 * f;
      pixel(c, bronze, x - 2, y, 5, 4);
      pixel(c, lemon, x - 2, y, 5, 2);
    }
    c.restore();
  }

  function draw(c, s) {
    const h = s.hunt;
    if (!h) return;
    c.save();
    c.imageSmoothingEnabled = false;
    for (const box of h.boxes) if (!box.gone) treasure(c, box, s.t, false);
    if (h.bait) lure(c, h.bait, s.t);
    for (let i = 0; i < h.train.length; i++) cable(c, h.train[i - 1] || s, h.train[i], s.t);
    for (let i = h.train.length - 1; i >= 0; i--) treasure(c, h.train[i], s.t, true);
    c.restore();
  }

  function exit(c, s) {
    const h = s.hunt;
    if (!h?.exit) return;
    const t = s.t,
      live = h.landed || !!h.train.length;
    const pulse = 0.5 + 0.5 * sin(t * (live ? 5.2 : 2.8));
    const light = h.landed ? lemon : live ? mint : '#9cd2de';
    const water = s.mods?.biome === 'ice' ? '#9ad8ff' : s.mods?.biome === 'vent' ? '#ffbd87' : '#48e2e5';
    c.save();
    c.imageSmoothingEnabled = false;
    c.translate(round(h.exit.x), round(h.exit.y));
    ring(c, 0, 0, 39, light, live ? 0.72 + pulse * 0.24 : 0.32, t * 0.15, 40);
    if (live) {
      for (const sign of [-1, 1]) {
        spark(c, light, sign * 26, -8 - 8 * pulse, 2 + 2 * pulse);
        for (let k = 0; k < 3; k++) {
          const u = sign * (29 + k * 2);
          pixel(c, light, u, -1 - k * 2, 2, 2);
          pixel(c, light, u, 1 + k * 2, 2, 2);
        }
      }
    }
    c.save();
    c.translate(0, round(1.6 * sin(2.4 * t)));
    for (const sign of [-1, 1]) {
      pixel(c, water, sign * (18 + 3 * pulse) - 4, 7, 8, 2);
      pixel(c, foam, sign * 16 - 3, 10, 6, 2);
    }
    // 橙白浮筒、迎流摆动的三角旗和随货舱点亮的航灯。
    const d = (col, x, y, w, height) => pixel(c, col, x, y, w, height);
    d(ink, -16, 0, 32, 8);
    d(ink, -13, 8, 26, 4);
    d('#ad3725', -12, 4, 24, 6);
    d('#fc552c', -14, 2, 28, 5);
    d(foam, -9, 2, 5, 6);
    d(foam, 4, 2, 5, 6);
    d('#ffae41', -14, 2, 28, 2);
    d(ink, -6, -10, 12, 11);
    d(foam, -4, -8, 8, 8);
    d('#f1582c', -4, -5, 8, 4);
    const flutter = round(sin(t * 5));
    d(ink, 9, -12, 2, 13);
    d('#fb562a', 11, -12, 5, 7);
    d('#ff8148', 16, -11 + flutter, 4, 5);
    d('#ffad41', 20, -10 + 2 * flutter, 3, 3);
    d(foam, 11, -12, 2, 7);
    d(ink, -8, -15, 16, 7);
    d(ink, -5, -18, 10, 4);
    d(light, -5, -14, 10, 4);
    d(light, -3, -16, 6, 5);
    d(foam, -3, -15, 3, 4);
    glow(c, light, 0, -13, live ? 16 : 10, pulse * 0.5 + 0.2);
    spark(c, light, 0, -13, live ? 3 + pulse * 4 : 2 * pulse);
    c.restore();
    if (s.y < h.exit.y + 72) c.translate(0, -74);
    const text = h.landed ? '已上浮' : '上浮';
    const w = h.landed ? 32 : 24;
    c.fillStyle = '#04172ee8';
    c.fillRect(-w, 14, 2 * w, 22);
    pixel(c, light, -w + 3, 35, 2 * w - 6, 2);
    c.font = '17px DeepPixel, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = live ? ivory : foam;
    c.fillText(text, 0, 25);
    c.restore();
  }

  globalThis.TowArt = { draw, exit, chest };
})();
