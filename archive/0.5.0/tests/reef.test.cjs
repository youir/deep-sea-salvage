'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('../src/reef.js');

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-6, actual + ' 应接近 ' + expected);
}

function take(game, ...args) {
  assert.ok(game.act(...args));
  game.step(4);
  return game.drainEvents();
}

test('等待不耗步数，错误操作不改状态，空冲可反复重试且从上次停靠处出发', () => {
  assert.equal(globalThis.ReefRun.create, create);
  const g = create(), s = g.state;
  g.step(3600);
  assert.equal(s.phase, 'aim');
  assert.deepEqual([s.x, s.y, s.turns], [210, 205, 0]);
  const before = structuredClone(s);
  for (const args of [['claw', 99, 425], ['pulse'], ['friend'], ['dash', 210, 205], ['dash', NaN, 0], ['bad']]) {
    assert.equal(g.act(...args), false);
    assert.deepEqual(g.predict(...args), { path: [], ids: [] });
  }
  for (const dt of [Infinity, NaN, 0, -1]) assert.equal(g.step(dt), false);
  assert.deepEqual(s, before);
  for (let turn = 1; turn <= 50; turn++) {
    const aimX = s.x < 210 ? 366 : 54;
    const p = g.predict('dash', aimX, 205);
    near(p.path[0].x, s.x);
    take(g, 'dash', aimX, 205);
    near(s.x, p.path.at(-1).x);
    assert.equal(s.turns, turn);
    assert.equal(s.phase, 'aim');
  }
});

test('五张主图和后续变体可复现，物品不重叠，起点可直瞄每把锁', () => {
  const r = { pearl: 7, burst: 16, spring: 20, lock: 17, chest: 17, star: 13 };
  for (let stage = 0; stage < 100; stage++) {
    const seed = stage < 5 ? 0 : -stage * 12345;
    const g = create(stage, 0, seed), s = g.state;
    assert.deepEqual(s.nodes, create(stage, 0, seed).state.nodes);
    assert.notDeepEqual(s.nodes, create(stage, 0, seed + 1).state.nodes);
    assert.equal(s.index, stage % 5);
    assert.equal(s.totalLocks, [2, 3, 3, 4, 4][s.index]);
    const count = key => s.nodes.filter(n => n.kind === key).length;
    assert.equal(count('lock'), s.totalLocks);
    assert.equal(count('star'), 1);
    assert.equal(count('chest'), 1);
    assert.ok(count('pearl') >= 12 && count('pearl') <= 18);
    assert.ok(count('spring') >= 1 && count('spring') <= 3);
    assert.ok(count('burst') >= 2 && count('burst') <= 4);
    for (const [i, node] of s.nodes.entries()) {
      assert.equal(i, node.id);
      assert.ok(node.x >= 54 && node.x <= 366 && node.y >= 153 && node.y <= 596);
      for (const other of s.nodes.slice(i + 1)) {
        assert.ok(Math.hypot(node.x - other.x, node.y - other.y) > r[node.kind] + r[other.kind]);
      }
      if (node.kind === 'lock') assert.ok(g.predict('dash', node.x, node.y).ids.includes(node.id));
    }
    // 不使用装备或额外加成，始终瞄准当前第一把锁。
    for (let i = 0; i < 12 && s.locks; i++) {
      const lock = s.nodes.find(n => n.kind === 'lock' && !n.gone);
      take(g, 'dash', lock.x, lock.y);
    }
    assert.equal(s.phase, 'won', '海域 ' + stage);
  }
});

test('预判包含弹力水母、墙面折点和连锁命中，实发逐项一致且不会重复计分', () => {
  const g = create();
  const p = g.predict('dash', 210, 505);
  assert.deepEqual(p.path.map(v => v.y), [205, 357, 153, 187]);
  const events = take(g, 'dash', 210, 505);
  assert.ok(events.some(e => e.kind === 'wall'));
  assert.ok(events.some(e => e.kind === 'spring'));
  assert.ok(!g.state.nodes.find(n => n.kind === 'spring').gone);
  for (let stage = 0; stage < 5; stage++) {
    for (const perk of ['', 'wake', 'magnet', 'blast']) {
      for (const [x, y] of [[99, 425], [210, 505], [420, 0], [316, 375]]) {
        const trial = create(stage, 2, 0, perk), s = trial.state;
        const before = structuredClone(s);
        const preview = trial.predict('dash', x, y);
        assert.deepEqual(s, before);
        const hits = take(trial, 'dash', x, y);
        const ids = hits.map(e => s.nodes.find(n => n.x === e.x && n.y === e.y && n.kind === e.kind)?.id)
          .filter(id => id !== undefined);
        assert.deepEqual([...new Set(ids)], preview.ids);
        assert.equal(s.combo, s.nodes.filter(n => n.gone).length);
        assert.equal(s.combo, s.bestCombo);
        near(s.x, preview.path.at(-1).x);
        near(s.y, preview.path.at(-1).y);
        assert.deepEqual(trial.drainEvents(), []);
      }
    }
  }
});

