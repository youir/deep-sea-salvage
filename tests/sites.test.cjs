'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/lantern.js');

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const reload = (log, active) => L.normalize(JSON.parse(JSON.stringify({ ...log, active })));

function prepared(area = 'shoal', seed = 1) {
  const log = L.newLog();
  log.area = area;
  log.unlocked = Object.keys(L.rooms).indexOf(area);
  log.bundle = { seed, cards: ['tank', 'lamp', 'guard'].map((id) => ({ id, rank: 0 })) };
  return log;
}

function swim(g, target) {
  const { s } = g;
  for (let i = 0; i < 400 && s.phase === 'dive' && distance(s, target) > 0.01; i++) {
    assert.ok(g.move(target.x - s.x, target.y - s.y, Math.min(0.05, distance(s, target) / g.speed())));
  }
  assert.ok(s.phase !== 'dive' || distance(s, target) <= 0.01, '未抵达目标');
}

// 找一条不经过宝箱的直线路径，分开验证机关和自动挂箱。
function visit(area) {
  for (let seed = 1; seed <= 128; seed++) {
    const log = prepared(area, seed);
    log.levels.tank = 3;
    log.levels.fin = 2;
    const g = L.create(log);
    assert.equal(g.useSite(), false);
    swim(g, g.s.site);
    if (g.s.grabbed) continue;
    assert.ok(g.s.site.seen && g.s.site.near && !g.s.site.opened);
    const recovered = L.create(reload(log, g.s));
    assert.ok(recovered.s.site.seen && recovered.s.site.near);
    return { log, g: recovered };
  }
  assert.fail('未找到可直接游到机关的路线');
}

function checkUsed(log, g) {
  assert.equal(g.s.site.opened, true);
  assert.equal(g.useSite(), false);
  const restored = L.create(reload(log, g.s));
  assert.ok(restored.s.site.opened);
  assert.equal(restored.useSite(), false);
  return restored;
}

test('四个海域的机关与箱位随深度递进，保持间距且换种子会改变路线', () => {
  for (const [area, kind] of Object.entries({ shoal: 'wreck', vent: 'vent', ice: 'ice', trench: 'ice' })) {
    const world = L.worlds[area];
    const sites = new Set();
    const depths = Array.from({ length: world.boxes }, () => []);
    for (let i = 0; i < 256; i++) {
      const seed = 1 + ((Math.imul(i, 2654435761) >>> 0) % 2147483646);
      const log = prepared(area, seed);
      const { s } = L.create(log);
      const { site, hunt } = s;
      const where = area + ' seed=' + seed;
      assert.equal(s.layout, 2, where);
      assert.equal(s.worldH, world.height, where);
      assert.equal(site.kind, kind, where);
      assert.equal(hunt.boxes.length, world.boxes, where);
      assert.ok(distance(site, s) > 110, where);
      assert.ok(
        site.x >= 49 && site.x <= world.width - 49 && site.y >= 149 && site.y <= world.height - 156,
        where,
      );
      sites.add(site.x + ',' + site.y);
      for (const [j, box] of hunt.boxes.entries()) {
        depths[j].push(box.y);
        assert.ok(distance(site, box) >= 70, where);
        for (const other of hunt.boxes.slice(j + 1)) assert.ok(distance(box, other) >= 75, where);
      }
      for (const pearl of s.pearls) {
        for (const obj of [site, ...hunt.boxes]) assert.ok(distance(pearl, obj) >= 34, where);
      }
      const next = L.create(reload(log)).s;
      assert.deepEqual(next.site, site, where);
      assert.deepEqual(next.hunt.boxes, hunt.boxes, where);
    }
    assert.ok(sites.size >= 3, area + ' 机关位置变化不足');
    assert.ok(
      depths.some((ys) => Math.max(...ys) - Math.min(...ys) > 26),
      area + ' 深度变化不足',
    );
  }
});

test('浅湾撬舱会惊醒巨兽，额外拖箱只在带回后计价，刷新和抛箱均不能再撬', () => {
  const { log, g } = visit('shoal');
  assert.ok(g.useSite());
  assert.equal(g.s.hunt.beast.mode, 'chase');
  assert.equal(g.s.hunt.train.length, 1);
  const prize = g.s.hunt.train[0];
  assert.ok(['royal', 'hidden'].includes(prize.kind));
  assert.equal(g.value(), L.cargo[prize.kind][1]);
  assert.equal(log.coins, 0);
  const restored = checkUsed(log, g);
  assert.deepEqual(restored.s.hunt.train, g.s.hunt.train);
  assert.ok(restored.cut());
  assert.equal(checkUsed(log, restored).value(), 0);

  // 另一条分支保货返航。
  for (let n = 0; n < 5 && g.s.phase !== 'home'; n++) {
    if (g.s.phase === 'caught') assert.ok(g.force());
    swim(g, g.s.hunt.exit);
  }
  assert.equal(g.s.phase, 'home');
  const receipt = L.settle(log, g.s);
  assert.ok(receipt.items.includes(prize.kind));
  assert.equal(log.coins, g.value() + receipt.bountyBonus);
  assert.equal(L.settle(log, g.s), null);
});

