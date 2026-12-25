'use strict';

// 直接运行 node tests/expedition.cjs。两个旧存档各用一个无痕上下文，只操作本地离线成品。
const assert = require('node:assert/strict');
const { session, runOffline } = require('./offline.cjs');

const midgame = { index: 2, best: [2, 2, 0, 0, 0], sound: false, record: 0 };
const completed = { index: 4, best: [2, 2, 3, 1, 1], sound: false, record: 9 };

async function checkEquipment({ tap, state, visible, reload }) {
  async function checkThirdLevel() {
    const s = await state();
    assert.equal(s.index, 2);
    assert.equal(s.phase, 'aim');
    assert.equal(s.thruster, true, '旧档应从第二关成绩解锁侧推');
    assert.ok(await visible('#sonar'), '第三关应能使用声呐');
    assert.equal(await visible('#magnet'), false, '磁力钩不应提前解锁');
    assert.equal(s.magnet, false);
  }
  await checkThirdLevel();
  await tap('#sonar');
  assert.ok((await state()).scan > 0, '声呐未激活');
  await tap('#drop');
  assert.equal((await state()).phase, 'down');
  assert.ok((await visible('#port')) && (await visible('#starboard')), '缺少侧推按钮');
  await tap('#starboard');
  assert.equal((await state()).shift?.dir, 1, '右推应改变下潜轨迹');
  await reload();
  await checkThirdLevel();
  console.log('第三关旧档通过，声呐和侧推可用，磁力仍锁定，刷新后维持静音。');
}

async function checkRescue({ page, tap, tick, state, until, visible, reload }) {
  await tap('#route');
  await tap('#rescueMap');
  await tap('button[data-rescue="0"]');
  const buttons = { left: '#port', right: '#starboard' };
  for (let stage = 0; stage < 3; stage++) {
    const entry = await state();
    assert.equal(entry.stage, stage);
    assert.equal(entry.phase, 'rescue');
    assert.equal(entry.mode, 'aim');
    assert.equal(entry.attempts, 0);
    if (stage === 2) assert.ok(entry.left.blocked, '第三段应先解除左环的压绳');

    // 只读扣环是否就绪，不改变瞄准或判定。第三段左环会等右环锁定后再开放。
    for (let n = 1; n <= 2; n++) {
      const ready = await until((s) => s.mode === 'aim' && (s.left.ready || s.right.ready), '等待扣环变绿');
      const side = ready.left.ready ? 'left' : 'right';
      if (stage === 2 && n === 1) assert.equal(side, 'right');
      await tap(buttons[side]);
      const after = await state();
      assert.equal(after.attempts, n, '一次触屏只能放一钩');
      assert.equal(after[side].status, 'down');
    }
    const both = await until((s) => s.mode === 'spread', '等待两钩扣牢');
    assert.equal(both.left.status, 'locked');
    assert.equal(both.right.status, 'locked');
    await tap('#port');
    assert.ok((await state()).left.pulled, '左侧未拉紧');
    await tap('#starboard');
    assert.equal((await state()).mode, 'release', '双侧拉紧应放走鳐鱼');
    const won = await until((s) => s.phase === 'won', '救援结算');
    assert.equal(won.attempts, 2);
    await tick(512);
    assert.ok(await visible('#modal'), '救援完成应显示结算');
    await tap(stage < 2 ? '#moreRescue' : '#leave');
  }
  assert.equal((await state()).phase, 'aim', '结束救援后应返回主线');
  const saved = await reload();
  assert.deepEqual(saved.rescue, [2, 2, 2], '刷新后应保留三段救援的独立成绩');
  await tap('#route');
  await tap('#rescueMap');
  assert.equal(await page.locator('button[data-rescue]:enabled').count(), 3, '刷新后应能重玩全部救援');
  console.log('三段双钩救援均用两钩完成，刷新后保留主线、深渊纪录和救援成绩。');
}

runOffline(async (browser) => {
  await session(browser, midgame, checkEquipment);
  await session(browser, completed, checkRescue);
  console.log('320×568 离线触屏回归通过，无页面、控制台错误或外部请求。');
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
