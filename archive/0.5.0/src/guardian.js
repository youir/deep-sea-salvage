/* 秘宫石板。随机数只在发牌和补牌时推进，预览、无效操作、等待都不影响回放。 */
(function (root) {
  'use strict';

  const runes = ['sun', 'moon', 'wave'];
  const neighbors = Array.from({ length: 16 }, (_, i) => [
    ...(i >= 4 ? [i - 4] : []),
    ...(i < 12 ? [i + 4] : []),
    ...(i % 4 ? [i - 1] : []),
    ...(i % 4 < 3 ? [i + 1] : []),
  ]);
  const valid = i => Number.isInteger(i) && i >= 0 && i < 16;

  function connected(tiles, index) {
    if (!valid(index)) return [];
    const cells = [index];
    let seen = 1 << index;
    for (let i = 0; i < cells.length; i++) {
      for (const n of neighbors[cells[i]]) {
        if (!(seen & (1 << n)) && tiles[n] === tiles[index]) {
          seen |= 1 << n;
          cells.push(n);
        }
      }
    }
    return cells;
  }

  function playable(tiles, opening) {
    let seen = 0, choices = 0, largest = 0;
    for (let i = 0; i < tiles.length; i++) {
      if (seen & (1 << i)) continue;
      const group = connected(tiles, i);
      if (group.length >= 3) {
        if (!opening) return true;
        choices++;
        largest = Math.max(largest, group.length);
      }
      for (const j of group) seen |= 1 << j;
    }
    // 开局能比较至少两组，避开一眼就能点掉大半棋盘的局面。
    return choices >= 2 && largest >= 4 && largest <= 7 && runes.every(kind => tiles.includes(kind));
  }

  function mostCommon(tiles) {
    const counts = { sun: 0, moon: 0, wave: 0 };
    for (const kind of tiles) counts[kind]++;
    return runes.reduce((a, b) => counts[a] >= counts[b] ? a : b);
  }

  function create(seed = 0, stage = 0, config = {}) {
    if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(stage) || stage < 0) {
      throw new RangeError('无效的秘宫种子或层数');
    }
    const max = Math.min(20, 12 + stage);
    const health = Number.isSafeInteger(config.health) ? Math.max(0, config.health) : 3;
    const s = {
      seed, stage, health, tiles: [], hp: max, max, left: config.extra === 1 ? 4 : 3,
      phase: 'fight', damage: 0, turns: 0, canPush: false,
      blastReady: config.blast === true, blastKind: null,
      lastKind: null, lastHit: 0, removed: [], shuffled: false,
    };
    let rng = seed ^ Math.imul(stage + 1, 0x85ebca6b);
    function draw() {
      rng = (rng + 0x6d2b79f5) >>> 0;
      let n = Math.imul(rng ^ (rng >>> 15), rng | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return runes[Math.floor(((n ^ (n >>> 14)) >>> 0) * 3 / 4294967296)];
    }

    // 每列从底部向上收拢，只重抽空位，不改变未消除符文的相对次序。
    function fill(opening) {
      const tiles = s.tiles.slice(), holes = [];
      for (let col = 0; col < 4; col++) {
        let to = 12 + col;
        if (!opening) {
          for (let i = to; i >= 0; i -= 4) {
            if (s.removed.includes(i)) continue;
            tiles[to] = tiles[i];
            to -= 4;
          }
        }
        for (; to >= 0; to -= 4) holes.push(to);
      }
      s.tiles = tiles;
      s.shuffled = false;
      for (let attempt = 0; attempt < (opening ? 48 : 6); attempt++) {
        for (const i of holes) tiles[i] = draw();
        if (playable(tiles, opening)) return;
      }
      // 单消可能留下无法仅靠补牌凑三连的局面。保留总数，交换至中间的 L 形。
      const kind = mostCommon(tiles), targets = [5, 6, 9];
      for (const i of targets) {
        if (tiles[i] === kind) continue;
        const j = tiles.findIndex((value, k) => value === kind && !targets.includes(k));
        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
      }
      s.shuffled = true;
    }

    function refresh() {
      s.canPush = s.phase === 'warning' && health - s.damage > 1;
      if (s.phase === 'won' || s.phase === 'left') s.blastReady = false;
      s.blastKind = s.blastReady ? (s.tiles.includes(s.lastKind) ? s.lastKind : mostCommon(s.tiles)) : null;
    }
    function group(index) {
      return connected(s.tiles, index);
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
          s.removed = s.tiles.flatMap((kind, i) => kind === s.blastKind ? [i] : []);
        } else {
          if (s.phase !== 'fight' || !valid(move)) return false;
          s.removed = group(move);
          s.turns++;
          s.left--;
        }
        s.lastKind = s.tiles[s.removed[0]];
        s.lastHit = s.removed.length;
        s.hp = Math.max(0, s.hp - s.lastHit);
        fill(false);
        s.phase = !s.hp ? 'won' : s.left ? 'fight' : 'warning';
      }
      refresh();
      return true;
    }

    fill(true);
    refresh();
    return { state: s, group, act };
  }

  root.Guardian = { create };
  if (typeof module === 'object' && module.exports) module.exports = root.Guardian;
})(globalThis);
