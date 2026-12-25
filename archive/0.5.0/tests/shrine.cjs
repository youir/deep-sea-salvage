'use strict';

// GAME_FILE=index.html node tests/shrine.cjs。固定海图，真实通关后才进入秘宫。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const file = path.resolve(process.env.GAME_FILE || path.join(__dirname, '../output/深海打捞探险.html'));
const key = 'deepsea.reef.v1';
const baseCargo = ['shell', 'compass', 'claw'];

async function visit(browser, choice, viewport) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, offline: true, locale: 'zh-CN',
  });
  const errors = [];
  const timeout = setTimeout(() => context.close({ reason: '秘宫验收超时 ' + choice }), 60000);
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', e => errors.push(e.stack || e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request', req => { if (/^https?:/i.test(req.url())) errors.push('外部请求 ' + req.url().slice(0, 120)); });
    page.on('requestfailed', req => errors.push(req.url().slice(0, 120) + ' ' + req.failure()?.errorText));
    // 仅取印这一路预先持有一枚日曜印，返港应且只应得到一个重复品零件。
    const collection = choice === 'take' ? ['sun'] : [];
    await page.addInitScript(({ key, collection }) => {
      if (location.protocol !== 'file:' || window !== top || sessionStorage.getItem('shrineSeeded')) return;
      localStorage.setItem(key, JSON.stringify({ seed: 3, roll: 0.43, expedition: true, collection }));
      sessionStorage.setItem('shrineSeeded', '1');
    }, { key, collection });
    const epoch = Date.now();
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 60000);
    const tick = ms => page.clock.runFor(ms);
    const state = () => page.evaluate(() => window.diveState());
    const record = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const tap = async selector => {
      await page.locator(selector).tap();
      await tick(64);
      return state();
    };
    async function reload() {
      const original = await state(), before = await record();
      await page.reload();
      await tick(112);
      const restored = await state();
      for (const k of ['stage', 'seed', 'turns', 'nodes', 'phase', 'panel', 'guardian', 'chamber',
        'cursed', 'hull', 'hold', 'collection', 'parts']) {
        assert.deepEqual(restored[k], original[k], '刷新不应改变 ' + k);
      }
      assert.deepEqual((await record()).shrine, before.shrine, '回放不应再次写入秘宫动作');
      return restored;
    }
    async function play(mode, kind) {
      const before = await state();
      const node = before.nodes.find(n => !n.gone && n.kind === kind);
      assert.ok(node, '找不到 ' + kind);
      if (mode === 'claw') assert.equal((await tap('#claw')).tool, 'claw');
      const rect = await page.locator('#sea').boundingBox();
      await page.touchscreen.tap(
        rect.x + rect.width / 2 + (node.x - 210) * Math.min(rect.width / 354, rect.height / 760),
        rect.y + node.y * rect.height / 760,
      );
      await tick(48);
      assert.equal((await state()).phase, mode);
      for (let i = 0; i < 32; i++) {
        await tick(144);
        const after = await state();
        if (!['aim', 'won'].includes(after.phase)) continue;
        assert.equal(after.turns, before.turns + 1);
        assert.ok(after.nodes[node.id].gone, '未命中 ' + kind);
        return after;
      }
      assert.fail('等待行动结束超时 ' + mode);
    }
    async function strike(small) {
      const before = (await state()).guardian;
      assert.equal(before.phase, 'fight');
      // 用界面标出的连消数量选择目标，再核对实际伤害和剩余行动次数。
      const sizes = await page.locator('#stones [data-stone]').evaluateAll(list =>
        list.map(b => Number(b.getAttribute('aria-label').match(/(\d+)连/)[1])));
      assert.equal(sizes.length, 16);
      const amount = small ? Math.min(...sizes) : Math.max(...sizes);
      const i = sizes.indexOf(amount);
      const after = await tap('#stones [data-stone="' + i + '"]');
      const g = after.guardian;
      assert.equal(g.turns, before.turns + 1);
      assert.equal(g.lastHit, amount);
      assert.equal(g.hp, Math.max(0, before.hp - amount));
      assert.equal(g.left, before.left - 1);
      return after;
    }

    await page.goto(pathToFileURL(file).href + '#arcade');
    await tick(112);
    const cleared = await play('dash', 'lock');
    assert.deepEqual([cleared.phase, cleared.panel, cleared.hull], ['won', 'found', 3]);
    assert.deepEqual(cleared.hold, baseCargo);
    let s = await tap('#enterShrine');
    assert.equal(s.panel, 'shrine');
    assert.deepEqual([s.guardian.phase, s.guardian.left, s.guardian.hp], ['fight', 3, 12]);
    assert.equal((await record()).shrine.length, 0);
    if (choice !== 'take') {
      await strike(true);
      await reload();
      await strike(true);
      s = await strike(true);
      assert.deepEqual([s.guardian.phase, s.guardian.left, s.hull], ['warning', 0, 3]);
      assert.equal(await page.locator('#stones button:disabled').count(), 16);
      assert.ok(await page.locator('#ritual-push').isVisible());
      if (choice === 'bind') {
        s = await tap('#ritual-push');
        assert.deepEqual([s.guardian.left, s.guardian.damage, s.chamber.damage, s.hull], [3, 1, 1, 2]);
        assert.equal(await page.locator('#shrineStats [role=meter]').getAttribute('aria-valuenow'), '2');
        s = await reload();
      }
    }
    if (choice !== 'leave') {
      for (let i = 0; i < 3 && s.guardian.phase === 'fight'; i++) s = await strike(false);
      assert.equal(s.guardian.phase, 'won');
      assert.deepEqual(s.hold, baseCargo, '选择奖励前不应提前入舱');
      if (choice === 'bind') await reload();
    }
    const result = await tap('#ritual-' + choice);
    assert.equal(result.panel, 'found');
    assert.deepEqual(result.chamber, {
      seal: 'sun', damage: choice === 'bind' ? 1 : 0,
      claimed: choice !== 'leave', bound: choice === 'bind', finished: true,
    });
    assert.equal(result.hull, choice === 'bind' ? 2 : 3);
    const goods = choice === 'leave' ? baseCargo : [...baseCargo, 'sun'];
    assert.deepEqual(result.hold, goods);
    assert.equal((await record()).shrine.at(-1), choice);
    await reload();
    assert.equal(await page.locator('#enterShrine').count(), 0, '已结算的秘宫不能再次挑战领奖');

    let cargo = goods;
    if (choice === 'bind') {
      const next = await tap('#nextReef');
      assert.deepEqual([next.stage, next.cursed, next.hull, next.rift], [1, true, 2, false]);
      assert.deepEqual([next.mods.event, next.eel.countdown], ['cache', 2]);
      assert.deepEqual(next.hold, goods);
      assert.equal((await record()).shrine, null);
      await reload();
      const defended = await play('claw', 'eel');
      assert.equal(defended.eel.alive, false);
      assert.ok(!defended.hold.includes('orb'), '击退电鳗后还须过关才可拿黑潮珠');
      await play('dash', 'lock');
      const clean = await play('claw', 'lock');
      assert.equal(clean.phase, 'won');
      cargo = [...goods, 'bell', 'orb'];
      assert.deepEqual(clean.hold, cargo);
      await reload();
    }
    const port = await tap('#bank');
    const expected = [...new Set([...collection, ...cargo])];
    const parts = choice === 'take' ? 1 : 0;
    assert.deepEqual([port.panel, port.cursed, port.hull, port.parts], ['port', false, 3, parts]);
    assert.deepEqual(port.hold, []);
    assert.deepEqual(port.collection, expected);
    await tap('#sail');
    const saved = await reload();
    assert.deepEqual([saved.turns, saved.parts, saved.cursed], [0, parts, false]);
    assert.deepEqual(saved.collection, expected);
    assert.deepEqual(saved.hold, []);
    assert.equal((await record()).shrine, null);
    assert.deepEqual(errors, []);
    console.log('秘宫触屏验收通过', choice, viewport.width + '×' + viewport.height);
  } finally {
    clearTimeout(timeout);
    if (errors.length) console.error(errors.join('\n'));
    await context.close();
  }
}

async function run() {
  assert.ok(fs.existsSync(file), '缺少离线页面，可通过 GAME_FILE 指定入口');
  const browser = await chromium.launch({ headless: true, timeout: 15000 });
  try {
    await visit(browser, 'bind', { width: 390, height: 844 });
    await visit(browser, 'leave', { width: 320, height: 568 });
    await visit(browser, 'take', { width: 360, height: 740 });
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