test('冲刺途中不接受新操作，大小帧的事件时间、位置、能量和结算一致', () => {
  const run = dt => {
    const g = create(4, 2);
    assert.ok(g.act('dash', 82, 374));
    assert.equal(g.act('claw', 336, 222), false);
    const events = [];
    for (let i = 0; i < Math.round(3 / dt); i++) {
      g.step(dt);
      assert.ok(g.state.x >= 54 && g.state.x <= 366 && g.state.y >= 153 && g.state.y <= 596);
      events.push(...g.drainEvents());
    }
    assert.ok(events.filter(e => e.kind === 'burst').length >= 2);
    assert.ok(events.every((e, i) => !i || e.time >= events[i - 1].time));
    return { s: g.state, events };
  };
  const large = run(3);
  for (const step of [1 / 120, 1 / 30, 0.1]) {
    const small = run(step);
    assert.deepEqual(small.events, large.events);
    for (const key of ['x', 'y', 'locks', 'energy', 'pearls', 'combo', 't']) near(small.s[key], large.s[key]);
  }
});

test('牵引爪无视水母，只在命中时消耗，冲刺一次后恢复', () => {
  const g = create(2, 1), s = g.state;
  const star = s.nodes.find(n => n.kind === 'star');
  assert.equal(g.act('claw', 54, 153), false);
  assert.equal(s.clawReady, true);
  assert.equal(s.turns, 0);
  assert.deepEqual(g.predict('claw', star.x, star.y).ids, [star.id]);
  assert.ok(g.act('claw', star.x, star.y));
  g.step(0.32);
  near(s.clawX, star.x);
  near(s.clawY, star.y);
  assert.ok(s.star);
  g.step(0.32);
  assert.equal(s.phase, 'aim');
  assert.equal(g.act('claw', 209, 292), false);
  take(g, 'dash', 366, 205);
  assert.ok(s.clawReady);
  const lock = s.nodes.find(n => n.kind === 'lock');
  take(g, 'claw', lock.x, lock.y);
  assert.ok(lock.gone);
  for (const kind of ['pearl', 'burst']) {
    const trial = create(0, 1);
    const node = trial.state.nodes.find(n => n.kind === kind);
    take(trial, 'claw', node.x, node.y);
    assert.ok(node.gone);
  }
});

test('声波需足够装备与四点能量，消耗后可用波及的珍珠重新蓄能', () => {
  const locked = create(0, 1);
  take(locked, 'dash', 99, 425);
  assert.equal(locked.act('pulse'), false);
  const g = create(0, 2), s = g.state;
  assert.equal(g.act('pulse'), false);
  take(g, 'dash', 99, 425);
  assert.equal(s.energy, 4);
  const position = [s.x, s.y];
  assert.equal(g.predict('pulse').ids.length, 2);
  assert.ok(g.act('pulse'));
  assert.equal(s.energy, 0);
  g.step(0.5);
  assert.equal(s.energy, 2);
  assert.deepEqual([s.x, s.y], position);
  assert.equal(g.act('pulse'), false);
  take(g, 'dash', 234, 252);
  assert.equal(s.energy, 4);
  assert.ok(g.act('pulse'));
});

test('尾流延长航线、爆破扩大连锁、磁力扩大拾取范围', () => {
  const base = create(0), wake = create(0, 0, 0, 'wake'), magnet = create(0, 0, 0, 'magnet');
  assert.equal(wake.predict('dash', 366, 205).path.length, 4);
  assert.equal(base.predict('dash', 366, 205).path.length, 3);
  take(magnet, 'dash', 210, 505);
  take(base, 'dash', 210, 505);
  assert.ok(magnet.state.pearls > base.state.pearls);
  const blast = create(0, 0, 0, 'blast');
  take(blast, 'dash', 99, 425);
  assert.equal(blast.state.phase, 'won');
  assert.equal(blast.state.locks, 0);
});

