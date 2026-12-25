/* 双钩救援。每个扣环独立判定，只有两侧一起出力才会打开网口。 */
(function (root) {
  'use strict';
  const { sin, cos, PI, abs, round, min, max } = Math;
  const stages = Object.freeze([
    { name: '搁浅沙洲', depth: 48, drift: 0, speed: 1.38, window: 21 },
    { name: '回旋礁', depth: 126, drift: 14, speed: 1.70, window: 18 },
    { name: '潮汐峡口', depth: 208, drift: 18, speed: 2.02, window: 16 },
  ].map(s => Object.freeze({ ...s, item: '被困的鳐鱼' })));
  const DROP = 0.35, BACK = 0.32, TOGETHER = 1.5, ESCAPE = 1.9;
  const clamp = x => min(1, max(0, x));
  const ease = v => { const x = clamp(v); return x * x * (3 - 2 * x); };
  const mix = (a, b, f) => a + (b - a) * f;

  function arm(dir) {
    return { dir, status: 'idle', ready: false, blocked: false, pulled: false, misses: 0, since: 0 };
  }

  function create(stage = 0) {
    if (!Number.isInteger(stage) || stage < 0 || stage >= stages.length) throw new RangeError('救援海域编号须为 0 至 2');
    const level = stages[stage];
    const s = {
      stage, index: 4, level, t: 0, phase: 'rescue', mode: 'aim', attempts: 0,
      left: arm(-1), right: arm(1), hint: '', leftLabel: '', rightLabel: '',
      remaining: 0, releaseTime: 0,
    };
    const arms = [s.left, s.right], effects = [];
    let pullAt = null, releasedAt = 0, retryUntil = 0;
    const sound = key => effects.push(key);

    // 轻微的浪涌和瞄准摆动并不等速。扣环发绿时按下即锁定，不用预判自动追踪时间。
    function ringX(a, t) {
      return 210 + a.dir * 87 + level.drift * sin(t * 1.16 + a.dir * 0.41);
    }
    function sweep(a, t) {
      return 210 + a.dir * (87 + 44 * sin(level.speed * t + (a.dir < 0 ? -0.23 : -1.36)));
    }
    function place(a) {
      const t = s.t, age = t - a.since;
      const locked = a.status === 'locked';
      a.blocked = stage === 2 && a === s.left && s.right.status !== 'locked';
      const spread = ease(s.releaseTime / 0.55);
      const tension = a.pulled ? ease((t - a.pullAt) / 0.19) : 0;
      const lift = mix(tension * 0.33, 1, spread);
      const baseX = locked ? a.anchorX : ringX(a, t);
      a.ringX = mix(baseX, 210 + 133 * a.dir, lift);
      a.ringY = 412 + (level.drift ? sin(t * 2 + a.dir) * 5 : 0) - lift * 62;
      const aimX = sweep(a, t);
      const tolerance = level.window + min(a.misses, 3) * 3;
      a.ready = !a.blocked && a.status === 'idle' && abs(aimX - a.ringX) <= tolerance;
      const top = 269 + 4 * sin(t * 1.7 + a.dir);
      if (locked) {
        a.x = a.ringX;
        a.y = a.ringY - 8;
      } else if (a.status === 'down') {
        a.x = a.hit ? mix(a.startX, a.ringX, ease(age / DROP)) : a.startX;
        a.y = mix(a.startY, a.hit ? a.ringY - 8 : 413, ease(age / DROP));
      } else if (a.status === 'back') {
        a.x = mix(a.startX, aimX, ease(age / BACK));
        a.y = mix(413, top, ease(age / BACK));
      } else {
        a.x = aimX;
        a.y = top;
      }
    }
    function label(a, side) {
      if (s.mode === 'spread') return a.pulled ? '就绪' : side + '拉';
      if (a.blocked) return '待解';
      if (a.status === 'locked') return '已扣';
      return side + '钩';
    }
    function hint() {
      if (s.mode === 'release' || s.mode === 'done') return '网口已打开，鳐鱼自由了！';
      if (s.mode === 'spread') {
        if (s.left.pulled) return '趁力道没松，快点右拉！';
        if (s.right.pulled) return '趁力道没松，快点左拉！';
        return retryUntil > s.t ? '已松力，两钩还在！再点左拉和右拉' : '两环已扣！快速点左拉和右拉';
      }
      if (arms.some(a => a.status === 'back')) return '偏了，等扣环变绿再放钩';
      if (s.left.blocked) return '先等右环变绿，点右钩解除压绳';
      if (s.left.status === 'locked') return '左环扣好了，等右环变绿点右钩';
      if (s.right.status === 'locked') return '右环扣好了，等左环变绿点左钩';
      return stage ? '扣环随浪移动，变绿就点同侧钩' : '哪个扣环变绿，就点哪边的钩';
    }
    function update() {
      for (const a of arms) place(a);
      s.leftLabel = label(s.left, '左');
      s.rightLabel = label(s.right, '右');
      s.hint = hint();
    }

    function press(dir) {
      if ((dir !== -1 && dir !== 1) || s.phase !== 'rescue') return false;
      const a = dir === -1 ? s.left : s.right;
      if (s.mode === 'aim') {
        if (a.blocked || a.status !== 'idle') return false;
        a.startX = a.x;
        a.startY = a.y;
        a.hit = a.ready;
        a.status = 'down';
        a.since = s.t;
        s.attempts++;
        sound('drop');
      } else if (s.mode === 'spread' && !a.pulled) {
        a.pulled = true;
        a.pullAt = s.t;
        if (pullAt === null) {
          pullAt = s.t;
          s.remaining = TOGETHER;
          sound('pin1');
        } else {
          s.mode = 'release';
          releasedAt = s.t;
          s.remaining = 0;
          sound('boost');
        }
      } else return false;
      update();
      return true;
    }

    function step(dt) {
      if (!Number.isFinite(dt) || dt <= 0 || s.phase === 'won') return false;
      s.t += dt;
      if (s.mode === 'aim') {
        for (const a of arms) {
          if (a.status === 'down' && s.t + 1e-9 >= a.since + DROP) {
            a.since += DROP;
            if (a.hit) {
              a.status = 'locked';
              a.anchorX = ringX(a, a.since);
              sound('catch');
            } else {
              a.misses++;
              a.status = 'back';
              sound('miss');
            }
          }
          if (a.status === 'back' && s.t + 1e-9 >= a.since + BACK) a.status = 'idle';
        }
        if (arms.every(a => a.status === 'locked')) {
          s.mode = 'spread';
          sound('pin2');
        }
      } else if (s.mode === 'spread' && pullAt !== null) {
        s.remaining = max(0, TOGETHER - (s.t - pullAt));
        if (s.remaining < 1e-9) {
          retryUntil = pullAt + TOGETHER + 2;
          pullAt = null;
          s.remaining = 0;
          for (const a of arms) a.pulled = false;
          sound('miss');
        }
      } else if (s.mode === 'release') {
        s.releaseTime = min(ESCAPE, s.t - releasedAt);
        if (s.releaseTime + 1e-9 >= ESCAPE) {
          s.releaseTime = ESCAPE;
          s.mode = 'done';
          s.phase = 'won';
        }
      }
      update();
      return true;
    }

    update();
    return {
      state: s, step, press,
      draw: (ctx, left = 0, right = 420) => paint(ctx, s, left, right),
      drainSounds: () => effects.splice(0),
    };
  }

  // 使用同一套像素精灵和海底视口，网的两片各自跟随对应扣环。
  const ink = '#07172f', gold = '#ffcd53', mint = '#76ffcc', coral = '#ff856f';
  function paint(c, s, left, right) {
    const sprites = root.Sprites, t = s.t, age = s.releaseTime;
    const arms = [s.left, s.right], open = ease(age / 0.55), bob = round(sin(t * 2) * 2);
    c.save();
    c.imageSmoothingEnabled = false;
    c.lineJoin = 'round';
    function box(color, x, y, w, h) {
      c.fillStyle = color;
      c.fillRect(round(x), round(y), w, h);
    }
    function wire(color, width, points, dash = []) {
      c.beginPath();
      c.setLineDash(dash);
      c.strokeStyle = color;
      c.lineWidth = width;
      points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      c.stroke();
      c.setLineDash([]);
    }
    function circle(x, y, r, color, w) {
      c.beginPath();
      c.arc(x, y, r, 0, PI * 2);
      c.lineWidth = w;
      c.strokeStyle = color;
      c.stroke();
    }
    function glow(x, y, size, color, strength) {
      c.save();
      const g = c.createRadialGradient(x, y, 0, x, y, size);
      g.addColorStop(0, color);
      g.addColorStop(1, color + '00');
      c.globalAlpha *= strength;
      box(g, x - size, y - size, size * 2, size * 2);
      c.restore();
    }
    function check(x, y) {
      const p = [[x - 7, y], [x - 2, y + 5], [x + 7, y - 6]];
      wire(ink, 7, p);
      wire(mint, 3, p);
    }
    function chevron(x, y, dir, color) {
      for (let k = 0; k < 4; k++) {
        box(color, x + dir * k * 2, y - 8 + 2 * k, 4, 4);
        box(color, x + dir * k * 2, y + 4 - 2 * k, 4, 4);
      }
    }
    // 每块网由边绳、浮子、压舱坠子和菱形网眼构成。网片向外折叠，中央留出游离路径。
    function panel(a, front) {
      const d = a.dir;
      function node(i, j) {
        const u = i / 5, v = j / 8;
        const outside = mix(a.ringX, 210 + d * 86, v) + d * 30 * sin(v * PI);
        const inside = 210 + d * open * (108 - 44 * v);
        const x = mix(inside, outside, u);
        const y0 = mix(438 - open * 63, a.ringY + 9, u);
        const y = mix(y0, 590 - u * 14, v) + 3 * sin(u * PI);
        return [x, y];
      }
      c.save();
      c.globalAlpha = front ? 0.34 : 0.8;
      c.strokeStyle = front ? '#c0dbb8' : '#082039';
      c.lineWidth = front ? 1.3 : 3;
      c.beginPath();
      for (let j = 0; j < 8; j++) {
        for (let i = 0; i < 5; i++) {
          const f = (i + j) % 2;
          c.moveTo(...node(i + f, j));
          c.lineTo(...node(i + 1 - f, j + 1));
        }
      }
      c.stroke();
      c.restore();
      if (!front) return;
      const edge = Array.from({ length: 9 }, (_, j) => node(5, j));
      const bottom = Array.from({length: 6}, (_, i) => node(i, 8));
      const rim = Array.from({length: 6}, (_, i) => node(i, 0));
      wire(ink, 6, [...edge, ...bottom.reverse()]);
      wire('#99624d', 3, edge, [5, 2]);
      wire('#b48c61', 2, bottom, [3, 2]);
      wire(ink, 7, rim);
      wire('#986449', 4, rim);
      wire('#ffbd68', 3, rim, [6, 5]);
      for (let i = 1; i < 5; i += 2) {
        const [x, y] = rim[i];
        box(ink, x - 6, y - 6, 12, 12);
        box('#c15437', x - 4, y - 4, 8, 8);
        box('#ff9159', x - 4, y - 4, 8, 5);
        box('#fff6cb', x - 2, y - 4, 4, 8);
      }
      const [bx, by] = edge[8];
      box(ink, bx - 12, by, 24, 16);
      box('#37607a', bx - 10, by + 2, 20, 9);
      box('#89b1bd', bx - 9, by + 2, 18, 2);
      box('#132948', bx - 3, by + 5, 6, 4);
    }
    // 水流引起两只扣环同向摆动，短线表示此刻的流向。
    if (s.level.drift && !open) {
      const d = cos(t * 1.16) >= 0 ? 1 : -1;
      for (let k = 0; k < 18; k++) {
        const x = 61 + ((277 + k * 97 + 44 * sin(t * 1.16)) % 291);
        box('#71e6ff52', x, 371 + (k * 19) % 54, d * (8 + k % 5 * 2), 2);
      }
    }
    glow(210, 508, 137, '#2bafcc', 0.32);
    for (const a of arms) panel(a, false);
    const climb = ease((age - 0.24) / 0.96), swim = clamp((age - 0.76) / 1.14);
    const rx = 202 + 6 * sin(t * 1.6) + (right - 202 + 94) * swim * swim;
    const ry = 509 + 6 * sin(t * 3.2) - 211 * climb - 34 * swim;
    function ray() {
      glow(rx + 10, ry, 77, '#71edee', 0.23);
      sprites.ray(c, rx, ry, t + 0.8 * climb, 1.15);
      for (let k = 0; k < 7; k++) {
        const p = (k * 0.23 + t * 0.5) % 1;
        circle(rx + 45 + sin(k * 5 + t) * 8 - p * 20, ry - 4 - p * 43, 1 + k % 3, '#adfbff95', 1.4);
      }
    }
    if (!open) ray();
    for (const a of arms) panel(a, true);
    if (s.left.blocked) {
      wire(ink, 7, [[s.left.ringX, s.left.ringY + 6], [210, 448], [s.right.ringX, s.right.ringY + 6]]);
      wire(coral, 3, [[s.left.ringX, s.left.ringY + 6], [210, 448], [s.right.ringX, s.right.ringY + 6]], [5, 3]);
    }
    for (const a of arms) {
      const { x, y, ringX: cx, ringY: cy } = a;
      const locked = a.status === 'locked';
      const active = locked || a.ready || (a.status === 'down' && a.hit);
      const color = a.blocked ? '#8098a9' : active ? mint : gold;
      if (a.status === 'idle' && !a.blocked) {
        wire(active ? '#80ffdccc' : '#deeffa8c', active ? 3 : 2, [[x, y + 24], [x, cy - 19]], [4, 6]);
        const py = cy - 30 + 2 * sin(6 * t);
        for (let k = 0; k < 4; k++) box(color, x - 8 + k * 2, py + 2 * k, 16 - 4 * k, 2);
      }
      const cable = [[210 + a.dir * 22, 208 + bob], [x, y - 16]];
      wire(ink, 6, cable);
      wire(locked ? '#38daca' : '#9bb9c5', 2.6, cable);
      wire('#243e5c', 2.6, cable, [3, 6]);
      glow(cx, cy, active ? 48 : 32, color, active ? 0.5 : 0.22);
      if (a.ready) circle(cx, cy, 23 + 2 * sin(t * 8), '#acffdfa9', 2);
      circle(cx, cy, 13, ink, 10);
      circle(cx, cy, 13, color, 6);
      circle(cx, cy - 1, 13, '#fffbd980', 2);
      if (a.blocked) {
        circle(cx, cy - 2, 4, '#d6e4e5', 3);
        box('#d6e4e5', cx - 7, cy, 14, 8);
        box(ink, cx - 1, cy + 2, 2, 4);
      }
      if (a.blocked) c.globalAlpha = 0.52;
      sprites.hook(c, x, y, t, false, locked, true);
      c.globalAlpha = 1;
      if (locked) check(cx, cy + 6);
      if (a.status === 'back' || (locked && t - a.since < 0.32)) {
        const f = clamp((t - a.since) / 0.32), px = locked ? cx : a.startX;
        c.globalAlpha = 1 - f;
        circle(px, cy, 11 + 32 * f, locked ? mint : coral, 3);
        if (!locked) for (const dy of [-8, 8]) wire(coral, 4, [[px - 8, cy + dy], [px + 8, cy - dy]]);
        c.globalAlpha = 1;
      }
    }
    if (s.mode === 'spread') {
      const f = s.remaining ? s.remaining / TOGETHER : 1;
      box(ink, 153, 304, 114, 14);
      box('#235774', 156, 307, 108, 8);
      box(f < 0.3 ? coral : mint, 156, 307, round(108 * f), 8);
      for (const a of arms) {
        if (a.pulled) check(210 + a.dir * 77, 311);
        else for (let j = 0; j < 2; j++) chevron(208 + a.dir * (66 + j * 12 + 3 * sin(t * 6)), 311, a.dir, gold);
      }
    }
    if (open) {
      for (let i = 0; i < 24; i++) {
        const u = clamp((age - (i % 5) * 0.08) / 1.1);
        if (u > 0 && u < 1) circle(210 + 97 * sin(i * 6.8) * u, 436 - u * (82 + i * 5), 1 + i % 4, '#abfffaa6', 1.5);
      }
      ray();
    }
    sprites.sub(c, 210, 174 + bob, t, { thruster: true, magnet: true, dual: true });
    c.restore();
  }

  root.ReefRescue = { stages, create };
  if (typeof module === 'object' && module.exports) module.exports = root.ReefRescue;
})(globalThis);
