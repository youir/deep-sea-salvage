'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/engine.js');
const { create, levels } = engine;

function near(actual, expected, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' 应接近 ' + expected);
}

// 沿第一次自然摆动等到钩子经过目标列，测试不直接改写游戏状态。
function aim(game, column) {
  let frames = 0;
  while (Math.abs(game.state.x - column) > 0.5 && frames++ < 5000) game.step(1 / 500);
  near(game.state.x, column, 0.5);
}

function play(index, x, magnet = false, dt = 1 / 60, pushAt = null, dir = -1) {
  const game = create(index);
  if (magnet) assert.ok(game.toggleMagnet());
  aim(game, x);
  assert.ok(game.drop());
  if (pushAt !== null) {
    game.step((pushAt - 277) / (game.state.level.descent || 210));
    assert.ok(game.nudge(dir));
  }
  for (let i = 0; i * dt < 4 && ['down', 'up'].includes(game.state.phase); i++) game.step(dt);
  return game.state;
}

test('配置覆盖五关，实例与引用互相独立，可按已存关卡编号重开', () => {
  assert.equal(engine, globalThis.SalvageEngine);
  assert.equal(levels.length, 5);
  for (const [i, level] of levels.entries()) {
    const a = create(i), b = create(i);
    const state = a.state;
    a.step(1);
    a.drop();
    assert.equal(state, a.state);
    assert.equal(state.level, level);
    assert.deepEqual(create(state.index).state, b.state);
    assert.notEqual(a.state, b.state);
    assert.ok(Object.isFrozen(level.target));
    assert.ok(level.target.x >= 95 && level.target.x <= 325);
    assert.equal(level.target.y, 594);
    for (const bar of level.bars) assert.ok(bar.y >= 335 && bar.y + bar.h <= 535);
  }
  for (const index of [-1, 5, 0.5, NaN]) assert.throws(() => create(index), RangeError);
});

test('五关各有容错窗口，帧率改变和一次跨多阶段均不影响命中', () => {
  const routes = [[246, 55], [122, 36], [275, 32], [124, 29], [250, 17]];
  for (const [index, [x, margin]] of routes.entries()) {
    for (const shift of [-margin, 0, margin]) {
      for (const dt of [1 / 120, 1 / 30, 0.23, 2.5]) {
        const s = play(index, x + shift, index === 3, dt, index === 4 ? 420 : null);
        assert.equal(s.phase, 'won', '第' + (index + 1) + '关 x=' + (x + shift));
        assert.equal(s.carrying, true);
        assert.deepEqual([s.x, s.y, s.attempts, s.miss], [210, 209, 1, null]);
      }
    }
  }
});

test('首关支持立即命中，第一钩扩大范围，失败后原地重试', () => {
  const game = create();
  const s = game.state;
  game.drop();
  game.step(3);
  assert.equal(s.phase, 'won');
  assert.equal(game.drop(), false);
  assert.deepEqual(game.predict(), []);
  assert.equal(play(0, 300).phase, 'won');

  const retry = create();
  aim(retry, 350);
  retry.drop();
  retry.step(1.6);
  assert.equal(retry.state.phase, 'up');
  assert.equal(retry.state.carrying, false);
  near(retry.state.miss.x, 350, 0.5);
  assert.equal(retry.state.miss.y, 594);
  assert.match(retry.state.miss.reason, /左/);
  retry.step(1.7);
  assert.equal(retry.state.phase, 'aim');
  assert.ok(retry.state.miss.ttl > 0);
  aim(retry, 300);
  retry.drop();
  assert.equal(retry.state.miss, null);
  retry.step(3.2);
  assert.equal(retry.state.phase, 'aim');
  retry.step(3);
  assert.equal(retry.state.miss, null);
  aim(retry, 246);
  retry.drop();
  retry.step(3);
  assert.equal(retry.state.phase, 'won');
  assert.equal(retry.state.attempts, 3);
});

test('第二关向右偏移 73 像素，靠近右侧边界的预览不会越界', () => {
  const game = create(1);
  const path = game.predict();
  near(path.at(-1).x - path[0].x, 73);
  aim(game, 359);
  assert.ok(game.predict().every(p => p.x >= 18 && p.x <= 402));
  assert.equal(play(1, 195).phase, 'aim');
});

