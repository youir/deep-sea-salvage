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

function play(index, x, magnet = false, dt = 1 / 60) {
  const game = create(index);
  if (magnet) assert.ok(game.toggleMagnet());
  aim(game, x);
  assert.ok(game.drop());
  for (let i = 0; i * dt < 3 && ['down', 'up'].includes(game.state.phase); i++) game.step(dt);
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
  const routes = [[246, 55], [122, 36], [275, 32], [144, 43], [250, 20]];
  for (const [index, [x, margin]] of routes.entries()) {
    for (const shift of [-margin, 0, margin]) {
      for (const dt of [1 / 120, 1 / 30, 0.23, 2.5]) {
        const s = play(index, x + shift, index === 3, dt);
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
  game.step(2);
  assert.equal(s.phase, 'won');
  assert.equal(game.drop(), false);
  assert.deepEqual(game.predict(), []);
  assert.equal(play(0, 300).phase, 'won');

  const retry = create();
  aim(retry, 350);
  retry.drop();
  retry.step(1);
  assert.equal(retry.state.phase, 'up');
  assert.equal(retry.state.carrying, false);
  near(retry.state.miss.x, 350, 0.5);
  assert.equal(retry.state.miss.y, 594);
  assert.match(retry.state.miss.reason, /左/);
  retry.step(1.3);
  assert.equal(retry.state.phase, 'aim');
  assert.ok(retry.state.miss.ttl > 0);
  aim(retry, 300);
  retry.drop();
  assert.equal(retry.state.miss, null);
  retry.step(2.2);
  assert.equal(retry.state.phase, 'aim');
  retry.step(2);
  assert.equal(retry.state.miss, null);
  aim(retry, 246);
  retry.drop();
  retry.step(2);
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

test('第五关两道横梁均有效，反向流带回吊钩，磁力可救回偏钩', () => {
  const upper = play(4, 200, true);
  const lower = play(4, 219, true);
  assert.match(upper.miss.reason, /上层.*右/);
  assert.match(lower.miss.reason, /下层.*右/);
  const game = create(4);
  aim(game, 250);
  const path = game.predict();
  near(path.find(p => p.y === 421).x - path[0].x, 67.2);
  near(path.at(-1).x - path[0].x, 22.4);
  assert.match(play(4, 274).miss.reason, /磁力/);
  assert.equal(play(4, 274, true).phase, 'won');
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
      game.step((p.y - before) / 340);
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
