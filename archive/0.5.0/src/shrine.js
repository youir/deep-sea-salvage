/* 秘宫以已经完成的海层为入口。只保存操作，战果在通关画面及重载时从头重放。 */
(function (root) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const D = node ? require('./depths.js') : root.Depths;
  const G = node ? require('./guardian.js') : root.Guardian;
  const Wild = node ? require('./wild-guardian.js') : root.WildGuardian;
  function restore(log, s, room) {
    if (!D.openGate(log, s) || log.shrine == null) return null;
    const { biome } = log;
    const wild = biome === 'vent' || biome === 'ice';
    const engine = (wild ? Wild : G).create(log.seed, s.stage, {
      biome,
      // 重放时要从进入秘宫前的血量算起，避免重复扣去续战消耗。
      health: D.maxHull(log) - D.damage(log, { ...s, chamber: null }, room),
      extra: Number(D.countSeals(log) >= 2) + Number(wild && !!s.regionReady),
      blast: log.collection.includes('orb') && s.star,
    });
    const area = D.region(log,s.stage), seal = area.seal,
      history = log.shrine;
    const outcome = (s.chamber = { seal, damage: 0, claimed: false, bound: false, finished: false });
    function apply(cmd) {
      if (outcome.finished) return false;
      if (cmd === 'take' || cmd === 'bind') {
        if (engine.state.phase !== 'won') return false;
        outcome.claimed = true;
        outcome.finished = true;
        outcome.bound = cmd === 'bind';
      } else {
        if (!engine.act(cmd)) return false;
        outcome.damage = engine.state.damage;
        outcome.finished = engine.state.phase === 'left';
      }
      return true;
    }
    let count = 0;
    for (const move of history) {
      if (!apply(move)) break;
      count++;
    }
    history.length = count;
    function act(move) {
      if (!apply(move)) return false;
      history.push(move);
      return true;
    }
    return { area, state: engine.state, group: engine.group, act, outcome };
  }
  function enter(log, s, room) {
    if (!D.openGate(log, s) || log.shrine != null) return null;
    log.shrine = [];
    return restore(log, s, room);
  }
  root.Shrine = { enter, restore };
  if (node) module.exports = root.Shrine;
})(globalThis);
