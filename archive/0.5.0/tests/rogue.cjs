'use strict';

// GAME_FILE=index.html node tests/rogue.cjs。每个场景启动独立的离线触屏上下文。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const file = path.resolve(process.env.GAME_FILE || path.join(__dirname, '../output/深海打捞探险.html'));
const key = 'deepsea.reef.v1';
const collection = ['claw', 'bell', 'compass', 'shell', 'jade', 'lamp', 'eye'];
const equipped = { expedition: true, seed: 1, roll: 0.03, collection, parts: 4 };
// 旧版第二层航行中，已在第一层受损、带货，横冲两次后下一步会被电击。
const underway = {
  stage: 1, cleared: 1, chain: 1, damage: 2, seed: 0, roll: 0.5,
  hold: ['compass', 'eye', 'claw'], moves: [['dash', 366, 205], ['dash', 54, 205]],
};

async function timed(promise, label, ms = 8000) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(label + ' 超时')), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function visit(browser, viewport, fixture, test) {
  const context = await browser.newContext({
    viewport, offline: true, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'zh-CN',
  });
  const errors = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', e => errors.push(e.stack || e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request', req => { if (/^https?:/i.test(req.url())) errors.push('外部请求 ' + req.url().slice(0, 120)); });
    page.on('requestfailed', req => errors.push(req.url().slice(0, 120) + ' ' + req.failure()?.errorText));
    await page.addInitScript(({ key, fixture }) => {
      if (window !== top || location.protocol !== 'file:' || sessionStorage.getItem('rogueSeeded')) return;
      localStorage.setItem(key, JSON.stringify(fixture));
      sessionStorage.setItem('rogueSeeded', '1');
    }, { key, fixture });
    const epoch = Date.now();
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 60000);
    const tick = ms => timed(page.clock.runFor(ms), '推进 ' + ms + ' 毫秒');
    const state = () => timed(page.evaluate(() => window.diveState()), '读取游戏快照');
    const record = () => timed(page.evaluate(k => JSON.parse(localStorage.getItem(k)), key), '读取航迹');
    const tap = async selector => {
      await page.locator(selector).tap();
      await tick(48);
      return state();
    };
    const reload = async () => {
      await page.reload();
      await tick(96);
      return state();
    };
    async function play(mode, target) {
      const before = await state();
      const node = typeof target === 'string' ? before.nodes.find(n => !n.gone && n.kind === target) : target;
      assert.ok(node, '找不到目标 ' + target);
      if (mode === 'claw') assert.equal((await tap('#claw')).tool, 'claw');
      const rect = await page.locator('#sea').boundingBox();
      const x = rect.x + rect.width / 2 + (node.x - 210) * Math.min(rect.height / 760, rect.width / 354);
      const y = rect.y + node.y * rect.height / 760;
      await timed(page.touchscreen.tap(x, y), '触屏 ' + mode);
      await tick(48);
      assert.equal((await state()).phase, mode);
      for (let i = 0; i < 32; i++) {
        await tick(144);
        const after = await state();
        if (!['aim', 'won'].includes(after.phase)) continue;
        assert.equal(after.turns, before.turns + 1);
        if (node.id !== undefined) assert.ok(after.nodes[node.id].gone, '应命中 ' + target);
        return after;
      }
      assert.fail('行动未结束 ' + mode);
    }

    await page.goto(pathToFileURL(file).href + '#arcade');
    await tick(96);
    await timed(test({ page, state, record, tap, play, reload }), test.name, 60000);
    assert.deepEqual(errors, []);
  } finally {
    if (errors.length) console.error(errors.join('\n'));
    await context.close();
  }
}

