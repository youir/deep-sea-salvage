/* 火山和冰海秘宫。只在确认攻击时重排受击的目标，悬停预览不消耗随机数。 */
(function (root) {
  'use strict';

  const cells = Array.from({ length: 16 }, (_, i) => i);
  const lines = cells.map(i => cells.filter(j => (i >> 2) === (j >> 2) || i % 4 === j % 4));
  const directions = ['up', 'right', 'down', 'left'];
  const next = cells.map(i => ({
    up: i >= 4 ? i - 4 : -1,
    right: i % 4 === 3 ? -1 : i + 1,
    down: i < 12 ? i + 4 : -1,
    left: i % 4 === 0 ? -1 : i - 1,
  }));

  // 光束从所点翼尖出发。撞边或折返至已经击中的点立刻终止。
  function trace(tiles, start) {
    const path = [];
    let i = start;
    while (i >= 0 && !path.includes(i)) {
      path.push(i);
      i = next[i][tiles[i]];
    }
    return path;
  }

  function create(seed = 0, stage = 0, config = {}) {
    if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(stage) || stage < 0) {
      throw new RangeError('无效的秘宫种子或层数');
    }
    const biome = config.biome ?? 'vent';
    if (biome !== 'vent' && biome !== 'ice') throw new RangeError('未知的秘宫海域');
    const crab = biome === 'vent';
    const health = Number.isSafeInteger(config.health) ? Math.max(0, config.health) : 3;
    const extra = config.extra === 1 || config.extra === 2 ? config.extra : 0;
    const max = (crab ? 13 : 16) + Math.min(7, Math.floor(stage * 0.75));
    const s = {
      seed, stage, biome, health, tiles: [], max, hp: max, left: 3 + extra,
      phase: 'fight', damage: 0, turns: 0, canPush: false,
      blastReady: config.blast === true, blastKind: null, lastIndex: null,
      lastKind: null, lastHit: 0, removed: [], shuffled: false,
    };
    let rng = seed ^ Math.imul(stage + 1, crab ? 0x9e3779b9 : 0x85ebca6b);
    function random(limit) {
      rng = (rng + 0x6d2b79f5) >>> 0;
      let n = Math.imul(rng ^ (rng >>> 15), rng | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return Math.floor(((n ^ (n >>> 14)) >>> 0) * limit / 4294967296);
    }

    // 七块亮甲。只把命中的甲片挪到原先的空格，上一炮的十字线上留一至两片。
    function armor() {
      const fresh = s.lastIndex === null;
      const tiles = cells.map(i => !fresh && !s.removed.includes(i) ? s.tiles[i] : 'water');
      const empty = fresh ? cells.slice() : cells.filter(i => s.tiles[i] === 'water');
      for (let i = empty.length - 1; i > 0; i--) {
        const j = random(i + 1);
        [empty[i], empty[j]] = [empty[j], empty[i]];
      }
      // 随机顺序枚举有限的空位组合，避免反复碰运气。每个交点都保证有伤害。
      function place(start, count) {
        if (!count) {
          return lines.every((line, i) => {
            let hits = 0;
            for (const j of line) if (tiles[j] === 'plate') hits++;
            return hits > 0 && hits <= (i === s.lastIndex ? 2 : 6);
          });
        }
        for (let p = start; p <= empty.length - count; p++) {
          tiles[empty[p]] = 'plate';
          if (place(p + 1, count - 1)) return true;
          tiles[empty[p]] = 'water';
        }
        return false;
      }
      if (!place(0, fresh ? 7 : s.removed.length)) throw new Error('无法布置亮甲');
      return tiles;
    }

    // 未打中的箭头会留在原位，可以把下一条长路线预留给下一击。
    function wings() {
      const fresh = !s.tiles.length;
      const affected = fresh ? cells : s.removed;
      let fallback = null;
      for (let attempt = 0; attempt < 24; attempt++) {
        const tiles = s.tiles.slice();
        for (const i of affected) {
          const old = directions.indexOf(s.tiles[i]);
          tiles[i] = directions[old < 0 ? random(4) : (old + 1 + random(3)) % 4];
        }
        const longest = Math.max(...cells.map(i => trace(tiles, i).length));
        if (longest < 4 || longest > 9) continue;
        fallback = tiles;
        if (longest >= (fresh ? 6 : 5) && (s.lastIndex === null || trace(tiles, s.lastIndex).length <= 3)) {
          return tiles;
        }
      }
      if (fallback) return fallback;
      // 连续未能生成合适的新路线时，保留未命中的箭头，至少让一支转向。
      if (!fresh) {
        for (const i of affected) {
          for (const dir of directions) {
            if (dir === s.tiles[i]) continue;
            const tiles = s.tiles.slice();
            tiles[i] = dir;
            if (cells.some(j => trace(tiles, j).length >= 4)) return tiles;
          }
        }
        return s.tiles.slice();
      }
      return [
        'right', 'right', 'down', 'left',
        'down', 'left', 'left', 'up',
        'left', 'up', 'right', 'down',
        'up', 'right', 'down', 'left',
      ];
    }

    function group(i) {
      if (!Number.isInteger(i) || i < 0 || i >= 16) return [];
      return crab ? lines[i].filter(j => s.tiles[j] === 'plate') : trace(s.tiles, i);
    }

    function refresh() {
      s.canPush = s.phase === 'warning' && health - s.damage > 1;
      if (s.phase === 'won' || s.phase === 'left') s.blastReady = false;
      if (!s.blastReady) s.blastKind = null;
      else if (crab) s.blastKind = 'plate';
      else if (s.tiles.includes(s.lastKind)) s.blastKind = s.lastKind;
      else {
        const count = kind => s.tiles.filter(t => t === kind).length;
        s.blastKind = directions.reduce((a, b) => count(a) >= count(b) ? a : b);
      }
    }

    function act(move) {
      if (s.phase === 'won' || s.phase === 'left') return false;
      if (move === 'leave') {
        s.phase = 'left';
      } else if (move === 'push') {
        if (!s.canPush) return false;
        s.damage++;
        s.left = 3;
        s.phase = 'fight';
      } else {
        if (move === 'blast') {
          if (!s.blastReady) return false;
          s.blastReady = false;
          s.lastIndex = null;
          s.removed = cells.filter(i => s.tiles[i] === s.blastKind);
        } else {
          if (s.phase !== 'fight' || !Number.isInteger(move) || move < 0 || move >= 16) return false;
          s.lastIndex = move;
          s.removed = group(move);
          s.turns++;
          s.left--;
        }
        s.lastKind = s.tiles[s.removed[0]];
        s.lastHit = s.removed.length;
        s.hp = Math.max(0, s.hp - s.lastHit);
        s.tiles = crab ? armor() : wings();
        s.phase = !s.hp ? 'won' : s.left ? 'fight' : 'warning';
      }
      refresh();
      return true;
    }

    s.tiles = crab ? armor() : wings();
    refresh();
    return { state: s, group, act };
  }

  root.WildGuardian = { create };
  if (typeof module === 'object' && module.exports) module.exports = root.WildGuardian;
})(globalThis);
