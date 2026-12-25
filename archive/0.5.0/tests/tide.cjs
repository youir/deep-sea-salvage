'use strict';

// GAME_FILE=index.html node tests/tide.cjs。只在首次打开时注入航次，其后只通过触屏操作。
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(
  path.resolve(process.env.GAME_FILE || path.join(__dirname, '../output/深海打捞探险.html')),
).href;
const key = 'deepsea.reef.v1';
const fixture = {
  collection: ['sun', 'moon', 'wave', 'claw', 'bell'],
  stage: 1,
  cleared: 1,
  chain: 1,
  cursed: true,
  expedition: true,
  seed: 1,
  roll: 0.5,
  clawLevel: 1,
  sound: false,
};

async function layout(page, width) {
  const errors = await page.evaluate((width) => {
    const issues = [];
    if (innerWidth !== width || document.documentElement.scrollWidth > width) issues.push('页面横向滚动');
    const modal = document.querySelector('#modal[open]');
    const selectors = modal
      ? '#modal, #modal .window, #dialogBody, #dialogBody button'
      : '#reefTools button, #reefCount, #reefActions, #reefHint';
    for (const el of document.querySelectorAll(selectors)) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const name = el.id || el.className || el.tagName;
      if (r.left < -1 || r.right > width + 1 || el.scrollWidth > el.clientWidth + 1)
        issues.push(name + ' 横向溢出 ' + JSON.stringify([r.left, r.right, el.clientWidth, el.scrollWidth]));
      if (!modal && (r.top < -1 || r.bottom > innerHeight + 1 || el.scrollHeight > el.clientHeight + 1))
        issues.push(name + ' 纵向溢出 ' + JSON.stringify([r.top, r.bottom, el.clientHeight, el.scrollHeight]));
      // 对话框允许上下滚动。主画面可操作按钮则应直接命中。
      if (!modal && el.matches('button:enabled')) {
        const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!el.contains(target)) issues.push(name + ' 被遮挡或超出屏幕');
      }
    }
    return issues;
  }, width);
  assert.deepEqual(errors, [], width + 'px 布局异常 ' + errors.join('、'));
}