test('声呐与磁力有解锁、冷却与飞行中防重复操作限制', () => {
  for (let i = 0; i < 5; i++) {
    const game = create(i);
    assert.equal(game.sonar(), i >= 2);
    assert.equal(game.sonar(), false);
    assert.equal(game.toggleMagnet(), i >= 3);
    if (i >= 2) {
      assert.equal(game.state.scan, 3);
      for (let frame = 0; frame < 180; frame++) game.step(1 / 60);
      assert.equal(game.state.scan, 0);
      assert.equal(game.sonar(), false);
      for (let frame = 0; frame < 120; frame++) game.step(1 / 60);
      assert.equal(game.sonar(), true);
    }
    game.drop();
    for (const action of [game.sonar, game.toggleMagnet, game.drop]) assert.equal(action(), false);
    assert.equal(game.state.attempts, 1);
  }
});

test('第四关隔栅取日志，直钩不可取，开关可以反复切换', () => {
  const blocked = play(3, 144);
  assert.equal(blocked.phase, 'aim');
  assert.match(blocked.miss.reason, /磁力/);
  assert.ok(blocked.miss.y < 511);
  assert.equal(play(3, 144, true).phase, 'won');
  assert.equal(play(3, 210, true).phase, 'aim');
  const game = create(3);
  game.toggleMagnet();
  game.toggleMagnet();
  assert.equal(game.state.magnet, false);
});

test('第五关错位双门没有直线解，开启磁力也必须向左推', () => {
  const level = levels[4];
  const [left, , , right] = level.bars;
  const entry = right.y - 8;
  const lowerFlow = level.flows[1];
  // 从上门最左侧通过的钩心，抵达下门入口时仍压在右侧铁梁上。
  // 上门位于两层流之间，故任何更靠右的直钩也无法进下门。
  assert.ok(left.y - 8 >= level.flows[0].bottom && left.y + left.h + 8 < lowerFlow.top);
  const minX = left.x + left.w + 8 + ((entry - lowerFlow.top) * lowerFlow.vx) / 340;
  assert.ok(minX > right.x - 8);
  for (const magnet of [false, true]) {
    const game = create(4);
    if (magnet) game.toggleMagnet();
    for (let frame = 0; frame < 600; frame++) {
      game.step(1 / 120);
      assert.ok(game.predict().at(-1).y <= entry);
    }
    assert.equal(play(4, 250, magnet).phase, 'aim');
    assert.equal(play(4, 250, magnet, 1 / 60, 420, 1).phase, 'aim');
  }
  assert.match(play(4, 200).miss.reason, /上层.*右/);
  assert.match(play(4, 250).miss.reason, /左推/);
  assert.ok((463 - 385) / level.descent >= 0.45);
  for (const y of [385, 405, 420, 445, 463]) {
    for (const x of [240, 250, 260]) {
      const win = play(4, x, false, 1 / 30, y);
      assert.equal(win.phase, 'won');
      assert.equal(win.combo, 3);
    }
  }
});

test('声呐所有轨迹点与实际位置一致，含提前截停与侧壁', () => {
  for (const [index, x] of [[0, 246], [1, 345], [2, 160], [3, 144], [4, 219], [4, 250]]) {
    const game = create(index);
    aim(game, x);
    if (index === 3) game.toggleMagnet();
    const path = game.predict();
    game.drop();
    let before = path[0].y;
    for (const p of path) {
      game.step((p.y - before) / (game.state.level.descent || 210));
      near(game.state.x, p.x);
      near(game.state.y, p.y);
      if (game.state.phase === 'down') assert.deepEqual(game.predict().at(-1), path.at(-1));
      before = p.y;
    }
    assert.equal(game.state.phase, 'up');
    assert.deepEqual(game.predict(), []);
  }
});

test('非法时间增量不污染状态，正常摆动保持在 60 至 360 的安全范围', () => {
  const game = create(0);
  for (const dt of [0, NaN, -1, Infinity, undefined]) assert.equal(game.step(dt), false);
  assert.equal(game.state.t, 0);
  const xs = [];
  for (let i = 0; i < 300; i++) {
    game.step(1 / 60);
    xs.push(game.state.x);
  }
  near(Math.min(...xs), 60, 0.02);
  near(Math.max(...xs), 360, 0.02);
});

test('深渊可按轮次和种子复现，独立重开不改变普通五关', () => {
  const first = engine.challenge(1, 34);
  first.drop();
  first.step(2.4);
  const replay = engine.challenge(1, 34);
  assert.deepEqual(replay.state.level, first.state.level);
  assert.equal(replay.state.attempts, 0);
  assert.ok(Object.isFrozen(replay.state.level.target));
  assert.notDeepEqual(engine.challenge(1, 35).state.level, replay.state.level);
  assert.equal(levels.length, 5);
  assert.equal(create(4).state.level, levels[4]);
  for (const [round, seed] of [[0, 1], [-1, 0], [1.5, 1], [1, NaN], [2, 3.5]]) {
    assert.throws(() => engine.challenge(round, seed), RangeError);
  }
});

