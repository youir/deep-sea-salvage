'use strict';
// 限时真实帧浏览器测试。用合成的已改装船只出发，所有航行操作走鼠标或键盘交互。
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function run() {
  const browser = await chromium.launch();
  const events = [];
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, offline: true });
    p.setDefaultTimeout(6000);
    p.on('pageerror', (e) => events.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') events.push(m.text());
    });
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) events.push(r.url());
    });
    await p.addInitScript(() => {
      if (!sessionStorage.started) {
        localStorage.setItem(
          'deepsea.reef.v1',
          JSON.stringify({
            collection: ['claw', 'bell', 'lamp'],
            perk: 'lamp',
            seed: 7867,
            roll: 0.36,
            expedition: true,
            parts: 6,
            hullLevel: 1,
            clawLevel: 1,
            sound: false,
          }),
        );
        sessionStorage.started = '1';
      }
    });
    await p.goto(pathToFileURL(path.resolve(process.env.GAME_FILE || 'output/深海打捞探险.html')).href + '#arcade');
    const state = () => p.evaluate(() => window.diveState());
    async function pull(target) {
      const before = await state();
      const node = before.nodes.find((n) => n.kind === target && !n.gone);
      assert.ok(node);
      assert.ok(before.clawReady);
      await p.keyboard.press('c');
      await p.mouse.click(640 + ((node.x - 210) * 720) / 760, (node.y * 720) / 760);
      await p.waitForFunction((turns) => {
        const s = window.diveState();
        return s.turns > turns && (s.phase === 'aim' || s.panel === 'found');
      }, before.turns);
    }
    let predicted;
    for (let i = 0; i < 3; i++) {
      let current = await state();
      assert.equal(current.chain, i);
      if (i === 1) {
        assert.equal(current.hull, 3);
        assert.equal(current.rift, true);
        await pull('chest');
        const id = (await state()).hold.at(-1);
        assert.ok(predicted.includes('箱 · ' + (await p.evaluate((id) => Depths.relics[id][0], id))));
      }
      for (let turn = 0; turn < 8; turn++) {
        current = await state();
        if (current.panel === 'found') break;
        if (current.clawReady) await pull('lock');
        else {
          await p.keyboard.press('ArrowDown');
          await p.keyboard.press('Space');
          await p.waitForFunction((n) => {
            const s = diveState();
            return s.turns > n && (s.phase === 'aim' || s.panel === 'found');
          }, current.turns);
        }
      }
      const won = await state();
      assert.equal(won.panel, 'found');
      if (i === 0) {
        await p.click('#scanLoot');
        assert.equal((await state()).parts, 4);
        const readings = await p.locator('[data-scan]').allTextContents();
        assert.equal(readings.length, 2);
        predicted = readings[1];
        assert.ok(predicted.includes('棺 · '));
        await p.reload();
        await p.waitForSelector('#nextReef');
        assert.deepEqual(await p.locator('[data-scan]').allTextContents(), readings);
        assert.equal((await state()).parts, 4);
        assert.equal(await p.isVisible('#scanLoot'), false);
        await p.click('[data-path="1"]');
      } else if (i === 1) {
        assert.ok(
          predicted.includes('棺 · ' + (await p.evaluate((id) => Depths.relics[id][0], won.hold.at(-1)))),
        );
      }
      console.log('连探', i + 1, won.turns, '次操作，生命', won.hull, '货舱', won.hold.length);
      if (i < 2) await p.click('#nextReef');
    }
    await p.click('#bank');
    assert.equal((await state()).bestChain, 3);
    assert.equal((await state()).livery, false);
    const pixels = () => p.locator('#shipModel').evaluate((c) => c.toDataURL());
    const base = await pixels();
    await p.click('#paint');
    assert.ok((await pixels()) !== base, '幽潮涂装切换后预览像素须改变');
    await p.click('#sail');
    await p.reload();
    const end = await state();
    assert.equal(end.mods.livery, true);
    assert.equal(end.bestChain, 3);
    assert.deepEqual(end.boons, []);
    assert.equal(end.hull, 4);
    assert.equal(end.scanned, false);
    assert.deepEqual(events, []);
    console.log('实时时钟、鉴宝预测、连过三层、换色和刷新通过。');
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
