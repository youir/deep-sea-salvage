'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/depths.js'),
  R = require('../src/reef.js'),
  L = require('../src/reef-log.js');
function fresh(overrides = {}) {
  return L.normalize({ roll: 0.25, ...overrides });
}
function win(log) {
  const scene = D.room(log.stage, log.roll, log.perk, log.chain);
  const g = R.create(log.stage, D.gear(log), log.seed, log.perk, scene.danger);
  for (let i = 0; i < 12 && g.state.phase === 'aim'; i++) {
    const n = g.state.nodes.find((n) => n.kind === 'lock' && !n.gone);
    assert.ok(g.act('dash', n.x, n.y));
    g.step(4);
  }
  assert.equal(g.state.phase, 'won');
  return [g.state, scene];
}
test('首探拿爪再深入拿钟，返港前可试用，入库和旧档互不影响', () => {
  const a = fresh();
  const [s, room] = win(a);
  D.descend(a, s, room, 0.19, 0);
  assert.equal(D.gear(a), 1);
  assert.ok(a.hold.includes('claw'));
  assert.equal(a.collection.length, 0);
  assert.equal(a.stage, 1);
  assert.equal(a.chain, 1);
  const [next, chamber] = win(a);
  const out = D.bank(a, next, chamber, 0.18, 0);
  assert.ok(out.fresh.includes('bell'));
  assert.ok(a.collection.includes('claw'));
  assert.equal(a.cleared, 2);
  assert.equal(D.gear(a), 2);
  assert.equal(a.hold.length, 0);
  assert.equal(a.chain, 0);
  assert.equal(a.damage, 0);
});
test('测试概率分界，连续深入提高隐藏款机会，最高封顶，重读保持结果', () => {
  for (const [chain, limit] of [
    [0, 0.08],
    [1, 0.12],
    [2, 0.16],
    [4, 0.16],
  ]) {
    assert.equal(D.odds(chain), limit);
    assert.equal(D.room(1, limit - 0.001, '', chain).chest, 'eye');
    assert.notEqual(D.room(1, limit, '', chain).chest, 'eye');
  }
  const a = fresh({ stage: 1, cleared: 1, chain: 1, roll: 0.1, moves: [['dash', 330, 253]] });
  const b = L.normalize(JSON.parse(JSON.stringify(a)));
  assert.equal(D.room(b.stage, b.roll, b.perk, b.chain).chest, 'eye');
});
test('引潮、长冲、护宝等只能装一件，拒绝未带回的配件', () => {
  assert.equal(fresh({ perk: 'eye' }).perk, '');
  for (const [id, entry] of Object.entries(D.relics)) {
    if (!entry[2]) continue;
    const a = fresh({ collection: [id], perk: entry[2] });
    assert.equal(a.perk, entry[2]);
    assert.doesNotThrow(() => R.create(0, 0, 0, a.perk, 3));
  }
});
test('紧急上浮按入舱顺序保一件，金面多保一件，不损失原藏品', () => {
  for (const perk of ['eye', '']) {
    const a = fresh({
      stage: 2,
      cleared: 2,
      damage: 2,
      hold: ['claw', 'bell'],
      collection: ['eye', 'jade'],
      perk,
      chain: 2,
    });
    const r = D.bank(a, { damage: 1, phase: 'aim', stage: 2, chest: true }, D.room(2, 0.8), 0.6, 0);
    assert.ok(r.forced);
    assert.equal(r.lost, perk ? 1 : 2);
    assert.deepEqual(r.keep, perk ? ['claw', 'bell'] : ['claw']);
    assert.ok(a.collection.includes('jade'));
    assert.equal(a.stage, 2);
    assert.equal(a.damage, 0);
    assert.equal(a.chain, 0);
  }
});
test('海域布局中有遗迹和生物，救援不占据所有层', () => {
  const sites = Array.from({ length: 10 }, (_, i) => D.room(i, 0.5));
  assert.equal(sites[0].vault, true);
  assert.equal(sites.filter((r) => !r.vault).length, 3);
  assert.equal(D.room(2, 0.5, 'lamp').danger, D.room(2, 0.5).danger + 1);
});

