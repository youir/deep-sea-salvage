'use strict';

// node tests/harbor.cjs。读离线成品的游戏快照，实际操作均通过触屏完成。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const file = path.resolve(process.env.GAME_FILE || path.join(__dirname, '../output/深海打捞探险.html'));
const key = 'deepsea.reef.v1';
const classic = 'deepsea.salvage.v1';
const items = ['claw', 'bell', 'compass', 'shell', 'jade', 'lamp', 'eye'];
const parts = { compass: 'magnet', shell: 'blast', jade: 'wake', lamp: 'lamp', eye: 'eye' };
// 首层固定为雷暴宝藏，一次冲刺能连捡宝箱和信号。旧港口档则由游戏随机分配新航次。
const storm = { expedition: true, seed: 2, roll: 0.43, stage: 0, collection: [] };
const full = { cleared: 2, stage: 2, collection: items, perk: '', roll: 0.03 };

function checkRoom(s, perk) {
  assert.ok(Number.isSafeInteger(s.seed) && s.seed > 0);
  assert.ok(['cache', 'storm', 'repair', 'swarm'].includes(s.mods.event));
  assert.equal(s.nodes.filter(n => n.kind === 'signal' && !n.gone).length, 1);
  assert.deepEqual(s.mods.boons, [], '港口出发不应继承临时能力');
  assert.equal(s.mods.hullLevel, 0);
  assert.equal(s.mods.clawLevel, 0);
  assert.equal(s.hull, 3);
  // 此脚本只进第 1、3 层，基础间隔均为四回合。
  const interval = 4 + Number(perk === 'lamp') - Number(s.mods.event === 'storm');
  assert.equal(s.eel.countdown, interval, '雷暴提前一回合，鲛人灯延后一回合');
}

