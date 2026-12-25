// 沉箱夹层只接收本层种子和入场护罩，与船体、原宝箱和仓库完全分开。
(function (root) {
  'use strict';
  const items = ['shell', 'compass', 'jade', 'lamp'];
  const eyeChance = 0.35;

  function create(seed = 0, stage = 0, shield = false) {
    if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(stage) || stage < 0) {
      throw new RangeError('夹层种子或海层无效');
    }
    let value = (seed ^ Math.imul(stage + 1, 0x85ebca6b)) >>> 0;
    function draw() {
      value = (value + 0x6d2b79f5) >>> 0;
      let n = Math.imul(value ^ (value >>> 15), value | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    }
    const state = {
      phase: 'dig', loot: [], cells: Array(9).fill(null), mines: [],
      shield: !!shield, blocked: false, last: -1,
    };

    function act(cmd) {
      if (state.phase === 'done') return false;
      if (cmd === 'pack') {
        state.phase = 'done';
        return true;
      }
      if (state.phase !== 'dig' || !Number.isInteger(cmd) || cmd < 0 || cmd > 8 || state.cells[cmd]) return false;
      // 首挖时才布雷，排除已选格。抵雷、无效操作与暂停均不影响抽取序列。
      if (!state.mines.length) {
        const pool = state.cells.map((_, i) => i).filter(i => i !== cmd);
        for (let i = 0; i < 2; i++) state.mines.push(pool.splice(Math.floor(draw() * pool.length), 1)[0]);
      }
      state.last = cmd;
      if (state.mines.includes(cmd)) {
        state.cells[cmd] = { mine: true, around: null, item: null, blocked: state.shield };
        if (state.shield) {
          state.shield = false;
          state.blocked = true;
        } else {
          state.loot.length = 0;
          state.phase = 'bust';
        }
        return true;
      }
      // 数字始终指原本的八邻域，包括已被护罩挡下的雷，方便对照排除。
      const around = state.mines.filter(i => Math.abs(i % 3 - cmd % 3) <= 1 &&
        Math.abs(Math.floor(i / 3) - Math.floor(cmd / 3)) <= 1).length;
      const item = state.loot.length === 3 && draw() < eyeChance ? 'eye' : items[Math.floor(draw() * items.length)];
      state.cells[cmd] = { mine: false, around, item, blocked: false };
      state.loot.push(item);
      if (state.loot.length === 4) state.phase = 'full';
      return true;
    }
    return { state, act };
  }
  root.Locker = { create, eyeChance };
  if (typeof module === 'object' && module.exports) module.exports = root.Locker;
})(globalThis);
