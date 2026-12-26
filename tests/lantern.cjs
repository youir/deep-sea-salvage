// 成品全程离线。真实触屏输入为主，固定旧档和特殊牌组只在首次打开时注入。
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const L = require('../src/lantern.js');
const file = pathToFileURL(resolve(process.env.GAME_FILE || 'output/深海打捞探险_暗海夺宝.html')).href;
const old = ['deepsea.reef.v1', 'deepsea.salvage.v1'];
async function session(browser, size, fixture, test) {
  const [width, height] = size;
  const ctx = await browser.newContext({
    viewport: { width, height },
    offline: true,
    hasTouch: true,
    isMobile: width < 600,
    deviceScaleFactor: 1,
  });
  const timeout = setTimeout(() => ctx.close({ reason: '单场验收超过 85 秒' }), 85000);
  try {
    const page = await ctx.newPage(),
      errors = [];
    page.setDefaultTimeout(4500);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('requestfailed', (r) => errors.push(r.url().slice(0, 90)));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('外链请求');
    });
    await page.addInitScript(
      ({ key, fixture, old }) => {
        if (sessionStorage.started) return;
        for (const k of old) localStorage.setItem(k, 'original');
        if (fixture) localStorage.setItem(key, JSON.stringify(fixture));
        sessionStorage.started = '1';
      },
      { key: L.key, fixture, old },
    );
    const t = Date.now();
    await page.clock.install({ time: t });
    await page.clock.pauseAt(t + 5000);
    const tick = (ms) => page.clock.runFor(ms);
    const state = () => page.evaluate(() => window.lanternState());
    const tap = async (selector) => {
      await page.locator(selector).tap();
      await tick(50);
      return state();
    };
    const reload = async () => {
      await page.reload();
      await tick(80);
      return state();
    };
    const go = async (n) => {
      const b = await page.locator('#scene').boundingBox();
      for (let hop = 0; hop < 14; hop++) {
        const cur = (await state()).run;
        if (!cur || cur.phase !== 'dive') return state();
        if (Math.hypot(n.x - cur.x, n.y - cur.y) <= 24 || (n.kind && cur.site?.near)) return state();
        const camX = Math.max(0, Math.min((cur.worldW || 420) - 420, cur.x - 210));
        const camY = Math.max(0, Math.min((cur.worldH || 760) - 760, cur.y - 350));
        const screenX = Math.max(55, Math.min(365, n.x - camX));
        const screenY = Math.max(120, Math.min(540, n.y - camY));
        await page.touchscreen.tap(b.x + (b.width * screenX) / 420, b.y + (b.height * screenY) / 760);
        await tick(64);
        for (let i = 0; i < 50; i++) {
          const a = await state();
          if (!a.run?.moving) break;
          await tick(160);
        }
        const after = await state();
        if (!after.run || after.run.phase !== 'dive' || Math.hypot(n.x - after.run.x, n.y - after.run.y) <= 22)
          return after;
      }
      return state();
    };
    const layout = async () => {
      const problems = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll(
          'button, #deck, .card, .air, #hint, #danger, .line, .stats',
        )) {
          if (el.closest('.shop')) continue;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          if (
            r.left < -1 ||
            r.right > innerWidth + 1 ||
            r.bottom > innerHeight + 1 ||
            r.top < -1 ||
            el.scrollWidth > el.clientWidth + 2 ||
            el.scrollHeight > el.clientHeight + 2
          )
            out.push([
              el.id || el.className,
              r.x,
              r.y,
              el.scrollWidth,
              el.clientWidth,
              el.scrollHeight,
              el.clientHeight,
            ]);
        }
        if (getComputedStyle(document.querySelector('#scene')).touchAction !== 'none')
          out.push('手势被浏览器占用');
        return out;
      });
      assert.deepEqual(problems, []);
    };
    await page.goto(file);
    await tick(100);
    await test({ page, tap, go, state, reload, tick, layout });
    assert.equal((await state()).stored, true);
    assert.deepEqual(await page.evaluate((old) => old.map((k) => localStorage.getItem(k)), old), [
      'original',
      'original',
    ]);
    assert.deepEqual(errors, []);
    console.log(size.join('×'), test.name, '通过，旧档完好，无脚本、控制台错误或外部请求');
  } finally {
    clearTimeout(timeout);
    await ctx.close();
  }
}
async function first({ page, tap, go, state, reload, tick, layout }) {
  await layout();
  assert.equal(await page.locator('#store').count(), 0);
  await tap('#odds');
  await layout();
  await tap('#back');
  const deal = (await tap('#draw')).log.bundle;
  assert.equal(new Set(deal.cards.map((c) => c.id)).size, 3);
  assert.deepEqual((await reload()).log.bundle, deal);
  await layout();
  await tap('#store');
  await layout();
  assert.equal(await page.locator('button[data-buy]:enabled').count(), 0);
  await tap('#back');
  const initial = await tap('#dive');
  await layout();
  assert.equal(initial.run.boat, false);
  assert.ok(initial.run.seen.includes(0));
  const a = await go(initial.run.hunt.boxes[0]);
  assert.equal(a.run.hunt.train.length, 1);
  assert.ok(Math.hypot(a.run.x - a.run.hunt.train[0].x, a.run.y - a.run.hunt.train[0].y) > 29);
  await tick(240);
  assert.equal((await state()).run.o2, a.run.o2);
  const restored = await reload();
  assert.deepEqual(restored.run.hunt, a.run.hunt);
  assert.equal(restored.run.o2, a.run.o2);
  await tap('#return');
  await tick(1700);
  const done = await state();
  assert.equal(done.panel, 'result');
  assert.equal(done.log.coins, 20);
  assert.equal(done.log.clears, 1);
  await layout();
  await tap('#back');
  const secondDeal = (await tap('#draw')).log.bundle;
  assert.equal(secondDeal.cards.length, 1);
  assert.equal(await page.locator('.bundle-bar').count(), 1);
  await tap('#toggleBundle');
  assert.equal(await page.locator('.cards.single').count(), 1);
  await tap('#toggleBundle');
  await layout();
  await tap('#store');
  const bought = await tap('[data-buy=tank]');
  assert.equal(bought.log.coins, 0);
  assert.equal(bought.log.levels.tank, 1);
  assert.deepEqual((await reload()).log.bundle, bought.log.bundle);
  assert.equal((await tap('#dive')).run.power.oxygen, L.stats(bought.log).oxygen);
  console.log('自然抽装 · 带回黄铜匣 20，买氧气瓶剩 0，退款或重抽均未发生');
}
async function touch({ page, tick, state, tap, layout, reload, go }) {
  const a = await tap('#dive'),
    b = await page.locator('#scene').boundingBox();
  const api = await page.context().newCDPSession(page);
  const touch = async (type, x, y) =>
    api.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd' ? [] : [{ x: b.x + (x * b.width) / 420, y: b.y + (y * b.height) / 760 }],
    });
  await touch('touchStart', 210, 219);
  await touch('touchMove', 345, 255);
  await tick(380);
  const right = await state();
  assert.ok(right.run.x > a.run.x + 8);
  await touch('touchMove', 110, 265);
  await tick(310);
  await touch('touchEnd');
  await tick(100);
  const still = await state();
  assert.ok(still.run.x < right.run.x - 4);
  await tick(180);
  assert.equal((await state()).run.o2, still.run.o2);
  for (const id of [0, 1, 3]) {
    const x = await go(a.run.hunt.boxes[id]);
    if (x.run.phase === 'caught') break;
  }
  const caught = await state();
  assert.equal(caught.run.phase, 'caught');
  await layout();
  assert.equal((await reload()).run.phase, 'caught');
  const n = caught.run.hunt.train.length;
  const free = await tap('#cut');
  assert.equal(free.run.hunt.train.length, n - 1);
  assert.equal(free.run.hunt.beast.mode, 'bait');
  await tap('#return');
  let done = await state();
  for (let i = 0; i < 36 && done.panel !== 'result'; i++) {
    if (done.run?.phase === 'caught' || (!done.home && done.run?.phase === 'dive')) await tap('#return');
    else await tick(260);
    done = await state();
  }
  assert.equal(done.panel, 'result');
  assert.equal(done.receipt.items.length, n - 1);
}
async function ship({ page, state, reload, tap, tick, layout }) {
  const base = await state();
  assert.equal(base.log.bundle.cards[0].rank, 4);
  await layout();
  await tap('#store');
  await layout();
  for (const k of ['gun', 'fin', 'lamp', 'tank', 'ship']) await tap('[data-buy=' + k + ']');
  const after = await reload(),
    a = L.stats(after.log);
  assert.equal(after.log.boat, true);
  assert.ok(a.atk > L.stats(base.log).atk);
  const s = (await tap('#dive')).run;
  assert.deepEqual(s.power, a);
  assert.ok(s.boat && s.hunt.echo && s.seen.includes(s.hunt.prized));
  await page.keyboard.down('ArrowRight');
  await tick(400);
  await page.keyboard.up('ArrowRight');
  assert.ok((await state()).run.x > s.x + 12);
  await page.keyboard.press('Space');
  await tick(60);
  assert.equal((await state()).run.shots, 1);
  await tap('#pause');
  const oxygen = (await state()).run.o2;
  await tick(260);
  assert.equal((await state()).run.o2, oxygen);
  await tap('#back');
  await tap('#return');
  await tick(1600);
  assert.equal((await state()).panel, 'result');
  await tap('#back');
  assert.equal(await page.locator('#draw').count(), 0);
  assert.deepEqual((await reload()).log.bundle, base.log.bundle);
  await tap('#store');
  const diver = await tap('[data-buy=ship]');
  assert.equal(diver.log.boat, false);
  assert.equal(diver.log.coins, after.log.coins);
}
// 仅在入港前固定抽装与海域，靠触屏移动实际触发机关和追击。
async function landmark({ page, tap, go, state, reload, tick, layout }) {
  const first = await tap('#dive');
  const { site, hunt } = first.run;
  const button = page.locator('#siteAction');
  assert.ok(await button.isHidden());
  await page.keyboard.press('e');
  assert.equal((await state()).run.site.opened, false);

  // 冰渊先拿浅箱，再往深海冰柱游（途中被咬则保货继续）。
  if (site.kind === 'ice') await go(hunt.boxes[0]);
  let near = (await go(site)).run;
  for (let i = 0; i < 3 && !near.site.near && near.phase === 'caught'; i++) {
    await tap('#return');
    near = (await go(site)).run;
  }
  assert.ok(near.site.near && near.site.seen);
  assert.ok(await button.isVisible());
  assert.equal(await button.getAttribute('data-kind'), site.kind);
  await layout();
  if (site.kind === 'vent') {
    assert.ok(near.o2 < near.power.oxygen);
    assert.equal((await tap('#shoot')).run.ammo, 3);
    await page.keyboard.press('e');
    await tick(60);
  } else {
    await tap('#siteAction');
  }

  const after = (await state()).run;
  assert.ok(after.site.opened);
  assert.ok(await button.isHidden());
  const restored = (await reload()).run;
  assert.ok(restored.site.opened);
  assert.ok(await button.isHidden());
  await page.keyboard.press('e');
  await tick(60);
  const again = (await state()).run;
  for (const run of [after, restored, again]) {
    assert.equal(run.phase, 'dive');
    assert.deepEqual(run.hunt.train, after.hunt.train);
    assert.equal(run.site.openedAt, after.site.openedAt);
    if (site.kind === 'wreck') {
      assert.equal(run.hunt.train.length, near.hunt.train.length + 1);
      assert.ok(['royal', 'hidden'].includes(run.hunt.train.at(-1).kind));
      assert.equal(run.hunt.beast.mode, 'chase');
    } else if (site.kind === 'vent') {
      assert.equal(run.ammo, 4);
      assert.equal(run.o2, Math.min(near.o2 + 6, near.power.oxygen));
    } else {
      assert.equal(run.hp, near.hp);
      assert.deepEqual(run.hunt.train, near.hunt.train);
      assert.equal(run.hunt.beast.mode, 'stun');
      assert.equal(run.hunt.delay, 4.2);
      assert.ok(run.hunt.boxes.every((box) => box.gone || run.seen.includes(box.id)));
    }
  }

  if (site.kind === 'wreck') {
    await tap('#pause');
    assert.equal((await tap('#abandon')).panel, 'confirm');
    const abandoned = await tap('#quit');
    assert.equal(abandoned.panel, 'result');
    assert.equal(abandoned.receipt.safe, false);
    assert.equal(abandoned.log.coins, first.log.coins);
    await tap('#back');
    const retry = await reload();
    assert.deepEqual(retry.log.bundle, first.log.bundle);
    assert.equal(await page.locator('#draw').count(), 0);
    const next = (await tap('#dive')).run;
    assert.deepEqual(next.site, site);
    assert.deepEqual(next.hunt.boxes, hunt.boxes);
    assert.equal(next.hunt.train.length, 0);
  } else if (site.kind === 'ice') {
    await tap('#return');
    let done = await state();
    for (let i = 0; i < 36 && done.panel !== 'result'; i++) {
      if (done.run?.phase === 'caught' || (!done.home && done.run?.phase === 'dive')) await tap('#return');
      else await tick(300);
      done = await state();
    }
    assert.equal(done.panel, 'result');
    assert.ok(done.receipt.items.includes('plain'));
    assert.ok(done.log.coins >= near.hunt.train[0].value);
  }
  console.log(L.rooms[first.log.area] + ' · ' + L.siteNames[site.kind] + '触发并刷新，未重复触发');
}

