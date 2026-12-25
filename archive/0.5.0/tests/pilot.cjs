'use strict';

// 运行 node tests/pilot.cjs。只观察页面快照，换道全部经过真实按钮或方向键。
const assert = require('node:assert/strict');
const { session, runOffline } = require('./offline.cjs');

const oldSave = { index: 2, best: [2, 2, 0, 0, 0], sound: false, record: 6 };

async function pilot({ page, tap, tick, state, visible, checkProgress, reload }) {
  async function ready() {
    assert.ok(!(await visible('#modal')), '进入航道后不应还停在弹窗里');
    assert.ok((await visible('#port')) && (await visible('#starboard')), '左右航道按钮应可见');
    assert.ok(!(await visible('#drop')), '航道逃生不应显示放钩按钮');
    const s = await state();
    assert.equal(s.phase, 'ready');
    assert.equal(s.hull, 3);
    assert.equal(s.lane, 1);
    assert.equal(s.passed, 0);
    assert.equal(s.pearls, 0);
    assert.equal(s.gates.length, 6);
    await tick(480);
    assert.equal((await state()).travel, s.travel, '未按方向键时不应自动开航');
  }

  async function steer(dir, keyboard) {
    const from = (await state()).lane;
    if (keyboard) {
      await page.keyboard.press(dir < 0 ? 'ArrowLeft' : 'ArrowRight');
      await tick(32);
    } else {
      await tap(dir < 0 ? '#port' : '#starboard');
    }
    const s = await state();
    assert.equal(s.phase, 'sailing');
    assert.equal(s.lane, from + dir, '一次操作应只切换一条航道');
  }

  async function checkPause() {
    await tap('#pauseBtn');
    assert.ok(await visible('#modal'), '航道暂停应弹出菜单');
    const paused = await state();
    await tick(960);
    const still = await state();
    for (const key of ['travel', 'lane', 'passed', 'pearls', 'hull', 'gates', 'exitY']) {
      assert.deepEqual(still[key], paused[key], '暂停时不应改变 ' + key);
    }
    await tap('#resume');
    await tick(320);
    assert.ok((await state()).travel > paused.travel, '恢复后应继续前进');
  }

  // 第一局主动撞门，第二局按离船最近的缺口走。每次换道后留足横移时间。
  async function sail(avoid) {
    for (let i = 0; i < 110; i++) {
      const s = await state();
      if (s.phase === 'lost' || s.phase === 'won') return s;
      assert.equal(s.phase, 'sailing');
      const gate = s.gates.find((g) => !g.passed);
      if (gate) {
        assert.ok([0, 1, 2].includes(gate.gap), '缺口应落在三条航道之一');
        const lane = avoid ? gate.gap : (gate.gap + 1) % 3;
        const delta = lane - s.lane;
        for (let step = 0; step < Math.abs(delta); step++) {
          await steer(Math.sign(delta), (s.passed + step) % 2 === 0);
        }
      }
      await tick(352);
    }
    assert.fail('未抵达结算，状态为 ' + JSON.stringify(await state()));
  }

  await tap('#route');
  await tap('#escape');
  await ready();
  await steer(1, false);
  await checkPause();
  const lost = await sail(false);
  assert.equal(lost.phase, 'lost', '连续撞门应失败');
  assert.equal(lost.hull, 0);
  await tick(512);
  await tap('#retryEscape');
  await ready();
  await steer(-1, true);
  const won = await sail(true);
  assert.equal(won.phase, 'won', '沿缺口行驶应安全抵达出口');
  assert.equal(won.hull, 3, '全程避障不应扣耐久');
  assert.equal(won.passed, 6);
  assert.ok(won.gates.every((g) => g.passed && !g.hit), '应无损通过全部六道门');
  await tick(512);
  await tap('#leave');
  assert.equal((await state()).phase, 'aim', '离开航道应回到主线');
  const { escapeBest } = await checkProgress();
  assert.ok(Number.isSafeInteger(escapeBest) && escapeBest > 0, '航道通关应保存独立纪录');
  assert.equal((await reload()).escapeBest, escapeBest, '刷新后应保留航道最高分');
  console.log('航道逃生通过，重试后无损通过六道门，珍珠 ' + won.pearls + '，最高分 ' + escapeBest);
}

runOffline((browser) => session(browser, oldSave, pilot)).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
