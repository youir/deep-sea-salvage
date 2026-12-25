/* 暗海夺宝。经济、探照、深度、追逐和结算均可独立于浏览器验证。 */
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
  // 随海域进度逐步加深：浅湾单屏起步，后续海域纵向卷动下潜至 120m / 180m / 260m。
  const worlds = {
    shoal: { height: 760, maxDepth: 60, bonus: 1, boxes: 4, beastY: 459 },
    vent: { height: 1080, maxDepth: 120, bonus: 1.15, boxes: 5, beastY: 640 },
    ice: { height: 1380, maxDepth: 180, bonus: 1.3, boxes: 6, beastY: 820 },
    trench: { height: 1720, maxDepth: 260, bonus: 1.55, boxes: 7, beastY: 1020 },
  };
  const cargo = {
    plain: ['黄铜匣', 36, 'shell'],
    signal: ['潮汐罗盘', 52, 'compass'],
    royal: ['沉王金玺', 76, 'jade'],
    hidden: ['日蚀金面', 118, 'eye'],
    abyss: ['深渊圣灯', 168, 'lamp'],
  };
  // 1.0.0 招牌机制：拖缆功能箱性格（每箱不仅值钱，还直接改变拖缆与断尾战术）
  const traits = {
    bomb: { name: '爆破', color: '#ff7a45', desc: '抛给大鱼直接引爆：破 2 甲并晕 5.2s' },
    glow: { name: '辉光', color: '#7dfff2', desc: '自带大范围探照光圈，但更招大鱼' },
    heavy: { name: '重宝', color: '#ffcf56', desc: '售价 ×1.45，负重按 1.8 箱计算' },
    fragile: { name: '易碎', color: '#e2a8ff', desc: '无伤带回售价 ×1.4，受击碎裂降价' },
  };
  // 打捞并首次带回对应宝物后，永久激活图鉴共鸣属性。
  const relicBuffs = {
    plain: { stat: 'oxygen', amount: 2, text: '氧气 +2s' },
    signal: { stat: 'light', amount: 24, text: '照距 +24' },
    royal: { stat: 'atk', amount: 1, text: '攻击 +1' },
    hidden: { stat: 'health', amount: 1, text: '生命 +1' },
    abyss: { stat: 'speed', amount: 16, text: '游速 +16' },
  };
  const grades = ['普通', '精良', '稀有', '金色', '红色'];
  const prices = {
    gun: [36, 130, 320, 680],
    fin: [34, 120, 290, 620],
    tank: [32, 125, 310, 650],
    lamp: [30, 110, 270, 580],
    guard: [85, 240, 560],
    net: [80, 220, 520],
    ship: [420],
  };
  const names = {
    gun: '鱼枪',
    fin: '脚蹼',
    tank: '氧气瓶',
    lamp: '探照灯',
    guard: '潜水护甲',
    net: '磁吸牵引',
    ship: '潜星号',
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
  // 船坞悬赏池：引导玩家体验连拖、打断、机关、暗流与深潜，完成即发赏金并刷新。
  const bountyPool = [
    { id: 'haul2', title: '贪心起步', desc: '单潜连拖至少 2 箱安全返航', reward: 32 },
    { id: 'pacifist', title: '静默摸金', desc: '不开枪带回至少 1 箱宝物', reward: 35 },
    { id: 'site1', title: '海底机关', desc: '触发 1 次密舱/热泉/冰柱并安全返航', reward: 40 },
    { id: 'current1', title: '借流逃生', desc: '拖箱切入上升暗流并安全返航', reward: 38 },
    { id: 'crit1', title: '精准打断', desc: '巨兽蓄力扑咬时开枪暴击打断 1 次', reward: 45 },
    { id: 'haul3', title: '满载而归', desc: '单潜连拖至少 3 箱安全返航', reward: 58 },
    { id: 'depth80', title: '突破深水', desc: '单潜抵达 80m 以上深度并安全返航', reward: 48 },
    { id: 'depth140', title: '深渊探路', desc: '单潜抵达 140m 以上深度并安全返航', reward: 65 },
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
  function newLog() {
    return {
      coins: 0,
      clears: 0,
      trips: 0,
      drafts: 0,
      bestHaul: 0,
      bestDepth: 0,
      bounties: ['haul2', 'site1'],
      levels: { gun: 0, fin: 0, tank: 0, lamp: 0, guard: 0, net: 0, ship: 0 },
      boat: false,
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
  // 只有第一次开箱给 3 件新手补给，后续每次带宝返航后只提供 1 件补给箱。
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
    return true;
  }
  function quote(log, id) {
    if (!Object.hasOwn(prices, id)) return 0;
    return prices[id][log.levels[id]] || 0;
  }
  function buy(log, id) {
    const price = quote(log, id);
    if (!log.bundle || log.active || !price || log.coins < price || (id === 'ship' && log.clears < 2))
      return false;
    log.levels[id]++;
    log.coins -= price;
    if (id === 'ship') log.boat = true;
    return true;
  }
  function bonus(log, id) {
    const card = log.bundle?.cards.find((c) => c.id === id);
    return card ? loans[id][2][card.rank] : 0;
  }
  // 3 件新手补给按对子激活组合；单件常态补给按部位激活对应战术特技。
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
  // 连拖越多风险越高，结算收益同步提升。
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
      col = collectionBonus(log);
    return {
      atk: [1, 2, 3, 4, 5][l.gun] + bonus(log, 'gun') + col.atk,
      speed: [94, 118, 144, 170, 196][l.fin] + bonus(log, 'fin') + (boat ? 14 : 0) + col.speed,
      oxygen: [14, 20, 27, 35, 44][l.tank] + bonus(log, 'tank') + (boat ? 5 : 0) + col.oxygen,
      light: [164, 212, 260, 310, 360][l.lamp] + bonus(log, 'lamp') + col.light,
      health: (boat ? 5 : 3) + [0, 1, 2, 3][l.guard] + bonus(log, 'guard') + col.health,
      reach: (boat ? 34 : 28) + [0, 6, 13, 22][l.net] + bonus(log, 'net'),
      drag: max(0.08, (boat ? 0.16 : 0.34) - [0, 0.04, 0.08, 0.12][l.net]),
    };
  }
  function normalize(v) {
    const log = newLog();
    if (!v || typeof v !== 'object') return log;
    for (const id of Object.keys(prices)) log.levels[id] = natural(v.levels?.[id], prices[id].length);
    for (const k of ['coins', 'clears', 'trips', 'revision', 'bestHaul', 'bestDepth'])
      log[k] = natural(v[k], Number.MAX_SAFE_INTEGER);
    log.unlocked = natural(v.unlocked, roomIds.length - 1);
    log.area = roomIds.slice(0, log.unlocked + 1).includes(v.area) ? v.area : 'shoal';
    log.collection = Object.keys(cargo).filter(
      (k) => Array.isArray(v.collection) && v.collection.includes(k),
    );
    log.boat = v.boat === true && !!log.levels.ship;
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
      // 旧版存档兼容：已有开箱或返航记录的旧档不再重置新手 3 连抽。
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
  // 保留第一箱的照明与安全返航距离。深处改变箱群走向，深海海域再往下延伸。
  const paths = [
    [
      [147, 301],
      [316, 341],
      [88, 504],
      [310, 551],
    ],
    [
      [135, 294],
      [95, 433],
      [268, 355],
      [300, 547],
    ],
    [
      [163, 310],
      [323, 302],
      [80, 448],
      [200, 568],
    ],
    [
      [140, 298],
      [281, 401],
      [97, 553],
      [344, 545],
    ],
  ];
  const deepSlots = [
    [118, 760],
    [306, 865],
    [130, 1080],
    [302, 1215],
    [142, 1410],
    [298, 1525],
  ];
  const siteNames = { wreck: '密舱', vent: '热泉', ice: '冰柱' };
  const siteKinds = { shoal: 'wreck', vent: 'vent', ice: 'ice', trench: 'ice' };
  function depthAt(area, y) {
    const w = worlds[area] || worlds.shoal;
    const span = max(1, w.height - 156 - 165);
    return round(limit((y - 165) / span, 0, 1) * w.maxDepth);
  }
  function placeSite(area, boxes, beast, pearls, rand, known, worldH) {
    const slots = [];
    const yMin = worldH > 760 ? 440 : 360;
    const yMax = worldH - 200;
    const yStep = worldH > 1080 ? 80 : 50;
    for (let x = 80; x <= 340; x += 52)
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
      for (let x = 80; x <= 340; x += 20)
        for (let y = yMin; y <= yMax; y += 30) {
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
  function spacePearls(pearls, obstacles, worldH) {
    for (const pearl of pearls) {
      const clear = (p) =>
        obstacles.every((o) => dist(o, p) >= 34) &&
        pearls.every((other) => other === pearl || dist(other, p) >= 27);
      if (clear(pearl)) continue;
      search: for (let r = 12; r <= 144; r += 12) {
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6,
            p = { x: round(pearl.x + r * cos(a)), y: round(pearl.y + r * sin(a)) };
          if (p.x < 60 || p.x > 360 || p.y < 255 || p.y > worldH - 170 || !clear(p)) continue;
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
      power = stats(log),
      flip = random() > 0.5;
    // 旧版 0.6 在途快照没有 layout，沿用旧浅屏布局直到本潜结束。
    const layout = log.active && log.active.layout !== 2 ? 1 : 2;
    const worldH = layout === 1 ? 760 : world.height;
    const mapRand = rng(Math.imul(seed - 1, 0x9e3779b1) ^ Math.imul(tier, 0x85ebca6b));
    const path = layout === 1 ? paths[0] : paths[Math.floor(mapRand() * paths.length)];
    const skill = layout === 2 ? combo(log) : null;
    const boxes = [];
    function chest(center, y, kind, trait = '') {
      const id = boxes.length,
        x = round(center + random() * 32 - 16),
        cy = round(y + random() * 26 - 13);
      // 越深处的宝箱价值越高，浅层第一箱保持基础价，深层最高再加 20% 深度溢价。
      const depthRatio = limit((cy - 330) / max(1, worldH - 490), 0, 1);
      const traitMul = trait === 'heavy' ? 1.45 : trait === 'fragile' ? 1.4 : 1;
      const val = round(cargo[kind][1] * world.bonus * (1 + depthRatio * 0.2) * traitMul);
      boxes.push({
        id,
        x: flip ? 420 - x : x,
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
    chest(...path[0], 'plain', '');
    chest(...path[1], 'signal', layout === 2 ? 'glow' : '');
    chest(...path[2], random() < 0.2 ? 'hidden' : 'royal', layout === 2 ? 'bomb' : '');
    chest(...path[3], random() < 0.15 ? 'hidden' : 'royal', pickTrait(2));
    if (layout === 2 && world.boxes > 4) {
      const extra = world.boxes - 4;
      for (let i = 0; i < extra; i++) {
        const slot = deepSlots[i];
        const kind =
          tier >= 3 && i >= extra - 1
            ? 'abyss'
            : tier >= 2 && i === extra - 1
              ? mapRand() < 0.55
                ? 'abyss'
                : 'hidden'
              : mapRand() < 0.45
                ? 'hidden'
                : 'royal';
        chest(slot[0], slot[1], kind, i === extra - 1 ? 'heavy' : pickTrait(i + 3));
      }
    }
    const basePearls = [
      [225, 274],
      [257, 323],
      [173, 382],
      [123, 407],
      [285, 429],
      [330, 478],
      [176, 544],
      [235, 572],
    ];
    if (worldH > 760) {
      for (let y = 660; y <= worldH - 180; y += 115) {
        const px = 95 + ((y * 73) % 230);
        basePearls.push([px, y]);
      }
    }
    const pearls = basePearls.map(([x, y]) => ({
      x: flip ? 420 - x : x,
      y: y + round(14 * random()),
      gone: false,
    }));
    const maxArmor = 4 + tier;
    const top = Math.max(...log.bundle.cards.map((c) => c.rank));
    const prized = top >= 3 ? boxes.reduce((a, b) => (a.value >= b.value ? a : b)).id : -1;
    const beast = {
      x: 191 + random() * 38,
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
      layout === 2 ? placeSite(log.area, boxes, beast, pearls, mapRand, skill === 'scout', worldH) : null;
    if (site) spacePearls(pearls, [...boxes, site], worldH);
    // 深海礁石平台：避开首箱与机关，提供地形绕行与掩体博弈。
    const platforms = [];
    if (layout === 2) {
      const pCount = 1 + tier;
      const obstacles = [
        { x: 210, y: 165 },
        { x: 210, y: 219 },
        ...boxes,
        ...(site ? [site] : []),
      ];
      for (let i = 0; i < pCount; i++) {
        const py = round(370 + ((worldH - 540) * (i + 0.5)) / pCount);
        const w = 104,
          h = 20;
        const candidates = [
          i % 2 === 0 ? 115 : 295,
          210,
          i % 2 === 0 ? 295 : 115,
        ];
        for (const cx of candidates) {
          const x = flip ? 420 - cx : cx;
          const clear = obstacles.every(
            (o) => abs(o.x - x) > w / 2 + 34 || abs(o.y - py) > h / 2 + 34,
          );
          if (clear) {
            platforms.push({ x: x - w / 2, y: py - h / 2, w, h });
            break;
          }
        }
      }
    }
    // 海域专属生态巡逻：浅湾电鳗、神庙熔岩水母、冰渊冰刺河豚、海沟混合编队。
    const patrols = [];
    if (layout === 2) {
      const eCount = 1 + tier;
      for (let i = 0; i < eCount; i++) {
        const py = round(395 + ((worldH - 560) * (i + 0.65)) / eCount);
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
        patrols.push({
          kind,
          x: dir > 0 ? 96 : 324,
          y: py,
          baseY: py,
          minX: 72,
          maxX: 348,
          dir,
          speed: (kind === 'jelly' ? 36 : kind === 'puffer' ? 42 : 52) + tier * 8 + (i % 2) * 8,
          puffed: false,
          cd: 0,
        });
      }
    }
    // 深渊拟态箱：幽光冰渊/无尽海沟深处藏有 1 个伪装宝箱，靠近或照亮后露出獠牙。
    let mimic = null;
    if (layout === 2 && tier >= 2) {
      const mx = flip ? 112 : 308;
      const my = round(worldH - 340);
      if (boxes.every((b) => dist(b, { x: mx, y: my }) >= 65) && (!site || dist(site, { x: mx, y: my }) >= 65)) {
        mimic = { x: mx, y: my, revealed: false, dead: false, cd: 0 };
      }
    }
    // 上升暗流气泡柱：返航时切入可获得强力上浮推力，抵消重货减速。
    const currents = [];
    if (layout === 2) {
      const cCount = tier === 0 ? 1 : 2;
      for (let i = 0; i < cCount; i++) {
        const cx = flip ? (i % 2 === 0 ? 338 : 82) : i % 2 === 0 ? 82 : 338;
        const y2 = round(worldH - 220 - i * 240);
        const y1 = max(250, y2 - (tier === 0 ? 170 : 260));
        currents.push({ x: cx, y1, y2, w: 38 });
      }
    }
    const stashKind = tier >= 3 ? 'abyss' : mapRand() < 0.28 ? 'hidden' : 'royal';
    const hunt = {
      prized,
      echo: top === 4,
      exit: { x: 210, y: 165 },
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
      worldH,
      maxDepth: world.maxDepth,
      site,
      skill,
      seed,
      mods,
      gear: { ...log.levels },
      boat: log.boat,
      power,
      hunt,
      pearls,
      x: 210,
      y: 219,
      hp: power.health,
      o2: power.oxygen,
      ammo: 4,
      angle: atan2(boxes[0].y - 219, boxes[0].x - 210),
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
      const rawWeight = hunt.train.reduce((sum, n) => sum + (n.trait === 'heavy' ? 1.8 : 1), 0);
      const weight = max(0, rawWeight - (skill === 'tide' ? 1 : 0));
      return power.speed / (1 + weight * power.drag);
    }
    function crackFragile() {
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
      // 招牌战术：抛掉爆破箱直接炸伤并长晕大鱼！
      if (last.trait === 'bomb' && !decoy) {
        s.blast = { x: beast.x, y: beast.y, at: s.t };
        beast.hitAt = s.t;
        beast.armor = max(0, beast.armor - 2);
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
        n.x = limit(n.x, 35, 385);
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
        if (e.kind === 'jelly') {
          e.y = e.baseY + sin(s.t * 2.4 + e.baseY) * 18;
        } else if (e.kind === 'puffer') {
          e.puffed = light(e) || dist(s, e) < 88;
        }
        const hitR = e.kind === 'puffer' && e.puffed ? 34 : 28;
        if (e.cd <= 0 && dist(s, e) < hitR) {
          e.cd = 2.6;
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
            // 冰刺河豚膨胀弹开潜水员
            const ang = atan2(s.y - e.y, s.x - e.x);
            s.x = limit(s.x + cos(ang) * 26, 49, 371);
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
      // 深渊拟态箱：靠近或手电照亮后露出獠牙，撞上会惊醒大鱼并扣氧。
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
        (hasGlow ? 1.2 : 1);
      hunt.alert = min(100, hunt.alert + dt * alertRate);
      if (hunt.alert < 100) {
        beast.mode = 'watch';
        return;
      }
      beast.mode = 'chase';
      const baseSpeed = 52 + 13 * n + tier * 9;
      if (beast.lungeRun > 0) {
        // 沿锁定直线平滑高速扑咬（非瞬移），撞到礁石平台会被挡下。
        const stepD = baseSpeed * 2.35 * dt;
        const nx = limit(beast.x + cos(beast.lungeAngle) * stepD, 45, 375);
        const ny = limit(beast.y + sin(beast.lungeAngle) * stepD, 150, worldH - 150);
        if (hitsPlatform(nx, ny, 18)) {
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
        // 原地蓄力锁定直线，玩家可横向闪避或开枪暴击打断。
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
        // 只有近距离（≤135px）才开始蓄力扑咬，不无视距离乱扑。
        if (d <= 135 && d > 54 && beast.lungeCd <= 0) {
          beast.lunge = 0.05;
          beast.lungeAngle = atan2(tail.y - beast.y, tail.x - beast.x);
          beast.angle = beast.lungeAngle;
          s.fx = 'alarm';
          note('巨兽锁定方向蓄力扑咬！横向闪避或开枪打断！');
        }
      }
      if (dist(beast, tail) < 46 && dist(s, hunt.exit) > 60) {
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
        const inCurr = hunt.currents.some(
          (c) => abs(s.x - c.x) <= c.w / 2 + 8 && s.y >= c.y1 && s.y <= c.y2,
        );
        s.inCurrent = inCurr;
        if (inCurr && hunt.train.length) s.usedCurrent = true;
        // 切入上升暗流并向上游动时，获得强力上浮推力，抵消连拖重负！
        const lift = inCurr && dy < 0 ? max(42, power.speed * 0.45) : 0;
        let x = limit(s.x + (dx / len) * v * dt, 49, 371),
          y = limit(s.y + ((dy / len) * v - lift) * dt, 149, worldH - 156);
        // 遇到礁石平台时沿所在半边单调滑出，既产生地形绕路博弈，又绝不卡死震荡。
        const blk = hitPlatform(x, y);
        if (blk) {
          if (!hitsPlatform(s.x, y) && abs(y - s.y) > 0.25 * v * dt) {
            x = s.x;
          } else {
            const side = s.x <= blk.x + blk.w / 2 ? -1 : 1;
            const nx = limit(s.x + side * v * dt, 49, 371);
            if (!hitsPlatform(nx, s.y) && abs(nx - s.x) > 1e-6) {
              x = nx;
              y = s.y;
            } else {
              const alt = limit(s.x - side * v * dt, 49, 371);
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
          a.x = limit(b.x, 35, 385);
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
      hunt.delay = Number.isFinite(h.delay) ? limit(h.delay, 0, 4.2) : 0;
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
    return { s, look, light, move, fire, cut, force, speed, homeTime, value, canUseSite, useSite };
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
    // 濒死保底（参考《潜水员戴夫》）：非主动放弃且连拖 ≥2 箱缺氧时，救援浮标保住第 1 箱，避免全军覆没。
    const salvaged = !safe && !s.abandoned && train.length >= 2 ? [train[0]] : [];
    const kept = safe ? train : salvaged;
    const items = kept.map((n) => n.kind);
    const mul = safe ? haulMultiplier(items.length) : 1;
    const rawIncome = kept.reduce((sum, n) => sum + n.value, 0);
    const baseIncome = round(rawIncome * mul);
    const old = log.unlocked;
    const newRelics = [];
    const reachedDepth = depthAt(log.area, s.maxY || s.y);
    // 结算船坞悬赏任务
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
        clearedBounties.push(bountyMap[id]);
        bountyBonus += bountyMap[id].reward;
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
