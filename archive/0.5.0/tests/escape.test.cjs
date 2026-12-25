'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('../src/escape.js');

function closeTo(a, b) {
  assert.ok(Math.abs(a - b) < 1e-7, a + ' 应接近 ' + b);
}

// 输入只经过左右按键。双换道不需要等上一次移动结束。
function aim(game, lane) {
  const diff = lane - game.state.lane;
  for (let i = 0; i < Math.abs(diff); i++) assert.ok(game.press(Math.sign(diff)));
}

function until(game, end, frame = Infinity) {
  const s = game.state;
  while (s.phase === 'sailing' && end - s.elapsed > 1e-9) game.step(Math.min(frame, end - s.elapsed));
}

test('三道位置和六道门独立初始化，等待开船不消耗航道', () => {
  assert.equal(globalThis.ChannelEscape.create, create);
  const game = create(), s = game.state;
  assert.equal(s.phase, 'ready');
  assert.deepEqual([s.x, s.y, s.lane, s.hull, s.passed, s.pearls], [210, 540, 1, 3, 0, 0]);
  assert.equal(s.gates.length, 6);
  assert.equal(s.pickups.length, 6);
  const before = structuredClone(s);
  for (const key of [-2, 2, true, '1', undefined, null]) assert.equal(game.press(key), false);
  for (const dt of [NaN, Infinity, -2, 0, '1']) assert.equal(game.step(dt), false);
  assert.deepEqual(s, before);
  game.step(41);
  assert.equal(s.elapsed, 0);
  assert.equal(s.travel, 0);
  assert.deepEqual(s.gates, before.gates);
  assert.ok(game.press(0));
  assert.equal(game.press(0), false);
  assert.equal(s.phase, 'sailing');
  game.step(3.99);
  assert.equal(s.hull, 3);
  game.step(0.01);
  assert.equal(s.hull, 2);
  closeTo(s.hitAt, 45);
  assert.deepEqual(create().state, before);
});

test('左右键都能开船，快速连按保留目标，反向换道连续且不越界', () => {
  for (const dir of [-1, 1]) {
    const game = create(), s = game.state;
    assert.ok(game.press(dir));
    assert.equal(s.lane, 1 + dir);
    assert.equal(s.jet, dir);
    assert.equal(game.press(dir), false);
    game.step(0.1);
    assert.ok((s.x - 210) * dir > 0 && Math.abs(s.x - 210) < 105);
    const previous = s.x;
    aim(game, 1 - dir);
    assert.equal(s.x, previous);
    assert.equal(s.lane, 1 - dir);
    assert.equal(s.jet, -dir);
    assert.equal(game.press(-dir), false);
    game.step(0.6);
    assert.equal(s.x, 210 - 105 * dir);
    assert.equal(s.jet, 0);
    assert.deepEqual(game.drainSounds(), ['nudge', 'nudge', 'nudge']);
    assert.deepEqual(game.drainSounds(), []);
  }
});

test('按实际船体判定，门内提前双击等艇尾离开再生效，错过入门时机仍撞侧壁', () => {
  const early = create();
  early.press(-1);
  early.step(4.02);
  aim(early, 2);
  assert.ok(early.state.queued);
  assert.equal(early.state.lane, 2);
  early.step(0.96);
  assert.equal(early.state.x, 105);
  assert.equal(early.state.passed, 0);
  early.step(0.75);
  assert.equal(early.state.queued, false);
  assert.equal(early.state.x, 315);
  assert.equal(early.state.passed, 1);
  assert.equal(early.state.hull, 3);

  const late = create();
  late.press(0);
  late.step(3.95);
  late.press(-1);
  late.step(0.05);
  assert.equal(late.state.lane, 0);
  assert.ok(late.state.x > 146);
  assert.equal(late.state.hull, 2);
  assert.ok(late.state.gates[0].hit);

  const side = create();
  side.press(-1);
  side.step(3.98);
  side.press(1);
  side.step(0.02);
  assert.equal(side.state.hull, 3);
  side.step(0.3);
  assert.equal(side.state.hull, 2);
  assert.ok(side.state.hitAt > 4 && side.state.hitAt < 4.3);
  side.step(0.8);
  assert.equal(side.state.hull, 2);
  assert.equal(side.drainSounds().filter(name => name === 'miss').length, 1);
});

test('大时间步不穿门，每道至多扣一次，第三次撞击当场终止', () => {
  for (const frame of [1 / 60, 0.175, 100]) {
    const game = create(), s = game.state;
    game.press(0);
    until(game, 100, frame);
    assert.equal(s.phase, 'lost');
    assert.equal(s.hull, 0);
    closeTo(s.elapsed, 12.4);
    closeTo(s.hitAt, s.t);
    assert.equal(s.gates.filter(g => g.hit).length, 3);
    assert.equal(s.passed, 3);
    assert.equal(game.drainSounds().filter(f => f === 'miss').length, 3);
    const final = structuredClone(s);
    assert.equal(game.press(1), false);
    assert.equal(game.step(1), false);
    assert.deepEqual(s, final);
  }
});

test('只看下一个门就能无伤出航，不需要拿齐珍珠，出口到船身后才结算', () => {
  const game = create(), s = game.state;
  game.press(0);
  const contacts = [];
  for (let i = 0; i < 400 && s.passed < 6; i++) {
    const next = s.gates.find(g => !g.passed);
    assert.equal(next, s.gates[s.passed]);
    aim(game, next.gap);
    game.step(0.06);
    if (next.passed) contacts.push(s.elapsed);
  }
  assert.equal(contacts.length, 6);
  for (let i = 1; i < contacts.length; i++) {
    const gap = contacts[i] - contacts[i - 1];
    assert.ok(gap > 2.2 && gap < 3.01);
  }
  assert.equal(s.hull, 3);
  assert.equal(s.phase, 'sailing');
  assert.ok(s.exitY < s.y && s.exitY > 0);
  assert.ok(s.pearls > 0 && s.pearls < s.pickups.length);
  game.step(2);
  assert.equal(s.phase, 'won');
  closeTo(s.y, s.exitY);
  assert.equal(game.step(5), false);
  assert.equal(game.press(-1), false);
});

test('左右绕行可集齐六颗珍珠，多种帧率得到相同终点及收集顺序', () => {
  // 按实际航行秒数择道，途中主动偏离安全航线再折返。
  const route = [[4.5, 2], [6.1, 1], [7.4, 0], [8.9, 2], [10, 1], [11.6, 0], [12.5, 2], [15, 0], [16.52, 1]];
  let reference;
  for (const frame of [1 / 120, 1 / 30, 0.12, 0.5, Infinity]) {
    const game = create(), s = game.state;
    game.press(-1);
    for (const [time, lane] of route) {
      until(game, time, frame);
      aim(game, lane);
    }
    until(game, 21, frame);
    assert.equal(s.phase, 'won');
    assert.deepEqual([s.hull, s.passed, s.pearls], [3, 6, 6]);
    closeTo(s.elapsed, 19.2);
    const sounds = game.drainSounds();
    assert.equal(sounds.filter(n => n === 'catch').length, 6);
    assert.deepEqual(sounds.filter(n => n.startsWith('pin')), ['pin1', 'pin2', 'pin3', 'pin1', 'pin2', 'pin3']);
    let last = 0;
    for (const p of s.pickups) {
      assert.ok(p.taken && p.takenAt > last);
      last = p.takenAt;
    }
    if (!reference) reference = s;
    closeTo(s.travel, reference.travel);
    s.pickups.forEach((p, i) => closeTo(p.takenAt, reference.pickups[i].takenAt));
  }
});