test('泊港升级按 2、8 扣款，必须先拥有机关爪，满级或航行中不扣款', () => {
  const a = fresh({ parts: 20 });
  assert.equal(D.maxHull(a), 3);
  assert.equal(D.upgrade(a, 'claw'), false);
  assert.equal(D.upgrade(a, 'unknown'), false);
  assert.equal(a.parts, 20);
  a.collection.push('claw');
  for (const type of ['hull', 'claw']) {
    for (const price of [2, 8]) {
      const before = a.parts;
      assert.equal(D.cost(a, type), price);
      assert.ok(D.upgrade(a, type));
      assert.equal(a.parts, before - price);
    }
    assert.equal(D.cost(a, type), 0);
    assert.equal(D.upgrade(a, type), false);
  }
  assert.equal(D.maxHull(a), 5);
  assert.equal(a.parts, 0);
  for (const restricted of [
    { parts: 1 },
    { hold: ['claw'] },
    { cleared: 1, stage: 1, chain: 1 },
    { moves: [['dash', 55, 160]] },
  ]) {
    const log = fresh({ parts: 5, ...restricted });
    const before = structuredClone(log);
    assert.equal(D.upgrade(log, 'hull'), false);
    assert.deepEqual(log, before);
  }
});

test('旧种子零不出事件，非零种子能稳定重放四类事件和两种额外隐藏掉落', () => {
  const old = D.room(1, 0.7, '', 1);
  assert.equal(old.event, '');
  assert.deepEqual(old.bonus, []);
  const events = new Set();
  let stormEye = 0, riftEye = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const room = D.room(1, 0.7, '', 1, seed);
    assert.deepEqual(room, D.room(1, 0.7, '', 1, seed));
    assert.equal(room.chest, old.chest);
    assert.equal(room.bonus.length, ['cache', 'storm'].includes(room.event) ? 2 : 1);
    assert.ok(room.bonus.every((id) => Object.hasOwn(D.relics, id)));
    assert.ok(Object.hasOwn(D.relics, room.riftLoot));
    assert.equal(room.danger, room.event === 'storm' ? 2 : 3);
    assert.equal(D.room(1, 0.7, 'lamp', 1, seed).danger, room.danger + 1);
    if (room.bonus.includes('eye')) {
      assert.equal(room.event, 'storm');
      assert.equal(room.bonus[1], 'eye');
      stormEye++;
    }
    if (room.riftLoot === 'eye') riftEye++;
    events.add(room.event);
  }
  assert.deepEqual([...events].sort(), ['cache', 'repair', 'storm', 'swarm']);
  assert.ok(stormEye > 0);
  assert.ok(riftEye > 0 && riftEye < 600);
});

test('维修按拾取时的有效损伤触发，护盾优先挡一次，不预存修复', () => {
  const room = { event: 'repair' };
  const a = fresh({ boons: ['ward'] });
  const shock = { damage: 2, damageAtSignal: 1, signal: true };
  assert.equal(D.damage(a, shock, room), 1, '首击被挡时艇体完好，不能预存维修');
  assert.equal(D.damage(a, { ...shock, damageAtSignal: 2 }, room), 0);
  a.damage = 1;
  assert.equal(D.damage(a, { ...shock, signal: false }, room), 2);
  assert.equal(D.damage(a, shock, room), 1);
  assert.equal(D.damage(a, { signal: true, damageAtSignal: 0, damage: 0 }, room), 0);
  assert.equal(D.damage(a, shock, { event: 'storm' }), 2);
  a.boons = [];
  a.damage = 0;
  assert.equal(D.damage(a, { ...shock, damageAtSignal: 0 }, room), 2);
  assert.equal(D.damage(a, shock, room), 1);
});