test('宝箱和海星解锁可选同伴，沿折线依次破锁，释放动画满 1.6 秒再结算', () => {
  const g = create(0, 1), s = g.state;
  take(g, 'claw', 330, 253);
  assert.ok(s.chest && !s.star);
  assert.equal(g.act('friend'), false);
  take(g, 'dash', 366, 205);
  take(g, 'claw', 85, 263);
  assert.ok(s.chest && s.star);
  assert.equal(s.phase, 'aim');
  const preview = g.predict('friend');
  assert.deepEqual(preview.ids, [0, 1]);
  assert.ok(g.act('friend'));
  const pos = [s.x, s.y];
  assert.equal(s.phase, 'friend');
  g.step(0.6);
  assert.equal(s.locks, 1);
  assert.ok(s.friendX > 99 && s.friendX < 321);
  near(s.friendY, 425);
  g.step(0.5);
  assert.equal(s.phase, 'free');
  assert.deepEqual([s.x, s.y], pos);
  assert.equal(s.locks, 0);
  const events = g.drainEvents();
  assert.deepEqual(events.map(e => e.kind), ['friend', 'lock', 'lock', 'free']);
  assert.ok(events[1].time < events[2].time);
  g.step(s.freedAt + 1.59 - s.t);
  assert.equal(s.phase, 'free');
  g.step(0.01);
  assert.equal(s.phase, 'won');
  assert.equal(g.act('dash', 210, 205), false);
  assert.equal(g.step(0.1), false);
});

test('电鳗可选，海胆、水母、锁和电鳗均可从起点直接瞄准', () => {
  for (const danger of [-1, 1.2, Infinity, NaN]) {
    assert.throws(() => create(0, 0, 0, '', danger), RangeError);
  }
  const base = create().state;
  assert.deepEqual(base, create(0, 0, 0, '', 0).state);
  assert.equal(base.eel, null);
  assert.equal(base.damage, 0);
  assert.ok(!base.nodes.some(n => n.kind === 'eel'));
  for (const [stage, seed] of [[13138, 430427309], [13178, 431737989]]) {
    const { nodes } = create(stage, 2, seed, '', 2).state;
    assert.ok(nodes.filter(n => n.kind === 'pearl').length >= 12);
  }
  for (let stage = 0; stage < 250; stage++) {
    const seed = stage < 5 ? 0 : -stage * 12345;
    const g = create(stage, 0, seed, '', 3), s = g.state;
    const [eel, ...extra] = s.nodes.filter(n => n.kind === 'eel');
    assert.equal(extra.length, 0);
    assert.deepEqual([s.eel.x, s.eel.y], [eel.x, eel.y]);
    assert.ok(eel.y >= 240 && eel.y <= 420);
    assert.deepEqual(s.nodes, create(stage, 0, seed, '', 1).state.nodes);
    for (const n of s.nodes) {
      if (n !== eel) {
        assert.ok(Math.hypot(eel.x - n.x, eel.y - n.y) >= (n.kind === 'pearl' ? 39 : 48));
      }
      if (!['eel', 'lock', 'burst', 'spring'].includes(n.kind)) continue;
      const p = g.predict('dash', n.x, n.y);
      assert.ok(p.ids.includes(n.id), stage + ' / ' + n.kind);
      // 第一段已到达碰撞半径内，排除绕墙、反弹、连锁才间接命中的情况。
      const travel = Math.hypot(p.path[1].x - s.x, p.path[1].y - s.y);
      const reach = { eel: 33, lock: 32, burst: 31, spring: 33 }[n.kind];
      assert.ok(travel + reach + 1e-6 >= Math.hypot(n.x - s.x, n.y - s.y));
    }
  }
});

test('电鳗只按已完成的有效行动计数，最后一回合预警，电击后可重复蓄力', () => {
  const g = create(0, 1, 0, '', 2), s = g.state;
  assert.ok(s.eel.alive && !s.eel.warning);
  assert.equal(s.eel.shockAt, null);
  for (let turn = 1; turn <= 6; turn++) {
    g.step(3600);
    const x = s.x < 210 ? 366 : 54;
    g.predict('dash', x, 205);
    assert.equal(g.act('claw', 54, 153), false);
    assert.ok(g.act('dash', x, 205));
    g.step(0.97);
    assert.equal(g.act('dash', x, 205), false);
    assert.equal(s.damage, Math.floor((turn - 1) / 2));
    assert.equal(s.eel.countdown, 2 - (turn - 1) % 2);
    g.step(10);
    assert.equal(s.turns, turn);
    assert.equal(s.eel.countdown, 2 - turn % 2);
    assert.equal(s.eel.warning, turn % 2 === 1);
    assert.equal(s.damage, Math.floor(turn / 2));
    const shocks = g.drainEvents().filter(e => e.kind === 'shock');
    assert.equal(shocks.length, turn % 2 ? 0 : 1);
    if (shocks.length) {
      near(shocks[0].time, s.actionAt + 390 / 400);
      assert.equal(s.eel.shockAt, shocks[0].time);
      assert.deepEqual([shocks[0].x, shocks[0].y], [s.x, s.y]);
    }
  }
});

