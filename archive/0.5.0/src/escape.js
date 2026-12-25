/* 航道逃生。所有坐标都是 420×760 的画面坐标，时间单位为秒。 */
(function (root) {
  'use strict';

  const lanes = [105, 210, 315];
  const shipY = 540;
  const halfWidth = 18, halfHeight = 35;
  const gapMargin = 118 / 2 - halfWidth;
  const overlap = halfHeight + 36 / 2;
  const finish = 19.2;
  const epsilon = 1e-9;
  const level = Object.freeze({ name: '航道逃生', item: '深海珍珠', depth: 118 });

  // 航速从每秒 86 像素渐增。门间距按艇首到达时间倒推，前宽后紧。
  const distance = t => 86 * t + 1.5 * t * t;
  const timeAt = d => (Math.sqrt(86 * 86 + 6 * d) - 86) / 3;
  const gates = [[4, 0], [6.95, 1], [9.75, 2], [12.4, 0], [14.9, 2], [17.25, 1]]
    .map(([enter, gap]) => ({
      gap, enter, clear: timeAt(distance(enter) + 2 * overlap),
      start: shipY - overlap - distance(enter),
    }));
  // 第一、五颗在安全航线上，其余可以绕道取得。漏珠不扣耐久。
  const pearls = [[2.15, 0], [6, 2], [8.85, 0], [11.52, 1], [14.12, 2], [16.48, 0]]
    .map(([time, lane]) => ({ lane, start: shipY - distance(time) }));
  const exitStart = shipY - distance(finish);

  function create() {
    const s = {
      index: 1, level, t: 0, elapsed: 0, phase: 'ready',
      x: lanes[1], y: shipY, lane: 1, jet: 0, queued: false,
      travel: 0, hull: 3, passed: 0, pearls: 0, hitAt: null,
      gates: gates.map(g => ({ y: g.start, gap: g.gap, passed: false, hit: false })),
      pickups: pearls.map(p => ({
        x: lanes[p.lane], y: p.start, lane: p.lane, taken: false, takenAt: null,
      })),
      exitY: exitStart,
    };
    const sounds = [];
    let departure = 0;
    let motion = null;

    function steer() {
      const dx = lanes[s.lane] - s.x;
      s.queued = false;
      s.jet = Math.sign(dx);
      motion = dx ? {
        start: s.elapsed, from: s.x, dx, duration: Math.max(0.12, Math.abs(dx) / 395),
      } : null;
    }

    function press(dir) {
      if (dir !== -1 && dir !== 0 && dir !== 1) return false;
      if (s.phase === 'ready') {
        s.phase = 'sailing';
        departure = s.t;
        if (!dir) {
          sounds.push('ui');
          return true;
        }
      }
      if (s.phase !== 'sailing' || !dir || !lanes[s.lane + dir]) return false;
      // 按目标泳道叠加指令。艇首已入门时，允许提前选道，艇尾离门再转向。
      s.lane += dir;
      const gate = gates[s.passed];
      if (gate && s.elapsed >= gate.enter - epsilon && !s.gates[s.passed].hit) s.queued = true;
      else steer();
      sounds.push('nudge');
      return true;
    }

    function move(t) {
      s.elapsed = t;
      s.t = departure + t;
      s.travel = distance(t);
      s.exitY = exitStart + s.travel;
      if (motion) {
        const f = Math.min(1, (t - motion.start) / motion.duration);
        s.x = motion.from + motion.dx * f * f * (3 - 2 * f);
        if (f >= 1 - epsilon) {
          s.x = motion.from + motion.dx;
          motion = null;
          s.jet = 0;
        }
      }
      for (let i = 0; i < gates.length; i++) s.gates[i].y = gates[i].start + s.travel;
      for (let i = 0; i < pearls.length; i++) s.pickups[i].y = pearls[i].start + s.travel;
    }

    function collect() {
      for (const p of s.pickups) {
        if (p.taken) continue;
        // 圆珠与艇体矩形的最近点，不能仅根据目标泳道计分。
        const dx = Math.max(0, Math.abs(p.x - s.x) - halfWidth);
        const dy = Math.max(0, Math.abs(p.y - s.y) - halfHeight);
        if (dx * dx + dy * dy > 9 * 9) continue;
        p.taken = true;
        p.takenAt = s.t;
        sounds.push('pin' + (1 + s.pearls % 3));
        s.pearls++;
      }
    }

    function checkGate() {
      const spec = gates[s.passed], gate = s.gates[s.passed];
      if (!spec || s.elapsed < spec.enter - epsilon) return;
      if (!gate.hit && Math.abs(s.x - lanes[gate.gap]) > gapMargin + epsilon) {
        gate.hit = true;
        s.hull--;
        s.hitAt = s.t;
        sounds.push('miss');
        if (!s.hull) {
          s.phase = 'lost';
          return;
        }
        if (s.queued) steer();
      }
      if (s.elapsed >= spec.clear - epsilon) {
        gate.passed = true;
        s.passed++;
        if (!gate.hit) sounds.push('catch');
        if (s.queued) steer();
      }
    }

    function step(dt) {
      if (!Number.isFinite(dt) || dt <= 0) return false;
      if (s.phase === 'ready') {
        s.t += dt;
        return true;
      }
      if (s.phase !== 'sailing') return false;
      const end = Math.min(finish, s.elapsed + dt);
      // 分别检查入门、离门两个边界及中间经过的整段。固定采样网格防止大帧跨过珍珠。
      while (s.elapsed < end) {
        const gate = gates[s.passed];
        const sample = (Math.floor(s.elapsed * 240 + epsilon) + 1) / 240;
        let next = Math.min(sample, end);
        if (gate) {
          const boundary = s.elapsed < gate.enter - epsilon ? gate.enter : gate.clear;
          next = Math.min(next, boundary);
        }
        move(next);
        checkGate();
        if (s.phase === 'lost') break;
        collect();
        if (s.elapsed >= finish - epsilon) {
          move(finish);
          s.phase = 'won';
          break;
        }
      }
      return true;
    }

    return { state: s, step, press, drainSounds: () => sounds.splice(0) };
  }

  root.ChannelEscape = { create };
  if (typeof module === 'object' && module.exports) module.exports = root.ChannelEscape;
})(globalThis);
