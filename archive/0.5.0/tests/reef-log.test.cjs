'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const src = readFileSync(require.resolve('../src/reef-log.js'), 'utf8');
function tabs(blocked = false) {
  const raw = new Map([['deepsea.salvage.v1', 'legacy']]);
  const scope = {
    localStorage: {
      getItem: (k) => raw.get(k) ?? null,
      setItem(k, v) {
        if (blocked) throw Error('blocked');
        raw.set(k, v);
      },
    },
  };
  runInNewContext(src, scope);
  return { raw, ...scope.ReefLog };
}
test('继承旧档装备与偏好，不覆盖原航次或用钩数', () => {
  const api = tabs();
  const a = api.load({ best: [2, 2, 1, 3, 0], sound: false, theme: 2 });
  assert.equal(a.stage, 0);
  assert.equal(a.cleared, 0);
  assert.equal(a.gear, 4);
  assert.equal(a.sound, false);
  assert.equal(a.theme, 2);
  a.moves.push(['dash', 139, 257]);
  assert.ok(api.write(a));
  assert.deepEqual(structuredClone(api.load().moves), [['dash', 139, 257]]);
  assert.equal(api.raw.get('deepsea.salvage.v1'), 'legacy');
});
test('救援成绩跨页取最好，旧窗口不覆盖星、箱和通关记录', () => {
  const { load, write } = tabs();
  const a = load(),
    b = load();
  a.cleared = 3;
  a.records[0].star = true;
  a.records[0].combo = 8;
  a.bestCombo = 8;
  write(a);
  b.cleared = 1;
  b.records[0].chest = true;
  b.records[0].combo = 5;
  write(b);
  assert.equal(load().cleared, 3);
  assert.deepEqual(structuredClone(load().records[0]), { star: true, chest: true, combo: 8 });
  assert.equal(load().bestCombo, 8);
});
test('错误进度无法跳关，非法指令忽略，拒绝写盘有明确反馈', () => {
  const { load, normalize, write, raw } = tabs(true);
  raw.set('deepsea.reef.v1', '{');
  const log = load();
  assert.equal(log.gear, 0);
  assert.equal(write(log), false);
  const x = normalize({ stage: 4, cleared: -2, gear: 6, perk: '?', moves: [['claw', NaN, 1]], theme: 88 });
  assert.equal(x.stage, 0);
  assert.equal(x.moves.length, 0);
  assert.equal(x.perk, '');
  assert.equal(x.gear, 0);
  assert.equal(x.theme, 0);
});

test('新玩家启用正种子，旧档保留原地图种子直到返港或深入', () => {
  const api = tabs();
  const first = api.load();
  assert.equal(first.expedition, true);
  assert.ok(Number.isSafeInteger(first.seed) && first.seed > 0);
  assert.ok(api.write(first));
  assert.equal(api.load().seed, first.seed);
  api.raw.set('deepsea.reef.v1', JSON.stringify({ seed: 843, moves: [['dash', 63, 249]] }));
  const old = api.load();
  assert.equal(old.expedition, false);
  assert.equal(old.seed, 843);
  assert.equal(old.moves.length, 1);
  assert.ok(api.write(old));
  assert.equal(api.load().expedition, false);
  assert.equal(api.normalize({}).seed, 0);
});

test('保留升级后的高损伤、裂隙和能力，清除损坏字段及超限值', () => {
  const api = tabs();
  const state = api.normalize({
    stage: 2, cleared: 2, chain: 2, damage: 4, hullLevel: 2, clawLevel: 1, parts: 7,
    boons: ['ward', 'nova', 'nova', '???', 'charge'], expedition: true, rift: true, seed: 1234,
  });
  assert.ok(api.write(state));
  const saved = api.load();
  assert.equal(saved.damage, 4);
  assert.equal(saved.hullLevel, 2);
  assert.equal(saved.clawLevel, 1);
  assert.equal(saved.parts, 7);
  assert.equal(saved.rift, true);
  assert.equal(saved.seed, 1234);
  assert.deepEqual(structuredClone(saved.boons), ['nova', 'charge']);
  const broken = api.normalize({ hullLevel: -1, clawLevel: 3, parts: 1.2, boons: 'ward', rift: 1, damage: 3 });
  assert.equal(broken.hullLevel + broken.clawLevel + broken.parts + broken.damage, 0);
  assert.equal(broken.rift, false);
  assert.deepEqual(structuredClone(broken.boons), []);
});