test('冲刺、牵引、海胆和声波均可在预警回合击退电鳗，预览和实发一致', () => {
  for (const args of [['dash', 338, 331], ['claw', 338, 331], ['claw', 279, 342], ['pulse']]) {
    const pulse = args[0] === 'pulse';
    const g = create(0, 2, 0, '', pulse ? 2 : 1), s = g.state;
    const node = s.nodes.find(n => n.kind === 'eel');
    if (pulse) {
      take(g, 'dash', 226, 304);
      assert.equal(s.energy, 4);
    }
    assert.ok(s.eel.alive && s.eel.warning);
    assert.equal(s.eel.hitAt, null);
    assert.ok(g.predict(...args).ids.includes(node.id));
    const events = take(g, ...args);
    const hits = events.filter(e => e.kind === 'eel');
    assert.equal(hits.length, 1);
    assert.equal(s.eel.hitAt, hits[0].time);
    assert.ok(node.gone && !s.eel.alive && !s.eel.warning);
    assert.ok(!events.some(e => e.kind === 'shock'));
    assert.ok(s.locks > 0);
    take(g, 'dash', s.x < 210 ? 366 : 54, s.y);
    assert.equal(s.damage, 0);
    assert.equal(s.eel.shockAt, null);
  }
});

test('恰好在电击回合拆掉最后一把锁，即使电鳗还在也能安全获救', () => {
  const g = create(0, 1, 0, '', 3), s = g.state;
  take(g, 'claw', 99, 425);
  take(g, 'dash', 366, 205);
  assert.ok(s.eel.warning);
  const events = take(g, 'claw', 321, 425);
  assert.equal(s.phase, 'won');
  assert.ok(s.eel.alive && !s.eel.warning);
  assert.equal(s.damage, 0);
  assert.deepEqual(events.map(e => e.kind), ['claw', 'lock', 'free']);
});

test('旧局不变，四类事件按种子变阵，信号和战斗节点均能从起点直接瞄准', () => {
  const events = ['cache', 'repair', 'storm', 'swarm'];
  const reach = { eel: 33, lock: 32, burst: 31, spring: 33, signal: 31 };
  const signals = new Set(), locks = new Set();
  for (let i = 0; i < 200; i++) {
    const stage = i % 10, seed = i * 12345, danger = i % 3 ? 2 : 0;
    const args = [stage, 1, seed, '', danger], base = create(...args).state;
    assert.deepEqual(base.nodes, create(...args, { event: '', boons: ['nova'] }).state.nodes);
    assert.equal(base.signal, false);
    assert.equal(base.nodes.some(n => n.kind === 'signal'), false);
    const mods = { event: events[i % 4] };
    const g = create(...args, mods), s = g.state;
    assert.deepEqual(s.mods, mods);
    assert.deepEqual(s.nodes, create(...args, mods).state.nodes);
    assert.equal(s.nodes.filter(n => n.kind === 'signal').length, 1);
    assert.equal(s.nodes.filter(n => n.kind === 'eel').length, danger ? 1 : 0);
    assert.equal(s.nodes.filter(n => n.kind === 'lock').length, base.locks);
    assert.ok(s.nodes.filter(n => n.kind === 'pearl').length >= 12);
    const signal = s.nodes.find(n => n.kind === 'signal');
    for (const n of s.nodes) {
      if (n !== signal) assert.ok(Math.hypot(signal.x - n.x, signal.y - n.y) >= (n.kind === 'pearl' ? 27 : 35));
      if (!(n.kind in reach)) continue;
      const p = g.predict('dash', n.x, n.y);
      assert.ok(p.ids.includes(n.id));
      assert.ok(Math.hypot(p.path[1].x - s.x, p.path[1].y - s.y) + reach[n.kind] + 1e-6 >= Math.hypot(n.x - s.x, n.y - s.y));
    }
    if (stage === 0) {
      signals.add([signal.x, signal.y].join());
      locks.add([s.nodes[0].x, s.nodes[0].y].join());
      for (const b of s.nodes.filter(n => n.kind === 'burst')) {
        assert.ok(g.predict('claw', b.x, b.y).ids.some(id => s.nodes[id].kind === 'lock'));
      }
    }
  }
  assert.ok(signals.size >= 10 && locks.size >= 10);
});

