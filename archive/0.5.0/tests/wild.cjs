'use strict';

// GAME_FILE=index.html node tests/wild.cjs。每次从已开门的驾驶航迹进入，秘宫操作不预填。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const ReefRun = require('../src/reef.js');
const Depths = require('../src/depths.js');

const file = path.resolve(process.env.GAME_FILE || path.join(__dirname, '../output/深海打捞探险.html'));
const key = 'deepsea.reef.v1';
const cells = Array.from({ length: 16 }, (_, i) => i);
const stone = i => '#stones [data-stone="' + i + '"]';

function fixture(biome) {
  const stage = biome === 'vent' ? 1 : 2, seed = 5, roll = 0.43;
  const room = Depths.room(stage, roll, '', 0, seed);
  const game = ReefRun.create(stage, 2, seed, '', room.danger, {
    pilot: true, biome, event: room.event, hullLevel: 2, clawLevel: 1, boons: [],
  });
  const moves = [];
  for (const node of game.state.nodes) {
    if (node.kind !== 'lock' || node.gone) continue;
    assert.ok(game.sweep(node.x, node.y));
    assert.ok(game.act('search', node.x, node.y));
    game.step(8);
    moves.push(['sail', node.x, node.y], ['search', node.x, node.y]);
  }
  assert.equal(game.state.locks, 0);
  assert.equal(game.state.chest, false);
  moves.push(['sail', 210, 505], ['open', 0, 0]);
  return {
    stage, cleared: stage, biome, seed, roll, moves, controls: 'helm', rift: true,
    expedition: true, gear: 2, clawLevel: 1, hullLevel: 2, collection: ['claw', 'bell', 'sun', 'orb'],
  };
}

// 独立按格子上的图案计算结果，既不读取引擎的预判，也不从标签直接挑最大数字。
function target({ tiles, biome }, i) {
  if (biome === 'vent') {
    return cells.filter(j => tiles[j] === 'plate' && (i % 4 === j % 4 || (i >> 2) === (j >> 2)));
  }
  const out = [], directions = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
  let x = i % 4, y = i >> 2;
  while (x >= 0 && x < 4 && y >= 0 && y < 4 && !out.includes(4 * y + x)) {
    out.push(4 * y + x);
    const [dx, dy] = directions[tiles[4 * y + x]];
    x += dx;
    y += dy;
  }
  return out;
}

