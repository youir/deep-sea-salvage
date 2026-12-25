'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { create, stages } = require('../src/rescue.js');

// 只观察玩家能看到的扣环指示，在常规帧率下等待下一次变绿。
function waitReady(game, dir, dt = 1 / 60) {
  const arm = dir === -1 ? game.state.left : game.state.right;
  for (let i = 0; !arm.ready && i * dt < 2; i++) game.step(dt);
  assert.ok(arm.ready, '两秒内应至少出现一个可瞄准的窗口');
  assert.equal(arm.status, 'idle');
  assert.ok(Math.abs(arm.x - arm.ringX) <= game.state.level.window + 9);
}

function lock(game, dir, dt) {
  waitReady(game, dir, dt);
  assert.equal(game.press(dir), true);
  assert.equal(game.press(dir), false);
  game.step(0.36);
  const arm = dir === -1 ? game.state.left : game.state.right;
  assert.equal(arm.status, 'locked');
  assert.equal(arm.x, arm.ringX);
}

test('三片海域相互独立，拒绝越界编号、错键与无效时间', () => {
  assert.equal(stages.length, 3);
  assert.equal(globalThis.ReefRescue.create, create);
  for (const bad of [-1, 1.5, 3, '0', null, NaN]) assert.throws(() => create(bad), RangeError);
  const game = create(), { state: s } = game;
  const snapshot = structuredClone(s);
  for (const dt of [-1, 0, NaN, Infinity, '1']) assert.equal(game.step(dt), false);
  for (const dir of [0, 2, '1', NaN, null]) assert.equal(game.press(dir), false);
  assert.deepEqual(s, snapshot);
  assert.equal(s.index, 4);
  assert.equal(s.phase, 'rescue');
  assert.ok(s.left.ready);
  game.press(-1);
  assert.deepEqual(create().state, snapshot);
  assert.deepEqual(game.drainSounds(), ['drop']);
  assert.deepEqual(game.drainSounds(), []);
});

test('各海域多帧率可通关，两钩各扣一次，必须撑网，游离动画结束再结算', () => {
  for (let stage = 0; stage < stages.length; stage++) {
    for (const dt of [1 / 120, 1 / 30, 0.1]) {
      for (const delay of [0, 0.8, 2.4, 9.1]) {
        const game = create(stage), { state: s } = game;
        game.step(delay);
        const first = stage === 2 || delay ? 1 : -1;
        lock(game, first, dt);
        game.step(3.2);
        assert.equal(game.press(first), false);
        lock(game, -first, dt);
        assert.equal(s.attempts, 2);
        assert.equal(s.mode, 'spread');
        assert.deepEqual(game.drainSounds(), ['drop', 'catch', 'drop', 'catch', 'pin2']);
        assert.deepEqual([s.leftLabel, s.rightLabel], ['左拉', '右拉']);
        game.step(15);
        assert.equal(game.press(first), true);
        assert.equal(game.press(first), false);
        game.step(1.49);
        assert.ok(s.remaining > 0 && s.remaining < 0.02);
        assert.equal(game.press(-first), true);
        assert.equal(s.mode, 'release');
        assert.equal(game.press(1), false);
        game.step(1.8);
        assert.equal(s.phase, 'rescue');
        assert.equal(game.press(-1), false);
        game.step(0.1);
        assert.equal(s.phase, 'won');
        assert.equal(s.attempts, 2);
        assert.equal(s.mode, 'done');
        const final = structuredClone(s);
        assert.equal(game.step(1), false);
        assert.equal(game.press(1), false);
        assert.deepEqual(s, final);
      }
    }
  }
});

test('双钩能同时发射，失手只收回该侧，锁定的另一侧不会脱扣', () => {
  const game = create(), { state: s } = game;
  assert.equal(s.right.ready, false);
  assert.equal(game.press(1), true);
  assert.equal(game.press(-1), true);
  game.step(0.35);
  assert.equal(s.left.status, 'locked');
  assert.equal(s.right.status, 'back');
  assert.equal(s.right.misses, 1);
  assert.equal(game.press(1), false);
  assert.equal(game.press(-1), false);
  game.step(0.32);
  assert.equal(s.right.status, 'idle');
  assert.ok(game.drainSounds().includes('miss'));
  lock(game, 1);
  assert.equal(s.attempts, 3);
  assert.equal(s.mode, 'spread');
});

test('第三片海域压绳先锁左环，右侧落钩并扣紧之后才解除', () => {
  const game = create(2), { state: s } = game;
  assert.ok(s.left.blocked);
  assert.equal(game.press(-1), false);
  assert.equal(s.attempts, 0);
  waitReady(game, 1);
  assert.equal(game.press(1), true);
  game.step(0.2);
  assert.equal(game.press(-1), false);
  game.step(0.15);
  assert.equal(s.left.blocked, false);
  assert.equal(s.right.status, 'locked');
  lock(game, -1);
  assert.equal(s.mode, 'spread');
});

test('撑网超时只松力不脱扣，重新拉两侧即可放生，不需要多点一钩', () => {
  const game = create(1), { state: s } = game;
  lock(game, 1);
  lock(game, -1);
  game.drainSounds();
  game.press(1);
  game.step(0.25);
  assert.equal(s.rightLabel, '就绪');
  assert.equal(game.press(1), false);
  game.step(1.25);
  assert.equal(s.mode, 'spread');
  assert.equal(s.remaining, 0);
  assert.equal(s.left.pulled || s.right.pulled, false);
  assert.deepEqual(game.drainSounds(), ['pin1', 'miss']);
  assert.equal(game.press(-1), true);
  assert.equal(game.press(1), true);
  assert.deepEqual(game.drainSounds(), ['pin1', 'boost']);
  game.step(4);
  assert.equal(s.phase, 'won');
  assert.equal(s.attempts, 2);
});

test('漂移扣环按按下瞬间判定，落钩位置不随步长改变，错过后可继续瞄准', () => {
  const a = create(1), b = create(1);
  const origin = a.state.left.ringX;
  for (const game of [a, b]) {
    assert.ok(game.state.left.ready);
    game.press(-1);
    game.press(1);
  }
  a.step(1);
  for (let i = 0; i < 60; i++) b.step(1 / 60);
  assert.notEqual(a.state.left.ringX, origin);
  for (const side of ['left', 'right']) {
    const first = a.state[side], second = b.state[side];
    assert.equal(first.status, second.status);
    assert.ok(Math.abs(first.x - second.x) < 1e-6);
    assert.ok(Math.abs(first.ringX - second.ringX) < 1e-6);
  }
  assert.equal(a.state.left.status, 'locked');
  assert.equal(a.state.right.status, 'idle');
});
