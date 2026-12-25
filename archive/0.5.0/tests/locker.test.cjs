'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { create, eyeChance } = require('../src/locker.js');
const D = require('../src/depths.js');
require('../src/locker-view.js');

const safe = s => s.cells.findIndex((cell, i) => !cell && !s.mines.includes(i));
const ordinary = new Set(['shell', 'compass', 'jade', 'lamp']);

test('首挖九个位置均安全，恰有两枚不同的雷，数字不跨行且包含对角', () => {
  const clues = new Set();
  for (let seed = 0; seed < 100; seed++) {
    for (let first = 0; first < 9; first++) {
      const g = create(seed, seed % 12, false), s = g.state;
      assert.equal(s.phase, 'dig');
      assert.equal(s.cells.length, 9);
      assert.ok(g.act(first));
      assert.ok(ordinary.has(s.loot[0]));
      assert.equal(s.mines.length, 2);
      assert.equal(new Set(s.mines).size, 2);
      assert.ok(s.mines.every(n => n >= 0 && n < 9 && n !== first));
      const nearby = [];
      for (let y = -1; y <= 1; y++) {
        for (let x = -1; x <= 1; x++) {
          const col = (first % 3) + x, row = Math.floor(first / 3) + y;
          if (col >= 0 && col < 3 && row >= 0 && row < 3) nearby.push(row * 3 + col);
        }
      }
      const expected = s.mines.filter(i => nearby.includes(i)).length;
      assert.equal(s.cells[first].around, expected);
      clues.add(expected);
    }
  }
  assert.deepEqual([...clues].sort(), [0, 1, 2]);
});

test('无效位置和重复掀沙不抽新奖励，同一海层及指令可以逐步重放', () => {
  const game = create(192, 3, true), replay = create(192, 3, true);
  for (const cmd of [-1, 9, null, true, '0', {}, [], 0.5, undefined, Infinity, NaN]) {
    assert.equal(game.act(cmd), false);
    assert.deepEqual(game.state, replay.state);
  }
  for (const cmd of [4, 1, 5, 6, 'pack']) {
    assert.equal(game.act(cmd), replay.act(cmd));
    assert.equal(game.act(cmd), false);
    assert.deepEqual(game.state, replay.state);
  }
  assert.equal(game.state.phase, 'done');
});

test('不挖即可离开，提前收手保留所有已挖物品，结算不允许重开或重复领取', () => {
  for (let count = 0; count < 4; count++) {
    const g = create(348, 1, false), s = g.state;
    for (let i = 0; i < count; i++) assert.ok(g.act(safe(s)));
    const kept = s.loot.slice();
    assert.equal(kept.length, count);
    assert.ok(g.act('pack'));
    assert.equal(s.phase, 'done');
    assert.equal(g.act('pack'), false);
    assert.equal(g.act(safe(s)), false);
    assert.deepEqual(s.loot, kept);
  }
});

test('护罩仅免费抵一次雷，期间仍能挖宝，下一枚清空本轮，须收手才退出', () => {
  for (const shield of [false, true]) {
    const g = create(2, 4, shield), s = g.state;
    assert.ok(g.act(0));
    const first = s.loot[0];
    assert.ok(g.act(s.mines[0]));
    if (shield) {
      assert.equal(s.shield, false);
      assert.equal(s.blocked, true);
      assert.equal(s.cells[s.mines[0]].blocked, true);
      assert.equal(s.phase, 'dig');
      assert.deepEqual(s.loot, [first]);
      assert.equal(g.act(s.mines[0]), false);
      assert.ok(g.act(safe(s)));
      assert.equal(s.loot.length, 2);
      assert.ok(g.act(s.mines[1]));
    }
    assert.equal(s.phase, 'bust');
    assert.deepEqual(s.loot, []);
    assert.equal(g.act(safe(s)), false);
    assert.equal(s.phase, 'bust');
    assert.ok(g.act('pack'));
    assert.equal(s.phase, 'done');
    assert.deepEqual(s.loot, []);
  }
});

test('挖满四件才有金面机会，奖励均合法，抵雷不改变出货，满箱后只允许收手', () => {
  let masks = 0;
  const count = 2000;
  for (let seed = 0; seed < count; seed++) {
    const g = create(seed, seed % 10, true), s = g.state;
    const plain = create(seed, seed % 10, false);
    for (let turn = 0; turn < 4; turn++) {
      const next = safe(s);
      assert.ok(g.act(next));
      assert.ok(plain.act(next));
      if (!turn) assert.ok(g.act(s.mines[0]));
      assert.equal(s.loot.length, turn + 1);
      assert.ok(Object.hasOwn(D.relics, s.loot[turn]));
      assert.ok(ordinary.has(s.loot[turn]) || (turn === 3 && s.loot[turn] === 'eye'));
      assert.equal(s.cells[next].item, s.loot[turn]);
    }
    assert.deepEqual(s.loot, plain.state.loot);
    if (s.loot.includes('eye')) masks++;
    assert.equal(s.phase, 'full');
    assert.equal(g.act(s.mines[1]), false);
    assert.equal(g.act(safe(s)), false);
    assert.ok(g.act('pack'));
    assert.equal(s.phase, 'done');
    assert.equal(s.loot.length, 4);
  }
  assert.ok(Math.abs(masks / count - eyeChance) < 0.04);
});

test('夹层通过公共面板渲染九格，挖前不泄露雷位，终局仅收手按钮可用', () => {
  const g = create(107, 4, false), s = g.state;
  const render = () => {
    let view;
    globalThis.LockerView.show(s, { show: (...args) => { view = args; } });
    assert.equal(view[0], 'locker');
    assert.equal(view[4], false);
    const html = view[3];
    assert.equal(html.match(/data-dig="[0-8]"/g).length, 9);
    assert.equal(html.match(/data-dig="pack"/g).length, 1);
    return html;
  };
  assert.match(render(), /跳过夹层/);
  assert.ok(g.act(5));
  const first = render();
  assert.ok(first.includes('data-relic="' + s.loot[0] + '"'));
  assert.ok(!first.includes('digTile mine'));
  assert.ok(g.act(s.mines[0]));
  const bust = render();
  assert.equal(bust.match(/digTile mine/g).length, 2);
  assert.equal(bust.match(/ disabled/g).length, 9);
});