async function exercise(browser, viewport, clear) {
  const context = await browser.newContext({
    viewport,
    offline: true,
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    locale: 'zh-CN',
  });
  const errors = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => errors.push(e.stack || e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('request', (r) => {
      if (/^https?:/i.test(r.url())) errors.push('联网 ' + r.url());
    });
    page.on('requestfailed', (r) => errors.push(r.url().split('/').at(-1) + ' ' + r.failure()?.errorText));
    await page.addInitScript(
      ({ key, fixture }) => {
        if (window !== top || location.protocol !== 'file:' || sessionStorage.getItem('tideSeeded')) return;
        localStorage.setItem(key, JSON.stringify(fixture));
        sessionStorage.setItem('tideSeeded', '1');
      },
      { key, fixture },
    );
    const start = Date.now();
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 60000);
    await page.goto(url + '#arcade');
    const tick = (ms) => page.clock.runFor(ms);
    const state = () => page.evaluate(() => window.diveState());
    const record = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    const check = () => layout(page, viewport.width);
    const tap = async (selector) => {
      await page.locator(selector).tap();
      await tick(48);
      return state();
    };
    const reload = async () => {
      await page.reload();
      await tick(96);
      return state();
    };
    async function skill(ready) {
      const button = page.locator('#reefActions #summonTide');
      const s = await state();
      assert.equal(s.sealCount, 3);
      assert.equal(s.tideReady, ready, '召唤状态');
      assert.equal(s.tideSpent, !ready, '跨层召唤次数');
      assert.equal((await button.isVisible()) && (await button.isEnabled()), ready, '唤潮按钮状态');
    }
    // 仅以动画的稳定状态作为下一步操作起点，避免使用固定的真实等待时间。
    async function finish(turn) {
      for (let i = 0; i < 25; i++) {
        await tick(160);
        const s = await state();
        if (s.phase !== 'aim' && s.phase !== 'won') continue;
        assert.equal(s.turns, turn);
        return s;
      }
      assert.fail('第 ' + turn + ' 步未结算');
    }
    async function hit(mode, kind) {
      const s = await state(),
        n = s.nodes.find((n) => n.kind === kind && !n.gone);
      assert.ok(n, '找不到目标 ' + kind);
      if (mode === 'claw') assert.equal((await tap('#claw')).tool, 'claw');
      const box = await page.locator('#sea').boundingBox();
      const x = box.x + box.width / 2 + (n.x - 210) * Math.min(box.width / 354, box.height / 760);
      await page.touchscreen.tap(x, box.y + (n.y * box.height) / 760);
      const result = await finish(s.turns + 1);
      assert.ok(result.nodes[n.id].gone, '没有命中 ' + kind);
      return result;
    }
    await tick(96);
    const initial = await state();
    assert.deepEqual([initial.stage, initial.chain, initial.turns, initial.eel.countdown], [1, 1, 0, 2]);
    assert.equal(initial.cursed, true);
    assert.match(await page.locator('#signalTag').innerText(), /咒珠/);
    assert.equal((await record()).cursed, true);
    await skill(true);
    await check();

    if (clear) {
      // 触腕尚未抓到宝物时刷新，也应重放完整的一次召唤。
      const cast = await tap('#summonTide');
      assert.equal(cast.phase, 'tide');
      assert.deepEqual(
        (await record()).moves.map((m) => m[0]),
        ['tide'],
      );
      const replay = await reload();
      assert.deepEqual([replay.turns, replay.chest, replay.signal, replay.star], [1, true, true, false]);
      assert.deepEqual(replay.hold, ['compass', 'shell', 'jade']);
      await skill(false);
      const undo = await tap('#undo');
      assert.deepEqual(undo.nodes, initial.nodes);
      assert.deepEqual([undo.turns, undo.hold, undo.eel.countdown, undo.tideUsed], [0, [], 2, false]);
      assert.deepEqual((await record()).moves, []);
      await reload();
      await skill(true);
    }
    await tap('#summonTide');
    const pickup = await finish(1);
    assert.deepEqual([pickup.x, pickup.y, pickup.clawLeft], [initial.x, initial.y, 2]);
    assert.deepEqual([pickup.tideUsed, pickup.star, pickup.eel.warning], [true, false, true]);
    assert.deepEqual(pickup.pickups, ['chest', 'signal']);
    assert.deepEqual(pickup.hold, ['compass', 'shell', 'jade']);
    await skill(false);
    await check();

    const defeated = await hit('claw', 'eel');
    assert.equal(defeated.eel.alive, false);
    assert.ok(defeated.locks > 0 && !defeated.hold.includes('orb'), '只击退电鳗不能提前获得黑潮珠');
    assert.match(await page.locator('#signalTag').innerText(), /待过关/);
    await check();
    if (clear) {
      await hit('claw', 'lock');
      await hit('dash', 'lock');
      const won = await hit('claw', 'lock');
      assert.deepEqual([won.phase, won.panel, won.locks], ['won', 'found', 0]);
      assert.equal(won.hold.filter((id) => id === 'orb').length, 1);
      assert.ok(!won.collection.includes('orb'), '未返港不能入库');
      assert.match(await page.locator('#dialogBody').innerText(), /黑潮珠/);
      await check();
      const next = await tap('#nextReef');
      assert.deepEqual([next.stage, next.chain, next.turns], [2, 2, 0]);
      assert.equal(next.cursed, false);
      assert.deepEqual(next.hold, won.hold);
      assert.equal((await record()).tideSpent, true);
      await skill(false);
      const restored = await reload();
      assert.deepEqual(restored.hold, won.hold);
      await skill(false);
      await check();
    }
    assert.equal((await tap('#returnPort')).panel, 'extract');
    if (!clear) assert.match(await page.locator('#dialogBody').innerText(), /黑潮珠|咒珠/);
    await check();
    const port = await tap('#bank');
    assert.deepEqual([port.panel, port.chain, port.hold], ['port', 0, []]);
    assert.equal(port.collection.includes('orb'), clear);
    await check();
    const log = await record();
    assert.deepEqual([log.collection.includes('orb'), log.tideSpent, log.cursed], [clear, false, false]);
    await tap('#sail');
    await skill(true);
    const saved = await reload();
    assert.equal(saved.collection.includes('orb'), clear);
    await skill(true);
    await check();
    assert.deepEqual(errors, []);
    console.log(
      viewport.width +
        'px 离线触屏通过，' +
        (clear ? '三印重放、撤销、净化、连潜、返港入库' : '仅击退电鳗后撤离，无黑潮珠') +
        '，再出航恢复唤潮。',
    );
  } finally {
    if (errors.length) console.error(errors.join('\n'));
    await context.close();
  }
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    await exercise(browser, { width: 320, height: 568 }, true);
    await exercise(browser, { width: 390, height: 844 }, false);
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