test('深渊不同轮次和种子均有解，只按声呐轨迹寻找下钩机会', () => {
  const targets = new Set();
  for (const round of [1, 2, 3, 6, 12, 13, 99, 10000]) {
    for (const seed of [-2147483648, -5, 0, 1, 34, 20261223, 0xffffffff]) {
      const game = engine.challenge(round, seed);
      const { state } = game, { target, bars, flows, hint, depth } = state.level;
      targets.add(target.x);
      assert.equal(state.index, 4);
      assert.equal(depth, 530 + 50 * round);
      assert.ok(hint.length <= 12 && hint.length > 0);
      assert.ok(target.x >= 95 && target.x <= 325 && target.y === 594);
      assert.equal(bars.length, round < 3 ? 2 : 4);
      for (const b of bars) {
        assert.ok(b.x >= 0 && b.w > 0 && b.x + b.w <= 420);
        assert.ok(b.y >= 335 && b.y + b.h <= 535);
      }
      assert.ok(flows[0].vx * flows[1].vx < 0);
      assert.ok(flows[0].vx * engine.challenge(round + 1, seed).state.level.flows[0].vx < 0);
      assert.ok(game.sonar());
      assert.ok(game.toggleMagnet() && game.toggleMagnet());
      // 以 30 Hz 测试完整摆动，找到足够靠近目标的直钩路径再实际发射。
      let hit;
      for (let frame = 0; frame < 150; frame++) {
        const end = game.predict().at(-1);
        if (end.y === target.y && Math.abs(end.x - target.x) <= 5) {
          hit = end;
          break;
        }
        game.step(1 / 30);
      }
      assert.ok(hit, '无可用路径 ' + round + '/' + seed);
      assert.ok(game.drop());
      game.step((hit.y - 277) / 210);
      near(state.x, hit.x);
      near(state.y, hit.y);
      assert.ok(state.carrying);
      game.step(1.5);
      assert.equal(state.phase, 'won');
    }
  }
  assert.ok(targets.size > 30, '目标位置应随种子和轮次变化');
});

test('开摆 280 毫秒固定下钩只有第一关能过，后续需按各关节奏调整', () => {
  const wins = levels.map((_, i) => {
    const game = create(i);
    if (i === 1) near(game.state.x, 276);
    game.step(0.28);
    if (i === 3) game.toggleMagnet();
    game.drop();
    game.step(4);
    return game.state.phase === 'won';
  });
  assert.deepEqual(wins, [true, false, false, false, false]);
});

test('首关重玩解锁侧推，方向有效且每钩只能使用一次，偏转平滑', () => {
  const locked = create(0);
  locked.drop();
  assert.equal(locked.nudge(1), false);
  const g = create(0, true);
  assert.equal(g.state.thruster, true);
  assert.equal(g.nudge(1), false);
  g.drop();
  for (const dir of [0, 2, '1', NaN]) assert.equal(g.nudge(dir), false);
  g.step(0.2);
  const { x, y, t } = g.state;
  assert.ok(g.nudge(1));
  assert.deepEqual(g.state.shift, { dir: 1, y, time: t });
  assert.equal(g.nudge(-1), false);
  near(g.state.x, x);
  g.step(25 / 210);
  near(g.state.x, x + 21);
  g.step(25 / 210);
  near(g.state.x, x + 42);
  g.step(2.5);
  assert.equal(g.state.phase, 'won');
  assert.equal(g.nudge(-1), false);
});

test('五关都有三连路径，第二至五关无法只靠直钩点亮三颗', () => {
  const routes = [[246, null], [164, 424, -1], [233, 367, 1], [166, 350, -1], [250, 420, -1]];
  for (const [i, [x, at, dir]] of routes.entries()) {
    const result = play(i, x, i === 3, 1 / 120, at, dir);
    assert.equal(result.phase, 'won');
    assert.equal(result.combo, 3);
    assert.equal(result.pins.length, 3);
    const coarse = play(i, x, i === 3, 4, at, dir);
    let previous = 0;
    result.pins.forEach((p, j) => {
      assert.ok(p.lit > previous && p.lit < result.t);
      near(p.lit, coarse.pins[j].lit);
      previous = p.lit;
    });
    if (i === 0) continue;
    for (let frame = 0; frame <= 180; frame++) {
      const replay = create(i);
      if (i >= 3) replay.toggleMagnet();
      replay.step(frame / 30);
      replay.drop();
      replay.step(4);
      assert.ok(replay.state.combo < 3);
    }
  }
});

