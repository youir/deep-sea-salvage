'use strict';

// 遍历真实离线页面。虚拟时钟只控制浏览器帧，操作全部经过触屏、鼠标或键盘。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const output = path.resolve(__dirname, '../output');
const file = path.resolve(process.env.GAME_FILE || path.join(output, '深海打捞探险.html'));
const screenshots = path.join(output, 'playwright');
const errors = [];

async function session(browser, mobile, viewport) {
  const context = await browser.newContext({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
    offline: true,
    locale: 'zh-CN',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const prefix = mobile ? 'phone' : 'desktop';
  const fail = (message) => errors.push(prefix + ' ' + message);
  page.on('pageerror', (error) => fail(error.stack || error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') fail(msg.text());
  });
  page.on('requestfailed', (req) => fail(req.url().slice(0, 140) + ' ' + req.failure()?.errorText));
  page.on('request', (req) => {
    if (/^https?:/i.test(req.url())) fail('离线页面请求网络 ' + req.url().slice(0, 140));
  });

  const state = () => page.evaluate(() => window.diveState());
  const tick = (ms) => page.clock.runFor(ms);
  const visible = (selector) => page.locator(selector).isVisible();
  async function press(selector) {
    const target = page.locator(selector);
    if (mobile) await target.tap();
    else await target.click();
    await tick(32);
  }
  async function capture(name) {
    await page.screenshot({ path: path.join(screenshots, 'smoke-' + prefix + '-' + name + '.png') });
  }
  async function layout() {
    await tick(80);
    const problems = await page.evaluate(async () => {
      await document.fonts.ready;
      const issues = [];
      if (![...document.fonts].some((f) => f.family === 'DeepPixel' && f.status === 'loaded')) {
        issues.push('内嵌像素字体未加载');
      }
      const controls = ['h1', '#route', '#journal', '#pauseBtn', '#sound', '#drop', '#objective', '#shots'];
      if (document.documentElement.scrollWidth > innerWidth + 1) issues.push('页面横向溢出');
      for (const id of controls) {
        const el = document.querySelector(id);
        const r = el.getBoundingClientRect();
        if (
          !r.width ||
          !r.height ||
          r.left < -1 ||
          r.top < -1 ||
          r.right > innerWidth + 1 ||
          r.bottom > innerHeight + 1
        )
          issues.push(id + ' 超出视口');
        if (
          el.matches('button') &&
          !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        ) {
          issues.push(id + ' 被遮挡');
        }
      }
      const canvas = document.querySelector('#sea');
      if (!(canvas.width && canvas.height && canvas.clientWidth && canvas.clientHeight))
        issues.push('海面尺寸异常');
      return issues;
    });
    assert.deepEqual(problems, [], JSON.stringify(page.viewportSize()) + ' ' + problems.join('，'));
  }

  // 每 64 毫秒看一次实际钩位，最多等一整个摆动周期。只观察，不设置落点。
  async function waitFor(predicate, description, limit = 5500) {
    let s;
    for (let elapsed = 0; elapsed <= limit; elapsed += 64) {
      s = await state();
      if (predicate(s)) return s;
      await tick(64);
    }
    assert.fail(
      description +
        ' 超时。关卡 ' +
        (s.index + 1) +
        '，阶段 ' +
        s.phase +
        '，钩位 ' +
        Math.round(s.x) +
        '，已放钩 ' +
        s.attempts,
    );
  }
  const aim = (x) => waitFor((s) => s.phase === 'aim' && Math.abs(s.x - x) <= 10, '等待钩位 ' + x);

  async function checkPaused(button) {
    await press(button);
    assert.ok(await visible('#modal'), button + ' 应打开弹窗');
    const before = await state();
    await tick(496);
    const after = await state();
    for (const key of ['phase', 'x', 'y', 'attempts'])
      assert.equal(after[key], before[key], button + ' 未暂停 ' + key);
    await press('#closeBtn');
    assert.ok(!(await visible('#modal')));
    await tick(112);
    assert.notEqual((await state()).x, before.x, '关闭弹窗后应继续摆动');
  }

  try {
    const epoch = Date.now();
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 60000);
    await page.goto(pathToFileURL(file).href + '#classic');
    await layout();
    assert.equal((await state()).index, 0);
    assert.equal((await state()).attempts, 0);
    await capture('start');

    if (!mobile) {
      await aim(246);
      await page.keyboard.press('Space');
      await tick(112);
      assert.equal((await state()).phase, 'down', '空格应能放钩');
      await press('#sea');
      assert.equal((await state()).attempts, 1, '回收前连点不重复计数');
      await waitFor((s) => s.phase === 'won', '桌面首关');
      await tick(512);
      assert.ok(await visible('#next'));
      await press('#next');
      await aim(122);
      await press('#sea');
      assert.equal((await state()).phase, 'down', '点击海面应能放钩');
      return;
    }

    await page.setViewportSize({ width: 320, height: 568 });
    await layout();
    await page.setViewportSize(viewport);
    await layout();
    await checkPaused('#pauseBtn');
    await checkPaused('#journal');
    await checkPaused('#route');
    const soundLabel = () => page.locator('#sound').getAttribute('aria-label');
    const originalSound = await soundLabel();
    await press('#sound');
    const muted = await soundLabel();
    assert.notEqual(muted, originalSound, '音效按钮应更新状态');

    const columns = [246, 122, 275, 124, 250];
    for (const [index, x] of columns.entries()) {
      const s = await state();
      assert.equal(s.index, index);
      assert.equal(s.attempts, 0);
      assert.equal(await visible('#sonar'), index >= 2);
      assert.equal(await visible('#magnet'), index >= 3);

      if (index === 3) {
        if ((await state()).magnet) await press('#magnet');
        await aim(x);
        await press('#drop');
        const failed = await waitFor((p) => p.phase === 'aim' && p.attempts === 1, '普通钩碰铁栅');
        assert.equal(failed.carrying, false);
        assert.ok(!(await visible('#modal')));
        await press('#magnet');
        assert.equal((await state()).magnet, true);
      }

      await aim(x);
      if (index === 2 || index === 4) {
        await press('#sonar');
        assert.ok((await state()).scan > 0, '声呐激活后应显示预测');
        if (index === 4) await capture('sonar');
      }
      await press('#drop');
      assert.equal((await state()).phase, 'down');
      if (index === 4) {
        await waitFor((p) => p.phase === 'down' && p.y >= 410, '等待通过上门');
        await press('#port');
        assert.equal((await state()).shift.dir, -1);
      }
      const won = await waitFor((p) => p.phase === 'won', '第 ' + (index + 1) + ' 关打捞');
      assert.equal(won.attempts, index === 3 ? 2 : 1);
      await tick(512);
      assert.ok(await visible('#modal'), '通关应显示结算');
      console.log('第 ' + (index + 1) + ' 关通过，用钩 ' + won.attempts + ' 次');

      if (index === 4) {
        await capture('ending');
        await press('#finish');
        await press('#challenge');
        await press('#begin');
        const firstRun = await state();
        assert.equal(firstRun.round, 1);
        assert.equal(firstRun.air, 3);
        // 用目标位置减掉两层洋流造成的偏移；操作仍须经过实际按钮。
        const level = firstRun.level;
        const shift = level.flows.reduce((n, f) => n + ((f.bottom - f.top) * f.vx) / 340, 0);
        await aim(level.target.x - shift);
        await press('#drop');
        await waitFor((p) => p.phase === 'won', '深渊第一层');
        await press('#deeper');
        const second = await state();
        assert.equal(second.round, 2);
        await capture('deep');
        // 瞄准远离通道的另一侧，耗尽三格氧气，重试应保留同一海图。
        const missX = second.level.bars[0].w + 55 > 210 ? 65 : 355;
        for (let i = 1; i <= 3; i++) {
          await aim(missX);
          await press('#drop');
          await waitFor((p) => p.phase === 'aim' && p.attempts === i, '氧气消耗');
          assert.equal((await state()).air, 3 - i);
        }
        await press('#again');
        assert.deepEqual((await state()).level, level);
        assert.equal((await state()).air, 3);
        await press('#pauseBtn');
        await press('#leave');
        console.log('深渊挑战通关、耗氧上浮和同图重试已通过');
      } else {
        await press('#next');
        if (index === 0) {
          await page.reload();
          await tick(96);
          assert.equal((await state()).index, 1, '刷新后应续玩第二关');
          assert.equal(await soundLabel(), muted, '刷新后应保留音效设置');
          await press('#sound');
          assert.equal(await soundLabel(), originalSound);
        }
      }
    }

    await page.reload();
    await tick(96);
    if (await visible('#modal')) await press('#closeBtn');
    await press('#journal');
    assert.ok(await visible('#modal'));
    assert.match(await page.locator('#dialogBody').innerText(), /黑匣子/);
    assert.match(await page.locator('#dialogBody').innerText(), /信标/);
    await press('#closeBtn');
    await press('#route');
    assert.match(await page.locator('#challenge').innerText(), /最高 1 层/);
    const choices = page.locator('#modal [data-level]:enabled');
    assert.equal(await choices.count(), 5, '刷新后应保留全部关卡');
    await press('#modal [data-level]:enabled >> nth=0');
    assert.equal((await state()).index, 0);
    assert.equal((await state()).attempts, 0, '重玩应重置本局钩数');
  } catch (error) {
    await capture('failure').catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}

async function run() {
  assert.ok(fs.existsSync(file), '缺少试玩文件，请先运行 npm run build 或设置 GAME_FILE');
  fs.mkdirSync(screenshots, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    await session(browser, false, { width: 1440, height: 900 });
    await session(browser, true, { width: 390, height: 844 });
    assert.equal(errors.length, 0, '存在页面报错、控制台错误或外部资源请求');
    console.log('离线验收通过。桌面 1440×900，触屏 390×844 和 320×568，无页面或控制台错误。');
  } finally {
    if (errors.length) console.error(errors.join('\n'));
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
