/* 打捞模拟只处理逻辑坐标和秒。外部负责绘制、音效、关卡进度和暂停。 */
(function (root) {
  'use strict';

  const CENTER = 210,
    MOUNT = 209,
    LAUNCH = 277,
    FLOOR = 594;
  // 洋流按原标定速度换算坡度，改变放钩时间不会挪动航道。
  const FLOW_SCALE = 340,
    DESCENT = 210,
    ASCENT = 325,
    HOOK = 8,
    PUSH = 42,
    PUSH_DEPTH = 50,
    PIN_RADIUS = 16;
  const levels = [
    {
      name: '浅滩残骸',
      depth: 36,
      target: { x: 246, y: FLOOR, r: 42 },
      flows: [],
      bars: [],
      item: '黑匣子',
      hint: '对准发光的黑匣子，点一下放钩',
      story: '黑匣子上刻着「潜星 07」，正是我们的艇号。失事日期竟然是明天。',
    },
    {
      name: '横流峡谷',
      depth: 118,
      target: { x: 195, y: FLOOR, r: 40 },
      flows: [{ top: 341, bottom: 511, vx: 146 }],
      bars: [],
      item: '声呐模块',
      hint: '从左侧放钩，偏右可向左推',
      story: '接上声呐，黑暗里传来三声回响。沉船的舱门还开着。',
    },
    {
      name: '漆黑船舱',
      depth: 216,
      target: { x: 275, y: FLOOR, r: 34 },
      flows: [],
      bars: [
        { x: 0, y: 429, w: 216, h: 18 },
        { x: 334, y: 429, w: 86, h: 18 },
      ],
      item: '磁力线圈',
      hint: '开声呐，让虚线穿过右侧缺口',
      story: '线圈装上吊钩，磁力恢复了。浅滩铁栅下面那本日志，终于有办法拿了。',
    },
    {
      name: '旧海图',
      depth: 36,
      target: { x: 144, y: FLOOR, r: 32 },
      flows: [{ top: 320, bottom: 405, vx: 80 }],
      bars: [
        { x: 0, y: 402, w: 100, h: 14 },
        { x: 188, y: 402, w: 232, h: 14 },
        { x: 58, y: 511, w: 172, h: 18, grate: true },
      ],
      item: '航行日志',
      hint: '先开磁力，再从左侧穿过窄门',
      story: '日志最后一页夹着旧海图。一个红圈标出了信标的位置，旁边是我的笔迹。',
    },
    {
      name: '双向暗流',
      depth: 530,
      descent: 160,
      target: { x: 180, y: FLOOR, r: 22 },
      flows: [
        { top: 297, bottom: 357, vx: 204 },
        { top: 410, bottom: 570, vx: -136 },
      ],
      bars: [
        { x: 0, y: 365, w: 259, h: 12 },
        { x: 313, y: 365, w: 107, h: 12 },
        { x: 0, y: 521, w: 164, h: 14 },
        { x: 229, y: 521, w: 191, h: 14 },
      ],
      item: '失踪的信标',
      hint: '穿过上门后，向左推一次',
      story: '信标里传来我的求救声：“潜星 07，别回浅滩！”我立刻改了航线。黑匣子上，明天的失事记录消失了。',
    },
  ];

  // 关卡配置可被所有实例共用，但某次重试不能意外改写另一局的地形。
  function freezeTree(object) {
    for (const value of Object.values(object)) {
      if (value && typeof value === 'object') freezeTree(value);
    }
    return Object.freeze(object);
  }
  freezeTree(levels);

  // 每层只积算实际穿越的水深。侧推曲线起止速度均为零，整条路径可按深度回放。
  function drift(level, start, y, shift) {
    let x = start;
    for (const layer of level.flows) {
      if (y <= layer.top) break;
      const distance = Math.min(y, layer.bottom) - layer.top;
      x = Math.max(18, Math.min(402, x + (distance * layer.vx) / FLOW_SCALE));
    }
    if (shift && y > shift.y) {
      const f = Math.min(1, (y - shift.y) / PUSH_DEPTH);
      x += PUSH * shift.dir * f * f * (3 - 2 * f);
      x = Math.max(18, Math.min(402, x));
    }
    return x;
  }

  // 共鸣珠只标记可选航道。前后两段相距一次侧推，主目标始终可用原航道获取。
  function pinRoute(level, start, depths, dir = 0, after = 3) {
    return depths.map((y, i) => ({
      x: Math.round(drift(level, start + (i >= after ? dir * PUSH : 0), y)),
      y,
      lit: null,
    }));
  }

  const routes = [
    (l) => pinRoute(l, 246, [341, 424, 512]),
    (l) => pinRoute(l, 164, [339, 395, 519], -1, 2),
    (l) => pinRoute(l, 233, [338, 473, 521], 1, 1),
    (l) => pinRoute(l, 166, [323, 441, 478], -1, 1),
    (l) => pinRoute(l, 250, [318, 396, 496], -1, 2),
  ];

  // 预览与发射共用首次接触判断。逐像素检查铁梁厚度，低帧率也不会穿过梁。
  function cast(level, start, magnet, first, shift) {
    const { target, bars } = level;
    const reach = target.r + (first ? 18 : 0) + (magnet ? 14 : 0);
    for (const bar of bars) {
      for (let y = bar.y - HOOK; y <= bar.y + bar.h + HOOK; y++) {
        const x = drift(level, start, y, shift);
        if (x < bar.x - HOOK || x > bar.x + bar.w + HOOK) continue;
        if (bar.grate) {
          if (!magnet) return { x, y, reason: '点亮磁力钩，再放钩' };
          if (Math.abs(x - target.x) <= reach) return { x, y, reason: null };
          return { x, y, reason: x > target.x ? '磁力钩再往左' : '磁力钩再往右' };
        }
        if (level === levels[4] && bar.y > 500 && !shift) {
          return { x, y, reason: '过上门后，记得向左推' };
        }
        const side = bar.x === 0 ? '右' : '左';
        const beam = bars.length > 2 ? (bar.y < 500 ? '上层' : '下层') : '';
        return { x, y, reason: '碰到' + beam + '横梁，往' + side + '放钩' };
      }
    }
    const x = drift(level, start, target.y, shift);
    let reason = null;
    const side = x > target.x ? '左' : '右';
    if (level === levels[3]) reason = magnet ? '往' + side + '移，对准日志' : '点亮磁力钩，再放钩';
    else if (Math.abs(x - target.x) > reach) {
      reason = level === levels[4] && !magnet ? '差一点！试试磁力钩' : '下次往' + side + '一点';
    }
    return { x, y: target.y, reason };
  }

  function create(index = 0, upgraded = index >= 1) {
    if (!Number.isInteger(index) || !levels[index]) throw new RangeError('关卡编号须为 0 至 4');
    return simulate(index, levels[index], routes[index](levels[index]), !!upgraded);
  }

  // 每轮独立播种，同一局重开不受其他轮数或尝试次数影响。
  function challenge(round, seed) {
    if (!Number.isSafeInteger(round) || round < 1 || !Number.isSafeInteger(seed)) {
      throw new RangeError('深渊轮次须为正整数，种子须为整数');
    }
    let rng = seed ^ Math.imul(round, 0x9e3779b9);
    function pick(lo, hi) {
      rng = (rng + 0x6d2b79f5) | 0;
      let n = Math.imul(rng ^ (rng >>> 15), rng | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return lo + Math.floor((((n ^ (n >>> 14)) >>> 0) / 4294967296) * (hi - lo + 1));
    }
    const grade = Math.min(round - 1, 12);
    const sign = (round ^ seed) & 1 ? 1 : -1;
    const flows = [
      { top: pick(300, 324), bottom: 407, vx: sign * pick(126 + 4 * grade, 183 + 4 * grade) },
      { top: 447, bottom: pick(554, 570), vx: -sign * pick(75 + 3 * grade, 172 + 3 * grade) },
    ];
    // 先预留一条从摆幅内出发、全程远离侧壁的航道，再沿航道放置目标和横梁。
    const channel = { flows };
    const upper = drift(channel, CENTER, 407) - CENTER;
    const total = drift(channel, CENTER, FLOOR) - CENTER;
    const lo = Math.ceil(Math.max(110, 95 - upper, 95 - total));
    const hi = Math.floor(Math.min(310, 325 - upper, 325 - total));
    const start = pick(lo, hi);
    const bars = [];
    function gap(y) {
      // 连钩头半径和横梁厚度内的横向位移一起计入，两端都留出放钩误差。
      const h = 14,
        margin = HOOK + 45 - 2 * grade;
      const a = drift(channel, start, y - HOOK);
      const b = drift(channel, start, y + h + HOOK);
      const left = Math.floor(Math.min(a, b)) - margin;
      const right = Math.ceil(Math.max(a, b)) + margin;
      bars.push({ x: 0, y, w: left, h }, { x: right, y, w: 420 - right, h });
    }
    gap(pick(416, 423));
    if (round >= 3) gap(pick(500, 520));
    const level = freezeTree({
      name: '深渊暗礁',
      depth: 530 + 50 * round,
      target: { x: Math.round(start + total), y: FLOOR, r: Math.max(15, 35 - 2 * grade) },
      flows,
      bars,
      item: '深渊信标',
      story: '',
      hint: sign > 0 ? '先右后左，声呐探路' : '先左后右，声呐探路',
    });
    // 深渊的前两颗珠子在主航道靠中央的一侧，第二颗之后推回主航道。
    const dir = start >= CENTER ? 1 : -1;
    return simulate(4, level, pinRoute(level, start - dir * PUSH, [326, 369, 476], dir, 2), true);
  }

  function simulate(index, level, pins, thruster) {
    const descent = level.descent || DESCENT;
    const direction = index === 1 || index === 3 ? -1 : 1;
    const swing = index === 2 ? 1.12 : 1.32;
    // 首次开摆错开各关节奏，空钩回到挂点后则从正中重新摆动。
    const opening = [0, Math.asin(66 / 150), -0.3, 0.96, 0][index];
    const state = {
      index,
      t: 0,
      phase: 'aim',
      x: CENTER + 150 * Math.sin(opening),
      y: LAUNCH,
      carrying: false,
      attempts: 0,
      magnet: false,
      scan: 0,
      cooldown: 0,
      miss: null,
      thruster,
      shift: null,
      boost: null,
      pins,
      combo: 0,
      level,
    };
    let origin = CENTER,
      hit = null,
      elapsed = 0;

    function sonar() {
      if (index < 2 || state.phase !== 'aim' || state.cooldown > 0) return false;
      state.scan = 3;
      state.cooldown = 5;
      return true;
    }

    function toggleMagnet() {
      if (index < 3 || state.phase !== 'aim') return false;
      state.magnet = !state.magnet;
      return true;
    }

    function nextHit() {
      return cast(level, state.x, state.magnet, index === 0 && state.attempts === 0);
    }

    function drop() {
      if (state.phase !== 'aim') return false;
      origin = state.x;
      hit = nextHit();
      state.attempts++;
      state.phase = 'down';
      state.miss = null;
      state.shift = null;
      state.boost = null;
      state.combo = 0;
      for (const pin of pins) pin.lit = null;
      elapsed = 0;
      return true;
    }

    function nudge(dir) {
      if (state.phase !== 'down' || !thruster || state.shift || (dir !== -1 && dir !== 1)) return false;
      state.shift = { dir, y: state.y, time: state.t };
      // 从原点重算首次碰撞。侧推前的路径不变，撞到横梁侧边也会截停。
      hit = cast(level, origin, state.magnet, index === 0 && state.attempts === 1, state.shift);
      return true;
    }

    function boost() {
      if (state.phase !== 'up' || state.boost !== null) return false;
      const perfect = state.y >= 345 - 1e-9 && state.y <= 465 + 1e-9;
      state.boost = perfect ? 'perfect' : 'miss';
      return perfect;
    }

    // 缆绳和声呐采用同一条轨迹。返回新的点数组，避免渲染层改写命中状态。
    function trace(start, from, to, shift) {
      const depths = [from, to];
      for (const { top, bottom, vx } of level.flows) {
        const x = drift(level, start, top);
        const wall = top + ((vx > 0 ? 402 - x : 18 - x) * FLOW_SCALE) / vx;
        for (const y of [top, bottom, Math.min(wall, bottom)]) {
          if (y > from && y < to) depths.push(y);
        }
      }
      if (shift) {
        for (let i = 0; i <= PUSH_DEPTH; i += 5) {
          const y = shift.y + i;
          if (y > from && y < to) depths.push(y);
        }
      }
      for (let y = from + 10; y < to; y += 10) depths.push(y);
      return Array.from(new Set(depths))
        .sort((a, b) => a - b)
        .map((y) => ({ x: drift(level, start, y, shift), y }));
    }

    function predict() {
      if (state.phase === 'aim') return trace(state.x, LAUNCH, nextHit().y, null);
      if (state.phase === 'down') return trace(origin, state.y, hit.y, state.shift);
      return [];
    }

    function cable() {
      return state.y > LAUNCH ? trace(origin, LAUNCH, state.y, state.shift) : [];
    }

    function place(y) {
      state.x = drift(level, origin, y, state.shift);
      state.y = y;
    }

    // 一帧可以跨过多颗珠子，依照首次接触的纵坐标还原每颗的发光时刻。
    function descend(to) {
      for (const pin of pins) {
        if (pin.lit !== null || to < pin.y - PIN_RADIUS || state.y > pin.y + PIN_RADIUS) continue;
        const begin = Math.max(Math.floor(state.y) + 1, pin.y - PIN_RADIUS);
        const end = Math.min(to + 1e-9, pin.y + PIN_RADIUS);
        for (let y = begin; y <= end; y++) {
          const dx = drift(level, origin, y, state.shift) - pin.x;
          if (dx * dx + (y - pin.y) ** 2 <= PIN_RADIUS ** 2) {
            pin.lit = state.t - Math.max(0, to - y) / descent;
            state.combo++;
            break;
          }
        }
      }
      place(to);
    }

    function advance(dt, rate = 1) {
      state.t += dt;
      elapsed += dt * rate;
      // 在 60 Hz 等非整除步长下，避免 5 秒后仍残留极小的冷却时间。
      state.scan = state.scan <= dt + 1e-9 ? 0 : state.scan - dt;
      state.cooldown = state.cooldown <= dt + 1e-9 ? 0 : state.cooldown - dt;
      if (state.miss && (state.miss.ttl -= dt) <= 0) state.miss = null;
    }

    function step(dt) {
      if (!Number.isFinite(dt) || dt <= 0 || state.phase === 'won') return false;
      // 大步长也按接触点、收绳结束点分段结算，保留跨阶段的剩余时间。
      while (dt > 0 && state.phase !== 'won') {
        if (state.phase === 'aim') {
          advance(dt);
          state.x = CENTER + 150 * Math.sin((state.attempts ? 0 : opening) + direction * elapsed * swing);
          break;
        }
        if (state.phase === 'down') {
          const duration = (hit.y - LAUNCH) / descent;
          const part = Math.min(dt, duration - elapsed);
          advance(part);
          dt -= part;
          if (elapsed < duration - 1e-9) {
            descend(LAUNCH + elapsed * descent);
            break;
          }
          descend(hit.y);
          state.phase = 'up';
          state.carrying = !hit.reason;
          if (hit.reason) state.miss = { ...hit, ttl: 2.6 };
          elapsed = 0;
          continue;
        }

        // 原路收绳穿过缺口，再回到潜艇挂点。空钩重新放回正中的待发位置。
        const retrace = (hit.y - LAUNCH) / ASCENT;
        const reel = Math.hypot(origin - CENTER, LAUNCH - MOUNT) / ASCENT;
        const duration = retrace + reel + (state.carrying ? 0 : 0.16);
        // 仅剩余绳程提速，计时、声呐和下一钩摆动保持真实时长。
        const rate = state.boost === 'perfect' ? 2.2 : 1;
        const part = Math.min(dt, (duration - elapsed) / rate);
        advance(part, rate);
        dt -= part;
        if (elapsed >= duration - 1e-9) {
          state.x = CENTER;
          state.y = state.carrying ? MOUNT : LAUNCH;
          state.phase = state.carrying ? 'won' : 'aim';
          elapsed = 0;
        } else if (elapsed < retrace) {
          place(hit.y - elapsed * ASCENT);
        } else if (elapsed < retrace + reel) {
          const remaining = 1 - (elapsed - retrace) / reel;
          state.x = CENTER + (origin - CENTER) * remaining;
          state.y = MOUNT + (LAUNCH - MOUNT) * remaining;
        } else {
          state.x = CENTER;
          state.y = MOUNT + ((LAUNCH - MOUNT) * (elapsed - retrace - reel)) / 0.16;
        }
      }
      return true;
    }

    return { state, step, drop, sonar, toggleMagnet, predict, nudge, boost, cable };
  }

  root.SalvageEngine = { create, levels, challenge };
  if (typeof module === 'object' && module.exports) module.exports = root.SalvageEngine;
})(globalThis);
