// 只读写当前游戏的单个本地键。存储被禁用时，仍能在本页继续玩。
(function (root) {
  'use strict';

  const KEY = 'deepsea.salvage.v1';
  const COUNT = 5;
  let memory = normalize(null);
  let pending = false;

  function normalize(value) {
    const best = Array(COUNT).fill(0);
    const source = value && typeof value === 'object' ? value : {};
    // 只保留连续通关的前缀，避免缺失或损坏的记录意外解锁后面的关卡。
    let completed = 0;
    if (Array.isArray(source.best)) {
      while (completed < COUNT) {
        const hooks = source.best[completed];
        if (!Number.isSafeInteger(hooks) || hooks <= 0) break;
        best[completed++] = hooks;
      }
    }
    const index = Number.isSafeInteger(source.index) ? source.index : 0;
    // 装备从原主线成绩推导，旧存档无须重新通关。支线有独立的连续记录。
    const rescue = [0, 0, 0];
    if (best[3] && Array.isArray(source.rescue)) {
      for (let i = 0; i < rescue.length; i++) {
        const n = source.rescue[i];
        if (!Number.isSafeInteger(n) || n < 2) break;
        rescue[i] = n;
      }
    }
    const echoes = best.map((score, i) => {
      const rank = source.echoes?.[i];
      return score && (rank === 1 || rank === 2) ? rank : 0;
    });
    return {
      index: Math.max(0, Math.min(index, completed, COUNT - 1)),
      best,
      echoes,
      rescue,
      escapeBest: best[0] && Number.isSafeInteger(source.escapeBest) && source.escapeBest > 0 ? source.escapeBest : 0,
      slow: source.slow === true,
      theme: (source.theme === 1 && echoes.some(Boolean)) || (source.theme === 2 && rescue[2]) ? source.theme : 0,
      sound: typeof source.sound === 'boolean' ? source.sound : true,
      // 深渊连胜独立于五关的最低钩数，旧存档默认从零开始。
      record: Number.isSafeInteger(source.record) && source.record > 0 ? source.record : 0
    };
  }

  // 两个参数都已校验。沿用当前选关和声音设置，只合并更好的成绩。
  function merge(current, other) {
    for (let i = 0; i < COUNT; i++) {
      const score = other.best[i];
      if (score && (!current.best[i] || score < current.best[i])) current.best[i] = score;
      current.echoes[i] = Math.max(current.echoes[i], other.echoes[i]);
    }
    other.rescue.forEach((n, i) => {
      if (n && (!current.rescue[i] || n < current.rescue[i])) current.rescue[i] = n;
    });
    current.escapeBest = Math.max(current.escapeBest, other.escapeBest);
    current.record = Math.max(current.record, other.record);
    return current;
  }

  function readStored() {
    // 访问存储异常由调用方处理，损坏的 JSON 则允许下一次写入修复。
    const raw = root.localStorage.getItem(KEY);
    try {
      return normalize(JSON.parse(raw));
    } catch {
      return normalize(null);
    }
  }

  function load() {
    try {
      const stored = readStored();
      memory = pending ? merge(memory, stored) : stored;
    } catch {
      // 浏览器可以在访问 localStorage 属性时直接抛出异常。
    }
    return normalize(memory);
  }

  function write(progress) {
    if (!progress || !Array.isArray(progress.best)) return false;
    memory = merge(normalize(progress), memory);
    pending = true;
    try {
      // 每次都重新读取，防止较早打开的页面覆盖另一页刚完成的关卡。
      const data = JSON.stringify(merge(memory, readStored()));
      root.localStorage.setItem(KEY, data);
      // 部分内嵌浏览器会静默忽略写入。
      if (root.localStorage.getItem(KEY) !== data) return false;
      pending = false;
      return true;
    } catch {
      return false;
    }
  }

  root.DiveSave = { load, write };
  if (typeof module === 'object' && module.exports) module.exports = root.DiveSave;
})(globalThis);
