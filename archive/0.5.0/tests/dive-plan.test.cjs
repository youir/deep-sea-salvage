'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/depths.js'),
  L = require('../src/reef-log.js'),
  P = require('../src/dive-plan.js');

test('有血可入裂隙，残血不强收门票，能力和信号均给出不同选择', () => {
  const powers = new Set(),
    events = new Set();
  for (let seed = 1; seed <= 3000; seed++) {
    const hp = 1 + (seed % 5),
      stage = seed % 20;
    const log = L.normalize({
      stage,
      cleared: stage,
      chain: stage,
      seed,
      roll: seed / 4000,
      expedition: true,
      boons: [[], ['ward'], ['charge', 'nova']][seed % 3],
    });
    const [a, b] = P.choices(log, hp);
    assert.equal(a.rift, false);
    assert.equal(b.rift, hp > 1);
    if (hp === 1) assert.equal(a.event, 'repair');
    else assert.notEqual(b.event, 'repair');
    assert.notEqual(a.event, b.event);
    assert.notEqual(a.boon, b.boon);
    for (const o of [a, b]) {
      assert.ok(!log.boons.includes(o.boon));
      assert.ok(o.seed > 0 && o.seed <= 0x7fffffff);
      const result = D.room(stage + 1, o.roll, log.perk, log.chain + 1, o.seed);
      assert.equal(o.event, result.event);
      assert.equal(o.danger, result.danger);
      assert.equal(o.vault, result.vault);
      powers.add(o.boon);
      events.add(o.event);
    }
  }
  assert.equal(powers.size, 4);
  assert.equal(events.size, 4);
});
test('刷新不改路线，扫描、换涂装与改余额都不会重抽，选中金棺确实入舱', () => {
  const log = L.normalize({
    stage: 3,
    cleared: 3,
    seed: 875,
    expedition: true,
    collection: ['claw', 'lamp'],
    perk: 'lamp',
    roll: 0.7,
    chain: 2,
    boons: ['charge', 'nova'],
    parts: 7,
    hullLevel: 1,
  });
  const win = { stage: 3, index: 3, phase: 'won', damage: 0, bestCombo: 8, star: true, chest: true };
  const offers = P.choices(log, 4);
  assert.equal(D.scan(log, win), true);
  const restored = L.normalize(JSON.parse(JSON.stringify(log)));
  assert.deepEqual(P.choices({ ...restored, livery: true }, 4), offers);
  const o = offers[1],
    next = D.room(4, o.roll, 'lamp', 3, o.seed);
  assert.ok(D.descend(restored, win, D.room(3, 0.7, 'lamp', 2, 875), o.roll, o.seed, o.boon, o.rift));
  assert.deepEqual(restored.boons, ['nova', o.boon]);
  assert.equal(restored.damage, 1);
  assert.equal(restored.scanned, false);
  const actual = D.room(restored.stage, restored.roll, restored.perk, restored.chain, restored.seed);
  assert.deepEqual(actual, next);
  assert.equal(D.aboard(restored, { phase: 'won' }, actual).at(-1), next.riftLoot);
});
test('重复开同一层时换信号，地图种子不会退回旧模式', () => {
  let counter = 100;
  for (let stage = 0; stage < 10; stage++)
    for (const event of Object.keys(P.signals)) {
      const seed = P.freshSeed(stage, event, () => counter++ / 10000);
      assert.ok(seed > 0);
      assert.notEqual(D.room(stage, 0, '', 0, seed).event, event);
    }
});
