/* 救援和经典模式的计分含义不同。只从旧档读装备和初始偏好，独立保存救援进度。 */
(function (root) {
  'use strict';
  const KEY = 'deepsea.reef.v1';
  const equipment = { wake: 'jade', blast: 'shell', magnet: 'compass', lamp: 'lamp', eye: 'eye' };
  const abilities = ['nova', 'charge', 'ward', 'fortune'];
  const items = ['claw', 'bell', 'compass', 'shell', 'jade', 'lamp', 'eye', 'sun', 'moon', 'wave', 'orb'];
  const valid = (list) => (Array.isArray(list) ? list.filter((id) => items.includes(id)) : []);
  const number = (v, limit = 1e6) => (Number.isSafeInteger(v) && v >= 0 && v <= limit ? v : 0);
  function normalize(src, classic) {
    const v = src || {};
    const cleared = number(v.cleared);
    const stage = Math.min(cleared, number(v.stage));
    const hullLevel = number(v.hullLevel, 2);
    const bestChain = number(v.bestChain);
    const boons = Array.isArray(v.boons) ? v.boons.filter((id) => abilities.includes(id)) : [];
    // 只有没有本地航迹的新玩家才立即启用随机事件。旧种子仍用于复原原来的地图。
    const expedition = src == null || v.expedition === true;
    const seed = src == null ? 1 + Math.floor(Math.random() * 0x7fffffff) : number(v.seed, 0x7fffffff);
    const records = Array.from({ length: 5 }, (_, i) => {
      const r = (i < cleared && v.records?.[i]) || {};
      return { combo: number(r.combo, 500), chest: r.chest === true, star: r.star === true };
    });
    const theme = number(v.theme ?? classic?.theme, 2);
    // 保留整层所有有效操作及完整货舱。若浏览器配额已满，写入返回失败，不能用截断数据覆盖旧档。
    const moves = [];
    for (const m of Array.isArray(v.moves) ? v.moves : []) {
      if (
        !Array.isArray(m) ||
        !['dash', 'claw', 'pulse', 'friend', 'tide', 'sail', 'search', 'open', 'ping', 'dig', 'pack'].includes(m[0]) ||
        !Number.isFinite(m[1]) ||
        !Number.isFinite(m[2]) ||
        Math.abs(m[1]) > 5000 ||
        Math.abs(m[2]) > 5000
      )
        break;
      moves.push([m[0], m[1], m[2]]);
    }
    // 秘宫只持久化指令。战果、伤害和奖品由守卫引擎重放验证，旧档默认尚未进入。
    const shrine = Array.isArray(v.shrine) ? [] : null;
    if (shrine)
      for (const cmd of v.shrine.slice(0, 32)) {
        if (
          !(Number.isInteger(cmd) && cmd >= 0 && cmd < 16) &&
          !['push', 'leave', 'blast', 'take', 'bind'].includes(cmd)
        )
          break;
        shrine.push(cmd);
        if (['leave', 'take', 'bind'].includes(cmd)) break;
      }
    // 原航次即使撤回至零步再刷新，也应继续按同一版本回放。
    const sailing = moves.length || shrine || v.chain || v.damage || valid(v.hold).length;
    const biome = ['shoal','vent','ice','legacy'].includes(v.biome)
      ? v.biome : sailing ? 'legacy' : '';
    return {
      biome,
      controls: v.controls==='arcade'?'arcade':'helm',
      shrine,
      cursed: stage > 0 && v.chain > 0 && v.cursed === true,
      tideSpent: stage > 0 && v.chain > 0 && v.tideSpent === true,
      collection: [...new Set(valid(v.collection))],
      hold: valid(v.hold),
      chain: Math.min(stage, number(v.chain)),
      bestChain,
      livery: bestChain >= 3 && v.livery === true,
      scanned: hullLevel >= 1 && v.scanned === true,
      hullLevel,
      clawLevel: number(v.clawLevel, 2),
      parts: number(v.parts, Number.MAX_SAFE_INTEGER),
      boons: [...new Set(boons)].slice(-2),
      rift: v.rift === true,
      expedition,
      damage: number(v.damage, 2 + hullLevel),
      roll: typeof v.roll === 'number' && v.roll >= 0 && v.roll < 1 ? v.roll : Math.random(),
      cleared,
      stage,
      records,
      moves,
      seed,
      gear: Math.min(5, Math.max(classic?.best?.filter(Boolean).length || 0, number(v.gear, 5))),
      perk: valid(v.collection).includes(equipment[v.perk]) ? v.perk : '',
      sound: typeof v.sound === 'boolean' ? v.sound : classic?.sound !== false,
      theme,
      bestCombo: number(v.bestCombo, 500),
    };
  }
  // 只合并本页上次同步后的变动。永久改装投入计入总额，声呐消耗则直接减少总额。
  const baseline = new WeakMap();
  const spent = (log) => [0, 2, 10][log.hullLevel] + [0, 2, 10][log.clawLevel];
  const funds = (log) => log.parts + spent(log);
  const snapshot = (log) => ({ funds: funds(log), scanned: log.scanned, livery: log.livery });
  function load(classic) {
    let log;
    try {
      log = normalize(JSON.parse(root.localStorage.getItem(KEY)), classic);
    } catch {
      log = normalize(null, classic);
    }
    baseline.set(log, snapshot(log));
    return log;
  }
  function balance(log, stored) {
    const previous = baseline.get(log);
    const sameRoom = log.stage === stored.stage && log.seed === stored.seed && log.roll === stored.roll && log.biome === stored.biome;
    const purchase = log.scanned && previous?.scanned === false;
    const sharedScan = sameRoom && stored.scanned;
    // 同一层另一个窗口已鉴宝时，共享结果，不能再扣一次或被旧页面覆盖。
    const change = previous ? funds(log) - previous.funds : Math.max(0, funds(log) - funds(stored));
    let total = funds(stored) + change + (sharedScan && purchase ? 2 : 0);
    let scanned = log.scanned || sharedScan;
    if (purchase && !sharedScan && total < spent(stored)) {
      // 本页看到的可用余额已被别处花掉。
      total += 2;
      scanned = false;
    }
    const levels = {
      hullLevel: Math.max(stored.hullLevel, log.hullLevel),
      clawLevel: Math.max(stored.clawLevel, log.clawLevel),
    };
    // 两页曾同时打算花同一批零件时，保留先写入的升级，不能把余额写成负数。
    if (spent(levels) > total) {
      levels.hullLevel = stored.hullLevel;
      levels.clawLevel = stored.clawLevel;
    }
    return { ...levels, parts: total - spent(levels), scanned };
  }
  function write(log) {
    try {
      const stored = load();
      // 旧窗口也可以保存当前航线，但不得抹掉更高的个人记录。
      log.cleared = Math.max(log.cleared, stored.cleared);
      log.collection = [...new Set([...log.collection, ...stored.collection])];
      log.bestCombo = Math.max(log.bestCombo, stored.bestCombo);
      log.bestChain = Math.max(log.bestChain, stored.bestChain);
      if (baseline.get(log)?.livery === log.livery) log.livery = stored.livery;
      if (log.bestChain < 3) log.livery = false;
      for (const [i, r] of log.records.entries()) {
        r.chest ||= stored.records[i].chest;
        r.star ||= stored.records[i].star;
        r.combo = Math.max(r.combo, stored.records[i].combo);
      }
      const economy = balance(log, stored);
      const data = JSON.stringify(normalize({ ...log, ...economy }));
      root.localStorage.setItem(KEY, data);
      if (root.localStorage.getItem(KEY) !== data) return false;
      Object.assign(log, economy);
      baseline.set(log, snapshot(log));
      return true;
    } catch {
      return false;
    }
  }
  root.ReefLog = { load, write, normalize };
  if (typeof module === 'object' && module.exports) module.exports = root.ReefLog;
})(globalThis);