async function upgrades({ page, state, record, tap, play, reload }) {
  const first = await state();
  assert.deepEqual([first.parts, first.hull, first.clawLeft, first.mods.event], [4, 3, 1, 'cache']);
  assert.equal((await tap('#dockBtn')).panel, 'port');
  const hull = await tap('[data-upgrade="hull"]');
  assert.deepEqual([hull.hullLevel, hull.maxHull, hull.parts], [1, 4, 2]);
  const claw = await tap('[data-upgrade="claw"]');
  assert.deepEqual([claw.clawLevel, claw.parts], [1, 0]);
  assert.equal(await page.locator('[data-upgrade]:enabled').count(), 0);
  const start = await tap('#sail');
  assert.deepEqual([start.hull, start.clawLeft, start.clawMax, start.parts], [4, 2, 2, 0]);
  assert.equal(await page.locator('#nodes [role=meter]').getAttribute('aria-valuenow'), '4');

  const signal = await play('claw', 'signal');
  assert.deepEqual(signal.hold, ['compass', 'lamp']);
  assert.equal(signal.clawLeft, 1);
  assert.ok(await page.locator('#dockBtn').isHidden(), '途中禁止再次改装');
  const chest = await play('claw', 'chest');
  assert.deepEqual(chest.pickups, ['signal', 'chest']);
  assert.deepEqual(chest.hold, ['compass', 'lamp', 'eye']);
  assert.equal(chest.clawLeft, 0);
  assert.ok(await page.locator('#claw').isDisabled());
  const dash = await play('dash', 'lock');
  assert.deepEqual([dash.locks, dash.clawLeft, dash.hull], [1, 2, 4]);
  const clear = await play('claw', 'lock');
  assert.deepEqual([clear.phase, clear.panel, clear.hull], ['won', 'found', 4]);
  assert.deepEqual(clear.hold, ['compass', 'lamp', 'eye', 'claw']);
  assert.equal(clear.parts, 0, '返港前不能提前获得拆解零件');
  const path = '[data-path="1"]';
  assert.equal(await page.locator(path).getAttribute('aria-pressed'), 'false');
  await tap(path);
  assert.equal(await page.locator(path).getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator(path).innerText(), /蓄能/);
  assert.match(await page.locator('#forecast').innerText(), /3\/4/);
  const next = await tap('#nextReef');
  assert.deepEqual([next.stage, next.chain, next.rift, next.hull, next.maxHull], [1, 1, true, 3, 4]);
  assert.deepEqual(next.boons, ['charge']);
  assert.deepEqual([next.mods.event, next.energy, next.clawLeft], ['swarm', 4, 2]);
  assert.ok(await page.locator('#pulse').isEnabled());
  assert.deepEqual(next.hold, clear.hold);
  assert.equal((await record()).damage, 1);
  const restored = await reload();
  for (const name of ['stage', 'seed', 'chain', 'rift', 'hull', 'boons', 'energy', 'hold', 'mods', 'clawLeft', 'nodes']) {
    assert.deepEqual(restored[name], next[name], '重载丢失 ' + name);
  }

  // 未通关就返港，不能领取金棺。三件普通重复物和一件重复金面共拆六个零件。
  assert.equal((await tap('#returnPort')).panel, 'extract');
  const port = await tap('#bank');
  assert.deepEqual([port.panel, port.hull, port.parts, port.rift, port.chain], ['port', 4, 6, false, 0]);
  assert.deepEqual(port.hold, []);
  assert.deepEqual(port.boons, []);
  assert.deepEqual(port.collection, collection);
  await tap('#sail');
  const again = await reload();
  assert.deepEqual([again.stage, again.hull, again.clawLeft, again.parts, again.energy], [1, 4, 2, 6, 0]);
  assert.deepEqual(again.mods.boons, []);
  assert.deepEqual(again.hold, []);
  console.log('船体和双爪升级、连抓、裂隙扣血、蓄能、重载、撤离和零件结算通过。');
}

async function legacy({ page, state, record, tap, play, reload }) {
  const before = await state();
  assert.deepEqual([before.stage, before.seed, before.mods.event, before.hull], [1, 0, '', 1]);
  assert.deepEqual([before.turns, before.x, before.y, before.eel.countdown], [2, 366, 205, 1]);
  assert.ok(before.eel.warning && !before.nodes.some(n => n.kind === 'signal'));
  assert.deepEqual(before.hold, underway.hold);
  const replay = await reload();
  assert.deepEqual(replay.nodes, before.nodes);
  assert.deepEqual([replay.turns, replay.x, replay.hull], [2, 366, 1]);
  const old = await record();
  assert.equal(old.expedition, false);
  assert.deepEqual(old.moves, underway.moves);
  const port = await play('dash', { x: 114, y: 205 });
  assert.equal(port.panel, 'port');
  assert.match(await page.locator('#heading').innerText(), /紧急上浮/);
  assert.match(await page.locator('#dialogBody').innerText(), /遗失 2 件/);
  assert.deepEqual(port.collection, ['compass'], '紧急上浮只保留最早一件');
  assert.deepEqual(port.hold, []);
  assert.equal(port.parts, 0);
  const migrated = await record();
  assert.ok(migrated.expedition && migrated.seed > 0);
  assert.deepEqual(migrated.moves, []);
  assert.deepEqual([migrated.stage, migrated.damage, migrated.chain], [1, 0, 0]);
  const fresh = await tap('#sail');
  assert.deepEqual([fresh.turns, fresh.hull, fresh.seed], [0, 3, migrated.seed]);
  assert.equal(fresh.nodes.filter(n => n.kind === 'signal').length, 1);
  assert.deepEqual(fresh.collection, ['compass']);
  console.log('旧档原图回放、一血触电紧急上浮、损失顺序和返港后迁移通过。');
}

async function run() {
  assert.ok(fs.existsSync(file), '缺少离线页面，可通过 GAME_FILE 指定入口');
  const browser = await chromium.launch({ headless: true, timeout: 15000 });
  try {
    await visit(browser, { width: 390, height: 844 }, equipped, upgrades);
    await visit(browser, { width: 320, height: 568 }, underway, legacy);
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
