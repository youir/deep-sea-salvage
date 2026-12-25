/* 秘宫是原关卡的可选支路。沿用游戏弹窗、血条、音效和存档，不启动第二个动画循环。 */
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const kinds = {
    sun: '日轮', moon: '月牙', wave: '海浪', water: '水面', plate: '亮甲',
    up: '上箭头', right: '右箭头', down: '下箭头', left: '左箭头',
  };
  const act = (id, text, css = 'ghost') =>
    `<button data-ritual="${id}" id="ritual-${id}" class="${css}">${text}</button>`;

  // 32 像素石板。亮甲有高光和裂纹，水面留出准星，冰晶箭头用同一枚像素图旋转。
  function wildIcon(c, kind) {
    const rect = (color, x, y, w, h) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    const slab = (color, x, y, w, h) => {
      rect(color, x + 2, y, w - 4, h);
      rect(color, x, y + 2, w, h - 4);
    };
    const ice = kind !== 'plate' && kind !== 'water';
    slab(ice ? '#285388' : '#245067', 0, 0, 32, 32);
    slab('#04152e', 1, 1, 30, 30);
    slab(ice ? '#123866' : '#0a2c45', 2, 2, 28, 26);
    rect(ice ? '#5e96c5' : '#337086', 4, 1, 15, 1);
    rect('#39759b', 2, 4, 1, 8);
    if (kind === 'water') {
      for (const [x, y] of [[6, 10], [19, 22], [21, 7], [7, 24]]) {
        rect('#215575', x, y, 5, 1);
        rect('#276281', x + 3, y - 1, 3, 1);
      }
      rect('#47839b', 12, 15, 8, 2);
      rect('#47839b', 15, 12, 2, 8);
      rect('#0a2c45', 15, 15, 2, 2);
    } else if (kind === 'plate') {
      slab('#6d2031', 4, 6, 24, 21);
      slab('#ba3928', 5, 5, 22, 20);
      slab('#ff882b', 6, 6, 20, 16);
      slab('#ffe467', 8, 6, 16, 13);
      rect('#fffab8', 9, 6, 11, 2);
      rect('#fffab8', 7, 8, 3, 5);
      rect('#ffad34', 11, 17, 12, 4);
      rect('#fc6325', 10, 20, 13, 3);
      rect('#ffc840', 12, 23, 8, 2);
      for (const [x, y] of [[18, 5], [16, 8], [14, 11], [16, 13], [18, 15], [16, 17], [14, 20]]) {
        rect('#9b352a', x, y, 2, 3);
        rect('#fff39f', x + 2, y, 1, 3);
      }
      rect('#ffde58', 3, 16, 2, 4);
      rect('#ffde58', 27, 11, 2, 4);
    } else {
      c.save();
      c.translate(16, 16);
      c.rotate((['up', 'right', 'down', 'left'].indexOf(kind) * Math.PI) / 2);
      for (let j = 0; j < 5; j++) {
        const w = j * 2 + 2;
        rect('#07264a', -w, 2 * j - 9, 2 * w, 5);
        rect('#7af7ff', -w, 2 * j - 11, w, 3);
        rect('#43b8ff', 0, 2 * j - 11, w, 3);
        rect('#ecffff', -w, 2 * j - 11, 2, 2);
      }
      rect('#062541', -4, 0, 8, 11);
      rect('#89f7ff', -3, -2, 3, 11);
      rect('#48bfff', 0, -2, 3, 11);
      rect('#ebffff', -1, -9, 2, 13);
      rect('#5b8acb', -6, 8, 2, 3);
      rect('#5b8acb', 4, 8, 2, 3);
      c.restore();
    }
  }

  function create(keeper, { show, save, sound, meter, finish }) {
    const g = keeper.state;
    const crab = g.biome === 'vent', wild = crab || g.biome === 'ice';
    const boss = keeper.area?.boss || '守墓巨章';
    const seal = keeper.outcome.seal,
      reward = Depths.relics[seal][0];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let hit = -1e5,
      fury = -1e5,
      last = -1e5;
    const tiles = Array.from(
      { length: 16 },
      (_, i) =>
        `<button data-stone="${i}" tabindex="${i ? '-1' : '0'}"><canvas width="32" height="32"></canvas></button>`,
    ).join('');
    show(
      'shrine',
      boss,
      '秘宫 · ' + reward + (wild ? ' · 按住预览，松开出击' : ''),
      `<div class="guardianScene"><canvas id="monster" width="320" height="136" role="img" aria-label="${boss}与石门"></canvas><span id="strike"></span></div>
     <div id="monsterHp"><span id="beastBar"><i></i></span><b></b></div>
     <div id="shrineStats"></div>
     <div id="runeField"><p id="stoneHint" aria-live="polite"></p><div id="stones">${tiles}</div>
     <div id="shrineActions">${act('leave', '退出秘宫')}${act('blast', '碎印')}${act('push', '花 1 血续战', 'gold')}</div></div>
     <div id="shrineWin" hidden><h3>${reward}到手</h3>
     <div class="offerOrb"><canvas width="88" height="74" data-relic="orb"></canvas><div>还有一枚黑潮珠<small>带进下层，电鳗少等一步，最快两步放电。击退它并过关才能净化。提前撤离会失去咒珠。</small></div></div>
     <p class="quest">净化入库后，海星可免费击碎${wild ? (crab ? '全部亮甲' : '同向箭头') : '一种符印'}</p>
     ${act('take', '只取' + reward)}${act('bind', '取印并带上咒珠', 'gold')}</div>`,
      false,
    );
    const ctx = $('monster').getContext('2d');
    const cells = [...$('stones').children];
    if (wild) $('runeField').dataset.wild = g.biome;
    const title = $('heading');
    const label = $('stoneHint');
    let focus = 0;
    function frame(now) {
      if (now - last < 32 && now >= last) return;
      last = now;
      const art = wild ? root.WildArt : root.GuardianArt;
      art.draw(ctx, reduced ? 0 : now / 1000, {
        biome: g.biome,
        hp: g.hp,
        max: g.max,
        seed: g.seed,
        seal,
        warning: g.phase === 'warning' || g.left === 1,
        hit: reduced ? 99 : Math.max(0, (now - hit) / 1000),
        fury: reduced ? 99 : Math.max(0, (now - fury) / 1000),
      });
    }
    function highlight(i) {
      const ids = g.phase === 'fight' ? keeper.group(i) : [];
      cells.forEach((cell, k) => {
        const order = ids.indexOf(k);
        cell.classList.toggle('linked', order >= 0);
        if (!wild) return;
        cell.classList.toggle('aimed', ids.length > 0 && i === k);
        cell.classList.toggle('lane', crab && ids.length > 0 && (i % 4 === k % 4 || (i >> 2) === (k >> 2)));
        if (!crab && order >= 0) cell.dataset.step = order + 1;
        else delete cell.dataset.step;
      });
      if (ids.length) {
        const name = wild ? (crab ? '十字炮' : '翼尖追击') : kinds[g.tiles[i]] + '相连';
        label.textContent = name + ' · 这次能打 ' + ids.length + ' 点';
      }
    }
    function tip() {
      if (wild && g.phase === 'fight') {
        label.textContent = crab ? '点任意格，轰碎同行同列的亮甲' : '点箭头追击，出界或绕回就停';
        return;
      }
      if (g.phase === 'fight')
        label.textContent = g.turns
          ? (g.shuffled ? '石板重排 · ' : '') + '选上下左右相连的同色符印'
          : '点上下左右相连的符印，每块打 1 点';
      if (g.phase === 'warning')
        label.textContent = g.canPush ? '行动用完 · 花 1 血可再打 3 次' : '只剩一血 · 退出保留原有收获';
    }
    function select(i, moveFocus) {
      focus = i;
      cells.forEach((c, k) => (c.tabIndex = k === i ? 0 : -1));
      if (moveFocus) cells[i].focus({ preventScroll: true });
      highlight(i);
    }
    // 被消除的符印先碎裂，原来更高的石板按同列空位数量滑落。
    function redraw(animated) {
      const win = g.phase === 'won',
        warning = g.phase === 'warning';
      $('shrineStats').innerHTML =
        meter(g.health - g.damage) +
        '<span>' +
        (win ? '守卫已退' : warning ? (wild ? '行动用完' : '巨章反扑！') : '剩 ' + g.left + ' 次行动') +
        '</span>';
      $('shrineStats').classList.toggle('alert', warning);
      $('beastBar').firstElementChild.style.width = (100 * g.hp) / g.max + '%';
      $('monsterHp').lastElementChild.textContent = g.hp + '/' + g.max;
      $('runeField').hidden = win;
      $('shrineWin').hidden = !win;
      if (win) {
        title.textContent = '秘宫开启';
        $('ritual-take').focus({ preventScroll: true });
        return;
      }
      title.textContent = warning ? (wild ? boss : '巨章') + '挡住了石门' : boss;
      $('ritual-push').hidden = !g.canPush;
      $('ritual-blast').hidden = !g.blastReady;
      if (g.blastReady)
        $('ritual-blast').textContent =
          '碎印 · ' + kinds[g.blastKind] + ' ×' + g.tiles.filter((k) => k === g.blastKind).length;
      $('stones').classList.toggle('spent', warning);
      const drops = [0, 0, 0, 0];
      for (let i = 15; i >= 0; i--) {
        const c = cells[i],
          kind = g.tiles[i],
          canvas = c.firstElementChild;
        if (animated && wild && !reduced && c.dataset.kind !== kind) {
          canvas.animate(
            [
              { opacity: 0.15, transform: crab ? 'scale(.52)' : 'rotate(-45deg) scale(.58)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 210, easing: 'ease-out' },
          );
        } else if (animated && !wild) {
          const col = i % 4;
          let src = i - 4 * drops[col];
          while (src >= 0 && g.removed.includes(src)) {
            drops[col]++;
            src -= 4;
          }
          const amount = g.shuffled ? 1 : drops[col];
          if (amount && !reduced)
            canvas.animate(
              [
                { transform: 'translateY(-' + 100 * amount + '%)', opacity: src < 0 ? 0 : 1 },
                { transform: 'translateY(0)', opacity: 1 },
              ],
              { duration: 230, easing: 'ease-out' },
            );
        }
        c.disabled = warning;
        c.classList.remove('linked');
        c.dataset.kind = kind;
        c.setAttribute(
          'aria-label',
          Math.floor(i / 4) +
            1 +
            '行' +
            ((i % 4) + 1) +
            '列 ' +
            kinds[kind] +
            ' · ' +
            keeper.group(i).length +
            '连',
        );
        const brush = canvas.getContext('2d');
        brush.clearRect(0, 0, 32, 32);
        if (wild) wildIcon(brush, kind);
        else GuardianArt.icon(brush, kind, 16, 16, 1);
      }
      tip();
      if (warning) $('ritual-leave').focus({ preventScroll: true });
    }
    function move(cmd) {
      if (!keeper.act(cmd)) return;
      if (wild) highlight(-1);
      save();
      if (keeper.outcome.finished) {
        finish();
        return;
      }
      const now = performance.now(),
        pushed = cmd === 'push';
      if (pushed) {
        fury = now;
        sound('miss');
      } else {
        hit = now;
        sound(g.phase === 'won' ? 'win' : g.lastHit > 3 ? 'boost' : 'pin2');
        const mark = $('strike');
        mark.textContent = '−' + g.lastHit;
        if (!reduced)
          mark.animate(
            [
              { opacity: 1, transform: 'translateY(0) scale(1.2)' },
              { opacity: 1, offset: 0.6 },
              { opacity: 0, transform: 'translateY(-28px)' },
            ],
            { duration: 760 },
          );
        else label.textContent = '击中 ' + g.lastHit;
        if (!reduced)
          for (const [order, index] of g.removed.entries()) {
            const spark = cells[index].firstElementChild.cloneNode();
            spark.getContext('2d').drawImage(cells[index].firstElementChild, 0, 0);
            cells[index].appendChild(spark);
            spark.className = 'runeSpark';
            const fx = spark.animate(
              [
                { opacity: 1, transform: 'scale(1)' },
                { opacity: 0, transform: 'scale(1.7) rotate(15deg)' },
              ],
              { duration: 230, delay: wild && !crab && cmd !== 'blast' ? 34 * order : 0, fill: 'backwards' },
            );
            fx.onfinish = () => spark.remove();
          }
      }
      redraw(!pushed);
      if (g.phase === 'fight' && (pushed || cmd === 'blast')) {
        cells[focus].focus({ preventScroll: true });
        highlight(-1);
      }
      if (g.phase === 'fight')
        label.textContent = pushed
          ? '生命 −1 · 新增 3 次行动'
          : (cmd === 'blast' ? '碎印！' : '') + g.lastHit + ' 连击 · 还差 ' + g.hp + ' 点';
      frame(now);
    }
    function key(e) {
      if (e.repeat && ['Enter', 'Space'].includes(e.code)) {
        e.preventDefault();
        return;
      }
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      const nav = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 };
      if (g.phase === 'fight' && Object.hasOwn(nav, e.key)) {
        e.preventDefault();
        select((focus + 16 + nav[e.key]) % 16, true);
      }
    }
    // 新首领支持按住滑选。松手时只提交当前格，拖出棋盘或系统取消手势均不耗步。
    let pointer = null;
    if (wild) {
      const board = $('stones');
      const at = e => {
        const rect = board.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX >= rect.right || e.clientY < rect.top || e.clientY >= rect.bottom) return -1;
        return Math.floor((e.clientY - rect.top) * 4 / rect.height) * 4 +
          Math.floor((e.clientX - rect.left) * 4 / rect.width);
      };
      const cancel = () => {
        pointer = null;
        highlight(-1);
        tip();
      };
      board.oncontextmenu = e => e.preventDefault();
      board.onpointerdown = e => {
        if (pointer !== null || !e.isPrimary || e.button !== 0 || g.phase !== 'fight') return;
        const i = at(e);
        if (i < 0) return;
        e.preventDefault();
        pointer = e.pointerId;
        board.setPointerCapture(pointer);
        select(i, true);
      };
      board.onpointermove = e => {
        if (pointer !== e.pointerId) return;
        const i = at(e);
        if (i < 0) {
          highlight(-1);
          label.textContent = '松开取消 · 滑回棋盘继续瞄准';
        } else select(i, i !== focus);
      };
      board.onpointerup = e => {
        if (pointer !== e.pointerId) return;
        const i = at(e);
        cancel();
        if (i >= 0) {
          cells[i].focus({ preventScroll: true });
          move(i);
        }
      };
      board.onpointercancel = board.onlostpointercapture = e => {
        if (pointer === e.pointerId) cancel();
      };
      // 触控和鼠标已在松手时结算。键盘及读屏器触发的原生 click 仍交给弹窗处理。
      board.onclick = e => {
        if (e.detail || e.pointerType) e.stopPropagation();
      };
    }
    cells.forEach((c, i) => {
      c.onpointerenter = () => {
        if (pointer === null) highlight(i);
      };
      c.onfocus = () => select(i, false);
      c.onpointerleave = () => {
        if (pointer !== null) return;
        highlight(-1);
        tip();
      };
    });
    redraw(false);
    frame(performance.now());
    return { frame, move, key };
  }
  root.ShrineView = { create };
})(globalThis);