test('旧窗口不能返还已消费的零件，另一窗口的新收入只合并一次', () => {
  const { load, write } = tabs();
  const a = load();
  a.parts = 10;
  assert.ok(write(a));
  const stale = load();
  a.hullLevel = 1;
  a.parts -= 2;
  assert.ok(write(a));
  assert.ok(write(stale));
  assert.equal(load().parts, 8);
  assert.equal(stale.hullLevel, 1);
  a.hullLevel = 2;
  a.parts -= 8;
  assert.ok(write(a));
  stale.parts += 3;
  assert.ok(write(stale));
  assert.ok(write(stale));
  assert.ok(write(a));
  assert.equal(load().parts, 3);
  assert.equal(load().hullLevel, 2);
});

test('两页试图用同一笔零件购买不同升级时不重复消费', () => {
  const { load, write } = tabs();
  const one = load();
  one.parts = 2;
  one.collection.push('claw');
  write(one);
  const two = load();
  one.parts = 0;
  one.hullLevel = 1;
  two.parts = 0;
  two.clawLevel = 1;
  assert.ok(write(one));
  assert.ok(write(two));
  const saved = load();
  assert.equal(saved.parts, 0);
  assert.equal(saved.hullLevel, 1);
  assert.equal(saved.clawLevel, 0);
  assert.equal(two.clawLevel, 0);
});

test('长航次货舱和超出 120 次的行动不会被截断或整层清空', () => {
  const api = tabs();
  const a = api.load();
  a.hold = Array.from({ length: 5200 }, (_, i) => (i % 3 ? 'compass' : 'eye'));
  a.moves = Array.from({ length: 501 }, (_, i) => ['dash', 60 + (i % 300), 350]);
  assert.ok(api.write(a));
  const first = api.load();
  assert.deepEqual(structuredClone(first.hold), a.hold);
  assert.deepEqual(structuredClone(first.moves), a.moves);
  first.moves.pop();
  assert.ok(api.write(first));
  assert.deepEqual(structuredClone(api.load().moves), a.moves.slice(0, -1));
});

test('声呐扣款和扫描标记跨刷新有效，旧页面不能返还零件或重复扣费', () => {
  const D = require('../src/depths.js');
  const { load, write } = tabs();
  const a = load();
  a.parts = 6;
  a.hullLevel = 1;
  assert.ok(write(a));
  const stale = load();
  const other = load();
  const won = { phase: 'won', stage: 0, index: 0, bestCombo: 0, damage: 0, star: false, chest: false };
  assert.ok(D.scan(a, won));
  assert.ok(write(a));
  const refreshed = load();
  assert.equal(refreshed.parts, 4);
  assert.equal(refreshed.scanned, true);
  assert.equal(D.scan(refreshed, won), false);
  assert.ok(write(stale));
  assert.equal(stale.scanned, true);
  assert.equal(stale.parts, 4);
  assert.ok(D.scan(other, won), '模拟另一页在看到同步结果之前也点了鉴宝');
  assert.ok(write(other));
  assert.equal(load().parts, 4);
  assert.ok(D.descend(other, won, D.room(0, other.roll), 0.7, 12345));
  assert.ok(write(other));
  const next = load();
  assert.equal(next.scanned, false);
  assert.equal(next.parts, 4);
  assert.ok(D.scan(next, { ...won, stage: 1, index: 1 }));
  assert.ok(write(next));
  assert.equal(load().parts, 2);
  assert.equal(load().scanned, true);
});

test('别页已经用掉的零件不能再支付声呐，等级与余额不倒退', () => {
  const D = require('../src/depths.js');
  const { load, write } = tabs();
  const a = load();
  a.hullLevel = 1;
  a.parts = 8;
  write(a);
  const stale = load();
  assert.ok(D.upgrade(a, 'hull'));
  assert.ok(write(a));
  assert.ok(D.scan(stale, { phase: 'won' }));
  assert.ok(write(stale));
  const saved = load();
  assert.equal(saved.parts, 0);
  assert.equal(saved.hullLevel, 2);
  assert.equal(saved.scanned, false);
  assert.equal(stale.scanned, false);
});

test('连潜纪录跨页取最高，达标后才可保留涂装，旧页面不覆盖已选择的外观', () => {
  const { normalize, load, write } = tabs();
  assert.equal(normalize({ bestChain: 2, livery: true }).livery, false);
  assert.equal(normalize({ bestChain: 3, livery: true }).livery, true);
  assert.equal(normalize({ bestChain: 3.1, livery: true }).bestChain, 0);
  assert.equal(normalize({ scanned: true, hullLevel: 0 }).scanned, false);
  const a = load();
  const b = load();
  a.bestChain = 5;
  a.livery = true;
  assert.ok(write(a));
  b.bestChain = 2;
  assert.ok(write(b));
  assert.equal(load().bestChain, 5);
  assert.equal(load().livery, true);
  b.livery = false;
  assert.ok(write(b));
  assert.equal(load().livery, false);
  assert.equal(load().bestChain, 5);
});
