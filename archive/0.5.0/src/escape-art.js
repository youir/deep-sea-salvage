// 航道逃生的绘图层。碰撞、位移和采集计时均以 Escape 提供的状态为准。
(() => {
  'use strict';
  const { sin, cos, floor, round, min, max, abs, PI } = Math;
  const lanes = [105, 210, 315];
  const ink = '#06152c', slate = '#254760', steel = '#7098ac', ice = '#d8fff6';
  const mint = '#64ffcf', blue = '#37d7f5', red = '#ff6452', amber = '#ffbc4a';
  const clamp = f => min(1, max(0, f));
  const wrap = (x, n) => ((x % n) + n) % n;

  function draw(c, s, left = 0, right = 420) {
    const { t, travel, x, y } = s;
    const sailing = s.phase === 'sailing', lost = s.phase === 'lost';
    const hit = s.hitAt == null ? Infinity : max(0, t - s.hitAt);
    const pulse = 0.5 + 0.5 * cos(t * 6);
    c.save();
    c.imageSmoothingEnabled = false;
    function rect(color, u, v, w, h) {
      c.fillStyle = color;
      c.fillRect(round(u), round(v), w, h);
    }
    function glow(u, v, radius, color, power) {
      const g = c.createRadialGradient(u, v, 0, u, v, radius);
      g.addColorStop(0, color);
      g.addColorStop(1, color + '00');
      const alpha = c.globalAlpha;
      c.globalAlpha *= power;
      rect(g, u - radius, v - radius, radius * 2, radius * 2);
      c.globalAlpha = alpha;
    }
    function bubble(u, v, color = '#b0faff') {
      rect(color, u - 1, v - 2, 3, 1);
      rect(color, u - 2, v - 1, 1, 3);
      rect(color, u + 2, v - 1, 1, 2);
      rect(color, u, v + 2, 2, 1);
    }
    function up(u, v, color) {
      for (let k = 0; k < 5; k++) {
        rect(color, u - 2 - k * 2, v + k * 2, 4, 4);
        rect(color, u - 2 + k * 2, v + k * 2, 4, 4);
      }
    }
    // 远景固定，水中微粒、近景浮标与礁石有不同的相对速度。
    const dim = c.createLinearGradient(0, 92, 0, 656);
    dim.addColorStop(0, '#021d3300');
    dim.addColorStop(0.55, '#04142d36');
    dim.addColorStop(1, '#07162f86');
    rect(dim, left, 92, right - left, 564);
    for (let k = floor(left / 9) - 1; k < right / 9 + 1; k++) {
      const f = wrap(k * 0.618, 1), u = k * 9 + 4 * sin(k + 2 * t);
      const v = 80 + wrap(k * 163 + travel * (0.45 + f * 0.75) + 12 * t, 563);
      c.globalAlpha = (0.06 + 0.24 * f) * clamp((v - 80) / 80);
      if (k % 4) rect('#c7fbff', u, v, 1 + (k % 3 === 0), sailing ? 4 + floor(f * 17) : 4);
      else bubble(u, v);
    }
    c.globalAlpha = 1;
    for (const boundary of [52, 157, 262, 367]) {
      const edge = boundary === 52 || boundary === 367;
      for (let j = -1; j < 15; j++) {
        const v = 112 + (travel % 38) + 38 * j;
        c.globalAlpha = clamp((v - 80) / 76) * clamp((623 - v) / 60);
        rect(edge ? '#96ffff63' : '#93e6f244', boundary, v, 2, edge ? 6 : 13);
        if (edge) rect('#92f1ff66', boundary - 2, v, 6, 2);
      }
    }
    c.globalAlpha = 1;
    // 岩脉按关卡序号固定，开口两边都从碰撞边缘往外生长。
    function bank(end, v, dir, gate, index) {
      c.save();
      c.translate(end, round(v));
      c.scale(dir, 1);
      const length = min(470, dir < 0 ? end - left : right - end);
      if (length <= 0) {
        c.restore();
        return;
      }
      // 宽屏的岸礁向外逐渐隐入远处岩壁。
      const out = dir < 0 ? end : 420 - end;
      let seed = 193 + index * 172 + dir * 74;
      function rand(n) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return floor((seed / 4294967296) * n);
      }
      const opacity = c.globalAlpha;
      for (let u = 8; u < length;) {
        const w = 18 + 2 * rand(12), h = 30 + 2 * rand(4);
        const seam = 3 + rand(6), top = -18 + rand(3);
        c.globalAlpha = opacity * clamp((out + 92 - u) / 109);
        if (c.globalAlpha <= 0) break;
        const ledge = rand(4) * 2 + 2;
        rect('#0613269e', u, top + 8, w + 4, h - 3);
        rect(ink, u - 1, top + 5, w + 4, h - 8);
        rect(ink, u + ledge, top, w - ledge - 4, h);
        rect(ink, u + 3, top + 3, w - 4, h - 4);
        rect('#183248', u + 1, top + 6, w - 2, h - 11);
        rect('#2a5269', u + 3, top + 3, w - 8, seam + 5);
        rect('#4d8090', u + ledge, top + 1, w - ledge - 4, 3);
        rect('#7aa6a3', u + ledge, top + 1, floor(w / 4), 2);
        rect('#497d89', u + 3, top + 4, ledge, 2);
        for (let r = 0; r < 6; r++) {
          rect('#386577', u + 3 + r * 2, top + 5 + r * 2, 5, 2);
          rect('#0c213b', u + w - 5 - r * 2, top + h - 18 + r * 2, 5 + r * 2, 2);
        }
        for (let j = 0; j < 9; j++) {
          rect(j % 3 ? '#10233b' : '#467285', u + 3 + rand(w - 5), top + 6 + rand(19), 2 + rand(4), 2);
        }
        if (rand(3) === 0) {
          for (let k = 0; k < 3; k++) {
            const p = u + 5 + rand(w - 9), q = top + 7 + rand(12);
            rect('#052038', p, q, 5, 6);
            rect('#b45c41', p + 1, q, 3, 3);
            rect('#ffac64', p + 1, q, 2, 1);
          }
        }
        u += w;
      }
      c.globalAlpha = opacity;
      const signal = gate.hit ? red : gate.passed ? mint : amber;
      // 黄黑护角紧贴危险区，槽内保持完整的 118 像素净宽。
      rect(ink, 0, -18, 16, 36);
      rect(slate, 2, -16, 12, 32);
      rect(steel, 2, -16, 3, 32);
      rect(ink, 5, -15, 8, 30);
      for (let j = 0; j < 3; j++)
        for (let k = 0; k < 4; k++) rect(signal, 5 + k * 2, -15 + 10 * j + k * 2, 2, 4);
      glow(4, -14, 17, signal, 0.32 + pulse * 0.4);
      rect(signal, 1, -17, 5, 5);
      rect(ice, 2, -16, 2, 2);
      c.restore();
    }
    function pearl(u, v) {
      const bob = round(sin(t * 4 + u) * 1.5);
      v += bob;
      glow(u, v, 27, '#71f8ff', 0.46 + pulse * 0.23);
      for (let j = -9; j <= 9; j++) {
        const r = round(Math.sqrt(82 - j * j));
        rect(ink, u - r - 1, v + j, 2 * r + 2, 1);
        if (abs(j) < 8) rect(j < -3 ? '#d3faff' : j < 3 ? '#a4dcff' : '#9578eb', u - r + 1, v + j, 2 * r - 2, 1);
      }
      rect('#fcffff', u - 5, v - 5, 5, 4);
      rect('#ffe3ff', u, v + 3, 5, 2);
      if (pulse > 0.43) {
        rect(ice, u + 6, v - 14, 2, 9);
        rect(ice, u + 3, v - 11, 8, 2);
      }
    }
    for (const [i, gate] of s.gates.entries()) {
      const v = gate.y, cx = lanes[gate.gap];
      if (v < 60 || v > 680) continue;
      c.globalAlpha = clamp((v - 60) / 51) * clamp((680 - v) / 72);
      if (!gate.passed) {
        glow(cx, v, 51, '#56fecf', 0.24);
        // A narrow moving stream is only visible in the safe gap.
        for (let j = -1; j <= 1; j += 2) {
          const p = wrap(t * 26 + 8 * j, 24);
          rect('#75fff66b', cx + j * 34, v - 29 + p, 2, 11);
          rect('#75fff636', cx + j * 43, v - 12 + p, 2, 18);
        }
        up(cx, v - 10, '#95ffda');
        up(cx, v + 2, '#5effcaa6');
      }
      bank(cx - 59, v, -1, gate, i);
      bank(cx + 59, v, 1, gate, i);
    }
    for (const p of s.pickups || []) {
      if (!p.taken && p.y > 64 && p.y < 650) {
        c.globalAlpha = clamp((p.y - 64) / 50);
        pearl(p.x, p.y);
      }
    }
    c.globalAlpha = 1;
    // 最后一段是可直接穿过的绿色导航灯带，没有新的障碍。
    if (s.exitY > 42 && s.exitY < 745) {
      const v = round(s.exitY);
      c.globalAlpha = clamp((v - 42) / 67);
      const beam = c.createLinearGradient(0, v - 145, 0, v + 10);
      beam.addColorStop(0, '#72ffd900');
      beam.addColorStop(0.9, '#65ffcd5c');
      beam.addColorStop(1, '#92ffe400');
      rect(beam, 55, v - 145, 310, 155);
      for (let u = 60; u < 360; u += 12) rect(mint, u, v, 7, 3);
      for (const u of [50, 370]) {
        rect(ink, u - 8, v - 22, 16, 43);
        rect(steel, u - 6, v - 19, 12, 38);
        for (const d of [-10, 0, 10]) rect('#11bb98', u - 4, v + d - 4, 8, 8);
        glow(u, v, 46, mint, 0.62 + 0.32 * pulse);
        for (const d of [-10, 0, 10]) rect(ice, u - 3, v + d - 3, 6, 6);
      }
      for (const u of lanes) for (const d of [0, 14, 28]) up(u, v - 25 - d - pulse * 5, mint);
      c.globalAlpha = 1;
    }
    // 船尾尚未离开缺口时只标记已选航道，保持推进器与实际转向同步。
    if (s.queued && lanes[s.lane] !== x) {
      const target = lanes[s.lane], d = Math.sign(target - x);
      c.globalAlpha = 0.65 + 0.35 * pulse;
      for (const sign of [-1, 1]) {
        rect(mint, target + sign * 14, y + 35, sign * 7, 2);
        rect(mint, target + sign * 21, y + 29, 2, 8);
      }
      for (let j = 0; j < 4; j++)
        rect(mint, target - d * (4 - j * 2), y + 18 + j * 2, 3, 16 - j * 4);
      c.globalAlpha = 1;
    }
    // 推进尾流和侧喷口的方向跟随实际换道方向，不提前跳到目的地。
    c.save();
    c.translate(round(x), round(y));
    const jitter = hit < 0.34 ? 0.12 * sin(hit * 75) * (1 - hit / 0.34) : 0;
    c.rotate(jitter + (lost ? -0.31 : s.jet * 0.16));
    if (!lost) {
      const lamp = c.createLinearGradient(0, -35, 0, -159);
      lamp.addColorStop(0, '#fffca768');
      lamp.addColorStop(1, '#fffca700');
      c.fillStyle = lamp;
      c.beginPath();
      c.moveTo(-3, -29);
      c.lineTo(-29, -159);
      c.lineTo(29, -159);
      c.lineTo(3, -29);
      c.fill();
      glow(0, 38, 28, blue, sailing ? 0.63 : 0.25);
      for (let j = 0; j < 18; j++) {
        const f = (j * 0.618 + t * (sailing ? 1.95 : 0.71)) % 1;
        const u = (5 + 17 * f) * sin(j * 38 + f * 2), v = 34 + f * (sailing ? 55 : 34);
        c.globalAlpha = (1 - f) * 0.87;
        if (j % 4 === 0) bubble(u, v);
        else rect(j % 2 ? blue : ice, u, v, 2, sailing ? 8 : 3);
      }
      c.globalAlpha = 1;
    }
    // 仅保留原潜艇船体、灯和螺旋桨。改为上视航行后，前灯与横向喷口另绘。
    c.save();
    c.beginPath();
    c.moveTo(-20, -35);
    c.lineTo(11, -35);
    c.lineTo(11, -27);
    c.lineTo(18, -17);
    c.lineTo(18, 36);
    c.lineTo(-20, 36);
    c.closePath();
    c.clip();
    c.rotate(-PI / 2);
    c.scale(0.48, 0.48);
    globalThis.Sprites.sub(c, 0, 0, t, { magnet: true });
    c.restore();
    for (const dir of [-1, 1]) {
      c.save();
      c.scale(dir, 1);
      if (s.jet === -dir && !lost) {
        glow(22, 9, 20, blue, 0.69);
        for (let k = -2; k <= 2; k++) {
          const w = round(24 - abs(k) * 6 + sin(t * 41 + k) * 3);
          rect(blue, 18, 8 + 2 * k, w, 2);
          rect(mint, 18, 8 + 2 * k, w - 5, 2);
          if (!k) rect(ice, 18, 8, 13, 2);
        }
      }
      rect(ink, 9, 2, 10, 15);
      rect('#d86c27', 10, 4, 6, 11);
      rect(amber, 10, 4, 5, 6);
      rect('#ffe888', 10, 4, 5, 2);
      rect(slate, 15, 4, 3, 11);
      rect(blue, 17, 6, 2, 6);
      c.restore();
    }
    c.restore();
    function burst(u, v, f, color, count) {
      c.save();
      c.globalAlpha = 1 - f;
      glow(u, v, 46, color, 0.64);
      for (let i = 0; i < count; i++) {
        const angle = (2 * PI * i) / count, r = 13 + f * (33 + 8 * (i % 3));
        rect(i % 2 ? color : ice, u + cos(angle) * r, v + sin(angle) * r - 9 * f, 3, 4);
      }
      c.restore();
    }
    if (hit < 0.55) burst(x, y - 13, hit / 0.55, red, 19);
    for (const p of s.pickups || []) {
      const age = t - p.takenAt;
      if (p.taken && p.takenAt != null && age < 0.5) burst(p.x, y - 27, clamp(age * 2), '#cb9aff', 14);
    }
    if (s.phase === 'won') burst(x, y, 0.47, mint, 20);
    c.restore();
  }
  globalThis.EscapeArt = { draw };
})();