test('神庙气孔补六秒氧气并装满鱼枪，补给不超过上限且每潜一次', () => {
  const { log, g } = visit('vent');
  const cap = g.s.power.oxygen;
  for (const o2 of [1, cap - 0.25]) {
    const saved = { ...g.s, o2, ammo: 1 };
    const trip = L.create(reload(log, saved));
    assert.ok(trip.useSite());
    const restored = checkUsed(log, trip);
    assert.equal(restored.s.o2, Math.min(cap, o2 + 6));
    assert.equal(restored.s.ammo, 4);
  }
});

test('冰柱可解咬、显露宝箱，冰冻倒计时刷新续接', () => {
  const log = prepared('ice', 1);
  log.levels.tank = 4;
  log.levels.fin = 4;
  const g = L.create(log);
  const { s } = g;
  // 先挂一箱，再游到冰柱附近模拟被巨兽咬住并刷新读档
  swim(g, s.hunt.boxes[0]);
  for (let i = 0; i < 4 && !s.site.near; i++) {
    if (s.phase === 'caught') g.force();
    swim(g, s.site);
  }
  assert.ok(s.site.near);
  s.phase = 'caught';
  s.hunt.beast.mode = 'chase';
  s.hunt.alert = 100;
  assert.ok(s.hunt.boxes.some((box) => !box.gone && !s.seen.includes(box.id)));
  const trip = L.create(reload(log, s));
  assert.equal(trip.s.phase, 'caught');
  assert.ok(trip.useSite());
  assert.equal(trip.s.phase, 'dive');
  assert.equal(trip.s.hunt.delay, 4.2);
  assert.equal(trip.s.hunt.beast.frozen, true);
  assert.equal(trip.s.hunt.beast.mode, 'stun');
  assert.equal(trip.s.hp, s.hp);
  assert.equal(trip.s.hunt.train.length, 1);
  assert.ok(trip.move(0, -1, 0.2));
  const restored = checkUsed(log, trip);
  assert.ok(Math.abs(restored.s.hunt.delay - 4) < 1e-6);
  assert.equal(restored.s.hunt.beast.frozen, true);
  for (const box of restored.s.hunt.boxes) if (!box.gone) assert.ok(restored.s.seen.includes(box.id));
});

test('空返和主动放弃都保留装备与地图，带宝返航才重抽，重复结算无效', () => {
  let log = prepared();
  const bundle = structuredClone(log.bundle);
  const initial = L.create(log).s;
  for (const abandon of [false, true]) {
    const g = L.create(log);
    assert.deepEqual(g.s.hunt.boxes, initial.hunt.boxes);
    assert.deepEqual(g.s.site, initial.site);
    if (abandon) {
      swim(g, g.s.hunt.boxes[0]);
      assert.ok(g.value() > 0);
      g.s.phase = 'lost';
    } else swim(g, g.s.hunt.exit);
    assert.equal(L.settle(log, g.s).income, 0);
    log = reload(log);
    assert.equal(L.settle(log, g.s), null);
    assert.equal(log.coins, 0);
    assert.equal(log.clears, 0);
    assert.deepEqual(log.bundle, bundle);
    assert.equal(L.draw(log), false);
  }
  const success = L.create(log);
  swim(success, success.s.hunt.boxes[0]);
  swim(success, success.s.hunt.exit);
  assert.equal(L.settle(log, success.s).income, 20);
  log = reload(log);
  assert.equal(log.bundle, null);
  assert.equal(log.clears, 1);
  assert.ok(L.draw(log, () => 0.4));
  assert.notDeepEqual(log.bundle, bundle);
});

test('0.6 途中存档按原种子恢复箱位、珍珠和拖箱，结束后才使用新图', () => {
  const log = prepared('shoal', 942157);
  const before = {
    seed: 942157,
    trip: 0,
    phase: 'dive',
    x: 146,
    y: 301,
    o2: 9,
    hp: 2,
    ammo: 2,
    grabbed: 1,
    pearls: [{ gone: true }],
    hunt: {
      boxes: [{ gone: true }, {}, {}, {}],
      train: [{ id: 0, x: 164, y: 265 }],
      beast: { x: 227, y: 459, mode: 'watch', armor: 4 },
    },
  };
  const g = L.create(reload(log, before));
  assert.ok(!g.s.site);
  assert.equal(g.useSite(), false);
  const restored = L.create(reload(log, g.s));
  const { s } = restored;
  assert.equal(s.layout, 1);
  assert.equal(s.skill, null);
  assert.equal(s.site, null);
  assert.deepEqual(
    s.hunt.boxes.map((b) => [b.x, b.y, b.kind]),
    [
      [146, 301, 'plain'],
      [329, 334, 'signal'],
      [101, 506, 'royal'],
      [297, 553, 'hidden'],
    ],
  );
  assert.deepEqual(
    s.pearls.map((p) => [p.x, p.y]),
    [
      [225, 278],
      [257, 327],
      [173, 389],
      [123, 415],
      [285, 435],
      [330, 478],
      [176, 549],
      [235, 580],
    ],
  );
  assert.ok(s.pearls[0].gone);
  assert.equal(restored.value(), 20);
  assert.equal(s.o2, 9);
  swim(restored, s.hunt.exit);
  assert.equal(L.settle(log, s).income, 20);
  assert.ok(L.draw(log, () => 0.9));
  assert.equal(L.create(log).s.site.kind, 'wreck');
});
