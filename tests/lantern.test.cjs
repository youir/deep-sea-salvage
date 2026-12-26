'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/lantern.js');

function near(a, b) {
  assert.ok(Math.abs(a - b) < 1e-6, a + ' 应接近 ' + b);
}

const copy = (v) => JSON.parse(JSON.stringify(v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function prepared(seed = 1, area = 'shoal') {
  const log = L.newLog();
  // 除抽卡测试外，固定牌组，避免抽卡池次序变化影响运动或伤害断言。
  log.bundle = { seed, cards: ['tank', 'lamp', 'guard'].map((id) => ({ id, rank: 0 })) };
  log.unlocked = Object.keys(L.rooms).indexOf(area);
  log.area = area;
  return log;
}

// 用实际移动靠近目标，挂箱减速后重新估算下一小段，遇袭或上浮即停。
function swim(g, p) {
  const { s } = g;
  for (let n = 0; n < 600; n++) {
    if (s.phase !== 'dive' || distance(s, p) < 0.01) return;
    assert.ok(g.move(p.x - s.x, p.y - s.y, Math.min(0.05, distance(s, p) / g.speed())));
  }
  assert.fail('未抵达目标 ' + JSON.stringify(p));
}

function pursuit(log = prepared()) {
  const g = L.create(log),
    h = g.s.hunt;
  swim(g, h.boxes[0]);
  swim(g, h.boxes[1]);
  swim(g, h.beast);
  for (let i = 0; i < 30 && g.s.phase === 'dive'; i++) g.move(i % 2 ? 1 : -1, 0, 0.2);
  assert.equal(g.s.phase, 'caught');
  assert.deepEqual(
    h.train.map((n) => n.kind),
    ['plain', 'signal'],
  );
  return g;
}

function reload(log, s) {
  return L.normalize(copy({ ...log, active: s }));
}

test('红、金、稀有、精良、普通的临界点，抽取不重复且刷新不能重抽', () => {
  assert.equal(L.rarity(0), 4);
  for (const [edge, rank] of [
    [0.001, 3],
    [0.01, 2],
    [0.06, 1],
    [0.28, 0],
  ]) {
    assert.equal(L.rarity(edge - Number.EPSILON), rank + 1);
    assert.equal(L.rarity(edge), rank);
  }
  const log = L.newLog();
  assert.equal(L.create(log), null);
  const rolls = [0, 0, 0, 0.001, 1 - Number.EPSILON, 0.28, 0];
  assert.ok(L.draw(log, () => rolls.shift()));
  const { cards, seed } = log.bundle;
  assert.equal(new Set(cards.map((c) => c.id)).size, 3);
  assert.deepEqual(
    cards.map((c) => c.rank),
    [4, 3, 0],
  );
  assert.ok(seed > 0);
  const before = copy(log.bundle);
  for (const target of [log, L.normalize(copy(log)), reload(log, L.create(log).s)]) {
    assert.equal(
      L.draw(target, () => assert.fail('已有本局卡组时不应取随机数')),
      false,
    );
    assert.deepEqual(target.bundle, before);
    assert.deepEqual(L.create(target).s.hunt, L.create(log).s.hunt);
  }
  assert.notDeepEqual(L.create(prepared(seed + 1)).s.hunt.boxes, L.create(log).s.hunt.boxes);
});

test('六种借用装备各自按品质叠加，能力实际带入潜水员', () => {
  const fields = { gun: 'atk', fin: 'speed', tank: 'oxygen', lamp: 'light', guard: 'health', net: 'reach' };
  const base = L.stats(L.newLog());
  for (const [id, field] of Object.entries(fields)) {
    let last = base[field];
    for (let rank = 0; rank < L.grades.length; rank++) {
      const log = prepared();
      const ids = [id, ...Object.keys(fields).filter((k) => k !== id)].slice(0, 3);
      log.bundle.cards = ids.map((id) => ({ id, rank }));
      const { s } = L.create(log);
      assert.equal(s.power[field], base[field] + L.loans[id][2][rank]);
      assert.ok(s.power[field] > last);
      last = s.power[field];
      assert.equal(s.hp, s.power.health);
      assert.equal(s.o2, s.power.oxygen);
    }
  }
});

test('商店按报价扣款，出发后禁买，满级、非法商品和资金不足不吞币', () => {
  const log = L.newLog();
  log.coins = 100000;
  assert.equal(L.buy(log, 'fin'), false);
  L.draw(log, () => 0.5);
  const bundle = copy(log.bundle);
  for (const id of ['gun', 'fin', 'tank', 'lamp', 'guard', 'net', 'winch', 'ship', 'abyssSub']) {
    if (id === 'winch') {
      assert.equal(L.buy(log, id), false);
      log.clears = 3;
    } else if (id === 'ship') {
      assert.equal(L.buy(log, id), false);
      log.clears = 4;
    } else if (id === 'abyssSub') {
      assert.equal(L.buy(log, id), false);
      log.unlocked = 2;
    }
    for (const price of L.prices[id]) {
      assert.equal(L.quote(log, id), price);
      log.coins = price - 1;
      assert.equal(L.buy(log, id), false);
      assert.equal(log.coins, price - 1);
      log.coins++;
      assert.ok(L.buy(log, id));
      assert.equal(log.coins, 0);
    }
    log.coins = 100000;
    assert.equal(L.quote(log, id), 0);
    assert.equal(L.buy(log, id), false);
    assert.equal(log.coins, 100000);
  }
  assert.equal(log.boat, true);
  assert.deepEqual(log.bundle, bundle);
  const during = prepared();
  during.coins = 100000;
  during.active = L.create(during).s;
  for (const id of ['gun', 'fin']) assert.equal(L.buy(during, id), false);
  delete during.active;
  for (const id of ['unknown', 'constructor', '__proto__']) assert.equal(L.buy(during, id), false);
  assert.equal(during.coins, 100000);
});

test('脚蹼、氧气瓶、探照灯和鱼枪分别改变位移、剩余氧、可见性和破甲', () => {
  const log = prepared(),
    a = L.create(log);
  log.coins = 100000;
  for (const id of ['fin', 'tank', 'lamp', 'gun']) assert.ok(L.buy(log, id));
  const b = L.create(log);
  const d = (a.s.power.light + b.s.power.light) / 2,
    angle = a.s.angle;
  const far = { x: a.s.x + Math.cos(angle) * d, y: a.s.y + Math.sin(angle) * d };
  assert.equal(a.light(far), false);
  assert.equal(b.light(far), true);
  assert.equal(b.light({ x: b.s.x - Math.cos(angle) * d, y: b.s.y - Math.sin(angle) * d }), false);
  for (const g of [a, b]) {
    assert.ok(g.move(1, 0, 0.2));
    assert.ok(g.fire());
  }
  assert.ok(b.s.x > a.s.x && b.s.o2 > a.s.o2);
  assert.ok(b.s.hunt.beast.armor < a.s.hunt.beast.armor);
});

test('牵引器可隔更远挂缆，换船提升生命并减轻载货减速', () => {
  const log = prepared();
  log.bundle.cards = ['tank', 'guard', 'fin'].map((id) => ({ id, rank: 0 }));
  const base = L.create(log);
  log.bundle.cards[0] = { id: 'net', rank: 2 };
  const net = L.create(log);
  log.clears = 4;
  log.coins = L.quote(log, 'ship');
  assert.ok(L.buy(log, 'ship'));
  const boat = L.create(log);
  assert.ok(boat.s.boat && boat.s.hp > net.s.hp);
  const box = base.s.hunt.boxes[0],
    d = distance(base.s, box);
  const u = (base.s.power.reach + net.s.power.reach) / (2 * d);
  const point = { x: box.x + (base.s.x - box.x) * u, y: box.y + (base.s.y - box.y) * u };
  for (const g of [base, net, boat]) swim(g, point);
  assert.equal(base.value(), 0);
  assert.equal(net.value(), box.value);
  assert.equal(boat.value(), box.value);
  assert.ok(boat.speed() / boat.s.power.speed > net.speed() / net.s.power.speed);
});

test('停手、无效输入和贴墙不耗氧，珍珠补氧，每三颗补一发', () => {
  const g = L.create(prepared()),
    { s } = g;
  const initial = structuredClone(s);
  for (const args of [
    [0, 0, 1],
    [NaN, 1, 1],
    [1, Infinity, 1],
    [1, 1, 0],
    [1, 1, -1],
    [1, 1, NaN],
  ]) {
    assert.equal(g.move(...args), false);
  }
  assert.equal(g.cut(), false);
  assert.equal(g.force(), false);
  assert.deepEqual(s, initial);
  assert.ok(g.fire());
  for (const [i, p] of s.pearls.slice(0, 3).entries()) {
    swim(g, p);
    assert.equal(p.gone, true);
    assert.ok(s.o2 > s.power.oxygen - s.swam && s.o2 <= s.power.oxygen);
    assert.equal(s.ammo, i < 2 ? initial.ammo - 1 : initial.ammo);
  }
  const wall = L.create(prepared());
  for (let n = 0; n < 5; n++) wall.move(1, 0, 1);
  const before = wall.s.o2;
  assert.equal(wall.move(1, 0, 1), false);
  near(wall.s.o2, before);
  near(wall.s.swam, wall.s.power.oxygen - before);
});

test('追上时停表，抛尾箱分散巨兽，快照继续诱饵时序，返航仅入账剩余箱', () => {
  const log = prepared(),
    g = pursuit(log),
    { s } = g,
    h = s.hunt;
  assert.equal(h.beast.mode, 'chase');
  assert.equal(L.settle(log, s), null);
  const before = structuredClone(s);
  assert.equal(g.move(0, -1, 1), false);
  assert.deepEqual(s, before);
  const [kept, dropped] = h.train,
    oldSpeed = g.speed();
  assert.ok(distance(s, kept) <= 40 && distance(kept, dropped) <= 40);
  assert.ok(g.cut());
  assert.equal(h.beast.mode, 'bait');
  assert.equal(h.bait.id, dropped.id);
  assert.equal(s.cuts, 1);
  assert.equal(h.alert, 0);
  assert.equal(g.cut(), false);
  assert.equal(g.fire(), false);
  assert.ok(g.speed() > oldSpeed);
  assert.equal(g.value(), kept.value);
  const restored = reload(log, s),
    other = L.create(restored);
  assert.deepEqual(other.s.hunt.bait, h.bait);
  const far = distance(h.beast, h.bait);
  for (const trip of [g, other]) {
    assert.ok(trip.move(0, -1, 0.2));
    assert.ok(distance(trip.s.hunt.beast, trip.s.hunt.bait) <= far);
    swim(trip, trip.s.hunt.exit);
    assert.equal(trip.s.phase, 'home');
    assert.equal(trip.s.hunt.landed, true);
    near(trip.homeTime(), 0);
  }
  near(s.o2, other.s.o2);
  assert.deepEqual(s.hunt.train, other.s.hunt.train);
  const result = L.settle(restored, other.s);
  assert.deepEqual(result, L.settle(log, s));
  assert.deepEqual(log.collection, ['plain']);
  assert.equal(log.coins, kept.value);
  assert.equal(result.opened, '');
  assert.equal(result.cuts, 1);
  assert.equal(log.unlocked, 0);
  assert.equal(restored.active, undefined);
});

test('被咬后可消耗体力保货，最后一格体力禁止硬闯，连射破甲也能脱身', () => {
  const log = prepared(),
    g = pursuit(log),
    { s } = g;
  const hp = s.hp,
    total = g.value();
  const last = L.create(reload(log, { ...s, hp: 1 }));
  assert.equal(last.force(), false);
  assert.equal(last.s.phase, 'caught');
  assert.ok(g.force());
  assert.equal(g.force(), false);
  assert.equal(s.hp, hp - 1);
  assert.equal(g.value(), total);
  assert.equal(s.phase, 'dive');
  const needed = Math.ceil(last.s.hunt.beast.armor / last.s.power.atk);
  const ammo = last.s.ammo;
  for (let i = 0; i < needed; i++) {
    assert.equal(last.s.phase, 'caught');
    assert.ok(last.fire());
  }
  assert.equal(last.s.ammo, ammo - needed);
  assert.equal(last.s.shots, needed);
  assert.equal(last.s.hunt.beast.mode, 'stun');
  assert.equal(last.s.phase, 'dive');
  assert.equal(last.value(), total);
  assert.equal(last.fire(), false);
  assert.equal(last.s.hp, 1);
});

test('损坏、过期和已结束的快照不能挡住购买，也不能换一组随机牌', () => {
  const log = prepared(),
    s = L.create(log).s;
  log.coins = L.quote(log, 'gun');
  for (const patch of [
    { seed: s.seed + 1 },
    { trip: s.trip + 1 },
    { phase: 'home' },
    { phase: 'lost' },
    { o2: 0 },
    { hunt: {} },
    { hunt: { ...s.hunt, train: null } },
  ]) {
    const fresh = reload(log, { ...s, ...patch });
    assert.equal(fresh.active, undefined);
    assert.deepEqual(fresh.bundle, log.bundle);
    assert.ok(L.buy(fresh, 'gun'));
  }
  const bad = copy(log);
  bad.bundle.cards[1] = bad.bundle.cards[0];
  assert.equal(reload(bad, s).bundle, null);
  assert.deepEqual(L.normalize(null), L.newLog());
  const clean = L.normalize({
    coins: -1,
    area: 'ice',
    levels: { gun: 999 },
    boat: true,
    collection: ['unknown', 'plain', 'plain'],
  });
  assert.equal(clean.coins, 0);
  assert.equal(clean.area, 'shoal');
  assert.equal(clean.levels.gun, L.prices.gun.length);
  assert.equal(clean.boat, false);
  assert.deepEqual(clean.collection, ['plain']);
});

test('被咬时读档重建装备、售价和拖箱顺序，忽略假箱、重复箱和未拾取箱', () => {
  const log = prepared(),
    g = pursuit(log);
  assert.ok(g.fire());
  const saved = copy(g.s),
    h = saved.hunt;
  saved.power.atk = 999;
  saved.gear.gun = 999;
  saved.boat = true;
  h.boxes[0].value = 100000;
  h.train[0].value = 100000;
  h.train[1].kind = 'hidden';
  h.train.push(h.train[0], h.boxes[2], { id: 99 }, null);
  const other = L.create(reload(log, saved));
  assert.equal(other.s.phase, 'caught');
  for (const key of ['gear', 'power', 'shots', 'ammo', 'hp', 'o2', 'boat']) {
    assert.deepEqual(other.s[key], g.s[key]);
  }
  assert.deepEqual(other.s.hunt.train, g.s.hunt.train);
  assert.equal(other.s.hunt.beast.armor, g.s.hunt.beast.armor);
  assert.equal(other.value(), g.value());
});

test('带货返港后只能结算一次，即使下一航次恰好抽出相同种子', () => {
  const log = L.newLog(),
    random = () => 0.5;
  L.draw(log, random);
  const g = L.create(log),
    { s } = g;
  assert.equal(s.trip, log.trips);
  swim(g, s.hunt.boxes[0]);
  assert.equal(L.settle(log, s), null);
  swim(g, s.hunt.exit);
  assert.equal(s.phase, 'home');
  near(g.homeTime(), 0);
  assert.equal(L.settle(log, { ...s, seed: s.seed + 1 }), null);
  const outcome = L.settle(log, s);
  assert.equal(outcome.income, g.value());
  assert.equal(log.coins, g.value());
  assert.equal(log.clears, 1);
  assert.equal(log.trips, 1);
  assert.equal(log.bundle, null);
  assert.equal(L.settle(log, s), null);
  assert.ok(L.draw(log, random));
  assert.equal(log.bundle.seed, s.seed);
  const before = copy(log);
  assert.equal(L.settle(log, s), null);
  assert.deepEqual(log, before);
  const next = L.create(log);
  assert.equal(next.s.trip, log.trips);
  assert.equal(next.value(), 0);
  swim(next, next.s.hunt.boxes[0]);
  swim(next, next.s.hunt.exit);
  assert.ok(L.settle(log, next.s));
  assert.deepEqual(log.collection, ['plain']);
  assert.equal(log.coins, outcome.income + next.value());
});

test('带走罗盘解锁熔火，再带回金玺或金面解锁冰渊，换区后价格重算', () => {
  const log = prepared(),
    g = L.create(log);
  swim(g, g.s.hunt.boxes[1]);
  swim(g, g.s.hunt.exit);
  const first = L.settle(log, g.s);
  assert.equal(first.opened, 'vent');
  assert.equal(log.unlocked, 1);
  for (const kind of ['royal', 'hidden']) {
    const deep = copy(log);
    deep.area = 'vent';
    deep.levels.tank = 2;
    deep.levels.fin = 1;
    L.draw(deep, () => 0.5);
    let trip, box;
    // 寻找有目标箱的确定性测试地图，不限制稀有箱的出现概率。
    for (let seed = 1; seed <= 128 && !box; seed++) {
      deep.bundle.seed = seed;
      trip = L.create(deep);
      box = trip.s.hunt.boxes.find((b) => b.kind === kind);
    }
    const { s } = trip;
    assert.ok(box && box.value > L.cargo[kind][1]);
    // 去深处时可能已挂上浅层箱子。先解围，拿到目标箱再折返。
    for (let n = 0; n < s.power.health && !box.gone; n++) {
      if (s.phase === 'caught') assert.ok(trip.force());
      swim(trip, box);
    }
    assert.ok(box.gone);
    // 返程碰到巨兽就花体力保箱，限制循环避免坏状态卡死。
    for (let n = 0; n < s.power.health && s.phase !== 'home'; n++) {
      if (s.phase === 'caught') assert.ok(trip.force());
      swim(trip, s.hunt.exit);
    }
    assert.equal(s.phase, 'home');
    const result = L.settle(deep, s);
    assert.ok(result.items.includes(kind));
    assert.equal(result.opened, 'ice');
    assert.equal(deep.unlocked, 2);
    assert.equal(deep.clears, 2);
    assert.equal(deep.coins, first.income + trip.value() + result.bountyBonus);
  }
});

test('空手返港与带货缺氧均无收入，只有返港判安全，终局禁用操作', () => {
  for (const empty of [true, false]) {
    const log = prepared(),
      initial = L.create(log);
    if (!empty) swim(initial, initial.s.hunt.boxes[1]);
    const g = empty ? initial : L.create(reload(log, { ...initial.s, o2: 0.01 }));
    if (empty) swim(g, g.s.hunt.exit);
    else {
      assert.ok(g.value() > 0);
      assert.ok(g.move(1, 0, 1));
      assert.equal(g.s.o2, 0);
    }
    assert.equal(g.s.phase, empty ? 'home' : 'lost');
    const before = structuredClone(g.s);
    assert.equal(g.move(0, 1, 1), false);
    for (const action of [g.fire, g.force, g.cut]) assert.equal(action(), false);
    assert.deepEqual(g.s, before);
    const hand = copy(log.bundle);
    const result = L.settle(log, g.s);
    assert.equal(result.safe, empty);
    assert.equal(result.income, 0);
    assert.deepEqual(result.items, []);
    assert.deepEqual(log.collection, []);
    assert.deepEqual([log.coins, log.clears, log.unlocked, log.trips], [0, 0, 0, 1]);
    assert.deepEqual(log.bundle, hand);
    assert.equal(L.draw(log), false);
  }
});

test('拖箱正好耗尽氧气触及上浮圈应得救，提前耗尽则丢货', () => {
  for (const seed of [1, 2, 5, 8]) {
    const log = prepared(seed),
      g = L.create(log);
    swim(g, g.s.hunt.boxes[0]);
    assert.ok(g.value() > 0);
    const needed = g.homeTime();
    for (const short of [0, 0.01]) {
      const trip = L.create(reload(log, { ...g.s, o2: needed - short }));
      swim(trip, trip.s.hunt.exit);
      near(trip.s.o2, 0);
      assert.equal(trip.s.phase, short ? 'lost' : 'home', 'seed=' + seed);
      assert.equal(L.settle(copy(log), trip.s).income, short ? 0 : g.value());
    }
  }
});

test('金色标出一处高价箱，红色仅第一次被咬自动脱险，刷新不补次数', () => {
  for (const rank of [3, 4]) {
    const log = prepared();
    log.bundle.cards[1].rank = rank;
    const g = L.create(log),
      { s } = g,
      h = s.hunt;
    assert.ok(s.seen.includes(h.prized));
    assert.equal(h.boxes[h.prized].value, Math.max(...h.boxes.map((n) => n.value)));
    assert.equal(h.echo, rank === 4);
    swim(g, h.boxes[0]);
    swim(g, h.beast);
    for (let i = 0; i < 40 && s.phase === 'dive' && (rank === 3 || h.echo); i++)
      g.move(i % 2 ? 1 : -1, 0, 0.2);
    if (rank === 3) assert.equal(s.phase, 'caught');
    else {
      assert.equal(h.echo, false);
      assert.equal(s.phase, 'dive');
      assert.equal(s.shots, 0);
      assert.equal(s.cuts, 0);
      assert.equal(s.hp, s.power.health);
      const continued = L.create(reload(log, s));
      assert.equal(continued.s.hunt.echo, false);
      for (let i = 0; i < 60 && continued.s.phase === 'dive'; i++)
        continued.move(i % 2 ? 1 : -1, 0, 0.2);
      assert.equal(continued.s.phase, 'caught');
    }
  }
});

test('20 种普通牌组都能触发一种组合，牌面顺序和品质不决定组合', () => {
  const log = prepared(),
    ids = Object.keys(L.loans),
    count = {};
  assert.equal(L.combo(L.newLog()), null);
  for (let a = 0; a < 4; a++)
    for (let b = a + 1; b < 5; b++)
      for (let c = b + 1; c < 6; c++) {
        const cards = [ids[a], ids[b], ids[c]].map((id) => ({ id, rank: 0 }));
        log.bundle.cards = cards;
        const g = L.create(log),
          skill = g.s.skill;
        assert.ok(Object.hasOwn(L.combos, skill));
        count[skill] = (count[skill] || 0) + 1;
        if (skill === 'scout') assert.equal(g.s.site.seen, true);
        log.bundle.cards = cards.reverse().map(({ id }) => ({ id, rank: 4 }));
        assert.equal(L.combo(log), skill);
      }
  assert.deepEqual(count, { flare: 4, tide: 4, decoy: 4, scout: 8 });
});

test('首发强击不重复，首箱不减速只减一箱负担，续航后保持', () => {
  const log = prepared();
  log.bundle.cards = ['lamp', 'gun', 'guard'].map((id) => ({ id, rank: 0 }));
  const strong = L.create(log);
  assert.equal(strong.s.power.atk, 2);
  assert.ok(strong.fire());
  assert.equal(strong.s.hunt.beast.mode, 'stun');
  for (let i = 0; i < 8; i++) strong.move(i % 2 ? 1 : -1, 0, 0.5);
  const resumed = L.create(reload(log, strong.s));
  assert.ok(resumed.fire());
  assert.equal(resumed.s.hunt.beast.armor, 2);
  log.bundle.cards = ['fin', 'tank', 'guard'].map((id) => ({ id, rank: 0 }));
  const fast = L.create(log);
  swim(fast, fast.s.hunt.boxes[0]);
  assert.equal(fast.s.hunt.train.length, 1);
  near(fast.speed(), fast.s.power.speed);
  const saved = L.create(reload(log, fast.s));
  swim(saved, saved.s.hunt.boxes[1]);
  assert.equal(saved.s.hunt.train.length, 2);
  near(saved.speed(), saved.s.power.speed / (1 + saved.s.power.drag));
});

test('贝甲片搭配磁吸钩可用一次假饵，读档不重置，第二次需真正抛箱', () => {
  const log = prepared();
  log.bundle.cards = ['net', 'guard', 'tank'].map((id) => ({ id, rank: 0 }));
  const g = L.create(log);
  assert.equal(g.cut(), false);
  swim(g, g.s.hunt.boxes[0]);
  assert.equal(g.value(), 20);
  assert.ok(g.cut());
  assert.equal(g.value(), 20);
  assert.equal(g.s.hunt.bait.fake, true);
  assert.ok(distance(g.s.hunt.train[0], g.s.hunt.bait) > 30);
  const other = L.create(reload(log, g.s));
  assert.deepEqual(other.s.hunt.bait, g.s.hunt.bait);
  assert.equal(other.cut(), false);
  for (let i = 0; i < 10; i++) other.move(i % 2 ? 1 : -1, 0, 0.5);
  assert.ok(other.cut());
  assert.equal(other.value(), 0);
  assert.ok(!other.s.hunt.bait.fake);
});

test('5000 次新档直游灯下第一箱再返港，普通装备也能避开巨兽', () => {
  let seed = 14514;
  const roll = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 5000; i++) {
    const log = L.newLog();
    L.draw(log, roll);
    if (i % 2) for (const card of log.bundle.cards) card.rank = 0;
    const g = L.create(log);
    assert.ok(g.s.seen.includes(0));
    swim(g, g.s.hunt.boxes[0]);
    swim(g, g.s.hunt.exit);
    assert.equal(g.s.phase, 'home', 'seed=' + log.bundle.seed);
    assert.equal(L.settle(log, g.s).income, 20);
  }
});

test('首次开箱给 3 件，后续每潜只给 1 件，打捞图鉴永久涨属性且连拖享贪心倍率', () => {
  const log = L.newLog();
  assert.equal(L.drawCount(log), 3);
  assert.ok(L.draw(log, () => 0.4));
  assert.equal(log.bundle.cards.length, 3);
  assert.equal(log.drafts, 1);
  // 第一潜带回 1 箱黄铜匣
  const g1 = L.create(log);
  const baseO2 = L.stats({ ...log, bundle: null }).oxygen;
  swim(g1, g1.s.hunt.boxes[0]);
  swim(g1, g1.s.hunt.exit);
  const r1 = L.settle(log, g1.s);
  assert.equal(r1.income, 20);
  assert.deepEqual(r1.newRelics, ['plain']);
  // 图鉴激活黄铜匣：永久氧气 +2s
  assert.equal(L.stats(log).oxygen, baseO2 + 2);
  // 第二次开箱只提供 1 件补给箱
  assert.equal(L.drawCount(log), 1);
  assert.ok(L.draw(log, () => 0.4));
  assert.equal(log.bundle.cards.length, 1);
  assert.ok(L.combo(log));
  // 连拖倍率验证
  assert.equal(L.haulMultiplier(1), 1);
  assert.equal(L.haulMultiplier(2), 1.08);
  assert.equal(L.haulMultiplier(3), 1.18);
  assert.equal(L.haulMultiplier(4), 1.3);
  // 旧档无 drafts 字段但已有 clears > 0，迁移后不再重给 3 箱
  const legacy = L.normalize({ coins: 100, clears: 2, trips: 3, levels: { gun: 1 } });
  assert.equal(L.drawCount(legacy), 1);
});

test('巨兽追近会蓄力扑咬，蓄力期间开枪可触发打断暴击多破 1 甲', () => {
  const log = prepared();
  log.bundle.cards = [{ id: 'tank', rank: 0 }];
  const g = L.create(log);
  const { s } = g;
  const b = s.hunt.beast;
  swim(g, s.hunt.boxes[0]);
  // 把巨兽拉近并置为追击状态，推进小段位移触发扑咬蓄力
  b.mode = 'chase';
  s.hunt.alert = 100;
  b.x = s.x + 110;
  b.y = s.y;
  assert.ok(g.move(-1, 0, 0.1));
  assert.ok(b.lunge > 0, '巨兽应进入扑咬蓄力');
  const armorBefore = b.armor;
  assert.ok(g.fire());
  assert.equal(s.fx, 'crit');
  assert.equal(b.lunge, 0);
  assert.equal(armorBefore - b.armor, s.power.atk + 1);
});

test('海底礁石平台可丝滑绕行，巡视电鳗左右巡游且触碰扣氧惊动大鱼', () => {
  const log = prepared();
  log.area = 'vent';
  log.unlocked = 1;
  log.levels.tank = 2;
  const g = L.create(log);
  const { s } = g;
  assert.ok(s.hunt.platforms.length >= 1, '应生成礁石平台');
  assert.ok(s.hunt.patrols.length >= 2, '熔火神庙应生成多条巡视电鳗');
  const eel = s.hunt.patrols.find((e) => e.kind === 'eel');
  assert.ok(eel, '熔火神庙应含巡视电鳗');
  const oldX = eel.x;
  assert.ok(g.move(1, 0, 0.25));
  assert.notEqual(eel.x, oldX, '电鳗应随潜水推进巡游');
  // 先挂 1 箱再模拟撞到电鳗：扣 2.2s 氧气并提升大鱼警觉
  swim(g, s.hunt.boxes[0]);
  s.x = eel.x - 10;
  s.y = eel.y;
  const o2Before = s.o2;
  const alertBefore = s.hunt.alert;
  assert.ok(g.move(1, 0, 0.05));
  assert.ok(o2Before - s.o2 >= 2.1, '撞到电鳗应扣氧');
  assert.ok(s.hunt.alert > alertBefore, '撞到电鳗应惊动大鱼');
  assert.ok(s.pops.length > 0, '触电应产生水下飘字');
});

test('上升暗流提供上浮加速，结算正确刷新最深与单潜纪录', () => {
  const log = prepared();
  const g = L.create(log);
  const { s } = g;
  const curr = s.hunt.currents[0];
  assert.ok(curr, '应生成上升暗流');
  s.hunt.platforms.length = 0;
  for (const b of s.hunt.boxes) b.gone = true;
  // 对比暗流外与暗流内向上游相同时间的位移
  s.x = s.worldW / 2;
  s.y = (curr.y1 + curr.y2) / 2;
  const yOutBefore = s.y;
  g.move(0, -1, 0.2);
  const dyOut = yOutBefore - s.y;

  s.x = curr.x;
  s.y = (curr.y1 + curr.y2) / 2;
  const yInBefore = s.y;
  g.move(0, -1, 0.2);
  const dyIn = yInBefore - s.y;
  assert.ok(dyIn > dyOut * 1.25, '在上升暗流中向上游应明显加速');

  // 结算后刷新最深深度与单潜最高金币
  const g2 = L.create(log);
  swim(g2, g2.s.hunt.boxes[0]);
  swim(g2, g2.s.hunt.exit);
  const rec = L.settle(log, g2.s);
  assert.equal(rec.newHaulRecord, true);
  assert.equal(rec.newDepthRecord, true);
  assert.equal(log.bestHaul, rec.income);
  assert.ok(log.bestDepth > 0);
});

test('船坞悬赏达成自动发赏金并刷新，连拖>=2箱缺氧触发濒死保底1箱', () => {
  const log = prepared();
  log.bounties = ['pacifist', 'haul2'];
  const g = L.create(log);
  swim(g, g.s.hunt.boxes[0]);
  swim(g, g.s.hunt.exit);
  const r = L.settle(log, g.s);
  assert.equal(r.clearedBounties.length, 1);
  assert.equal(r.clearedBounties[0].id, 'pacifist');
  assert.equal(r.bountyBonus, 16);
  assert.equal(r.income, 20 + 16);
  assert.ok(!log.bounties.includes('pacifist'), '完成的悬赏应自动刷新');
  assert.equal(log.bounties.length, 2);

  // 连拖 2 箱非主动放弃缺氧：保底带回第 1 箱
  const log2 = prepared();
  log2.bounties = ['haul3', 'crit1'];
  const g2 = L.create(log2);
  swim(g2, g2.s.hunt.boxes[0]);
  swim(g2, g2.s.hunt.boxes[1]);
  assert.equal(g2.s.hunt.train.length, 2);
  g2.s.phase = 'lost';
  const r2 = L.settle(log2, g2.s);
  assert.equal(r2.salvaged, true);
  assert.equal(r2.items.length, 1);
  assert.equal(r2.income, 20);
});

test('1.0 拖缆功能箱：爆破箱断尾反杀长晕、重宝箱加倍负重、易碎箱受击碎裂降价', () => {
  const log = prepared();
  const g = L.create(log);
  const { s } = g;
  // 爆破箱断尾引爆：大鱼眩晕 5.2s 且触发爆炸波
  const bomb = s.hunt.boxes.find((b) => b.trait === 'bomb');
  assert.ok(bomb, '应生成爆破箱');
  s.hunt.train.push({ ...bomb, gone: true });
  assert.ok(g.cut());
  assert.equal(s.hunt.beast.mode, 'stun');
  assert.equal(s.hunt.delay, 5.2);
  assert.ok(s.blast, '爆破箱应产生爆炸冲击波');

  // 重宝箱负重按 1.8 箱计算，速度比普通单箱更慢
  const g2 = L.create(log);
  g2.s.hunt.train.push({ ...g2.s.hunt.boxes[0], trait: '' });
  const normalSpeed = g2.speed();
  g2.s.hunt.train[0].trait = 'heavy';
  assert.ok(g2.speed() < normalSpeed * 0.9, '重宝箱应比普通箱更沉');

  // 易碎箱撞到巡视电鳗后碎裂降价
  const g3 = L.create(log);
  const eel = g3.s.hunt.patrols[0];
  g3.s.hunt.train.push({ ...g3.s.hunt.boxes[0], trait: 'fragile', value: 100, cracked: false });
  g3.s.x = eel.x - 10;
  g3.s.y = eel.y;
  g3.move(1, 0, 0.05);
  assert.equal(g3.s.hunt.train[0].cracked, true);
  assert.equal(g3.s.hunt.train[0].value, 65);
});

test('1.1 黑市主动道具、重铸骰、涡轮绞盘一键调尾与 2D 辽阔海域', () => {
  const log = prepared();
  log.coins = 600;
  log.clears = 4;
  // 黑市重铸骰：扣费且保留地图种子
  const oldSeed = log.bundle.seed;
  assert.equal(L.rerollCost(log), 55);
  assert.ok(L.reroll(log, () => 0.2));
  assert.equal(log.bundle.seed, oldSeed);
  assert.equal(L.rerollCost(log), 110);
  // 购买涡轮绞盘 + 黑市声纳脉冲
  assert.ok(L.buy(log, 'winch'));
  assert.ok(L.buyGadget(log, 'sonar'));
  const g = L.create(log);
  assert.equal(g.s.worldW, 920);
  assert.equal(g.s.hunt.shards.length, 3);
  assert.ok(g.useGadget());
  assert.equal(g.s.sonarLeft, 6);
  assert.equal(g.s.seen.length, g.s.hunt.boxes.length);
  // 一键调尾轮换尾箱
  g.s.hunt.train.push({ ...g.s.hunt.boxes[0] }, { ...g.s.hunt.boxes[1] });
  const tailBefore = g.s.hunt.train.at(-1).id;
  assert.ok(g.cycle());
  assert.notEqual(g.s.hunt.train.at(-1).id, tailBefore);
  // 中深海双巨兽夹击验证
  log.area = 'vent';
  log.unlocked = 1;
  assert.equal(L.create(log).s.hunt.beasts.length, 2);
});
