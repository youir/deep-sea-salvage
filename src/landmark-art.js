// 机关静态像素与触发反馈。沿用海底原生 2×2 像素，动画时间只读 s.t。
(() => {
  'use strict';
  const { PI, sin, cos, round, max, min } = Math;
  const ink = '#05142c',
    white = '#ecffff';
  const lights = { wreck: '#ffcf46', vent: '#68ffe9', ice: '#a9eaff' };
  const styles = {
    wreck: {
      a: '#452337',
      b: '#87402c',
      c: '#c66730',
      d: '#f39f46',
      r: '#275163',
      s: '#498fa0',
      h: '#9ed6cc',
      m: '#b9521f',
      g: '#ffac1e',
      y: '#ffe975',
      w: '#fffbc7',
    },
    vent: {
      a: '#391c40',
      b: '#733248',
      c: '#b94439',
      d: '#fe732c',
      r: '#e83928',
      g: '#ffa72f',
      y: '#ffdf72',
      w: '#fffec0',
      s: '#57879c',
      h: '#b6f5ed',
    },
    ice: {
      a: '#1e1960',
      b: '#333294',
      c: '#415eda',
      d: '#21a4fe',
      h: '#61eaff',
      s: '#b0f9ff',
      w: '#ffffff',
      m: '#844cdb',
      g: '#e890ff',
      y: '#ffe7ff',
    },
  };
  // 相同形状只渲染一次。左右各留一列供碎石与结晶突出轮廓。
  const faces = {
    wreck: [
      '.....####....####......',
      '.....#hs#....#hs#......',
      '...#################...',
      '..#hhssrrrhhhhssrrrs#..',
      '.#hwshccccccdccccssh#..',
      '.#sr#dcccc#ddcbbb#rsr#.',
      '.#r##dcbcb#dcbbcc#r#r#.',
      '.#sr#baaaa#ccbaba#rsr#.',
      '.#rs###############rr#.',
      '.#shhssrr#####rssshhs#.',
      '.#srsrrr#ywwwy#rrrrss#.',
      '.#rrr###yg###gm####rr#.',
      '.#rs#ba#yg#cbgm#b#rsr#.',
      '.#rs#cc#########c#rsr#.',
      '.#rr#cb#wwyyyyy#b#r#r#.',
      '.#sr#bb#yg###gg#a#rsr#.',
      '.#rs#cc#yg###gg#c#rsr#.',
      '.#rr#bb#ygm#ggm#b#rsr#.',
      '.#sr#ba#mgggggm#a#rrr#.',
      '..#hrrrs#######srrss#..',
      '...#################...',
    ],
    vent: [
      '........#######........',
      '.......#gggwwgy#.......',
      '......#yrraaadgg#......',
      '......#ggyygggdr#......',
      '.......#dcrddrc#.......',
      '.......#rbdgdbb#.......',
      '.......#badcbba#.......',
      '......#badgcbda#.......',
      '......#cbadbadbb#......',
      '...###badcbacgda#......',
      '..#gdg#bdcaabdcb#......',
      '.#ycbdy#babacdgcb####..',
      '.#gdygd#cbaabdbb#gdgd#.',
      '..#bcbb#dbaaadg#ybbccy#',
      '..#bda#gc#bbbcb#gyygdr#',
      '.#bdba#cbadgdaa#bcbac#.',
      '.#cbcab#adbcbabbcbdba#.',
      '.#cbabbcbcaabdaaaacdb#.',
      '#abb#bbcaaabcdbb#babb#.',
      '#shcbbbaabbbabccbbshrs#',
      '.####bbaaa##aaabbb####.',
      '.....#####..######.....',
    ],
    ice: [
      '...........#...........',
      '..........#s#..........',
      '.........#whd#.........',
      '........#whhdc#........',
      '.......#shddhcb#.......',
      '......#shdhhhdcb#......',
      '......#hhcddhdcb#......',
      '......#hdcbbbhdc#......',
      '..##..#hcbamagbh#..##..',
      '..#s#.#dbamygmac#.#w#..',
      '..#hd##bagywygaa##sc#..',
      '..#sdc#amgywyma##hdb#..',
      '...#hc#mywwwwwym#dd#...',
      '...#hc#amgywyma#dcc#...',
      '...#dcb#amgyma#ddcb#...',
      '.##.#hcc#amya#hdcb#.##.',
      '#wh#bhdcb#am#hdcbb#hsw#',
      '.#hc#dhdbb#bhddbc#hdh#.',
      '..#dcbhddc#hdcbb#hdc#..',
      '...#cdcccbdcbcbccdc#...',
      '..#hdbbabbababbabbch#..',
      '.#dcba###baaab###abbd#.',
      '..####...#####...####..',
    ],
  };
  const stamps = new Map();
  function pixel(c, color, x, y, w = 1, h = 1) {
    c.fillStyle = color;
    c.fillRect(round(x), round(y), w, h);
  }
  function face(c, kind, spent) {
    const key = kind + (spent ? '-open' : '');
    if (!stamps.has(key)) {
      const tile =
        typeof OffscreenCanvas === 'function'
          ? new OffscreenCanvas(23, 23)
          : document.createElement('canvas');
      tile.width = tile.height = 23;
      const a = tile.getContext('2d');
      const palette = styles[kind];
      const rows = faces[kind];
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const symbol = row[x];
          if (symbol === '.') continue;
          let color = symbol === '#' ? ink : palette[symbol];
          if (spent) {
            // 掀开的舱盖留出漆黑舱口；熄灭的岩峰和破冰残片不再发光。
            if (kind === 'wreck' && x >= 4 && x <= 17 && y >= 4 && y <= 18)
              color = y < 16 ? '#030c1d' : y === 16 ? '#10162c' : '#275065';
            if (kind === 'vent' && 'dgyrw'.includes(symbol)) color = y < 4 ? '#28192b' : '#462b47';
            if (kind === 'ice' && y < 17 - Math.abs(11 - x) * 0.42 + ((x * 3) % 4)) continue;
          }
          pixel(a, color, x, y + 23 - rows.length);
        }
      });
      stamps.set(key, tile);
    }
    c.drawImage(stamps.get(key), -11, -11);
  }
  function glow(c, color, x, y, r, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    c.save();
    c.globalAlpha *= alpha;
    pixel(c, g, x - r, y - r, 2 * r, 2 * r);
    c.restore();
  }
  function star(c, color, x, y, r) {
    const n = round(r);
    if (n < 1) return;
    pixel(c, color, x - n, y, 2 * n + 1);
    pixel(c, color, x, y - n, 1, 2 * n + 1);
    pixel(c, white, x, y);
  }
  function bubble(c, x, y, size) {
    const r = round(size);
    if (r < 1) return pixel(c, '#72eac8', x, y);
    const color = '#74f9eac9';
    pixel(c, color, x - r + 1, y - r, 2 * r - 1);
    pixel(c, color, x - r + 1, y + r, 2 * r - 1);
    pixel(c, color, x - r, y - r + 1, 1, 2 * r - 1);
    pixel(c, color, x + r, y - r + 1, 1, 2 * r - 1);
    pixel(c, white, x - r + 1, y - r);
    pixel(c, '#48cca543', x - r + 1, y - r + 1, 2 * r - 1, 2 * r - 1);
  }
  function idle(c, kind, t, near) {
    const wave = 0.5 + 0.5 * sin(t * 4);
    const glowColor = lights[kind];
    if (kind === 'vent') {
      glow(c, '#ff6b19', 0, -8, 11, 0.2 + wave * 0.4);
      for (let j = 0; j < 6; j++) {
        const f = (t * 0.83 + j * 0.37) % 1;
        const u = j < 3 ? 0 : j === 3 ? 8 : -8;
        bubble(c, u + 2 * sin(f * 5 + j), (u ? 0 : -11) - 11 * f, 1.9 - f * 1.6);
      }
    } else if (kind === 'ice') {
      glow(c, '#ba6fff', 0, 1, 8, 0.28 + wave * 0.4);
      star(c, '#fff5ff', 0, 1, 1.6 + wave * 2.3);
      star(c, glowColor, -4, -6, 1 - sin(t * 3.6));
      star(c, white, 8, 6, 0.7 - cos(t * 4.2));
    } else {
      glow(c, glowColor, 0, 5, 7, 0.19 + wave * 0.35);
      for (let i = 0; i < 6; i++) {
        const f = (t * 0.56 + i / 6) % 1;
        const u = -9 + i * 3 + 2 * sin(f * 5 + i * 3);
        star(c, glowColor, u, -8 - 12 * f, sin(PI * f) * (i % 3 ? 0.9 : 1.9));
      }
      star(c, white, -3, 4, 1.4 * wave);
    }
    if (!near) return;
    // 保留四角而不盖住目标或贴近目标的潜水员。
    const d = 13 + round(1.1 * wave);
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        const x = dx * d,
          y = dy * d;
        const left = x - (dx === 1 ? 3 : 0),
          top = y - (dy === 1 ? 3 : 0);
        pixel(c, ink, left - 1, y - 1, 6, 3);
        pixel(c, ink, x - 1, top - 1, 3, 6);
        pixel(c, glowColor, left, y, 4);
        pixel(c, glowColor, x, top, 1, 4);
        pixel(c, white, x, y);
      }
  }
  // 触发动画由时间直接求出。暂停、低帧率或刷新均无需保存粒子状态。
  function erupt(c, kind, f) {
    const color = lights[kind],
      spread = 1 - (1 - f) ** 2;
    const vent = kind === 'vent',
      ice = kind === 'ice';
    glow(c, color, 0, 0, 17 + 12 * f, 0.6 * (1 - f));
    c.save();
    c.globalAlpha *= min(1, (1 - f) * 3);
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4,
        r = (13 + ((i * 7) % 17)) * spread;
      const x = cos(a) * r * (vent ? 0.55 : 1),
        y = sin(a) * r * 0.65 - (vent ? 35 : 12) * f;
      if (vent) bubble(c, x, y, 0.8 + (i % 3) * 0.8);
      else if (ice) {
        pixel(c, i % 3 ? '#2799ff' : '#9e66ee', x, y, 2, 2);
        pixel(c, color, x, y - 1, 1, 2);
        if (i % 2) pixel(c, white, x + 1, y - 1);
      } else {
        const w = 1 + round(Math.abs(sin(i + f * 10)) * 2);
        pixel(c, '#da6922', x, y, w, 4);
        pixel(c, color, x, y, w, 3);
        pixel(c, '#fff39d', x, y, 1, 2);
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = (2 * PI * i) / 10;
      star(c, color, cos(a) * spread * 26, sin(a) * spread * 23, 2 * (1 - f));
    }
    c.restore();
  }
  function draw(c, s) {
    const site = s.site;
    if (!site || !Object.hasOwn(faces, site.kind)) return;
    const { x, y, kind, opened, near, openedAt } = site;
    const t = s.t || 0;
    const age = opened && Number.isFinite(openedAt) ? max(0, t - openedAt) : 1;
    c.save();
    c.translate(round(x), round(y));
    c.scale(2, 2);
    c.imageSmoothingEnabled = false;
    pixel(c, '#04122b99', -10, 10, 21, 3);
    if (!opened) {
      glow(c, lights[kind], 0, 0, 19, near ? 0.5 : 0.25);
      face(c, kind, false);
      idle(c, kind, t, near);
    } else {
      c.save();
      c.globalAlpha *= 0.56;
      face(c, kind, true);
      c.restore();
      if (age < 0.9) erupt(c, kind, age / 0.9);
    }
    c.restore();
  }
  window.LandmarkArt = { draw };
})();
