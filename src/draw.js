/* 以固定高度布置活动区域，横向留给礁石与海底遗迹。 */
(() => {
  'use strict';
  const { sin, cos, PI, round } = Math;
  const TAU = 2 * PI;
  function create(canvas) {
    const c = canvas.getContext('2d', { alpha: false });
    let left = 0,
      right = 420,
      sx = 1,
      sy = 1,
      contact = null,
      prev = null;
    function resize() {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = round(canvas.clientWidth * ratio);
      canvas.height = round(canvas.clientHeight * ratio);
      sy = canvas.height / 760;
      sx = Math.min(sy, canvas.width / 354);
      left = 210 - canvas.width / sx / 2;
      right = 420 - left;
      c.imageSmoothingEnabled = false;
    }
    function line(points, color, width, dash = []) {
      if (!points.length) return;
      c.beginPath();
      c.setLineDash(dash);
      points.forEach(({ x, y }, i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
      c.setLineDash([]);
    }
    function circle(x, y, r, color, width) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    }
    function mark(x, y, size, color) {
      c.fillStyle = color;
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          c.fillRect(x + i * size, y + j * (size - 9), -i * 9, 2 * j);
          c.fillRect(x + i * size, y + j * (size - 9), -i * 2, -j * 8);
        }
    }
    // A layer of rippling chevrons shows where the flow starts and stops.
    function current({ vx, top, bottom }, t) {
      c.save();
      const dx = Math.sign(vx),
        h = bottom - top;
      const g = c.createLinearGradient(0, top, 0, bottom);
      g.addColorStop(0, '#5cf9ec0a');
      g.addColorStop(0.5, '#66ebe82c');
      g.addColorStop(1, '#5cf9ec0a');
      c.fillStyle = g;
      c.fillRect(0, top, 420, h);
      for (let i = 0; i < 21; i++) {
        const x = ((((i * 179 + vx * t * 0.56) % 460) + 460) % 460) - 20;
        const y = top + 8 + ((i * 41) % (h - 16)) + sin(t * 3 + i) * 3;
        c.globalAlpha = 0.38 * Math.max(0, Math.min(1, x / 50, (420 - x) / 50));
        c.fillStyle = '#a7fff7';
        c.fillRect(round(x), round(y), dx * (9 + (i % 4) * 6), 1.5);
      }
      for (let i = 0; i < 3; i++)
        for (let k = 0; k < 3; k++) {
          let x = 65 + i * 145 + k * dx * 11,
            y = top + h / 2;
          c.globalAlpha = 0.68 + 0.27 * cos(t * 5 - k);
          line(
            [
              { x: x - 5 * dx, y: y - 6 },
              { x, y },
              { x: x - 5 * dx, y: y + 6 },
            ],
            '#89ffeb',
            3,
          );
        }
      c.restore();
    }
    function target(s, t) {
      let { x, y } = s.level.target;
      c.save();
      const glow = c.createRadialGradient(x, y, 6, x, y, 74);
      glow.addColorStop(0, '#ffcd50a8');
      glow.addColorStop(0.55, '#f6a1232a');
      glow.addColorStop(1, '#fcac1600');
      c.fillStyle = glow;
      c.fillRect(x - 75, y - 75, 150, 150);
      c.fillStyle = '#000d26aa';
      c.beginPath();
      c.ellipse(x, y + 21, 37, 5, 0, 0, TAU);
      c.fill();
      mark(x, y, 38 + round(1.5 * sin(t * 3)), '#ffe475');
      const by = y - 45 + round(2.5 * sin(t * 4));
      c.fillStyle = '#ffd247';
      for (let j = 0; j < 5; j++) c.fillRect(x - 10 + 2 * j, by + j * 2, 20 - 4 * j, 2);
      for (let k = 0; k < 9; k++) {
        const p = (k * 0.27 + t * 0.42) % 1;
        c.fillStyle = '#fff2a3';
        c.globalAlpha = sin(p * PI) * 0.9;
        c.fillRect(round(x + sin(k * 13.1) * 30), round(y - 12 - 37 * p), 2, 2);
      }
      c.restore();
      Sprites.loot(c, s.index, x, y, t, 1.08);
    }
    function draw(engine) {
      const s = engine.state,
        t = s.t;
      const { x, y, level } = s;
      if (prev !== s || s.phase !== 'up') contact = null;
      prev = s;
      if (s.phase === 'up' && !contact) {
        contact = { time: t, x: s.carrying ? level.target.x : s.x, y: s.carrying ? level.target.y : s.y };
      }
      const bob = round(sin(t * 2) * 2);
      c.setTransform(sx, 0, 0, sy, -left * sx, 0);
      Ocean.draw(c, s, left, right);
      if (s.index === 2) {
        const g = c.createRadialGradient(x, 325, 15, x, 325, 370);
        g.addColorStop(0, '#05182b00');
        g.addColorStop(1, s.scan ? '#000e211c' : '#000c255c');
        c.fillStyle = g;
        c.fillRect(left, 0, right - left, 760);
      }
      for (const f of level.flows) current(f, t);
      for (const bar of level.bars) Sprites.bar(c, bar, t);
      if (!s.carrying) target(s, t);
      if (s.phase === 'aim' || s.phase === 'down') {
        if (s.scan > 0) {
          let path = engine.predict();
          c.save();
          c.globalAlpha = Math.min(1, s.scan * 4) * 0.72;
          circle(210, 200, ((3 - s.scan) * 275) % 520, '#88ffe85c', 2);
          line(path, '#7fffee', 2.7, [6, 6]);
          let p = path[path.length - 1];
          circle(p.x, p.y, 10, '#a9fff4', 2);
          c.restore();
        } else if (s.phase === 'aim') {
          line(
            [
              { x, y: y + 23 },
              { x, y: y + 85 },
            ],
            '#e3ffff80',
            2,
            [3, 7],
          );
        }
      }
      if (s.miss) {
        c.save();
        c.globalAlpha = Math.min(1, s.miss.ttl * 2);
        const { x: mx, y: my } = s.miss;
        circle(mx, my, 13, '#ff9477', 2);
        for (let i of [-1, 1])
          line(
            [
              { x: mx - 5, y: my - 5 * i },
              { x: mx + 5, y: my + 5 * i },
            ],
            '#ffb298',
            2,
          );
        c.restore();
      }
      // 缆绳随放钩路径折转，收线时始终连接艇体与吊爪。
      const base = { x: 210, y: 206 + bob },
        p = { x, y: y - 14 };
      const cable = [base];
      if (y > 277) {
        const cuts = [277];
        for (const f of level.flows) for (const h of [f.top, f.bottom]) if (h > 277 && h < y) cuts.push(h);
        for (const h of cuts) {
          let cx = x;
          for (const f of level.flows)
            cx -= (Math.max(0, Math.min(y, f.bottom) - Math.max(h, f.top)) * f.vx) / 340;
          if (h < p.y) cable.push({ x: Math.max(18, Math.min(402, cx)), y: h });
        }
      }
      cable.push(p);
      line(cable, '#061b32', 5);
      line(cable, '#78b3b5', 2.5);
      line(cable, '#254367', 2.5, [3, 5]);
      // 从原落点向抓钩收紧。隔栅吸附时让玩家看到物件真实经过的距离。
      const elapsed = contact ? t - contact.time : 0;
      if (contact && elapsed < 0.44) {
        c.save();
        c.globalAlpha = 1 - elapsed / 0.44;
        const color = s.carrying ? '#ffdf72' : '#ffc0a5';
        circle(contact.x, contact.y, 12 + elapsed * 104, color, 1.5);
        c.fillStyle = color;
        for (let i = 0; i < 14; i++) {
          const a = (i * TAU) / 14,
            r = 17 + ((i % 3) + 2) * 40 * elapsed;
          c.fillRect(round(contact.x + cos(a) * r), round(contact.y + sin(a) * r - 28 * elapsed), 3, 3);
        }
        c.restore();
      }
      if (s.carrying) {
        const k = contact ? Math.max(0, 1 - elapsed / (s.magnet ? 0.24 : 0.13)) ** 2 : 0;
        const px = x + (level.target.x - x) * k,
          py = y + 17 + (level.target.y - y - 17) * k;
        if (s.magnet && k > 0)
          line(
            [
              { x, y },
              { x: px, y: py },
            ],
            '#9bfff4',
            3,
            [3, 5],
          );
        Sprites.loot(c, s.index, px, py, t, 0.82 + k * 0.25);
      }
      Sprites.hook(c, x, y, t, s.magnet, s.carrying);
      Sprites.sub(c, 210, 174 + bob, t);
    }
    resize();
    return { resize, draw };
  }
  window.DiveView = { create };
})();
