'use strict';

// node tests/voyage.cjs。用成品的只读快照选目标，所有动作均经浏览器触屏输入。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const file = path.resolve(process.env.GAME_FILE || path.join(__dirname, '../output/深海打捞探险.html'));
const viewport = { width: 320, height: 568 };
const saveKey = 'deepsea.salvage.v1';
const legacy = {
  index: 4,
  best: [2, 2, 3, 1, 1],
  sound: false,
  record: 6,
  rescue: [2, 2, 0],
  echoes: [2, 1, 0, 0, 0],
  theme: 1,
  escapeBest: 260,
  slow: false,
};

async function visit(browser, oldSave, test) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    offline: true,
    locale: 'zh-CN',
  });
  const errors = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', (error) => errors.push(error.stack || error.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('requestfailed', (req) => errors.push(req.url().slice(0, 140) + ' ' + req.failure()?.errorText));
    page.on('request', (req) => {
      if (/^https?:/i.test(req.url())) errors.push('离线页面请求网络 ' + req.url().slice(0, 140));
    });

    // 首次打开时才写旧档，返回经典玩法时不能重放初始值来掩盖存档被覆盖的问题。
    if (oldSave) {
      await page.addInitScript(
        ({ key, value }) => {
          if (location.protocol !== 'file:' || window !== top || sessionStorage.getItem('voyageSeeded')) return;
          localStorage.setItem(key, JSON.stringify(value));
          sessionStorage.setItem('voyageSeeded', '1');
        },
        { key: saveKey, value: oldSave },
      );
    }

    const epoch = Date.now();
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 60000);
    const tick = (ms) => page.clock.runFor(ms);
    const state = () => page.evaluate(() => window.diveState());
    const visible = (id) => page.locator(id).isVisible();
    async function tap(id) {
      await page.locator(id).tap();
      await tick(32);
    }
    async function touch({ x, y }) {
      const { width, height } = viewport;
      const cx = width / 2 + (x - 210) * Math.min(height / 760, width / 354);
      const cy = (y * height) / 760;
      assert.ok(cx >= 0 && cy >= 0 && cx < width && cy < height, '目标应在可触摸范围内');
      await page.touchscreen.tap(cx, cy);
      await tick(32);
    }
    async function settle() {
      for (let i = 0; i < 48; i++) {
        const s = await state();
        if (s.phase === 'aim' || s.phase === 'won') return s;
        await tick(128);
      }
      assert.fail('等待行动结束超时 ' + JSON.stringify(await state()));
    }

    await page.goto(pathToFileURL(file).href + '#arcade');
    await tick(96);
    const initial = await state();
    assert.equal(initial.mode, 'reef', '默认入口应打开新救援玩法');
    assert.equal(initial.phase, 'aim');
    assert.equal(initial.stage, 0);
    assert.ok(!(await visible('#modal')), '开场不应有弹窗遮挡');
    await test({ page, tick, state, tap, touch, visible, settle, initial });
    assert.deepEqual(errors, [], '页面、控制台或离线请求异常 ' + errors.join('\n'));
  } finally {
    if (errors.length) console.error(errors.join('\n'));
    await context.close();
  }
}

// t 用于海景动效。只比较决定关卡进度和下一步操作的字段。
function position(s) {
  const { stage, phase, x, y, turns, gear, clawReady, clawLeft, energy, locks, totalLocks, nodes,
    seed, mods, hull, hold, pickups, signal, damage, collection, pulseUnlocked } = s;
  const { alive, warning, countdown } = s.eel;
  return { stage, phase, x, y, turns, gear, clawReady, clawLeft, energy, locks, totalLocks, nodes,
    seed, mods, hull, hold, pickups, signal, damage, collection, pulseUnlocked, alive, warning, countdown };
}

function checkRoom(s, interval) {
  assert.ok(Number.isSafeInteger(s.seed) && s.seed > 0);
  assert.ok(['cache', 'repair', 'storm', 'swarm'].includes(s.mods.event));
  assert.equal(s.nodes.filter(n => n.kind === 'signal' && !n.gone).length, 1);
  assert.equal(s.eel.countdown, interval - Number(s.mods.event === 'storm'));
  assert.equal(s.mods.clawLevel, 0);
  assert.equal(s.mods.hullLevel, 0);
  assert.equal(s.hull, 3);
  assert.deepEqual(s.pickups, []);
}