test('信号顺序、额外战利品和紧急上浮按实际带回件折算，预览不修改存档', () => {
  const scene = { chest: 'compass', bonus: ['jade', 'eye'] };
  const a = fresh({ boons: ['fortune'], collection: ['jade', 'eye'], perk: 'eye', parts: 4 });
  const s = { stage: 0, phase: 'aim', signal: true, chest: true, pickups: ['signal', 'chest'], damage: 3 };
  const cargo = D.aboard(a, s, scene);
  assert.deepEqual(cargo, ['jade', 'eye', 'compass', 'compass']);
  assert.deepEqual(D.aboard(a, { ...s, pickups: ['chest', 'signal'] }, scene), ['compass', 'jade', 'eye', 'compass']);
  const before = structuredClone(a);
  assert.equal(D.salvage(a, cargo), 5);
  assert.deepEqual(a, before);
  const port = D.bank(a, s, scene, 0.2, 45);
  assert.ok(port.forced);
  assert.deepEqual(port.keep, ['jade', 'eye']);
  assert.equal(port.lost, 2);
  assert.equal(port.parts, 4);
  assert.equal(a.parts, 8);
  assert.ok(!a.collection.includes('compass'));
  assert.deepEqual(a.boons, []);
  assert.ok(a.expedition);
});

test('升级后按新耐久判断自动上浮，同一舱内新发现只入库一次', () => {
  const a = fresh({ hullLevel: 2, damage: 3, hold: ['eye', 'eye', 'shell', 'shell'] });
  const port = D.bank(a, { stage: 0, phase: 'aim', damage: 1 }, {}, 0.25, 9);
  assert.equal(port.forced, false);
  assert.deepEqual(port.fresh, ['eye', 'shell']);
  assert.equal(port.parts, 4);
  assert.equal(a.parts, 4);
  assert.equal(a.damage, 0);
});

test('深入只保留最近两种能力，裂隙消耗不能被护盾抵消，通关才有额外遗物', () => {
  const a = fresh({ boons: ['ward', 'charge'], damage: 1 });
  const scene = { ...D.room(0, 0.2, '', 0, 7), event: 'repair' };
  const won = { phase: 'won', stage: 0, index: 0, damage: 1, bestCombo: 1 };
  assert.ok(D.descend(a, won, scene, 0.4, 5, 'charge', true));
  assert.equal(a.damage, 2);
  assert.equal(a.expedition, true);
  assert.equal(a.rift, true);
  assert.deepEqual(a.boons, ['ward', 'charge']);
  assert.deepEqual(a.hold, [scene.main]);
  const room = D.room(1, a.roll, a.perk, a.chain, a.seed);
  const second = { ...won, stage: 1, index: 1 };
  const before = structuredClone(a);
  assert.equal(D.descend(a, second, room, 0.5, 8, 'nova', true), false);
  assert.deepEqual(a, before, '剩一点耐久时禁止走裂隙，必须原子拒绝');
  assert.deepEqual(D.aboard(a, { ...second, phase: 'aim' }, room), [scene.main]);
  assert.ok(D.descend(a, second, room, 0.5, 8, 'nova'));
  assert.deepEqual(a.hold, [scene.main, room.main, room.riftLoot]);
  assert.equal(a.rift, false);
  assert.deepEqual(a.boons, ['charge', 'nova']);
  assert.equal(D.descend(a, { ...won, stage: 2, index: 2 }, scene, 0.2, 9), false);
  a.rift = true;
  D.bank(a, { stage: 2, damage: 0 }, scene, 0.7, 12);
  assert.equal(a.rift, false);
  assert.deepEqual(a.boons, []);
});

