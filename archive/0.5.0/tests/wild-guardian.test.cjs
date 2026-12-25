'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('../src/wild-guardian.js');

const biomes = ['vent', 'ice'];
const cells = Array.from({ length: 16 }, (_, i) => i);
function score(g, best = true) {
  const sizes = cells.map(i => g.group(i).length);
  return sizes.indexOf(best ? Math.max(...sizes) : Math.min(...sizes));
}
function reject(g, moves) {
  const before = structuredClone(g.state);
  for (const move of moves) {
    assert.equal(g.act(move), false);
    assert.deepEqual(g.state, before);
  }
}

test('熔甲蟹可点空格发射十字炮，交点只计一次，未命中甲片不移动', () => {
  const g = create(1, 8, { biome: 'vent' });
  assert.equal(g.state.tiles[13], 'water');
  assert.deepEqual(g.group(13), [1, 5, 12, 14, 15]);
  assert.equal(g.state.tiles[1], 'plate');
  assert.deepEqual(g.group(1), [1, 2, 5]);
  for (let seed = 0; seed < 100; seed++) {
    for (const i of cells) {
      const game = create(seed, seed % 11, { biome: 'vent' }), s = game.state;
      const old = s.tiles.slice();
      const hits = cells.filter(j => old[j] === 'plate' && (i % 4 === j % 4 || (i >> 2) === (j >> 2)));
      assert.deepEqual(game.group(i), hits);
      assert.ok(game.act(i));
      assert.deepEqual(s.removed, hits);
      assert.equal(s.lastHit, hits.length);
      assert.equal(s.tiles.filter(v => v === 'plate').length, 7);
      assert.ok(game.group(i).length <= 2);
      for (const j of cells) {
        if (old[j] === 'plate') assert.equal(s.tiles[j], hits.includes(j) ? 'water' : 'plate');
        assert.ok(game.group(j).length >= 1 && game.group(j).length <= 6);
      }
    }
  }
});

test('冰翼鳐顺箭追击，到边或成环就停。未击中的箭头保留，长路线可留给下一步', () => {
  const g = create(1, 8, { biome: 'ice' });
  assert.deepEqual(g.group(3), [3]);
  assert.deepEqual(g.group(0), [0, 1]);
  assert.deepEqual(g.group(2), [2, 6, 10, 9, 8, 12, 13]);
  const offsets = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
  for (let seed = 0; seed < 100; seed++) {
    for (const i of cells) {
      const game = create(seed, seed % 11, { biome: 'ice' }), s = game.state;
      let x = i % 4, y = i >> 2;
      const hits = [], old = s.tiles.slice();
      while (x >= 0 && x < 4 && y >= 0 && y < 4 && !hits.includes(y * 4 + x)) {
        const j = y * 4 + x;
        hits.push(j);
        const [dx, dy] = offsets[old[j]];
        x += dx;
        y += dy;
      }
      assert.deepEqual(game.group(i), hits);
      assert.ok(game.act(i));
      assert.deepEqual(s.removed, hits);
      assert.equal(s.lastKind, old[i]);
      for (const j of cells) if (!hits.includes(j)) assert.equal(s.tiles[j], old[j]);
      assert.ok(game.group(score(game)).length >= 4);
    }
  }
});

test('种子和有效指令足以重放，预览、非法指令与其它实例不影响随机序列', () => {
  assert.equal(globalThis.WildGuardian.create, create);
  assert.throws(() => create(3, 0, { biome: 'invalid' }), RangeError);
  assert.throws(() => create(0, -1), RangeError);
  assert.throws(() => create(NaN, 0), RangeError);
  for (const biome of biomes) {
    const args = [-27, 10, { biome, blast: true, health: 3, extra: 2 }];
    const a = create(...args), b = create(...args);
    assert.deepEqual(a.state, b.state);
    assert.notDeepEqual(a.state.tiles, create(12, 10, { biome }).state.tiles);
    const bad = [-1, 16, '5', null, false, 1.5, NaN, Infinity, [], {}];
    for (const i of bad) assert.deepEqual(a.group(i), []);
    reject(a, [...bad, 'push', 'wrong']);
    for (const move of [1, 2, 2, 'blast', 4, 'leave']) {
      for (const i of cells) a.group(i);
      assert.ok(a.act(move));
      assert.ok(b.act(move));
      assert.deepEqual(a.state, b.state);
    }
    reject(a, ['blast', 'leave', 'push', 4]);
  }
});

