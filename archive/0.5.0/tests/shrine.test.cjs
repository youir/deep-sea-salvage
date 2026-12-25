'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/reef-log.js'),
  D = require('../src/depths.js'),
  S = require('../src/shrine.js'),
  P = require('../src/dive-plan.js');

function create(fields = {}, state = {}) {
  const log = L.normalize({ cleared: 3, stage: 0, seed: 678, expedition: true, roll: 0.27, ...fields });
  const room = D.room(log.stage, log.roll, log.perk, log.chain, log.seed, log.cursed);
  const s = {
    phase: 'won',
    stage: log.stage,
    index: log.stage % 5,
    signal: true,
    bestCombo: 7,
    damage: 0,
    star: true,
    eel: { alive: false },
    ...state,
  };
  return { log, s, room };
}
function press(g, low = false) {
  const sizes = g.state.tiles.map((_, i) => g.group(i).length);
  const target = low ? Math.min(...sizes) : Math.max(...sizes);
  assert.ok(g.act(sizes.indexOf(target)));
}
function win(g) {
  for (let t = 0; t < 18 && g.state.phase !== 'won'; t++) {
    if (g.state.phase === 'warning') assert.ok(g.act('push'));
    else press(g);
  }
  assert.equal(g.state.phase, 'won');
}
test('首层固定可进，之后需要信号或裂隙，未开门不能挑战', () => {
  for (const stage of [0, 1, 2]) {
    const { log, s, room } = create({ stage }, { signal: false });
    assert.equal(Boolean(S.enter(log, { ...s, phase: 'aim' }, room)), false);
    assert.equal(Boolean(S.enter(log, s, room)), stage === 0);
    if (stage) {
      log.rift = true;
      assert.ok(S.enter(log, s, room));
    }
  }
});
test('秘宫不能用伪造结算取印，上一版无秘宫记录可继续', () => {
  const { log, s, room } = create();
  assert.equal(S.restore(log, s, room), null);
  log.shrine = ['bind', 1, 'push'];
  const g = S.restore(log, s, room);
  assert.deepEqual(log.shrine, []);
  assert.equal(g.outcome.claimed, false);
  assert.equal(g.act('take'), false);
  assert.equal(g.act('blast'), false);
  assert.ok(g.act('leave'));
  assert.equal(S.enter(log, s, room), null);
  assert.equal(g.act('push'), false);
  assert.ok(!D.aboard(log, s, room).includes('sun'));
});
test('秘宫续战消耗不被维修或护盾抵消，刷新时只扣一次', () => {
  const { log, s } = create(
    { stage: 2, damage: 1, chain: 1, boons: ['ward'] },
    { damage: 1, damageAtSignal: 0 },
  );
  const room = { ...D.room(2, 0.1), event: 'repair' };
  const g = S.enter(log, s, room);
  assert.equal(g.state.health, 3);
  for (let i = 0; i < 3; i++) press(g, true);
  assert.ok(g.act('push'));
  assert.equal(D.damage(log, s, room), 1);
  const restored = L.normalize(JSON.parse(JSON.stringify(log)));
  const board = S.restore(restored, s, room);
  assert.deepEqual(board.state, g.state);
  assert.equal(D.damage(restored, s, room), 1);
  assert.ok(board.act('leave'));
  assert.ok(D.descend(restored, s, room, 0.3, 77));
  assert.equal(restored.damage, 1);
  assert.equal(restored.shrine, null);
});
test('三印与黑潮珠只对已入库收藏生效。随船携带不提前开能力', () => {
  const { log, s, room } = create({ stage: 2, chain: 1, hold: ['sun', 'orb', 'moon'] });
  const g = S.enter(log, s, room);
  assert.equal(g.state.left, 3);
  assert.equal(g.state.blastReady, false);
  win(g);
  assert.ok(g.act('take'));
  assert.equal(g.act('bind'), false);
  const result = D.bank(log, s, room, 0.23, 2);
  assert.ok(result.keep.includes('wave'));
  assert.equal(D.countSeals(log), 3);
  const next = create(log);
  const chamber = S.enter(next.log, next.s, next.room);
  assert.equal(chamber.state.left, 4);
  assert.equal(chamber.state.blastReady, true);
  assert.ok(chamber.act('blast'));
  assert.equal(chamber.state.left, 4);
  assert.ok(!chamber.act('blast'));
  const unlit = create(log, { star: false });
  assert.equal(S.enter(unlit.log, unlit.s, unlit.room).state.blastReady, false);
});
test('绑定只影响下一层，电鳗未退或提前返港没有黑潮珠，重复净化珠折三件', () => {
  const { log, s, room } = create({ collection: ['orb'], stage: 0 }, { signal: false });
  const g = S.enter(log, s, room);
  win(g);
  assert.ok(g.act('bind'));
  const before = D.aboard(log, s, room);
  assert.ok(!before.includes('orb'));
  const route = P.choices(log, 3, true)[0];
  assert.ok(D.descend(log, s, room, route.roll, route.seed, route.boon));
  assert.equal(log.cursed, true);
  const next = create(log, { signal: false });
  assert.equal(next.room.danger, route.danger);
  assert.equal(next.room.danger, 2);
  assert.equal(D.aboard(log, { ...next.s, phase: 'aim' }, next.room).includes('orb'), false);
  assert.equal(D.aboard(log, { ...next.s, eel: { alive: true } }, next.room).includes('orb'), false);
  const result = D.bank(next.log, next.s, next.room, 0.42, 420);
  assert.equal(result.keep.at(-1), 'orb');
  assert.equal(result.parts, 3);
  assert.equal(next.log.cursed, false);
});
test('入舱后继续下潜也可能遗失守印，唤潮每趟只一次且返港重置', () => {
  const { log, s, room } = create({ stage: 1, hold: ['bell', 'jade'], chain: 1 }, { tideUsed: true });
  const g = S.enter(log, s, room);
  win(g);
  assert.ok(g.act('take'));
  assert.ok(D.descend(log, s, room, 0.3, 42));
  assert.ok(L.normalize(log).tideSpent);
  const out = D.bank(log, { phase: 'aim', damage: 4, stage: 2 }, D.room(2, 0.3), 0.2, 24);
  assert.ok(out.forced);
  assert.deepEqual(out.keep, ['bell']);
  assert.equal(log.collection.includes('moon'), false);
  assert.equal(log.tideSpent, false);
});