test('侧推可避开原来的碰撞，也会撞上横梁侧面，回收和声呐沿同一路径', () => {
  const g = create(4);
  aim(g, 250);
  g.drop();
  assert.equal(g.predict().at(-1).y, 513);
  g.step((420 - 277) / 160);
  g.nudge(-1);
  const path = g.predict();
  assert.equal(path.at(-1).y, 594);
  for (const p of path) {
    g.step((p.y - g.state.y) / 160);
    near(g.state.x, p.x);
    const cable = g.cable();
    near(cable[0].y, 277);
    near(cable.at(-1).x, p.x);
    near(cable.at(-1).y, p.y);
  }
  for (const p of path.reverse()) {
    g.step((g.state.y - p.y) / 325);
    near(g.state.x, p.x);
    near(g.cable().at(-1).x, p.x);
  }
  const blocked = create(4);
  aim(blocked, 236);
  blocked.drop();
  blocked.step((357 - 277) / 160);
  blocked.nudge(-1);
  const stop = blocked.predict().at(-1);
  assert.ok(stop.y > 357 && stop.y < 385);
  blocked.step(0.2);
  assert.equal(blocked.state.phase, 'up');
  assert.equal(blocked.state.miss.y, stop.y);
});

test('金区含两端，成功只加速剩余绳程，过早或过晚均消耗机会', () => {
  function rise(y) {
    const g = create(0);
    assert.equal(g.boost(), false);
    g.drop();
    assert.equal(g.boost(), false);
    g.step(317 / 210 + (594 - y) / 325);
    return g;
  }
  for (const y of [345, 400, 465, 344, 466]) {
    const g = rise(y);
    const valid = y >= 345 && y <= 465;
    const before = g.state.t;
    assert.equal(g.boost(), valid);
    assert.equal(g.state.boost, valid ? 'perfect' : 'miss');
    assert.equal(g.boost(), false);
    near(g.state.y, y);
    g.step(4);
    assert.equal(g.state.phase, 'won');
    near(g.state.t - before, (y - 209) / 325 / (valid ? 2.2 : 1));
  }
});

test('浅碰梁也能加速，空钩重放清空状态，大步长跨阶段不改变结果', () => {
  function run(dt) {
    const g = create(2);
    g.drop();
    g.step((421 - 277) / 210);
    assert.ok(!g.state.carrying && g.boost());
    for (let i = 0; i < Math.round(1 / dt); i++) g.step(dt);
    assert.equal(g.state.phase, 'aim');
    return g;
  }
  const coarse = run(1), fine = run(1 / 120);
  near(coarse.state.x, fine.state.x);
  near(coarse.state.t, fine.state.t);
  const retry = create(3);
  aim(retry, 166);
  retry.drop();
  retry.step((350 - 277) / 210);
  retry.nudge(-1);
  retry.step(0.8);
  retry.boost();
  retry.step(2);
  assert.equal(retry.state.combo, 3);
  assert.equal(retry.state.carrying, false);
  assert.ok(retry.drop());
  assert.equal(retry.state.shift, null);
  assert.equal(retry.state.boost, null);
  assert.equal(retry.state.combo, 0);
  assert.ok(retry.state.pins.every(p => p.lit === null));
});

test('深渊每张抽样海图可在第二珠之后侧推回主航道，仍保留直钩解', () => {
  for (const round of [1, 3, 9, 13, 99]) {
    for (const seed of [-17, 0, 12, 419, 20261223, 0xffffffff]) {
      const g = engine.challenge(round, seed);
      const { pins, level, thruster } = g.state;
      assert.ok(thruster);
      const first = pins[0];
      const f = level.flows[0];
      const start = first.x - ((first.y - f.top) * f.vx) / 340;
      const total = level.flows.reduce((d, l) => d + (l.bottom - l.top) * l.vx / 340, 0);
      const dir = Math.sign(level.target.x - total - start);
      aim(g, start);
      g.drop();
      g.step((372 - 277) / 210);
      assert.equal(g.state.combo, 2);
      assert.ok(g.nudge(dir));
      g.step(4);
      assert.equal(g.state.combo, 3);
      assert.equal(g.state.phase, 'won');
    }
  }
});
