// 自由潜航。人物的呼吸管、手电筒、枪身和脚蹼在原生 44 格画布上组装。
(() => {
  'use strict';
  const { round, cos, sin, max, min, abs, atan2, PI } = Math;
  const ink = '#06132c',
    navy = '#163357',
    steel = '#366189',
    gray = '#84a6c1',
    snow = '#c4edfa',
    white = '#ffffed',
    blue = '#157ab7',
    cyan = '#3deaff',
    teal = '#15959e',
    mint = '#78ffda',
    rust = '#9c3731',
    orange = '#fc7929',
    lemon = '#ffe566',
    gold = '#ffb320',
    purple = '#7448cc',
    lilac = '#c490ff';
  const kits = [
    [steel, gray, snow],
    [rust, orange, lemon],
    [purple, lilac, mint],
  ];
  const tanks = [
    [rust, orange, lemon],
    [blue, cyan, white],
    [purple, lilac, mint],
  ];
  const fins = [
    [rust, gold, lemon],
    [blue, cyan, white],
    [purple, lilac, mint],
  ];
  const lamps = [
    [rust, lemon, white],
    [teal, cyan, white],
    [purple, lilac, white],
  ];
  const tier = (n) => (n >= 2 ? 2 : n >= 1 ? 1 : 0);
  function brush(c) {
    function d(color, x, y, w = 1, h = 1) {
      c.fillStyle = color;
      c.fillRect(round(x), round(y), w, h);
    }
    function l(color, x, y, ...pts) {
      for (let i = 0; i < pts.length; i += 2) {
        const dx = pts[i] - x,
          dy = pts[i + 1] - y,
          n = max(1, abs(dx), abs(dy));
        for (let j = 0; j <= n; j++) d(color, x + (dx * j) / n, y + (dy * j) / n);
        x = pts[i];
        y = pts[i + 1];
      }
    }
    function o(color, x, y, r) {
      for (let i = -r; i <= r; i++) {
        const half = Math.floor(Math.sqrt((r + 0.2) ** 2 - i * i));
        d(color, x - half, y + i, 2 * half + 1);
      }
    }
    function bone(color, r, x, y, ...pts) {
      for (let i = 0; i < pts.length; i += 2) {
        const dx = pts[i] - x,
          dy = pts[i + 1] - y,
          n = max(1, abs(dx), abs(dy));
        for (let j = 0; j <= n; j++) o(color, x + (dx * j) / n, y + (dy * j) / n, r);
        x = pts[i];
        y = pts[i + 1];
      }
    }
    return { d, l, o, bone };
  }
  function leg(b, f, q, far, strength) {
    const { d, l, bone } = b,
      dy = round(strength * sin(q) + (far ? 1 : -1) * (strength > 3 ? 0.5 : 3.6)),
      k = -9 + round(cos(q)),
      a = -14 + round(abs(dy) * 0.36);
    const knee = 1 + round(dy * 0.55),
      heel = dy - round(1.35 * cos(q)),
      tip = heel + round(2 * sin(q - 0.76));
    const end = -19 - (f ? 1 : 0),
      [base, trim, lit] = fins[f];
    bone(ink, 2, -4, 1, k, knee, a, heel);
    bone(far ? navy : steel, 1, -4, 1, k, knee, a, heel);
    l(far ? steel : gray, -4, 0, k, knee - 1, a, heel - 1);
    l(far ? gray : orange, -5, 1, k, knee);
    d(ink, k - 1, knee - 1, 3, 3);
    d(far ? steel : orange, k, knee - 1, 2, 2);
    // 一长一短的分叉脚蹼，蹼尖滞后于脚踝。
    bone(ink, 1, a, heel, end, tip);
    l(ink, a, heel - 1, end, tip - 2, end, tip + 2, a, heel + 1);
    l(base, a, heel, end, tip + 1);
    l(far ? base : trim, a, heel, end, tip - 1);
    l(far ? trim : lit, a - 1, heel - 1, end, tip - 1);
    if (f === 2) {
      d(mint, end - 1, tip + 1, 3);
      d(lilac, end - 1, tip - 2, 3);
    }
    d(ink, a, heel - 1, 2, 3);
    d(far ? gray : lit, a, heel, 2);
  }
  function back({ d, l }, v) {
    const [base, main, lit] = tanks[v];
    const count = v === 2 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const y = -8 + 3 * i - (v === 2 ? 2 : 0),
        x = -7 - (v ? 1 : 0);
      d(ink, x, y + 1, 13, 3);
      d(ink, x + 1, y, 10, 5);
      d(base, x + 1, y + 1, 10, 3);
      d(main, x + 1, y + 1, 9, 2);
      d(lit, x + 2, y + 1, 6);
      d(ink, x + 3, y + 1, 1, 3);
      d(ink, x + 8, y + 1, 1, 3);
      d(gray, x + 3, y + 1);
      d(gray, x + 8, y + 1);
      d(lit, x + 11, y + 2);
    }
    d(ink, 3, -8, 2, 4);
    d(orange, 4, -7);
    l(ink, 3, -7, 5, -7, 6, -5);
  }
  function arms({ d, l, o, bone }, gun, lamp) {
    const [dark, color, lit] = kits[gun],
      bulb = lamps[lamp];
    // 远手持灯，近手扣住鱼枪的握把。
    bone(ink, 1, 0, 1, 5, 4, 12, 1);
    l(gray, 1, 1, 5, 4, 12, 1);
    d(ink, 11, -1, 6, 4);
    d(bulb[0], 12, 0, 4, 2);
    d(bulb[1], 13, 0, 3);
    d(white, 16, 0, 1, 2);
    if (lamp) {
      d(ink, 15, -2, 3, 5);
      d(bulb[1], 16, -1, 2, 3);
      d(white, 17, -1, 1, 3);
    }
    if (lamp === 2) {
      d(lilac, 12, -1, 3);
      d(mint, 16, -2, 2);
      d(mint, 16, 2, 2);
    }
    d(ink, 5, 3, 13, 4);
    d(ink, 9, 5, 2, 4);
    d(dark, 6, 4, 11, 2);
    d(color, 7, 4, 9);
    d(lit, 8, 4, 3);
    d(ink, 13, 4, 1, 2);
    d(gray, 15, 4, 5);
    d(white, 18, 4, 3);
    d(snow, 19, 3);
    d(steel, 19, 5);
    if (gun) {
      d(orange, 11, 5, 2);
      d(ink, 16, 3, 2, 4);
      d(lit, 16, 4, 2, 2);
      d(color, 14, 6, 2);
    }
    if (gun === 2) {
      d(mint, 10, 4, 3);
      d(lilac, 12, 6, 5);
      d(mint, 18, 6, 3);
      d(lilac, 19, 7);
    }
    bone(ink, 2, 0, 0, 3, 5, 8, 5);
    bone(navy, 1, 0, 0, 3, 5, 8, 5);
    l(gray, 1, 0, 4, 4, 8, 4);
    o(ink, 1, 0, 2);
    o(orange, 1, 0, 1);
    d(lemon, 0, -1, 2);
    d(gold, 5, 4, 1, 3);
    d(ink, 7, 4, 3, 3);
    d(gray, 7, 4, 2, 2);
    d(white, 8, 4);
  }
  function person(b, t, moving, g) {
    const { d, l, o, bone } = b;
    const f = tier(g.fin),
      v = tier(g.tank),
      h = tier(g.lamp),
      u = tier(g.gun);
    const q = t * (moving ? 10 : 3.5),
      power = moving ? 4.6 : 1.25;
    leg(b, f, q + PI, true, power);
    leg(b, f, q, false, power);
    bone(ink, 3, -5, 1, 3, 0);
    bone(navy, 2, -5, 1, 3, 0);
    d(steel, -4, -2, 9, 3);
    d(orange, -2, -2, 5, 2);
    d(gold, -2, -2, 5);
    d(ink, -5, -3, 2, 8);
    d(gray, -5, 1, 2, 2);
    d(mint, -5, 1, 2);
    d(ink, -2, -3, 1, 6);
    d(orange, -1, 2, 3);
    back(b, v);
    // 氯丁橡胶头套、防雾镀膜和呼吸调节器。
    o(ink, 7, -3, 5);
    o(navy, 7, -3, 4);
    d(steel, 5, -7, 5, 2);
    d(snow, 6, -7, 3);
    d(h ? lamps[h][1] : gold, 3, -5, 5, 2);
    d(h ? lamps[h][0] : orange, 3, -4, 4);
    d(ink, 6, -6, 7, 6);
    d(ink, 7, -7, 5, 8);
    d(blue, 7, -5, 5, 4);
    d(cyan, 7, -5, 5, 2);
    d(teal, 7, -2, 4);
    d(snow, 8, -6, 4);
    l(white, 8, -3, 10, -5);
    d(white, 11, -5);
    d(ink, 9, 0, 4, 2);
    d(gray, 11, 0, 2);
    d(gold, 10, 0);
    l(ink, 10, 1, 7, 2, 4, 0, 4, -2);
    l(gray, 10, 1, 7, 1, 5, -1);
    d(ink, 3, -4, 3, 4);
    d(h ? lamps[h][1] : orange, 4, -3, 2, 2);
    d(h ? white : lemon, 4, -3);
    arms(b, u, h);
  }
  let sprite;
  function draw(c, s) {
    const { x, y, t = 0, angle = 0, gear = {}, moving = false } = s,
      side = cos(angle) < 0 ? -1 : 1;
    const a = atan2(sin(angle), abs(cos(angle))),
      bob = sin(t * 2.6) * (moving ? 0.55 : 1.2);
    c.save();
    c.imageSmoothingEnabled = false;
    c.translate(round(x), round(y + bob));
    // 气泡在世界坐标上升，不随潜水员翻转。
    const maskX = side * 13 * cos(a),
      maskY = 13 * sin(a);
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.86 + 0.4 * i) % 1,
        r = i % 2 ? 1.1 : 1.75;
      const dx = round(maskX + sin(i + t * 4) * 2 - side * u * (moving ? 25 : 9));
      const dy = round(maskY - u * 25);
      c.save();
      c.globalAlpha *= 0.68 * (1 - u);
      c.strokeStyle = snow;
      c.lineWidth = 1;
      c.beginPath();
      c.arc(dx, dy, r, 0, PI * 2);
      c.stroke();
      c.fillStyle = white;
      c.fillRect(dx - 1, dy - 1, 1, 1);
      c.restore();
    }
    c.scale(side, 1);
    c.rotate(a);
    if (typeof document !== 'undefined') {
      if (!sprite) {
        sprite = document.createElement('canvas');
        sprite.width = 44;
        sprite.height = 30;
      }
      const g = sprite.getContext('2d');
      g.setTransform(1, 0, 0, 1, 22, 15);
      g.clearRect(-22, -15, 44, 30);
      person(brush(g), t, moving, gear);
      c.drawImage(sprite, -29, -20, 58, 40);
    } else {
      c.scale(1.33, 1.33);
      person(brush(c), t, moving, gear);
    }
    c.restore();
  }
  function harpoon({ d, l, o }, v) {
    const [base, col, lit] = kits[v];
    d(ink, -12, -3, 20, 7);
    d(ink, -14, -4, 4, 9);
    d(ink, -8, 2, 5, 7);
    d(base, -13, -3, 2, 7);
    d(col, -13, -3, 1, 6);
    d(gray, -11, -1, 17, 3);
    d(steel, -7, 3, 3, 5);
    d(gray, -7, 3, 1, 4);
    d(navy, -9, -2, 15, 5);
    d(col, -10, -2, 12, 3);
    d(lit, -10, -2, 8);
    d(ink, -5, -7, 6, 4);
    d(base, -4, -6, 4, 2);
    d(lit, -1, -6, 2, 2);
    l(ink, -4, 6, -1, 5, 0, 3);
    d(gold, -3, 3, 1, 2);
    d(steel, -8, -1, 1, 4);
    for (let k = 0; k < v; k++) {
      const y = -2 + k * 4;
      d(ink, 2, y - 1, 12, 3);
      d(ink, 11, y - 2, 2, 5);
      d(k ? mint : snow, 3, y, 12);
      d(white, 11, y - 1, 2);
      d(gray, 11, y + 1, 2);
      d(base, 4, y - 1, 4, 3);
      d(col, 5, y - 1, 2, 3);
      d(lit, 5, y - 1, 2);
    }
    o(ink, -2, 1, 3);
    o(steel, -2, 1, 2);
    o(lit, -2, 1, 1);
    d(white, -3, 0);
    if (v === 2) {
      d(mint, 1, -1, 3, 2);
      d(lilac, -7, 5, 3);
    }
  }
  function cylinder({ d, o, l }, x, v) {
    const [base, col, lit] = tanks[v];
    d(ink, x - 5, -4, 11, 14);
    d(ink, x - 4, -6, 9, 17);
    d(ink, x - 2, -9, 5, 4);
    d(gray, x - 1, -8, 3, 4);
    d(ink, x - 3, -11, 7, 3);
    d(orange, x - 2, -10, 5);
    d(lemon, x - 1, -10, 2);
    d(base, x - 4, -3, 9, 12);
    d(base, x - 3, -5, 7, 14);
    d(col, x - 3, -4, 6, 13);
    d(lit, x - 3, -3, 2, 11);
    d(white, x - 2, -4, 3);
    d(white, x - 3, -2);
    for (const y of [-1, 6]) {
      d(ink, x - 4, y, 9, 2);
      d(steel, x - 4, y, 7);
      d(gray, x - 3, y, 3);
    }
    d(gray, x - 3, 9, 7);
    d(white, x - 3, 9, 2);
    if (v === 2) {
      d(mint, x, 2, 2, 3);
      d(white, x, 2);
    }
  }
  function flippers({ d, l, bone }, v) {
    const [base, col, lit] = fins[v];
    for (const s of [-1, 1]) {
      const x = 5 * s,
        y = s > 0 ? -1 : 1;
      bone(ink, 3, x - 3, y - 7, x - 2, y - 2, x + 2, y + 7);
      bone(ink, 1, x - 1, y + 8, x + 6, y + 8, x + 3, y + 3);
      for (let j = -3; j <= 8; j++) {
        const u = x + round(j * 0.5) - 1,
          w = j < 0 ? 5 : j < 5 ? 6 : 7;
        d(base, u - 2, y + j, w);
        d(col, u - 2, y + j, w - 2);
        d(lit, u - 2, y + j);
        if (v === 2) d(mint, u + 2, y + j);
      }
      d(ink, x - 5, y - 8, 6, 5);
      d(gray, x - 4, y - 8, 4, 4);
      d(navy, x - 3, y - 7, 3, 3);
      l(ink, x - 4, y - 3, x - 2, y, x, y);
      l(white, x - 5, y - 4, x - 3, y - 2);
      d(ink, x + 3, y + 7, 2, 3);
      d(lit, x + 1, y + 7, 2);
      if (v === 2) {
        d(mint, x, y + 6, 3);
        d(white, x, y + 7, 2);
      }
    }
  }
  function torch({ d, l, o }, v) {
    const [base, col, lit] = lamps[v];
    d(ink, -12, -4, 17, 9);
    d(steel, -11, -3, 13, 7);
    d(navy, -11, 1, 13, 3);
    d(gray, -10, -3, 10);
    for (let i = -10; i < -1; i += 3) {
      d(ink, i, -2, 1, 5);
      d(col, i, -2, 1, 2);
    }
    d(ink, -5, -6, 5, 3);
    d(orange, -4, -5, 3);
    d(lemon, -4, -5);
    d(ink, 0, -6, 8, 13);
    d(ink, 2, -8, 6, 17);
    d(base, 1, -5, 6, 11);
    d(col, 2, -5, 4, 8);
    d(lit, 2, -5, 4, 2);
    d(base, 3, -7, 4, 15);
    d(col, 3, -7, 3, 13);
    d(lit, 3, -6, 3, 2);
    d(ink, 5, -6, 5, 13);
    d(cyan, 6, -6, 2, 13);
    d(white, 7, -5, 2, 11);
    d(lit, 11, -1, 4, 2);
    l(col, 10, -5, 13, -8);
    l(col, 10, 5, 13, 8);
    if (v === 2) {
      d(mint, -10, 3, 9);
      d(white, 11, -2, 2);
      d(white, 11, 2, 2);
    }
  }
  function ship({ d, o }, v) {
    const color = v === 2 ? lilac : gold;
    d(ink, -8, -9, 9, 6);
    d(color, -7, -8, 6, 4);
    d(ink, -13, -5, 4, 12);
    d(gray, -12, -4, 2, 10);
    d(ink, -10, -6, 19, 14);
    d(color, -9, -5, 17, 12);
    d(orange, -8, 3, 16, 4);
    d(ink, -8, 1, 9, 2);
    d(lemon, -7, -5, 11);
    d(mint, -6, 1, 5);
    o(ink, 6, 0, 7);
    o(steel, 6, 0, 6);
    o(blue, 6, 0, 5);
    o(cyan, 7, -1, 4);
    d(white, 5, -4, 3, 2);
    d(white, 4, -3, 2, 3);
    d(ink, -8, 8, 15, 2);
    d(gray, -8, 8, 13);
  }
  // 借用装备保留独立轮廓，避免与宝藏图鉴里的罗盘、珍珠混淆。
  function winch({ d, o, l, bone }, v) {
    const col = v === 2 ? lilac : orange;
    const arm = [-9, -5, -9, 3, -5, 8, 1, 9, 6, 7, 9, 3, 9, -5];
    bone(ink, 4, ...arm);
    bone(rust, 3, ...arm);
    bone(col, 2, ...arm);
    l(lemon, -8, -5, -8, 2, -4, 6, 1, 7, 5, 5, 7, 3, 7, -5);
    for (const x of [-9, 9]) {
      d(ink, x - 4, -9, 9, 6);
      d(gray, x - 3, -8, 7, 4);
      d(white, x - 3, -8, 6);
      d(cyan, x - 2, -7, 3);
    }
    o(ink, 0, -7, 4);
    o(steel, 0, -7, 3);
    o(cyan, 0, -7, 2);
    d(white, -1, -8, 2);
    l(ink, 0, -4, 0, 2, -2, 3, -3, 1);
    l(mint, 1, -4, 1, 2, -1, 4, -3, 3, -3, 2);
  }
  function shellGuard({ d, l, o }, v) {
    const col = v === 2 ? lilac : cyan;
    for (let y = -10; y <= 11; y++) {
      const w = y < -6 ? 3 + (y + 10) * 2 : y < 1 ? 11 : 12 - y;
      d(ink, -w, y, w * 2 + 1);
      if (w < 3) continue;
      d(steel, 1 - w, y, 2 * w - 1);
      d(col, 1 - w, y, w - 1);
      if (w > 4) {
        d(navy, 3 - w, y, 2 * w - 5);
        d(blue, 3 - w, y, w - 3);
      }
    }
    for (const x of [-6, -3, 0, 3, 6]) l(snow, 0, 4, x, -3, x, -4);
    o(ink, 0, 2, 4);
    o(orange, 0, 2, 3);
    o(lemon, -1, 1, 2);
    d(white, -2, 0, 2);
    d(white, -8, -6, 3);
  }
  function icon(c, id, level = 1) {
    const v = tier(level) || 1;
    c.save();
    c.imageSmoothingEnabled = false;
    if (id === 'ship' && globalThis.ReefArt?.vessel && globalThis.Sprites?.sub) {
      globalThis.ReefArt.vessel(c, 33, 26, 0.45, 0.37, {
        hullLevel: v - 1,
        gear: 1,
        preview: true,
        thruster: true,
      });
    } else {
      c.translate(32, 26);
      c.scale(2, 2);
      const b = brush(c);
      if (id === 'net') winch(b, v);
      else if (id === 'guard') shellGuard(b, v);
      else if (id === 'fin') flippers(b, v);
      else if (id === 'lamp') torch(b, v);
      else if (id === 'ship') ship(b, v);
      else if (id === 'gun') harpoon(b, v);
      else if (id === 'tank') {
        if (v === 1) {
          b.l(ink, 1, -8, 7, -8, 10, -5, 10, 1, 8, 3);
          b.l(gray, 1, -7, 7, -7, 9, -5, 9, 1);
          b.o(ink, 8, 3, 3);
          b.o(snow, 8, 3, 2);
          b.l(rust, 8, 3, 9, 2);
        }
        for (let i = 0; i < v; i++) cylinder(b, v === 1 ? -3 : i * 11 - 6, v);
      }
    }
    c.restore();
  }
  globalThis.DiverArt = { draw, icon };
})();