async function visit(browser, viewport, seed) {
  const context = await browser.newContext({
    viewport,
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    locale: 'zh-CN',
    offline: true,
  });
  const errors = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => errors.push(e.stack || e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('request', (r) => {
      if (/^https?:/i.test(r.url())) errors.push('离线请求网络 ' + r.url().slice(0, 150));
    });
    page.on('requestfailed', (r) => errors.push(r.url().slice(0, 150) + ' ' + r.failure()?.errorText));

    // 每个隔离上下文只写一次。刷新时即使丢档，也不会重写来掩盖异常。
    await page.addInitScript(
      ({ key, seed }) => {
        if (window !== top || location.protocol !== 'file:' || sessionStorage.getItem('harborSeeded')) return;
        localStorage.setItem(key, JSON.stringify(seed));
        sessionStorage.setItem('harborSeeded', '1');
      },
      { key, seed },
    );
    const epoch = Date.now();
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 60000);
    const tick = (ms) => page.clock.runFor(ms);
    const state = () => page.evaluate(() => window.diveState());
    const read = (name) => page.evaluate((k) => localStorage.getItem(k), name);
    const tap = async (selector) => {
      await page.locator(selector).tap();
      await tick(32);
    };
    const options = () => page.locator('#gearBar [data-perk]').evaluateAll((list) => list.map((b) => b.dataset.perk));

    await page.goto(pathToFileURL(file).href + '#arcade');
    await tick(96);
    const stage = seed.stage, veteran = stage === 2;
    const first = await state();
    assert.equal(first.mode, 'reef');
    assert.equal(first.stage, stage);
    assert.equal(first.phase, 'aim');
    assert.deepEqual(first.collection, seed.collection);
    checkRoom(first, '');
    const initialSave = JSON.parse(await read(key));
    assert.equal(initialSave.expedition, true, '旧港口档应升级为随机事件航次');
    assert.equal(initialSave.seed, first.seed);
    assert.equal(initialSave.roll, seed.roll, '迁移不得重抽原有宝箱');
    if (!veteran) {
      assert.equal(first.seed, seed.seed);
      assert.equal(first.mods.event, 'storm');
      assert.equal(first.gear, 0);
    }
    assert.equal(await read(classic), null, '新玩法不应生成经典存档');

    // 新手用普通冲刺捡宝箱，老玩家用牵引爪拿第三层的隐藏物。
    const chest = first.nodes.find((n) => n.kind === 'chest' && !n.gone);
    assert.ok(chest, '海面缺少宝箱');
    if (veteran) await tap('#claw');
    const { width, height } = viewport;
    await page.touchscreen.tap(
      width / 2 + (chest.x - 210) * Math.min(height / 760, width / 354),
      (chest.y * height) / 760,
    );
    await tick(48);
    assert.equal((await state()).phase, veteran ? 'claw' : 'dash');
    await tick(1232);
    const found = await state();
    assert.equal(found.phase, 'aim');
    assert.equal(found.chest, true);
    assert.equal(found.turns, 1);
    assert.equal(found.signal, !veteran);
    assert.deepEqual(found.pickups, veteran ? ['chest'] : ['chest', 'signal']);
    assert.deepEqual(found.hold, veteran ? ['eye'] : ['compass', 'jade', 'lamp'],
      '固定概率的旧档应抓出隐藏金面，雷暴宝藏须按命中顺序装入宝箱和两份信号奖励');
    assert.equal(found.hull, 3);
    assert.deepEqual(found.collection, first.collection, '回港前不应提前入库');
    const collection = [...new Set([...first.collection, ...found.hold])];

    async function dock() {
      await tap('#returnPort');
      assert.equal((await state()).panel, 'extract');
      await tap('#bank');
      const port = await state();
      assert.equal(port.panel, 'port');
      assert.deepEqual(port.collection, collection);
      assert.deepEqual(port.hold, []);
      assert.equal(port.parts, veteran ? 3 : 0, '重复金面只拆一次，空舱返港不能再领零件');
      assert.equal(port.chain, 0);
      assert.equal(port.hull, 3);
    }

    async function sail(perk) {
      const selector = '#gearBar [data-perk="' + perk + '"]';
      await tap(selector);
      assert.equal(await page.locator(selector).getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#gearBar [aria-pressed="true"]').count(), 1, '配件槽不能多选');
      await tap('#sail');
      const launched = await state();
      // 必须在出发时生效，并在重载后由已保存的配件重新生成相同能力。
      for (const reload of [false, true]) {
        if (reload) {
          await page.reload();
          await tick(96);
        }
        const s = await state();
        assert.equal(s.stage, stage, '中途撤离不应自动进入下一层');
        assert.equal(s.phase, 'aim');
        assert.equal(s.turns, 0);
        assert.equal(s.perk, perk);
        assert.deepEqual(s.collection, collection);
        assert.deepEqual(s.hold, []);
        assert.equal(s.parts, veteran ? 3 : 0);
        checkRoom(s, perk);
        assert.equal(s.seed, launched.seed, '重载不应重新抽取地图');
        assert.deepEqual(s.mods, launched.mods);
        assert.deepEqual(s.nodes, launched.nodes);
        assert.equal(s.burstRadius, perk === 'blast' ? 140 : 102, '回响螺应扩大爆破范围');
        assert.equal(s.saved, true);
        const record = JSON.parse(await read(key));
        assert.equal(record.stage, stage);
        assert.equal(record.expedition, true);
        assert.equal(record.seed, s.seed);
        assert.equal(record.perk, perk);
        assert.deepEqual(record.collection, collection);
        assert.equal(await read(classic), null, '换装不得改动经典存档键');
      }
      console.log(width + '×' + height + ' 第 ' + (stage + 1) + ' 层换装与刷新通过 ' + (perk || '原装'));
    }

    await dock();
    const available = await options();
    if (veteran) {
      assert.deepEqual([...available].sort(), ['', ...Object.values(parts)].sort());
      // 先选配件，最后切回原装，确保卸下装备也能正确保存。
      for (const perk of [...available.filter(Boolean), '']) {
        if ((await state()).panel !== 'port') await dock();
        await sail(perk);
      }
    } else {
      assert.deepEqual(available, ['', ...collection.map(id => parts[id])]);
      await sail(available.at(-1));
    }
    assert.deepEqual(errors, [], '离线换装出现异常 ' + errors.join('\n'));
  } finally {
    if (errors.length) console.error(errors.join('\n'));
    await context.close();
  }
}

async function run() {
  assert.ok(fs.existsSync(file), '缺少离线成品，请先运行 npm run build 或设置 GAME_FILE');
  const browser = await chromium.launch({ headless: true });
  try {
    await visit(browser, { width: 390, height: 844 }, storm);
    await visit(browser, { width: 320, height: 568 }, full);
    console.log('回港、换装、刷新和存档隔离全部通过，无页面、控制台错误或网络请求。');
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
