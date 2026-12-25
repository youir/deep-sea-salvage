/* 暗海夺宝 1.1.0。2D 辽阔暗海、拖缆功能箱战术、黑市主动道具、海况词条与经济结算。 */
(function (root) {
  'use strict';
  const key = 'deepsea.lantern.v1';
  const { hypot, abs, cos, sin, max, min, round, atan2 } = Math;
  const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
  const limit = (x, a, b) => min(b, max(a, x));
  const rooms = {
    shoal: '沉船浅湾',
    vent: '熔火神庙',
    ice: '幽光冰渊',
    trench: '无尽海沟',
  };
  const roomIds = Object.keys(rooms);
  // 随海域进度同步扩大横向与纵向探索面积，打造辽阔黑暗深海。
  const worlds = {
    shoal: { width: 680, height: 860, maxDepth: 60, bonus: 1, boxes: 5, beastY: 500 },
    vent: { width: 840, height: 1220, maxDepth: 120, bonus: 1.15, boxes: 6, beastY: 680 },
    ice: { width: 980, height: 1540, maxDepth: 180, bonus: 1.3, boxes: 7, beastY: 860 },
    trench: { width: 1160, height: 1880, maxDepth: 260, bonus: 1.55, boxes: 8, beastY: 1080 },
  };
  // 收紧基础金币产出，首潜带回黄铜匣 28 金币刚好购入 1 级氧气瓶。
  const cargo = {
    plain: ['黄铜匣', 28, 'shell'],
    signal: ['潮汐罗盘', 42, 'compass'],
    royal: ['沉王金玺', 62, 'jade'],
    hidden: ['日蚀金面', 92, 'eye'],
    abyss: ['深渊圣灯', 132, 'lamp'],
  };
  // 招牌机制：拖缆功能箱性格
  const traits = {
    bomb: { name: '爆破', color: '#ff7a45', desc: '抛给大鱼直接引爆：破甲并晕 5.2s' },
    glow: { name: '辉光', color: '#7dfff2', desc: '自带大范围探照光圈，但更招大鱼' },
    heavy: { name: '重宝', color: '#ffcf56', desc: '售价 ×1.30，负重按 1.8 箱计算' },
    fragile: { name: '易碎', color: '#e2a8ff', desc: '无伤带回售价 ×1.25，受击碎裂降价' },
  };
  // 每潜随机海况词条
  const weathers = {
    calm: { name: '平静暗海', desc: '标准海况，适合稳步探索' },
    fog: { name: '浓雾沉海', desc: '手电照距 −18%，全场宝物价值 +20%' },
    surge: { name: '暗流涌动', desc: '上升暗流推力翻倍，重货返航极快' },
    blast: { name: '爆破潮汐', desc: '海底多刷爆破箱，巨兽警觉更快' },
    frenzy: { name: '深渊躁动', desc: '悬赏赏金翻倍，巡逻生物更快' },
  };
  const weatherIds = Object.keys(weathers);
  // 船坞黑市主动/战术补给（每潜前自选购买 1 件带下水）
  const gadgets = {
    sonar: { name: '声纳脉冲', price: 25, desc: '水下一键扫描全图宝箱与潜伏生物 6s', active: true },
    o2pack: { name: '应急氧囊', price: 30, desc: '水下一键拍开，瞬间回复 +8s 氧气', active: true },
    turbo: { name: '喷射推进剂', price: 35, desc: '水下一键狂飙 3.5s，完全无视拖箱负重', active: true },
    wrap: { name: '稳固护膜', price: 28, desc: '被动：易碎箱免首次碎裂，爆破箱额外多破 1 甲', active: false },
  };
  const relicBuffs = {
    plain: { stat: 'oxygen', amount: 2, text: '氧气 +2s' },
    signal: { stat: 'light', amount: 24, text: '照距 +24' },
    royal: { stat: 'atk', amount: 1, text: '攻击 +1' },
    hidden: { stat: 'health', amount: 1, text: '生命 +1' },
    abyss: { stat: 'speed', amount: 16, text: '游速 +16' },
  };
  const grades = ['普通', '精良', '稀有', '金色', '红色'];
  // 深化商店升级曲线至 5 级，并新增涡轮绞盘（一键调尾）与终极深渊号潜艇。
  const prices = {
    gun: [34, 110, 260, 520, 950],
    fin: [32, 100, 240, 480, 880],
    tank: [28, 95, 230, 460, 850],
    lamp: [30, 90, 215, 430, 790],
    guard: [90, 240, 500, 900],
    net: [85, 220, 460, 820],
    winch: [180, 420, 800],
    ship: [580],
    abyssSub: [1450],
  };
  const names = {
    gun: '鱼枪',
    fin: '脚蹼',
    tank: '氧气瓶',
    lamp: '探照灯',
    guard: '潜水护甲',
    net: '磁吸牵引',
    winch: '涡轮绞盘',
    ship: '潜星号',
    abyssSub: '深渊号潜艇',
  };
  const loans = {
    gun: ['穿甲矛头', '攻击', [1, 2, 3, 4, 5]],
    fin: ['涡流鳍', '游速', [9, 15, 22, 32, 46]],
    tank: ['储氧阀', '氧气', [2, 4, 6, 10, 15]],
    lamp: ['聚光镜', '照距', [16, 30, 50, 78, 110]],
    guard: ['贝甲片', '生命', [1, 2, 3, 4, 5]],
    net: ['磁吸钩', '拾取范围', [4, 8, 13, 21, 31]],
  };
  const ids = Object.keys(loans);
  const natural = (n, cap = 1e8) => (Number.isSafeInteger(n) && n >= 0 ? min(n, cap) : 0);
  function rng(seed) {
    let x = seed >>> 0;
    return () => {
      x = (Math.imul(1664525, x) + 1013904223) >>> 0;
      return x / 4294967296;
    };
  }
  const bountyPool = [
    { id: 'haul2', title: '贪心起步', desc: '单潜连拖至少 2 箱安全返航', reward: 22 },
    { id: 'pacifist', title: '静默摸金', desc: '不开枪带回至少 1 箱宝物', reward: 24 },
    { id: 'site1', title: '海底机关', desc: '触发 1 次密舱/热泉/冰柱并安全返航', reward: 28 },
    { id: 'current1', title: '借流逃生', desc: '拖箱切入上升暗流并安全返航', reward: 26 },
    { id: 'crit1', title: '精准打断', desc: '巨兽蓄力扑咬时开枪暴击打断 1 次', reward: 32 },
    { id: 'haul3', title: '满载而归', desc: '单潜连拖至少 3 箱安全返航', reward: 38 },
    { id: 'depth80', title: '突破深水', desc: '单潜抵达 80m 以上深度并安全返航', reward: 34 },
    { id: 'depth140', title: '深渊探路', desc: '单潜抵达 140m 以上深度并安全返航', reward: 42 },
  ];
  const bountyMap = Object.fromEntries(bountyPool.map((b) => [b.id, b]));
  function pickBounties(unlocked, exclude = [], seed = 1) {
    const allowed = bountyPool.filter((b) => {
      if (exclude.includes(b.id)) return false;
      if (b.id === 'depth80' && unlocked < 1) return false;
      if (b.id === 'depth140' && unlocked < 2) return false;
      return true;
    });
    const list = allowed.length ? allowed : bountyPool.filter((b) => !exclude.includes(b.id));
    const rand = rng(seed || 1);
    const pool = list.slice();
    const out = [];
    while (out.length < 2 && pool.length) {
      out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0].id);
    }
    return out;
  }
  function weatherOf(seed, trips) {
    if (trips === 0) return 'calm';
    const r = rng(seed ^ 0x51a7b3)();
    return weatherIds[Math.floor(r * weatherIds.length)];
  }
  function newLog() {
    return {
      coins: 0,
      clears: 0,
      trips: 0,
      drafts: 0,
      bestHaul: 0,
      bestDepth: 0,
      bounties: ['haul2', 'site1'],
      gadget: '',
      rerolls: 0,
      levels: { gun: 0, fin: 0, tank: 0, lamp: 0, guard: 0, net: 0, winch: 0, ship: 0, abyssSub: 0 },
      boat: false,
      abyssCraft: false,
      area: 'shoal',
      unlocked: 0,
      collection: [],
      bundle: null,
      sound: true,
      revision: 0,
    };
  }
  function rarity(r) {
    return r < 0.001 ? 4 : r < 0.01 ? 3 : r < 0.06 ? 2 : r < 0.28 ? 1 : 0;
  }
  function drawCount(log) {
    return log.drafts === 0 ? 3 : 1;
  }
  function draw(log, random = Math.random) {
    if (log.bundle) return false;
    const count = drawCount(log);
    const pool = ids.slice();
    const cards = Array.from({ length: count }, () => {
      const id = pool.splice(Math.floor(random() * pool.length), 1)[0];
      return { id, rank: rarity(random()) };
    });
    log.bundle = { cards, seed: 1 + Math.floor(random() * 2147483646) };
    log.drafts++;
    log.rerolls = 0;
    return true;
  }
  // 黑市重铸骰：花钱重抽本潜免费补给箱（保留地图种子防刷地图，每次费用翻倍 20→40→80）。
  function rerollCost(log) {
    return 20 * 2 ** min(3, log.rerolls || 0);
  }
  function reroll(log, random = Math.random) {
    const cost = rerollCost(log);
    if (!log.bundle || log.active || log.coins < cost) return false;
    const count = log.bundle.cards.length;
    const pool = ids.slice();
    const cards = Array.from({ length: count }, () => {
      const id = pool.splice(Math.floor(random() * pool.length), 1)[0];
      return { id, rank: rarity(random()) };
    });
    log.coins -= cost;
    log.rerolls = (log.rerolls || 0) + 1;
    log.bundle = { cards, seed: log.bundle.seed };
    return true;
  }
  function buyGadget(log, id) {
    if (!log.bundle || log.active || !Object.hasOwn(gadgets, id) || log.gadget === id) return false;
    const price = gadgets[id].price;
    if (log.coins < price) return false;
    log.coins -= price;
    log.gadget = id;
    return true;
  }
  function quote(log, id) {
    if (!Object.hasOwn(prices, id)) return 0;
    return prices[id][log.levels[id]] || 0;
  }
  function lockReason(log, id) {
    if (id === 'winch' && log.clears < 3) return '带宝返航 ' + log.clears + '/3 次解锁';
    if (id === 'ship' && log.clears < 4) return '带宝返航 ' + log.clears + '/4 次解锁';
    if (id === 'abyssSub' && log.unlocked < 2) return '解锁幽光冰渊后开放购买';
    return '';
  }
  function buy(log, id) {
    const price = quote(log, id);
    if (!log.bundle || log.active || !price || log.coins < price || lockReason(log, id)) return false;
    log.levels[id]++;
    log.coins -= price;
    if (id === 'ship') {
      log.boat = true;
      log.abyssCraft = false;
    } else if (id === 'abyssSub') {
      log.boat = true;
      log.abyssCraft = true;
    }
    return true;
  }
  function bonus(log, id) {
    const card = log.bundle?.cards.find((c) => c.id === id);
    return card ? loans[id][2][card.rank] : 0;
  }
  const combos = {
    flare: '首发强击 · 第一枪多破 2 甲',
    tide: '轻载游潜 · 首箱不减速',
    decoy: '战术假饵 · 可先放一次假饵',
    scout: '深海声纳 · 开局标出海底机关',
    surge: '高效吸氧 · 蓝珠与热泉补氧 +50%',
    brace: '静默护甲 · 巨兽警觉增速 −25%',
  };
  const soloSkill = {
    gun: 'flare',
    fin: 'tide',
    tank: 'surge',
    lamp: 'scout',
    guard: 'brace',
    net: 'decoy',
  };
  function combo(log) {
    if (!log.bundle) return null;
    if (log.bundle.cards.length === 1) return soloSkill[log.bundle.cards[0].id] || 'scout';
    const has = (id) => log.bundle.cards.some((c) => c.id === id);
    if (has('gun') && has('lamp')) return 'flare';
    if (has('fin') && has('tank')) return 'tide';
    if (has('guard') && has('net')) return 'decoy';
    return 'scout';
  }
  function haulMultiplier(count) {
    if (count >= 4) return 1.38;
    if (count === 3) return 1.22;
    if (count === 2) return 1.1;
    return 1;
  }
  function collectionBonus(log) {
    const out = { atk: 0, speed: 0, oxygen: 0, light: 0, health: 0 };
    for (const k of log.collection || []) {
      const b = relicBuffs[k];
      if (b) out[b.stat] += b.amount;
    }
    return out;
  }
  function stats(log) {
    const l = log.levels,
      boat = log.boat,
      abyss = log.abyssCraft && !!l.abyssSub,
      col = collectionBonus(log);
    const baseDrag = abyss ? 0.1 : boat ? 0.16 : 0.34;
    const dragCut = [0, 0.04, 0.08, 0.12, 0.15][l.net || 0] + [0, 0.03, 0.06, 0.1][l.winch || 0];
    return {
      atk: [1, 2, 3, 4, 5, 6][l.gun || 0] + bonus(log, 'gun') + col.atk,
      speed:
        [96, 118, 142, 168, 194, 222][l.fin || 0] +
        bonus(log, 'fin') +
        (abyss ? 26 : boat ? 14 : 0) +
        col.speed,
      oxygen:
        [15, 21, 28, 36, 45, 56][l.tank || 0] +
        bonus(log, 'tank') +
        (abyss ? 12 : boat ? 5 : 0) +
        col.oxygen,
      light: [170, 216, 264, 314, 366, 420][l.lamp || 0] + bonus(log, 'lamp') + col.light,
      health: (abyss ? 7 : boat ? 5 : 3) + [0, 1, 2, 3, 4][l.guard || 0] + bonus(log, 'guard') + col.health,
      reach: (boat ? 34 : 28) + [0, 6, 13, 22, 32][l.net || 0] + bonus(log, 'net'),
      drag: max(0.06, baseDrag - dragCut),
      insulate: abyss,
      canCycle: (l.winch || 0) > 0,
    };
  }
  function normalize(v) {
    const log = newLog();
    if (!v || typeof v !== 'object') return log;
    for (const id of Object.keys(prices)) log.levels[id] = natural(v.levels?.[id], prices[id].length);
    for (const k of ['coins', 'clears', 'trips', 'revision', 'bestHaul', 'bestDepth', 'rerolls'])
      log[k] = natural(v[k], Number.MAX_SAFE_INTEGER);
    log.unlocked = natural(v.unlocked, roomIds.length - 1);
    log.area = roomIds.slice(0, log.unlocked + 1).includes(v.area) ? v.area : 'shoal';
    log.collection = Object.keys(cargo).filter(
      (k) => Array.isArray(v.collection) && v.collection.includes(k),
    );
    log.abyssCraft = v.abyssCraft === true && !!log.levels.abyssSub;
    log.boat = log.abyssCraft || (v.boat === true && !!log.levels.ship);
    log.gadget = Object.hasOwn(gadgets, v.gadget) ? v.gadget : '';
    log.sound = v.sound !== false;
    if (Array.isArray(v.bounties) && v.bounties.length) {
      const valid = [...new Set(v.bounties.filter((id) => Object.hasOwn(bountyMap, id)))].slice(0, 2);
      log.bounties =
        valid.length === 2 ? valid : [...valid, ...pickBounties(log.unlocked, valid, log.trips + 11)].slice(0, 2);
    } else {
      log.bounties = pickBounties(log.unlocked, [], log.trips + 7);
    }
    const b = v.bundle;
    const validBundle =
      natural(b?.seed, 2147483647) &&
      Array.isArray(b.cards) &&
      (b.cards.length === 1 || b.cards.length === 3) &&
      b.cards.every((c) => ids.includes(c?.id)) &&
      new Set(b.cards.map((c) => c.id)).size === b.cards.length;
    if (Number.isSafeInteger(v.drafts) && v.drafts >= 0) {
      log.drafts = min(v.drafts, 1e8);
    } else {
      log.drafts = log.clears > 0 || log.trips > 0 || validBundle ? max(1, log.clears) : 0;
    }
    if (validBundle) {
      log.bundle = {
        seed: natural(b.seed, 2147483647),
        cards: b.cards.map((c) => ({ id: c.id, rank: natural(c.rank, 4) })),
      };
      if (
        v.active?.seed === log.bundle.seed &&
        v.active.trip === log.trips &&
        ['dive', 'caught'].includes(v.active.phase) &&
        v.active.o2 > 0 &&
        Number.isFinite(v.active.o2) &&
        Array.isArray(v.active.hunt?.train) &&
        Array.isArray(v.active.hunt.boxes) &&
        v.active.hunt.beast
      )
        log.active = v.active;
    }
    return log;
  }
  // 0.6 旧浅屏兼容路径
  const legacyPath = [
    [147, 301],
    [316, 341],
    [88, 504],
    [310, 551],
  ];
  // 2D 辽阔海域相对中心偏移路径：第一箱始终在灯下近处，其余向左右暗海和深处铺开。
  const relPaths = [
    [
      [-64, 302],
      [158, 352],
      [-210, 515],
      [205, 575],
    ],
    [
      [-74, 296],
      [-172, 442],
      [148, 368],
      [210, 565],
    ],
    [
      [-52, 308],
      [172, 316],
      [-218, 468],
      [96, 595],
    ],
    [
      [-68, 300],
      [135, 412],
      [-196, 565],
      [226, 540],
    ],
  ];
  const siteNames = { wreck: '密舱', vent: '热泉', ice: '冰柱' };
  const siteKinds = { shoal: 'wreck', vent: 'vent', ice: 'ice', trench: 'ice' };
  function depthAt(area, y) {
    const w = worlds[area] || worlds.shoal;
    const span = max(1, w.height - 156 - 165);
    return round(limit((y - 165) / span, 0, 1) * w.maxDepth);
  }
  function placeSite(area, boxes, beast, pearls, rand, known, worldW, worldH) {
    const slots = [];
    const xMin = 95,
      xMax = worldW - 95,
      xStep = max(56, round((xMax - xMin) / 7));
    const yMin = worldH > 900 ? 440 : 370;
    const yMax = worldH - 200;
    const yStep = worldH > 1200 ? 90 : 60;
    for (let x = xMin; x <= xMax; x += xStep)
      for (let y = yMin; y <= yMax; y += yStep) {
        const p = { x, y };
        if (
          dist(p, beast) >= 95 &&
          boxes.every((b) => dist(p, b) >= 85) &&
          pearls.every((a) => dist(p, a) >= 34)
        )
          slots.push(p);
      }
    if (!slots.length) {
      let best = 0;
      for (let x = xMin; x <= xMax; x += 36)
        for (let y = yMin; y <= yMax; y += 40) {
          const p = { x, y },
            gap = min(...boxes.map((b) => dist(p, b)), dist(p, beast));
          if (gap > best) {
            slots[0] = p;
            best = gap;
          }
        }
    }
    return {
      ...slots[Math.floor(slots.length * rand())],
      kind: siteKinds[area],
      seen: known,
      opened: false,
      openedAt: null,
      near: false,
    };
  }
  function spacePearls(pearls, obstacles, worldW, worldH) {
    for (const pearl of pearls) {
      const clear = (p) =>
        obstacles.every((o) => dist(o, p) >= 34) &&
        pearls.every((other) => other === pearl || dist(other, p) >= 27);
      if (clear(pearl)) continue;
      search: for (let r = 12; r <= 144; r += 12) {
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6,
            p = { x: round(pearl.x + r * cos(a)), y: round(pearl.y + r * sin(a)) };
          if (p.x < 65 || p.x > worldW - 65 || p.y < 255 || p.y > worldH - 170 || !clear(p)) continue;
          Object.assign(pearl, p);
          break search;
        }
      }
    }
  }
  function create(log) {
    if (!log.bundle) return null;
    const seed = log.bundle.seed,
      random = rng(seed),
      mods = { biome: log.area };
    const tier = roomIds.indexOf(log.area),
      world = worlds[log.area] || worlds.shoal,
      basePower = stats(log),
      flip = random() > 0.5;
    const layout = log.active && log.active.layout !== 2 ? 1 : 2;
    const worldW = layout === 1 ? 420 : world.width;
    const worldH = layout === 1 ? 760 : world.height;
    const cx = round(worldW / 2);
    const weather = layout === 2 ? weatherOf(seed, log.trips) : 'calm';
    const power = {
      ...basePower,
      light: weather === 'fog' ? round(basePower.light * 0.82) : basePower.light,
    };
    const mapRand = rng(Math.imul(seed - 1, 0x9e3779b1) ^ Math.imul(tier, 0x85ebca6b));
    const skill = layout === 2 ? combo(log) : null;
    const boxes = [];
    function chest(xPos, y, kind, trait = '') {
      const id = boxes.length,
        rawX = round(xPos + random() * 32 - 16),
        cy = round(y + random() * 26 - 13);
      const x = limit(flip ? worldW - rawX : rawX, 74, worldW - 74);
      const depthRatio = limit((cy - 330) / max(1, worldH - 490), 0, 1);
      const traitMul = trait === 'heavy' ? 1.3 : trait === 'fragile' ? 1.25 : 1;
      const weatherMul = weather === 'fog' ? 1.2 : 1;
      const val = round(cargo[kind][1] * world.bonus * (1 + depthRatio * 0.2) * traitMul * weatherMul);
      boxes.push({
        id,
        x,
        y: cy,
        kind,
        trait,
        cracked: false,
        gone: false,
        value: val,
      });
    }
    const traitOrder = ['bomb', 'glow', 'heavy', 'fragile'];
    const pickTrait = (idx) => (layout === 2 ? traitOrder[(Math.floor(mapRand() * 4) + idx) % 4] : '');
    if (layout === 1) {
      chest(...legacyPath[0], 'plain', '');
      chest(...legacyPath[1], 'signal', '');
      chest(...legacyPath[2], random() < 0.2 ? 'hidden' : 'royal', '');
      chest(...legacyPath[3], random() < 0.15 ? 'hidden' : 'royal', '');
    } else {
      const rp = relPaths[Math.floor(mapRand() * relPaths.length)];
      const spreadX = (worldW - 180) / 480;
      chest(cx + rp[0][0], rp[0][1], 'plain', '');
      chest(cx + round(rp[1][0] * spreadX), rp[1][1], 'signal', 'glow');
      chest(cx + round(rp[2][0] * spreadX), rp[2][1], random() < 0.2 ? 'hidden' : 'royal', 'bomb');
      chest(
        cx + round(rp[3][0] * spreadX),
        rp[3][1],
        random() < 0.15 ? 'hidden' : 'royal',
        weather === 'blast' ? 'bomb' : pickTrait(2),
      );
      const extra = world.boxes - 4;
      for (let i = 0; i < extra; i++) {
        const ey = round(680 + ((worldH - 860) * (i + 0.5)) / max(1, extra));
        const ex = i % 2 === 0 ? round(worldW * 0.24) : round(worldW * 0.76);
        const kind =
          tier >= 3 && i >= extra - 1
            ? 'abyss'
            : tier >= 2 && i === extra - 1
              ? mapRand() < 0.55
                ? 'abyss'
                : 'hidden'
              : mapRand() < 0.42
                ? 'hidden'
                : 'royal';
        chest(ex, ey, kind, i === extra - 1 ? 'heavy' : pickTrait(i + 3));
      }
    }
    // 珍珠按大面积水域分布，方便长途暗海探索续氧补弹。
    const basePearls =
      layout === 1
        ? [
            [225, 274],
            [257, 323],
            [173, 382],
            [123, 407],
            [285, 429],
            [330, 478],
            [176, 544],
            [235, 572],
          ]
        : (() => {
            const arr = [
              [cx + 18, 278],
              [cx + 58, 336],
              [cx - 88, 392],
              [cx - 175, 430],
              [cx + 150, 445],
              [cx + 215, 515],
              [cx - 120, 560],
              [cx + 42, 605],
            ];
            for (let y = 690; y <= worldH - 180; y += 130) {
              const px1 = round(worldW * 0.22 + ((y * 53) % round(worldW * 0.28)));
              const px2 = round(worldW * 0.55 + ((y * 71) % round(worldW * 0.28)));
              arr.push([px1, y], [px2, y + 48]);
            }
            return arr;
          })();
    const pearls = basePearls.map(([x, y]) => ({
      x: limit(flip ? worldW - x : x, 65, worldW - 65),
      y: y + round(14 * random()),
      gone: false,
    }));
    const maxArmor = 4 + tier;
    const top = Math.max(...log.bundle.cards.map((c) => c.rank));
    const prized = top >= 3 ? boxes.reduce((a, b) => (a.value >= b.value ? a : b)).id : -1;
    const beast = {
      x: cx - 19 + random() * 38,
      y: layout === 1 ? 459 : world.beastY,
      mode: 'sleep',
      frozen: false,
      angle: flip ? 0 : Math.PI,
      biteAt: null,
      hitAt: null,
      lunge: 0,
      lungeRun: 0,
      lungeAngle: 0,
      lungeCd: 0,
      rest: 0,
      armor: maxArmor,
      maxArmor,
    };
    const site =
      layout === 2 ? placeSite(log.area, boxes, beast, pearls, mapRand, skill === 'scout', worldW, worldH) : null;
    if (site) spacePearls(pearls, [...boxes, site], worldW, worldH);
    const platforms = [];
    if (layout === 2) {
      const pCount = 2 + tier;
      const obstacles = [{ x: cx, y: 165 }, { x: cx, y: 219 }, ...boxes, ...(site ? [site] : [])];
      for (let i = 0; i < pCount; i++) {
        const py = round(380 + ((worldH - 560) * (i + 0.5)) / pCount);
        const w = 112,
          h = 20;
        const candidates = [
          round(worldW * (i % 2 === 0 ? 0.28 : 0.72)),
          cx,
          round(worldW * (i % 2 === 0 ? 0.72 : 0.28)),
        ];
        for (const px of candidates) {
          const x = flip ? worldW - px : px;
          const clear = obstacles.every((o) => abs(o.x - x) > w / 2 + 36 || abs(o.y - py) > h / 2 + 36);
          if (clear) {
            platforms.push({ x: x - w / 2, y: py - h / 2, w, h });
            break;
          }
        }
      }
    }
    const patrols = [];
    if (layout === 2) {
      const eCount = 2 + tier;
      for (let i = 0; i < eCount; i++) {
        const py = round(405 + ((worldH - 580) * (i + 0.6)) / eCount);
        const dir = (i + (flip ? 1 : 0)) % 2 === 0 ? 1 : -1;
        const kind =
          tier === 0
            ? 'eel'
            : tier === 1
              ? i % 2 === 0
                ? 'jelly'
                : 'eel'
              : tier === 2
                ? i % 2 === 0
                  ? 'puffer'
                  : 'eel'
                : ['eel', 'jelly', 'puffer'][i % 3];
        const spdMul = weather === 'frenzy' ? 1.2 : 1;
        patrols.push({
          kind,
          x: dir > 0 ? 110 : worldW - 110,
          y: py,
          baseY: py,
          minX: 78,
          maxX: worldW - 78,
          dir,
          speed: round(((kind === 'jelly' ? 38 : kind === 'puffer' ? 44 : 54) + tier * 8 + (i % 2) * 8) * spdMul),
          puffed: false,
          cd: 0,
        });
      }
    }
    let mimic = null;
    if (layout === 2 && tier >= 2) {
      const mx = flip ? round(worldW * 0.24) : round(worldW * 0.76);
      const my = round(worldH - 350);
      if (boxes.every((b) => dist(b, { x: mx, y: my }) >= 65) && (!site || dist(site, { x: mx, y: my }) >= 65)) {
        mimic = { x: mx, y: my, revealed: false, dead: false, cd: 0 };
      }
    }
    const currents = [];
    if (layout === 2) {
      const cCount = tier === 0 ? 2 : 3;
      for (let i = 0; i < cCount; i++) {
        const frac = cCount === 2 ? (i === 0 ? 0.16 : 0.84) : [0.15, 0.5, 0.85][i];
        const currX = round(worldW * (flip ? 1 - frac : frac));
        const y2 = round(worldH - 220 - (i % 2) * 200);
        const y1 = max(250, y2 - (tier === 0 ? 210 : 320));
        currents.push({ x: currX, y1, y2, w: weather === 'surge' ? 52 : 40 });
      }
    }
    const stashKind = tier >= 3 ? 'abyss' : mapRand() < 0.28 ? 'hidden' : 'royal';
    const hunt = {
      prized,
      echo: top === 4,
      exit: { x: cx, y: 165 },
      boxes,
      platforms,
      patrols,
      mimic,
      currents,
      train: [],
      bait: null,
      beast,
      alert: 0,
      landed: false,
      delay: 0,
    };
    const s = {
      t: 0,
      trip: log.trips,
      layout,
      worldW,
      worldH,
      maxDepth: world.maxDepth,
      weather,
      gadget: log.gadget || '',
      gadgetUsed: false,
      sonarLeft: 0,
      turboLeft: 0,
      wrapLeft: log.gadget === 'wrap' ? 1 : 0,
      site,
      skill,
      seed,
      mods,
      gear: { ...log.levels },
      boat: log.boat,
      abyssCraft: log.abyssCraft,
      power,
      hunt,
      pearls,
      x: cx,
      y: 219,
      hp: power.health,
      o2: power.oxygen,
      ammo: 4,
      angle: atan2(boxes[0].y - 219, boxes[0].x - cx),
      phase: 'dive',
      moving: false,
      seen: [],
      swam: 0,
      shots: 0,
      crits: 0,
      cuts: 0,
      grabbed: 0,
      usedCurrent: false,
      abandoned: false,
      shotAt: null,
      blast: null,
      shake: 0,
      fx: '',
      pops: [],
      inCurrent: false,
      maxY: 219,
      notice: '',
      until: 0,
    };
    function pop(x, y, text, color = '#ffec93') {
      s.pops.push({ x, y, text, color, at: s.t });
      if (s.pops.length > 10) s.pops.shift();
    }
    function light(p) {
      const dx = p.x - s.x,
        dy = p.y - s.y,
        d = hypot(dx, dy);
      return d < 56 || (d <= power.light && dx * cos(s.angle) + dy * sin(s.angle) >= d * 0.72);
    }
    function look() {
      if (site) {
        site.near = !site.opened && dist(s, site) <= 74;
        if (site.near || light(site)) site.seen = true;
      }
      for (const n of boxes) if (!n.gone && !s.seen.includes(n.id) && light(n)) s.seen.push(n.id);
    }
    function note(msg) {
      s.notice = msg;
      s.until = s.t + 1.85;
    }
    function speed() {
      if (s.turboLeft > 0) return power.speed * 1.45;
      const rawWeight = hunt.train.reduce((sum, n) => sum + (n.trait === 'heavy' ? 1.8 : 1), 0);
      const weight = max(0, rawWeight - (skill === 'tide' ? 1 : 0));
      return power.speed / (1 + weight * power.drag);
    }
    function crackFragile() {
      if (s.wrapLeft > 0) {
        s.wrapLeft--;
        pop(s.x, s.y - 34, '稳固护膜抵挡碎裂！', '#8effea');
        return;
      }
      let cracked = 0;
      for (const n of hunt.train) {
        if (n.trait === 'fragile' && !n.cracked) {
          n.cracked = true;
          n.value = max(12, round(n.value * 0.65));
          cracked++;
        }
      }
      if (cracked) pop(s.x, s.y - 34, '易碎箱裂开！降价', '#e2a8ff');
    }
    function homeTime() {
      return max(0, dist(s, hunt.exit) - 39) / speed();
    }
    function value() {
      const raw = hunt.train.reduce((sum, n) => sum + n.value, 0);
      return round(raw * haulMultiplier(hunt.train.length));
    }
    function target() {
      return hunt.train.at(-1) || s;
    }
    function available() {
      return s.phase === 'dive' || s.phase === 'caught';
    }
    function retreat(mode, seconds) {
      s.phase = 'dive';
      beast.mode = mode;
      beast.frozen = false;
      beast.lunge = 0;
      beast.lungeRun = 0;
      beast.rest = 0;
      hunt.delay = seconds;
      hunt.alert = 0;
      beast.armor = maxArmor;
      if (mode !== 'bait') hunt.bait = null;
      s.moving = false;
    }
    // 黑市主动道具触发
    function useGadget() {
      if (!available() || !s.gadget || s.gadgetUsed || !gadgets[s.gadget]?.active) return false;
      s.gadgetUsed = true;
      if (s.gadget === 'sonar') {
        s.sonarLeft = 6;
        s.seen = boxes.map((n) => n.id);
        if (site) site.seen = true;
        if (hunt.mimic) hunt.mimic.revealed = true;
        pop(s.x, s.y - 26, '声纳脉冲 · 全图显影 6s', '#80fff6');
        note('声纳脉冲已扫过全海！宝箱与潜伏生物全部现形');
      } else if (s.gadget === 'o2pack') {
        const gain = min(8, power.oxygen - s.o2);
        s.o2 += gain;
        pop(s.x, s.y - 26, '应急氧囊 +' + gain.toFixed(1) + 's', '#7dffea');
        note('拍开应急氧囊！回复 +' + gain.toFixed(1) + 's 氧气');
      } else if (s.gadget === 'turbo') {
        s.turboLeft = 3.5;
        pop(s.x, s.y - 26, '喷射狂飙 3.5s！', '#ffe675');
        note('喷射推进启动！3.5s 内无视拖箱负重高速冲刺');
      }
      return true;
    }
    // 涡轮绞盘：一键调换拖缆尾箱（把想抛的爆破箱/重宝切到尾部）
    function cycle() {
      if (!available() || !power.canCycle || hunt.train.length < 2) return false;
      const tail = hunt.train.pop();
      hunt.train.unshift(tail);
      follow();
      const nowTail = hunt.train.at(-1);
      const tName = nowTail.trait && traits[nowTail.trait] ? traits[nowTail.trait].name : cargo[nowTail.kind][0];
      pop(s.x, s.y - 24, '尾箱切换：' + tName, '#9cf5ff');
      note('已将「' + tName + '」切至拖缆尾部');
      return true;
    }
    function fire() {
      if (!available() || !s.ammo || ['bait', 'stun'].includes(beast.mode)) return false;
      s.shots++;
      s.ammo--;
      s.shotAt = s.t;
      beast.hitAt = s.t;
      s.angle = atan2(beast.y - s.y, beast.x - s.x);
      look();
      const interrupt = beast.lunge > 0;
      const hit = power.atk + (skill === 'flare' && s.shots === 1 ? 2 : 0) + (interrupt ? 1 : 0);
      if (interrupt) {
        s.crits++;
        beast.lunge = 0;
        beast.lungeCd = 3.2;
      }
      beast.armor = max(0, beast.armor - hit);
      s.shake = interrupt || !beast.armor ? 1 : 0.55;
      s.fx = interrupt ? 'crit' : 'hit';
      pop(beast.x, beast.y - 26, (interrupt ? '暴击打断 −' : '破甲 −') + hit, interrupt ? '#fff58a' : '#7ef3ff');
      if (!beast.armor) {
        retreat('stun', 3.4);
        note(interrupt ? '打断扑咬并击退！快趁机冲刺' : '击退成功！趁机返航或再拿一箱');
      } else {
        beast.mode = 'chase';
        hunt.alert = 100;
        note(
          (interrupt ? '打断扑咬！暴击 −' : '命中 −') +
            hit +
            ' · 还需 ' +
            Math.ceil(beast.armor / power.atk) +
            ' 发',
        );
      }
      return true;
    }
    function cut() {
      if (!available() || !hunt.train.length || beast.mode === 'bait') return false;
      const decoy = skill === 'decoy' && s.cuts === 0;
      const last = decoy ? hunt.train.at(-1) : hunt.train.pop();
      s.cuts++;
      if (last.trait === 'bomb' && !decoy) {
        s.blast = { x: beast.x, y: beast.y, at: s.t };
        beast.hitAt = s.t;
        const dmg = s.gadget === 'wrap' ? 3 : 2;
        beast.armor = max(0, beast.armor - dmg);
        s.shake = 1;
        s.fx = 'crit';
        retreat('stun', 5.2);
        pop(beast.x, beast.y - 26, '爆破反杀！晕 5.2s', '#ff8c42');
        note('断尾引爆爆破箱！大鱼重创眩晕 5.2s！');
        return true;
      }
      hunt.bait = { ...last };
      if (decoy) {
        hunt.bait.fake = true;
        headTo(hunt.bait, beast, 50);
      }
      retreat('bait', 4.2);
      note(decoy ? '假饵生效 · 一箱都没丢！' : '抛掉' + cargo[last.kind][0] + '，巨兽转头了');
      return true;
    }
    function force() {
      if (s.phase !== 'caught' || s.hp <= 1) return false;
      s.hp--;
      s.shake = 0.85;
      retreat('stun', 1.9);
      note('保住拖箱 · 生命 −1');
      return true;
    }
    function headTo(a, b, amount) {
      const ratio = min(1, amount / (dist(a, b) || 1));
      a.x += (b.x - a.x) * ratio;
      a.y += (b.y - a.y) * ratio;
    }
    function follow() {
      let prev = s;
      for (const n of hunt.train) {
        const len = dist(n, prev);
        if (len > 39) headTo(n, prev, len - 39);
        if (len < 31) {
          const a = (len > 0.1 ? atan2(n.y - prev.y, n.x - prev.x) : s.angle + Math.PI) + 0.09;
          n.x = prev.x + 31 * cos(a);
          n.y = prev.y + 31 * sin(a);
        }
        n.x = limit(n.x, 35, worldW - 35);
        n.y = limit(n.y, 120, worldH - 141);
        prev = n;
      }
    }
    function attach(box) {
      box.gone = true;
      const back = hunt.train.at(-1) || s;
      hunt.train.push({ ...box, x: back.x - 38 * cos(s.angle), y: back.y - 38 * sin(s.angle) });
      s.grabbed++;
      const alertGain = (box.kind === 'plain' ? 14 : 40) + 22 * (hunt.train.length - 1);
      if (!hunt.delay) hunt.alert = min(100, hunt.alert + alertGain * (skill === 'brace' ? 0.75 : 1));
      const mul = haulMultiplier(hunt.train.length);
      const tInfo = box.trait && traits[box.trait] ? ' · ' + traits[box.trait].name : '';
      pop(
        box.x,
        box.y - 16,
        '+' + box.value + tInfo + (mul > 1 ? ' ×' + mul.toFixed(2) : ''),
        box.trait && traits[box.trait] ? traits[box.trait].color : mul > 1 ? '#ffe878' : '#a8fff2',
      );
      note(
        cargo[box.kind][0] +
          '挂缆！' +
          (mul > 1 ? '连拖 ×' + mul.toFixed(2) + ' · 总值 ' + value() : '带回值 ' + box.value + ' 金币'),
      );
    }
    function stash() {
      const n = {
        id: boxes.length,
        x: site.x,
        y: site.y,
        kind: stashKind,
        trait: '',
        cracked: false,
        gone: true,
        value: round(cargo[stashKind][1] * world.bonus),
      };
      boxes.push(n);
      return n;
    }
    function canUseSite() {
      return (
        !!site?.near && !site.opened && (s.phase === 'dive' || (site.kind === 'ice' && s.phase === 'caught'))
      );
    }
    function useSite() {
      if (!canUseSite()) return false;
      site.opened = true;
      site.openedAt = s.t;
      site.near = false;
      s.shake = 0.7;
      if (site.kind === 'wreck') {
        const treasure = stash();
        attach(treasure);
        follow();
        if (!hunt.delay) {
          hunt.alert = 100;
          beast.mode = 'chase';
        }
        note('密舱藏有' + cargo[treasure.kind][0] + '！巨兽惊醒了！');
      } else if (site.kind === 'vent') {
        const cap = skill === 'surge' ? 9 : 6;
        const refill = min(cap, power.oxygen - s.o2);
        s.o2 += refill;
        s.ammo = 4;
        pop(site.x, site.y - 20, '补氧 +' + refill.toFixed(1) + 's · 满弹', '#7dffea');
        note('热泉补氧 +' + refill.toFixed(1) + 's · 弹药已满');
      } else {
        retreat('stun', 4.2);
        beast.frozen = true;
        s.seen = boxes.map((n) => n.id);
        pop(site.x, site.y - 20, '冰冻 4.2s · 显宝', '#9cf2ff');
        note('冻结巨兽 4.2s · 所有宝箱已显现');
      }
      return true;
    }
    function grab() {
      for (const box of boxes) {
        if (!box.gone && dist(s, box) <= power.reach) attach(box);
      }
      for (const p of pearls) {
        if (p.gone || dist(p, s) > 22) continue;
        p.gone = true;
        const gain = skill === 'surge' ? 1.15 : 0.75;
        s.o2 = min(power.oxygen, s.o2 + gain);
        const gotAmmo = pearls.filter((n) => n.gone).length % 3 === 0;
        if (gotAmmo) s.ammo = min(4, s.ammo + 1);
        pop(p.x, p.y - 10, gotAmmo ? '+' + gain.toFixed(1) + 's · +1弹' : '+' + gain.toFixed(1) + 's氧', '#80fff5');
      }
    }
    function hitPlatform(x, y, pad = 14) {
      for (const p of hunt.platforms) {
        if (x > p.x - pad && x < p.x + p.w + pad && y > p.y - pad && y < p.y + p.h + pad) return p;
      }
      return null;
    }
    const hitsPlatform = (x, y, pad = 14) => !!hitPlatform(x, y, pad);
    function stepPatrols(dt) {
      if (beast.frozen && hunt.delay > 0) return;
      for (const e of hunt.patrols) {
        if (e.cd > 0) e.cd = max(0, e.cd - dt);
        e.x += e.dir * e.speed * dt;
        if (e.x >= e.maxX) {
          e.x = e.maxX;
          e.dir = -1;
        } else if (e.x <= e.minX) {
          e.x = e.minX;
          e.dir = 1;
        }
        if (e.kind === 'jelly') e.y = e.baseY + sin(s.t * 2.4 + e.baseY) * 18;
        else if (e.kind === 'puffer') e.puffed = light(e) || dist(s, e) < 88;
        const hitR = e.kind === 'puffer' && e.puffed ? 34 : 28;
        if (e.cd <= 0 && dist(s, e) < hitR) {
          e.cd = 2.6;
          if (e.kind === 'eel' && power.insulate) {
            pop(s.x, s.y - 20, '深渊号绝缘免疫！', '#7dfff2');
            continue;
          }
          s.shake = 0.7;
          s.fx = 'alarm';
          crackFragile();
          if (e.kind === 'jelly') {
            s.o2 = max(0, s.o2 - 1.5);
            if (s.ammo > 0) s.ammo--;
            pop(s.x, s.y - 20, '灼伤 −1.5s · −1弹', '#ff9b54');
            note('撞上熔岩水母！氧气 −1.5s，弹药 −1');
          } else if (e.kind === 'puffer') {
            s.o2 = max(0, s.o2 - 2.4);
            const ang = atan2(s.y - e.y, s.x - e.x);
            s.x = limit(s.x + cos(ang) * 26, 49, worldW - 49);
            s.y = limit(s.y + sin(ang) * 26, 149, worldH - 156);
            pop(s.x, s.y - 20, '冰刺弹开 −2.4s氧', '#8cf2ff');
            note('撞上膨胀冰刺河豚！被弹开且氧气 −2.4s');
          } else {
            s.o2 = max(0, s.o2 - 2.2);
            pop(s.x, s.y - 20, '触电 −2.2s氧', '#ff85b3');
            if (!hunt.delay) hunt.alert = min(100, hunt.alert + 28);
            note('撞到巡视电鳗！氧气 −2.2s · 惊动了大鱼');
          }
          if (s.o2 < 1e-6) {
            s.phase = 'lost';
            s.o2 = 0;
            return;
          }
        }
      }
      const m = hunt.mimic;
      if (m && !m.dead) {
        if (m.cd > 0) m.cd = max(0, m.cd - dt);
        if (!m.revealed && (dist(s, m) < 62 || light(m))) {
          m.revealed = true;
          pop(m.x, m.y - 22, '是拟态箱！快绕开！', '#ff738a');
        }
        if (m.cd <= 0 && dist(s, m) < 30) {
          m.cd = 3;
          m.revealed = true;
          crackFragile();
          s.o2 = max(0, s.o2 - 2.6);
          s.shake = 0.85;
          s.fx = 'alarm';
          if (!hunt.delay) {
            hunt.alert = 100;
            beast.mode = 'chase';
          }
          pop(s.x, s.y - 22, '拟态箱咬伤 −2.6s氧', '#ff5c77');
          note('踩中深渊拟态箱！氧气 −2.6s 且惊动了巨兽！');
          if (s.o2 < 1e-6) {
            s.phase = 'lost';
            s.o2 = 0;
          }
        }
      }
    }
    function chase(dt) {
      if (beast.lungeCd > 0) beast.lungeCd = max(0, beast.lungeCd - dt);
      if (beast.rest > 0) {
        beast.rest = max(0, beast.rest - dt);
        return;
      }
      if (hunt.delay > 0) {
        hunt.delay = max(0, hunt.delay - dt);
        if (beast.mode === 'bait' && hunt.bait) {
          beast.angle = atan2(hunt.bait.y - beast.y, hunt.bait.x - beast.x);
          if (dist(beast, hunt.bait) > 34) headTo(beast, hunt.bait, 115 * dt);
        }
        if (hunt.delay) return;
        hunt.bait = null;
        beast.frozen = false;
        beast.mode = 'watch';
      }
      const n = hunt.train.length;
      if (!n) {
        beast.mode = 'sleep';
        beast.lunge = 0;
        beast.lungeRun = 0;
        hunt.alert = 0;
        return;
      }
      const tail = target(),
        d = dist(beast, tail);
      if (beast.lunge <= 0 && beast.lungeRun <= 0) {
        beast.angle = atan2(tail.y - beast.y, tail.x - beast.x);
      }
      const hasGlow = hunt.train.some((box) => box.trait === 'glow');
      const alertRate =
        (8 + 13 * n + (s.boat ? 12 : 0) + tier * 5 + (d < 138 ? 68 : 0)) *
        (skill === 'brace' ? 0.75 : 1) *
        (hasGlow ? 1.2 : 1) *
        (weather === 'blast' ? 1.15 : 1);
      hunt.alert = min(100, hunt.alert + dt * alertRate);
      if (hunt.alert < 100) {
        beast.mode = 'watch';
        return;
      }
      beast.mode = 'chase';
      const baseSpeed = 52 + 13 * n + tier * 9;
      if (beast.lungeRun > 0) {
        const stepD = baseSpeed * 2.35 * dt;
        const nx = limit(beast.x + cos(beast.lungeAngle) * stepD, 45, worldW - 45);
        const ny = limit(beast.y + sin(beast.lungeAngle) * stepD, 150, worldH - 150);
        if (hitsPlatform(nx, ny, 16)) {
          beast.lungeRun = 0;
          beast.rest = 1.0;
          s.shake = 0.55;
          note('巨兽撞上礁石平台，趁机拉开距离！');
        } else {
          beast.x = nx;
          beast.y = ny;
          beast.lungeRun = max(0, beast.lungeRun - dt);
          if (beast.lungeRun === 0) beast.rest = 0.8;
        }
      } else if (beast.lunge > 0) {
        beast.lunge += dt / 0.75;
        if (beast.lunge >= 1) {
          beast.lunge = 0;
          beast.lungeRun = 0.35;
          beast.lungeCd = 3.4;
          s.shake = 0.6;
          s.fx = 'lunge';
          note('巨兽直线扑出！横向闪避！');
        }
      } else {
        headTo(beast, tail, baseSpeed * dt);
        if (d <= 135 && d > 50 && beast.lungeCd <= 0) {
          beast.lunge = 0.05;
          beast.lungeAngle = atan2(tail.y - beast.y, tail.x - beast.x);
          beast.angle = beast.lungeAngle;
          s.fx = 'alarm';
          note('巨兽锁定方向蓄力扑咬！横向闪避或开枪打断！');
        }
      }
      if (dist(beast, tail) < 38 && dist(s, hunt.exit) > 60) {
        beast.biteAt = s.t;
        beast.lunge = 0;
        beast.lungeRun = 0;
        s.shake = 1;
        crackFragile();
        if (hunt.echo) {
          hunt.echo = false;
          retreat('stun', 3.4);
          note('红装幻影替你挡了一口！');
        } else {
          s.phase = 'caught';
          s.moving = false;
        }
      }
    }
    function move(dx, dy, seconds) {
      if (
        s.phase !== 'dive' ||
        !Number.isFinite(seconds) ||
        seconds <= 0 ||
        !Number.isFinite(dx) ||
        !Number.isFinite(dy)
      )
        return false;
      const len = hypot(dx, dy);
      if (!len) return false;
      let left = min(1, seconds),
        moved = false;
      while (left > 1e-7 && s.phase === 'dive') {
        const dt = min(1 / 60, left, s.o2),
          v = speed();
        if (s.sonarLeft > 0) s.sonarLeft = max(0, s.sonarLeft - dt);
        if (s.turboLeft > 0) s.turboLeft = max(0, s.turboLeft - dt);
        const inCurr = hunt.currents.some(
          (c) => abs(s.x - c.x) <= c.w / 2 + 8 && s.y >= c.y1 && s.y <= c.y2,
        );
        s.inCurrent = inCurr;
        if (inCurr && hunt.train.length) s.usedCurrent = true;
        const liftMul = weather === 'surge' ? 0.85 : 0.45;
        const lift = inCurr && dy < 0 ? max(42, power.speed * liftMul) : 0;
        let x = limit(s.x + (dx / len) * v * dt, 49, worldW - 49),
          y = limit(s.y + ((dy / len) * v - lift) * dt, 149, worldH - 156);
        const blk = hitPlatform(x, y);
        if (blk) {
          if (!hitsPlatform(s.x, y) && abs(y - s.y) > 0.25 * v * dt) {
            x = s.x;
          } else {
            const side = s.x <= blk.x + blk.w / 2 ? -1 : 1;
            const nx = limit(s.x + side * v * dt, 49, worldW - 49);
            if (!hitsPlatform(nx, s.y) && abs(nx - s.x) > 1e-6) {
              x = nx;
              y = s.y;
            } else {
              const alt = limit(s.x - side * v * dt, 49, worldW - 49);
              if (!hitsPlatform(alt, s.y) && abs(alt - s.x) > 1e-6) {
                x = alt;
                y = s.y;
              } else break;
            }
          }
        }
        const d = hypot(x - s.x, y - s.y);
        if (d < 1e-7) break;
        const elapsed = d / v;
        left -= dt;
        s.angle = atan2(y - s.y, x - s.x);
        s.x = x;
        s.y = y;
        if (y > s.maxY) s.maxY = y;
        s.moving = true;
        moved = true;
        s.swam += elapsed;
        s.o2 = max(0, s.o2 - elapsed);
        look();
        grab();
        follow();
        if (dist(s, hunt.exit) <= 39 + 1e-6 && (s.swam > 0.12 || hunt.train.length)) {
          s.phase = 'home';
          hunt.landed = true;
        } else if (s.o2 < 1e-6) {
          s.phase = 'lost';
          s.o2 = 0;
        } else {
          stepPatrols(elapsed);
          if (s.phase === 'dive') chase(elapsed);
        }
      }
      if (!moved || s.phase !== 'dive') s.moving = false;
      return moved;
    }
    function restore(v) {
      if (!v || v.seed !== seed || !['dive', 'caught'].includes(v.phase)) return;
      const put = (a, b) => {
        if (Number.isFinite(b?.x) && Number.isFinite(b?.y)) {
          a.x = limit(b.x, 35, worldW - 35);
          a.y = limit(b.y, 120, worldH - 128);
        }
      };
      const h = v.hunt;
      if (
        !Array.isArray(h?.train) ||
        !h.beast ||
        !Array.isArray(h.boxes) ||
        !(v.o2 > 0) ||
        !Number.isFinite(v.o2)
      )
        return;
      put(s, v);
      put(beast, h.beast);
      hunt.echo = hunt.echo && h.echo !== false;
      for (const k of ['angle', 'swam', 't']) if (Number.isFinite(v[k])) s[k] = v[k];
      for (const k of ['shots', 'crits', 'cuts', 'grabbed']) s[k] = natural(v[k]);
      s.usedCurrent = v.usedCurrent === true;
      s.gadgetUsed = v.gadgetUsed === true;
      if (Number.isFinite(v.sonarLeft)) s.sonarLeft = limit(v.sonarLeft, 0, 6);
      if (Number.isFinite(v.turboLeft)) s.turboLeft = limit(v.turboLeft, 0, 4);
      if (Number.isFinite(v.wrapLeft)) s.wrapLeft = limit(v.wrapLeft, 0, 1);
      if (Number.isFinite(v.maxY)) s.maxY = limit(v.maxY, 219, worldH - 156);
      s.hp = max(1, natural(v.hp, power.health));
      s.ammo = natural(v.ammo, 4);
      s.o2 = min(v.o2, power.oxygen);
      for (const n of boxes) n.gone = h.boxes[n.id]?.gone === true;
      if (site) {
        site.seen ||= v.site?.seen === true;
        if (v.site?.opened === true) {
          site.opened = site.seen = true;
          site.openedAt = Number.isFinite(v.site.openedAt) ? min(s.t, v.site.openedAt) : null;
          if (site.kind === 'wreck') stash();
        }
      }
      for (const [i, p] of pearls.entries()) p.gone = v.pearls?.[i]?.gone === true;
      for (const [i, e] of hunt.patrols.entries()) {
        const old = h.patrols?.[i];
        if (!old) continue;
        if (Number.isFinite(old.x)) e.x = limit(old.x, e.minX, e.maxX);
        if (old.dir === 1 || old.dir === -1) e.dir = old.dir;
        if (Number.isFinite(old.cd)) e.cd = limit(old.cd, 0, 5);
      }
      for (const old of h.train) {
        if (!Number.isInteger(old?.id) || !boxes[old.id]?.gone || hunt.train.some((n) => n.id === old.id))
          continue;
        const n = { ...boxes[old.id] };
        if (n.trait === 'fragile' && old.cracked === true) {
          n.cracked = true;
          n.value = max(12, round(n.value * 0.65));
        }
        put(n, old);
        hunt.train.push(n);
      }
      if (['sleep', 'watch', 'chase', 'bait', 'stun'].includes(h.beast.mode)) beast.mode = h.beast.mode;
      if (Number.isFinite(h.beast.angle)) beast.angle = h.beast.angle;
      if (Number.isFinite(h.beast.lunge)) beast.lunge = limit(h.beast.lunge, 0, 0.99);
      if (Number.isFinite(h.beast.lungeCd)) beast.lungeCd = limit(h.beast.lungeCd, 0, 5);
      beast.armor = max(1, natural(h.beast.armor, maxArmor));
      hunt.alert = Number.isFinite(h.alert) ? limit(h.alert, 0, 100) : 0;
      hunt.delay = Number.isFinite(h.delay) ? limit(h.delay, 0, 5.2) : 0;
      if (site?.kind === 'ice' && site.opened && beast.mode === 'stun' && hunt.delay > 0)
        beast.frozen = h.beast.frozen === true;
      if (beast.mode === 'bait' && boxes[h.bait?.id]) {
        hunt.bait = { ...boxes[h.bait.id] };
        if (skill === 'decoy' && s.cuts === 1 && h.bait.fake === true) hunt.bait.fake = true;
        put(hunt.bait, h.bait);
      }
      s.seen = boxes.filter((b) => Array.isArray(v.seen) && v.seen.includes(b.id)).map((b) => b.id);
      if (v.phase === 'caught' && hunt.train.length) s.phase = 'caught';
    }
    restore(log.active);
    if (prized >= 0 && !s.seen.includes(prized)) s.seen.push(prized);
    look();
    return {
      s,
      look,
      light,
      move,
      fire,
      cut,
      force,
      cycle,
      useGadget,
      speed,
      homeTime,
      value,
      canUseSite,
      useSite,
    };
  }
  function settle(log, s) {
    if (
      !log.bundle ||
      s.trip !== log.trips ||
      log.bundle.seed !== s.seed ||
      !['home', 'lost'].includes(s.phase)
    )
      return null;
    const safe = s.phase === 'home',
      train = s.hunt.train;
    const salvaged = !safe && !s.abandoned && train.length >= 2 ? [train[0]] : [];
    const kept = safe ? train : salvaged;
    const items = kept.map((n) => n.kind);
    const mul = safe ? haulMultiplier(items.length) : 1;
    const rawIncome = kept.reduce((sum, n) => sum + n.value, 0);
    const baseIncome = round(rawIncome * mul);
    const old = log.unlocked;
    const newRelics = [];
    const reachedDepth = depthAt(log.area, s.maxY || s.y);
    const bountyMul = s.weather === 'frenzy' ? 2 : 1;
    const checkBounty = (id) => {
      if (id === 'haul2') return safe && items.length >= 2;
      if (id === 'haul3') return safe && items.length >= 3;
      if (id === 'pacifist') return safe && items.length >= 1 && s.shots === 0;
      if (id === 'site1') return safe && !!s.site?.opened;
      if (id === 'current1') return safe && s.usedCurrent;
      if (id === 'crit1') return s.crits > 0;
      if (id === 'depth80') return safe && reachedDepth >= 80;
      if (id === 'depth140') return safe && reachedDepth >= 140;
      return false;
    };
    const clearedBounties = [];
    let bountyBonus = 0;
    for (const id of log.bounties || []) {
      if (checkBounty(id) && bountyMap[id]) {
        const reward = bountyMap[id].reward * bountyMul;
        clearedBounties.push({ ...bountyMap[id], reward });
        bountyBonus += reward;
      }
    }
    const income = baseIncome + bountyBonus;
    const newDepthRecord = reachedDepth > log.bestDepth;
    if (newDepthRecord) log.bestDepth = reachedDepth;
    const newHaulRecord = income > 0 && income > log.bestHaul;
    if (newHaulRecord) log.bestHaul = income;
    if (items.length) log.clears++;
    for (const k of items) {
      if (!log.collection.includes(k)) {
        log.collection.push(k);
        newRelics.push(k);
      }
    }
    if (items.includes('signal') && log.area === 'shoal') log.unlocked = max(log.unlocked, 1);
    if (log.area === 'vent' && items.some((k) => k === 'royal' || k === 'hidden' || k === 'abyss'))
      log.unlocked = max(log.unlocked, 2);
    if (log.area === 'ice' && items.some((k) => k === 'hidden' || k === 'abyss'))
      log.unlocked = max(log.unlocked, 3);
    if (clearedBounties.length) {
      const doneIds = clearedBounties.map((b) => b.id);
      const keep = (log.bounties || []).filter((id) => !doneIds.includes(id));
      const fresh = pickBounties(log.unlocked, [...keep, ...doneIds], log.trips * 31 + log.coins + 17);
      log.bounties = [...keep, ...fresh].slice(0, 2);
    }
    log.coins += income;
    log.trips++;
    // 黑市一次性道具本潜结束即消耗
    if (s.gadget) log.gadget = '';
    if (items.length) log.bundle = null;
    delete log.active;
    return {
      safe,
      salvaged: salvaged.length > 0,
      items,
      income,
      bountyBonus,
      clearedBounties,
      multiplier: mul,
      newRelics,
      reachedDepth,
      newHaulRecord,
      newDepthRecord,
      opened: log.unlocked > old ? roomIds[log.unlocked] : '',
      cuts: s.cuts,
      shots: s.shots,
      swam: s.swam,
    };
  }
  root.Lantern = {
    key,
    bountyPool,
    bountyMap,
    weathers,
    weatherOf,
    gadgets,
    rooms,
    worlds,
    depthAt,
    siteNames,
    combo,
    combos,
    cargo,
    traits,
    relicBuffs,
    collectionBonus,
    haulMultiplier,
    grades,
    names,
    prices,
    loans,
    drawCount,
    rerollCost,
    reroll,
    buyGadget,
    lockReason,
    newLog,
    normalize,
    draw,
    rarity,
    stats,
    buy,
    quote,
    bonus,
    create,
    settle,
  };
  if (typeof module === 'object' && module.exports) module.exports = root.Lantern;
})(globalThis);
