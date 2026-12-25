/* 船坞、抽装、商店、图鉴共鸣和深潜共用单个离线存档，和原系列两份存档隔离。 */
(() => {
  'use strict';
  const L = Lantern,
    V = LanternView,
    $ = (id) => document.getElementById(id);
  const deck = $('deck'),
    modal = $('modal'),
    scene = $('scene'),
    keys = new Set();
  const btn = (id, txt, css = '') => '<button id="' + id + '" class="' + css + '">' + txt + '</button>';
  const icon = (id, level = 1) =>
    '<canvas width="64" height="52" data-icon="' + id + '" data-level="' + level + '"></canvas>';
  const coins = (n) => '<span class="coins">' + n + '</span>';
  let log,
    game = null,
    panel = '',
    goal = null,
    drag = null,
    home = false,
    previous = 0,
    lastPaint = 0,
    lastSave = 0,
    lastBeat = 0,
    stale = false,
    stored = true,
    clock = 0,
    receipt = null;
  const tell = (msg) => {
    $('warning').hidden = false;
    $('warning').textContent = msg;
  };
  function read() {
    try {
      return L.normalize(JSON.parse(localStorage.getItem(L.key)));
    } catch {
      return L.newLog();
    }
  }
  log = read();
  function save() {
    if (stale) return;
    if (game) log.active = game.s;
    else delete log.active;
    try {
      const disk = read();
      if (disk.revision > log.revision) {
        stale = true;
        stored = false;
        halt(false);
        tell('另一页已更新航程，请刷新本页接续');
        return;
      }
      log.revision++;
      localStorage.setItem(L.key, JSON.stringify(log));
      stored = true;
    } catch {
      stored = false;
      tell('未能写入本机，进度暂留在本页');
    }
  }
  const play = (id) => SeaAudio.play(id);
  function sound() {
    SeaAudio.setEnabled(log.sound);
    $('sound').textContent = log.sound ? '有声' : '静音';
  }
  function halt(persist = true) {
    keys.clear();
    goal = drag = null;
    home = false;
    if (game) {
      game.s.moving = false;
      if (persist) save();
    }
  }
  function close() {
    if (modal.open) modal.close();
    panel = '';
  }
  function popup(id, title, content) {
    halt(false);
    panel = id;
    modal.dataset.dialog = id;
    modal.innerHTML = '<h2 id="title">' + title + '</h2>' + content;
    V.icons(modal);
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  function tiles() {
    const hand = log.bundle?.cards;
    const count = hand ? hand.length : L.drawCount(log);
    const single = count === 1;
    const cards = hand
      ? hand
          .map(({ id, rank }) => {
            const [name, label, values] = L.loans[id];
            return (
              '<div class="card" data-r="' +
              rank +
              '"><small>' +
              L.grades[rank] +
              '</small>' +
              icon(id, rank > 1 ? 2 : 1) +
              '<b>' +
              name +
              '</b><strong>' +
              label +
              ' +' +
              values[rank] +
              (id === 'tank' ? 's' : '') +
              '</strong></div>'
            );
          })
          .join('')
      : Array.from(
          { length: count },
          (_, i) =>
            '<div class="card mystery">' +
            icon('mystery') +
            '<b>' +
            (single ? '本潜补给箱' : '新手补给 0' + (i + 1)) +
            '</b></div>',
        ).join('');
    return '<div class="cards' + (single ? ' single' : '') + '">' + cards + '</div>';
  }
  function stats() {
    const a = L.stats(log);
    return (
      '<div class="stats">' +
      [
        ['攻击', a.atk],
        ['游速', a.speed],
        ['氧气', a.oxygen + 's'],
        ['照距', a.light],
        ['生命', a.health],
      ]
        .map(([k, v]) => '<span>' + k + '<b>' + v + '</b></span>')
        .join('') +
      '</div>'
    );
  }
  function dock(deal = false) {
    game = null;
    close();
    $('dock').hidden = false;
    $('hud').hidden = true;
    deck.classList.toggle('deal', deal);
    const ready = log.bundle;
    const nextCount = L.drawCount(log);
    const skill = L.combo(log);
    const top = ready ? Math.max(...ready.cards.map((c) => c.rank)) : -1;
    const totalRelics = Object.keys(L.cargo).length;
    const depth = L.worlds[log.area].maxDepth;
    const hint =
      log.unlocked === 0
        ? '带回罗盘解锁 120m 熔火神庙'
        : log.unlocked === 1
          ? '神庙带回金玺/金面解锁 180m 冰渊'
          : log.unlocked === 2
            ? '冰渊带回金面/圣灯解锁 260m 海沟'
            : log.collection.length === totalRelics
              ? '宝物图鉴 5/5 · 全属性已激活'
              : '图鉴共鸣 ' + log.collection.length + '/' + totalRelics;
    deck.innerHTML =
      '<div class="line banner"><span>船坞 · 第 ' +
      (log.trips + 1) +
      ' 潜</span>' +
      btn('bounties', '悬赏', 'link pill') +
      btn('vault', '宝物 ' + log.collection.length + '/' + totalRelics, 'link pill') +
      coins(log.coins) +
      '</div>' +
      '<div class="line"><h2>' +
      (ready ? '本潜补给已就位' : nextCount === 3 ? '首次出航 · 三连补给' : '出航补给 · 单箱抽取') +
      '</h2>' +
      btn('odds', '规则概率', 'link') +
      '</div>' +
      tiles() +
      '<div class="subline' +
      (skill ? ' combo' : '') +
      '">' +
      (top === 4
        ? '红装 · 标记高价箱，首次被咬自动脱身'
        : top === 3
          ? '金装 · 下潜时标记一件高价宝箱'
          : ready
            ? L.combos[skill]
            : nextCount === 3
              ? '首次免费抽 3 件起步 · 后续每潜 1 箱，靠打捞升级'
              : '每潜免费开 1 箱 · 打捞换金币与图鉴永久涨属性') +
      '</div>' +
      stats() +
      '<button id="route" class="route"><span>' +
      L.rooms[log.area] +
      ' · ' +
      depth +
      'm 〉</span><small>' +
      hint +
      '</small></button>' +
      (ready
        ? '<div class="buttons">' +
          btn('store', '装备商店') +
          btn('dive', log.boat ? '驾艇出航' : '潜水出发', 'gold primary') +
          '</div>'
        : '<div class="buttons">' +
          btn('draw', nextCount === 3 ? '免费开启 3 个补给箱' : '免费开启 1 个补给箱', 'gold') +
          '</div>') +
      '<div class="subline">' +
      (top >= 3
        ? L.combos[skill]
        : ready
          ? log.boat
            ? '潜星号 · 载重高，噪声大 · 连拖最高 ×1.38'
            : '连拖 2/3/4 箱收益 ×1.10 / ×1.22 / ×1.38'
          : '先开补给箱，再用打捞金币买永久升级') +
      '</div>';
    V.icons(deck);
    sound();
    V.dock(clock, log);
  }
  function shop(msg = '') {
    if (!log.bundle || game) return;
    const a = L.stats(log);
    const rows = Object.keys(L.prices)
      .map((id) => {
        const l = log.levels[id],
          cost = L.quote(log, id);
        const b = L.stats({ ...log, levels: { ...log.levels, [id]: Math.min(l + 1, L.prices[id].length) } });
        const desc = {
          gun: ['攻击', a.atk, b.atk],
          fin: ['游速', a.speed, b.speed],
          tank: ['氧气', a.oxygen + 's', b.oxygen + 's'],
          lamp: ['照距', a.light, b.light],
          guard: ['生命', a.health, b.health],
          net: ['吸距/减重', a.reach, b.reach],
        }[id];
        const ship = id === 'ship';
        const locked = ship && log.clears < 2;
        const info = ship
          ? locked
            ? '带宝返航 ' + log.clears + '/2 次解锁'
            : l
              ? log.boat
                ? '噪声大，载重极高'
                : '可切换驾驶'
              : '生命 +2，氧气 +5s，游速 +14'
          : desc[0] + ' ' + desc[1] + (cost ? ' → ' + desc[2] : ' (满级)');
        const toggle = ship && l;
        return (
          '<div class="product">' +
          icon(id, Math.min(2, l + 1)) +
          '<div><b>' +
          L.names[id] +
          (ship ? '' : ' · ' + l + '/' + L.prices[id].length + '级') +
          '</b><small>' +
          info +
          '</small></div>' +
          '<button data-buy="' +
          id +
          '" ' +
          (toggle || (!locked && cost && log.coins >= cost) ? 'class="gold"' : 'disabled') +
          '>' +
          (toggle ? (log.boat ? '改潜水' : '开潜艇') : cost ? coins(cost) : '满级') +
          '</button></div>'
        );
      })
      .join('');
    popup(
      'shop',
      '装备商店',
      '<div class="line"><small>永久提升 · 叠加图鉴共鸣 (' +
        log.collection.length +
        '/5)</small>' +
        coins(log.coins) +
        '</div><div class="shop">' +
        rows +
        '</div>' +
        '<div id="shopStatus" role="status">' +
        (msg || '用打捞金币买永久升级，挑战更深海域') +
        '</div>' +
        btn('back', '回船坞', 'gold full'),
    );
  }
  function bounties() {
    const rows = (log.bounties || [])
      .map((id) => L.bountyMap[id])
      .filter(Boolean)
      .map(
        (b) =>
          '<div class="product"><div><b>' +
          b.title +
          '</b><small>' +
          b.desc +
          '</small></div><span class="tag on">+' +
          b.reward +
          ' 金</span></div>',
      )
      .join('');
    popup(
      'bounties',
      '船坞悬赏板',
      '<p class="cap">下潜顺手完成悬赏，结算自动发赏金并刷新新委托。</p><div class="shop">' +
        rows +
        '</div>' +
        btn('back', '回船坞', 'gold full'),
    );
  }
  function vault() {
    const where = {
      plain: '浅湾即可打捞',
      signal: '浅湾中层 · 带回解锁熔火神庙',
      royal: '浅湾密舱 / 熔火神庙 · 解锁冰渊',
      hidden: '深处隐藏箱 · 冰渊带回解锁海沟',
      abyss: '幽光冰渊深处 / 无尽海沟限定',
    };
    const rows = Object.keys(L.cargo)
      .map((k) => {
        const [name, base] = L.cargo[k];
        const buff = L.relicBuffs[k].text;
        const got = log.collection.includes(k);
        return (
          '<div class="product' +
          (got ? '' : ' locked') +
          '">' +
          (got ? icon(k) : '<div class="qmark">?</div>') +
          '<div><b>' +
          (got ? name : '未发现宝物') +
          ' · 基础 ' +
          base +
          ' 金币</b><small>' +
          (got ? '已永久生效：' + buff : '首次带回永久激活：' + buff + '（' + where[k] + '）') +
          '</small></div><span class="tag' +
          (got ? ' on' : '') +
          '">' +
          (got ? '已激活' : '未获得') +
          '</span></div>'
        );
      })
      .join('');
    const recordBar =
      '<div class="cap">历史纪录 · 最深 ' +
      log.bestDepth +
      'm · 单潜最高 ' +
      log.bestHaul +
      ' 金币 · 成功 ' +
      log.clears +
      ' 潜</div>';
    popup(
      'vault',
      '打捞宝物与图鉴',
      recordBar +
        '<p class="cap">带回港自动兑换金币（去商店买永久升级）；每种宝物首次带回永久加属性。</p><div class="shop">' +
        rows +
        '</div>' +
        btn('back', '回船坞', 'gold full'),
    );
  }
  function route() {
    const album = Object.keys(L.cargo)
      .map((k) => {
        const buff = L.relicBuffs[k].text;
        return log.collection.includes(k)
          ? '<span class="got">' + icon(k) + L.cargo[k][0] + '<small>' + buff + '</small></span>'
          : '<span class="unknown"><b>?</b>未带回<small>' + buff + '</small></span>';
      })
      .join('');
    const hints = [
      '深度 60m · 密舱撬开得重宝，也会惊动巨兽',
      log.unlocked >= 1 ? '深度 120m · 热泉补氧装弹 · 收益 ×1.15' : '从沉船浅湾带回潮汐罗盘解锁',
      log.unlocked >= 2 ? '深度 180m · 冰柱冻兽显宝 · 收益 ×1.30' : '从熔火神庙带回金玺或金面解锁',
      log.unlocked >= 3 ? '深度 260m · 极暗深渊圣灯 · 收益 ×1.55' : '从幽光冰渊带回金面或圣灯解锁',
    ];
    popup(
      'map',
      '海域深度与图鉴',
      Object.keys(L.rooms)
        .map(
          (k, i) =>
            '<button class="area" data-sea="' +
            k +
            '" ' +
            (i > log.unlocked ? 'disabled' : '') +
            '>' +
            L.rooms[k] +
            ' · ' +
            L.worlds[k].maxDepth +
            'm' +
            (k === log.area ? ' · 当前' : '') +
            '<small>' +
            hints[i] +
            '</small></button>',
        )
        .join('') +
        '<p class="cap">打捞图鉴共鸣 · ' +
        log.collection.length +
        '/5（带回即永久涨属性）</p><div class="loot five">' +
        album +
        '</div>' +
        btn('back', '回船坞', 'full'),
    );
  }
  function how() {
    popup(
      game ? 'pause' : 'help',
      game ? '暂停探险' : '潜水手册',
      '<p>拖缆功能箱（招牌战术）：宝箱带有「爆破」「辉光」「重宝」「易碎」性格！把爆破箱留在尾巴上，抛给大鱼能直接炸晕 5.2 秒；辉光箱照亮身后暗海；重宝极沉高价；易碎箱无伤带回大涨价。</p>' +
        '<p>停手时间静止，并画出当前氧气的直飞可达圈，方便算好路线或借上升暗流冲刺返航。</p>' +
        '<p>连拖 2 / 3 / 4+ 箱返航，总收益享 ×1.10 / ×1.22 / ×1.38 贪心倍率！拖箱越多越慢，巨兽越凶。</p>' +
        '<p>巨兽追近时会发红蓄力扑咬！蓄力时开鱼枪可触发暴击打断（额外多破 1 甲）。</p>' +
        '<p>青色菱形是海底机关：密舱藏重宝，热泉补氧装弹，冰柱冻住巨兽并显露全图宝箱。</p>' +
        '<p>首次出航免费抽 3 箱起步，后续每潜免费开 1 箱。靠打捞换金币买永久升级，首次带回新宝物还会永久涨属性。</p>' +
        (game?.s.skill ? '<p>本潜特技 · ' + L.combos[game.s.skill] + '</p>' : '') +
        '<p>方向键移动 · 空格开枪 · X 抛箱 · E 机关 · R 返航 · Esc 暂停</p>' +
        (game ? btn('abandon', '放弃本潜', 'full') : '') +
        btn('back', game ? '继续潜水' : '知道了', 'gold full'),
    );
  }
  function result() {
    const r = receipt;
    const loot = r.items.map((k) => '<span>' + icon(k) + L.cargo[k][0] + '</span>').join('');
    const relicLine = r.newRelics?.length
      ? '<p class="buff-note">图鉴激活！永久获得 ' +
        r.newRelics.map((k) => L.cargo[k][0] + '（' + L.relicBuffs[k].text + '）').join(' · ') +
        '</p>'
      : '';
    const mulTag = r.multiplier > 1 ? '<div class="cap">连拖 ' + r.items.length + ' 箱 · 贪心倍率 ×' + r.multiplier.toFixed(2) + '</div>' : '';
    const recordTag =
      r.newHaulRecord || r.newDepthRecord
        ? '<p class="buff-note">★ 刷新纪录：' +
          [
            r.newHaulRecord ? '单潜最高 ' + r.income + ' 金币' : '',
            r.newDepthRecord ? '最深下潜 ' + r.reachedDepth + 'm' : '',
          ]
            .filter(Boolean)
            .join(' · ') +
          '</p>'
        : '';
    const bountyLine = r.clearedBounties?.length
      ? '<p class="buff-note">★ 悬赏达成：' +
        r.clearedBounties.map((b) => b.title + ' +' + b.reward + '金').join(' · ') +
        '</p>'
      : '';
    const salvageNote = r.salvaged
      ? '<p class="buff-note">救援浮标保住了第 1 箱（其余贪心拖箱遗失）</p>'
      : '';
    popup(
      'result',
      !r.safe ? (r.salvaged ? '紧急救援上浮' : '紧急上浮') : r.items.length ? '带宝返航' : '空舱返航',
      '<div class="cap">' +
        L.rooms[log.area] +
        ' · 最深 ' +
        (r.reachedDepth || 0) +
        'm · 游动 ' +
        r.swam.toFixed(1) +
        ' 秒 · 开枪 ' +
        r.shots +
        ' 次</div>' +
        (loot
          ? '<div class="loot">' +
            loot +
            '</div>' +
            mulTag +
            '<big>+ ' +
            r.income +
            ' 金币</big>' +
            salvageNote +
            bountyLine +
            recordTag +
            relicLine
          : '<p>' +
            (r.safe ? '没有拖箱。试着游向灯下的宝箱。' : '本潜拖箱遗失，永久装备和已有金币保留。') +
            '</p>' +
            bountyLine +
            recordTag) +
        '<p>' +
        (r.opened
          ? '新深海航线已开启 · ' + L.rooms[r.opened] + '（最大深度 ' + L.worlds[r.opened].maxDepth + 'm）'
          : r.income
            ? '已存入船坞，共 ' + log.coins + ' 金币。回船坞可开 1 个补给箱并买永久升级。'
            : '已补满氧气，原装备和地图保留。带回一箱即可刷新补给。') +
        '</p>' +
        btn('back', r.income ? '回船坞 · 下一潜' : '回船坞 · 原装备再试', 'gold full'),
    );
  }
  let lastHud = '';
  function launch() {
    close();
    game = L.create(log);
    lastHud = '';
    $('dock').hidden = true;
    $('hud').hidden = false;
    save();
    update();
    V.scene(game.s);
  }
  function finish() {
    const s = game.s;
    receipt = L.settle(log, s);
    if (!receipt) return;
    play(receipt.income ? (receipt.multiplier >= 1.35 ? 'finish' : 'win') : 'miss');
    halt(false);
    dock();
    save();
    result();
  }
  function act(cmd) {
    if (!game || modal.open || stale) return;
    if (cmd === 'siteAction' && !game.canUseSite()) return;
    if (cmd === 'return' && home) {
      halt();
      update();
      return;
    }
    const g = game;
    halt(false);
    if (cmd === 'return') {
      if (g.s.phase === 'caught') {
        if (g.force()) play('miss');
      } else {
        goal = g.s.hunt.exit;
        home = true;
        play('sonar');
      }
    } else if (cmd === 'siteAction' && g.useSite()) play('secret');
    else if (cmd === 'cut' && g.cut()) play(g.s.fx === 'crit' ? 'crit' : 'nudge');
    else if (cmd === 'shoot' && g.fire()) play(g.s.fx === 'crit' ? 'crit' : 'boost');
    save();
    update();
  }
  function update() {
    const { s } = game,
      h = s.hunt,
      b = h.beast,
      caught = s.phase === 'caught',
      cargo = h.train.length;
    const needed = game.homeTime(),
      low = s.o2 < needed + 3;
    const blocked = ['stun', 'bait'].includes(b.mode);
    const oxygen = s.o2.toFixed(1) + 's';
    const depth = L.depthAt(s.mods.biome, s.y);
    const mul = L.haulMultiplier(cargo);
    const fake = s.skill === 'decoy' && !s.cuts;
    const prime = s.skill === 'flare' && !s.shots;
    const nearby = game.canUseSite();
    const lunging = b.mode === 'chase' && b.lunge > 0;
    const help = caught
      ? nearby
        ? '击碎冰柱，可以保住全部拖箱！'
        : fake
          ? '咬住了！放假饵可以保住全部拖箱'
          : s.hp > 1
            ? s.ammo
              ? '咬住了！可开枪、抛尾箱或花生命'
              : '没弹药了，抛尾箱或花生命保货'
            : s.ammo
              ? '最后一血！开枪或抛箱脱身'
              : '最后一血！抛尾箱引开巨兽'
      : s.inCurrent && cargo
        ? '进入上升暗流！向上游可高速冲刺返航！'
        : nearby
        ? {
            wreck: '已靠近密舱！点下方按钮、直接点密舱或按 E 撬开',
            vent: '已靠近热泉！点下方按钮、直接点热泉或按 E 补氧装弹',
            ice: '已靠近冰柱！点下方按钮、直接点冰柱或按 E 击碎冻兽',
          }[s.site.kind]
        : lunging
          ? '巨兽蓄力扑咬！立刻开枪打断暴击！'
        : low
          ? '氧气紧张 · 直返约需 ' + needed.toFixed(1) + 's'
          : home
            ? '正在返航 · 点海面可以改向'
            : s.notice && s.t < s.until
              ? s.notice
              : b.mode === 'chase'
                ? '巨兽追来了！击退或抛箱引开'
                : cargo
                  ? s.skill === 'tide' && cargo === 1
                    ? '首箱不减速 · 再拿一箱享 ×1.10 倍率'
                    : '已拖 ' + cargo + ' 箱 · 贪一箱收益更高，或点返航'
                  : s.site && !s.site.opened && s.t > 3.5
                    ? s.site.seen
                      ? '靠近' + L.siteNames[s.site.kind] + '，可使用一次机关'
                      : '金光是宝箱 · 青色菱形藏着机关'
                    : '拖动游向宝箱 · 越深越值钱';
    const alert = lunging
      ? '扑咬蓄力!'
      : {
          sleep: '巨兽沉睡',
          watch: '警觉 ' + Math.floor(h.alert) + '%',
          chase: '追击 · 护甲 ' + b.armor,
          bait: h.bait?.fake ? '假饵生效' : '诱饵生效',
          stun: b.frozen ? '巨兽冰冻' : '已击退',
        }[b.mode];
    const str = [
      oxygen,
      depth,
      s.hp,
      cargo,
      s.ammo,
      help,
      alert,
      game.value(),
      caught,
      home,
      nearby,
      prime,
      fake,
      lunging,
    ].join('/');
    if (lastHud === str) return;
    lastHud = str;
    $('place').textContent = L.rooms[log.area] + ' · ' + depth + 'm/' + s.maxDepth + 'm';
    const action = $('siteAction');
    action.hidden = !nearby;
    if (nearby) {
      action.dataset.kind = s.site.kind;
      action.textContent = {
        wreck: h.delay ? '撬密舱 · 趁现在偷一箱' : '撬密舱 · 得重宝，会惊动巨兽',
        vent: '用热泉 · 补氧装满弹药',
        ice: '碎冰柱 · 冻住巨兽 4.2s，照亮全图宝箱',
      }[s.site.kind];
    }
    $('hp').textContent = '生命 ' + s.hp + '/' + s.power.health;
    $('oxygen').textContent = oxygen;
    $('tube').firstElementChild.style.width = (100 * s.o2) / s.power.oxygen + '%';
    $('tube').parentElement.classList.toggle('low', low);
    $('danger').textContent = alert;
    $('danger').classList.toggle('alarm', b.mode === 'chase' || lunging);
    const carryNames = h.train.map((n) => L.cargo[n.kind][0]).join('＋');
    const speedPct = Math.round((game.speed() / s.power.speed) * 100);
    const heavyTag = cargo && speedPct < 100 ? ' · ' + speedPct + '%速' : '';
    $('load').textContent =
      (cargo ? carryNames + ' · ' : '空舱 · ') +
      game.value() +
      ' 金币' +
      (mul > 1 ? ' ×' + mul.toFixed(2) : '') +
      heavyTag;
    $('load').classList.toggle('heavy', cargo > 0 && speedPct <= 65);
    $('hint').textContent = help;
    $('shoot').textContent = (lunging ? '打断 ×' : prime ? '强击 ×' : '鱼枪 ×') + s.ammo;
    $('shoot').classList.toggle('gold', lunging && s.ammo > 0);
    $('shoot').disabled = !s.ammo || blocked;
    const tailBox = h.train.at(-1);
    const tailBomb = !fake && tailBox?.trait === 'bomb';
    $('cut').textContent = fake
      ? '放假饵'
      : tailBomb
        ? '引爆尾箱!'
        : tailBox?.trait === 'heavy'
          ? '抛重宝减负'
          : tailBox?.trait === 'glow'
            ? '抛辉光诱敌'
            : cargo
              ? '抛箱 −' + tailBox.value
              : '抛尾箱';
    $('cut').classList.toggle('gold', tailBomb && b.mode !== 'bait');
    $('cut').disabled = !cargo || b.mode === 'bait';
    $('return').textContent = caught ? '保货 −1血' : home ? '停下' : '返航';
    $('return').disabled = caught && s.hp <= 1;
  }
  $('bay').addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el || el.disabled || stale) return;
    SeaAudio.unlock();
    const { id, dataset: d } = el;
    play('ui');
    if (id === 'draw') {
      if (L.draw(log)) {
        save();
        dock(true);
        play(log.bundle.cards.some((c) => c.rank >= 3) ? 'win' : 'secret');
      }
    } else if (id === 'dive' && log.bundle && !game) launch();
    else if (id === 'store') shop();
    else if (id === 'bounties') bounties();
    else if (id === 'vault') vault();
    else if (id === 'route') route();
    else if (
      d.sea &&
      Object.keys(L.rooms)
        .slice(0, log.unlocked + 1)
        .includes(d.sea)
    ) {
      log.area = d.sea;
      save();
      dock();
    } else if (d.buy && panel === 'shop') {
      const k = d.buy;
      if (k === 'ship' && log.levels.ship) {
        log.boat = !log.boat;
        save();
        dock();
        shop(log.boat ? '下一潜驾驶潜星号' : '下一潜使用潜水装备');
      } else if (L.buy(log, k)) {
        play('finish');
        save();
        dock();
        shop(L.names[k] + (k === 'ship' ? '已入坞，随时可换回潜水员' : '已升至 ' + log.levels[k] + ' 级'));
      }
    } else if (id === 'odds')
      popup(
        'odds',
        '补给与成长规则',
        '<p>首次出航免费抽 3 件起步；后续每次带宝返航只提供 1 个免费补给箱。空返、放弃、刷新保留原补给。</p>' +
          '<p>品质概率：普通 72%，精良 22%，稀有 5%，金色 0.9%，红色 0.1%。金装标出高价箱，红装首咬自动脱身。</p>' +
          '<p>成长核心在打捞：连拖 2/3/4+ 箱享 ×1.10 / ×1.22 / ×1.38 收益；用金币在商店买 6 项永久升级；首次带回新宝物永久激活图鉴属性。</p>' +
          '<p>特技一览：' +
          Object.values(L.combos).join('；') +
          '。</p>' +
          btn('back', '知道了', 'gold full'),
      );
    else if (id === 'help' || id === 'pause') how();
    else if (id === 'sound') {
      log.sound = !log.sound;
      sound();
      save();
    } else if (id === 'back') {
      if (game) close();
      else dock();
    } else if (id === 'abandon')
      popup(
        'confirm',
        '放弃本潜？',
        '<p>拖箱会丢失。保留当前补给与地图，回船坞可以重新出发。</p>' +
          btn('quit', '确认放弃', 'full') +
          btn('back', '继续潜水', 'gold full'),
      );
    else if (id === 'quit' && game) {
      game.s.abandoned = true;
      game.s.phase = 'lost';
      finish();
    } else if (id === 'return' && home) {
      halt();
      update();
    } else if (['cut', 'return', 'shoot', 'siteAction'].includes(id)) act(id);
  });
  modal.oncancel = (e) => {
    e.preventDefault();
    if (game) close();
    else dock();
  };
  function point(e) {
    const r = scene.getBoundingClientRect();
    const camY = game ? V.cameraY(game.s) : 0;
    return {
      x: ((e.clientX - r.left) * 420) / r.width,
      y: ((e.clientY - r.top) * 760) / r.height + camY,
    };
  }
  scene.onpointerdown = (e) => {
    if (!game || game.s.phase !== 'dive' || modal.open || stale || drag || e.button !== 0) return;
    halt(false);
    SeaAudio.unlock();
    scene.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, origin: point(e), moved: false };
  };
  scene.onpointermove = (e) => {
    if (!game || !drag || drag.id !== e.pointerId) return;
    const p = point(e);
    if (Math.hypot(p.x - drag.origin.x, p.y - drag.origin.y) > 5) drag.moved = true;
    if (drag.moved) goal = p;
  };
  scene.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId || !game) return;
    if (drag.moved) halt();
    else {
      drag = null;
      const p = point(e);
      const site = game.s.site;
      // 游近密舱/热泉/冰柱后，直接点机关本体就能触发互动。
      if (site && game.canUseSite() && Math.hypot(p.x - site.x, p.y - site.y) <= 52) {
        act('siteAction');
        return;
      }
      goal = p;
    }
  };
  scene.onpointercancel = () => halt();
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || !game || modal.open || stale) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      how();
      return;
    }
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      keys.add(e.key);
      home = false;
      goal = null;
    } else if (['Space', 'KeyR', 'KeyX', 'KeyE'].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) act({ Space: 'shoot', KeyX: 'cut', KeyR: 'return', KeyE: 'siteAction' }[e.code]);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (keys.delete(e.key) && !keys.size) halt();
  });
  window.addEventListener('blur', () => halt());
  window.addEventListener('pagehide', () => {
    if (game) halt();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) halt();
  });
  function step(dt, now) {
    const { s } = game,
      h = s.hunt;
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 3.8);
    let dx = +keys.has('ArrowRight') - keys.has('ArrowLeft'),
      dy = +keys.has('ArrowDown') - keys.has('ArrowUp');
    if (goal) {
      dx = goal.x - s.x;
      dy = goal.y - s.y;
      dt = Math.min(dt, Math.hypot(dx, dy) / game.speed());
    }
    const n = s.grabbed,
      prev = h.beast.mode,
      o2 = s.o2;
    s.fx = '';
    if ((dx || dy) && s.phase === 'dive') {
      const moved = game.move(dx, dy, dt);
      if (s.phase === 'home' || s.phase === 'lost') {
        finish();
        return;
      }
      if (s.fx === 'alarm' || s.fx === 'lunge') play('alarm');
      else if (h.beast.mode === 'chase' && prev !== 'chase') play('alarm');
      if (s.grabbed > n) play('secret');
      else if (s.o2 > o2) play('pin2');
      if ((h.beast.mode === 'chase' || s.o2 < 5.5) && now - lastBeat > (h.beast.lunge > 0 ? 450 : 880)) {
        lastBeat = now;
        play('heartbeat');
      }
      if (s.phase === 'caught' || !moved || (goal && Math.hypot(goal.x - s.x, goal.y - s.y) < 1)) {
        if (drag && s.phase !== 'caught') {
          goal = null;
          s.moving = false;
        } else halt();
      }
      if (now - lastSave > 350 || n !== s.grabbed) {
        lastSave = now;
        save();
      }
    } else s.moving = false;
  }
  function frame(now) {
    const dt = previous ? Math.min(0.08, (now - previous) / 1000) : 0;
    previous = now;
    if (!document.hidden && !modal.open && !stale) {
      clock += dt;
      if (game) {
        game.s.t += dt;
        step(dt, now);
        if (game) {
          update();
          if (now - lastPaint >= 30) {
            V.scene(game.s, goal);
            lastPaint = now;
          }
        }
      } else if (now - lastPaint >= 40) {
        V.dock(clock, log);
        lastPaint = now;
      }
    }
    requestAnimationFrame(frame);
  }
  window.lanternState = () => structuredClone({ log, run: game?.s || null, panel, receipt, stored, home });
  sound();
  if (log.active) launch();
  else dock();
  requestAnimationFrame(frame);
})();
