'use strict';

// GAME_FILE=index.html node tests/helm.cjs。仅首屏放入固定种子，之后只用触屏、键盘与刷新。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const file = path.resolve(process.env.GAME_FILE || path.join(__dirname, '../output/深海打捞探险.html'));
const key = 'deepsea.reef.v1';
const log = { controls: 'helm', biome: 'shoal', stage: 0, seed: 5, expedition: true, roll: 0.42 };
const dig = n => '[data-dig="' + n + '"]';
const target = (s, kind) => s.nodes.find(n => n.kind === kind && !n.gone);

async function visit(browser, viewport) {
  const context = await browser.newContext({
    viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2, offline: true, locale: 'zh-CN',
  });
  const errors = [];
  const deadline = setTimeout(() => context.close({ reason: '驾驶回归超时' }), 60000);
  try {
    const page = await context.newPage();
    const touch = await context.newCDPSession(page);
    page.setDefaultTimeout(5000);
    page.on('pageerror', e => errors.push(e.stack || e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', r => errors.push(r.url().slice(0, 120) + ' ' + r.failure()?.errorText));
    page.on('request', r => { if (/^https?:/i.test(r.url())) errors.push('离线请求网络 ' + r.url().slice(0, 120)); });
    await page.addInitScript(({ key, log }) => {
      if (location.protocol !== 'file:' || window !== top || sessionStorage.getItem('helmSeeded')) return;
      localStorage.setItem(key, JSON.stringify(log));
      sessionStorage.setItem('helmSeeded', '1');
    }, { key, log });
    const epoch = Date.now();
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 60000);
    const tick = ms => page.clock.runFor(ms);
    const state = () => page.evaluate(() => window.diveState());
    const record = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const point = ({ x, y }) => ({
      x: Math.round(viewport.width / 2 + (x - 210) * Math.min(viewport.width / 354, viewport.height / 760)),
      y: Math.round(y * viewport.height / 760),
    });
    async function tap(selector) {
      await page.locator(selector).tap();
      await tick(64);
      return state();
    }
    async function finger(type, pos, ms) {
      await touch.send('Input.dispatchTouchEvent', { type, touchPoints: pos ? [point(pos)] : [] });
      await tick(ms);
      return state();
    }
    async function until(predicate, why, limit = 2600) {
      for (let ms = 0; ms <= limit; ms += 96) {
        const s = await state();
        if (predicate(s)) return s;
        if (ms + 96 > limit) {
          const { phase, panel, highlight, x, y, moving, turns } = s;
          assert.fail(why + ' 超时 ' + JSON.stringify({ phase, panel, highlight, x, y, moving, turns }));
        }
        await tick(96);
      }
    }
    async function reload() {
      const before = await state(), old = await record();
      await page.reload();
      await tick(128);
      const after = await state();
      for (const k of ['x', 'y', 'stage', 'phase', 'panel', 'hull', 'turns', 'energy', 'pearls', 'locks', 'seen',
        'hold', 'collection', 'parts', 'locker', 'pickups', 'bestCombo']) {
        assert.deepEqual(after[k], before[k], '刷新后应保留 ' + k);
      }
      assert.deepEqual((await record()).moves, old.moves, '刷新不得丢航迹或重领夹层');
      return after;
    }
    async function approach(n, label) {
      const before = await state();
      if (before.highlight !== n.id) {
        const p = point(n);
        await page.touchscreen.tap(p.x, p.y);
        await tick(48);
      }
      const near = await until(s => !s.moving && s.highlight === n.id, '靠近' + label);
      assert.equal(near.turns, before.turns, '靠近不得自动消耗回合');
      assert.ok(Math.hypot(near.x - n.x, near.y - n.y) <= 69.01);
      assert.equal(await page.locator('#dash span').innerText(), label);
      if (n.id >= 0) assert.ok(near.seen.includes(n.id), label + '未被照亮');
      return near;
    }
    async function search(n, label, keyboard = false) {
      const near = await approach(n, label);
      if (keyboard) await page.keyboard.press('Space');
      else await tap('#dash');
      const next = await until(s => s.phase === 'aim' && s.turns === near.turns + 1, label);
      assert.deepEqual([next.x, next.y], [near.x, near.y], '近距交互不应弹射潜艇');
      assert.ok(next.nodes[n.id].gone);
      return next;
    }

    await page.goto(pathToFileURL(file).href);
    await tick(128);
    const start = await state();
    assert.equal(start.mods.pilot, true);
    assert.deepEqual([start.stage, start.mods.biome, start.phase, start.turns, start.locks], [0, 'shoal', 'aim', 0, 2]);
    assert.equal(start.highlight, -1);
    assert.equal(await page.locator('#dash span').innerText(), '探测');
    const ping = await tap('#dash');
    assert.ok(ping.seen.length > start.seen.length && ping.turns === 0);
    assert.equal(ping.eel.countdown, start.eel.countdown);

    // 方向键按住航行，松手停船，途中拖动可再次转向。此段不触碰任何搜寻按钮。
    await page.keyboard.down('ArrowLeft');
    await tick(144);
    const left = await state();
    assert.ok(left.moving && left.x < start.x - 32 && left.y === start.y);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('ArrowRight');
    await tick(144);
    await page.keyboard.up('ArrowRight');
    const right = await state();
    assert.ok(!right.moving && right.x > left.x + 32 && right.y === left.y);
    await finger('touchStart', right, 32);
    const down = await finger('touchMove', { x: 168, y: 301 }, 352);
    assert.ok(down.moving && down.y > right.y + 60 && down.x < right.x);
    const turned = await finger('touchMove', { x: 289, y: 310 }, 288);
    assert.ok(turned.moving && turned.x > down.x + 50 && turned.angle !== down.angle);
    const stopped = await finger('touchEnd', null, 96);
    assert.ok(!stopped.moving && stopped.pearls >= 4, '转向途中应扫到足够珍珠');
    assert.ok(await page.locator('#undo').isDisabled());
    await tick(1504);
    const still = await state();
    assert.deepEqual([still.x, still.y, still.turns, still.hull, still.eel.countdown],
      [stopped.x, stopped.y, 0, start.hull, start.eel.countdown]);
    await reload();

    // 先领原箱。夹层开挖、刷新均不提前入舱，收手才把额外遗物加到原箱之后。
    const chest = await search(target(still, 'chest'), '开箱', true);
    assert.equal(chest.panel, 'locker');
    assert.ok(chest.chest && chest.locker.shield && chest.hold.length === 1);
    assert.deepEqual(chest.locker.loot, []);
    assert.equal(await page.locator('.digGrid button').count(), 9);
    const rect = await page.locator(dig('pack')).boundingBox();
    assert.ok(rect && rect.y + rect.height <= viewport.height, '窄屏收手按钮必须可见');
    const dug = await tap(dig(4));
    assert.equal(dug.locker.loot.length, 1);
    assert.equal(dug.locker.cells[4].around, 2);
    assert.deepEqual(dug.hold, chest.hold);
    await reload();
    assert.ok(await page.locator(dig(4)).isDisabled());
    const packed = await tap(dig('pack'));
    assert.deepEqual([packed.panel, packed.locker.phase], ['', 'done']);
    assert.deepEqual(packed.hold, [...chest.hold, ...dug.locker.loot]);
    assert.deepEqual(packed.pickups, ['chest', 'locker']);
    assert.ok(await page.locator('#undo').isDisabled());
    await page.keyboard.press('z');
    assert.deepEqual((await state()).hold, packed.hold, '快捷键不能撤回已经打包的夹层');
    await reload();

    const firstLock = target(packed, 'lock');
    const one = await search(firstLock, '解锁');
    assert.equal(one.locks, 1);
    assert.ok(await page.locator('#undo').isEnabled());
    const undo = await tap('#undo');
    assert.deepEqual([undo.locks, undo.turns, undo.hold, undo.locker], [2, packed.turns, packed.hold, packed.locker]);
    assert.ok(await page.locator('#undo').isDisabled(), '撤回不能穿过夹层收手记录');
    const again = await search(firstLock, '解锁');
    const unlocked = await search(target(again, 'lock'), '解锁', true);
    assert.deepEqual([unlocked.locks, unlocked.panel, unlocked.phase, unlocked.eel.warning], [0, '', 'aim', false]);
    await tick(1808);
    const openSea = await reload();
    assert.equal(openSea.phase, 'aim', '全部解锁之后仍应可以自由驾驶');
    const bonus = await search(target(openSea, 'signal'), '搜寻');
    assert.ok(bonus.signal && bonus.hold.length > packed.hold.length);
    assert.deepEqual(bonus.hold.slice(0, packed.hold.length), packed.hold);
    assert.deepEqual([bonus.hull, bonus.eel.countdown], [openSea.hull, openSea.eel.countdown]);
    await approach({ id: -2, x: 210, y: 505 }, '开门');
    const opening = await tap('#dash');
    assert.deepEqual([opening.phase, opening.turns], ['free', bonus.turns]);
    const won = await until(s => s.panel === 'found' && s.phase === 'won', '主动开门结算');
    assert.deepEqual(won.hold, [...bonus.hold, won.treasure]);
    await reload();
    const port = await tap('#bank');
    assert.equal(port.panel, 'port');
    assert.deepEqual(port.collection, [...new Set(won.hold)]);
    assert.equal(port.parts, won.hold.length - port.collection.length);
    assert.deepEqual(port.hold, []);
    await tap('#sail');
    const next = await reload();
    assert.deepEqual([next.stage, next.mods.biome, next.gear, next.turns, next.locker], [1, 'vent', 1, 0, null]);
    assert.deepEqual(next.collection, port.collection);
    assert.equal(next.parts, port.parts);
    assert.ok(await page.locator('#claw').isVisible());
    assert.deepEqual(errors, []);
    console.log(viewport.width + '×' + viewport.height, '驾驶转向、扫珠、开箱、撤回、继续探索、开门及返港通过');
  } finally {
    clearTimeout(deadline);
    if (errors.length) console.error(errors.join('\n'));
    await context.close();
  }
}

async function run() {
  assert.ok(fs.existsSync(file), '缺少离线页面，请用 GAME_FILE=index.html 指定游戏入口');
  const browser = await chromium.launch({ headless: true, timeout: 15000 });
  try {
    await visit(browser, { width: 320, height: 568 });
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
