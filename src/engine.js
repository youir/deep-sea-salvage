/* 打捞模拟只处理逻辑坐标和秒。外部负责绘制、音效、关卡进度和暂停。 */
(function (root) {
  'use strict';

  const CENTER = 210,
    MOUNT = 209,
    LAUNCH = 277,
    FLOOR = 594;
  const DESCENT = 340,
    ASCENT = 435,
    HOOK = 8;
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
      hint: '水流向右，从目标左侧放钩',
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
      hint: '开启声呐，让钩子穿过横梁缺口',
      story: '线圈装上吊钩，磁力恢复了。浅滩铁栅下面那本日志，终于有办法拿了。',
    },
    {
      name: '旧海图',
      depth: 36,
      target: { x: 144, y: FLOOR, r: 32 },
      flows: [],
      bars: [{ x: 58, y: 511, w: 172, h: 18 }],
      item: '航行日志',
      hint: '开启磁力钩，隔着铁栅吸起日志',
      story: '日志最后一页夹着旧海图。一个红圈标出了信标的位置，旁边是我的笔迹。',
    },
    {
      name: '双向暗流',
      depth: 530,
      target: { x: 272, y: FLOOR, r: 22 },
      flows: [
        { top: 309, bottom: 421, vx: 204 },
        { top: 452, bottom: 564, vx: -136 },
      ],
      bars: [
        { x: 0, y: 427, w: 274, h: 14 },
        { x: 360, y: 427, w: 60, h: 14 },
        { x: 0, y: 512, w: 248, h: 14 },
        { x: 331, y: 512, w: 89, h: 14 },
      ],
      item: '失踪的信标',
      hint: '上层向右，下层向左。用声呐找准两道缝',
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

  // 洋流以像素/秒计。每一层只积算实际穿越的水深，抵达侧壁后沿壁下行。
  // 各段起止位置均由深度决定，和绘制帧率无关。
  function drift(level, start, y) {
    let x = start;
    for (const layer of level.flows) {
      if (y <= layer.top) break;
      const distance = Math.min(y, layer.bottom) - layer.top;
      x = Math.max(18, Math.min(402, x + (distance * layer.vx) / DESCENT));
    }
    return x;
  }

  // 预览与发射共用首次接触判断。逐像素检查铁梁厚度，低帧率也不会穿过梁。
  function cast(level, start, magnet, first) {
    const { target, bars } = level;
    const reach = target.r + (first ? 18 : 0) + (magnet ? 14 : 0);
    for (const bar of bars) {
      for (let y = bar.y - HOOK; y <= bar.y + bar.h + HOOK; y++) {
        const x = drift(level, start, y);
        if (x < bar.x - HOOK || x > bar.x + bar.w + HOOK) continue;
        if (level === levels[3]) {
          if (!magnet) return { x, y, reason: '点亮磁力钩，再放钩' };
          if (Math.abs(x - target.x) <= reach) return { x, y, reason: null };
          return { x, y, reason: x > target.x ? '磁力钩再往左' : '磁力钩再往右' };
        }
        const side = bar.x === 0 ? '右' : '左';
        const beam = level === levels[4] ? (bar.y < 500 ? '上层' : '下层') : '';
        return { x, y, reason: '碰到' + beam + '横梁，往' + side + '放钩' };
      }
    }
    const x = drift(level, start, target.y);
    let reason = null;
    const side = x > target.x ? '左' : '右';
    if (level === levels[3]) reason = magnet ? '往' + side + '移，对准日志' : '点亮磁力钩，再放钩';
    else if (Math.abs(x - target.x) > reach) {
      reason = level === levels[4] && !magnet ? '差一点！试试磁力钩' : '下次往' + side + '一点';
    }
    return { x, y: target.y, reason };
  }

  function create(index = 0) {
    if (!Number.isInteger(index) || !levels[index]) throw new RangeError('关卡编号须为 0 至 4');
    return simulate(index, levels[index]);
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
    return simulate(
      4,
      freezeTree({
        name: '深渊暗礁',
        depth: 530 + 50 * round,
        target: { x: Math.round(start + total), y: FLOOR, r: Math.max(15, 35 - 2 * grade) },
        flows,
        bars,
        item: '深渊信标',
        story: '',
        hint: sign > 0 ? '先右后左，声呐探路' : '先左后右，声呐探路',
      }),
    );
  }

  function simulate(index, level) {
    const state = {
      index,
      t: 0,
      phase: 'aim',
      x: CENTER,
      y: LAUNCH,
      carrying: false,
      attempts: 0,
      magnet: false,
      scan: 0,
      cooldown: 0,
      miss: null,
      level,
    };
    let origin = CENTER,
      hit = null,
      elapsed = 0;
    const direction = index === 1 || index === 3 ? -1 : 1;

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
      elapsed = 0;
      return true;
    }

    // 给绘制层一组真实折点，包括洋流分界和触碰侧壁的位置。
    function predict() {
      if (state.phase !== 'aim' && state.phase !== 'down') return [];
      const end = state.phase === 'aim' ? nextHit() : hit;
      const start = state.phase === 'aim' ? state.x : origin;
      const depths = [state.y, end.y];
      for (const { top, bottom, vx } of level.flows) {
        const x = drift(level, start, top);
        const wall = top + ((vx > 0 ? 402 - x : 18 - x) * DESCENT) / vx;
        for (const y of [top, bottom, Math.min(wall, bottom)]) {
          if (y > state.y && y < end.y) depths.push(y);
        }
      }
      // 短段点便于绘制虚线或粒子，返回全新对象以免外部修改命中结果。
      for (let y = state.y + 10; y < end.y; y += 10) depths.push(y);
      return Array.from(new Set(depths))
        .sort((a, b) => a - b)
        .map((y) => ({ x: drift(level, start, y), y }));
    }

    function place(y) {
      state.x = drift(level, origin, y);
      state.y = y;
    }

    function advance(dt) {
      state.t += dt;
      elapsed += dt;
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
          state.x = CENTER + direction * 150 * Math.sin(elapsed * 1.32);
          break;
        }
        if (state.phase === 'down') {
          const duration = (hit.y - LAUNCH) / DESCENT;
          const part = Math.min(dt, duration - elapsed);
          advance(part);
          dt -= part;
          if (elapsed < duration - 1e-9) {
            place(LAUNCH + elapsed * DESCENT);
            break;
          }
          place(hit.y);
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
        const part = Math.min(dt, duration - elapsed);
        advance(part);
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

    return { state, step, drop, sonar, toggleMagnet, predict };
  }

  root.SalvageEngine = { create, levels, challenge };
  if (typeof module === 'object' && module.exports) module.exports = root.SalvageEngine;
})(globalThis);
