/* 两条下潜路线只由当前存档生成。预告和实际进场共用种子，不因重开弹窗改变。 */
(function (root) {
  'use strict';
  const D = typeof module === 'object' && module.exports ? require('./depths.js') : root.Depths;
  const abilities = {
    nova: ['余震', '冲刺落点爆破'],
    charge: ['蓄能', '开局满能声波'],
    ward: ['护盾', '每层挡一次电击'],
    fortune: ['寻宝', '信号多出一件'],
  };
  const signals = {
    cache: ['漂流宝匣', '双份遗物'],
    storm: ['雷暴宝藏', '双宝 · 放电加快'],
    repair: ['补给站', '修复一格并取宝'],
    swarm: ['爆破珊瑚', '连爆并取宝'],
  };
  function choices(log, health, cursed = false) {
    const pool = Object.keys(abilities).filter((id) => !log.boons.includes(id));
    let n = log.seed ^ Math.imul(1 + log.stage, 0x5bd1e995) ^ Math.floor(log.roll * 2147483648);
    const random = () => {
      n ^= n << 13;
      n ^= n >>> 17;
      n ^= n << 5;
      return (n >>> 0) / 4294967296;
    };
    if (!n) n = 915379;
    const used = new Set();
    const current = D.room(log.stage, log.roll, log.perk, log.chain, log.expedition ? log.seed : 0).event;
    // 不多抽一次随机数，避免改变已有存档中的能力与声呐鉴宝结果。
    const routes = D.seas.filter((id) => id !== (D.seas.includes(log.biome) ? log.biome : D.home(log.stage)));
    if ((n >>> 6) & 1) routes.reverse();
    return [false, health > 1].map((rift,index) => {
      const biome = log.stage < 2 ? D.home(log.stage + 1) : routes[index];
      const [boon] = pool.splice(Math.floor(random() * pool.length), 1);
      const roll = random();
      let seed, scene;
      for (let i = 0; i < 64; i++) {
        seed = 1 + Math.floor(random() * 0x7fffffff);
        scene = D.room(log.stage + 1, roll, log.perk, log.chain + 1, seed, cursed);
        // 一血时给出补给机会，裂隙无法直接用补给抵消入场代价。
        if (used.has(scene.event) || (rift && scene.event === 'repair')) continue;
        if (health === 1 && !used.size) {
          if (scene.event !== 'repair') continue;
        } else if (scene.event === current) continue;
        break;
      }
      used.add(scene.event);
      return { biome, boon, seed, roll, rift, event: scene.event, danger: scene.danger, vault: scene.vault };
    });
  }
  // 换航次时尽量避开上一层的信号，同一层刷新则保留原布局。
  function freshSeed(stage, previous, random = Math.random) {
    let seed;
    for (let i = 0; i < 16; i++) {
      seed = 1 + Math.floor(random() * 0x7fffffff);
      if (D.room(stage, 0, '', 0, seed).event !== previous) break;
    }
    return seed;
  }
  root.DivePlan = { abilities, signals, choices, freshSeed };
  if (typeof module === 'object' && module.exports) module.exports = root.DivePlan;
})(globalThis);