test('信号可冲刺、远抓或引爆，蜂群才会扩散，重复波及只奖励一次', () => {
  for (const event of ['cache', 'repair', 'storm', 'swarm']) {
    for (const method of ['dash', 'claw', 'burst']) {
      const g = create(0, 1, 1, '', 1, { event }), s = g.state;
      const signal = s.nodes.find(n => n.kind === 'signal');
      const target = method === 'burst' ? s.nodes.find(n => n.kind === 'burst') : signal;
      const args = [method === 'burst' ? 'claw' : method, target.x, target.y];
      const preview = g.predict(...args);
      assert.ok(preview.ids.includes(signal.id));
      assert.ok(!s.signal && !signal.gone && s.damageAtSignal === null);
      if (method === 'claw') assert.equal(preview.ids.length > 1, event === 'swarm');
      const events = take(g, ...args);
      const hits = events.filter(e => e.kind === 'signal');
      assert.equal(hits.length, 1);
      assert.equal(hits[0].radius, event === 'swarm' ? 150 : undefined);
      assert.ok(s.signal && signal.gone);
      assert.equal(s.damageAtSignal, 0);
      assert.equal(s.pickups.filter(kind => kind === 'signal').length, 1);
      assert.equal(s.combo, s.nodes.filter(n => n.gone).length);
      assert.equal(s.pearls, s.nodes.filter(n => n.gone && n.kind === 'pearl').length);
    }
  }
});

test('记录宝箱和信号的真实先后，维修发生在同回合放电之前', () => {
  for (const order of [['chest', 'signal'], ['signal', 'chest']]) {
    const g = create(0, 0, 1, '', 1, { event: 'repair', clawLevel: 1 }), s = g.state;
    assert.deepEqual(s.pickups, []);
    assert.equal(s.damageAtSignal, null);
    for (const kind of order) {
      const n = s.nodes.find(t => t.kind === kind);
      const events = take(g, 'claw', n.x, n.y);
      assert.deepEqual(events.map(e => e.kind), ['claw', kind, 'shock']);
    }
    assert.deepEqual(s.pickups, order);
    assert.equal(s.damageAtSignal, order.indexOf('signal'));
    assert.equal(s.damage, 2);
  }
});

test('升级后可连抓两次，空抓不扣次数，冲刺充满，两级爪会波及近处目标', () => {
  const g = create(0, 0, 0, '', 0, { clawLevel: 1 }), s = g.state;
  assert.equal(s.clawMax, 2);
  assert.equal(g.act('claw', 54, 153), false);
  assert.equal(s.clawLeft, 2);
  take(g, 'claw', 330, 253);
  assert.ok(s.clawReady && s.clawLeft === 1);
  take(g, 'claw', 85, 263);
  assert.ok(!s.clawReady && s.clawLeft === 0);
  assert.equal(g.act('claw', 99, 425), false);
  take(g, 'dash', 366, 205);
  assert.ok(s.clawReady && s.clawLeft === 2);
  const enhanced = create(0, 1, 0, '', 0, { clawLevel: 2 });
  const args = ['claw', 186, 252];
  assert.equal(g.predict(...args).ids.length, 1);
  const ids = enhanced.predict(...args).ids;
  assert.ok(ids.length > 1);
  const hits = take(enhanced, ...args);
  assert.equal(hits.find(e => e.kind === 'nova').radius, 58);
  assert.equal(enhanced.state.combo, ids.length);
  assert.equal(enhanced.state.clawLeft, 1);
});

test('冲刺终点只炸一次，预览和实发一致，满能量可跨装备等级开场放声波', () => {
  const mods = { boons: ['nova', 'charge'] };
  const g = create(0, 0, 0, '', 0, mods), s = g.state;
  mods.boons.length = 0;
  assert.deepEqual(s.mods.boons, ['nova', 'charge']);
  assert.ok(s.pulseUnlocked && s.energy === 4 && s.gear === 0);
  const args = ['dash', 366, 205], before = create().predict(...args), after = g.predict(...args);
  assert.deepEqual(after.path, before.path);
  assert.ok(after.ids.length > before.ids.length);
  const events = take(g, ...args), novas = events.filter(e => e.kind === 'nova');
  assert.equal(novas.length, 1);
  assert.equal(novas[0].radius, 78);
  assert.deepEqual([novas[0].x, novas[0].y], [s.x, s.y]);
  near(novas[0].time, 390 / 400);
  assert.equal(after.ids.length, s.combo);
  for (let stage = 0; stage < 8; stage++) {
    const fresh = create(stage, 0, 123, '', 0, s.mods);
    assert.ok(fresh.act('pulse'));
    assert.equal(fresh.state.energy, 0);
    fresh.step(3);
    assert.ok(!fresh.drainEvents().some(e => e.kind === 'nova'));
  }
});