test('真实双爪按信号和宝箱的拾取顺序结算，灯与寻宝在读档后效果不变', () => {
  const seed = Array.from({ length: 100 }, (_, i) => i + 1).find((value) => D.room(0, 0.4, '', 0, value).event === 'cache');
  const log = fresh({ seed, expedition: true, roll: 0.4, boons: ['fortune'], collection: ['claw', 'lamp'], perk: 'lamp' });
  log.parts = 2;
  assert.ok(D.upgrade(log, 'claw'));
  const room = D.room(log.stage, log.roll, log.perk, log.chain, log.seed);
  const game = R.create(log.stage, D.gear(log), log.seed, log.perk, room.danger, {
    clawLevel: log.clawLevel,
    event: room.event,
    boons: log.boons,
  });
  for (const kind of ['signal', 'chest']) {
    const n = game.state.nodes.find((node) => node.kind === kind);
    assert.ok(game.act('claw', n.x, n.y));
    game.step(4);
  }
  const s = game.state;
  assert.equal(s.eel.countdown, 3);
  assert.deepEqual(s.pickups, ['signal', 'chest']);
  const rewards = [...room.bonus, room.chest, room.chest];
  const restored = L.normalize(JSON.parse(JSON.stringify(log)));
  assert.equal(restored.perk, 'lamp');
  assert.equal(restored.clawLevel, 1);
  assert.deepEqual(D.aboard(restored, s, room), rewards);
  const predicted = D.salvage(restored, rewards);
  const banked = D.bank(restored, s, room, 0.3, 501);
  assert.equal(banked.parts, predicted);
  assert.equal(restored.parts, predicted);
  assert.ok(restored.parts >= 1);
});

test('二级改装至少需要八个零件，七个无法购买', () => {
  for (const type of ['hull', 'claw']) {
    const log = fresh({ parts: 7, collection: ['claw'], [type + 'Level']: 1 });
    assert.equal(D.cost(log, type), 8);
    assert.equal(D.upgrade(log, type), false);
    assert.equal(log.parts, 7);
    log.parts++;
    assert.ok(D.upgrade(log, type));
    assert.equal(log.parts, 0);
    assert.equal(D.cost(log, type), 0);
  }
});

test('鉴宝只在通关后消耗已入库零件，单层不能重复，深入与返港都清空标记', () => {
  const [won, scene] = win(fresh());
  const log = fresh({ parts: 5, hold: ['eye', 'eye'] });
  assert.equal(D.scan(log, won), false, '未升级船体');
  log.hullLevel = 1;
  assert.equal(D.scan(log, { phase: 'aim' }), false);
  assert.equal(D.scan(log, { phase: 'free' }), false);
  assert.equal(log.parts, 5);
  log.parts = 1;
  assert.equal(D.scan(log, won), false, '舱内遗物不能预支');
  log.parts = 4;
  assert.ok(D.scan(log, won));
  assert.equal(log.scanned, true);
  assert.equal(D.scan(log, won), false);
  assert.equal(log.parts, 2);
  assert.ok(D.descend(log, won, scene, 0.4, 0));
  assert.equal(log.scanned, false);
  const [next, second] = win(log);
  assert.ok(D.scan(log, next));
  assert.equal(log.parts, 0);
  D.bank(log, next, second, 0.4, 0);
  assert.equal(log.scanned, false);
});

test('最高连潜只计主动安全返港前完整通关数，当前关和历史深度分开', () => {
  const scene = D.room(4, 0.6);
  const won = { stage: 4, index: 4, phase: 'won', damage: 0, bestCombo: 0, chest: false, star: false };
  const log = fresh({ stage: 4, cleared: 8, chain: 2 });
  D.bank(log, won, scene, 0.1, 15);
  assert.equal(log.bestChain, 3);
  assert.equal(log.chain, 0);
  assert.equal(log.livery, false, '达到条件不强制切换涂装');
  D.bank(log, { phase: 'aim', stage: 5 }, scene, 0.7, 30);
  assert.equal(log.bestChain, 3, '短航次不应冲掉旧记录');
  const mid = fresh({ stage: 4, cleared: 8, chain: 3 });
  D.bank(mid, { ...won, phase: 'aim' }, scene, 0.5, 33);
  assert.equal(mid.bestChain, 3, '中途撤退只算此前已完成的层');
  const forced = fresh({ stage: 4, cleared: 8, chain: 4, bestChain: 1 });
  assert.ok(D.bank(forced, { ...won, phase: 'aim', damage: 3 }, scene, 0.7, 60).forced);
  assert.equal(forced.bestChain, 1, '强制上浮不能刷新记录');
});