async function visit(browser, biome, viewport) {
  const log = fixture(biome);
  const context = await browser.newContext({
    viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2, offline: true, locale: 'zh-CN',
  });
  const errors = [];
  const deadline = setTimeout(() => context.close({ reason: biome + ' 秘宫超时' }), 45000);
  try {
    const page = await context.newPage();
    const touch = await context.newCDPSession(page);
    page.setDefaultTimeout(6000);
    page.on('pageerror', e => errors.push(e.stack || e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request', req => { if (/^https?:/i.test(req.url())) errors.push('外部请求 ' + req.url().slice(0, 120)); });
    page.on('requestfailed', req => errors.push(req.url().slice(0, 120) + ' ' + req.failure()?.errorText));
    await page.addInitScript(({ key, log }) => {
      if (location.protocol !== 'file:' || window !== top || sessionStorage.getItem('wildSeeded')) return;
      localStorage.setItem(key, JSON.stringify(log));
      sessionStorage.setItem('wildSeeded', '1');
    }, { key, log });
    const epoch = Date.now();
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 60000);
    const tick = ms => page.clock.runFor(ms);
    const state = () => page.evaluate(() => window.diveState());
    const record = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    async function tap(selector) {
      await page.locator(selector).tap();
      await tick(80);
      return state();
    }
    async function reload() {
      const first = await state(), saved = await record();
      await page.reload();
      await tick(112);
      const again = await state();
      for (const name of ['panel', 'phase', 'guardian', 'chamber', 'hold', 'collection', 'hull', 'parts']) {
        assert.deepEqual(again[name], first[name], '刷新不应改变 ' + name);
      }
      assert.deepEqual((await record()).shrine, saved.shrine);
      return again;
    }
    async function point(i) {
      const rect = await page.locator(stone(i)).boundingBox();
      return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) };
    }
    async function finger(type, p) {
      await touch.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
      await tick(type === 'touchStart' ? 560 : 80);
    }

    await page.goto(pathToFileURL(file).href);
    await tick(112);
    const before = await state();
    assert.deepEqual([before.phase, before.panel, before.locks], ['won', 'found', 0]);
    assert.deepEqual((await record()).moves, log.moves, '开门航迹不能在重放时截断');
    const seal = biome === 'vent' ? 'moon' : 'wave';
    let current = await tap('#enterShrine');
    assert.equal(current.panel, 'shrine');
    assert.equal(current.guardian.biome, biome);
    assert.equal(current.chamber.seal, seal);
    assert.equal(await page.locator('#heading').innerText(), biome === 'vent' ? '熔甲蟹' : '冰翼鳐');
    assert.equal(await page.locator('#stones button').count(), 16);
    const board = await page.locator('#stones').boundingBox();
    assert.ok(board.x >= 0 && board.y >= 0 && board.x + board.width <= viewport.width &&
      board.y + board.height <= viewport.height, '整张棋盘在手机上应看得见');

    // 长按、滑出棋盘、松手取消。随后滑到另一格，确认只执行最后一次预览。
    await finger('touchStart', await point(0));
    await finger('touchMove', { x: 3, y: 20 });
    await finger('touchEnd');
    assert.deepEqual((await state()).guardian, current.guardian);
    assert.deepEqual((await record()).shrine, []);
    for (let turn = 0; turn < 5 && current.guardian.phase === 'fight'; turn++) {
      const g = current.guardian;
      const counts = cells.map(i => target(g, i).length);
      const i = counts.indexOf(Math.max(...counts)), expected = target(g, i);
      const shown = await page.locator('#stones button').evaluateAll(nodes => nodes.map(n => n.dataset.kind));
      assert.deepEqual(shown, g.tiles);
      if (turn === 0) {
        await finger('touchStart', await point((i + 1) % 16));
        await finger('touchMove', await point(i));
        assert.ok(await page.locator(stone(i)).evaluate(cell => cell.classList.contains('aimed')));
        assert.equal(await page.locator('#stones .linked').count(), expected.length);
        if (biome === 'vent') assert.equal(await page.locator('#stones .lane').count(), 7);
        else {
          const path = await page.locator('#stones [data-step]').evaluateAll(list =>
            list.sort((a, b) => a.dataset.step - b.dataset.step).map(c => +c.dataset.stone));
          assert.deepEqual(path, expected);
        }
        assert.deepEqual((await state()).guardian, g, '按住预览不得提前扣行动');
        await finger('touchEnd');
        current = await state();
      } else current = await tap(stone(i));
      const hit = current.guardian;
      assert.deepEqual(hit.removed, expected);
      assert.deepEqual([hit.turns, hit.left, hit.hp], [turn + 1, g.left - 1, Math.max(0, g.hp - expected.length)]);
      if (turn === 0) {
        current = await reload();
        await page.locator(stone(0)).focus();
        await page.keyboard.press('ArrowDown');
        assert.equal(await page.locator('#stones :focus').getAttribute('data-stone'), '4');
        assert.equal(await page.locator('#stones .linked').count(), target(hit, 4).length);
      }
    }
    assert.equal(current.guardian.phase, 'won');
    assert.deepEqual(current.hold, before.hold, '确认前不可入舱');
    const taken = await tap('#ritual-take');
    assert.equal(taken.panel, 'found');
    assert.ok(taken.chamber.claimed && !taken.chamber.bound && taken.chamber.finished);
    assert.deepEqual(taken.hold, [...before.hold, seal]);
    assert.deepEqual(taken.collection, log.collection);
    await reload();
    assert.equal(await page.locator('#enterShrine').count(), 0);
    const port = await tap('#bank');
    assert.equal(port.panel, 'port');
    assert.deepEqual(port.collection, [...new Set([...log.collection, ...taken.hold])]);
    assert.deepEqual(port.hold, []);
    assert.equal(port.parts, Depths.salvage(log, taken.hold));
    assert.equal((await record()).shrine, null);
    await tap('#sail');
    const next = await reload();
    assert.equal(next.stage, log.stage + 1);
    assert.deepEqual(next.collection, port.collection);
    assert.equal(next.parts, port.parts);
    assert.deepEqual(errors, []);
    console.log(biome, viewport.width + '×' + viewport.height, '触屏预览、战中重载、取印及返港通过');
  } finally {
    clearTimeout(deadline);
    if (errors.length) console.error(errors.join('\n'));
    await context.close();
  }
}

async function run() {
  assert.ok(fs.existsSync(file), '缺少离线页面，请用 GAME_FILE 指定游戏入口');
  const browser = await chromium.launch({ headless: true, timeout: 15000 });
  try {
    await visit(browser, 'vent', { width: 320, height: 568 });
    await visit(browser, 'ice', { width: 390, height: 844 });
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
