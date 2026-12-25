// 迷雾只作用在独立的半分辨率图层。真实位置、已探明目标和可操作范围均由驾驶逻辑提供。
(() => {
  'use strict';
  const { PI, cos, sin, hypot, abs, round, min, max } = Math;
  const TAU = 2 * PI;
  const ink = '#081933',
    cream = '#fffacc',
    gold = '#ffcb48',
    mint = '#74ffd6',
    ice = '#e5ffff';
  const clamp = (n) => min(1, max(0, n));
  const unhidden = (kind) => kind === 'pearl' || kind === 'spring' || kind === 'eel';
  const radii = { lock: 24, chest: 24, signal: 22, burst: 18, star: 17, vent: 18, ice: 18, eel: 35, pearl: 12 };
  let veil;
  const origins = new WeakMap();
  function box(c, color, x, y, w = 2, h = 2) {
    c.fillStyle = color;
    c.fillRect(round(x), round(y), w, h);
  }
  function shine(c, x, y, r, color, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    const a = c.globalAlpha;
    c.globalAlpha *= alpha;
    box(c, g, x - r, y - r, r * 2, r * 2);
    c.globalAlpha = a;
  }
  function arc(c, x, y, r, color, w, a = 0, b = TAU) {
    if (r <= 0) return;
    c.beginPath();
    c.arc(x, y, r, a, b);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function star(c, x, y, color, r) {
    box(c, color, x - r, y - 1, 2 * r, 2);
    box(c, color, x - 1, y - r, 2, 2 * r);
    box(c, ice, x - 1, y - 1, 2, 2);
  }
  function shade(c, s, seen, r) {
    if (!veil) {
      if (typeof document !== 'undefined') veil = document.createElement('canvas');
      else if (typeof OffscreenCanvas !== 'undefined') veil = new OffscreenCanvas(210, 268);
      else return;
      veil.width = 210;
      veil.height = 268;
    }
    const m = veil.getContext('2d');
    m.save();
    m.setTransform(0.5, 0, 0, 0.5, 0, -55);
    m.clearRect(0, 110, 420, 536);
    const tone = s.mods?.biome === 'vent' ? '#0f133a' : s.mods?.biome === 'ice' ? '#0b2a56' : '#061735';
    const fog = m.createLinearGradient(0, 110, 0, 646);
    fog.addColorStop(0, tone + '00');
    fog.addColorStop(0.16, tone + '52');
    fog.addColorStop(0.46, tone + '75');
    fog.addColorStop(0.84, tone + '68');
    fog.addColorStop(1, tone + '00');
    box(m, fog, 0, 110, 420, 536);
    for (let i = 0; i < 9; i++) {
      const x = 25 + ((i * 107) % 369) + sin(s.t * 0.32 + i) * 31,
        y = 220 + ((i * 91) % 336);
      shine(m, x, y, 66 + 20 * sin(s.t * 0.32 + i), '#3b93af', 0.105);
    }
    m.globalCompositeOperation = 'destination-in';
    const edge = m.createLinearGradient(0, 0, 420, 0);
    edge.addColorStop(0, '#0000');
    edge.addColorStop(0.12, '#000');
    edge.addColorStop(0.88, '#000');
    edge.addColorStop(1, '#0000');
    box(m, edge, 0, 110, 420, 536);
    m.globalCompositeOperation = 'destination-out';
    function clear(x, y, w, h = w) {
      m.save();
      m.translate(x, y);
      m.scale(w, h);
      const g = m.createRadialGradient(0, 0, 0.64, 0, 0, 1);
      g.addColorStop(0, '#000');
      g.addColorStop(1, '#0000');
      box(m, g, -1, -1, 2, 2);
      m.restore();
    }
    clear(s.x, s.y, r * 1.18);
    clear(210, 505, 145, 103);
    for (const n of s.nodes) {
      if (n.gone || (!unhidden(n.kind) && !seen.has(n.id))) continue;
      const reach = (radii[n.kind] || 22) * 1.65;
      clear(n.x, n.y, reach);
    }
    m.restore();
    c.drawImage(veil, 0, 110, 420, 536);
  }
  // 用微亮的扇面显示艇首方向，断续刻度为实际照明半径。
  function lamp(c, s, r, t) {
    const { x, y } = s;
    c.save();
    c.translate(x, y);
    const angle = (Number.isFinite(s.angle) ? s.angle : PI / 2) + (s.moving ? 0 : 0.11 * sin(t * 1.9));
    c.rotate(angle);
    if (s.highlight !== -1) c.globalAlpha *= 0.44;
    const cone = c.createLinearGradient(28, 0, r + 12, 0);
    cone.addColorStop(0, '#fff8bf8f');
    cone.addColorStop(0.48, '#beffd936');
    cone.addColorStop(1, '#94fff200');
    c.fillStyle = cone;
    c.beginPath();
    c.moveTo(30, -2);
    c.lineTo(r + 12, -r * 0.42);
    c.lineTo(r + 12, r * 0.42);
    c.lineTo(30, 2);
    c.fill();
    c.beginPath();
    c.moveTo(32, 0);
    c.lineTo(r, -r * 0.14);
    c.lineTo(r, -r * 0.04);
    c.fill();
    shine(c, 32, 0, 13, '#fff3ae', 0.48);
    for (let k = 0; k < 8; k++) {
      const u = (t * 0.42 + k * 0.618) % 1;
      const v = sin(11 * k + t * 2) * (u * r * 0.29);
      box(c, '#e5ffd696', 34 + (r - 36) * u, v, k % 3 === 0 ? 3 : 2, 1);
    }
    arc(c, 0, 0, r, '#96f4df47', 1.25);
    arc(c, 0, 0, r, '#bfffe3ba', 2, -0.35, 0.35);
    for (let k = 0; k < 32; k++) {
      const a = (TAU * k) / 32;
      arc(c, 0, 0, r, k % 4 ? '#96ece88f' : '#cafffaaa', k % 4 ? 1.6 : 2.4, a - 0.012, a + 0.012);
    }
    c.restore();
  }
  function ping(c, s, radius) {
    if (s.pingAt == null) return;
    const progress = (s.t - s.pingAt) / 0.9;
    if (progress < 0 || progress >= 1) return;
    // 船开走之后，水波仍从发射点扩散。半径与 Helm.reveal 一致。
    if (origins.get(s)?.time !== s.pingAt) origins.set(s, { x: s.x, y: s.y, time: s.pingAt });
    const { x, y } = origins.get(s);
    c.save();
    const span = 36 + (1 - (1 - progress) ** 2) * (radius + 90 - 36);
    c.globalAlpha = clamp(2 * (1 - progress));
    const g = c.createRadialGradient(x, y, max(1, span - 42), x, y, span);
    g.addColorStop(0, '#77f9fd00');
    g.addColorStop(0.91, '#52ffff3d');
    g.addColorStop(1, '#eaffffb0');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, span, 0, TAU);
    c.fill();
    arc(c, x, y, span, '#bbffff', 2.3);
    if (span > 67) arc(c, x, y, span - 31, '#97ffff7f', 1.4);
    if (span > 97) arc(c, x, y, span - 60, '#97ffff4f', 1);
    for (let j = 0; j < 20; j++) {
      const a = (j * TAU) / 20;
      box(c, ice, x + cos(a) * span - 1, y + sin(a) * span - 1, 3, 3);
    }
    c.restore();
  }
  // 未探明点共用埋沙和微光，不用造型泄露宝箱、机关或危险物的位置区别。
  function buried(c, n, t) {
    const q = 0.5 + 0.5 * sin(t * 3.35 + n.id * 3.9);
    c.save();
    c.translate(round(n.x), round(n.y));
    if (n.id % 2) c.scale(-1, 1);
    box(c, '#051429bb', -14, 6, 28, 5);
    box(c, '#05142bbc', -10, 3, 19, 10);
    box(c, '#183452', -14, 6, 27, 4);
    box(c, '#285063', -9, 3, 18, 5);
    box(c, '#406d73', -5, 1, 10, 4);
    box(c, '#7b957c', -4, 1, 8, 2);
    box(c, '#69877c', -10, 4, 6, 2);
    box(c, '#506b67', 6, 5, 4, 2);
    box(c, '#112b47', -7, 8, 6, 2);
    box(c, '#8d9d81', -13, 7, 3, 2);
    box(c, '#8d9d81', 13, 8, 3, 2);
    box(c, '#2b4961', -16, 10, 3);
    box(c, '#0c2942', 8, 9, 3);
    const h = round(-5 - 2 * q);
    shine(c, 0, h, 19, '#ffd34c', 0.32 + 0.23 * q);
    box(c, '#a55726', -3, h - 2, 6, 6);
    box(c, gold, -2, h - 2, 4, 5);
    star(c, 0, h, cream, round(3 + q * 3));
    if (q > 0.62) star(c, 8, h - 4, gold, 2);
    c.restore();
  }
  // 金点尽量避开潜艇和相邻节点，靠近后改成绿色取物指示。
  function marker(c, s, n, t, active) {
    const r = radii[n.kind] || 22;
    const hue = active ? mint : gold;
    const f = 0.5 + 0.5 * sin(t * 4.1 + n.id);
    let dir = 0,
      best = -Infinity;
    // 普通金点的整个亮芯在 Helm.near 的 30px 命中半径内，直接点光就能靠近。
    const reach = active ? r + 14 : min(24, r + 5);
    for (const a of [-PI / 2, -PI / 3, (-2 * PI) / 3, PI / 2, PI / 3, (2 * PI) / 3, 0, PI]) {
      const x = n.x + cos(a) * reach,
        y = n.y + sin(a) * reach;
      let score = min(x - 45, 375 - x, y - 154, 596 - y, hypot(x - s.x, y - s.y) - 35, 35);
      for (const other of s.nodes) {
        if (other.gone || n === other) continue;
        const distance = hypot(x - other.x, y - other.y) - (radii[other.kind] || 20);
        score = min(score, distance);
      }
      if (score > best) {
        dir = a;
        best = score;
      }
      if (best >= 10) break;
    }
    const x = n.x + cos(dir) * (reach + f * 2),
      y = n.y + sin(dir) * (reach + f * 2);
    c.save();
    if (active) {
      const gap = r + 3 + f * 3;
      for (let j = 0; j < 4; j++) {
        const a = (PI / 2) * j + PI / 4;
        if (hypot(n.x + gap * cos(a) - s.x, n.y + gap * sin(a) - s.y) < 30) continue;
        arc(c, n.x, n.y, gap, ink, 6, a - 0.45, a + 0.45);
        arc(c, n.x, n.y, gap, mint, 3.5, a - 0.45, a + 0.45);
      }
      shine(c, x, y, 21, mint, 0.65);
      c.translate(x, y);
      c.rotate(dir + PI / 2);
      pointer(c, hue);
    } else {
      shine(c, x, y, 16, gold, 0.48 + 0.18 * f);
      box(c, ink, x - 5, y - 3, 10, 6);
      box(c, ink, x - 3, y - 5, 6, 10);
      box(c, '#ff9636', x - 3, y - 3, 6, 6);
      star(c, x, y, hue, 4);
      box(c, cream, x - 2, y - 2, 3, 3);
    }
    c.restore();
  }
  function pointer(c, hue) {
    for (let i = 0; i < 4; i++) box(c, ink, -11 + i * 2, -5 + i * 3, 22 - i * 4, 5);
    for (let i = 0; i < 4; i++) box(c, hue, -8 + i * 2, -3 + i * 2, 16 - i * 4, 2);
    box(c, ice, -8, -3, 16, 2);
  }
  function waypoint(c, s, t) {
    const dest = s.destination;
    if (!dest || !Number.isFinite(dest.x) || !Number.isFinite(dest.y)) return;
    const { x, y } = dest;
    if (hypot(x - s.x, y - s.y) < 25) return;
    const q = (t * 1.4) % 1;
    c.save();
    c.globalAlpha = 0.9 * (1 - q);
    arc(c, x, y, 8 + 15 * q, mint, 1.7);
    c.restore();
    for (let j = 0; j < 4; j++) {
      const a = (j * PI) / 2;
      arc(c, x, y, 9, ink, 4, a - 0.4, a + 0.4);
      arc(c, x, y, 9, ice, 2, a - 0.4, a + 0.4);
    }
    box(c, mint, x - 2, y - 2, 4, 4);
  }
  // 绘制和触屏共用同一个落点。靠近船的一侧留空，便于看见驾驶状态。
  const actionable = (n) => !n.gone && n.kind !== 'pearl' && n.kind !== 'spring';
  function gateAnchor(s) {
    let anchor,
      best = -Infinity;
    for (const x of [210, 158, 262]) {
      for (const y of [423, 586]) {
        let space = min(50, hypot(x - s.x, y - s.y) - 51);
        for (const n of s.nodes) {
          if (n.gone) continue;
          const d = hypot(x - n.x, y - n.y);
          space = min(space, d - (radii[n.kind] || 22));
          if (actionable(n) && d < 46) space -= 100;
        }
        if (x !== 210) space -= 26;
        if (space > best) {
          best = space;
          anchor = { x, y };
        }
      }
      if (x === 210 && best >= 0) break;
    }
    return anchor;
  }
  function gateHit(s, p) {
    if (s.locks !== 0 || s.phase !== 'aim') return false;
    // 与 Helm.near 使用相同的吸附半径，门体区域内的宝箱等交互点优先。
    const nearby = s.nodes.some((n) => actionable(n) && hypot(n.x - p.x, n.y - p.y) <= 30);
    if (nearby) return false;
    const { x, y } = gateAnchor(s);
    if (abs(p.x - x) <= 28 && abs(p.y - y) <= 17) return true;
    if (abs(p.x - x) <= 15 && abs(p.y - y) <= 32 && abs(p.y - 505) < 82) return true;
    return ((p.x - 210) / 90) ** 2 + ((p.y - 505) / 58) ** 2 <= 1;
  }
  function gate(c, s, t) {
    const close = s.highlight === -2;
    const color = close ? mint : gold;
    c.save();
    c.translate(210, 505);
    for (let j = 0; j < 4; j++) {
      const a = PI * 0.5 * j + PI / 4;
      c.beginPath();
      c.ellipse(0, 0, 91, 59, 0, a - 0.31, a + 0.31);
      c.lineWidth = 5;
      c.strokeStyle = ink;
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = color;
      c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const q = (i * 0.618 + t * 0.59) % 1;
      const x = (i % 2 ? 1 : -1) * (50 + 24 * sin(i * 23)),
        y = 50 - q * 101;
      if (hypot(x + 210 - s.x, y + 505 - s.y) < 34) continue;
      if (i % 3 === 0) star(c, x, y, color, 3);
      else box(c, color, x, y, 2, 3);
    }
    c.restore();
    const anchor = gateAnchor(s);
    const dir = anchor.y < 505 ? 1 : -1;
    c.save();
    c.translate(anchor.x, anchor.y);
    shine(c, 0, 0, 34, color, 0.44);
    box(c, ink, -24, -10, 48, 20);
    box(c, ink, -21, -13, 42, 26);
    box(c, color, -21, -12, 42);
    box(c, color, -21, 10, 42);
    c.fillStyle = color;
    c.font = '16px DeepPixel, sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillText(s.vault ? '开门' : '救援', 0, 0);
    c.scale(1, dir);
    c.translate(0, 19 + round(2 * sin(t * 4)));
    pointer(c, color);
    c.restore();
  }
  function draw(c, s, left = 0, right = 420) {
    if (s.phase === 'free' || s.phase === 'won') return;
    const { t = 0, x, y } = s,
      seen = new Set(s.seen || []);
    const radius = max(41, s.scanRadius || 105);
    c.save();
    c.imageSmoothingEnabled = false;
    shade(c, s, seen, radius);
    c.beginPath();
    c.rect(left, 132, right - left, 492);
    c.clip();
    lamp(c, s, radius, t);
    ping(c, s, radius);
    for (const n of s.nodes) {
      if (n.gone) continue;
      if (!seen.has(n.id) && !unhidden(n.kind)) {
        if (hypot(x - n.x, y - n.y) > 30) buried(c, n, t);
      } else if (n.id !== s.highlight && ['lock', 'signal', 'vent', 'ice', 'chest', 'star'].includes(n.kind)) {
        marker(c, s, n, t, false);
      }
    }
    waypoint(c, s, t);
    if (s.locks === 0) gate(c, s, t);
    const chosen = s.nodes.find((n) => n.id === s.highlight && !n.gone);
    if (chosen) marker(c, s, chosen, t, true);
    c.restore();
  }
  globalThis.DiveFog = { draw, gateHit };
})();