async function decoy({ page, tap, tick, go, state, reload, layout }) {
  await layout();
  const { run } = await tap('#dive');
  assert.equal(run.skill, 'decoy');
  await go(run.hunt.boxes[0]);
  assert.equal(await page.locator('#cut').textContent(), '放假饵');
  const bait = await tap('#cut');
  assert.equal(bait.run.hunt.train.length, 1);
  assert.ok(bait.run.hunt.bait.fake);
  await tick(200);
  await layout();
  const resumed = await reload();
  assert.equal(resumed.run.cuts, 1);
  assert.ok(resumed.run.hunt.bait.fake);
  assert.equal(await page.locator('#cut').textContent(), '抛箱 −20');
  await tap('#return');
  await tick(2000);
  const done = await state();
  assert.equal(done.panel, 'result');
  assert.equal(done.receipt.income, 20);
}
(async () => {
  const browser = await chromium.launch();
  try {
    await session(browser, [320, 568], null, first);
    const fixed = L.newLog();
    fixed.bundle = { seed: 1, cards: ['tank', 'lamp', 'guard'].map((id) => ({ id, rank: 0 })) };
    await session(browser, [390, 844], { ...fixed, levels: { ...fixed.levels, tank: 2 } }, touch);
    const lure = {
      ...fixed,
      bundle: { seed: 1, cards: ['net', 'guard', 'tank'].map((id) => ({ id, rank: 0 })) },
    };
    await session(browser, [320, 568], lure, decoy);
    await session(browser, [320, 568], fixed, landmark);
    await session(
      browser,
      [1280, 800],
      { ...fixed, unlocked: 1, area: 'vent', levels: { ...fixed.levels, tank: 2, fin: 1 } },
      landmark,
    );
    await session(
      browser,
      [390, 844],
      { ...fixed, unlocked: 2, area: 'ice', levels: { ...fixed.levels, tank: 4, fin: 4, guard: 2 } },
      landmark,
    );
    const rich = { ...fixed, coins: 1200, clears: 4, unlocked: 3, area: 'trench' };
    rich.bundle.cards[0].rank = 4;
    rich.bundle.cards[1].rank = 3;
    await session(browser, [1280, 800], rich, ship);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
