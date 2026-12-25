/* 浏览器控制器。所有视图共享一个引擎，弹窗期间冻结模拟。 */
(() => {
  'use strict';
  if (location.hash !== '#classic') return;
  const $ = (id) => document.getElementById(id);
  const { levels, create } = SalvageEngine;
  const view = DiveView.create($('sea')),
    dialog = $('modal'),
    body = $('dialogBody');
  const save = DiveSave.load();
  const pad = (n) => String(n).padStart(2, '0');
  const end = levels.length - 1;
  const unlocked = (i) => i === 0 || !!save.best[i - 1];
  const medal = (n) => '★'.repeat(Math.max(1, 4 - n)) + '☆'.repeat(Math.min(2, n - 1));
  let engine,
    state,
    panel = '',
    lastTime = 0,
    saved = true,
    lastButton = null,
    returnTo = '';
  let lastStatus = '', dive = null, rescue = null, pilot = false, unlock = '';
  const themes = ['沉船浅海', '极光湾', '暮光海沟'];
  const echoCount = () => save.echoes.filter(Boolean).length;
  const escort = () => echoCount() >= 3;
  const themeOpen = i => i === 0 || (i === 1 && echoCount() > 0) || (i === 2 && !!save.rescue[2]);
  const secret = ['它敲了三下舷窗。黑匣子里多出一段鲸歌。', '声呐里的第三道回声，原来是它的心跳。', '尾鳍上缠着一小段橙色绳结，和艇上一模一样。', '它领着我绕过船尾。那张旧海图上，多出了一条回家的线。', '一群鳐鱼排成了 07，接着游向海面。'];
  const draw = () => view.draw(engine, save.theme);
  SeaAudio.setEnabled(save.sound);
  function persist() {
    saved = DiveSave.write(save);
  }
  // 自动化只能读取快照，不提供跳关或写状态的接口。
  window.diveState = () => ({
    ...structuredClone(state),
    theme: save.theme,
    slow: save.slow,
    shield: dive?.shield,
    panel,
    round: dive?.round,
    air: dive?.air,
  });
  function soundIcon() {
    $('sound')
      .querySelector('use')
      .setAttribute('href', save.sound ? '#sound-on' : '#sound-off');
    let label = save.sound ? '关闭音效' : '开启音效';
    $('sound').title = label;
    $('sound').setAttribute('aria-label', label);
  }
  function drawItem(canvas, index) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    Sprites.loot(ctx, index, canvas.width / 2, canvas.height / 2, 0.3, 1.97);
  }
  function helm(left, right, active = 0) {
    for (const [id, dir, label] of [['port',-1,left],['starboard',1,right]]) {
      const button = $(id);
      const side = dir === -1 ? state.left : state.right;
      button.querySelector('span').textContent = label;
      const pulling = state.mode === 'spread';
      const usable = rescue == null ? !state.shift : pulling ? !side.pulled :
        state.mode === 'aim' && side.status === 'idle' && !side.blocked;
      button.disabled = !usable;
      button.classList.toggle('lit', usable && (rescue == null ? dir === active : pulling || side.ready));
    }
  }
  // 驾驶支线用同一组左右按钮，完全绕过吊钩和触底判定。
  function pilotStart() {
    if (!save.best[0]) return;
    if (dialog.open) dialog.close();
    panel = '';
    dive = rescue = null;
    pilot = true;
    lastTime = 0;
    lastStatus = '';
    engine = ChannelEscape.create();
    state = engine.state;
    engine.draw = (ctx, left, right) => EscapeArt.draw(ctx, state, left, right);
    $('game').classList.add('piloting');
    $('route').setAttribute('aria-label','暂停航道逃生');
    $('nodes').classList.remove('tanks');
    $('place').textContent = '航道逃生';
    $('meters').textContent = '船体';
    $('goalType').textContent = '珍珠';
    $('countLabel').textContent = '已通过';
    $('sea').setAttribute('aria-label','驾驶潜艇，点左右半屏或方向键换道，到达出口');
    $('drop').hidden = $('reel').hidden = $('magnet').hidden = $('sonar').hidden = true;
    $('helm').hidden = false;
    for (const [id,label] of [['port','向左'],['starboard','向右']]) {
      $(id).querySelector('span').textContent = label;
      $(id).classList.remove('lit');
      $(id).disabled = false;
    }
    updatePilot();
    draw();
  }
  function updatePilot() {
    const s = state;
    const crash = s.hitAt != null && s.t - s.hitAt < 0.85;
    const key = [s.phase,s.hull,s.passed,s.pearls,s.lane,crash].join('/');
    if (lastStatus === key) return;
    lastStatus = key;
    $('stage').textContent = pad(Math.min(s.passed+1,s.gates.length));
    $('nodes').innerHTML = s.gates.map((g,i) => '<i class="'+ (g.passed ? g.hit?'damage':'passed' : i===s.passed?'here':'')+'"></i>').join('');
    $('meters').textContent = '船体 ' + s.hull + '/3';
    $('objective').textContent = s.pearls + ' / ' + s.pickups.length;
    $('shots').textContent = s.passed + ' / ' + s.gates.length;
    $('hint').classList.toggle('warn',crash);
    $('hint').textContent = s.phase === 'ready' ? '点左右启动并换道，穿过亮灯缺口' :
      crash ? '擦到礁石！船体受损' : s.passed === s.gates.length ? '已通过礁区，驶向出口！' :
      s.passed === 0 ? '每点一次换一条道，避开礁石' :
      ['左','中','右'][s.lane] + '航道 · 先避礁，顺路收集珍珠';
  }
  function pilotEnd() {
    const ok = state.phase === 'won';
    const score = state.hull * 100 + state.pearls * 10;
    if (ok) {
      save.escapeBest = Math.max(save.escapeBest,score);
      persist();
    }
    SeaAudio.play(ok ? 'finish' : 'miss');
    open('won','<p class="kicker">侧推航行 · 潜星 07</p><h2 id="heading">'+(ok?'冲出暗礁！':'船体破损，已上浮')+'</h2>'+
      '<div class="fact">穿过 '+state.passed+' / '+state.gates.length+' 道　珍珠 '+state.pearls+' / '+state.pickups.length+'</div>'+
      (ok?'<h3>'+(state.hull===3?'无损抵达 · ':'')+score+' 分</h3><p class="tip">每格剩余船体 100 分，每颗珍珠 10 分。</p>':
      '<p class="story">看准下一排的亮灯缺口。提前点两下，可以从最左边直接切到最右边。</p>')+
      '<p class="tip">最佳 '+save.escapeBest+' 分'+(saved?'':' · 成绩仅本页保留')+'</p>'+
      '<button class="gold full" id="retryEscape" autofocus>再开一次</button><button class="ghost full" id="leave">返回主线</button>',false);
  }
  function update() {
    if (pilot) return updatePilot();
    const s = state;
    if ($('shots').textContent !== pad(s.attempts)) $('shots').textContent = pad(s.attempts);
    if (rescue != null) {
      const key = [s.hint,s.mode,s.leftLabel,s.rightLabel,s.left.ready,s.right.ready,s.left.status,s.right.status].join('/');
      if (lastStatus === key) return;
      lastStatus = key;
      $('hint').textContent = s.hint;
      $('hint').classList.remove('warn');
      $('helm').hidden = false;
      $('reel').hidden = $('drop').hidden = true;
      helm(s.leftLabel, s.rightLabel);
      return;
    }
    const ready = s.phase === 'aim', scan = s.scan > 0, falling = s.phase === 'down';
    const steering = falling && s.thruster, gate = !dive && s.index === 4;
    const reel = s.phase === 'up' && s.y >= 310 && !s.boost;
    const golden = reel && s.y >= 345 && s.y <= 465;
    const turn = gate && steering && !s.shift && s.y >= 385 && s.y <= 463;
    if (reel) $('reel').style.setProperty('--needle', (594-s.y)/284*100+'%');
    let hint = s.level.hint;
    if (s.miss) hint = s.miss.reason;
    else if (ready) {
      if (gate) hint = '先过右侧上门，再左推穿下门';
      else if (s.index === 3 && !s.magnet) hint = '开启磁力，穿左门隔栅吸起日志';
      else if (scan) hint = '看虚线落点，对准后放钩';
      else if (s.index === 3) hint = '磁力已开启，穿过左侧缺口';
      else if (s.index === 0) hint = '对准黑匣子放钩，试着串起三颗珠';
    } else if (falling) {
      if (s.shift) hint = (s.shift.dir < 0 ? '已向左推' : '已向右推') + ' · 连响 ' + s.combo + ' / 3';
      else if (gate) hint = turn ? '现在左推！穿过下方缺口' : s.y < 385 ? '先过上门，准备左推' : '快向左推！';
      else if (!steering) hint = '连响 ' + s.combo + ' / 3 · 回收时看金色区';
      else hint = '可向左或右推一次 · 连响 ' + s.combo + ' / 3';
    } else if (s.boost === 'perfect') hint = s.combo === 3 ? '三连完美！星鳐现身' : '完美收缆！';
    else if (s.boost || !reel) hint = '已夹住，自动收缆中';
    else hint = golden ? '现在点！加速收缆' : s.y > 465 ? '指针进入金色区时点加速' : '已夹住，自动收缆中';
    const key = [hint, s.attempts, s.phase, Math.ceil(s.cooldown), s.magnet, scan, reel, golden, !!s.shift,turn].join('/');
    if (lastStatus === key) return;
    lastStatus = key;
    $('hint').textContent = hint;
    $('hint').classList.toggle('warn', !!s.miss || turn || golden);
    $('drop').hidden = steering;
    $('helm').hidden = !steering;
    if (steering) helm('左推', '右推', turn ? -1 : 0);
    $('reel').hidden = !reel;
    $('drop').disabled = !ready && !reel;
    $('drop').classList.toggle('lit', golden);
    $('drop').querySelector('span').textContent = ready ? '放钩' : falling ? '下潜' : reel ? '加速' : s.boost === 'perfect' ? '完美' : '收钩';
    $('sonar').disabled = !ready || s.cooldown > 0;
    $('sonar').classList.toggle('on', scan);
    $('sonar').querySelector('span').textContent = scan ? '扫描' : s.cooldown > 0 ? Math.ceil(s.cooldown) + ' 秒' : '声呐';
    $('magnet').disabled = !ready;
    $('magnet').classList.toggle('on', s.magnet);
    $('magnet').setAttribute('aria-pressed', String(s.magnet));
    $('magnet').querySelector('span').textContent = s.magnet ? '已通电' : '磁力';
  }
  function start(i, run = null, mission = null) {
    if (!levels[i] || !unlocked(i)) return;
    panel = '';
    if (dialog.open) dialog.close();
    pilot = false;
    $('game').classList.remove('piloting');
    $('countLabel').textContent = '已放钩';
    dive = run;
    rescue = mission;
    unlock = '';
    engine = rescue != null ? ReefRescue.create(rescue) : dive ? SalvageEngine.challenge(dive.round, dive.seed) : create(i, !!save.best[0]);
    state = engine.state;
    if (!dive && rescue == null) {
      save.index = i;
      persist();
    }
    lastStatus = '';
    lastTime = 0;
    $('stage').textContent = pad(dive ? dive.round : (rescue ?? i) + 1);
    $('place').textContent = state.level.name;
    $('nodes').classList.toggle('tanks', !!dive);
    $('route').setAttribute(
      'aria-label',
      dive ? '暂停深渊挑战，氧气还剩 ' + dive.air + ' 格' : '查看航线和选择关卡',
    );
    if (dive) tanks();
    else {
      $('nodes').removeAttribute('title');
      const stages = rescue == null ? levels : ReefRescue.stages;
      const scores = rescue == null ? save.best : save.rescue;
      $('nodes').innerHTML = stages
        .map((_, j) => '<i class="' + ((rescue ?? i) === j ? 'here' : scores[j] ? 'passed' : '') + '"></i>')
        .join('');
    }
    $('objective').textContent = state.level.item;
    $('meters').textContent = state.level.depth + ' m';
    $('goalType').textContent = rescue == null ? '打捞目标' : '双钩救援';
    $('sea').setAttribute('aria-label', rescue == null ? '点击放钩，下降时点左右侧推，回收时点加速' : '点左右扣环对应的半边屏幕，也可用左右方向键');
    if (rescue == null) drawItem($('item'), i);
    else drawRay($('item'));
    $('sonar').hidden = i < 2 || rescue != null;
    $('magnet').hidden = i < 3 || rescue != null;
    draw();
    update();
  }
  const speedName = () => save.slow ? '慢速练习已开 · 恢复常速' : '开启慢速练习 · 0.6 倍';
  function open(name, html, canClose = true) {
    panel = name;
    if (!dialog.open) lastButton = document.activeElement;
    $('closeBtn').hidden = !canClose;
    body.innerHTML = html + (name === 'pause' ? '<button id="speed" class="ghost full" aria-pressed="'+save.slow+'">'+speedName()+'</button>' : '');
    for (const art of body.querySelectorAll('canvas[data-item]')) drawItem(art, +art.dataset.item);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    (body.querySelector('[autofocus]') || $('closeBtn')).focus({ preventScroll: true });
  }
  function dismiss() {
    if (!panel || panel === 'won') return;
    if (panel === 'rescueMap') {
      if (state.phase === 'won') { reward(); return; }
      route();
      return;
    }
    if (panel === 'record') {
      journal();
      return;
    }
    if (panel === 'journal' && returnTo === 'won') {
      reward();
      return;
    }
    if (panel === 'route' && returnTo === 'pause') {
      pause();
      return;
    }
    dialog.close();
    panel = '';
    lastTime = 0;
    if (lastButton?.isConnected) lastButton.focus({ preventScroll: true });
  }
  function launch() {
    if (panel) return;
    SeaAudio.unlock();
    if (pilot) { engine.press(0); updatePilot(); return; }
    if (rescue != null) return;
    if (state.phase === 'up' && state.y >= 310 && !state.boost) {
      SeaAudio.play(engine.boost() ? 'boost' : 'ui');
      update();
      return;
    }
    if (engine.drop()) {
      SeaAudio.play('drop');
      update();
    }
  }
  function steer(dir) {
    if (panel) return;
    SeaAudio.unlock();
    if (pilot || rescue != null) engine.press(dir);
    else if (engine.nudge(dir)) SeaAudio.play('nudge');
    update();
  }
  function pause() {
    if (panel && panel !== 'route') return;
    if (pilot) {
      open('pause','<p class="kicker">潜星 07 · 船体 '+state.hull+'/3</p><h2 id="heading">航行暂停</h2>'+
        '<p class="story">左右方向键或点屏幕两侧切换航道。穿过六道礁石驶向出口，碰撞三次会自动上浮。珍珠是额外奖励。</p>'+
        '<button id="resume" class="gold full" autofocus>继续航行</button>'+
        '<div class="pair"><button id="retryEscape" class="ghost">重新出发</button><button class="ghost" id="leave">返回主线</button></div>');
      return;
    }
    if (rescue != null) {
      open('pause','<p class="kicker">双钩救援 · '+state.level.name+'</p><h2 id="heading">救援暂停</h2>'+
        '<p class="story">环变绿时点同侧按钮或方向键，分别扣住两个网环。再在 1.5 秒内点左拉和右拉，打开网口让鳐鱼游走。松手超时只需重新撑网。</p>'+
        '<button id="resume" class="full gold" autofocus>继续救援</button>'+
        '<div class="pair"><button id="retryRescue" class="ghost">重试</button><button id="leave" class="ghost">返回主线</button></div>');
      return;
    }
    if (dive) {
      open(
        'pause',
        '<p class="kicker">深渊暗礁 · 第 ' +
          dive.round +
          ' 层</p><h2 id="heading">深潜暂停</h2>' +
          '<p class="story">每次失手消耗一格氧气。还剩 ' +
          dive.air +
          ' 格。可以用声呐探路，也可以开启磁力扩大吸附范围。</p>' +
          '<button id="resume" autofocus class="full gold">继续挑战</button>' +
          '<button id="leave" class="full ghost">结束挑战并返回主线</button>',
      );
      return;
    }
    open(
      'pause',
      '<p class="kicker">潜星 07</p><h2 id="heading">下潜暂停</h2>' +
        '<p class="story">' +
        state.level.hint +
        '。'+(state.thruster?'下降时点左右按钮或方向键可侧推一次。':'')+
        '回收时指针进金区，点加速或按空格。错过也会自动收回。</p>'+
        '<p class="tip">一钩点亮三颗珠并带回目标，会引来星鳐。再加完美收缆，可得到金色回声。</p>' +
        '<button id="resume" autofocus class="full gold">继续打捞</button>' +
        '<div class="pair"><button id="restart" class="ghost">重试本关</button><button id="map" class="ghost">查看航线</button></div>' +
        '<p class="tip">' +
        (saved ? '当前关卡与最佳成绩已保存在本机。' : '本次无法持久存档，请在同一页面继续。') +
        '</p>',
    );
  }
  function route() {
    if (pilot || dive || rescue != null) {
      pause();
      return;
    }
    if (panel !== 'rescueMap') returnTo = panel;
    open(
      'route',
      '<p class="kicker">经典打捞</p><h2 id="heading">下潜航线</h2>' +
        '<button id="modern" class="full gold">返回自由救援</button>' +
        levels
          .map(
            (l, i) =>
              '<button data-level="' +
              i +
              '" class="row ' +
              (i === state.index ? 'active' : '') +
              '" ' +
              (unlocked(i) ? '' : 'disabled') +
              '><b>' +
              pad(i + 1) +
              '</b>' +
              l.name +
              '<small>' +
              (save.best[i]
                ? save.best[i] + ' 钩 · ' + medal(save.best[i])
                : i === state.index
                  ? '当前海域'
                  : unlocked(i)
                    ? l.depth + ' m'
                    : '未解锁') +
              '</small></button>',
          )
          .join('') +
        (save.best[0] ? '<button class="full gold" id="escape">航道逃生 · '+(save.escapeBest?'最高 '+save.escapeBest+' 分':'驾驶潜艇')+'</button>' : '<p class="tip">第一潜后可驾驶潜艇挑战航道逃生</p>')+
        (save.best[3] ? '<button class="full gold" id="rescueMap">双钩救援 · '+save.rescue.filter(Boolean).length+' / 3</button>' : '<p class="tip">第四潜后开放双钩救援</p>')+
        (save.best[end]
          ? '<button id="challenge" class="gold full">深渊挑战 · 最高 ' + save.record + ' 层</button>'
          : '') +
        backgrounds() + '<p class="tip">切换航线会重新开始所选关卡。</p>',
    );
  }
  const art = (i, large = false) =>
    '<canvas class="' + (large ? 'bigItem' : '') + '" width="128" height="100" data-item="' + i + '"></canvas>';
  function drawRay(canvas) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    Sprites.ray(ctx, canvas.width/2, canvas.height/2, 0.4, 0.92);
  }
  function backgrounds() {
    return '<div class="scenes"><h3>更换海景</h3><div>' + themes.map((name,i) =>
      '<button data-theme="'+i+'" class="ghost" aria-pressed="'+(save.theme===i)+'" '+
      (themeOpen(i)?'':'disabled')+'><i></i>'+name+'</button>').join('') + '</div>'+
      '<p class="tip">'+(!themeOpen(1)?'三珠连响并过关，解锁极光湾。':'')+
      (!themeOpen(2)?'救完三片海域，解锁暮光海沟。':'')+'</p></div>';
  }
  function changeTheme(i) {
    if (!themeOpen(i)) return;
    save.theme = i;
    persist();
    draw();
    for (const b of body.querySelectorAll('[data-theme]')) b.setAttribute('aria-pressed', String(+b.dataset.theme === i));
    if (panel === 'route' || (panel === 'journal' && returnTo !== 'won')) dismiss();
  }
  function rescueMap() {
    if (!save.best[3]) return;
    open('rescueMap','<p class="kicker">潜星 07 · 双钩绞盘</p><h2 id="heading">打开幽灵网</h2>'+
      '<canvas id="ray" class="bigItem" width="128" height="100"></canvas>'+
      '<p class="story">别把它捞上来。勾住困住鳐鱼的两个网环，再快速点左拉和右拉，让它自己游出去。</p>'+
      ReefRescue.stages.map((l,i) => '<button class="row" data-rescue="'+i+'" '+(!i||save.rescue[i-1]?'':'disabled')+
      '><b>'+pad(i+1)+'</b>'+l.name+'<small>'+(save.rescue[i]?save.rescue[i]+' 钩救出':(!i||save.rescue[i-1]?l.depth+' m':'未解锁'))+'</small></button>').join('')+
      '<p class="tip">左右方向键也可操作。切换海域会结束当前一潜。</p>');
    drawRay($('ray'));
  }
  function openRescue(stage) {
    if (!ReefRescue.stages[stage] || !save.best[3] || (stage && !save.rescue[stage-1])) return;
    start(save.index,null,stage);
  }
  function rescued() {
    const last = rescue === ReefRescue.stages.length-1;
    const newTheme = last && !save.rescue[rescue];
    save.rescue[rescue] = Math.min(save.rescue[rescue] || Infinity, state.attempts);
    persist();
    SeaAudio.play(last?'finish':'win');
    open('won','<p class="kicker">双钩救援 · '+state.level.name+'</p><h2 id="heading">网开了！</h2>'+
      '<canvas id="ray" class="bigItem" width="128" height="100"></canvas>'+
      '<p class="story">'+['鳐鱼在艇边转了个圈，游向远处的礁石。下一张网正被潮水推着走。',
      '礁石后传来拉扯声。最深的网被绳索压住了，要先松开右环。','三只星鳐在粉紫色的海沟里会合，尾巴点亮了一路浮游生物。'][rescue]+'</p>'+
      '<div class="fact">本次 '+state.attempts+' 钩　最佳 '+save.rescue[rescue]+' 钩</div>'+
      (last?'<h3>'+(newTheme?'解锁海景 · 暮光海沟':'三片海域救援完成')+'</h3><button class="full gold" id="leave" autofocus>返回主线</button>'+backgrounds():
        '<button class="full gold" id="moreRescue" autofocus>下一处 · '+ReefRescue.stages[rescue+1].name+'</button>')+
      '<div class="pair"><button class="ghost" id="retryRescue">重试</button>'+
      (last?'':'<button class="ghost" id="leave">返回主线</button>')+'</div>'+
      (saved?'':'<p class="tip">本次成绩仅在页面中保留。</p>'),false);
    drawRay($('ray'));
  }
  function journal() {
    if (panel !== 'record') returnTo = panel;
    const n = save.best.filter(Boolean).length;
    open(
      'journal',
      '<p class="kicker">已打捞 ' +
        n +
        ' / ' +
        levels.length +
        '</p><h2 id="heading">打捞图鉴</h2>' +
        levels
          .map(
            (l, i) =>
              '<button class="row" data-record="' +
              i +
              '" ' +
              (save.best[i] ? '' : 'disabled') +
              '>' +
              (save.best[i] ? art(i) : '<b>？</b>') +
              (save.best[i] ? l.item : '未发现') +
              '<small>' +
              l.name +
              '</small></button>',
          )
          .join('') +
        '<p class="tip">选藏品可重读航行记录。三珠连响并通关留下回声，完美收缆留下金色回声。</p>'+
        '<div class="fact">星鳐回声 '+echoCount()+' / 5 <span class="medal">'+save.echoes.map(r=>['·','◇','◆'][r]).join('')+'</span></div>'+
        '<p class="tip">'+(escort()?'星鳐护航已开启。每次深渊挑战能抵消一次失手。':'在三个不同海域留下回声，星鳐会在深渊护航。')+'</p>'+
        backgrounds(),
    );
  }
  function record(i) {
    const l = levels[i];
    open(
      'record',
      '<p class="kicker">' +
        l.name +
        ' · ' +
        l.depth +
        ' m</p>' +
        art(i, true) +
        '<h2 id="heading">' +
        l.item +
        '</h2><p class="story">' +
        l.story +
        (save.echoes[i]?'</p><p class="echo">'+(save.echoes[i]===2?'◆ 金色回声':'◇ 星鳐回声')+' · '+secret[i]:'')+
        '</p><div class="fact">最佳 ' +
        save.best[i] +
        ' 钩 <span class="medal">' +
        medal(save.best[i]) +
        '</span></div>' +
        '<button class="full gold" id="backBook" autofocus>返回图鉴</button>',
    );
  }
  function reward() {
    const { index: i, level: l, attempts: n } = state;
    const done = i === end;
    const extra = [
      '装上侧推器，下钩时能变向一次',
      '已解锁声呐，可预览下钩轨迹',
      '已解锁磁力钩，可隔栅打捞',
      '双钩绞盘就绪，可以撑网救鳐鱼了',
      '五件藏品已集齐，可从航线挑战一钩通关。',
    ][i];
    open(
      'won',
      '<div class="kicker">' +
        (done ? '第一章完成 · 潜星 07 已返航' : '第 ' + pad(i + 1) + ' 潜 · 打捞成功') +
        '</div>' +
        art(i, true) +
        '<h2 id="heading">' +
        l.item +
        '</h2><p class="story">' +
        l.story +
        '</p>' +
        '<div class="fact">本关 ' +
        n +
        ' 钩 <span class="medal">' +
        medal(n) +
        '</span>最佳 ' +
        save.best[i] +
        ' 钩</div>' +
        '<h3>' +
        extra +
        '</h3>' + (state.combo===3?'<p class="echo">'+(state.boost==='perfect'?'◆ 金色回声':'◇ 三珠连响')+' · '+secret[i]+'</p>':
        '<p class="tip">'+(state.boost==='perfect'?'完美收缆 · ':'')+'点亮 '+state.combo+'/3 颗珠。三连过关会引来星鳐。</p>')+
        (unlock?'<p class="echo">'+unlock+'</p>':'') +
        '<p class="tip">' +
        (saved ? '' : '仅本页保留进度，浏览器未能保存。') +
        '</p>' +
        '<button class="gold full" autofocus id="' +
        (done ? 'finish' : 'next') +
        '">' +
        (done ? '查看全章战绩' : '下一潜 · ' + levels[i + 1].name) +
        '</button>' +
        (i === 0 ? '<button class="ghost full" id="escape">启动侧推器 · 航道逃生</button>' : '')+
        (i === 3 ? '<button class="ghost full" id="rescueMap">试试新装备 · 双钩救援</button>' : '')+
        '<div class="pair"><button class="ghost" id="restart">重试本关</button><button class="ghost" id="openBook">打捞图鉴</button></div>',
      false,
    );
  }
  function finish() {
    const total = save.best.reduce((a, b) => a + b, 0);
    open(
      'won',
      '<p class="kicker">明天的求救信号</p><h2 id="heading">航行圆满结束</h2>' +
        '<h3>五关最佳合计 ' +
        total +
        ' 钩</h3>' +
        levels
          .map(
            (l, i) =>
              '<button data-level="' +
              i +
              '" class="row">' +
              art(i) +
              l.name +
              '<small>' +
              save.best[i] +
              ' 钩 · ' +
              medal(save.best[i]) +
              '</small></button>',
          )
          .join('') +
        '<p class="tip">' +
        (total === 5 ? '每关一钩，完美航程！' : '选择任意一关，挑战一钩打捞。') +
        '</p>' +
        '<button autofocus class="gold full" id="challenge">深渊挑战</button>'+
        '<div class="pair"><button class="ghost" id="escape">航道逃生</button><button class="ghost" id="rescueMap">双钩救援</button></div>',
      false,
    );
  }
  // 通关后解锁的独立航次。相同海图可以复盘，局内失败不覆盖主线成绩。
  function tanks() {
    $('nodes').innerHTML = [0, 1, 2]
      .map((i) => '<i class="' + (i < dive.air ? 'passed' : 'empty') + '"></i>')
      .join('');
    $('nodes').title = '剩余氧气 ' + dive.air + ' 格';
    $('route').setAttribute('aria-label', '暂停深渊挑战，氧气还剩 ' + dive.air + ' 格');
  }
  function intro() {
    if (!save.best[end]) return;
    open(
      'won',
      '<p class="kicker">无限航程</p><h2 id="heading">深渊挑战</h2>' +
        art(4, true) +
        '<p class="story">三格氧气能带你下潜多深？每捞回一个信标，下潜 50 米。空钩或碰到横梁会损失一格氧气。第三层起要穿过两道缺口。</p>' +
        '<p class="echo">'+(escort()?'星鳐护航 · 本次首次失误不耗氧':'主线三处三珠连响，可召唤星鳐护航')+'</p>'+
        '<div class="fact">最高纪录 ' +
        save.record +
        ' 层</div>' +
        '<button id="begin" class="gold full" autofocus>开始下潜</button><button id="leave" class="ghost full">返回主线</button>',
      false,
    );
  }
  function begin(seed = Math.floor(Math.random() * 9000) + 1000) {
    if (save.best[end]) start(end, { round: 1, air: 3, seed, shield:escort() });
  }
  function deeper() {
    if (!dive) return;
    const n = dive.round;
    save.record = Math.max(save.record, n);
    persist();
    SeaAudio.play('win');
    open(
      'won',
      '<p class="kicker">海图 ' +
        dive.seed +
        ' · ' +
        state.level.depth +
        ' m</p><h2 id="heading">第 ' +
        n +
        ' 层已回收</h2>' +
        '<div class="fact">氧气 ' +
        dive.air +
        ' / 3　最高 ' +
        save.record +
        ' 层</div>' +
        '<p class="story">' +
        (n === 2 ? '下一层有两道横梁。用声呐观察第二股洋流。' : '下一层洋流反向。留意两股水流交接的位置。') +
        '</p>' +
        '<button id="deeper" class="gold full" autofocus>继续下潜</button>' +
        '<button id="leave" class="ghost full">结束挑战并返回主线</button>',
      false,
    );
  }
  function lost() {
    open(
      'won',
      '<p class="kicker">海图 ' +
        dive.seed +
        ' · 氧气耗尽</p><h2 id="heading">已自动上浮</h2>' +
        '<div class="fact">本次通过 ' +
        (dive.round - 1) +
        ' 层　最高 ' +
        save.record +
        ' 层</div>' +
        '<p class="tip">同一张海图的洋流和缺口位置保持不变。</p>' +
        '<button class="gold full" autofocus id="again">重试这张海图</button>' +
        '<div class="pair"><button id="begin" class="ghost">新海图</button><button class="ghost" id="leave">返回主线</button></div>',
      false,
    );
  }
  function won() {
    if (rescue != null) {
      rescued();
      return;
    }
    if (dive) {
      deeper();
      return;
    }
    const i = state.index;
    save.best[i] = Math.min(save.best[i] || Infinity, state.attempts);
    save.index = Math.min(i + 1, end);
    if (state.combo === 3) {
      const n = echoCount();
      save.echoes[i] = Math.max(save.echoes[i], state.boost === 'perfect' ? 2 : 1);
      if (!n) unlock = '解锁「极光湾」！去图鉴切换海景';
      if (n === 2 && escort()) unlock = '星鳐护航！深渊首次失误不耗氧';
      if (n === 4 && echoCount() === 5) unlock = '回声集齐！五段信号拼成一句话「明天见，07。」';
    }
    persist();
    SeaAudio.play(i === end ? 'finish' : 'win');
    reward();
  }
  function tool(magnet) {
    if (panel || pilot || rescue != null) return;
    if (magnet ? engine.toggleMagnet() : engine.sonar()) {
      SeaAudio.unlock();
      SeaAudio.play(magnet ? 'magnet' : 'sonar');
      update();
    }
  }
  $('drop').onclick = launch;
  $('sea').onclick = (e) => {
    if (pilot || rescue != null || state.phase === 'down') steer(e.clientX < innerWidth / 2 ? -1 : 1);
    else launch();
  };
  $('port').onclick = () => steer(-1);
  $('starboard').onclick = () => steer(1);
  $('route').onclick = route;
  $('journal').onclick = journal;
  $('pauseBtn').onclick = pause;
  $('closeBtn').onclick = dismiss;
  $('sonar').onclick = () => tool(false);
  $('magnet').onclick = () => tool(true);
  $('sound').onclick = () => {
    save.sound = !save.sound;
    persist();
    SeaAudio.setEnabled(save.sound);
    soundIcon();
    if (save.sound) {
      SeaAudio.unlock();
      SeaAudio.play('ui');
    }
  };
  const actions = {
    resume: dismiss,
    modern: () => { location.hash = 'reef'; },
    escape: pilotStart,
    retryEscape: pilotStart,
    speed: () => {
      save.slow = !save.slow;
      persist();
      $('speed').textContent = speedName();
      $('speed').setAttribute('aria-pressed', String(save.slow));
      $('game').classList.toggle('slow', save.slow);
    },
    rescueMap,
    moreRescue: () => openRescue(rescue + 1),
    retryRescue: () => openRescue(rescue),
    backBook: journal,
    map: route,
    restart: () => start(state.index),
    next: () => start(state.index + 1),
    openBook: journal,
    finish,
    challenge: intro,
    begin: () => begin(),
    again: () => begin(dive.seed),
    leave: () => start(save.index),
    deeper: () => start(end, { ...dive, round: dive.round + 1 }),
  };
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    SeaAudio.unlock();
    SeaAudio.play('ui');
    if (b.dataset.level !== undefined) start(+b.dataset.level);
    else if (b.dataset.record !== undefined) record(+b.dataset.record);
    else if (b.dataset.rescue !== undefined) openRescue(+b.dataset.rescue);
    else if (b.dataset.theme !== undefined) changeTheme(+b.dataset.theme);
    else actions[b.id]?.();
  });
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    dismiss();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dismiss();
  });
  window.addEventListener('keydown', (e) => {
    if (panel || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
      steer(e.code === 'ArrowLeft' ? -1 : 1);
    }
    if (e.code === 'Space') {
      e.preventDefault();
      launch();
    }
    if (e.key === 'Escape' || e.code === 'KeyP') pause();
    if (e.code === 'KeyS') tool(false);
    if (e.code === 'KeyM') tool(true);
  });
  function loop(now) {
    if (!panel && !document.hidden) {
      const before = state.phase, combo = state.combo;
      const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0;
      engine.step(dt * (save.slow ? 0.6 : 1));
      if (pilot || rescue != null) for (const sound of engine.drainSounds()) SeaAudio.play(sound);
      else if (state.combo > combo) SeaAudio.play('pin'+state.combo);
      if (before === 'down' && state.phase === 'up') {
        if (state.combo === 3 && state.carrying) SeaAudio.play('secret');
        SeaAudio.play(state.carrying ? 'catch' : 'miss');
        if (dive && !state.carrying) {
          if (dive.shield) {
            dive.shield = false;
            state.miss.reason = '星鳐护航！本次不耗氧';
            SeaAudio.play('secret');
          } else dive.air--;
          tanks();
        }
      }
      draw();
      update();
      if (dive && dive.air === 0 && state.phase === 'aim') lost();
      if (pilot && (state.phase === 'won' || state.phase === 'lost')) pilotEnd();
      else if (state.phase === 'won') won();
    }
    lastTime = now;
    requestAnimationFrame(loop);
  }
  window.addEventListener('resize', () => {
    view.resize();
    draw();
  });
  document.addEventListener('visibilitychange', () => {
    lastTime = 0;
    if (document.hidden && !panel && (pilot || rescue != null || state.attempts)) pause();
  });
  soundIcon();
  $('game').classList.toggle('slow',save.slow);
  start(save.index);
  requestAnimationFrame(loop);
})();
