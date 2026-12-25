// 试玩平衡表。概率和装备都由此处取值，改表不改变已装船的遗物。
(function (root) {
  'use strict';
  const relics = {
    claw: ['机关爪', '隔空取物，近身搜寻后恢复。弹射模式靠冲刺恢复。'],
    bell: ['潮音钟', '集满四颗珠，释放一次范围声波。'],
    compass: ['引潮盘', '装配后，远处的珍珠也会被吸入船舱。', 'magnet', '吸珠'],
    shell: ['回响螺', '装配后，红海胆能引爆更远的目标。', 'blast', '扩爆'],
    jade: ['龙纹璧', '装配后航速提升。弹射模式下冲得更远，多弹一次。', 'wake', '长冲'],
    lamp: ['鲛人灯', '装配后，电鳗蓄电多等一回合。', 'lamp', '缓电'],
    sun: ['日曜印', '珊瑚沉城的守墓巨章持有。首层开门就能挑战。'],
    moon: ['月影印', '熔火热泉的熔甲蟹持有。第二层起可遇见。'],
    wave: ['海鸣印', '幽光冰渊的冰翼鳐持有。第三层起可遇见。'],
    orb: ['黑潮珠', '秘宫带出咒珠后，下一层击退电鳗并过关。入库后，收集海星可在秘宫免费攻击一次。'],
    eye: ['日蚀金面', '隐藏款。装配后，紧急上浮多保留一件遗物。', 'eye', '护宝'],
  };
  const seals = ['sun', 'moon', 'wave'];
  // 前三层依次认识三个海域。之后守印跟随所选海域，和宝箱、海景分别计算。
  const regions = {
    shoal: { name:'珊瑚沉城', boss:'守墓巨章', seal:'sun', hint:'点红海胆，引爆周围目标' },
    vent: { name:'熔火热泉', boss:'熔甲蟹', seal:'moon', hint:'撞热泉，整列喷发', done:'热泉已喷发' },
    ice: { name:'幽光冰渊', boss:'冰翼鳐', seal:'wave', hint:'碰任一冰晶，两端齐爆', done:'冰晶已共鸣' },
  };
  const seas = Object.keys(regions);
  const home = (stage) => seas[stage % seas.length];
  // 0.5 及更早的在途海图不启用新机关，仍交给巨章看守原来那枚印。
  const region = (log, stage = log.stage) =>
    Object.hasOwn(regions, log.biome) ? regions[log.biome] : {...regions.shoal, seal:seals[stage % 3]};
  const countSeals = (log) => seals.filter((id) => log.collection.includes(id)).length;
  const openGate = (log, s) => s.phase === 'won' && (s.stage === 0 || s.signal || log.rift || !!s.regionReady);
  const cleansed = (log, s) => !!(log.cursed && s.phase === 'won' && s.eel?.alive === false);
  const rules = {
    hiddenChance: 0.08,
    chainBonus: 0.04,
    maxChance: 0.16,
    hull: 3,
    attacks: [4, 3, 4, 3, 3],
    main: ['claw', 'bell', 'compass', 'lamp', 'jade'],
    chest: ['shell', 'compass', 'jade', 'lamp'],
    names: ['沉沙石门', '潮音地宫', '珊瑚甬道', '长明灯殿', '龙骨王陵'],
  };
  const odds = (chain) => Math.min(rules.maxChance, rules.hiddenChance + rules.chainBonus * chain);
  const boons = ['nova', 'charge', 'ward', 'fortune'];
  const events = ['cache', 'repair', 'storm', 'swarm'];
  function prize(roll, chance = 0) {
    if (roll < chance) return 'eye';
    const index = Math.floor(((roll - chance) / (1 - chance)) * rules.chest.length);
    return rules.chest[Math.min(rules.chest.length - 1, index)];
  }
  // 事件、信号各自从种子取数，不修改主宝箱的抽取结果。撤回和刷新不重抽。
  function room(stage, roll, perk, chain = 0, seed = 0, cursed = false) {
    const i = stage % 5;
    const chance = odds(chain);
    let value = (seed ^ Math.imul(stage + 1, 0x9e3779b9)) >>> 0;
    function draw() {
      value = (value + 0x6d2b79f5) >>> 0;
      let n = Math.imul(value ^ (value >>> 15), value | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    }
    const event = seed ? events[Math.floor(draw() * events.length)] : '';
    const bonus = seed ? [prize(draw())] : [];
    if (event === 'cache' || event === 'storm') bonus.push(prize(draw(), event === 'storm' ? chance : 0));
    return {
      event,
      bonus,
      riftLoot: seed ? prize(draw(), 1 / 3) : '',
      chest: prize(roll, chance),
      main: rules.main[i],
      name: rules.names[i],
      vault: ![2, 6, 9].includes(stage % 10),
      // 咒珠与雷暴最多叠加至两步放电，给玩家留足应对时间。
      danger: Math.max(
        2,
        rules.attacks[i] + Number(perk === 'lamp') - Number(event === 'storm') - Number(cursed),
      ),
    };
  }
  // 局内捡到的爪、钟可先试用，安全带回的才进入永久装备栏。
  function gear(log) {
    const own = [...log.collection, ...log.hold];
    return Math.max(log.gear, own.includes('bell') ? 2 : own.includes('claw') ? 1 : 0);
  }
  function cost(log, type) {
    if (type !== 'hull' && type !== 'claw') return 0;
    return [2, 8, 0][log[type + 'Level'] ?? 0] ?? 0;
  }
  function upgrade(log, type) {
    const price = cost(log, type);
    if (!price || (log.parts ?? 0) < price || log.moves.length || log.chain || log.hold.length) return false;
    if (type === 'claw' && gear(log) < 1) return false;
    log.parts -= price;
    const field = type + 'Level';
    log[field] = (log[field] ?? 0) + 1;
    return true;
  }
  function scan(log, s) {
    if (s.phase !== 'won' || !(log.hullLevel >= 1) || !(log.parts >= 2) || log.scanned) return false;
    // 仅扣除此前回港拆出的零件，在舱遗物不参与抵扣。
    log.parts -= 2;
    log.scanned = true;
    return true;
  }
  function maxHull(log) {
    return rules.hull + (log.hullLevel ?? 0);
  }
  // 维修只针对拾取信号时已经承受的损伤，不能提前抵消之后才发生的电击。
  function damage(log, s, scene) {
    const shield = log.boons?.includes('ward') ? 1 : 0;
    const taken = (hits) => Math.max(0, (hits ?? 0) - shield);
    const total = log.damage + taken(s.damage);
    const repair = scene.event === 'repair' && s.signal && log.damage + taken(s.damageAtSignal) > 0;
    // 秘宫的续战消耗发生在该层电击和维修之后，护盾不能免去。
    return Math.max(0, total - Number(!!repair)) + (s.chamber?.damage || 0);
  }
  function aboard(log, s, room) {
    const items = log.hold.slice();
    // 新航迹按拾取次序装舱。旧航迹没有 pickups，仍按先箱后信号处理。
    const order = new Set([...(s.pickups ?? []), 'chest', 'signal']);
    for (const kind of order) {
      if (kind==='locker' && s.locker?.phase==='done') items.push(...s.locker.loot);
      if (kind === 'chest' && s.chest) items.push(room.chest);
      if (kind === 'signal' && s.signal) {
        items.push(...(room.bonus?.length ? room.bonus : [room.chest]));
        if (log.boons?.includes('fortune')) items.push(room.chest);
      }
    }
    if (s.phase === 'won') {
      items.push(room.main);
      if (log.rift && room.riftLoot) items.push(room.riftLoot);
      if (cleansed(log, s)) items.push('orb');
      if (s.chamber?.claimed) items.push(region(log,s.stage).seal);
    }
    return items;
  }
  // 只预览确实能带回的遗物。单次返港内，同款的第一件新发现也计入图鉴。
  function salvage(log, items) {
    const seen = new Set(log.collection);
    let parts = 0;
    for (const id of items) {
      if (seen.has(id)) parts += id === 'eye' || id === 'orb' ? 3 : 1;
      else seen.add(id);
    }
    return parts;
  }
  function report(log, s) {
    if (s.phase !== 'won') return;
    log.cleared = Math.max(log.cleared, s.stage + 1);
    const r = log.records[s.index];
    r.star ||= s.star;
    r.chest ||= s.chest;
    r.combo = Math.max(r.combo, s.bestCombo);
    log.bestCombo = Math.max(log.bestCombo, s.bestCombo);
  }
  function reset(log, stage, roll, seed, biome) {
    log.biome = stage >= 3 && seas.includes(biome) ? biome : home(stage);
    Object.assign(log, { stage, moves: [], shrine: null, roll, seed, expedition: true, scanned: false });
  }
  function descend(log, s, scene, roll, seed, boon, rift = false, biome) {
    if (s.phase !== 'won') return false;
    const nextDamage = damage(log, s, scene) + Number(rift === true);
    if (nextDamage >= maxHull(log)) return false;
    report(log, s);
    log.hold = aboard(log, s, scene);
    log.damage = nextDamage;
    log.rift = rift === true;
    log.tideSpent = !!(log.tideSpent || s.tideUsed);
    log.cursed = !!(s.chamber?.claimed && s.chamber?.bound);
    // 本次选择只作用于下一层，不能反向改变刚刚入舱的数量和伤害。
    log.boons ??= [];
    if (boons.includes(boon) && !log.boons.includes(boon)) log.boons = [...log.boons, boon].slice(-2);
    log.chain++;
    reset(log, s.stage + 1, roll, seed, biome);
    return true;
  }
  function bank(log, s, scene, roll, seed) {
    report(log, s);
    const cargo = aboard(log, s, scene);
    const forced = damage(log, s, scene) >= maxHull(log);
    if (!forced) log.bestChain = Math.max(log.bestChain ?? 0, log.chain + Number(s.phase === 'won'));
    const keep = forced ? cargo.slice(0, log.perk === 'eye' ? 2 : 1) : cargo;
    const parts = salvage(log, keep);
    const fresh = [...new Set(keep.filter((id) => !log.collection.includes(id)))];
    log.collection.push(...fresh);
    log.rift = false;
    log.cursed = false;
    log.tideSpent = false;
    log.parts = (log.parts ?? 0) + parts;
    log.boons = [];
    log.hold = [];
    log.damage = 0;
    log.chain = 0;
    reset(log, s.stage + (s.phase === 'won' ? 1 : 0), roll, seed);
    return { keep, fresh, lost: cargo.length - keep.length, forced, parts };
  }
  root.Depths = {
    relics,
    regions, seas, home, region,
    seals,
    countSeals,
    openGate,
    cleansed,
    rules,
    odds,
    room,
    gear,
    cost,
    upgrade,
    scan,
    maxHull,
    damage,
    aboard,
    salvage,
    descend,
    bank,
  };
  if (typeof module === 'object' && module.exports) module.exports = root.Depths;
})(globalThis);
