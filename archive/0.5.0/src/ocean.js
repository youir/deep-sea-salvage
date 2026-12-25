// A sunken coast. The art board is in half-resolution texels, including the extended wings.
(() => {
  'use strict';
  const { sin, cos, floor, round, abs, min, max, PI } = Math;
  const palettes = [
    ['#65dbce', '#209fae', '#116b90', '#0c466b', '#102c51', '#101d3e'],
    ['#50c4cb', '#2083a7', '#195682', '#173b69', '#1b2850', '#191939'],
    ['#67caba', '#1b9597', '#10687b', '#0e415f', '#102c47', '#0d1b33'],
    ['#76afc7', '#407eac', '#335581', '#283766', '#201f4b', '#16152f'],
    ['#538fab', '#256794', '#23477b', '#1d2c59', '#151b3f', '#100f29'],
  ];
  // Each unlocked sea keeps one current depth in memory. Visiting another
  // theme does not invalidate the original background or its random streams.
  const caches = [];
  const polarWater = [
    ['#137292', '#0e6679', '#0b506b', '#0a3854', '#102b50', '#0d1a30'],
    ['#175b87', '#145679', '#0e4770', '#0e355b', '#102441', '#101737'],
    ['#09767f', '#0b666b', '#075365', '#0d394b', '#0d2741', '#0b162b'],
    ['#1f6388', '#1d4e78', '#1d4162', '#193355', '#151f44', '#130f2d'],
    ['#134472', '#123f64', '#0c385c', '#112746', '#111e3c', '#0b1023'],
  ];
  const duskWater = [
    ['#fa9068', '#9e528a', '#573e80', '#362c61', '#261d46', '#0f0e24'],
    ['#f58485', '#8a4581', '#503b74', '#34285d', '#241b40', '#140d27'],
    ['#e2757f', '#944484', '#543e7d', '#332657', '#271d49', '#120f26'],
    ['#e66d85', '#81427b', '#523673', '#322356', '#241b43', '#130f28'],
    ['#d46478', '#693e77', '#3d2d6b', '#2b204f', '#211a3d', '#110d25'],
  ];
  // Independent seeded streams let resizing reveal more of the same coastline.
  function rng(seed) {
    let s = seed >>> 0;
    return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function rebuild(level, span, theme) {
    const polar = theme === 1, dusk = theme === 2;
    const lo = 105 - span,
      hi = 105 + span,
      w = span * 2;
    const terrain = document.createElement('canvas');
    terrain.width = w;
    terrain.height = 380;
    const g = terrain.getContext('2d', { alpha: false, willReadFrequently: true });
    g.translate(-lo, 0);
    let random = rng(3284);
    const rnd = (a, b) => floor(a + random() * (b - a + 1));
    const dot = (x, y, c, dx = 1, dy = 1) => {
      g.fillStyle = c;
      g.fillRect(round(x), round(y), dx, dy);
    };
    // Pixel-perfect scanline fills also keep small tilted hull details crisp.
    function shape(c, p) {
      let y0 = Infinity,
        y1 = -Infinity;
      for (let i = 1; i < p.length; i += 2) {
        y0 = min(y0, p[i]);
        y1 = max(y1, p[i]);
      }
      g.fillStyle = c;
      const xs = [];
      for (let y = max(0, round(y0)), end = min(380, round(y1)); y < end; y++) {
        xs.length = 0;
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          if (p[i + 1] > y !== p[j + 1] > y)
            xs.push(round(p[i] + ((y - p[i + 1]) * (p[j] - p[i])) / (p[j + 1] - p[i + 1])));
        }
        xs.sort((a, b) => a - b);
        for (let n = 1; n < xs.length; n += 2) g.fillRect(xs[n - 1], y, xs[n] - xs[n - 1], 1);
      }
    }
    function line(x, y, u, v, c, size = 1) {
      const d = max(1, Math.ceil(max(abs(u - x), abs(v - y))));
      for (let i = 0; i <= d; i++) dot(x + ((u - x) * i) / d, y + ((v - y) * i) / d, c, size, size);
    }
    const water = g.createLinearGradient(0, 0, 0, 380);
    const tint = polar ? polarWater : dusk ? duskWater : palettes;
    tint[level].forEach((c, i) => water.addColorStop([0, 0.19, 0.41, 0.62, 0.8, 1][i], c));
    dot(lo, 0, water, w, 380);
    // Subsurface light and broad diagonal shafts, fading into the thermocline.
    function shaft(x, width, slope, opacity, depth) {
      const s = g.createLinearGradient(0, 0, 0, depth);
      if (polar) opacity *= 0.35;
      s.addColorStop(0, (dusk ? 'rgba(255,184,119,' : 'rgba(169,255,243,') + opacity + ')');
      s.addColorStop(0.64, (dusk ? 'rgba(253,135,180,' : 'rgba(92,231,233,') + opacity * 0.36 + ')');
      s.addColorStop(1, 'rgba(51,200,224,0)');
      shape(s, [
        x,
        0,
        x + width,
        0,
        x + width * 1.5 - slope * depth,
        depth,
        x - slope * depth - width * 0.48,
        depth,
      ]);
    }
    const n = Math.ceil((span - 10) / 210);
    for (let z = -n; z <= n; z++) {
      random = rng(712 + z * 321);
      const x = z * 210;
      const glow = g.createRadialGradient(x + 120, -40, 0, x + 120, -40, 180);
      glow.addColorStop(0, dusk ? '#ffd68aba' : polar ? '#29bdc643' : '#dcffcb8a');
      glow.addColorStop(1, dusk ? '#f49a9200' : '#8bf5c900');
      dot(x - 60, 0, glow, 360, 145);
      shaft(x + 81, 63, 0.41, 0.145, 252);
      shaft(x + 94, 11, 0.43, 0.18, 219);
      shaft(x + 114, 5, 0.43, 0.14, 176);
      shaft(x + 137, 18, 0.41, 0.12, 245);
      shaft(x + 149, 4, 0.42, 0.13, 207);
      shaft(x + 197, 17, 0.26, 0.12, 183);
      shaft(x + 56, 8, 0.44, 0.1, 158);
      for (let j = 0; j < 18; j++)
        shaft(x + rnd(0, 210), rnd(1, 9), 0.26 + random() * 0.25, random() * 0.12, rnd(80, 229));
      for (let j = 0; j < 1000; j++) {
        const a = x + rnd(0, 209),
          b = random() ** 2;
        const y = floor(1 + b * 38 + sin(a * 0.12 + b * 9) * 2);
        g.globalAlpha = (1 - b) * (0.04 + random() * 0.18);
        const ripple = dusk ? (j % 3 ? '#ffdf9f' : '#ac445d') : (j % 3 ? '#c1fff1' : '#066d91');
        dot(a, y, ripple, rnd(1, 10), j % 11 === 0 ? 2 : 1);
      }
      g.globalAlpha = 1;
      for (let j = 0; j < 1220; j++) {
        const a = x + rnd(0, 209),
          y = rnd(28, 292);
        dot(a, y, j % 2 ? '#b1fafa0a' : '#0035590b', 1 + rnd(0, 1));
      }
    }
    // Light curtains are drawn into a narrow transparent strip once. Broad
    // folds and short filaments travel together above the cliff line.
    let aurora;
    if (polar) {
      aurora = document.createElement('canvas');
      aurora.width = w + 32;
      aurora.height = 152;
      const light = aurora.getContext('2d');
      const noise = rng(2458);
      for (const row of [0, 1]) {
        const ribbon = light.createLinearGradient(0, 0, 0, 98);
        ribbon.addColorStop(0, '#1857a200');
        ribbon.addColorStop(0.26, row ? '#30cae54a' : '#797fff77');
        ribbon.addColorStop(0.64, row ? '#39ffc884' : '#35ceeabb');
        ribbon.addColorStop(0.79, row ? '#72ffcbbf' : '#7effffc7');
        ribbon.addColorStop(0.82, row ? '#c3ffd9da' : '#bcfffad7');
        ribbon.addColorStop(0.86, '#38f7d462');
        ribbon.addColorStop(1, '#2bb4ee00');
        light.fillStyle = ribbon;
        for (let x = lo - 16; x < hi + 16; x++) {
          const p = x * 0.041 + 2.5 * row + level * 0.16;
          const y = 61 + row * 24 + 17 * sin(p) + 8 * sin(2.1 * p) + 2 * cos(x * 0.19);
          const fold = 0.7 + 0.18 * cos(p * 4) + 0.1 * cos(p * 11);
          light.globalAlpha = fold * (0.53 + 0.42 * noise());
          light.setTransform(1, 0, 0, 1, x - lo + 16, round(y) - 80);
          light.fillRect(0, 0, 1, 98);
        }
      }
    }
    // Layered cliffs cut by irregular basalt shelves and blue-lit faces.
    function rock(x, y, r, h, colors, k = 0) {
      if (x + r < lo || x - r > hi) return;
      const [deep, face, light, edge] = colors;
      const top = y - h,
        l = x - r,
        u = x + r,
        a = x - r * 0.58,
        b = x + r * 0.28;
      shape(deep, [l, y, l + 1, y - h * 0.54, a, top + 1, b, top, u - 2, top + h * 0.32, u, y - 1, x, y + 1]);
      shape(face, [
        l,
        y - 1,
        l + 1,
        y - h * 0.54,
        a,
        top + 1,
        b,
        top,
        x + r * 0.68,
        top + h * 0.28,
        x,
        top + h * 0.39,
        x - r * 0.3,
        y - h * 0.26,
      ]);
      shape(light, [
        l + 1,
        y - h * 0.54,
        a,
        top + 1,
        b,
        top,
        x + r * 0.68,
        top + h * 0.28,
        x - r * 0.14,
        top + h * 0.22,
      ]);
      dot(a, top + 1, edge, max(1, floor(r * 0.73)));
      if (h >= 7) {
        line(x, top + 2, x - r * 0.27, top + h * 0.4, light);
        line(b + 1, top + 3, x + r * 0.12, y - h * 0.28, deep);
        for (let j = 0; j < r * 0.42; j++) dot(rnd(l + 2, u - 2), rnd(top + 3, y - 1), j % 3 ? deep : light);
      }
      if (k) dot(l + 1, y, deep, max(r, 1));
    }
    const banks = dusk ? [
      ['#512f63', '#553568', '#593c76', '#664576'],
      ['#392450', '#442c60', '#493269', '#5c396c'],
      ['#241b40', '#30244e', '#382b55', '#463167'],
    ] : [
      ['#114164', '#12486c', '#154f70', '#19587a'],
      ['#0c3355', '#103c60', '#134566', '#164f71'],
      ['#0a284b', '#0e3256', '#10395d', '#144165'],
    ];
    function cliffs(layer) {
      const colors = banks[layer];
      for (let z = -n; z <= n; z++) {
        random = rng(2377 + z * 213 + layer * 14);
        for (let a = -18; a < 192; ) {
          let x = a + z * 210;
          const r = rnd(7, 22);
          const crest = abs(sin(((a - 99 + layer * 12) * PI) / 210));
          const y = round(
            236 + layer * 28 - crest ** 6 * (69 - layer * 8) + sin(a * 0.16 + layer) * 9 + rnd(-8, 9),
          );
          const h = 302 - y;
          shape(colors[0], [
            x - r - 9,
            310,
            x - r + 4,
            y + 20,
            x - r / 2,
            y + 7,
            x + 3,
            y,
            x + r * 0.82,
            y + 15,
            x + r + 10,
            310,
          ]);
          for (let i = 0; i < 4; i++) {
            const d = rnd(-r + 3, r - 3),
              v = y + abs(d) * 0.8 + rnd(0, 14);
            rock(x + d, v + h, rnd(3, 10), h, colors);
          }
          for (let i = 0; i < 6; i++) rock(x + rnd(-r, r), y + rnd(18, 72), rnd(6, 14), rnd(6, 16), colors);
          a += r + rnd(-2, 6);
        }
      }
    }
    g.globalAlpha = 0.36;
    cliffs(0);
    g.globalAlpha = 0.64;
    cliffs(1);
    g.globalAlpha = 1;
    // The wreck is a drowned coastal steamer. Its decks and portholes follow the list.
    function wreck(cx, cy, tilt, scale, flip) {
      const ink = dusk ? '#241b3f' : '#0d2d4c',
        side = dusk ? '#30214a' : '#103757',
        light = dusk ? '#4f3361' : '#184665',
        rim = dusk ? '#71507a' : '#215170',
        hatch = dusk ? '#191531' : '#0a2848';
      const pt = (x, y) => [cx + (flip ? -x : x) * scale, cy + (y - x * tilt) * scale];
      function poly(c, ...p) {
        let coords = [];
        for (let i = 0; i < p.length; i += 2) coords.push(...pt(p[i], p[i + 1]));
        shape(c, coords);
      }
      function bar(x, y, u, v, c, b = 1) {
        line(...pt(x, y), ...pt(u, v), c, b);
      }
      function box(x, y, w, h, c) {
        poly(c, x, y, x + w, y, x + w, y + h, x, y + h);
      }
      function cable(x, y, u, v, sag) {
        for (let i = 0; i < 36; i++) {
          const f = i / 36,
            h = (i + 1) / 36;
          bar(
            x + (u - x) * f,
            y + (v - y) * f + sin(f * PI) * sag,
            x + (u - x) * h,
            y + (v - y) * h + sin(h * PI) * sag,
            ink,
          );
        }
      }
      bar(-45, -5, -54, -39, ink, 2);
      bar(17, -4, 15, -62, ink, 2);
      bar(6, -46, 26, -46, ink);
      bar(10, -53, 20, -53, ink);
      bar(-59, -31, -47, -31, ink);
      cable(-64, -3, -54, -36, 2);
      cable(-54, -36, 15, -59, 14);
      cable(15, -56, 52, -11, 9);
      cable(15, -46, 34, -4, 5);
      bar(15, -62, 16, -58, light);
      poly(ink, 15, -61, 11, -62, 4, -59, -1, -60, 6, -57, 4, -55, 15, -58);
      poly(side, -37, -11, -40, -34, -31, -34, -27, -12);
      bar(-40, -34, -31, -34, ink, 3);
      bar(-31, -31, -28, -18, light);
      box(-46, -13, 48, 12, side);
      box(-22, -21, 19, 10, side);
      box(-27, -23, 26, 3, ink);
      bar(-26, -23, -2, -23, rim);
      bar(-19, -23, -20, -29, ink);
      bar(-23, -26, -15, -26, ink);
      bar(-46, -13, 3, -13, light, 2);
      for (let x = -20; x < -4; x += 5) box(x, -19, 3, 4, hatch);
      for (let x = -43; x < 1; x += 6) box(x, -10, 3, 4, hatch);
      poly(
        ink,
        -67,
        -4,
        -52,
        -4,
        -47,
        -2,
        -8,
        -3,
        1,
        -1,
        11,
        -4,
        32,
        -4,
        39,
        -11,
        63,
        -13,
        57,
        -3,
        51,
        1,
        45,
        17,
        34,
        24,
        -55,
        24,
      );
      poly(side, -64, -2, -54, -2, -32, 0, 31, -3, 40, -9, 61, -12, 51, 0, 33, 9, -58, 8);
      bar(-66, -4, -43, -3, light);
      bar(-43, -3, 30, -4, light);
      bar(39, -11, 63, -13, rim);
      bar(38, -16, 61, -18, ink);
      for (let x = 39; x <= 61; x += 5) bar(x, -16 - (x - 39) * 0.08, x, -11 - (x - 39) * 0.08, ink);
      for (let x = -55; x < 31; x += 7) box(x, 1, 3, 2, hatch);
      box(50, -8, 4, 3, hatch);
      bar(51, -6, 47, 11, ink);
      for (let x = 4; x <= 30; x += 6) bar(x, -9, x, -4, ink);
      bar(4, -9, 30, -9, ink);
      for (let i = 0; i < 26; i++) {
        const x = rnd(-56, 40);
        bar(x, 5, x - rnd(1, 3), rnd(8, 16), ink);
      }
    }
    // Only one ship; the side canyons shelter a broken colonnade and flooded arches.
    random = rng(812);
    wreck(level % 2 ? 148 : 59, 256, 0.22 + level * 0.027, 1, level % 2);
    for (let z = -n; z <= n; z++) {
      if (!z) continue;
      random = rng(9215 + z * 774);
      const center = 105 + z * 210;
      const wall = dusk ? '#261d40' : '#0e3252',
        lit = dusk ? '#442856' : '#174463',
        cap = dusk ? '#5f386b' : '#1a4a69';
      function column(x, y) {
        const h = 291 - y;
        dot(x - 8, y, wall, 16, h);
        dot(x - 7, y, lit, 4, h);
        dot(x + 2, y, lit, 1, h);
        dot(x - 10, y, wall, 20, 4);
        dot(x - 11, y - 2, lit, 22, 3);
        dot(x - 11, y - 2, cap, 17);
        for (let j = y + 10; j < 288; j += 12) dot(x - 8, j, dusk ? '#1f1538' : '#0a2c4b', 15);
      }
      const y = 204 + rnd(-8, 22);
      if (z === 1 || z === -2) {
        for (let k = -32; k <= 32; k++) {
          const m = Math.sqrt(32 * 32 - k * k),
            inside = Math.sqrt(max(0, 23 * 23 - k * k));
          dot(center + k, y - m, wall, 1, round(m - inside) + 1);
          dot(center + k, y - m, lit, 1, 2);
          if (k % 9 === 0) dot(center + k, y - m + 1, dusk ? wall : '#0c304f', 1, 5);
        }
        column(center - 27, y);
        column(center + 27, y);
      } else {
        column(center - 11, y + 11);
        column(center + 23, y + 39);
      }
      column(center - 57, y + 41);
      column(center + 61, y + 28);
    }
    cliffs(2);
    // Rippled sandy trough at the foot of the cliffs.
    const sand = g.createLinearGradient(0, 287, 0, 367);
    const shore = dusk ? ['#231939', '#432952', '#5d3b61', '#392546', '#241c3d', '#130f2a'] :
      polar ? ['#0f2746', '#17435e', '#1a5a67', '#123c4f', '#0b273e', '#0a1530'] :
        ['#102948', '#1b4761', '#26566d', '#183d59', '#102844', '#091a32'];
    shore.forEach((c, i) => sand.addColorStop([0, 0.15, 0.31, 0.47, 0.7, 1][i], c));
    dot(lo, 289, sand, w, 91);
    const rear = dusk ? ['#16102b', '#211b37', '#38274a', '#4c3157'] :
      ['#091e39', '#102741', '#143855', '#1d4a61'];
    const near = dusk ? ['#130f25', '#1c1835', '#302048', '#412957'] :
      ['#06152c', '#0c213a', '#10314a', '#1d485a'];
    const closest = ['#050f24', '#081832', '#0c243d', '#11334b'];
    for (let z = -n; z <= n; z++) {
      random = rng(78664 + z * 346);
      let x = z * 210;
      for (let j = 0; j < 620; j++) {
        const a = x + rnd(0, 209),
          y = rnd(290, 347);
        dot(a, y, j % 3 ? '#73cad226' : '#0618333a', rnd(1, 6));
      }
      for (let j = 0; j < 29; j++) {
        let a = x + rnd(0, 209),
          b = rnd(299, 333);
        for (let f = 0; f < 40; f += 2)
          dot(a + f, b + sin(f * 0.14 + a) * 1.2 + sin(f * 0.28) * 0.54, '#8de5dd23', 2);
      }
      for (let j = 0; j < 34; j++) rock(x + rnd(0, 209), rnd(288, 298), rnd(3, 14), rnd(3, 12), rear);
      for (let j = 0; j < 45; j++) rock(x + rnd(0, 209), rnd(314, 338), rnd(1, 4), rnd(1, 3), rear);
    }
    function fan(x, y, h, colors) {
      const [base, mid, tip] = colors;
      function stem(x0, y0, vx, vy, depth) {
        const x1 = x0 + vx,
          y1 = y0 - vy;
        const thick = depth >= 2 ? 3 : depth ? 2 : 1;
        line(x0, y0, x1, y1, base, thick);
        line(x0, y0, x1, y1, mid);
        if (!depth) {
          dot(x1, y1, tip, 1, 2);
          return;
        }
        const dir = vx < 0 ? -1 : 1;
        stem(x1, y1, vx * 0.38 + rnd(-2, 2), vy * (0.56 + random() * 0.4), depth - 1);
        stem(x1, y1, dir * (0.2 + random() * 0.7) * vy, vy * (0.32 + random() * 0.42), depth - 1);
      }
      for (let s = -1; s <= 1; s++) stem(x, y, h * s * 0.26, h * (s ? 0.25 : 0.4), 3);
    }
    const corals = dusk ? [
      ['#773375', '#c25ba3', '#ff9cde'],
      ['#593b86', '#9473d7', '#f0adff'],
      ['#87315c', '#e4628d', '#ffad94'],
      ['#474277', '#7155b4', '#c6a2fe'],
    ] : polar ? [
      ['#215567', '#28a4a6', '#83ffcf'],
      ['#363577', '#746ab8', '#c7cbff'],
      ['#0d4e74', '#418caf', '#a1e7fa'],
      ['#164a58', '#44a08d', '#85ffc1'],
    ] : [
      ['#713959', '#bc5265', '#ff947e'],
      ['#393d74', '#65599a', '#b58bbc'],
      ['#955047', '#d07854', '#ffbd74'],
      ['#114056', '#21777a', '#56b3a4'],
    ];
    const weed = [];
    for (let z = -n; z <= n; z++) {
      const x = z * 210;
      random = rng(65421 + z * 72);
      for (let i = 0; i < 8; i++) {
        const a = x + rnd(-29, 28);
        rock(a, rnd(312, 325), rnd(8, 17), rnd(9, 29), near);
      }
      if (polar) {
        // Faceted mineral outcrops catch the light along the canyon walls.
        for (const side of [-1, 1]) {
          for (let k = 0; k < 4; k++) {
            const base = x + side * (k * 5 + 4), y = 311 + k * 2;
            const tip = base + side * (k * 4 - 5), top = y - round(23 + 10 * sin(k * 2.3 + z));
            shape('#1b5365', [base - 6, y, tip - 4, top + 6, tip, top, tip + 6, top + 8, base + 5, y]);
            shape('#298582', [base - 5, y, tip - 4, top + 6, tip, top, tip + 1, top + 9]);
            shape('#70c8b0', [tip - 4, top + 6, tip, top, tip + 5, top + 8, tip, top + 6]);
            line(tip, top + 6, base, y - 4, '#56b6b0');
            dot(tip, top, '#abefdf', 1, 2);
          }
        }
      }
      for (let i = 0; i < 18; i++) {
        let a = x + rnd(-34, 35);
        weed.push([a, rnd(308, 324), rnd(19, 56) - abs(a - x) * 0.52, random() * 6, 0]);
      }
      for (let i = 0; i < 12; i++) {
        const a = x + i * 18;
        rock(a, 364, rnd(14, 24), rnd(14, 38), near);
      }
      dot(x, 355, '#06142a', 211, 25);
      for (let j = 0; j < 10; j++) {
        const a = x + j * 21 + rnd(-5, 5),
          y = round(348 - abs(a - x - 105) * 0.15 + rnd(-7, 10));
        for (let k = 0; k < 3; k++) rock(a + rnd(-8, 8), y + rnd(-2, 6), rnd(3, 9), rnd(3, 9), near);
        if (j % 2 === 0 || j === 1) fan(a, y, rnd(9, 23), corals[(j + level + 2 + abs(z)) % 4]);
        else weed.push([a, y, rnd(10, 25), random() * 6, 1]);
      }
      fan(x + 11, 317, 32, corals[(level + abs(z)) % 4]);
      fan(x - 16, 323, 26, corals[(level + 2 + abs(z)) % 4]);
      for (let i = 0; i < 30; i++) {
        const a = x + rnd(0, 209),
          y = rnd(356, 374);
        rock(a, y, rnd(8, 21), rnd(6, 19), closest);
      }
    }
    const veil = g.createLinearGradient(0, 330, 0, 380);
    veil.addColorStop(0, '#06173400');
    veil.addColorStop(1, '#02091afe');
    dot(lo, 330, veil, w, 50);

    const particles = [],
      fish = [];
    for (let z = -n; z <= n; z++) {
      random = rng(29474 + z * 324);
      for (let i = 0; i < 95; i++)
        particles.push([z * 210 + random() * 210, random() * 300, random(), random() * 6]);
      for (let j = 0; j < 3; j++) {
        const a = z * 210 + [6, 188, 116][j],
          b = [115, 163, 74][j] + rnd(-11, 11);
        for (let i = 0; i < 8; i++)
          fish.push([a + rnd(-34, 34), b + rnd(-11, 11), random() * 6, j === 1 ? -1 : 1, rnd(2, 5)]);
      }
    }
    return { level, span, lo, hi, terrain, particles, fish, weed, aurora };
  }
  function draw(ctx, state, left = 0, right = 420, theme = 0) {
    if (theme !== 1 && theme !== 2) theme = 0;
    let cache = caches[theme];
    const t = state.t || 0,
      level = max(0, min(4, state.index | 0));
    const viewL = floor(left / 2),
      viewR = Math.ceil(right / 2);
    const span = Math.ceil(max(105 - viewL, viewR - 105) / 64) * 64;
    if (!cache || cache.level !== level || cache.span < span) {
      cache = rebuild(level, span, theme);
      caches[theme] = cache;
    }
    const { terrain, lo, particles, fish, weed, aurora } = cache;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(2, 2);
    const w = viewR - viewL;
    ctx.drawImage(terrain, viewL - lo, 0, w, 380, viewL, 0, w, 380);
    if (aurora) {
      ctx.globalAlpha = 0.79 + 0.11 * sin(t * 0.63);
      ctx.drawImage(aurora, viewL - lo + 16 + round(9 * sin(t * 0.32)), 0, w, 152, viewL, 0, w, 152);
    }
    function pixel(x, y, dx = 1, dy = 1) {
      ctx.fillRect(round(x), round(y), dx, dy);
    }
    if (theme === 2) {
      // Keep the glowing bells near the side shelves. Each bell contracts
      // just before the upward stroke and trails a few undulating filaments.
      function jelly(x, y, r, phase) {
        if (x < viewL - 20 || x > viewR + 20) return;
        const pulse = sin(phase + t * 1.92);
        x += 4 * sin(phase + t * 0.37);
        y += 9 * cos(phase + t * 0.42) + 2.5 * cos(phase + t * 1.92);
        const radius = round(r * (1 + pulse * 0.09));
        const height = round(r * (0.87 - pulse * 0.14));
        const glow = ctx.createRadialGradient(x, y, 1, x, y, r * 2.7);
        glow.addColorStop(0, '#ea79d377');
        glow.addColorStop(1, '#de5ae100');
        ctx.globalAlpha = 0.69;
        ctx.fillStyle = glow;
        pixel(x - 3 * r, y - 3 * r, 6 * r, 6 * r);
        for (let k = -2; k <= 2; k++) {
          ctx.fillStyle = k % 2 ? '#d380d3' : '#cc9ce3';
          ctx.globalAlpha = k % 2 ? 0.55 : 0.35;
          for (let j = 0; j < r * 2.8 - abs(k) * 3; j++) {
            const drift = 1.6 * sin(k * 2 + phase + t * 1.7 - j * 0.28);
            pixel(x + k * r * 0.26 + drift - j * 0.16, y + j);
          }
        }
        for (let j = 0; j < height; j++) {
          const half = round(radius * Math.sqrt(1 - (j / height) ** 2));
          ctx.fillStyle = '#f681c8';
          ctx.globalAlpha = 0.14 + j / height * 0.26;
          pixel(x - half, y - j, 2 * half + 1);
          ctx.fillStyle = '#ffa6e1';
          ctx.globalAlpha = 0.68;
          pixel(x - half, y - j, 1 + (j > height * 0.8 ? 2 : 0));
          pixel(x + half, y - j);
        }
        ctx.fillStyle = '#ffb8de';
        pixel(x - radius, y, 2 * radius + 1);
        pixel(x - 2, y - height, 5);
        for (let k = -radius + 2; k < radius; k += 3) pixel(x + k, y + 1, 2);
        ctx.fillStyle = '#ffeadb';
        pixel(x - radius * 0.42, y - height * 0.6, 2, 2);
      }
      for (let z = floor(viewL / 210); z <= floor(viewR / 210); z++) {
        const x = z * 210;
        jelly(x + 24, 166 + 9 * sin(z), 10, z + 0.7);
        jelly(x + 36, 102, 5, z + 2.1);
        jelly(x + 181, 96 + 14 * cos(z), 8, z + 4.8);
        jelly(x + 193, 132, 5, z + 3.2);
      }
    }
    ctx.fillStyle = theme === 2 ? '#ffe6b9' : '#c1fff6';
    ctx.globalAlpha = 0.24;
    for (let i = floor(viewL / 4) - 1; i <= viewR / 4 + 1; i++) {
      const phase = i * 23.6;
      pixel(
        i * 4 + 4 * sin(t * 0.76 + phase),
        4 + sin(i * 16) * 3 + cos(t * 1.3 + i * 0.22),
        3 + round(2 * sin(phase + t)),
      );
      pixel(i * 4 - 2 * cos(phase + t * 0.56), 12 + sin(phase * 5.6) * 6 + sin(t * 0.82 + i * 0.4), 2);
    }
    ctx.fillStyle = theme === 2 ? '#201238' : '#052948';
    ctx.globalAlpha = 0.48;
    for (const [a, b, p, d, r] of fish) {
      const x = a + sin(t * 0.13 + p * 0.06) * 34 * d + sin(t + p) * 2 * d,
        y = b + sin(t * 0.91 + p) * 1.8;
      if (x < viewL - 8 || x > viewR + 8) continue;
      const dir = cos(t * 0.13 + p * 0.06) > 0 ? d : -d;
      pixel(x, y, r);
      pixel(x + 1, y - 1, r - 2 || 1);
      if (r >= 4) pixel(x + 1, y + 1, r - 2);
      if (sin(t * 6 + p) > 0.1) pixel(x + (dir > 0 ? -1 : r), y - 1, 1, 3);
    }
    ctx.fillStyle = theme === 2 ? '#ffe8f7' : '#b1ffff';
    for (const [a, b, p, q] of particles) {
      const x = a + sin(t * 0.43 + q) * 3,
        y = (b + 300 - ((t * (1 + p * 4)) % 300)) % 300;
      if (x < viewL || x > viewR) continue;
      ctx.globalAlpha = 0.07 + p * 0.18 + 0.07 * sin(q + t * 1.2);
      pixel(x, y);
    }
    for (let z = floor(viewL / 105) - 1; z < viewR / 105 + 1; z++) {
      for (let k = 0; k < 6; k++) {
        let dy = (t * 11 + [0, 5, 13, 31, 37, 86][k] + z * 53 + 1000) % 125;
        const x = z * 105 + 17 + sin(dy * 0.13 + z) * 2 + k * 1.5,
          y = 308 - dy;
        ctx.globalAlpha = (1 - dy / 125) * 0.42;
        if (k % 2) {
          pixel(x - 1, y, 1, 2);
          pixel(x, y - 1, 2);
          pixel(x + 2, y);
          pixel(x, y + 2);
        } else pixel(x, y);
      }
    }
    ctx.globalAlpha = 1;
    for (const [x, y, h, p, front] of weed) {
      if (x < viewL - 12 || x > viewR + 12) continue;
      const lean = sin(p) * 0.3;
      ctx.fillStyle = theme === 2 ? (front ? '#4a2750' : '#291c40') : (front ? '#124557' : '#0b384b');
      for (let i = 0; i < h; i += 1) {
        const f = i / h,
          dx = sin(i * 0.19 + t * 1.12 + p) * (1 + 2 * f) + lean * i + sin(t * 0.85 + p) * f * 3;
        pixel(x + dx, y - i, i < h * 0.74 ? 3 : 2);
      }
      ctx.fillStyle = theme === 2 ? (front ? '#804770' : '#533366') : (front ? '#298383' : '#195769');
      for (let i = 3; i < h; i += 3) {
        const f = i / h,
          dx = sin(i * 0.19 + t * 1.12 + p) * (1 + 2 * f) + lean * i + sin(t * 0.85 + p) * f * 3;
        pixel(x + dx, y - i, 1, 2);
      }
    }
    ctx.restore();
  }
  globalThis.Ocean = { draw };
})();
