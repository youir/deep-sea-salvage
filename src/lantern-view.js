/* 纵向深海镜头、探照雾层、微震屏与警戒暗角。 */
(() => {
  'use strict';
  const { PI, cos, sin, round, hypot, max, min } = Math;
  const layer = document.createElement('canvas');
  layer.width = 420;
  layer.height = 760;
  const f = layer.getContext('2d');
  const canvas = document.getElementById('scene'),
    ctx = canvas.getContext('2d');
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const reduceMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function cameraX(s) {
    const w = s?.worldW || 420;
    if (w <= 420) return 0;
    return max(0, min(w - 420, s.x - 210));
  }
  function cameraY(s) {
    const h = s?.worldH || 760;
    if (h <= 760) return 0;
    return max(0, min(h - 760, s.y - 350));
  }
  function spot(c, x, y, r, rgb, alpha) {
    const glow = c.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
    glow.addColorStop(0.52, 'rgba(' + rgb + ',' + alpha * 0.75 + ')');
    glow.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = glow;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function sub(c, s, k) {
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.angle);
    if (cos(s.angle) < 0) c.scale(1, -1);
    ReefArt.vessel(c, 0, 0, s.t, k, {
      hullLevel: 1,
      clawLevel: s.gear.gun,
      dash: s.moving,
      gear: 2,
      pulseUnlocked: true,
      boons: [],
    });
    c.restore();
  }
  function dock(t, log) {
    DrownedArt.dock(ctx, t);
    ctx.save();
    ctx.translate(210, 194 + sin(t * 2) * 2);
    if (log.boat) sub(ctx, { x: 0, y: 0, angle: 0, t, gear: log.levels }, 1.05);
    else {
      ctx.scale(2.38, 2.38);
      DiverArt.draw(ctx, { x: 0, y: 0, angle: -0.06, t, gear: log.levels });
    }
    ctx.restore();
  }
  function light(s, camX, camY) {
    const depthRatio = min(1, max(0, (s.y - 200) / max(400, (s.worldH || 760) - 320)));
    f.clearRect(0, 0, 420, 760);
    f.fillStyle = s.sonarLeft > 0 ? '#010a1ccc' : depthRatio > 0.55 ? '#010614f5' : '#010919ee';
    f.fillRect(0, 0, 420, 760);
    f.save();
    f.translate(-camX, -camY);
    f.globalCompositeOperation = 'destination-out';
    // 黑暗中保留拖缆、发光鱼饵、已知目标和浮标，防止玩家分不清方向。
    spot(f, s.x, s.y, 112 - depthRatio * 14, '0,0,0', 0.87);
    spot(f, s.hunt.exit.x, s.hunt.exit.y, 107, '0,0,0', 0.63);
    const h = s.hunt,
      b = h.beast;
    if (s.site?.seen) spot(f, s.site.x, s.site.y, 71, '0,0,0', s.site.opened ? 0.55 : 0.96);
    for (const n of h.train) spot(f, n.x, n.y, n.trait === 'glow' ? 118 : 46, '0,0,0', 0.98);
    if (h.bait) spot(f, h.bait.x, h.bait.y, h.bait.trait === 'glow' ? 115 : 70, '0,0,0', 0.92);
    for (const n of h.boxes) if (!n.gone && s.seen.includes(n.id)) spot(f, n.x, n.y, 69, '0,0,0', 0.86);
    for (const e of h.patrols || []) spot(f, e.x, e.y, s.sonarLeft > 0 ? 72 : 44, '0,0,0', s.sonarLeft > 0 ? 0.95 : 0.72);
    for (const c of h.currents || []) {
      for (let y = c.y1 + 20; y < c.y2; y += 64) spot(f, c.x, y, 42, '0,0,0', 0.45);
    }
    for (const sh of h.shards || []) {
      if (!sh.gone) spot(f, sh.x, sh.y, s.sonarLeft > 0 ? 64 : 30, '0,0,0', s.sonarLeft > 0 ? 0.9 : 0.45);
    }
    for (const bs of h.beasts || [b]) {
      spot(
        f,
        bs.x,
        bs.y,
        bs.lunge > 0 || bs.lungeRun > 0 ? 150 : 120,
        '0,0,0',
        s.sonarLeft > 0 ? 1 : bs.mode === 'sleep' ? 0.4 : bs.mode === 'watch' ? 0.72 : 1,
      );
    }
    f.translate(s.x, s.y);
    f.rotate(s.angle);
    const r = s.power.light;
    for (let k = 0; k < 10; k++) {
      f.save();
      f.beginPath();
      f.moveTo(9, 0);
      f.arc(5, 0, r + 42, -0.85 + 0.023 * k, 0.85 - 0.023 * k);
      f.closePath();
      f.clip();
      spot(f, 12, 0, r + 49, '0,0,0', 0.42);
      f.restore();
    }
    f.restore();
    ctx.drawImage(layer, 0, 0);
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.globalCompositeOperation = 'screen';
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    const shine = ctx.createLinearGradient(16, 0, r + 30, 0);
    shine.addColorStop(0, '#fff1ac8c');
    shine.addColorStop(0.48, '#ffe7a62a');
    shine.addColorStop(1, '#ffe69b00');
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.moveTo(20, -3);
    ctx.lineTo(r + 25, -r * 0.7);
    ctx.lineTo(r + 25, r * 0.7);
    ctx.lineTo(20, 3);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 19; i++) {
      const a = (s.t * 0.25 + i * 0.331) % 1,
        x = 22 + a * (r - 26),
        y = sin(15 * i + s.t) * x * 0.45;
      ctx.globalAlpha = 0.7 * (1 - a);
      ctx.fillStyle = '#fff7c7';
      ctx.fillRect(round(x), round(y), 2, 2);
    }
    ctx.restore();
  }
  function label(str, x, y, color = '#ffec93') {
    ctx.font = '16px DeepPixel,sans-serif';
    ctx.lineWidth = 5;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#031229';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  function depthRail(s, camX, camY) {
    const h = s.worldH || 760,
      w = s.worldW || 420;
    if (h > 760) {
      const x = 406,
        top = 128,
        span = 470;
      const pct = (y) => top + min(1, max(0, (y - 165) / max(1, h - 321))) * span;
      ctx.save();
      ctx.fillStyle = '#041226b8';
      ctx.fillRect(x - 4, top - 6, 8, span + 12);
      ctx.fillStyle = '#295773';
      ctx.fillRect(x - 1, top, 2, span);
      ctx.fillStyle = '#7dffea';
      ctx.fillRect(x - 3, top - 2, 6, 4);
      const by = pct(s.hunt.beast.y);
      ctx.fillStyle = s.hunt.beast.mode === 'chase' ? '#ff4a4a' : '#d96c60';
      ctx.fillRect(x - 3, round(by) - 2, 6, 5);
      const py = pct(s.y);
      ctx.fillStyle = '#ffe57a';
      ctx.fillRect(x - 4, round(py) - 3, 8, 6);
      ctx.restore();
    }
    // 浮标滚出视口外时，顶部显示带左右方向的返航指引。
    const ex = s.hunt.exit.x - camX,
      ey = s.hunt.exit.y - camY;
    if (ey < 65 || ex < 20 || ex > 400) {
      const m = Lantern.depthAt(s.mods.biome, s.y);
      const arrow = ex < 150 ? '↖' : ex > 270 ? '↗' : '▲';
      const pulse = 0.72 + 0.28 * sin(s.t * 6);
      ctx.save();
      ctx.globalAlpha = pulse;
      label(arrow + ' 浮标 ' + m + 'm', 210, 114, '#8effef');
      ctx.restore();
    }
  }
  function dangerVignette(s) {
    const b = s.hunt.beast;
    const chase = b.mode === 'chase' || s.phase === 'caught';
    const lunge = b.lunge > 0;
    const lowAir = s.o2 < 5.5;
    if (!chase && !lowAir && s.hunt.alert < 70) return;
    const pulse = 0.5 + 0.5 * sin(s.t * (lunge ? 18 : chase ? 10 : 6));
    const strength = lunge ? 0.52 : chase ? 0.28 + 0.16 * pulse : lowAir ? 0.22 + 0.14 * pulse : 0.14;
    const rgb = chase || lunge ? '255,36,48' : '255,112,48';
    const g = ctx.createRadialGradient(210, 380, 155, 210, 380, 440);
    g.addColorStop(0, 'rgba(' + rgb + ',0)');
    g.addColorStop(1, 'rgba(' + rgb + ',' + strength.toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 420, 760);
  }
  function scene(s, goal) {
    const camX = cameraX(s),
      camY = cameraY(s);
    const sx = !reduceMotion() && s.shake > 0.01 ? (sin(s.t * 97) * 6 * s.shake) : 0;
    const sy = !reduceMotion() && s.shake > 0.01 ? (cos(s.t * 113) * 6 * s.shake) : 0;
    ctx.save();
    ctx.translate(round(sx), round(sy));
    DrownedArt.draw(ctx, s);
    if (camY > 0) {
      const dark = min(0.45, (camY / max(1, (s.worldH || 760) - 760)) * 0.45);
      ctx.fillStyle = 'rgba(2,6,20,' + dark.toFixed(3) + ')';
      ctx.fillRect(0, 0, 420, 760);
    }
    const h = s.hunt,
      b = h.beast;
    ctx.save();
    ctx.translate(-camX, -camY);
    // 绘制上升暗流气泡柱（返航快车道）
    for (const c of h.currents || []) {
      const grad = ctx.createLinearGradient(0, c.y2, 0, c.y1);
      grad.addColorStop(0, 'rgba(92,245,235,0.03)');
      grad.addColorStop(0.5, 'rgba(110,255,244,0.16)');
      grad.addColorStop(1, 'rgba(140,255,250,0.02)');
      ctx.fillStyle = grad;
      ctx.fillRect(round(c.x - c.w / 2), round(c.y1), c.w, round(c.y2 - c.y1));
      const span = max(1, c.y2 - c.y1);
      for (let i = 0; i < 12; i++) {
        const f = (s.t * 0.9 + i / 12) % 1;
        const by = round(c.y2 - f * span);
        const bx = round(c.x + sin(s.t * 4 + i * 2.1) * (c.w * 0.32));
        ctx.fillStyle = i % 3 === 0 ? '#d8ffff' : '#6ef5ea';
        ctx.globalAlpha = 0.75 * sin(f * PI);
        ctx.fillRect(bx - 1, by - 4, 2, 8);
      }
      ctx.globalAlpha = 1;
    }
    // 绘制海底礁石平台 / 沉船断梁
    for (const p of h.platforms || []) {
      const x = round(p.x),
        y = round(p.y);
      ctx.fillStyle = '#041022';
      ctx.fillRect(x - 2, y - 2, p.w + 4, p.h + 4);
      ctx.fillStyle = '#183c54';
      ctx.fillRect(x, y, p.w, p.h);
      ctx.fillStyle = '#2d687d';
      ctx.fillRect(x, y, p.w, 6);
      ctx.fillStyle = '#6fe6d9';
      ctx.fillRect(x + 2, y, p.w - 4, 2);
      ctx.fillStyle = '#0d263d';
      for (let rx = x + 10; rx < x + p.w - 6; rx += 18) {
        ctx.fillRect(rx, y + 8, 6, 4);
        ctx.fillStyle = '#ffcf6e';
        ctx.fillRect(rx + 2, y + 9, 2, 2);
        ctx.fillStyle = '#0d263d';
      }
    }
    LandmarkArt.draw(ctx, s);
    TowArt.draw(ctx, s);
    // 绘制海域专属巡逻生物（电鳗 / 熔岩水母 / 冰刺河豚）与深渊拟态箱
    for (const e of h.patrols || []) {
      const ex = round(e.x),
        ey = round(e.y);
      if (e.kind === 'jelly') {
        const pulse = 0.5 + 0.5 * sin(s.t * 5 + e.baseY);
        spot(ctx, ex, ey, 28, '255,112,48', 0.25 + pulse * 0.2);
        ctx.fillStyle = '#5c1926';
        ctx.fillRect(ex - 11, ey - 10, 22, 12);
        ctx.fillStyle = '#ff6b35';
        ctx.fillRect(ex - 9, ey - 8, 18, 8);
        ctx.fillStyle = '#ffe585';
        ctx.fillRect(ex - 5, ey - 6, 10, 4);
        for (let t = -7; t <= 7; t += 4) {
          const sway = round(sin(s.t * 6 + t) * 2);
          ctx.fillStyle = t % 2 ? '#ff9d47' : '#ff4d4d';
          ctx.fillRect(ex + t + sway, ey + 2, 2, 10 + round(pulse * 4));
        }
      } else if (e.kind === 'puffer') {
        const r = e.puffed ? 18 : 10;
        if (e.puffed) spot(ctx, ex, ey, 34, '112,238,255', 0.34);
        ctx.fillStyle = '#07223d';
        ctx.fillRect(ex - r - 2, ey - r - 2, r * 2 + 4, r * 2 + 4);
        ctx.fillStyle = e.puffed ? '#38b6ff' : '#256b96';
        ctx.fillRect(ex - r, ey - r, r * 2, r * 2);
        ctx.fillStyle = '#c8fbff';
        ctx.fillRect(ex - r + 3, ey - r + 3, r - 2, 4);
        // 眼睛
        ctx.fillStyle = '#07152e';
        ctx.fillRect(ex + (e.dir > 0 ? 3 : -7), ey - 3, 4, 4);
        if (e.puffed) {
          ctx.fillStyle = '#e0ffff';
          for (const [sx, sy] of [
            [0, -r - 4],
            [0, r + 2],
            [-r - 4, 0],
            [r + 2, 0],
            [-r - 2, -r - 2],
            [r, -r - 2],
            [-r - 2, r],
            [r, r],
          ])
            ctx.fillRect(ex + sx, ey + sy, 3, 3);
        }
      } else {
        ctx.save();
        ctx.translate(ex, ey);
        if (e.dir < 0) ctx.scale(-1, 1);
        RelicArt.eel(ctx, 0, 0, s.t, 0.72);
        ctx.restore();
      }
    }
    for (const m of h.mimics || (h.mimic ? [h.mimic] : [])) {
      if (m.dead) continue;
      ctx.save();
      ctx.translate(round(m.x), round(m.y));
      TowArt.chest(ctx, 'hidden', 44);
      if (m.revealed) {
        ctx.fillStyle = '#2a0514';
        ctx.fillRect(-10, -2, 20, 8);
        ctx.fillStyle = '#fff5e6';
        for (let tx = -8; tx <= 6; tx += 4) ctx.fillRect(tx, -2, 2, 4);
        ctx.fillStyle = '#ff385c';
        ctx.fillRect(-6, -8, 4, 3);
        ctx.fillRect(3, -8, 4, 3);
      }
      ctx.restore();
    }
    // 绘制全部灯笼巨兽（中深海双巨兽夹击）
    for (const bs of h.beasts || [b]) {
      HuntArt.draw(ctx, { ...s, hunt: { ...h, beast: bs } });
    }
    ctx.restore();
    light(s, camX, camY);
    ctx.save();
    ctx.translate(-camX, -camY);
    if (s.site && !s.site.opened) {
      const { x, y, seen, kind, near } = s.site;
      if (!seen) {
        const radius = 8 + sin(s.t * 3) * 2;
        spot(ctx, x, y, 24, '92,255,233', 0.27);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#81f5ee';
        ctx.beginPath();
        ctx.moveTo(x, y - radius);
        ctx.lineTo(x + radius, y);
        ctx.lineTo(x, y + radius);
        ctx.lineTo(x - radius, y);
        ctx.closePath();
        ctx.stroke();
      } else if (near) {
        // 靠近可互动时画脉冲提示圈，直接点击机关或按 E 均可触发。
        const pulse = 30 + sin(s.t * 8) * 4;
        ctx.save();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = kind === 'wreck' ? '#ffd45e' : '#7dfff2';
        ctx.beginPath();
        ctx.arc(x, y, pulse, 0, PI * 2);
        ctx.stroke();
        ctx.restore();
        const tip = { wreck: '点我撬开 [E]', vent: '点我补氧 [E]', ice: '点我碎冰 [E]' }[kind];
        label(tip, x, y - 34, kind === 'wreck' ? '#ffe580' : '#96fff6');
      } else {
        const hint = { wreck: '密舱 · 靠近撬开', vent: '热泉 · 靠近补给', ice: '冰柱 · 靠近击碎' }[kind];
        label(hint, x, y - 28, '#a6fff4');
      }
    }
    for (const n of h.boxes) {
      if (n.gone) continue;
      if (!s.seen.includes(n.id)) {
        const a = 1 + sin(s.t * 3 + n.id * 4);
        spot(ctx, n.x, n.y, 17, n.kind === 'abyss' ? '126,230,255' : '255,198,74', 0.13 + a * 0.12);
        ctx.fillStyle = n.kind === 'abyss' ? '#c8f8ff' : '#ffe2a2';
        ctx.fillRect(n.x - 1, n.y - 1, 3, 3);
        if (a > 1.5) {
          ctx.fillRect(n.x - 4, n.y, 9, 1);
          ctx.fillRect(n.x, n.y - 4, 1, 9);
        }
      } else if (hypot(n.x - s.x, n.y - s.y) > 47) {
        const traitObj = n.trait && Lantern.traits?.[n.trait];
        const title = traitObj
          ? traitObj.name
          : n.kind === 'signal'
            ? '罗盘'
            : n.kind === 'hidden'
              ? '金面'
              : n.kind === 'abyss'
                ? '圣灯'
                : '';
        label(
          title + ' +' + n.value,
          n.x,
          n.y - 25,
          traitObj
            ? traitObj.color
            : n.kind === 'signal'
              ? '#83fff2'
              : n.kind === 'hidden'
                ? '#f8adff'
                : n.kind === 'abyss'
                  ? '#9ce8ff'
                  : undefined,
        );
      }
    }
    for (const p of s.pearls)
      if (!p.gone) {
        const y = round(p.y + sin(s.t * 2 + p.x) * 2);
        spot(ctx, p.x, y, 15, '61,243,221', 0.26);
        ctx.fillStyle = '#5cdedd';
        ctx.fillRect(p.x - 3, y - 3, 6, 6);
        ctx.fillStyle = '#d0ffff';
        ctx.fillRect(p.x - 2, y - 3, 3, 2);
      }
    // 绘制暗海黑匣碎片（闪烁金色菱形，集齐 3 枚触发全图显宝+满弹）
    for (const sh of h.shards || []) {
      if (sh.gone) continue;
      const sy = round(sh.y + sin(s.t * 3.5 + sh.id * 2) * 3);
      spot(ctx, sh.x, sy, 22, '255,222,96', 0.32);
      ctx.fillStyle = '#07152e';
      ctx.fillRect(sh.x - 6, sy - 6, 12, 12);
      ctx.fillStyle = '#ffcf48';
      ctx.fillRect(sh.x - 4, sy - 4, 8, 8);
      ctx.fillStyle = '#fff9c4';
      ctx.fillRect(sh.x - 2, sy - 2, 4, 4);
      if (hypot(sh.x - s.x, sh.y - s.y) < 150 || s.sonarLeft > 0) label('黑匣碎片', sh.x, sy - 16, '#ffe885');
    }
    TowArt.exit(ctx, s);
    if (goal) {
      ctx.save();
      ctx.strokeStyle = '#b4fff2ad';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, 11 + sin(s.t * 8) * 3, 0, PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (s.shotAt != null && s.t - s.shotAt < 0.25) {
      ctx.save();
      ctx.globalAlpha = 1 - (s.t - s.shotAt) * 4;
      for (const [color, width] of [
        ['#25ccf6aa', 9],
        ['#fff7a6', 3],
      ]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    // 断尾爆破箱引爆冲击波
    if (s.blast && s.t - s.blast.at < 0.42) {
      const k = (s.t - s.blast.at) / 0.42;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = '#ff6b35';
      ctx.lineWidth = 7 * (1 - k * 0.5);
      ctx.beginPath();
      ctx.arc(s.blast.x, s.blast.y, 18 + k * 78, 0, PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff3a0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.blast.x, s.blast.y, 10 + k * 54, 0, PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // 松手静止战术预判圈：显示当前氧气+负重能游到的最远半径
    if (!s.moving && s.phase === 'dive' && h.train.length > 0) {
      const rawW = h.train.reduce((sum, n) => sum + (n.trait === 'heavy' ? 1.8 : 1), 0);
      const w = max(0, rawW - (s.skill === 'tide' ? 1 : 0));
      const curSpd = s.power.speed / (1 + w * s.power.drag);
      const range = s.o2 * curSpd;
      const canReach = range >= max(0, hypot(s.x - h.exit.x, s.y - h.exit.y) - 39);
      ctx.save();
      ctx.strokeStyle = canReach ? 'rgba(126, 255, 240, 0.28)' : 'rgba(255, 118, 72, 0.48)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, min(range, 520), 0, PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    for (const bs of h.beasts || [b]) {
      if (bs.hitAt != null && s.t - bs.hitAt < 0.18) {
        const k = 1 - (s.t - bs.hitAt) / 0.18;
        ctx.save();
        ctx.globalAlpha = k;
        ctx.strokeStyle = '#fff5a0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(bs.x, bs.y, 20 + (1 - k) * 34, 0, PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (bs.lunge > 0 && bs.mode === 'chase') {
        const tx = bs.x + cos(bs.lungeAngle) * 105,
          ty = bs.y + sin(bs.lungeAngle) * 105;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 76, 76, 0.85)';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(bs.x, bs.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ff4b5c';
        ctx.beginPath();
        ctx.arc(bs.x, bs.y, max(20, 58 - bs.lunge * 38), 0, PI * 2);
        ctx.stroke();
        ctx.restore();
        label('锁定扑咬! 闪避或开枪', bs.x, bs.y - 58, '#ff7878');
      } else if (bs.rest > 0 && bs.mode === 'chase') {
        label('扑空喘息', bs.x, bs.y - 54, '#9affff');
      }
      if (bs.mode === 'chase' || bs.mode === 'watch') {
        ctx.fillStyle = '#080d22';
        ctx.fillRect(bs.x - 28, bs.y - 44, 56, 8);
        ctx.fillStyle = bs.lunge > 0 ? '#ff3a4e' : '#ff8053';
        ctx.fillRect(bs.x - 26, bs.y - 42, (52 * bs.armor) / bs.maxArmor, 4);
        if (bs.mode === 'chase' && bs.lunge <= 0) label('!', bs.x, bs.y - 48, '#ff9292');
      }
      if (bs.frozen) {
        for (let i = 0; i < 8; i++) {
          const a = (i * PI) / 4 + 0.15;
          const x = round(bs.x + cos(a) * 44),
            y = round(bs.y + sin(a) * 32);
          ctx.fillStyle = i % 2 ? '#80f5fc' : '#d6ffff';
          ctx.fillRect(x - 3, y - 1, 7, 2);
          ctx.fillRect(x - 1, y - 4, 2, 8);
        }
      }
      if (h.delay > 0)
        label(
          (bs.frozen ? '冰冻 ' : h.bait ? (h.bait.fake ? '假饵 ' : '诱饵 ') : '眩晕 ') +
            h.delay.toFixed(1) +
            's',
          bs.x,
          bs.y - 34,
          '#9affff',
        );
    }
    if (s.boat) sub(ctx, s, 0.4);
    else DiverArt.draw(ctx, s);
    // 连拖重负时在潜水员身后冒出密集费力气泡，强化沉重拖拽体感。
    if (s.moving && h.train.length >= 2) {
      const count = min(10, h.train.length * 3);
      ctx.save();
      for (let i = 0; i < count; i++) {
        const f = (s.t * 2.4 + i * 0.37) % 1;
        const bx = round(s.x - cos(s.angle) * (14 + f * 26) + sin(s.t * 9 + i * 3) * 6);
        const by = round(s.y - sin(s.angle) * (14 + f * 26) - f * 14);
        ctx.globalAlpha = 0.78 * (1 - f);
        ctx.fillStyle = i % 2 ? '#c4fff8' : '#7ae7f0';
        ctx.fillRect(bx, by, 3, 3);
      }
      ctx.restore();
    }
    // 水下实时像素飘字（挂箱、补氧、暴击打断、触电）
    for (const p of s.pops || []) {
      const age = s.t - p.at;
      if (age < 0 || age > 1.15) continue;
      ctx.save();
      ctx.globalAlpha = max(0, 1 - age / 1.15);
      label(p.text, p.x, round(p.y - age * 34), p.color);
      ctx.restore();
    }
    ctx.restore();
    dangerVignette(s);
    depthRail(s, camX, camY);
    ctx.restore();
  }
  function icons(base) {
    for (const el of base.querySelectorAll('canvas[data-icon]')) {
      const c = el.getContext('2d');
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, el.width, el.height);
      const id = el.dataset.icon;
      if (id === 'mystery') {
        c.save();
        c.translate(32, 25);
        c.scale(1.15, 1.15);
        ReefArt.node(c, 'chest', 0, 0, 0, 1);
        c.restore();
      } else if (id === 'plain') {
        c.save();
        c.translate(32, 26);
        TowArt.chest(c, id, 48);
        c.restore();
      } else if (Object.hasOwn(Lantern.cargo, id)) {
        RelicArt.item(c, Lantern.cargo[id][2], 32, 26, 0.45, 0.8);
      } else DiverArt.icon(c, id, Number(el.dataset.level) || 1);
    }
  }
  window.LanternView = { dock, scene, icons, cameraX, cameraY };
})();
