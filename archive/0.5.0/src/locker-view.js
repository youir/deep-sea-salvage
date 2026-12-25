// 夹层按钮用航行面板的统一事件委托，重新打开时只按当前棋盘绘制。
(function (root) {
  'use strict';

  // 沙面的高光、碎贝和波纹只取决于格号，不泄露雷的位置。
  function paint(canvas, i, mine, blocked) {
    const c = canvas.getContext('2d');
    c.scale(2, 2);
    function dot(color, x, y, w = 1, h = 1) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    if (!mine) {
      dot('#c7874a', 0, 0, 44, 36);
      for (let x = 0; x < 44; x += 2) {
        const ripple = Math.round(Math.sin(x * 0.16 + i) * 2 + Math.cos(4 * i));
        dot('#e9af60', x, 0, 2, 27 + ripple);
        dot('#f7cd7c', x, 0, 2, 10 + ripple);
        dot('#f9d987', x, 26 + ripple, 2);
        dot('#dd9650', x, 29 + ripple, 2, 6 - ripple);
      }
      for (let j = 0; j < 24; j++) {
        const x = 3 + ((i * 13 + j * 7) % 37);
        const y = 3 + ((i * 11 + j * 13) % 29);
        dot(j % 2 ? '#ffe398' : '#ba7546', x, y, j % 3 ? 1 : 2);
      }
      // 砂面正中压出像素问号。
      const rows = ['011110', '110011', '000011', '000110', '001100', '001100', '000000', '001100'];
      for (const [dy, color] of [[2, '#ffe197'], [1, '#a46136'], [0, '#6b3d31']]) {
        rows.forEach((row, k) => {
          for (let j = 0; j < row.length; j++) if (row[j] === '1') dot(color, 16 + 2 * j, 9 + 2 * k + dy, 2, 2);
        });
      }
      const x = i % 2 ? 8 : 35, y = 6 + ((5 * i) % 17);
      dot('#fffcc3', x - 2, y, 5);
      dot('#fffcc3', x, y - 2, 1, 5);
      return;
    }
    const outline = '#08162b', lit = blocked ? '#67ffe6' : '#ff6573';
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      const x = 20 + Math.round(11 * Math.cos(a)), y = 16 + Math.round(11 * Math.sin(a));
      dot(outline, x - 1, y - 1, 6, 6);
      dot('#727694', x, y, 4, 4);
      dot('#bbbcd0', x, y, 3);
    }
    for (let y = -10; y <= 10; y++) {
      const w = Math.floor(Math.sqrt(108 - y * y));
      dot(outline, 22 - w, 18 + y, 2 * w);
      if (w > 4) dot(y < 0 ? '#41446a' : '#26233e', 24 - w, 18 + y, 2 * w - 4);
    }
    dot('#9297bb', 17, 12, 5, 2);
    dot('#9297bb', 15, 14, 2, 3);
    dot(outline, 18, 14, 8, 8);
    dot(lit, 19, 15, 6, 6);
    dot('#fff5be', 20, 16, 3, 3);
    if (blocked) {
      for (let j = 0; j < 12; j++) {
        dot(outline, 9 + j * 2, 27 - j * 2, 5, 5);
        dot(lit, 9 + j * 2, 27 - j * 2, 4, 3);
      }
    }
  }

  function show(state, { show: panel }) {
    const { cells, mines, shield, loot, phase, last } = state;
    if (phase === 'done') return;
    const digging = phase === 'dig', first = last < 0;
    const name = id => root.Depths.relics[id][0];
    const tiles = cells.map((cell, i) => {
      const mine = cell?.mine || (!digging && mines.includes(i));
      const blocked = !!cell?.blocked;
      const kind = mine ? (blocked ? 'blocked' : 'mine') : cell ? 'prize' : 'sand';
      const label = mine ? (blocked ? '护罩已挡雷' : '暗雷') :
        cell ? name(cell.item) + '，周围有' + cell.around + '枚雷' : '掀沙';
      const art = kind === 'prize'
        ? `<canvas data-relic="${cell.item}" width="84" height="76"></canvas><span class="clue n${cell.around}">${cell.around}</span>`
        : `<canvas data-sand="${i}" width="88" height="72"></canvas>`;
      return `<button type="button" class="digTile ${kind}${last === i ? ' fresh' : ''}" data-dig="${i}"
        aria-label="第${1 + Math.floor(i / 3)}行第${i % 3 + 1}列，${label}"${cell || !digging ? ' disabled' : ''}>${art}</button>`;
    }).join('');
    let title = '沉箱夹层', info = '首挖安全 · 暗雷 2 枚';
    let hint = '点一格掀沙，第 4 件有机会出金面';
    let pack = first ? '跳过夹层' : '收手，带走 ' + loot.length + ' 件';
    if (!first) {
      info = state.blocked ? '暗雷 2 枚 · 已排除 1 枚' : '暗雷 2 枚 · 随时可以收手';
      const recent = cells[last];
      if (phase === 'bust') {
        info = '加挖结束';
        title = '踩中暗雷';
        hint = '原宝箱和潜艇都安全';
        pack = '继续探索';
      } else if (phase === 'full') {
        info = '加挖结束';
        title = '夹层满载';
        hint = recent.item === 'eye' ? '挖到隐藏款 · 日蚀金面' : '第 4 件是' + name(recent.item);
      } else if (recent.blocked) hint = '护罩挡下暗雷，遗物保住了';
      else hint = '挖到' + name(recent.item) + (loot.length === 3 ? ' · 再挖一次有机会出金面' : ' · 周围有 ' + recent.around + ' 枚雷');
    }
    const shieldLabel = shield ? '珍珠护罩可挡 1 雷' : state.blocked ? '护罩已用' : '无护罩';
    const rules = digging ? '数字表示周围八格的雷数' + (state.blocked ? '，含已排除的雷' : '') +
      '<br>' + (shield ? '护罩挡一次雷，原宝箱始终安全' : '踩雷只丢夹层收获，原宝箱安全') :
      phase === 'bust' ? '本次夹层收获已清空' : '收手后，夹层遗物一起装进船舱';
    panel('locker', title, info,
      `<div class="digStats"><span>收获 ${loot.length} / 4</span><span class="${shield ? 'protected' : ''}">${shieldLabel}</span></div>
       <div class="digGrid" data-phase="${phase}" role="group" aria-label="沉箱九格">${tiles}</div>
       <div class="digHint" role="status">${hint}</div><div class="digRules">${rules}</div>
       <button type="button" data-dig="pack" class="full gold">${pack}</button>`, false);
    const canvases = root.document?.querySelectorAll('#modal .digGrid canvas[data-sand]') || [];
    for (const canvas of canvases) {
      const i = Number(canvas.dataset.sand);
      paint(canvas, i, cells[i]?.mine || (!digging && mines.includes(i)), cells[i]?.blocked);
    }
  }
  root.LockerView = { show };
})(globalThis);