test('区域机关和两枚印最多加两步，续战固定加三步，不能消耗最后一血', () => {
  for (const biome of biomes) {
    for (const extra of [0, 1, 2]) {
      const g = create(5, 12, { biome, health: 2, extra }), s = g.state;
      assert.equal(s.left, 3 + extra);
      reject(g, ['push', 'blast']);
      while (s.left > 0) assert.ok(g.act(score(g, false)));
      assert.deepEqual([s.phase, s.damage, s.canPush], ['warning', 0, true]);
      reject(g, [3]);
      assert.ok(g.act('push'));
      assert.deepEqual([s.left, s.damage, s.turns], [3, 1, 3 + extra]);
      while (s.left > 0) assert.ok(g.act(score(g, false)));
      assert.deepEqual([s.phase, s.damage, s.canPush], ['warning', 1, false]);
      reject(g, ['push', 3]);
      assert.ok(g.act('leave'));
      assert.deepEqual([s.phase, s.damage], ['left', 1]);
    }
  }
});

test('碎印在预警时也可使用，清全部亮甲或同向翼点，一次免费且不占步数', () => {
  for (const biome of biomes) {
    for (const late of [false, true]) {
      const g = create(1, 8, { biome, blast: true, health: 1 }), s = g.state;
      if (late) for (let i = 0; i < 3; i++) assert.ok(g.act(score(g, false)));
      const target = s.blastKind, expected = cells.filter(i => s.tiles[i] === target);
      if (biome === 'vent') assert.equal(expected.length, 7);
      else if (s.tiles.includes(s.lastKind)) assert.equal(target, s.lastKind);
      else assert.ok(s.tiles.every(t => s.tiles.filter(x => x === t).length <= expected.length));
      const before = s.hp;
      assert.ok(g.act('blast'));
      assert.deepEqual(s.removed, expected);
      assert.deepEqual([s.left, s.turns, s.damage], [late ? 0 : 3, late ? 3 : 0, 0]);
      assert.equal(s.hp, before - expected.length);
      assert.equal(s.blastReady, false);
      reject(g, ['blast']);
    }
  }
});

test('初遇首领选准落点大多三步可胜，盲点不稳，后期仍可在五步内完成', () => {
  let rng = 385270;
  for (const biome of biomes) {
    let good = 0, random = 0, corner = 0, deep = 0;
    function solve(seed, stage, strategy) {
      const g = create(seed, stage, { biome, health: 5 }), s = g.state;
      while (s.turns < 6 && s.phase !== 'won') {
        if (s.phase === 'warning') assert.ok(g.act('push'));
        let i = 0;
        if (strategy === 'max') i = score(g);
        if (strategy === 'random') {
          rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
          i = rng >>> 28;
        }
        const hits = g.group(i), hp = s.hp;
        assert.ok(g.act(i));
        assert.deepEqual(s.removed, hits);
        assert.equal(s.hp, Math.max(0, hp - hits.length));
      }
      if (s.phase === 'won') {
        assert.equal(s.hp, 0);
        assert.equal(g.act('leave'), false);
        return s.turns;
      }
      return Infinity;
    }
    const first = biome === 'vent' ? 1 : 2;
    for (let seed = 1; seed <= 500; seed++) {
      good += solve(seed, first, 'max') <= 3;
      random += solve(seed, first, 'random') <= 3;
      corner += solve(seed, first, 'corner') <= 3;
      const turns = solve(seed, 12, 'max');
      deep += turns >= 3 && turns <= 5;
    }
    assert.ok(good > 320 && random < 100 && corner < 25);
    assert.ok(deep > 450);
  }
});
