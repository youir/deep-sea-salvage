// 沉城探险和珊瑚海救援共用航道。预览、动作和碰撞只消费模拟器给出的结果。
(() => {
  'use strict';
  const { sin, cos, PI, min, max, round, atan2, hypot, abs } = Math;
  const TAU = 2 * PI;
  const ink = '#071832',
    ice = '#efffff',
    mint = '#72ffcf',
    cyan = '#6feaff',
    gold = '#ffd665';
  const colors = {
    lock: gold,
    burst: '#ff739c',
    pearl: cyan,
    chest: '#ffb44b',
    star: '#fff698',
    wall: '#abfaff',
    pulse: mint,
    spring: '#bdadff',
    claw: cyan,
    dash: '#a7fbff',
    free: mint,
    friend: '#7af9ff',
    tide: '#c8a2ff',
    eel: '#b3fbff',
    shock: '#ff8168',
    nova: '#ff9872',
    vent: '#ff8441',
    ice: '#9bffff',
    search: '#97ffc9',
  };
  const size = { lock: 24, burst: 19, spring: 24, chest: 23, star: 18, pearl: 12, eel: 34, signal: 22, vent: 19, ice: 19 };
  // 两像素一格，热泉用黑曜岩烟囱与熔岩，冰晶用对切的蓝紫晶面。
  const magma = { b: '#2d142c', g: '#675165', p: '#984243', r: '#ff4125', o: '#ff9223', y: '#ffe054', w: ice };
  const chimney = [
    '.......oo.......',
    '......oyyr......',
    '...o..owyr..r...',
    '...rooywyyorr...',
    '....rywwwyyr....',
    '...brryyyrrrb...',
    '..bgyyoooryybb..',
    '..bgggryrpgppb..',
    '...bpgroybgpb...',
    '...bggrorbgpb...',
    '..bggbpyrbbgpb..',
    '.bggpryoyrbppb..',
    '.bpgroyboyrggpb.',
    'bggroobbbryrpppb',
    'bgrorbgppbroorpb',
    'bppbbgpbbgbrrppb',
    '.bbbbbbbbbbbbbb.',
  ];
  const frost = { b: '#162362', v: '#7555e7', p: '#bc9dff', c: '#19a8eb', a: '#50f5ff', l: '#bdfaff', w: ice };
  const crystal = [
    '.......bb.......',
    '......bwwb......',
    '.....bwllab.....',
    '....bwlalacb....',
    '...bwlalwaccb...',
    '..bwlaalwaccvb..',
    '.bwlcaalwacvvpb.',
    '.blcaaalwacvvpb.',
    'bwaaaallwwlllaab',
    '.blcclpawpvccab.',
    '.bwccpvaapvccab.',
    '..blcpcaapvcpb..',
    '...bpcclapvvb...',
    '....bvaclpcb....',
    '.....bpapvb.....',
    '......bllb......',
    '.......bb.......',
  ];
  const clamp = (v) => max(0, min(1, v));
  const smooth = (t) => {
    const f = clamp(t);
    return f * f * (3 - 2 * f);
  };
  const between = (a, b, f) => a + (b - a) * f;

  // 改装台与航行中使用同一张船体图。透明底，按画布本身的像素尺寸缩放。
  function ship(canvas, hullLevel = 0, clawLevel = 0, perk = '', boons = [], livery = false) {
    const c = canvas.getContext('2d'),
      { width, height } = canvas;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, width, height);
    const scale = min(width / 180, height / 102);
    globalThis.ReefArt.vessel(c, width / 2 + 3 * scale, height / 2, 0.44, scale, {
      hullLevel,
      clawLevel,
      perk,
      boons,
      livery,
      gear: clawLevel ? 1 : 0,
      preview: true,
    });
    c.restore();
  }
  function draw(c, s, left = 0, right = 420, preview = null, effects = []) {
    const { t, x, y } = s;
    const { hullLevel = 0, clawLevel = 0, boons = [], event, livery = false, biome, pilot } = s.mods || {};
    const regional = biome === 'vent' || biome === 'ice';
    const visible = (n) => !pilot || n.kind === 'pearl' || n.kind === 'spring' || n.kind === 'eel' || s.seen?.includes(n.id);
    const art = globalThis.ReefArt,
      tint = art.dye(s.perk, boons, livery),
      signalColor = art.signalColor(event);
    const aiming = s.phase === 'aim',
      dash = s.phase === 'dash',
      claw = s.phase === 'claw';
    const released = s.phase === 'free' || s.phase === 'won';
    const elapsed = released ? max(0, t - (s.freedAt ?? t - 1.6)) : 0;
    const path = aiming && preview ? preview.path || [] : [];
    const hits = aiming && preview ? preview.ids || [] : [];
    const pulse = 0.5 + cos(t * 4.8) * 0.5;
    c.save();
    c.imageSmoothingEnabled = false;
    c.lineJoin = 'round';
    c.lineCap = 'butt';
    function pixel(col, px, py, w = 2, h = 2) {
      c.fillStyle = col;
      c.fillRect(round(px), round(py), w, h);
    }
    function glow(px, py, r, col, strength) {
      const light = c.createRadialGradient(px, py, 0, px, py, r);
      light.addColorStop(0, col);
      light.addColorStop(1, col + '00');
      const a = c.globalAlpha;
      c.globalAlpha *= strength;
      pixel(light, px - r, py - r, 2 * r, 2 * r);
      c.globalAlpha = a;
    }
    function line(col, width, points, dashes = [], offset = 0) {
      c.beginPath();
      for (const [u, v] of points) c.lineTo(u, v);
      c.strokeStyle = col;
      c.lineWidth = width;
      c.setLineDash(dashes);
      c.lineDashOffset = offset;
      c.stroke();
      c.setLineDash([]);
      c.lineDashOffset = 0;
    }
    function ring(u, v, r, col, width) {
      c.beginPath();
      c.arc(u, v, r, 0, TAU);
      c.strokeStyle = col;
      c.lineWidth = width;
      c.stroke();
    }
    function star(u, v, col, r) {
      pixel(col, u - r, v - 1, r * 2, 2);
      pixel(col, u - 1, v - r, 2, r * 2);
    }
    function bubble(u, v, col) {
      pixel(col, u - 2, v - 3, 4, 1);
      pixel(col, u - 3, v - 2, 1, 4);
      pixel(col, u + 2, v - 2, 1, 3);
      pixel(col, u - 1, v + 2, 3, 1);
    }
    // 热泉下方是碎裂的玄武岩，冰渊则由海面垂下晶簇。浮尘与海水分层移动。
    function regionWater() {
      const hot = biome === 'vent';
      const wash = c.createLinearGradient(0, 114, 0, 644);
      wash.addColorStop(0, hot ? '#6c133100' : '#50ecff00');
      wash.addColorStop(0.19, hot ? '#66204355' : '#48d6ff45');
      wash.addColorStop(0.68, hot ? '#7110337a' : '#19219070');
      wash.addColorStop(0.93, hot ? '#e54f229a' : '#755dff58');
      wash.addColorStop(1, '#150a4100');
      pixel(wash, left, 114, right - left, 530);
      c.save();
      c.beginPath();
      c.rect(left, 128, right - left, 507);
      c.clip();
      for (let i = 0; i < 43; i++) {
        const f = (0.618 * i + t * (0.083 + (i % 4) * 0.017)) % 1;
        const u = left + ((i * 83) % (right - left)) + sin(i + f * 8) * 12;
        const v = hot ? 625 - 379 * f : 129 + 452 * f;
        c.globalAlpha = 0.65 * sin(f * PI);
        if (i % 5) pixel(hot ? '#ffa953' : '#a6f8ff', u, v, 2, hot ? 4 : 2);
        else star(u, v, hot ? gold : ice, 3);
      }
      c.globalAlpha = 0.82;
      for (let j = -13; j <= 13; j++) {
        const u = 210 + j * 23;
        if (u < left - 28 || u > right + 28) continue;
        const h = 18 + round(11 * (1 + sin(j * 8))) + round(37 * clamp(abs(j) / 8));
        if (hot) {
          const v = 638 - h;
          pixel('#240f30', u - 14, v + 7, 29, h);
          pixel('#381c3c', u - 11, v, 21, h);
          pixel('#794053', u - 10, v, 5, h);
          pixel('#f57349', u - 11, v, 20, 3);
          pixel('#ffa252', u - 11, v, 8, 2);
          for (let k = 0; k < 6; k++) pixel('#f45630', u + 5 - (k % 3) * 3, v + 6 * k, 3, 7);
          glow(u, v, 28, '#ff5312', 0.38 + pulse * 0.19);
        } else {
          for (let k = 0; k < h; k += 4) {
            const r = 2 + round(11 * (1 - k / h));
            pixel('#204e95', u - r, 125 + k, r * 2, 4);
            pixel('#5ad4f4', u - r, 125 + k, r, 4);
            pixel('#b3feff', u - r, 125 + k, 2, 4);
            if (k < 15) pixel('#7e93de', u, 125 + k, r - 1, 4);
          }
          if (j % 3 === 0) glow(u, 127 + h, 28, '#7febff', 0.27 + 0.21 * pulse);
        }
      }
      c.restore();
    }

    // 同一条引导线在预瞄时加亮，触发后按模拟器的传播时间展开。
    function regionField() {
      const on = effects.find((e) => e.kind === biome);
      if (s.regionReady && !on) return;
      const sites = s.nodes.filter((n) => n.kind === biome && (on || visible(n)));
      if (!sites.length) return;
      const age = on ? t - on.time : 0, r = s.regionReach;
      const lit = sites.some((n) => hits.includes(n.id));
      c.save();
      c.beginPath();
      c.rect(39, 138, 342, 475);
      c.clip();
      if (biome === 'vent') {
        const { x: u, y: v } = sites[0];
        if (!on) {
          pixel(lit ? '#ff972647' : '#ff64241c', u - r, 139, 2 * r, 474);
          for (const d of [-1, 1]) {
            const px = u + d * r;
            line(lit ? '#ffe186' : '#ffa24589', 1.5, [[px, 139], [px, 611]], [5, 8], t * 23);
            for (let i = 0; i < 7; i++) {
              const py = 612 - ((i * 68 + t * 40) % 476);
              pixel('#ffc46f94', u + d * 4 - 1, py, 3, 3);
              pixel('#ffc46f94', u + d * 8 - 1, py + 4, 3, 3);
            }
          }
        } else if (age < 0.79) {
          const span = age * 930;
          c.globalAlpha = 1 - smooth((age - 0.33) / 0.46);
          for (const [w, col] of [[r, '#ff3b2b55'], [22, '#ff732f99'], [11, '#ffda4cce'], [4, '#fffec1']]) {
            pixel(col, u - w, v - span, 2 * w, 2 * span);
          }
          for (const d of [-1, 1]) glow(u, v + d * span, 82, '#fff79e', 0.86);
          for (let i = 0; i < 47; i++) {
            const py = v + (i % 2 ? 1 : -1) * span * ((i * 0.618) % 1);
            const px = u + r * sin(i * 4 + age * 14);
            pixel(i % 3 ? '#ff9038' : '#ffe982', px, py, 4, 22);
            pixel(ice, px, py, 3, 4);
          }
        }
      } else if (sites.length === 1) {
        c.setLineDash([3, 7]);
        ring(sites[0].x, sites[0].y, r, '#97d6ff78', 1.5);
      } else if (sites.length === 2 && age < 0.55) {
        let [a, b] = sites;
        if (on && on.x === b.x && on.y === b.y) [a, b] = [b, a];
        const progress = on ? clamp(age / s.resonanceDelay) : (t * 0.66) % 1;
        const fade = on ? 1 - smooth((age - s.resonanceDelay) / 0.35) : 1;
        c.globalAlpha = fade;
        const link = [[a.x, a.y], [b.x, b.y]];
        line('#654aff83', on ? 14 : 4, link);
        line(lit || on ? ice : '#a9fcffdc', on ? 4 : 2, link, on ? [] : [6, 4], -t * 16);
        const px = between(a.x, b.x, progress), py = between(a.y, b.y, progress);
        glow(px, py, on ? 56 : 20, '#85fbff', 0.85);
        star(px, py, ice, on ? 9 : 4);
        if (!on) {
          for (const n of sites) {
            c.setLineDash([3, 7]);
            ring(n.x, n.y, r, lit ? '#abfbff' : '#97d6ff78', lit ? 2 : 1.5);
            c.setLineDash([]);
          }
        }
      }
      c.restore();
    }

    function regionIcon(n, lit) {
      const hot = n.kind === 'vent';
      const u = n.x, v = n.y + (hot ? 0 : round(2 * sin(3 * t)));
      const col = hot ? '#ff6430' : '#73f4ff';
      glow(u, v, 36 + 5 * pulse, col, 0.52 + pulse * 0.2);
      const rows = hot ? chimney : crystal;
      const palette = hot ? magma : frost;
      for (let i = 0; i < rows.length; i++) {
        for (let j = 0; j < rows[i].length; j++) {
          const color = palette[rows[i][j]];
          if (color) pixel(color, u - 16 + 2 * j, v - 18 + 2 * i, 2, 2);
        }
      }
      if (hot) {
        for (let i = 0; i < 6; i++) {
          const f = (t * 1.55 + i * 0.618) % 1;
          pixel(i % 2 ? gold : ice, u + sin(i * 6.7 + f * 8) * 6, v - 9 - 16 * f, 2, 4);
        }
      } else star(u + 4, v - 6, ice, 2 + round(3 * pulse));
      if (lit) ring(u, v, 21, mint, 2);
    }

    // 用固定在礁台上的浮标和虚线表现回弹边界，保留两侧完整的海景。
    function perimeter() {
      for (const d of [-1, 1]) {
        const u = 210 + d * 169;
        const shade = c.createLinearGradient(u - d * 10, 0, u + d * 78, 0);
        shade.addColorStop(0, '#05193400');
        shade.addColorStop(1, '#04112870');
        pixel(shade, u - d * 10, 129, d < 0 ? left - u - 11 : right - u + 11, 497);
        line('#031934b3', 5, [
          [u, 141],
          [u, 609],
        ]);
        line('#498ba3', 2, [
          [u, 141],
          [u, 609],
        ]);
        line(
          '#bbfdf6b5',
          2,
          [
            [u, 141],
            [u, 609],
          ],
          [3, 7],
        );
        for (let i = 0; i <= 6; i++) {
          const v = 144 + i * 77;
          const end = i === 0 || i === 6;
          if (end) {
            for (let j = 0; j < 4; j++) {
              const bx = u + d * j * 13,
                by = v + (i === 0 ? -1 : 1) * (j % 3) * 5;
              pixel(ink, bx - 8, by - 6, 16, 14);
              pixel('#244661', bx - 7, by - 6, 15, 10);
              pixel('#54849a', bx - 5, by - 7, 10, 3);
              pixel('#152f48', bx - 5, by + 1, 4, 4);
            }
          }
          pixel(ink, u - 5, v - 7, 10, 14);
          pixel('#58718a', u - 3, v - 5, 6, 10);
          pixel('#72d7df', u - 3, v - 3, 6, 6);
          pixel(ice, u - 2, v - 3, 3, 3);
          glow(u, v, end ? 22 : 15, '#6de8ff', 0.36 + 0.23 * sin(t * 3 + i));
        }
      }
      for (const v of [139, 610]) {
        for (let j = 0; j < 27; j++) {
          const u = 54 + j * 12;
          const bright = j % 6 === 1;
          pixel(bright ? '#bef9eec5' : '#7bffff60', u - 3, v, bright ? 7 : 4, 2);
        }
      }
    }

    // 沉城遗迹用错层石阶、残碑和嵌玉柱础衬托石门，暗部留给可交互的宝物。
    function ruins() {
      c.save();
      c.globalAlpha = 0.82;
      function pillar(u, base, courses, lean, lit) {
        c.save();
        c.translate(u, base);
        c.rotate(lean);
        const top = -courses * 15;
        for (let j = 0; j < courses; j++) {
          const v = -(j + 1) * 15;
          const shift = j === courses - 1 ? 2 : j % 2;
          pixel('#071b34', -14 + shift, v, 28, 16);
          pixel('#16405a', -11 + shift, v + 2, 22, 12);
          pixel('#25576a', -9 + shift, v + 2, 4, 12);
          pixel('#0c2a43', -3, v + 2, 3, 12);
          pixel('#0c2a43', 5, v + 2, 4, 12);
          pixel('#457688', -9, v + 2, 9, 2);
          if (j % 3 === 1) {
            pixel('#0a253f', -8, v + 6, 4);
            pixel('#0a253f', -5, v + 8, 4);
            pixel('#0a253f', -3, v + 10, 2, 5);
          }
        }
        for (const v of [top - 4, -10]) {
          pixel(ink, -18, v, 36, 10);
          pixel('#2e5965', -16, v + 2, 32, 5);
          pixel('#548784', -16, v + 2, 20, 2);
          for (let i = -12; i < 15; i += 6) pixel('#142f42', i, v + 4, 3, 5);
        }
        if (lit) {
          const v = top + 12;
          pixel(ink, -8, v - 5, 16, 12);
          pixel('#5c705c', -6, v - 3, 12, 8);
          pixel('#0f3645', -4, v - 2, 8, 6);
          pixel('#4bc6a9', -2, v - 1, 4, 3);
          glow(0, v, 18, '#56f8d6', 0.16 + 0.09 * pulse);
        }
        for (let j = 0; j < 4; j++) {
          const v = top - 5 - (j % 3) * 2;
          pixel('#104850', -13 + j * 5, v, 5, 7 + 4 * (j % 3));
          pixel('#347875', -13 + j * 5, v, 5, 2);
        }
        c.restore();
      }
      for (const d of [-1, 1]) {
        pillar(210 + d * 107, 564, d < 0 ? 6 : 8, d * 0.09, true);
        pillar(210 + d * 137, 575, d < 0 ? 4 : 3, -d * 0.19, false);
        if (left < -12 || right > 432) pillar(210 + d * 222, 587, 11, d * 0.03, true);
      }
      for (let j = 0; j < 4; j++) {
        const v = 549 + j * 9,
          radius = 86 + 11 * j;
        pixel(ink, 210 - radius, v, radius * 2, 11);
        pixel('#163853', 212 - radius, v + 1, radius * 2 - 4, 6);
        pixel('#31616e', 212 - radius, v + 1, radius * 2 - 6, 2);
        for (let i = 218 - radius + j * 6; i < 210 + radius; i += 30) pixel(ink, i, v + 1, 2, 7);
      }
      c.restore();
    }
    // 宝物由门内升起，在收尾画面停留。金色光束与漂浮光屑和海水的蓝色分开。
    function discovery() {
      const f = smooth((elapsed - 0.06) / 0.73),
        pop = smooth(elapsed / 0.36);
      const v = 533 - 154 * f - 16 * sin(f * PI) + 4 * sin(t * 4) * f;
      const beam = c.createLinearGradient(0, 533, 0, v - 65);
      beam.addColorStop(0, '#ff9e24aa');
      beam.addColorStop(0.56, '#ffd66844');
      beam.addColorStop(1, '#fffbc800');
      c.save();
      c.globalAlpha = clamp(elapsed * 8);
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(185, 533);
      c.lineTo(235, 533);
      c.lineTo(299, v - 65);
      c.lineTo(121, v - 65);
      c.fill();
      glow(210, 505, 104, '#ffb734', 0.45);
      glow(210, v, 91, '#ffe16e', 0.75);
      for (let k = 0; k < 12; k++) {
        const angle = (TAU * k) / 12 + elapsed * 0.29;
        const r = (56 + 22 * (k % 2) + 6 * sin(t * 4 + k)) * pop;
        const u = 210 + cos(angle) * r,
          w = v + sin(angle) * r;
        line('#fff598ac', 2, [
          [210 + cos(angle) * 28, v + sin(angle) * 28],
          [u, w],
        ]);
        if (k % 2 === 0) star(u, w, '#fff9ad', 4);
      }
      for (let i = 1; i <= 26; i++) {
        const p = (i * 0.618 + elapsed * 0.59) % 1;
        const u = 210 + sin(i * 11) * (24 + 51 * p),
          w = 525 - p * (165 + i * 2);
        if (i % 5) pixel(i % 3 ? gold : '#ffffc4', u, w, 2, 4);
        else star(u, w, '#fff3b8', 3);
      }
      globalThis.RelicArt.item(c, s.treasure, 210, v, t, 0.32 + 0.84 * pop + 0.12 * sin(PI * f));
      c.restore();
    }
    // 沿有垂度的链条交替画出正面和侧面的链环。锁扣破开时链条向网或石门缩回。
    const half = s.animal === 'turtle' ? 73 : s.animal === 'ray' ? 82 : 91;
    const centerY = 505,
      netTop = 457;
    function chain(node) {
      const broken = node.gone && effects.find((e) => e.kind === 'lock' && hypot(e.x - node.x, e.y - node.y) < 3);
      if (node.gone && !broken) return;
      const f = broken ? smooth((t - broken.time) / 0.34) : 0;
      if (f >= 1) return;
      const dir = node.x < 210 ? -1 : 1;
      const anchor = abs(node.x - 210) < 26 ? 0 : s.stage === 0 ? 0.52 : 1;
      const u = s.vault ? (anchor ? (dir < 0 ? 164 : 254) : 210) : 210 + dir * (half - 8) * anchor;
      const v = s.vault ? (anchor ? 507 : 469) : netTop + 5 * (1 - anchor);
      const steps = max(1, round(hypot(node.x - u, node.y - v) / 10));
      function pos(k) {
        const a = k / steps;
        return [between(u, node.x, a), between(v, node.y, a) + 9 * sin(PI * a)];
      }
      c.save();
      c.globalAlpha = (1 - f) * 0.88;
      for (let k = 0; k < steps * (1 - f); k++) {
        const a = pos(k),
          b = pos(k + 1);
        line(ink, 7, [a, b]);
        line('#a27747', 4, [a, b]);
        if (k % 2) line('#f1c776', 2, [a, b]);
        else {
          const midX = (a[0] + b[0]) / 2,
            midY = (a[1] + b[1]) / 2;
          ring(midX, midY, 3, '#ffd993', 2);
          pixel(ink, midX - 2, midY - 2, 4, 4);
        }
      }
      c.restore();
    }
    function net() {
      const open = smooth(elapsed / 0.5);
      if (open >= 1) return;
      c.save();
      c.globalAlpha = 1 - open;
      for (const d of [-1, 1]) {
        function point(i, j) {
          const p = j / 6,
            h = i / 5;
          const width = half - 8 + 13 * sin(p * PI);
          const side = between(open * (half - 10), width + open * 32, h);
          return [210 + d * side, netTop + p * 103 + (1 - h) * 5 + open * 30];
        }
        c.beginPath();
        for (let j = 0; j < 6; j++)
          for (let i = 0; i < 5; i++) {
            const parity = (i + j) % 2;
            c.moveTo(...point(i + parity, j));
            c.lineTo(...point(i + 1 - parity, j + 1));
          }
        c.strokeStyle = '#06163779';
        c.lineWidth = 2;
        c.stroke();
        c.strokeStyle = '#e0d2aa80';
        c.lineWidth = 1;
        c.stroke();
        const edge = [point(0, 0), point(5, 0), point(5, 2), point(5, 4), point(5, 6), point(0, 6)];
        line(ink, 6, edge);
        line('#93603f', 4, edge);
        line('#e8b977', 2, edge, [5, 4]);
        for (const j of [0, 6]) {
          const [u, v] = point(5, j);
          pixel(ink, u - 6, v - 6, 12, 12);
          pixel(j ? '#486e83' : '#d76939', u - 4, v - 4, 8, 8);
          pixel(j ? '#81a3b2' : '#ffdf8b', u - 4, v - 4, 8, 3);
        }
      }
      c.restore();
    }
    function animal() {
      const turn = smooth((elapsed - 0.12) / 0.81),
        leave = clamp((elapsed - 0.56) / 1.04);
      const ux = 210 + 4 * sin(t * 1.32) - 9 * turn + leave * leave * (right - 210 + 119);
      const uy = centerY + 3 * cos(t * 2.3) - turn * 137 - leave * 55;
      glow(ux, uy, 106, '#3ae4e5', released ? 0.54 : 0.24);
      globalThis.ReefArt.animal(c, s.animal, ux, uy, t + turn * 0.86, 1 + turn * 0.1);
      if (released) {
        for (let i = 0; i < 21; i++) {
          const q = clamp((elapsed - (i % 6) * 0.05) / 1.25);
          if (q > 0 && q < 1) bubble(210 + sin(i * 2.17) * (40 + q * 57), 530 - q * (124 + i * 6), '#b5ffefad');
        }
      }
    }

    // 命中预测来自同一条物理轨迹。虚线沿命中点和反弹点推进，末端标出方向。
    function guide() {
      if (!path.length || preview.mode === 'tide' || preview.mode === 'open') return;
      const route = path.map((p) => [p.x, p.y]);
      if (preview.mode === 'pulse' || path.length === 1) {
        const r = s.pulseRadius || 150;
        glow(x, y, r, mint, 0.19);
        ring(x, y, r, '#89ffded6', 2);
        ring(x, y, r - 7, '#89ffde61', 1);
        return;
      }
      if (path.length < 2) return;
      const col = preview.mode === 'claw' ? gold : '#a1ffef';
      line('#03182eaa', 5, route);
      line(col, 3, route, [5, 5], -(t * 28) % 10);
      for (const point of path.slice(1, -1)) {
        ring(point.x, point.y, 5, ink, 4);
        ring(point.x, point.y, 5, col, 2);
      }
      const a = path[path.length - 2],
        b = path[path.length - 1];
      const radius = preview.mode === 'claw' ? s.clawRadius : ['dash', 'search'].includes(preview.mode) ? s.novaRadius : 0;
      if (radius) {
        const color = preview.mode === 'claw' ? '#df94ff' : colors.nova;
        glow(b.x, b.y, radius, color, 0.18);
        ring(b.x, b.y, radius, color + 'bb', 1.5);
      }
      c.save();
      c.translate(b.x, b.y);
      c.rotate(atan2(b.y - a.y, b.x - a.x));
      const tip = [
        [-10, -6],
        [0, 0],
        [-10, 6],
      ];
      line(ink, 6, tip);
      line(col, 3, tip);
      c.restore();
    }
    function node(n) {
      if (!visible(n)) return;
      const target = hits.includes(n.id),
        lock = n.kind === 'lock';
      if (n.kind === 'vent' || n.kind === 'ice') return regionIcon(n, target);
      const col = target ? mint : gold;
      const r = size[n.kind] || 18;
      if (n.kind === 'pearl') {
        if (target) ring(n.x, n.y, 11, mint, 2);
        c.save();
        c.globalAlpha = target ? 1 : 0.81;
        globalThis.ReefArt.node(c, n.kind, n.x, n.y, t, target ? 0.94 : 0.8);
        c.restore();
        return;
      }
      if (target || lock) {
        const d = r + round(pulse * 3) + (target ? 3 : 0);
        glow(n.x, n.y, d + 23, col, 0.25 + pulse * 0.15);
        if (target) ring(n.x, n.y, d - 2, '#9dffe493', 1.5);
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            pixel(ink, n.x + a * (d + 1), n.y + b * (d + 1), -a * 10, -b * 5);
            pixel(ink, n.x + a * (d + 1), n.y + b * (d + 1), -a * 5, -b * 10);
            pixel(col, n.x + a * d, n.y + b * d, -a * 8, -b * 3);
            pixel(col, n.x + a * d, n.y + b * d, -a * 3, -b * 8);
          }
        if (!pilot && lock && aiming && !path.length && s.stage === 0 && !s.turns) {
          const v = n.y - 36 - 3 * sin(t * 4);
          for (let k = 0; k < 4; k++) pixel(gold, n.x - 8 + k * 2, v + 2 * k, 16 - k * 4, 2);
        }
      }
      if (n.kind === 'signal') {
        const f = (t * 0.9) % 1;
        c.save();
        c.globalAlpha = 0.74 * (1 - f);
        ring(n.x, n.y, 19 + 9 * f, signalColor, 1.6);
        c.restore();
      }
      globalThis.ReefArt.node(c, n.kind, n.x, n.y, t, target ? 1.08 : 1, event);
    }
    // 红圈提示下一次放电。电击是全场威胁，真正击中时电弧连到艇身。
    function hazard(eel) {
      const { x: u, y: v, alive, warning, hitAt, shockAt } = eel;
      const fade = !alive && hitAt != null ? clamp((t - hitAt) / 0.32) : 0;
      if (!alive && (fade >= 1 || hitAt == null)) return;
      const target = alive && hits.length && s.nodes.some((n) => n.kind === 'eel' && hits.includes(n.id));
      c.save();
      if (alive && warning) {
        const wave = (t * 1.55) % 1;
        glow(u, v, 52, '#ff302a', 0.42 + 0.26 * pulse);
        c.globalAlpha = 1 - wave;
        ring(u, v, 34 + 8 * wave, '#ff7f75', 2);
        c.globalAlpha = 1;
        ring(u, v, 34, '#510e29', 5);
        ring(u, v, 34, '#ff524b', 3);
        for (const dir of [-1, 1]) {
          const bx = u + dir * 23,
            by = v + dir * 22;
          const bolt = [
            [bx + 3, by - 10],
            [bx - 5, by + 1],
            [bx + 4, by - 1],
            [bx - 3, by + 10],
          ];
          line('#6b1730', 7, bolt);
          line('#ff803f', 5, bolt);
          line('#fff6a1', 3, bolt);
        }
      }
      if (target) {
        glow(u, v, 36, mint, 0.58);
        ring(u, v, 28, mint, 2.5);
      }
      c.globalAlpha = 1 - fade;
      globalThis.RelicArt.eel(c, u + 17 * fade, v - 30 * fade, t, 0.84 - 0.42 * fade);
      if (alive && shockAt != null && t >= shockAt && t - shockAt < 0.36) {
        c.globalAlpha = clamp((0.36 + shockAt - t) * 5);
        const points = [[u, v]],
          gap = max(1, hypot(x - u, y - v));
        const steps = max(3, round(gap / 13));
        for (let i = 1; i < steps; i++) {
          const offset = (sin(i * 8 + Math.floor(t * 18)) * min(12, gap * 0.15)) / gap;
          points.push([between(u, x, i / steps) + (v - y) * offset, between(v, y, i / steps) + (x - u) * offset]);
        }
        points.push([x, y]);
        line('#ff372ea3', 8, points);
        line('#ff9f46', 4, points);
        line('#fffde1', 2, points);
        glow(x, y, 50, '#ff4538', 0.7);
      }
      c.restore();
    }
    function arm() {
      const px = s.clawX,
        py = s.clawY;
      if (!Number.isFinite(px) || !Number.isFinite(py)) return;
      const theta = atan2(s.aimY - y, s.aimX - x);
      const cable = [
        [x, y],
        [px, py],
      ];
      line(ink, clawLevel ? 7 : 5, cable);
      line(clawLevel === 2 ? '#d797ff' : '#82ffdd', clawLevel ? 4 : 2, cable);
      line(clawLevel === 2 ? '#582b8e' : '#377e8b', 2, cable, [4, 5], -(t * 40) % 9);
      c.save();
      c.translate(px, py);
      c.rotate(theta - PI / 2);
      c.scale(0.76, 0.76);
      art.grapple(c, clawLevel, t, t - s.actionAt >= 0.32);
      c.restore();
    }
    function submarine() {
      let theta = Number.isFinite(s.angle) ? s.angle : 0;
      const moving = pilot && aiming && s.moving;
      if (path.length > 1 && !(pilot && aiming)) theta = atan2(path[1].y - y, path[1].x - x);
      else if (claw) theta = atan2(s.aimY - y, s.aimX - x);
      else if (!dash && !pilot) theta = sin(t * 2.6) * 0.085;
      c.save();
      c.translate(round(x), round(y));
      c.rotate(theta);
      if (cos(theta) < 0) c.scale(1, -1);
      if (boons.includes('ward') && !s.damage) {
        glow(0, 0, 43, mint, 0.16 + pulse * 0.13);
        c.strokeStyle = '#95fff390';
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(0, 0, 39, 26, 0, 0, TAU);
        c.stroke();
      }
      if (dash || moving) {
        c.save();
        if (moving) {
          c.translate(-16, 0);
          c.scale(0.52, 0.67);
        }
        glow(-32, 0, 37, tint, 0.74);
        for (let k = -4; k <= 4; k++) {
          const len = round(43 - abs(k) * 8 + 5 * sin(t * 42 + k));
          pixel(livery ? '#8348ed' : '#1893d0', -28 - len, k * 2, len, 2);
          pixel(tint, -23 - len, k * 2, max(0, len - 5), 2);
          if (abs(k) < 3) pixel(ice, -20 - len, k * 2, len - 8, 2);
        }
        for (let k = 0; k < 20; k++) {
          const p = (t * 4 + k * 0.618) % 1;
          c.globalAlpha = 1 - p;
          const u = -39 - p * 58,
            v = (9 + 9 * p) * sin(k * 2.62 + p);
          if (k % 4 === 0) bubble(u, v, mint);
          else pixel(k % 2 ? tint : ice, u, v, 6, 2);
        }
        c.restore();
      }
      art.vessel(c, 0, 0, t, 0.46, {
        hullLevel,
        clawLevel,
        boons,
        livery,
        perk: s.perk,
        gear: s.gear,
        clawLeft: s.clawLeft,
        pulseUnlocked: s.pulseUnlocked,
        dash: dash || moving,
      });
      c.restore();
    }
    // 信号奖励先浮出，再沿弧线追入移动中的船舱。数值结算由航次逻辑负责。
    function salvage(e, age) {
      const pop = smooth(age / 0.19),
        flight = smooth((age - 0.26) / 0.55);
      const u = between(e.x, x, flight),
        v = between(e.y, y, flight) - 32 * pop * (1 - flight) - 32 * sin(PI * flight);
      const r = pop * (1 - flight);
      if (!r) return;
      c.save();
      c.globalAlpha = clamp(r * 3);
      glow(u, v, 34, signalColor, 0.85);
      for (let i = 0; i < 6; i++) {
        const a = age * 3 + (TAU * i) / 6;
        star(u + cos(a) * 22 * r, v + sin(a) * 22 * r, i % 2 ? gold : ice, 3);
      }
      if (s.signalTreasure) globalThis.RelicArt.item(c, s.signalTreasure, u, v, t, 0.59 * r);
      else art.node(c, 'signal', u, v, t, 0.78 * r, event);
      c.restore();
    }
    // 守墓巨章。两臂各就近卷住目标，只有一件时合拢。拾取顺序由模拟器决定。
    function tide() {
      const f = s.tideProgress,
        rise = smooth(f / 0.42),
        grasp = smooth((f - 0.29) / 0.17),
        haul = smooth((f - 0.5) / 0.34),
        sink = smooth((f - 0.66) / 0.34),
        flex = rise * (1 - sink);
      const targets = s.tideTargets.map((id) => {
        const n = s.nodes[id];
        return { n, u: between(n.x, x, haul), v: between(n.y, y, haul) - 32 * sin(PI * haul) };
      });
      c.save();
      c.beginPath();
      c.rect(left, 110, right - left, 546);
      c.clip();
      for (const d of [-1, 1]) {
        const { u, v } = d < 0 ? targets[0] : targets[targets.length - 1];
        const base = 210 + d * 151,
          tx = between(base, u + d * 26, flex),
          ty = between(675, v, flex),
          curl = grasp * (1 - sink) * (targets.length === 1 ? 1.48 : 3.96);
        const points = [];
        // 可变粗细的 S 形主臂，末端沿圆弧包住宝物，交接后向海床收回。
        for (let i = 0; i <= 48; i++) {
          const k = i / 48;
          const sway = sin(k * TAU + 0.5 * sin(13 * f)) * sin(k * PI);
          const px = between(base, tx, smooth(k)) - d * (57 + 10 * cos(f * 12)) * sway * flex;
          points.push([px, between(691, ty, k), 22 - 13 * k]);
        }
        for (let i = 1; i <= 20 && curl > 0; i++) {
          const k = i / 20;
          points.push([tx + d * 26 * (cos(curl * k) - 1), ty - 26 * sin(curl * k), 9 - k * 6]);
        }
        const tip = points[points.length - 1];
        glow(base, 625, 98, '#993fff', 0.56 * flex);
        glow(tip[0], tip[1], 58, '#56fff3', 0.61);
        c.save();
        c.globalAlpha = min(1, flex * 6);
        // 由切线计算两侧轮廓，吸盘始终朝向内侧。
        const spine = points.map(([px, py, w], i) => {
          const a = points[i - 1] || points[i], b = points[i + 1] || points[i];
          const len = hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const nx = d * (b[1] - a[1]) / len, ny = d * (a[0] - b[0]) / len;
          return (r) => [round(px + nx * w * r), round(py + ny * w * r)];
        });
        function band(col, outer, inner) {
          c.fillStyle = col;
          c.beginPath();
          for (const p of spine) c.lineTo(...p(outer));
          for (let i = spine.length - 1; i >= 0; i--) c.lineTo(...spine[i](inner));
          c.fill();
        }
        // 触腕开始卷曲前，给渐细的末端加圆顶。
        if (!curl) {
          ring(tip[0], tip[1], 5, '#16163f', 10);
          ring(tip[0], tip[1], 4, '#b76efe', 8);
        }
        band('#16163f', -1.16, 1.16);
        band('#552a9e', -1, 1);
        band('#a35aff', -0.97, 0.33);
        band('#f5c5ff', -0.92, -0.79);
        band('#d789fa', -0.7, -0.44);
        band('#288baa', 0.4, 1);
        band('#6ffdef', 0.8, 1);
        for (let i = 2; i < spine.length; i += 3) {
          const [cx, cy] = spine[i](0.55);
          const r = i < 44 ? 5 - i / 22 : 2;
          ring(cx, cy, r, '#291d70', 4);
          ring(cx, cy, r, i % 2 ? mint : ice, 2);
          const [sx, sy] = spine[i](-0.24);
          pixel(i % 2 ? '#e7bbff' : '#7643c6', sx, sy, 3, 3);
        }
        star(tip[0], tip[1], ice, 4);
        for (let i = 0; i < 16; i++) {
          const k = (f * 1.7 + i * 0.618) % 1;
          const [px, py] = spine[round(48 * k)](i % 2 ? -1.48 : 1.55);
          if (i % 3) bubble(px, py, '#a4fff5a3');
          else star(px, py, ice, 3);
        }
        c.restore();
      }
      for (const { n, u, v } of targets) {
        if (!n.gone || haul >= 1) continue;
        const r = (1 - haul ** 3) * (1 + 0.1 * sin(PI * haul));
        glow(u, v, 38, n.kind === 'chest' ? gold : signalColor, 0.86);
        if (n.kind === 'signal' && s.signalTreasure) globalThis.RelicArt.item(c, s.signalTreasure, u, v, t, 0.62 * r);
        else art.node(c, n.kind, u, v, t, r, event);
      }
      c.restore();
    }
    // 同伴从艇边出发，方向与实际航线同步。镜像时保持背鳍朝上。
    function friend() {
      const angle = s.friendAngle || 0;
      const species = s.animal === 'ray' ? 'whale' : 'ray';
      c.save();
      c.translate(round(s.friendX), round(s.friendY));
      c.rotate(angle);
      if (cos(angle) < 0) c.scale(1, -1);
      glow(0, 0, 56, '#3ef9ff', 0.55);
      for (let i = 0; i < 16; i++) {
        const u = (i * 0.618 + t * 2.7) % 1;
        const px = -20 - 56 * u,
          py = (7 + 13 * u) * sin(i * 13 + 5 * u);
        c.globalAlpha = 1 - u;
        if (i % 4) pixel(mint, px, py, 5, 2);
        else star(px, py, ice, 4);
      }
      c.globalAlpha = 1;
      globalThis.ReefArt.animal(c, species, 0, 0, t * 1.75, species === 'ray' ? 0.52 : 0.46);
      c.restore();
    }
    function feedback() {
      let label, reward;
      for (const e of effects) {
        const age = t - e.time;
        if (age < 0 || age > 0.89) continue;
        const major = ['burst', 'pulse', 'free', 'signal', 'ice', 'vent'].includes(e.kind);
        const blocked = e.kind === 'shock' && boons.includes('ward') && s.damage === 1;
        const col = blocked
          ? mint
          : e.kind === 'signal'
            ? signalColor
            : e.kind === 'free' && s.vault
              ? gold
              : colors[e.kind] || ice;
        if (e.combo >= 2 && e.kind in size && e.kind !== 'spring') label = e;
        c.save();
        if (e.radius && age < 0.55) {
          // 匹配模拟器的传播速度，冲击波仅在场地内可见。
          const r = min(e.radius, 9 + age * 930);
          c.globalAlpha = 0.8 * clamp((0.5 - age) / 0.28);
          ring(e.x, e.y, r, col, 3);
          if (r > 32) ring(e.x, e.y, r - 16, col + '77', 1.5);
          glow(e.x, e.y, r, col, 0.42);
        }
        const life = major ? 0.83 : e.kind === 'pearl' ? 0.33 : 0.5;
        const f = clamp(age / life);
        if (f < 1) {
          c.globalAlpha = 1 - f;
          const r = e.kind === 'pearl' ? 18 : major ? 77 : 36;
          const n = major ? 20 : e.kind === 'pearl' ? 6 : 10;
          if (!e.radius) ring(e.x, e.y, 6 + r * f, col, 2);
          for (let i = 0; i < n; i++) {
            const angle = (i * TAU) / n + 0.6;
            const reach = 3 + (r + (i % 3) * 7) * (1 - (1 - f) ** 2);
            const u = e.x + cos(angle) * reach,
              v = e.y + sin(angle) * reach - f * 15;
            if (i % 5 === 0) star(u, v, ice, 3);
            else if (e.kind === 'ice') {
              const dx = cos(angle) * 8 * (1 - f), dy = sin(angle) * 8 * (1 - f);
              line(i % 2 ? '#a687ff' : cyan, 4, [[u - dx, v - dy], [u + dx, v + dy]]);
              pixel(ice, u + dx, v + dy, 3, 3);
            } else if (e.kind === 'free') bubble(u, v, col);
            else pixel(i % 2 ? col : ice, u, v, 3, 3);
          }
        }
        c.restore();
        if (e.kind === 'signal') reward = e;
      }
      // 由触腕交付的信号不再播放第二次入舱动画。
      if (reward && !s.tideTargets?.some((id) => s.nodes[id].kind === 'signal')) salvage(reward, t - reward.time);
      if (!label || released) return;
      const age = t - label.time;
      const u = min(328, max(92, label.x + (label.x > 210 ? -40 : 40)));
      const v = min(581, max(162, label.y - 26 - 29 * age));
      c.save();
      c.globalAlpha = clamp((0.84 - age) * 4);
      c.font = (age < 0.1 ? '23px' : '20px') + ' DeepPixel, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 5;
      c.strokeStyle = ink;
      c.fillStyle = label.combo >= 5 ? gold : ice;
      const text = label.combo + ' 连击';
      c.strokeText(text, round(u), round(v));
      c.fillText(text, round(u), round(v));
      c.restore();
    }

    if (regional) regionWater();
    if (s.vault) ruins();
    perimeter();
    if (s.vault) globalThis.RelicArt.vault(c, 210, 505, t, released, 1);
    if (!pilot) for (const n of s.nodes) if (n.kind === 'lock') chain(n);
    if (!s.vault) {
      if (!released) animal();
      net();
    }
    if (!released) {
      if (regional) regionField();
      guide();
      for (const n of s.nodes) if (!n.gone && n.kind !== 'eel') node(n);
      if (s.eel) hazard(s.eel);
    }
    if (claw) arm();
    if (s.phase === 'tide') tide();
    submarine();
    if (s.phase === 'friend') friend();
    if (released) {
      if (s.vault) discovery();
      else animal();
    }
    feedback();
    c.restore();
  }
  globalThis.ReefView = { draw, ship };
})();