test('信号连爆、冲刺余爆和同一回合内的两件遗物按实际时间结算', () => {
  const run = steps => {
    const g = create(2, 0, 0, '', 1, { event: 'swarm', boons: ['nova'] }), s = g.state;
    const n = s.nodes.find(n => n.kind === 'signal');
    const args = ['dash', n.x, n.y], preview = g.predict(...args);
    assert.ok(g.act(...args));
    for (let i = 0; i < steps; i++) g.step(2 / steps);
    const events = g.drainEvents();
    const gone = preview.ids.filter(id => s.nodes[id].kind !== 'spring');
    assert.equal(s.combo, gone.length);
    assert.ok(gone.every(id => s.nodes[id].gone));
    assert.deepEqual(s.pickups, ['signal', 'chest']);
    assert.equal(s.damage, 0);
    assert.equal(s.eel.alive, false);
    assert.equal(events.filter(e => e.kind === 'nova').length, 1);
    assert.ok(events.every((e, i) => !i || events[i - 1].time <= e.time));
    return events;
  };
  assert.deepEqual(run(240), run(1));
});

test('巨章未解锁或宝物已空时不能发动，回合、危险和本层使用记录不变', () => {
  const locked = create(0, 5, 42, '', 1, { event: 'repair' });
  const empty = create(0, 1, 42, '', 3, { tide: true, event: 'repair', clawLevel: 1 });
  assert.equal(locked.state.tideReady, false);
  for (const n of empty.state.nodes.filter(n => ['chest', 'signal'].includes(n.kind))) take(empty, 'claw', n.x, n.y);
  for (const g of [locked, empty]) {
    const before = structuredClone(g.state);
    assert.equal(g.state.tideUsed, false);
    assert.deepEqual(g.predict('tide', 0, 0), { path: [], ids: [] });
    assert.equal(g.act('tide', 0, 0), false);
    assert.deepEqual(g.state, before);
    assert.deepEqual(g.drainEvents(), []);
  }
});

test('双腕同步取回宝箱和信号，预览无副作用，只耗一回合且潜艇原地不动', () => {
  const g = create(0, 2, 1, '', 2, { tide: true, event: 'cache', boons: ['nova', 'charge'] });
  const s = g.state, before = structuredClone(s);
  const preview = g.predict('tide', 0, 0);
  assert.ok(s.tideReady && !s.tideUsed);
  assert.deepEqual(preview.path, [{ x: s.x, y: s.y }]);
  assert.deepEqual(preview.ids.map(id => s.nodes[id].kind), ['chest', 'signal']);
  assert.deepEqual(s, before);
  assert.ok(g.act('tide', 0, 0));
  assert.ok(s.tideUsed && !s.tideReady && s.phase === 'tide');
  assert.equal(g.act('tide', 0, 0), false);
  g.step(0.3);
  assert.ok(s.tideProgress > 0 && !s.chest && !s.signal);
  g.step(0.4);
  assert.ok(s.chest && s.signal && !s.star && s.phase === 'tide');
  assert.deepEqual(s.pickups, ['chest', 'signal']);
  assert.deepEqual([s.x, s.y, s.angle], [before.x, before.y, before.angle]);
  g.step(1);
  const events = g.drainEvents();
  assert.deepEqual(events.map(e => e.kind), ['tide', 'chest', 'signal']);
  assert.equal(events[1].time, events[2].time);
  assert.deepEqual([s.phase, s.turns, s.combo, s.eel.countdown, s.energy, s.clawLeft], ['aim', 1, 2, 1, 4, 1]);
  assert.equal(g.act('tide', 0, 0), false);
  take(g, 'dash', 366, 205);
  assert.ok(s.tideUsed && !s.tideReady);
});

test('单件宝物也能召唤，已收取的物品不重复入舱，之前的先后次序保留', () => {
  const solo = create(0, 0, 0, '', 1, { tide: true });
  assert.deepEqual(take(solo, 'tide', 0, 0).map(e => e.kind), ['tide', 'chest', 'shock']);
  assert.deepEqual(solo.state.pickups, ['chest']);
  for (const kind of ['signal', 'chest']) {
    const g = create(0, 1, 1, '', 0, { tide: true, event: 'storm' });
    const n = g.state.nodes.find(n => n.kind === kind);
    take(g, 'claw', n.x, n.y);
    assert.equal(g.predict('tide').ids.length, 1);
    take(g, 'tide', 0, 0);
    assert.deepEqual(g.state.pickups, [kind, kind === 'signal' ? 'chest' : 'signal']);
    assert.equal(g.state.tideTargets.length, 1);
    assert.equal(g.state.clawLeft, 0);
  }
});

