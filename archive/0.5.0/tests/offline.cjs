'use strict';

// 各测试独立启动离线 Chromium。每个旧档使用单独的触屏上下文，不读用户浏览器。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const file = path.resolve(process.env.GAME_FILE || path.join(__dirname, '../output/深海打捞探险.html'));
const key = 'deepsea.salvage.v1';

async function session(browser, oldSave, test) {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    offline: true,
    locale: 'zh-CN',
  });
  const errors = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', (error) => errors.push(error.stack || error.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('requestfailed', (req) => errors.push(req.url().slice(0, 150) + ' ' + req.failure()?.errorText));
    page.on('request', (req) => {
      if (/^https?:/i.test(req.url())) errors.push('离线请求网络 ' + req.url().slice(0, 150));
    });

    // 只在首次打开时注入一次。即使游戏误删了存档，刷新也不会用初始数据掩盖问题。
    await page.addInitScript(({ key, oldSave }) => {
      if (location.protocol !== 'file:' || window !== top || sessionStorage.getItem('seeded')) return;
      localStorage.setItem(key, JSON.stringify(oldSave));
      sessionStorage.setItem('seeded', '1');
    }, { key, oldSave });

    const epoch = Date.now();
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 60000);
    const tick = (ms) => page.clock.runFor(ms);
    const state = () => page.evaluate(() => window.diveState());
    const visible = (selector) => page.locator(selector).isVisible();
    async function tap(selector) {
      await page.locator(selector).tap();
      await tick(32);
    }
    async function until(predicate, message, limit = 5200) {
      for (let ms = 0; ms <= limit; ms += 64) {
        const s = await state();
        if (predicate(s)) return s;
        if (ms + 64 > limit) assert.fail(message + '超时，当前状态 ' + JSON.stringify(s));
        await tick(64);
      }
    }
    async function checkProgress() {
      const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
      assert.ok(saved, '原存档丢失');
      for (const [field, value] of Object.entries(oldSave)) {
        assert.deepEqual(saved[field], value, '旧存档字段被意外覆盖 ' + field);
      }
      assert.equal((await state()).index, oldSave.index, '主线关卡未恢复');
      assert.equal(
        await page.locator('#sound').getAttribute('aria-label'),
        oldSave.sound ? '关闭音效' : '开启音效',
        '音效设置未恢复',
      );
      return saved;
    }
    async function reload() {
      await page.reload();
      await tick(96);
      return checkProgress();
    }

    await page.goto(pathToFileURL(file).href + '#classic');
    await tick(96);
    await checkProgress();
    await test({ page, tap, tick, state, until, visible, checkProgress, reload });
    assert.deepEqual(errors, [], '页面、控制台或网络报错 ' + errors.join('\n'));
  } finally {
    if (errors.length) console.error(errors.join('\n'));
    await context.close();
  }
}

async function runOffline(run) {
  assert.ok(fs.existsSync(file), '缺少离线成品，请先运行 npm run build 或设置 GAME_FILE');
  const browser = await chromium.launch({ headless: true });
  try {
    await run(browser);
  } finally {
    await browser.close();
  }
}

module.exports = { session, runOffline };
