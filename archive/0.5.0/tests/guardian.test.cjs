'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('../src/guardian.js');

function clusters(game) {
  const groups = [];
  let seen = 0;
  for (let i = 0; i < 16; i++) {
    if (seen & (1 << i)) continue;
    const group = game.group(i);
    groups.push(group);
    for (const j of group) seen |= 1 << j;
  }
  return groups.sort((a, b) => b.length - a.length);
}

function rejected(game, moves) {
  const before = structuredClone(game.state);
  for (const move of moves) {
    assert.equal(game.act(move), false);
    assert.deepEqual(game.state, before);
  }
}

test('石板按行编号，同类仅正交连通，单枚也能消除', () => {
  assert.equal(globalThis.Guardian.create, create);
  const g = create(0, 8), s = g.state;
  assert.equal(s.tiles.map(t => t[0]).join(''), 'wwmwwsmwwmmsmssw');
  // 3 和 4 虽然编号相邻，却分属两行的两端。
  assert.deepEqual(g.group(3).sort(), [3, 7]);
  assert.deepEqual(g.group(4).sort(), [0, 1, 4, 8]);
  assert.deepEqual(g.group(5), [5]);
  assert.ok(g.act(5));
  assert.deepEqual([s.hp, s.max, s.lastHit, s.left, s.turns], [19, 20, 1, 2, 1]);
  assert.deepEqual(s.removed, [5]);
  assert.equal(s.lastKind, 'sun');
  assert.equal(s.tiles[5], 'wave');
  assert.deepEqual(create(42, 8).group(0), [0], '右下斜角的同类不能计入');
});

test('不合法输入不影响下一手，点击序列可逐步重放', () => {
  const config = { health: 3, extra: 1, blast: true };
  const a = create(42, 8, config), b = create(42, 8, config);
  assert.notDeepEqual(a.state.tiles, create(41, 8, config).state.tiles);
  assert.notDeepEqual(a.state.tiles, create(42, 7, config).state.tiles);
  for (const bad of [-1, 16, 0.5, '1', null, true, {}, NaN, Infinity]) {
    assert.deepEqual(a.group(bad), []);
    rejected(a, [bad]);
  }
  rejected(a, ['push', 'wrong']);
  for (const move of [0, 0, 0, 0, 'push', 'blast', 'leave']) {
    for (let i = 0; i < 16; i++) a.group(i);
    assert.ok(a.act(move));
    assert.ok(b.act(move));
    assert.deepEqual(a.state, b.state);
  }
  assert.equal(a.state.phase, 'left');
  rejected(a, [0, 'push', 'blast', 'leave']);
});

test('行动用完先预警，只有主动追加才扣一点船血，永远保住最后一点', () => {
  const g = create(42, 8, { health: 2, extra: 1 }), s = g.state;
  assert.equal(s.left, 4);
  rejected(g, ['blast', 'push']);
  for (let i = 0; i < 4; i++) assert.ok(g.act(0));
  assert.deepEqual([s.phase, s.damage, s.left, s.canPush], ['warning', 0, 0, true]);
  rejected(g, [1, 'blast']);
  assert.ok(g.act('push'));
  assert.deepEqual([s.phase, s.damage, s.left, s.turns], ['fight', 1, 3, 4]);
  rejected(g, ['push']);
  for (let i = 0; i < 3; i++) assert.ok(g.act(0));
  assert.deepEqual([s.phase, s.damage, s.left, s.canPush], ['warning', 1, 0, false]);
  rejected(g, ['push']);
  assert.ok(g.act('leave'));
  assert.deepEqual([s.phase, s.damage], ['left', 1]);
  const early = create(1, 0);
  assert.ok(early.act('leave'));
  assert.equal(early.state.damage, 0);
});

test('主动技能免费且限一次，优先上一击同类，开场或断色时改选最多的一种', () => {
  for (const [seed, moves, target] of [[0, [], 'wave'], [0, [5], 'sun'], [15, [4, 1], 'sun']]) {
    const g = create(seed, 8, { blast: true }), s = g.state;
    for (const move of moves) assert.ok(g.act(move));
    if (seed === 15) assert.ok(!s.tiles.includes(s.lastKind));
    assert.equal(s.blastKind, target);
    const expected = s.tiles.flatMap((kind, i) => kind === target ? [i] : []);
    const before = s.hp;
    assert.ok(g.act('blast'));
    assert.deepEqual(s.removed, expected);
    assert.deepEqual([s.hp, s.lastHit], [Math.max(0, before - expected.length), expected.length]);
    assert.deepEqual([s.left, s.turns, s.damage, s.blastReady], [3 - moves.length, moves.length, 0, false]);
    rejected(g, ['blast']);
  }
});

test('仅剩一血且行动耗尽，仍可用保留的技能反胜，无需扣血', () => {
  const g = create(1, 8, { health: 1, blast: true }), s = g.state;
  for (const move of [0, 5, 0]) assert.ok(g.act(move));
  assert.equal(s.phase, 'warning');
  rejected(g, ['push', 0]);
  assert.ok(g.act('blast'));
  assert.deepEqual([s.phase, s.hp, s.turns, s.left, s.damage], ['won', 0, 3, 0, 0]);
  rejected(g, ['push', 0, 'leave', 'blast']);
});

test('补齐后总有三连，普通下落不跨列、不颠倒，死局可自动重排', () => {
  const special = create(2529, 8);
  for (const move of [5, 4, 0]) assert.ok(special.act(move));
  assert.ok(special.state.shuffled && clusters(special)[0].length >= 3);
  for (let seed = 0; seed < 500; seed++) {
    const g = create(seed, seed % 12, { blast: true }), s = g.state;
    const start = clusters(g);
    assert.ok(start[0].length >= 4 && start[1].length >= 3);
    for (let i = 0; i < 6 && s.phase !== 'won'; i++) {
      if (s.phase === 'warning') assert.ok(g.act('push'));
      const old = s.tiles.slice();
      assert.ok(g.act(i === seed % 6 ? 'blast' : (seed + i * 7) % 16));
      assert.equal(s.tiles.length, 16);
      assert.ok(s.tiles.every(k => ['sun', 'moon', 'wave'].includes(k)));
      assert.ok(clusters(g)[0].length >= 3);
      if (s.shuffled) continue;
      for (let col = 0; col < 4; col++) {
        const rest = old.filter((_, j) => j % 4 === col && !s.removed.includes(j));
        const after = s.tiles.filter((_, j) => j % 4 === col);
        assert.deepEqual(after.slice(4 - rest.length), rest);
      }
    }
  }
});

test('不带技能时，选大组明显优于随机和连点左上，后期以三至五步为主', () => {
  let rng = 74539;
  function solve(seed, stage, policy) {
    const g = create(seed, stage, { health: 10 });
    while (g.state.phase !== 'won') {
      if (g.state.phase === 'warning') assert.ok(g.act('push'));
      let i = 0;
      if (policy === 'large') i = clusters(g)[0][0];
      if (policy === 'random') {
        rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
        i = rng >>> 28;
      }
      assert.ok(g.act(i));
    }
    return g.state.turns;
  }
  let large = 0, random = 0, corner = 0, late = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    large += solve(seed, 0, 'large') <= 3;
    random += solve(seed, 0, 'random') <= 3;
    corner += solve(seed, 0, 'corner') <= 3;
    const turns = solve(seed, 8, 'large');
    late += turns >= 3 && turns <= 5;
  }
  assert.ok(large > 850 && random < 500 && corner < 250);
  assert.ok(late > 850);
});