test('巨章触发爆破珊瑚时保留爆炸范围内的海星，重放和逐帧结算一致', () => {
  const run = steps => {
    const g = create(0, 2, 1, '', 3, { tide: true, event: 'swarm' }), s = g.state;
    const star = s.nodes.find(n => n.kind === 'star'), signal = s.nodes.find(n => n.kind === 'signal');
    assert.ok(Math.hypot(star.x - signal.x, star.y - signal.y) < s.signalRadius);
    const ids = g.predict('tide', 0, 0).ids;
    assert.ok(ids.some(id => s.nodes[id].kind === 'burst') && !ids.includes(star.id));
    assert.ok(g.act('tide', 0, 0));
    for (let i = 0; i < steps; i++) g.step(2 / steps);
    assert.ok(!s.star && !star.gone && s.chest && s.signal);
    assert.ok(ids.every(id => s.nodes[id].gone));
    assert.equal(ids.length, s.combo);
    assert.deepEqual(s.pickups, ['chest', 'signal']);
    return g.drainEvents();
  };
  assert.deepEqual(run(240), run(1));
});

test('海域机关只占空位，旧海图、珍珠、金锁与原有节点编号不变', () => {
  for (let seed = 0; seed < 75; seed++) {
    const args = [seed % 13, 2, seed, '', seed % 5];
    const event = ['', 'swarm', 'cache', 'repair', 'storm'][seed % 5];
    const plain = create(...args, { event }).state;
    assert.equal(plain.regionReady, false);
    assert.deepEqual(create(...args, { event, biome: 'shoal' }).state.nodes, plain.nodes);
    for (const biome of ['vent', 'ice']) {
      const g = create(...args, { event, biome }), s = g.state;
      assert.deepEqual(s.nodes.slice(0, plain.nodes.length), plain.nodes);
      assert.equal(s.locks, plain.locks);
      const sites = s.nodes.filter(n => n.kind === biome);
      assert.equal(sites.length, biome === 'vent' ? 1 : 2);
      for (const site of sites) {
        assert.ok(g.predict('dash', site.x, site.y).ids.includes(site.id));
        for (const n of s.nodes) {
          if (site === n) continue;
          assert.ok(Math.hypot(n.x - site.x, n.y - site.y) >= (n.kind === 'pearl' ? 30 : 43));
        }
      }
    }
  }
});

test('热泉贯穿整列，水母保留，连爆按时间传播且不重复拾取', () => {
  const g = create(2, 2, 5, '', 4, { biome: 'vent', event: 'cache' }), s = g.state;
  const vent = s.nodes.find(n => n.kind === 'vent');
  const column = s.nodes.filter(n => Math.abs(n.x - vent.x) <= s.regionReach && n.kind !== 'spring');
  assert.ok(column.some(n => Math.abs(n.y - vent.y) > 150));
  const args = ['claw', vent.x, vent.y];
  const { ids } = g.predict(...args);
  assert.ok(column.every(n => ids.includes(n.id)));
  assert.equal(s.regionReady, false);
  const events = take(g, ...args);
  assert.ok(s.regionReady && column.every(n => n.gone));
  assert.equal(events.filter(e => e.kind === 'vent').length, 1);
  assert.ok(events.some(e => e.kind === 'burst'));
  assert.ok(s.nodes.every(n => n.kind !== 'spring' || !n.gone));
  assert.equal(s.combo, ids.length);
  assert.equal(s.turns, 1);
});

test('任一端冰晶均会引发远端共鸣，动作预览、大步重放及逐帧一致', () => {
  function run(index, steps) {
    const g = create(2, 2, 5, '', 4, { biome: 'ice', event: 'cache', pilot: true }), s = g.state;
    const sites = s.nodes.filter(n => n.kind === 'ice'), a = sites[index], b = sites[1 - index];
    const args = ['search', a.x, a.y];
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > s.regionReach * 2);
    const { ids } = g.predict(...args);
    assert.ok(!s.regionReady && sites.every(n => ids.includes(n.id) && !n.gone));
    assert.ok(g.act(...args));
    for (let i = 0; i < steps; i++) g.step(2 / steps);
    const events = g.drainEvents(), crystals = events.filter(e => e.kind === 'ice');
    assert.equal(crystals.length, 2);
    assert.deepEqual(crystals.map(e => [e.x, e.y]), [[a.x, a.y], [b.x, b.y]]);
    near(crystals[1].time - crystals[0].time, s.resonanceDelay);
    assert.ok(s.regionReady && ids.every(id => s.nodes[id].gone));
    assert.equal(s.combo, ids.length);
    assert.equal(s.turns, 1);
    return events;
  }
  for (const side of [0, 1]) assert.deepEqual(run(side, 1), run(side, 240));
});

