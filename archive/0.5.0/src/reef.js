/* 珊瑚湾。先计算整次行动的航迹与命中时间表，再沿同一条路线做动画。 */
(function (root) {
  'use strict';

  const EPS = 1e-8, SPEED = 400, FRIEND_SPEED = 440, EXTEND = 0.32, RELEASE = 1.6;
  const TIDE = 1.28;
  const { hypot, abs, min, max, sqrt, round } = Math;
  const radius = { lock: 17, spring: 20, burst: 16, chest: 17, star: 13, pearl: 7, eel: 18, signal: 16, vent: 15, ice: 15 };
  const origin = { x: 210, y: 205 };
  const distance = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const point = p => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => min(hi, max(lo, v));

  // 保留中下方给获救动物，锁扣从初始位置都有直接航线。
  const maps = [
    {
      animal: 'whale', lock: [[99, 425], [321, 425]], spring: [[210, 390]],
      burst: [[141, 342], [279, 342]], chest: [[330, 253]], star: [[85, 263]],
    },
    {
      animal: 'ray', lock: [[92, 335], [225, 407], [335, 347]], spring: [[157, 424], [286, 431]],
      burst: [[144, 275], [270, 324]], chest: [[321, 528]], star: [[90, 515]],
    },
    {
      animal: 'turtle', lock: [[87, 415], [326, 390], [209, 292]], spring: [[155, 402], [254, 415]],
      burst: [[124, 341], [230, 367], [302, 315]], chest: [[79, 237]], star: [[323, 550]],
    },
    {
      animal: 'ray', lock: [[78, 325], [327, 251], [284, 424], [115, 405]],
      spring: [[196, 354], [333, 481], [88, 515]], burst: [[110, 246], [278, 316], [203, 421]],
      chest: [[80, 572]], star: [[325, 361]],
    },
    {
      animal: 'whale', lock: [[82, 374], [338, 387], [138, 257], [234, 422]],
      spring: [[163, 427], [288, 452], [327, 523]],
      burst: [[109, 292], [172, 336], [277, 372], [329, 296]],
      chest: [[85, 526]], star: [[336, 222]],
    },
  ];

  // 电鳗海域给每条鳗留出瞄准空间，后两张图错开原本藏在水母背后的目标。
  const patrols = [
    { eel: [[338, 331]] },
    { eel: [[90, 250]] },
    { eel: [[333, 245]] },
    { eel: [[184, 276]], burst: [[110, 246], [278, 316], [245, 379]] },
    { eel: [[239, 264]], spring: [[163, 427], [288, 452], [87, 462]] },
  ];

  // 只对事件海域变阵。水母保持在预设的弹跳通道，其他目标不能被它们挡住。
  function clearShot(nodes, target) {
    const length = distance(origin, target);
    const dx = (target.x - origin.x) / length, dy = (target.y - origin.y) / length;
    return nodes.every(n => n.kind !== 'spring' || impact(origin, dx, dy, n, 33) >= length - 26);
  }

  function rearrange(nodes, stage, random) {
    const locks = nodes.filter(n => n.kind === 'lock'), bursts = nodes.filter(n => n.kind === 'burst');
    function swap(a, b) {
      [a.x, a.y, b.x, b.y] = [b.x, b.y, a.x, a.y];
    }
    if (random() < 0.5) swap(nodes.find(n => n.kind === 'chest'), nodes.find(n => n.kind === 'star'));
    // 首图保留左右两组爆破教学路线，后续随机互换一组金锁和爆破点。
    if (stage > 0) swap(locks[Math.floor(random() * locks.length)], bursts[Math.floor(random() * bursts.length)]);
    for (const node of nodes) {
      if (node.kind === 'spring') continue;
      const span = stage === 0 ? 22 : 38;
      for (let tries = 0; tries < 10; tries++) {
        const p = { x: node.x + round(span * (2 * random() - 1)), y: node.y + round(span * (2 * random() - 1)) };
        if (p.x < 74 || p.x > 346 || p.y < 220 || p.y > 574 || distance(origin, p) < 54) continue;
        if (node.kind === 'eel' && (p.y < 240 || p.y > 420)) continue;
        if (hypot((p.x - 210) / 98, (p.y - 505) / 70) < 1 || !clearShot(nodes, p)) continue;
        if (nodes.some(n => n !== node && distance(n, p) < 50)) continue;
        if (stage === 0 && node.kind === 'lock' && distance(p, bursts[locks.indexOf(node)]) > 99) continue;
        if (stage === 0 && node.kind === 'burst' && distance(p, locks[bursts.indexOf(node)]) > 99) continue;
        Object.assign(node, p);
        break;
      }
    }
  }

  function layout(stage, seed, danger, hasEvent) {
    const index = stage % maps.length, nodes = [];
    const map = danger || hasEvent ? { ...maps[index], ...patrols[index] } : maps[index];
    let rng = seed ^ Math.imul(stage + 1, 0x9e3779b9);
    function random() {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      return rng / 4294967296;
    }
    const variant = stage >= maps.length || seed !== 0;
    const mirrored = variant && random() < 0.5;
    const jitter = () => variant ? round(8 * random() - 4) : 0;
    function add(kind, x, y) {
      nodes.push({ id: nodes.length, kind, x: round(x), y: round(y), gone: false });
    }
    for (const kind of ['lock', 'burst', 'spring', 'chest', 'star', 'eel']) {
      if (kind === 'eel' && !danger) continue;
      for (const [x, y] of map[kind] || []) add(kind, (mirrored ? 420 - x : x) + jitter(), y + jitter());
    }
    if (hasEvent) rearrange(nodes, stage, random);

    const count = nodes.length + 16;
    function pearl(x, y) {
      if (nodes.length >= count || hypot(x - 210, y - 205) < 47) return;
      if (hypot((x - 210) / 98, (y - 505) / 70) < 1) return;
      if (nodes.some(n => hypot(x - n.x, y - n.y) < radius[n.kind] + 22)) return;
      add('pearl', x, y);
    }
    // 最先在指向各锁扣的射线上放引导珠，其余珠子沿水波分布。
    for (const lock of nodes.filter(n => n.kind === 'lock')) {
      const dx = lock.x - 210, dy = lock.y - 205, length = hypot(dx, dy);
      for (let d = 53; d < length; d += 36) pearl(210 + d * dx / length, 205 + d * dy / length);
    }
    const phase = variant ? random() * Math.PI * 2 : stage;
    for (const height of [322, 399, 256, 565, 455, 500]) {
      for (let x = 82; x <= 340; x += 36) pearl(x + jitter(), height + 16 * Math.sin(x / 57 + phase));
    }
    // 极少数变体的鳗和水母挤占珠带，沿潜艇两侧补足十二颗。
    if (danger || hasEvent) {
      const minimum = count - (hasEvent ? 3 : 4);
      for (let x = 82; x <= 340 && nodes.length < minimum; x += 36) pearl(x, 186);
    }
    if (hasEvent) {
      // 优先取开阔水域的一颗珠子，避免信号和电鳗或其他大图标贴在一起。
      const beads = nodes.filter(n => n.kind === 'pearl');
      const shots = beads.filter(n => clearShot(nodes, n));
      const open = shots.filter(p => p.y >= 240 && p.y <= 440 && distance(p, origin) >= 70 &&
        nodes.every(n => n === p || distance(p, n) >= (n.kind === 'pearl' ? 32 : 46)));
      const pool = open.length ? open : shots.length ? shots : beads;
      pool[Math.floor(random() * pool.length)].kind = 'signal';
    }
    return nodes;
  }

  // 在已生成的海图空位补机关，不替换珍珠，也不改变旧地图的编号和随机序列。
  function addRegion(nodes, biome, reach) {
    const spots = [];
    for (let x = 76; x <= 344; x += 12) {
      for (let y = 218; y <= 458; y += 16) {
        const p = { x, y };
        if (distance(p, origin) < 64 || hypot((x - 210) / 108, (y - 505) / 78) < 1) continue;
        if (!clearShot(nodes, p)) continue;
        let score = 0;
        for (const n of nodes) {
          const d = distance(p, n);
          if (d < (n.kind === 'pearl' ? 31 : n.kind === 'eel' ? 52 : 43)) {
            score = -1;
            break;
          }
          if (n.kind === 'spring') continue;
          const offset = biome === 'vent' ? abs(x - n.x) : d;
          if (offset > reach) continue;
          // 成对冰晶优先覆盖珍珠，每端都挨着海胆容易无意中拆光整图的锁。
          const weight = biome === 'ice' && n.kind === 'burst' ? 0 : n.kind === 'pearl' ? 1 : 1.3;
          score += weight + 0.3 * (1 - offset / reach);
        }
        if (score >= 0) spots.push({ x, y, score });
      }
    }
    // 极拥挤的变体保留上方两侧空位。冰晶优先隔开，便于从一端击中远端的锁。
    for (const x of [100, 320]) spots.push({ x, y: 158, score: -3 });
    function best(value) {
      const p = spots.reduce((a, b) => value(a) >= value(b) ? a : b);
      nodes.push({ id: nodes.length, kind: biome, x: p.x, y: p.y, gone: false });
      return p;
    }
    const first = best(p => p.score);
    if (biome === 'ice') best(p => {
      const d = distance(first, p);
      return d < 134 ? -100 : p.score + min(2, d / 120);
    });
  }

  // 射线与圆的第一次相交。贴着水母往外游时不再次触发零距离碰撞。
  function impact(p, dx, dy, n, r, spring = false) {
    const x = n.x - p.x, y = n.y - p.y;
    const near = x * x + y * y - r * r;
    const forward = x * dx + y * dy;
    if (near <= EPS) return spring && forward <= EPS ? Infinity : 0;
    const disc = forward * forward - near;
    return forward <= 0 || disc < 0 ? Infinity : forward - sqrt(disc);
  }

  function dash(s, x, y, path, hits) {
    let p = point(s);
    const length = hypot(x - p.x, y - p.y);
    let dx = (x - p.x) / length, dy = (y - p.y) / length;
    const wake = s.perk === 'wake';
    let left = wake ? 480 : 390, bounces = wake ? 4 : 3, travelled = 0;
    for (;;) {
      const wallX = abs(dx) < EPS ? Infinity : ((dx > 0 ? 366 : 54) - p.x) / dx;
      const wallY = abs(dy) < EPS ? Infinity : ((dy > 0 ? 596 : 153) - p.y) / dy;
      let span = min(left, wallX, wallY), spring = null;
      for (const n of s.nodes) {
        if (n.kind !== 'spring') continue;
        const d = impact(p, dx, dy, n, 33, true);
        if (d < span) { span = d; spring = n; }
      }
      for (const n of s.nodes) {
        if (n.gone || n.kind === 'spring') continue;
        const reach = radius[n.kind] + 15 + (s.perk === 'magnet' && n.kind === 'pearl' ? 22 : 0);
        const d = impact(p, dx, dy, n, reach);
        if (d <= span + EPS) hits.push({ node: n, at: (travelled + d) / SPEED });
      }
      p = { x: clamp(p.x + span * dx, 54, 366), y: clamp(p.y + span * dy, 153, 596) };
      if (span > EPS) path.push(p);
      travelled += span;
      left -= span;
      if (left < EPS) break;
      hits.push({ node: spring || { ...p, kind: 'wall' }, at: travelled / SPEED });
      if (bounces-- === 0) break;
      if (spring) {
        const nx = (p.x - spring.x) / 33, ny = (p.y - spring.y) / 33;
        const dot = dx * nx + dy * ny;
        dx -= 2 * dot * nx;
        dy -= 2 * dot * ny;
      } else {
        if (abs(span - wallX) < EPS) dx = -dx;
        if (abs(span - wallY) < EPS) dy = -dy;
      }
    }
    return travelled / SPEED;
  }

  function plan(s, mode, x, y) {
    if (s.phase !== 'aim') return null;
    const path = [point(s)], queue = [], hits = [], ids = new Set();
    let duration;
    function wave(center, reach, at, column = false) {
      for (const n of s.nodes) {
        if (n.gone || n.kind === 'spring' || ids.has(n.id)) continue;
        // 海星留给玩家亲自收集，召唤引发的后续连爆也不代捡。
        if (mode === 'tide' && n.kind === 'star') continue;
        const d = column ? abs(n.y - center.y) : distance(center, n);
        if ((column ? abs(n.x - center.x) : d) <= reach) queue.push({ node: n, at: at + 0.025 + d / 930 });
      }
    }
    function nova(center, reach, at) {
      if (!reach) return;
      queue.push({ node: { ...point(center), kind: 'nova', radius: reach }, at });
      wave(center, reach, at);
    }
    if (mode === 'open') {
      if (s.mods.pilot !== true || s.locks) return null;
      duration = 0;
    } else if (mode === 'tide') {
      if (!s.tideReady || s.tideUsed) return null;
      // 两条触腕同时抓取。行动不移动潜艇，预览路径仍只含当前位置。
      for (const node of s.nodes) {
        if (!node.gone && (node.kind === 'chest' || node.kind === 'signal')) {
          queue.push({ node, at: TIDE * 0.45 });
        }
      }
      if (!queue.length) return null;
      duration = TIDE;
    } else if (mode === 'friend') {
      if (!s.chest || !s.star || !s.locks) return null;
      duration = 0;
      // 同伴只拆锁，沿途的珠子和海胆不会触发。
      for (const node of s.nodes) {
        if (node.gone || node.kind !== 'lock') continue;
        duration += distance(path[path.length - 1], node) / FRIEND_SPEED;
        path.push(point(node));
        queue.push({ node, at: duration });
      }
    } else if (mode === 'pulse') {
      if (!s.pulseUnlocked || s.energy < 4) return null;
      wave(s, s.pulseRadius, 0);
      duration = 0.43;
    } else {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      const search = mode === 'search' && s.mods.pilot === true;
      if (search || (mode === 'claw' && s.clawReady)) {
        let target = null, best = 35;
        for (const n of s.nodes) {
          if (n.gone || n.kind === 'spring') continue;
          const d = hypot(x - n.x, y - n.y);
          if (d <= best) { target = n; best = d; }
        }
        if (!target) return null;
        path.push(point(target));
        const at = search ? 0.08 : EXTEND;
        queue.push({ node: target, at });
        nova(target, search ? s.novaRadius : s.clawRadius, at);
        duration = search ? 0.25 : EXTEND * 2;
      } else if (mode === 'dash' && hypot(x - s.x, y - s.y) > EPS) {
        duration = dash(s, x, y, path, queue);
        nova(path[path.length - 1], s.novaRadius, duration);
      } else return null;
    }

    // 同一节点可能被艇、两次反弹及多波爆破命中，只结算最早的一次。
    while (queue.length) {
      queue.sort((a, b) => a.at - b.at);
      const hit = queue.shift(), n = hit.node;
      if (n.kind !== 'spring' && n.kind !== 'wall' && ids.has(n.id)) continue;
      if (n.id !== undefined) ids.add(n.id);
      hits.push(hit);
      if (n.kind === 'burst') wave(n, s.burstRadius, hit.at);
      if (n.kind === 'signal' && s.signalRadius) wave(n, s.signalRadius, hit.at);
      if (n.kind === 'vent') wave(n, s.regionReach, hit.at, true);
      if (n.kind === 'ice') {
        wave(n, s.regionReach, hit.at);
        const twin = s.nodes.find(m => m.kind === 'ice' && !m.gone && !ids.has(m.id));
        if (twin) queue.push({ node: twin, at: hit.at + s.resonanceDelay });
      }
      duration = max(duration, hit.at);
    }
    return { path, hits, ids: [...ids], duration };
  }

  function create(stage = 0, gear = 0, seed = 0, perk = '', danger = 0, mods = {}) {
    if (!Number.isSafeInteger(stage) || stage < 0 || !Number.isSafeInteger(seed)) throw new RangeError('海域或种子无效');
    if (!Number.isInteger(gear) || gear < 0 || gear > 5) throw new RangeError('装备进度须为 0 至 5');
    if (!['', 'wake', 'blast', 'magnet', 'lamp', 'eye'].includes(perk)) throw new RangeError('无效的航行加成');
    if (!Number.isSafeInteger(danger) || danger < 0) throw new RangeError('电鳗攻击间隔须为非负整数');
    const index = stage % maps.length, map = maps[index];
    const options = { ...mods };
    const boons = Array.isArray(options.boons) ? options.boons.slice() : [];
    if (Array.isArray(options.boons)) options.boons = boons;
    const hasEvent = ['cache', 'repair', 'storm', 'swarm'].includes(options.event);
    const clawMax = options.clawLevel >= 1 ? 2 : gear >= 1 ? 1 : 0;
    const charged = boons.includes('charge');
    const nodes = layout(stage, seed, danger, hasEvent), eel = nodes.find(n => n.kind === 'eel');
    const regionReach = options.biome === 'vent' ? 34 : options.biome === 'ice' ? 66 : 0;
    if (regionReach) addRegion(nodes, options.biome, regionReach);
    const s = {
      stage, index, t: 0, phase: 'aim', x: 210, y: 205, gear, perk, seed, animal: map.animal,
      mods: options, signal: false, signalRadius: options.event === 'swarm' ? 150 : 0,
      pickups: [], damageAtSignal: null,
      regionReady: false, regionReach, resonanceDelay: 0.2,
      tideReady: options.tide === true, tideUsed: false, tideTargets: [], tideProgress: 0,
      nodes, locks: map.lock.length, totalLocks: map.lock.length, damage: 0,
      eel: eel ? { ...point(eel), alive: true, warning: danger === 1, hitAt: null, shockAt: null, countdown: danger } : null,
      pearls: 0, energy: charged ? 4 : 0, pulseUnlocked: gear >= 2 || charged, chest: false, star: false,
      clawReady: clawMax > 0, clawLeft: clawMax, clawMax,
      clawRadius: options.clawLevel >= 2 ? 58 : 0, novaRadius: boons.includes('nova') ? 78 : 0,
      turns: 0, combo: 0, bestCombo: 0, freedAt: null, actionAt: null,
      aimX: 210, aimY: 505, clawX: 210, clawY: 205, vx: 0, vy: 0, angle: Math.PI / 2,
      friendX: 210, friendY: 205, friendAngle: Math.PI / 2,
      pulseRadius: 150, burstRadius: perk === 'blast' ? 140 : 102,
    };
    const events = [];
    let action = null;
    function emit(kind, p, radius) {
      events.push({ kind, x: p.x, y: p.y, combo: s.combo, time: s.t, ...(radius ? { radius } : {}) });
    }
    function collect(n) {
      if (n.kind === 'wall' || n.kind === 'spring' || n.kind === 'nova') {
        emit(n.kind, n, n.radius);
        return;
      }
      n.gone = true;
      s.combo++;
      s.bestCombo = max(s.bestCombo, s.combo);
      if (n.kind === 'lock') s.locks--;
      if (n.kind === 'vent' || n.kind === 'ice') s.regionReady = true;
      if (n.kind === 'pearl') {
        s.pearls++;
        s.energy = min(4, s.energy + 1);
      }
      if (n.kind === 'star') s.star = true;
      if (n.kind === 'chest') s.chest = true;
      if (n.kind === 'signal') {
        s.signal = true;
        s.damageAtSignal = s.damage;
      }
      if (n.kind === 'chest' || n.kind === 'signal') s.pickups.push(n.kind);
      if (n.kind === 'eel') {
        s.eel.alive = false;
        s.eel.warning = false;
        s.eel.hitAt = s.t;
      }
      const reach = n.kind === 'burst' ? s.burstRadius : n.kind === 'signal' ? s.signalRadius : 0;
      emit(n.kind, n, n.kind === 'ice' ? s.regionReach : reach);
    }
    // 驾驶时沿实际移动的整条线段扫珠，掉帧或重放时也不会跨过珍珠。
    function sweep(x, y) {
      if (options.pilot !== true || s.phase !== 'aim' || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      const span = hypot(x - s.x, y - s.y);
      const dx = (x - s.x) / (span || 1), dy = (y - s.y) / (span || 1);
      const reach = s.perk === 'magnet' ? 44 : 22;
      const beads = [];
      for (const n of nodes) {
        if (n.kind !== 'pearl' || n.gone) continue;
        const d = impact(s, dx, dy, n, reach);
        if (d <= span + EPS) beads.push({ n, d });
      }
      // 连击在下一次行动时归零，轨迹重放不依赖每段驾驶耗时。
      for (const { n } of beads.sort((a, b) => a.d - b.d)) collect(n);
      s.x = s.clawX = x;
      s.y = s.clawY = y;
      return true;
    }
    function predict(mode, x, y) {
      const result = plan(s, mode, x, y);
      return result ? { path: result.path, ids: result.ids } : { path: [], ids: [] };
    }
    function act(mode, x, y) {
      const result = plan(s, mode, x, y);
      if (!result) return false;
      s.actionAt = s.t;
      if (options.pilot === true) s.moving = false;
      if (mode === 'open') {
        release();
        return true;
      }
      action = result;
      s.phase = mode;
      s.combo = 0;
      s.turns++;
      if (mode === 'tide') {
        s.tideUsed = true;
        s.tideReady = false;
        s.tideProgress = 0;
        // 命中后节点仍留在原位，收回阶段只需按编号读取它的绘制坐标。
        s.tideTargets = result.ids.filter(id => ['chest', 'signal'].includes(s.nodes[id].kind))
          .sort((a, b) => s.nodes[a].x - s.nodes[b].x);
        s.aimX = s.x; s.aimY = s.y;
      } else if (mode === 'pulse') {
        s.energy -= 4;
        s.aimX = s.x; s.aimY = s.y;
      } else if (mode === 'friend') {
        s.aimX = result.path[1].x;
        s.aimY = result.path[1].y;
      } else {
        const target = mode === 'claw' || mode === 'search' ? result.path[1] : { x, y };
        s.aimX = target.x; s.aimY = target.y;
        s.angle = Math.atan2(s.aimY - s.y, s.aimX - s.x);
        if (mode === 'claw') s.clawReady = --s.clawLeft > 0;
      }
      emit(mode, s, mode === 'pulse' ? s.pulseRadius : 0);
      move(0);
      return true;
    }

    function move(age) {
      if (s.phase === 'tide') {
        s.tideProgress = clamp(age / TIDE, 0, 1);
        return;
      }
      if (s.phase === 'claw') {
        const f = clamp(1 - abs(age / EXTEND - 1), 0, 1);
        s.clawX = s.x + (s.aimX - s.x) * f;
        s.clawY = s.y + (s.aimY - s.y) * f;
      }
      const friend = s.phase === 'friend';
      if (s.phase !== 'dash' && !friend) return;
      let d = age * (friend ? FRIEND_SPEED : SPEED);
      for (let i = 1; i < action.path.length; i++) {
        const a = action.path[i - 1], b = action.path[i], len = distance(a, b);
        if (d < len || i === action.path.length - 1) {
          const f = len ? min(1, d / len) : 1;
          const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          if (friend) {
            s.friendX = x; s.friendY = y; s.friendAngle = angle;
            break;
          }
          s.x = x;
          s.y = y;
          s.angle = angle;
          s.vx = d > len + EPS ? 0 : SPEED * Math.cos(s.angle);
          s.vy = d > len + EPS ? 0 : SPEED * Math.sin(s.angle);
          break;
        }
        d -= len;
      }
    }
    function release() {
      s.phase = 'free';
      s.freedAt = s.t;
      emit('free', { x: 210, y: 505 });
    }
    function endAction() {
      if (s.phase === 'dash' || s.phase === 'search') {
        s.clawLeft = s.clawMax;
        s.clawReady = s.clawLeft > 0;
      }
      s.vx = s.vy = 0;
      s.clawX = s.x; s.clawY = s.y;
      action = null;
      // 等本次所有连锁命中结算，最后一击救出动物或击退鳗时都能免伤。
      if (s.locks && s.eel?.alive) {
        if (--s.eel.countdown === 0) {
          s.damage++;
          s.eel.countdown = danger;
          s.eel.shockAt = s.t;
          emit('shock', s);
        }
        s.eel.warning = s.eel.countdown === 1;
      }
      if (!s.locks && s.eel) s.eel.warning = false;
      if (s.locks || options.pilot === true) s.phase = 'aim';
      else release();
    }
    function step(dt) {
      if (!Number.isFinite(dt) || dt <= 0 || s.phase === 'won') return false;
      const end = s.t + dt;
      if (action) {
        const stop = s.actionAt + action.duration;
        while (action.hits.length && s.actionAt + action.hits[0].at <= end + EPS) {
          const hit = action.hits.shift();
          s.t = s.actionAt + hit.at;
          collect(hit.node);
        }
        s.t = min(stop, end);
        if (end + EPS >= stop) {
          s.t = stop;
          move(action.duration);
          endAction();
        } else move(s.t - s.actionAt);
      }
      if (s.phase === 'free' && end + EPS >= s.freedAt + RELEASE) {
        s.t = s.freedAt + RELEASE;
        s.phase = 'won';
      } else s.t = max(s.t, end);
      return true;
    }

    return { state: s, step, act, predict, sweep, drainEvents: () => events.splice(0) };
  }

  root.ReefRun = { create };
  if (typeof module === 'object' && module.exports) module.exports = root.ReefRun;
})(globalThis);
