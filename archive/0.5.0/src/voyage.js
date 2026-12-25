/* 遗迹探险的默认入口。经典挑战通过同页 #classic 独立运行。 */
(function voyage() {
  'use strict';
  // 两套模式使用同一个文件和原路径。切换时释放各自事件与动画循环。
  window.addEventListener('hashchange', () => location.reload());
  if (location.hash === '#classic') return;
  const $ = (id) => document.getElementById(id);
  const view = DiveView.create($('sea')),
    modal = $('modal'),
    body = $('dialogBody');
  const old = DiveSave.load(),
    log = ReefLog.load(old);
  const { rules, relics } = Depths;
  let keeper = null,
    guardianView = null;
  const { abilities, signals, choices, freshSeed } = DivePlan;
  const hullNames = ['潜星 07', '铁鳍号', '玄鲸号'];
  const clawNames = ['牵引爪', '双联爪', '震荡双爪'];
  // 已出发的旧航次沿用原布局回放，避免把旧坐标投到新地图上。
  const atDock = () => !(log.moves.length || log.chain || log.damage || log.hold.length);
  if (!log.expedition && atDock()) {
    log.expedition = true;
    log.seed = freshSeed(log.stage);
  }
  if (!log.biome) log.biome=Depths.home(log.stage);
  // 旧入口可从港口切回，绝不把在途的操作重放给另一种控制方式。
  if(location.hash==='#arcade'&&atDock())log.controls='arcade';
  let pilot=null, area, drivingPointer=null, lastCourseSave=0;
  const keys=new Set();
  let offers = [],
    selected = 0,
    lastHealth,
    portResult = null;
  const pad = (n) => String(n).padStart(2, '0');
  const animalNames = { whale: '幼鲸', turtle: '海龟', ray: '星鳐' };
  const themes = ['沉船浅海', '极光湾', '暮光海沟'];
  const themeOpen = (i) =>
    !i ||
    (i === 1
      ? old.echoes.some(Boolean) || log.bestCombo >= 5
      : old.rescue[2] || log.collection.includes('eye') || log.records[2].combo);
  if (!themeOpen(log.theme)) log.theme = 0;
  let engine,
    s,
    room,
    panel = '',
    tool = 'dash',
    effects = [],
    preview = null,
    focus = null,
    pointer = null,
    last = 0,
    lastUi = '',
    saved = true;
  let notice = '',
    until = 0;
  const sound = (name) => SeaAudio.play(name);
  const maxHp = () => Depths.maxHull(log);
  const hull = () => Math.max(0, maxHp() - Depths.damage(log, s, room));
  const guard = () => log.boons.includes('ward') && !s.damage;
  const meter = (hp, shield = false) =>
    `<span class="life ${hp <= 1 ? 'critical' : ''}" role="meter" aria-label="船体生命" aria-valuemin="0" aria-valuemax="${maxHp()}" aria-valuenow="${hp}"><span class="heart" aria-hidden="true"></span><span class="cells">${Array.from({ length: maxHp() }, (_, i) => `<span class="${i < hp ? 'filled' : ''}"></span>`).join('')}</span>${hp}/${maxHp()}${shield ? '<em>盾</em>' : ''}</span>`;
  const bonus = () => [...room.bonus, ...(log.boons.includes('fortune') ? [room.chest] : [])];
  const powers = () => log.boons.map((id) => abilities[id][0]).join(' · ');
  const cargo = () => Depths.aboard(log, s, room);
  const save = () => {
    saved = ReefLog.write(log);
  };
  const active = () => !panel && s.phase === 'aim';
  const chance = (chain) => Math.round(Depths.odds(chain) * 100) + '%';
  const partner = () => s.chest && s.star && s.locks > 0;
  const draw = () => view.draw(engine, log.theme);
  const stash = (items) =>
    `<div class="relics">${[...new Set(items)].map((id) => `<figure><canvas data-relic="${id}" width="88" height="74"></canvas>${relics[id][0]}${items.filter((k) => k === id).length > 1 ? ' ×' + items.filter((k) => k === id).length : ''}</figure>`).join('')}</div>`;
  function setSound() {
    SeaAudio.setEnabled(log.sound);
    $('sound')
      .querySelector('use')
      .setAttribute('href', log.sound ? '#sound-on' : '#sound-off');
    $('sound').title = log.sound ? '关闭音效' : '开启音效';
    $('sound').setAttribute('aria-label', $('sound').title);
  }
  function resetAim() {
    preview = focus = pointer = null;
    tool = 'dash';
    notice = '';
    until = 0;
  }
  function message(text, seconds = 2) {
    notice = text;
    until = s.t + seconds;
  }
  function start() {
    panel = '';
    keys.clear();
    drivingPointer=null;
    if (modal.open) modal.close();
    last = 0;
    resetAim();
    effects = [];
    lastUi = '';
    lastHealth = undefined;
    portResult = null;
    guardianView = keeper = null;
    room = Depths.room(log.stage, log.roll, log.perk, log.chain, log.expedition ? log.seed : 0, log.cursed);
    const { hullLevel, clawLevel, boons } = log;
    if(log.controls==='arcade')log.biome='legacy';
    const helm=log.biome!=='legacy';
    area=Depths.region(log);
    document.getElementById('game').classList.toggle('driving',helm);
    $('sea').setAttribute('aria-label',helm?'拖动驾驶，点亮点靠近。方向键移动，空格搜寻。':'点击水中目标冲刺，按住拖动预览。方向键选择，空格行动。');
    engine = ReefRun.create(log.stage, Depths.gear(log), log.seed, log.perk, room.danger, {
      event: room.event,
      ...(helm?{pilot:true,biome:log.biome}:{}),
      tide: Depths.countSeals(log) === 3 && !log.tideSpent,
      livery: log.livery,
      hullLevel,
      clawLevel,
      boons,
    });
    s = engine.state;
    s.vault = room.vault;
    s.treasure = room.main;
    s.signalTreasure = room.bonus[0];
    pilot=helm?Helm.create(engine):null;
    engine.draw = (ctx, l, r) => {
      ReefView.draw(ctx,s,l,r,preview,effects);
      if (pilot&&!['free','won'].includes(s.phase)) DiveFog.draw(ctx,s,l,r);
    };
    // 操作逐一回放，不重复计入收获。即使动画中刷新也能落到同一决策点。
    let done = 0;
    for (const m of log.moves) {
      if (!hull() || !(pilot||engine).act(...m)) break;
      if(s.phase!=='aim') engine.step(8);
      pilot?.refresh();
      engine.drainEvents();
      done++;
    }
    log.moves.length = done;
    keeper = Shrine.restore(log, s, room);
    $('stage').textContent = pad(log.stage + 1);
    $('place').textContent = pilot ? area.name : room.vault ? room.name : '营救' + animalNames[s.animal];
    save();
    update();
    draw();
    if (keeper && !keeper.outcome.finished) enterShrine();
    else if (s.phase === 'won') found();
    else if (!hull()) bank();
    else if(pilot?.unpacking())showLocker();
  }
  function update() {
    const ready = s.phase === 'aim',
      free = s.phase === 'free' || s.phase === 'won';
    const canCall = partner();
    const text = hint();
    const status = [
      text,
      s.phase,
      s.locks,
      s.moving, s.highlight, s.regionReady,
      s.energy,
      s.clawLeft,
      s.signal,
      guard(),
      s.pearls,
      s.star,
      s.chest,
      s.turns,
      s.eel?.countdown,
      s.eel?.alive,
      hull(),
      tool,
      !!focus,
      log.hold.length,
    ].join('/');
    if (lastUi === status) return;
    lastUi = status;
    const hp = hull();
    if (hp !== lastHealth || $('nodes').dataset.status !== [s.locks, guard()].join('/')) {
      $('nodes').innerHTML =
        meter(hp, guard()) + `<span>金锁 ${s.totalLocks - s.locks}/${s.totalLocks}</span>`;
      $('nodes').dataset.status = [s.locks, guard()].join('/');
      if (lastHealth !== undefined && lastHealth !== hp) {
        $('nodes')
          .querySelector('.life')
          .classList.add(hp < lastHealth ? 'hurt' : 'healed');
      }
      lastHealth = hp;
    }
    $('dockBtn').hidden = !atDock() || !ready;
    $('dockBtn').classList.toggle(
      'afford',
      ['hull', 'claw'].some(
        (k) => Depths.cost(log, k) > 0 && log.parts >= Depths.cost(log, k) && (k !== 'claw' || s.gear),
      ),
    );
    const event = signals[room.event];
    const reward = s.signal
      ? bonus()
          .map((id) => relics[id][0])
          .join(' · ')
      : '';
    const line = !event
      ? '本航次 · 查看设备'
      : s.signal && log.cursed
        ? '已收 ' + bonus().length + ' 件 · 点此查看'
        : s.signal
          ? '已收 ' + reward
          : event.join(' · ');
    $('signalTag').textContent =
      (log.cursed && !free
        ? (s.eel?.alive ? '咒珠 · 退鳗' : '咒珠 · 待过关') + '  '
        : log.rift
          ? '金棺  '
          : '') + line;
    $('signalTag').disabled = !ready;
    $('signalTag').classList.toggle('taken', s.signal);
    $('signalTag').classList.toggle('hiddenPrize', s.signal && bonus().includes('eye'));
    $('reefHint').textContent = text;
    const warning = s.eel?.alive && s.eel.warning && !free;
    $('reefCount').innerHTML =
      `<span>珍珠 ${s.pearls}</span><strong>${s.star ? '★' : '☆'} 海星</strong>` +
      `<span class="${warning ? 'danger' : ''}">${free ? '已清场' : !s.eel?.alive ? '电鳗已退' : warning ? '下次放电！' : s.eel.countdown + ' 步后放电'}</span>`;
    $('dash').disabled = !ready;
    $('dash').setAttribute('aria-pressed', String(tool === 'dash'));
    $('dash').querySelector('span').textContent = tool !== 'dash' ? '冲刺' : focus ? '出发' : '瞄准';
    if(pilot){
      const target=pilot.target(s.highlight);
      $('dash').querySelector('span').textContent=tool!=='dash'?'取消':target?(target.kind==='gate'&&!s.vault?'救援':Helm.labels[target.kind]):'探测';
    }
    $('undo').disabled = free || (pilot?undoIndex()<0:!s.turns);
    $('claw').hidden = s.gear < 1;
    $('claw').disabled = !ready || !s.clawReady;
    $('claw').setAttribute('aria-pressed', String(tool === 'claw'));
    $('claw').querySelector('span').textContent = s.clawReady
      ? s.clawMax === 2
        ? '双爪 ×' + s.clawLeft
        : '牵引爪'
      : '冷却';
    $('pulse').hidden = !s.pulseUnlocked;
    $('pulse').disabled = !ready || s.energy < 4;
    $('pulse').querySelector('span').textContent =
      s.energy >= 4 ? (tool === 'pulse' ? '释放' : '声波') : `${s.energy}/4`;
    $('pulse').classList.toggle('charged', s.energy >= 4);
    $('summonTide').hidden = !s.mods.tide;
    $('summonTide').disabled = !ready || !s.tideReady || (s.chest && (!room.event || s.signal));
    $('summonTide').textContent = s.tideUsed ? '已唤' : '唤潮';
    $('partner').hidden = !canCall;
    $('partner').disabled = !ready;
    $('returnPort').disabled = !ready;
    $('returnPort').classList.toggle('valuable', cargo().includes('eye'));
    $('returnPort').classList.toggle('critical', hp === 1);
    const count = cargo().length;
    $('returnPort').textContent = '撤离' + (count ? ' ' + (count > 99 ? '99+' : count) : '');
    $('returnPort').setAttribute('aria-label', '撤离 · ' + count + ' 件在舱');
  }
  function hint() {
    if (pilot && s.phase==='aim'){
      if(tool==='claw')return '点亮点隔空抓取，近身搜寻可回爪';
      if(tool==='pulse')return preview?.ids.length ? '再点声波，震开周围目标' : '附近无目标，点取消';
      if(s.moving)return !s.locks?'靠近下方遗迹，也可以继续寻宝':'拖动转向 · 沿途吸珠，移动不耗回合';
      if(s.highlight===-2)return s.vault?'可以开门，或留下继续搜宝':'点救援解网，或留下继续搜宝';
      if(notice&&s.t<until&&!s.eel?.warning)return notice;
      const kind=pilot.target(s.highlight)?.kind;
      if(s.eel?.alive&&s.eel.warning&&s.locks&&!guard()&&kind!=='eel')return '下步放电！靠近红鳗击退或撤离';
      if(kind==='chest')return s.pearls>=4?'宝箱暗藏夹层 · 珍珠可挡一次雷':'宝箱有夹层，先集 4 珠可挡雷';
      if(kind==='signal')return signals[room.event][0]+' · '+signals[room.event][1];
      if(kind==='eel')return '点退鳗，解除本层放电威胁';
      if(kind==='ice'||kind==='vent')return area.hint+' · 秘宫加一步';
      if(kind==='burst')return '引爆海胆，收走周围一圈';
      if(kind==='star')return '海星配宝箱，可召伙伴解锁';
      if(kind==='lock')return '点解锁，全部解开可进下层';
      if(!s.locks)return s.vault?'门已开！去下方石门或再搜一圈':'锁已开！靠近被困的'+animalNames[s.animal];
      if(!s.turns)return '点金光靠近，拖动开船，沿途吸珠';
      if(partner())return '宝箱和海星集齐！可召唤伙伴';
      return '点金光靠近 · 探测照亮附近宝物';
    }
    if(pilot && s.phase==='search')return s.combo>=2?s.combo+' 连击！':'正在搜寻…';
    if (!s.locks)
      return s.vault ? '石门开了！发现' + relics[room.main][0] : animalNames[s.animal] + '脱险了！';
    if (s.phase === 'friend') return '同伴来了！';
    if (s.phase === 'tide') return '巨章来援！同时搜寻信号和宝箱';
    if (s.phase !== 'aim')
      return s.combo >= 2 ? s.combo + ' 连击！' : s.phase === 'claw' ? '正在牵引' : '潜艇出发！';
    if (tool === 'pulse')
      return preview?.ids.length ? '再点释放，震开光圈内的目标' : '附近没有目标，点冲刺取消';
    if (focus) return '再点出发，或点水中其他位置';
    if (tool === 'claw') return s.clawRadius ? '点水中目标，震开周围一圈' : '点目标隔空抓取，冲刺后恢复';
    if (notice && s.t < until && !s.eel?.warning) return notice;
    if (hull() === 1 && s.eel?.alive && !guard())
      return s.eel.warning ? '仅剩一血！先击退电鳗或撤离' : '只剩一血，先击退电鳗或回港';
    if (s.eel?.alive && s.eel.warning) return guard() ? '护盾能挡下这次电击' : '快撞电鳗！也可以开门或撤离';
    if (partner())
      return (room.chest === 'eye' ? '隐藏款！' : '') + relics[room.chest][0] + '入舱，可召唤伙伴';
    if (!s.turns && log.cursed) return '净化咒珠，先击退电鳗再过关';
    if (!s.turns && s.tideReady) return '唤潮可取宝箱和信号，每趟一次';
    if (!s.turns && log.boons.length)
      return powers() + '就绪 · ' + (log.rift ? '通关加开金棺' : '撞金锁或搜信号');
    if (!s.turns)
      return !s.vault
        ? '撞开金锁，解救被困的' + animalNames[s.animal]
        : s.stage === 0
          ? '点目标冲刺，先搜宝箱或发光信号'
          : '点目标冲刺，按住拖动可预览';
    if (s.chest && !s.star)
      return (room.chest === 'eye' ? '隐藏款！' : '') + relics[room.chest][0] + '入舱，找海星可召唤伙伴';
    if (!s.signal && !log.rift && room.event && s.stage > 0) return '收取发光信号，通关后可进秘宫';
    if (!s.combo) return '可撤回或点「瞄准」找反弹路线';
    if (s.energy >= 4 && s.pulseUnlocked) return '声波充满，可震开附近目标';
    if (!s.chest && s.star) return '再找到宝箱，就能召唤伙伴';

    if (s.gear && s.clawReady) return '牵引爪就绪，可隔空抓取';
    return '点红海胆连爆，撞水母能反弹';
  }
  function show(name, title, info, content, close = true) {
    halt();
    panel = name;
    pointer = preview = focus = null;
    last = 0;
    $('closeBtn').hidden = !close;
    body.innerHTML =
      `<div class="kicker">${info}</div><h2 id="heading">${title}</h2>` +
      content +
      (saved ? '' : '<p class="tip">存储不可用，本次进度仅在页面内保留。</p>');
    for (const c of body.querySelectorAll('canvas[data-relic]')) {
      RelicArt.item(c.getContext('2d'), c.dataset.relic, c.width / 2, c.height / 2, 0.6, 1);
    }
    modal.dataset.panel = name;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    (close ? $('closeBtn') : body.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  }
  function dismiss() {
    if (!panel || $('closeBtn').hidden) return;
    panel = '';
    last = 0;
    resetAim();
    modal.close();
    update();
  }
  const btn = (id, txt, style = 'ghost') => `<button id="${id}" class="full ${style}">${txt}</button>`;
  const pair = (a, b) => `<div class="pair">${a}${b}</div>`;
  function pause() {
    show(
      'pause',
      '探险暂停',
      hullNames[log.hullLevel] + ' · ' + room.name,
      (pilot ? '<p class="story">拖动驾驶，松手停船。点金光驶近，再点目标或底部按钮搜寻。移动与探测安全，近身操作能给爪充能。撞开全部金锁后，靠近下方石门或大鱼完成探索。</p>' : `<p class="story">点目标冲刺，也可按住拖动看反弹路线，松手出发。撞红海胆能连爆，碰水母会反弹。每次行动后都能撤回。</p>`) +
        `<p class="story">找齐宝箱和海星召唤伙伴。电鳗只在你行动后蓄电，击退它能解除威胁。船体用尽会自动上浮，只保住最先入舱的${log.perk === 'eye' ? '两' : '一'}件。</p>` +
        (pilot?'<p class="story">首次开门可进秘宫。以后搜信号、入裂隙或启动热泉和冰晶都能进。解开夹层前集四颗珍珠，可挡一次雷。夹层结算后不能撤回开箱。</p>':'<p class="story">首层过关可进秘宫。之后搜信号或走裂隙可挑战巨章。</p>') +
        `<p class="tip">方向键${pilot?'驾驶':'切目标'}，空格行动，C 切爪，S 声波，T 唤潮，Z 撤回。</p>` +
        btn('resume', '继续探索', 'gold') +
        pair(btn('routeMap', '航线'), btn('logbook', '遗物图鉴')),
    );
  }
  function route() {
    const idle = active() || (panel === 'pause' && s.phase === 'aim');
    const canTravel = idle && atDock();
    const list = rules.names
      .map(
        (name, i) =>
          `<button data-room="${i}" class="row ${s.stage === i ? 'active' : ''}" ${canTravel && i <= log.cleared ? '' : 'disabled'}><b>${pad(i + 1)}</b>${i === 2 ? '海龟救援' : name}<small>${pilot?Depths.regions[Depths.home(i)].name+' · ':''}${i < log.cleared ? '已探明' : i === log.cleared ? '可探索' : '未探明'}</small></button>`,
      )
      .join('');
    show(
      'reefMap',
      '遗迹航线',
      '最深探明 ' + log.cleared + ' 层',
      btn('classic', '经典打捞 · 第 ' + (old.index + 1) + ' 关') +
        (canTravel ? '' : '<p class="tip">安全撤离后可重访旧址。切换经典模式会保留本次探索。</p>') +
        (canTravel ? btn('switchDrive',pilot?'切到弹射玩法':'切到自由驾驶','gold') : '') +
        list +
        (log.cleared >= 5
          ? `<button class="row" data-room="${log.cleared}" ${canTravel ? '' : 'disabled'}>继续深潜<small>第 ${log.cleared + 1} 层</small></button>`
          : '') +
        `<div class="scenes"><h3>更换海景</h3><div>${themes.map((name, i) => `<button class="ghost" data-sea="${i}" aria-pressed="${i === log.theme}" ${themeOpen(i) ? '' : 'disabled'}><i></i>${name}</button>`).join('')}</div></div>` +
        '<p class="tip">五连击过关解锁极光湾，完成第三层或带回金面解锁暮光海沟。</p>',
    );
  }
  function book() {
    show(
      'book',
      '遗物图鉴',
      `已带回 ${log.collection.length} / ${Object.keys(relics).length} · 最高 ${log.bestCombo} 连击`,
      (cargo().length ? `<h3>本次在舱 · 未入库</h3>${stash(cargo())}${riskLine()}` : '') +
        `<p class="tip">本层宝箱隐藏款概率 ${chance(log.chain)}。只有带回港的遗物才能永久使用。</p>` +
        setStatus() +
        Object.entries(relics)
          .map(([id, [name, desc]]) =>
            id === 'eye' && !log.collection.includes(id)
              ? '<div class="logEntry"><b>？</b><div>沉城秘宝 · 未发现<small>连续深入，出现概率会上升。</small></div></div>'
              : `<div class="logEntry"><canvas width="88" height="74" data-relic="${id}"></canvas><div>${name} · ${log.collection.includes(id) ? '已入库' : '待收集'}<small>${desc}</small></div></div>`,
          )
          .join('') +
        btn('resume', '返回探索'),
    );
  }
  function riskLine() {
    const items = cargo(),
      keep = log.perk === 'eye' ? 2 : 1;
    const lost = items.slice(keep),
      parts = Depths.salvage(log, items);
    const warning = !items.length
      ? '尚未装入遗物'
      : lost.includes('eye')
        ? '零血丢 ' + lost.length + ' 件含金面'
        : lost.length
          ? '零血会丢 ' + lost.length + ' 件'
          : '当前收获已受保护';
    return `<div class="risk">${meter(hull(), guard())}<span>${warning}</span></div><div class="yield">${items.length} 件在舱 · 返港可拆 ${parts} 零件</div>`;
  }
  function choose(i) {
    const offer = offers[i];
    if (!offer) return;
    selected = i;
    for (const b of body.querySelectorAll('[data-path]'))
      b.setAttribute('aria-pressed', String(+b.dataset.path === i));
    const next = log.boons.length === 2 ? '替换' + abilities[log.boons[0]][0] : '能力至返港';
    const hp = hull() - Number(offer.rift);
    // 只有已花费的探宝声呐能读取两条航线的实际宝箱内容。
    const scan = $('scanLoot');
    if (scan && log.scanned) {
      scan.hidden = true;
      for (const [idx, pick] of offers.entries()) {
        const scene = Depths.room(log.stage + 1, pick.roll, log.perk, log.chain + 1, pick.seed);
        const line = body.querySelector('[data-scan="' + idx + '"]');
        line.hidden = false;
        line.textContent =
          '箱 · ' + relics[scene.chest][0] + (pick.rift ? ' / 棺 · ' + relics[scene.riftLoot][0] : '');
      }
    }
    const forecast = log.scanned
      ? offer.rift
        ? '金棺已探明 · 通关才能带走'
        : '宝箱已探明 · 记得开箱'
      : offer.rift
        ? '过关开金棺 · 1/3 出金面'
        : '宝箱出金面 ' + chance(log.chain + 1) + ' · 进场不扣血';
    $('forecast').innerHTML =
      `<b>${forecast}</b><br>入场 ${hp}/${maxHp()} 血 · ${offer.danger} 步放电 · ${next}`;
    $('nextReef').textContent = offer.rift
      ? '花 1 血进裂隙 · 开金棺'
      : '再探一层 · ' + (pilot?Depths.regions[offer.biome].name:offer.vault ? rules.names[(s.stage + 1) % 5] : '大鱼救援');
  }
  function scanLoot() {
    if (panel !== 'found' || !Depths.scan(log, s)) return;
    save();
    if (!log.scanned) {
      $('scanLoot').disabled = true;
      $('scanLoot').textContent = '零件不足，余额已同步';
      return;
    }
    sound('sonar');
    choose(selected);
  }
  // 开门后才会进入秘宫。略过它不影响主图的奖励、路线或撤离。
  function enterShrine() {
    if (!keeper) keeper = Shrine.enter(log, s, room);
    if (!keeper || keeper.outcome.finished) return;
    save();
    sound('sonar');
    guardianView = ShrineView.create(keeper, {
      show,
      save,
      sound,
      meter,
      finish: () => {
        guardianView = null;
        lastHealth = undefined;
        lastUi = '';
        update();
        found();
      },
    });
  }
  function shrineEntry() {
    const seal = area.seal;
    if (s.chamber?.finished) {
      if (!s.chamber.claimed) return '<p class="quest">已离开秘宫 · 原有收获保留</p>';
      return (
        '<p class="goldDrop">' +
        relics[seal][0] +
        '已入舱' +
        (s.chamber.bound ? ' · 下潜带咒珠，回港丢咒珠' : '') +
        '</p>'
      );
    }
    if (!Depths.openGate(log, s)) return '<div class="quest">搜信号'+(area.done?'、启动机关':'')+'或走裂隙可进秘宫</div>';
    return `<button id="enterShrine"><canvas width="88" height="74" data-relic="${seal}"></canvas><span>挑战${area.boss}<small>${relics[seal][0]} · ${s.regionReady?'机关加 1 步':log.collection.includes(seal) ? '可拆零件' : '未入库'}</small></span><strong>进入 〉</strong></button>`;
  }
  function setStatus() {
    const count = Depths.countSeals(log);
    return `<div class="setStatus"><b>深海三印 · ${count}/3</b><span>${count === 3 ? '唤潮已解锁 · 每趟一次' : count === 2 ? '秘宫多一步 · 集齐可唤潮' : '集两印多一步，集三印可唤潮'}</span></div>`;
  }
  function found() {
    const brief = {
      claw: pilot?'隔空取物，近身搜寻后恢复':'隔空取物，冲刺后恢复',
      bell: '四颗珍珠可发动声波',
      compass: '装配后吸引远处珍珠',
      lamp: '装配后放电延迟一步',
      jade: pilot?'装配后提升航速':'装配后冲得更远，多弹一次',
    };
    const main = relics[room.main],
      haul = cargo().slice(log.hold.length);
    offers = choices(log, hull(), !!s.chamber?.bound);
    sound('win');
    const cards = offers
      .map(
        (o, i) =>
          `<button data-path="${i}" aria-pressed="${i === 0}" class="${o.rift ? 'redPath' : ''}"><span>${o.rift ? '裂隙 −1 血 · 金棺' : '平潜 · 不扣血'}</span><strong>${pilot? Depths.regions[o.biome].name:signals[o.event][0]}</strong>${pilot?'<small>'+signals[o.event][0]+' · '+relics[Depths.regions[o.biome].seal][0]+'</small>':''}<b>${abilities[o.boon][0]}</b><small>${abilities[o.boon][1]}</small><small data-scan="${i}" hidden></small></button>`,
      )
      .join('');
    show(
      'found',
      haul.includes('eye')
        ? '隐藏款 · 日蚀金面'
        : room.vault
          ? '发现' + main[0]
          : animalNames[s.animal] + '带来了' + main[0],
      '第' + (log.stage + 1) + '层 · ' + s.bestCombo + '连击' + (log.rift ? ' · 金棺已开' : ''),
      stash(haul) +
        (log.rift ? `<div class="goldDrop">金棺中藏着${relics[room.riftLoot][0]}</div>` : '') +
        (log.cursed
          ? `<div class="goldDrop">${Depths.cleansed(log, s) ? '黑潮珠已净化 · 已入舱' : '未能退鳗，咒珠碎裂'}</div>`
          : '') +
        (!log.collection.includes(room.main)
          ? `<p class="tech">${main[0]} · ${brief[room.main] || main[1]}</p>`
          : '') +
        riskLine() +
        shrineEntry() +
        (log.bestChain < 3
          ? `<div class="quest">${log.chain >= 2 ? '现在回港可解锁幽潮涂装' : '连过 3 层回港解锁幽潮 · ' + (log.chain + 1) + '/3'}</div>`
          : '') +
        btn('bank', '带回 ' + cargo().length + ' 件 · 靠港改装', 'gold') +
        `<div class="forkTitle">选下层航线，获得本航次能力</div><div class="fork">${cards}</div><div id="forecast"></div>` +
        (log.hullLevel && (log.parts >= 2 || log.scanned)
          ? '<button id="scanLoot">花 2 零件 · 探明两路宝箱与金棺</button>'
          : '') +
        btn('nextReef', '再探一层'),
      false,
    );
    choose(0);
  }
  function askReturn() {
    if (!active()) return;
    const items = cargo();
    show(
      'extract',
      items.length ? '带着收获回港？' : '结束这次下潜？',
      room.name + ' · 第 ' + (log.stage + 1) + ' 层',
      (items.length ? stash(items) : '') +
        riskLine() +
        '<p class="story">返港修满船体，本趟临时能力消失。下次从本层重新探索。' +
        (log.rift ? '此时撤离会放弃未开的金棺。' : '') +
        (log.cursed ? '黑潮珠尚未净化，此时撤离会失去它。' : '') +
        '</p>' +
        btn('bank', '确认撤离', 'gold') +
        btn('resume', '再搜一会儿'),
    );
  }
  function gearOptions() {
    const options = [
      ['', '原装', '不额外装配'],
      ...log.collection
        .filter((id) => relics[id][2])
        .map((id) => [relics[id][2], relics[id][3], relics[id][1]]),
    ];
    if (options.length === 1) return '';
    return `<div id="gearBar">${options.map(([id, name]) => `<button class="ghost" data-perk="${id}" aria-pressed="${id === log.perk}">${name}</button>`).join('')}</div><p id="gearNote">${options.find(([id]) => id === log.perk)?.[2] || '选择一件配件，下一潜生效'}</p>`;
  }
  function shipInfo(active = false) {
    const hp = active ? hull() : maxHp();
    const claw = Depths.gear(log) ? clawNames[log.clawLevel] : '爪位待解锁';
    return `<div class="shipInfo"><canvas id="shipModel" width="256" height="144"></canvas><div><b>${hullNames[log.hullLevel]}</b>${meter(hp, active && guard())}<small>${claw} · ${log.parts} 零件</small></div></div>`;
  }
  function model() {
    ReefView.ship($('shipModel'), log.hullLevel, log.clawLevel, log.perk, log.boons, log.livery);
  }
  function manifest() {
    if (!active()) return;
    const event = signals[room.event];
    show(
      'manifest',
      '本趟航程',
      '已连续深入 ' + log.chain + ' 层',
      shipInfo(true) +
        (pilot?`<h3>${area.name} · ${area.boss}</h3><p class="tech">${s.regionReady?area.done+'，秘宫多一步':area.hint+(area.done?'，可开秘宫并多打一步':'')}。开箱前集齐 4 颗珍珠可抵挡一次暗雷。</p>`:'') +
        (event
          ? `<h3>${event[0]} · ${s.signal ? '已收取' : '未搜索'}</h3><p class="tech">${
              s.signal
                ? bonus()
                    .map((id) => relics[id][0])
                    .join(' · ')
                : '搜寻发光信号，' + event[1] + '。可用爪或爆破触发。'
            }</p>`
          : '') +
        (log.rift ? '<p class="goldDrop">裂隙 · 通关加开金棺，1/3 概率出金面</p>' : '') +
        (log.cursed ? '<p class="goldDrop">咒珠使电鳗加快蓄电。击退它并过关才能将黑潮珠收入舱内。</p>' : '') +
        (s.mods.tide ? '<p class="tech">唤潮 · 取回信号和宝箱，占用一步，每趟一次。</p>' : '') +
        '<h3>本航次能力</h3>' +
        (log.boons.length
          ? log.boons.map((id) => `<p class="tech">${abilities[id].join(' · ')}</p>`).join('')
          : '<p class="tech">通关后选航线获得，最多两项，返港清空。</p>') +
        (log.perk
          ? '<p class="tech">在用配件 · ' + Object.values(relics).find((r) => r[2] === log.perk)[1] + '</p>'
          : '') +
        (cargo().length ? stash(cargo()) + riskLine() : '') +
        btn('resume', '继续探索', 'gold'),
    );
    model();
  }
  function workshop(note = '') {
    if (!atDock()) return;
    const result = portResult;
    const row = (key, description, name, locked) => {
      const price = Depths.cost(log, key);
      return `<button class="modify" data-upgrade="${key}" ${locked || !price || log.parts < price ? 'disabled' : ''}>
        <span><b>${name}</b><small>${locked ? '带回第一层的机关爪' : description}</small></span><strong>${locked ? '未解锁' : !price ? '满级' : price + ' 零件'}</strong></button>`;
    };
    const unlocked = log.collection.some((k) => relics[k][2]);
    const loadout = result?.fresh
      .filter((id) => id === 'claw' || id === 'bell')
      .map((id) => relics[id][0])
      .join('、');
    const haul =
      result?.keep.length && !note
        ? `<details class="tripLoot" ${new Set(result.keep).size <= 4 && window.innerHeight > 670 ? 'open' : ''}><summary>战利品 · ${new Set(result.keep).size} 种${result.fresh.includes('eye') ? ' · 隐藏金面' : ''}</summary>${stash(result.keep)}</details>`
        : '';
    show(
      'port',
      note || (result ? (result.forced ? '紧急上浮' : '安全返港') : '船坞改装'),
      result ? `带回 ${result.keep.length} 件 · 新发现 ${result.fresh.length} 件` : '潜星船坞 · 永久升级',
      haul +
        (result?.lost && !note ? `<p class="goldDrop">遗失 ${result.lost} 件，已入库物品保留</p>` : '') +
        (loadout && !note ? '<p class="tech">新解锁 · ' + loadout + '</p>' : '') +
        shipInfo() +
        (Depths.countSeals(log) ? setStatus() : '') +
        (result?.fresh.includes('orb') && !note
          ? '<p class="goldDrop">黑潮珠入库 · 拿海星，秘宫可碎印</p>'
          : '') +
        (log.bestChain >= 3
          ? `<button id="paint" aria-pressed="${log.livery}">${log.livery ? '幽潮涂装 · 切换原色' : '已解锁幽潮 · 装上涂装'}</button>`
          : `<div class="quest">一趟过 3 层回港解锁幽潮 · 最佳 ${log.bestChain}/3</div>`) +
        `<p class="yield">${!note && result?.parts ? '重复遗物已拆成 ' + result.parts + ' 个零件' : '重复品拆 1 零件 · 金面、黑潮珠拆 3 个'}</p>` +
        row(
          'hull',
          log.hullLevel < 2
            ? '生命 ' + maxHp() + ' → ' + (maxHp() + 1) + (log.hullLevel ? ' · 重型船身' : ' · 解锁鉴宝声呐')
            : '船体生命上限 5',
          '船体 · ' + hullNames[Math.min(2, log.hullLevel + 1)],
          false,
        ) +
        row(
          'claw',
          [log.controls==='helm'?'可连抓两次，近搜补满':'可连抓两次，冲刺补满', '每爪震开附近目标', '双次抓取并连锁爆破'][log.clawLevel],
          '机械爪 · ' + clawNames[Math.min(2, log.clawLevel + 1)],
          !Depths.gear(log),
        ) +
        btn(
          'sail',
          `满血出发 · ${log.controls==='helm'?Depths.region(log).name:Depths.room(log.stage, 0).vault ? rules.names[log.stage % 5] : '大鱼救援'}`,
          'gold',
        ) +
        (unlocked ? '<div class="forkTitle">随船配件 · 任选一件</div>' + gearOptions() : '') +
        btn('harborMap', '选择航线'),
      false,
    );
    model();
  }
  function bank() {
    const seed = freshSeed(log.stage + Number(s.phase === 'won'), room.event);
    portResult = Depths.bank(log, s, room, Math.random(), seed);
    save();
    sound(portResult.forced ? 'miss' : 'finish');
    workshop();
  }
  function desc() {
    const pick = offers[selected];
    if (panel === 'found' && pick && Depths.descend(log, s, room, pick.roll, pick.seed, pick.boon, pick.rift,pick.biome))
      start();
  }
  // 鼠标或触屏可以直接点目标，也可按住预览。瞄准会吸附到近邻，方便小屏操作。
  function snap(p) {
    const near = s.nodes
      .filter((n) => !n.gone)
      .map((n) => ({ n, d: Math.hypot(n.x - p.x, n.y - p.y) }))
      .filter(({ n, d }) => d <= (n.kind === 'pearl' ? 13 : 24))
      .sort((a, b) => a.d - b.d);
    return near[0]?.n || p;
  }
  function aim(p) {
    const { x, y } = p === focus ? p : snap(p);
    preview = { mode: tool, x, y, ...engine.predict(tool, x, y) };
  }
  function action(mode, x = 0, y = 0) {
    if (!active()) return;
    SeaAudio.unlock();
    halt();
    if (!(pilot||engine).act(mode, x, y)) {
      message('请点水中目标，不消耗次数');
      return;
    }
    Helm.record(log.moves,[mode,x,y]);
    save();
    resetAim();
    update();
  }
  function undoIndex(){
    if(!pilot)return log.moves.length-1;
    for(let i=log.moves.length-1;i>=0;i--){
      const mode=log.moves[i][0];
      if(mode==='pack'||mode==='dig')return -1;
      if(mode!=='sail'&&mode!=='ping')return i;
    }
    return -1;
  }
  function showLocker(){
    LockerView.show(s.locker,{show});
  }
  function openCell(value){
    const move=value==='pack'?['pack',0,0]:['dig',Number(value),0];
    if(!pilot?.act(...move))return;
    log.moves.push(move);
    save();
    if(pilot.unpacking()){
      sound(s.locker.cells[s.locker.last]?.mine?'miss':s.locker.phase==='full'?'win':'secret');
      showLocker();
      return;
    }
    const count=s.locker.loot.length;
    panel='';
    modal.close();
    lastUi='';
    resetAim();
    message(count?'夹层带出 '+count+' 件！可以撤离':'原宝箱已入舱，继续探索');
    update();
    draw();
  }
  function halt(){
    keys.clear();
    drivingPointer=null;
    if(pilot&&s.moving){pilot.stop();save();}
  }
  function interact(){
    if(!active())return;
    const n=pilot.target(s.highlight);
    if(n===Helm.gate)action('open');
    else if(n)action('search',n.x,n.y);
    else{
      action('ping');
      message('声呐探测 · 点亮点靠近，不耗回合',1.4);
      sound('sonar');
    }
  }
  function drive(dt,now){
    if(!pilot||s.phase!=='aim')return;
    const dx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
    const dy=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
    if(dx||dy)pilot.steer({x:s.x+80*dx,y:s.y+80*dy});
    if(s.moving){
      const m=pilot.advance(dt);
      if(m){
        Helm.record(log.moves,m);
        if(!s.moving||now-lastCourseSave>220){save();lastCourseSave=now;}
      }
    }
    pilot.refresh();
  }
  function undo() {
    if (panel || !s.turns || (!pilot&&!s.locks)) return;
    const index=undoIndex();
    if(index<0)return;
    log.moves.length=index;
    start();
    message('已撤回，选个方向再试');
  }
  function selectNext(dir = 1) {
    if (!active()) return;
    if (tool === 'pulse') resetAim();
    const targets = s.nodes.filter((n) => !n.gone && n.kind !== 'pearl' && n.kind !== 'spring');
    if (!targets.length) return;
    const idx = targets.indexOf(focus);
    if (idx === -1) {
      const locks = targets.filter((n) => n.kind === 'lock');
      focus = locks.find((n) => engine.predict(tool, n.x, n.y).ids.includes(n.id));
      // 直线路径被挡时，寻找可击中锁的反弹路线，不用玩家碰运气。
      if (!focus && tool === 'dash') {
        for (let i = 0; i < 72; i++) {
          const p = {
            x: s.x + 100 * Math.cos((i * Math.PI) / 36),
            y: s.y + 100 * Math.sin((i * Math.PI) / 36),
          };
          const ids = engine.predict(tool, p.x, p.y).ids;
          if (locks.some((n) => ids.includes(n.id))) {
            focus = p;
            break;
          }
        }
      }
      focus ||= targets[0];
    } else focus = targets[(idx + dir + targets.length) % targets.length];
    aim(focus);
    update();
  }
  function dashButton() {
    if (!active()) return;
    if (tool !== 'dash') {
      resetAim();
      update();
      return;
    }
    if(pilot){ interact();return; }
    if (focus) action(tool, focus.x, focus.y);
    else selectNext();
  }
  function claw() {
    if (!active() || !s.clawReady) return;
    halt();
    const use = tool !== 'claw';
    resetAim();
    if (use) tool = 'claw';
    update();
  }
  function pulse() {
    if (!active() || s.energy < 4 || !s.pulseUnlocked) return;
    halt();
    if (tool === 'pulse') {
      if (preview?.ids.length) action('pulse');
      else resetAim();
      return;
    }
    resetAim();
    tool = 'pulse';
    aim(s);
    update();
  }
  function notify(e) {
    const t = e.kind;
    if(t==='vent'||t==='ice')message(area.done+'！秘宫多一步',3);
    if (t === 'chest')
      message((room.chest === 'eye' ? '隐藏款！' : '捞到') + relics[room.chest][0] + '！可以撤离入库', 3);
    if (t === 'eel') message('电鳗被击退！这片水域安全了');
    if (t === 'signal')
      message(
        (bonus().includes('eye') ? '隐藏款！' : signals[room.event][0] + '！') +
          '遗物 +' +
          bonus().length +
          (room.event === 'repair' && Depths.damage(log, s, room) < Depths.damage(log, s, {})
            ? ' · 生命 +1'
            : ''),
        3,
      );
    if (t === 'shock')
      message(
        log.boons.includes('ward') && s.damage === 1
          ? '护盾碎了！挡住一次电击'
          : '电击！艇体 −1，可撤回或撤离',
      );
    if (t === 'star' && !s.chest) message('海星发亮了，找宝箱召唤伙伴');
    const cue = {
      search:'magnet', vent:'boost', ice:'secret', dash: 'nudge',
      claw: 'magnet',
      pulse: 'sonar',
      wall: 'ui',
      spring: 'pin2',
      burst: 'boost',
      chest: 'secret',
      signal: 'secret',
      nova: 'boost',
      lock: 'catch',
      star: 'pin3',
      free: 'secret',
      eel: 'boost',
      shock: 'miss',
      friend: 'sonar',
      tide: 'boost',
    }[t];
    if (cue) sound(cue);
    else if (t === 'pearl') sound('pin' + (1 + ((e.combo - 1) % 3)));
  }
  $('game').classList.add('voyage');
  $('reefTools').hidden = false;
  $('route').setAttribute('aria-label', '航线、海景和经典打捞');
  $('journal').title = '遗物图鉴';
  $('journal').setAttribute('aria-label', '遗物图鉴');
  $('sea').setAttribute('aria-label', '点击水中目标冲刺，按住拖动预览。方向键选择，空格行动。');
  function coord(e) {
    return view.point(e.clientX, e.clientY);
  }
  $('sea').onpointerdown = (e) => {
    if (!active() || pointer != null || e.button !== 0 || tool === 'pulse') return;
    SeaAudio.unlock();
    focus = null;
    pointer = e.pointerId;
    $('sea').setPointerCapture(pointer);
    if(pilot&&tool==='dash'){
      keys.clear();
      drivingPointer={origin:coord(e),drag:false};
      return;
    }
    aim(coord(e));
  };
  $('sea').onpointermove = (e) => {
    if (!active() || tool === 'pulse' || focus || (pointer != null && e.pointerId !== pointer)) return;
    if(pilot&&tool==='dash'){
      if(pointer!=null&&drivingPointer){
        const p=coord(e), o=drivingPointer.origin;
        if(Math.hypot(p.x-o.x,p.y-o.y)>6)drivingPointer.drag=true;
        if(drivingPointer.drag)pilot.steer(p);
      }
      return;
    }
    if (pointer != null || e.pointerType === 'mouse') aim(coord(e));
  };
  $('sea').onpointerleave = () => {
    if (pointer == null && !focus && tool !== 'pulse') preview = null;
  };
  $('sea').onpointercancel = () => {
    halt();
    pointer = null;
    preview = null;
  };
  $('sea').onpointerup = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    const p = coord(e);
    preview = null;
    if(pilot&&tool==='dash'){
      if(!drivingPointer||!active())return;
      const drag=drivingPointer.drag;
      drivingPointer=null;
      if(drag||p.y<125||p.y>633){halt();return;}
      const target = DiveFog.gateHit(s,p) ? Helm.gate : p;
      const n=pilot.near(target);
      if(n&&n.id===s.highlight)interact();
      else {
        notice='';
        pilot.steer(target,true);
        update();
      }
      return;
    }
    if (p.y < 113 || p.y > 637) return;
    const n = pilot&&tool==='claw' ? pilot.near(p)||p : snap(p);
    action(tool, n.x, n.y);
  };
  $('dash').onclick = dashButton;
  $('undo').onclick = undo;
  $('pulse').onclick = pulse;
  $('claw').onclick = claw;
  $('summonTide').onclick = () => action('tide');
  $('partner').onclick = () => action('friend');
  $('returnPort').onclick = askReturn;
  $('dockBtn').onclick = () => {
    if (active() && atDock()) workshop();
  };
  $('signalTag').onclick = manifest;
  $('pauseBtn').onclick = pause;
  $('journal').onclick = book;
  $('route').onclick = route;
  $('sound').onclick = () => {
    log.sound = !log.sound;
    setSound();
    save();
    SeaAudio.unlock();
    sound('ui');
  };
  const actions = {
    resume: dismiss,
    switchDrive:()=>{
      if(!atDock())return;
      log.controls=pilot?'arcade':'helm';
      log.biome=Depths.home(log.stage);
      if(location.hash==='#arcade') history.replaceState(null,'',location.href.split('#')[0]);
      start();
    },
    enterShrine,
    scanLoot,
    paint: () => {
      if (panel !== 'port' || log.bestChain < 3) return;
      log.livery = !log.livery;
      save();
      $('paint').textContent = log.livery ? '幽潮涂装 · 切换原色' : '已解锁幽潮 · 装上涂装';
      $('paint').setAttribute('aria-pressed', String(log.livery));
      model();
    },
    bank,
    nextReef: desc,
    sail: start,
    routeMap: route,
    logbook: book,
    classic: () => {
      location.hash = 'classic';
    },
    harborMap: () => {
      start();
      route();
    },
  };
  body.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    SeaAudio.unlock();
    sound('ui');
    const d = b.dataset;
    if(panel==='locker'){
      if(d.dig!==undefined)openCell(d.dig);
      return;
    }
    if (panel === 'shrine') {
      if (d.stone !== undefined) guardianView.move(+d.stone);
      else if (d.ritual !== undefined) guardianView.move(d.ritual);
      return;
    }
    if (d.path !== undefined) choose(+d.path);
    else if (d.upgrade !== undefined && panel === 'port') {
      const before = log[d.upgrade + 'Level'];
      if (Depths.upgrade(log, d.upgrade)) {
        save();
        sound('win');
        workshop(
          log[d.upgrade + 'Level'] > before
            ? '改装完成 · ' + (d.upgrade === 'hull' ? hullNames[log.hullLevel] : clawNames[log.clawLevel])
            : '改装状态已同步',
        );
      }
    } else if (d.room !== undefined) {
      Object.assign(log, {
        biome:Depths.home(+d.room),
        stage: +d.room,
        expedition: true,
        seed: freshSeed(+d.room, room.event),
        roll: Math.random(),
      });
      start();
    } else if (d.sea !== undefined) {
      log.theme = +d.sea;
      save();
      dismiss();
      draw();
    } else if (d.perk !== undefined) {
      log.perk = d.perk;
      save();
      for (const choice of body.querySelectorAll('[data-perk]'))
        choice.setAttribute('aria-pressed', String(choice === b));
      model();
      $('gearNote').textContent = Object.values(relics).find((r) => r[2] === d.perk)?.[1] || '不额外装配';
    } else actions[b.id]?.();
  };
  $('closeBtn').onclick = dismiss;
  modal.oncancel = (e) => {
    e.preventDefault();
    dismiss();
  };
  modal.onclick = (e) => {
    if (e.target === modal) dismiss();
  };
  window.addEventListener('keydown', (e) => {
    if (panel === 'shrine' && guardianView) return guardianView.key(e);
    if (panel || e.ctrlKey || e.altKey || e.metaKey) return;
    if (pilot && e.key.startsWith('Arrow')){
      e.preventDefault();
      if(!active())return;
      if(tool!=='dash')resetAim();
      drivingPointer=null;
      keys.add(e.key);
      if(!e.repeat)drive(.045,performance.now());
      return;
    }
    if(e.repeat)return;
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      selectNext(['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1);
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (tool === 'pulse') pulse();
      else if(pilot){
        if(tool==='claw'){
          const n=pilot.near(s,500);
          if(n&&n!==Helm.gate) action('claw',n.x,n.y);
        } else interact();
      }
      else if (focus) action(tool, focus.x, focus.y);
      else selectNext();
    }
    if (e.code === 'KeyP' || e.code === 'Escape') pause();
    if (e.code === 'KeyC') claw();
    if (e.code === 'KeyZ') undo();
    if (e.code === 'KeyS') pulse();
    if (e.code === 'KeyT' && !$('summonTide').disabled) action('tide');
    if (e.code === 'KeyF' && partner()) action('friend');
  });
  window.addEventListener('keyup',e=>{
    if(keys.delete(e.key)&&!keys.size)halt();
  });
  window.addEventListener('blur',halt);
  window.addEventListener('pagehide',()=>{if(pilot&&s.moving)save();});
  function loop(now) {
    if (panel === 'shrine' && !document.hidden) guardianView?.frame(now);
    if (!panel && !document.hidden) {
      const dt=last ? Math.min(0.1, (now - last) / 1000) : 0;
      engine.step(dt);
      drive(dt,now);
      effects = effects.filter((e) => s.t - e.time < 1.6);
      for (const e of engine.drainEvents()) {
        effects.push(e);
        notify(e);
      }
      update();
      draw();
      if (s.phase === 'won') found();
      else if (!hull() && s.phase === 'aim') bank();
      else if(pilot?.unpacking())showLocker();
    }
    last = now;
    requestAnimationFrame(loop);
  }
  window.addEventListener('resize', () => {
    view.resize();
    draw();
  });
  document.addEventListener('visibilitychange', () => {
    last = 0;
    if (document.hidden && !panel) pause();
  });
  window.diveState = () => ({
    ...structuredClone(s),
    mode: 'reef',
    panel,
    tool,
    theme: log.theme,
    hull: panel === 'port' ? maxHp() : hull(),
    maxHull: maxHp(),
    parts: log.parts,
    guardian: panel === 'shrine' ? structuredClone(keeper.state) : null,
    cursed: log.cursed,
    sealCount: Depths.countSeals(log),
    tideSpent: log.tideSpent || (panel !== 'port' && s.tideUsed),
    bestChain: log.bestChain,
    livery: log.livery,
    scanned: log.scanned,
    hullLevel: log.hullLevel,
    clawLevel: log.clawLevel,
    boons: [...log.boons],
    rift: log.rift,
    chain: log.chain,
    hold: panel === 'port' ? [] : cargo(),
    collection: [...log.collection],
    saved,
  });
  setSound();
  start();
  requestAnimationFrame(loop);
})();