test('只有驾驶模式能扫珠、近距搜寻和主动开门，无效操作不改变状态', () => {
  for (const pilot of [false, true]) {
    const g = create(0, 1, 0, '', 2, { pilot });
    const before = structuredClone(g.state);
    assert.equal(g.act('open'), false);
    assert.equal(g.sweep(NaN, 222), false);
    assert.equal(g.act('search', 365.1, 253), false);
    assert.equal(g.act('search', 210, 390), false);
    if (!pilot) {
      assert.equal(g.sweep(330, 253), false);
      assert.equal(g.act('search', 330, 253), false);
    }
    assert.deepEqual(g.state, before);
    assert.deepEqual(g.drainEvents(), []);
  }
});

test('扫珠沿线段按顺序收集、充能和连击，不扣回合，不误取宝物或触发电鳗', () => {
  const g = create(0, 1, 0, '', 1, { pilot: true }), s = g.state;
  assert.ok(g.sweep(170, 284));
  const beads = g.drainEvents();
  assert.deepEqual(beads.map(e => [e.kind, e.x, e.y, e.combo]), [['pearl', 186, 252, 1], ['pearl', 170, 284, 2]]);
  assert.deepEqual([s.x, s.y, s.pearls, s.energy], [170, 284, 2, 2]);
  g.step(0.3);
  assert.ok(g.sweep(190, 319));
  assert.equal(g.drainEvents()[0].combo, 3);
  g.step(120);
  assert.ok(g.sweep(330, 253));
  assert.equal(g.drainEvents()[0].combo, 4);
  assert.ok(!s.chest && !s.star && s.eel.alive);
  assert.deepEqual([s.energy, s.locks, s.turns, s.damage, s.eel.countdown], [4, 2, 0, 0, 1]);
  const events = take(g, 'search', 330, 253);
  assert.equal(events.find(e => e.kind === 'chest').combo, 1);
  const magnet = create(0, 1, 0, 'magnet', 1, { pilot: true });
  assert.ok(magnet.sweep(210, 250));
  assert.ok(magnet.state.pearls >= 2);
  const plain = create(0, 1, 0, '', 1, { pilot: true });
  assert.ok(plain.sweep(210, 250));
  assert.equal(plain.state.pearls, 0);
});

test('搜寻不移动，命中最近目标并恢复爪，冲刺余爆生效，动作中不能扫珠', () => {
  const g = create(0, 1, 0, '', 3, { pilot: true }), s = g.state;
  take(g, 'claw', 85, 263);
  assert.equal(s.clawLeft, 0);
  assert.ok(g.act('search', 365, 253));
  assert.equal(g.sweep(200, 250), false);
  g.step(0.24);
  assert.ok(s.chest && s.phase === 'search');
  g.step(0.01);
  assert.deepEqual([s.phase, s.turns, s.clawLeft, s.x, s.y, s.eel.countdown], ['aim', 2, 1, 210, 205, 1]);
  const nova = create(0, 0, 0, '', 0, { pilot: true, boons: ['nova'] });
  const args = ['search', 179, 260], preview = nova.predict(...args);
  assert.ok(preview.ids.length > 1);
  assert.deepEqual(preview.path.at(-1), { x: 186, y: 252 });
  assert.equal(take(nova, ...args).filter(e => e.kind === 'nova').length, 1);
  assert.equal(nova.state.combo, preview.ids.length);
});

test('驾驶开完最后一把锁仍能探索，电鳗停止放电，主动开门才结算', () => {
  const g = create(0, 2, 0, '', 1, { pilot: true }), s = g.state;
  for (const n of s.nodes.filter(n => n.kind === 'lock')) take(g, 'search', n.x, n.y);
  assert.deepEqual([s.locks, s.phase, s.damage, s.eel.warning], [0, 'aim', 1, false]);
  g.step(120);
  assert.ok(g.sweep(330, 253));
  take(g, 'search', 330, 253);
  assert.ok(s.chest && s.damage === 1);
  assert.ok(g.act('open'));
  assert.deepEqual([s.phase, s.turns], ['free', 3]);
  assert.equal(g.act('open'), false);
  assert.equal(g.sweep(155, 205), false);
  g.step(1.59);
  assert.equal(s.phase, 'free');
  g.step(0.01);
  assert.equal(s.phase, 'won');
  assert.deepEqual(g.drainEvents().map(e => e.kind), ['free']);
});