async function newcomer({ page, tick, state, tap, touch, visible, settle, initial }) {
  assert.equal(initial.gear, 0);
  assert.equal(initial.turns, 0);
  assert.equal(initial.locks, initial.totalLocks);
  checkRoom(initial, 4);
  assert.deepEqual(initial.mods.boons, []);
  assert.deepEqual(initial.hold, []);
  await tick(5008);
  assert.deepEqual(position(await state()), position(initial), '静候五秒不应损失行动或改变场面');

  await tap('#pauseBtn');
  assert.ok(await visible('#modal'));
  const paused = await state();
  await tick(800);
  assert.equal((await state()).t, paused.t, '暂停时模拟时间仍在推进');
  await tap('#resume');
  assert.ok(!(await visible('#modal')));

  // 沿起点横向试冲，避免正冲随机珊瑚连爆直接过关，导致无法验证撤销。
  await touch({ x: initial.x + 20, y: initial.y });
  assert.equal((await state()).phase, 'dash');
  const moved = await settle();
  assert.equal(moved.phase, 'aim');
  assert.equal(moved.turns, 1);
  assert.notDeepEqual([moved.x, moved.y], [initial.x, initial.y], '冲刺应改变艇的位置');
  await tap('#undo');
  assert.deepEqual(position(await state()), position(initial), '撤销应恢复位置、节点、装备与行动次数');

  let s = await state();
  for (let turn = 0; s.phase === 'aim' && turn < 12; turn++) {
    const target = s.nodes.find((n) => n.kind === 'lock' && !n.gone);
    assert.ok(target, '未结算时应有可见锁扣');
    await touch(target);
    assert.equal((await state()).phase, 'dash', '点锁扣应触发冲刺');
    const after = await settle();
    assert.equal(after.turns, s.turns + 1, '单次触屏应只计算一次行动');
    s = after;
  }
  assert.equal(s.phase, 'won', '第一关应在十二次行动内完成');
  assert.equal(s.locks, 0);
  assert.ok(s.hold.includes('claw'), '通关奖励应在下潜前装舱');
  assert.equal(s.hull, 3);
  await tick(512);
  assert.equal(await page.locator('[data-path="0"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('[data-path="1"]').getAttribute('aria-pressed'), 'false');
  await tap('#nextReef');
  const next = await state();
  assert.equal(next.stage, 1);
  assert.equal(next.rift, false);
  assert.equal(next.chain, 1);
  checkRoom(next, 3);
  assert.deepEqual(next.hold, s.hold, '普通航线应完整保留上层战利品');
  assert.equal(next.mods.boons.length, 1, '默认普通航线应授予一种能力');
  const [boon] = next.mods.boons;
  assert.ok(['nova', 'charge', 'ward', 'fortune'].includes(boon));
  assert.equal(next.energy, boon === 'charge' ? 4 : 0);
  assert.equal(next.pulseUnlocked, boon === 'charge');
  assert.equal(next.novaRadius, boon === 'nova' ? 78 : 0);
  assert.equal(next.gear, 1);
  assert.ok(next.clawReady, '第二关应获得可用的牵引爪');
  assert.equal(next.clawLeft, 1, '未升级牵引爪只能抓取一次');
  const lock = next.nodes.find((n) => n.kind === 'lock' && !n.gone);
  assert.ok(lock);
  await tap('#claw');
  await touch(lock);
  assert.equal((await state()).phase, 'claw');
  const pulled = await settle();
  assert.equal(pulled.turns, next.turns + 1);
  assert.equal(pulled.locks, next.locks - 1);
  assert.ok(pulled.nodes.some((n) => n.id === lock.id && n.gone), '远程牵引应移除选中的锁扣');
  assert.deepEqual([pulled.x, pulled.y], [next.x, next.y], '远程牵引不应移动潜艇');
  assert.equal(pulled.clawReady, false);
  assert.equal(pulled.clawLeft, 0);
  assert.equal(pulled.eel.countdown, next.eel.countdown - 1);
  assert.equal(pulled.eel.warning, next.mods.event === 'storm');
  assert.equal(pulled.hull, next.hull);
  await page.reload();
  await tick(96);
  const restored = await state();
  assert.equal(restored.mode, 'reef');
  assert.equal(restored.stage, 1);
  assert.equal(restored.gear, 1);
  assert.deepEqual(position(restored), position(pulled), '刷新应恢复随机地图、所选能力、舱内物品和牵引进度');
  console.log('新玩家通过第一关，确认暂停、撤销、牵引和刷新续玩。第一关用 ' + s.turns + ' 次行动。');
}

async function returning({ page, tick, state, tap, visible, initial }) {
  async function checkSave() {
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey);
    assert.ok(saved, '经典存档丢失');
    for (const [key, value] of Object.entries(legacy)) {
      assert.deepEqual(saved[key], value, '经典存档字段变化 ' + key);
    }
  }
  async function switchMode(selector) {
    await tap('#route');
    await Promise.all([page.waitForEvent('load'), page.locator(selector).tap()]);
    await tick(96);
  }
  assert.ok(initial.gear >= 2, '老玩家应继承升级');
  await checkSave();
  await switchMode('#classic');
  assert.equal(new URL(page.url()).hash, '#classic');
  assert.equal((await state()).index, 4, '旧存档应续玩第五关');
  assert.ok(await visible('#sonar'));
  assert.ok(await visible('#magnet'));
  assert.equal(await page.locator('#sound').getAttribute('aria-label'), '开启音效');
  await checkSave();
  await switchMode('#modern');
  const back = await state();
  assert.equal(back.mode, 'reef');
  assert.equal(back.stage, 0);
  assert.equal(back.gear, initial.gear);
  await checkSave();
  console.log('老玩家可双向切换，经典第五关、已解锁装备和原成绩均保留。');
}

async function run() {
  assert.ok(fs.existsSync(file), '请先运行 npm run build 或设置 GAME_FILE 指向离线成品');
  const browser = await chromium.launch({ headless: true });
  try {
    await visit(browser, null, newcomer);
    await visit(browser, legacy, returning);
    console.log('320×568 离线触屏验收通过，无页面、控制台错误或外部请求。');
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
