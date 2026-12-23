'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const source = readFileSync(require.resolve('../src/save.js'), 'utf8');
const KEY = 'deepsea.salvage.v1';
const defaults = { index: 0, best: [0, 0, 0, 0, 0], sound: true, record: 0 };
const progress = { index: 2, best: [3, 4, 0, 0, 0], sound: false, record: 0 };

// 各页有独立内存，测试可以显式传入同一份浏览器存储。
function page(storage) {
  const scope = { get localStorage() {
    if (storage?.blocked) throw new Error('SecurityError');
    return storage;
  }};
  runInNewContext(source, scope);
  const api = scope.DiveSave;
  return { load: () => structuredClone(api.load()), write: api.write };
}

function store(raw = null) {
  return {
    raw, calls: [],
    getItem(key) {
      this.calls.push(key);
      if (this.failRead) throw new Error('read failed');
      return this.raw;
    },
    setItem(key, value) {
      this.calls.push(key);
      if (this.full) throw new Error('QuotaExceededError');
      if (!this.ignore) this.raw = value;
    }
  };
}

test('空存档默认开启声音，读取不写盘，保存仅包含游戏进度', () => {
  const s = store(), a = page(s);
  assert.deepEqual(a.load(), defaults);
  assert.equal(s.raw, null);
  assert.equal(a.write({ ...progress, ignored: 'discard' }), true);
  assert.deepEqual(JSON.parse(s.raw), progress);
  assert.deepEqual(page(s).load(), progress);
  assert.deepEqual([...new Set(s.calls)], [KEY]);
});

test('损坏的 JSON、类型错误和跳关数据均可恢复，允许重玩旧关', () => {
  for (const raw of ['{', 'null', '[]', '"bad"', 'true', '{"best":"12345","index":"3","sound":0}']) {
    const s = store(raw), a = page(s);
    assert.deepEqual(a.load(), defaults);
    assert.equal(a.write(progress), true);
    assert.deepEqual(page(s).load(), progress);
  }
  for (const invalid of [0, -1, 0.1, null, '1', true, Number.MAX_SAFE_INTEGER + 1]) {
    const s = store(JSON.stringify({ index: 4, best: [5, invalid, 2, 1, 1], sound: 'true' }));
    assert.deepEqual(page(s).load(), { index: 1, best: [5, 0, 0, 0, 0], sound: true, record: 0 });
  }
  for (const [index, expected] of [[-2, 0], [3.5, 0], ['2', 0], [1, 1], [99, 4]]) {
    const s = store(JSON.stringify({ index, best: [1, 2, 3, 4, 5, 6], sound: false }));
    assert.deepEqual(page(s).load(), { index: expected, best: [1, 2, 3, 4, 5], sound: false, record: 0 });
  }
});

test('禁用、读取异常、配额耗尽和静默拒写均报告失败，恢复后可以重存', () => {
  for (const mode of ['blocked', 'failRead', 'full', 'ignore']) {
    const s = store(JSON.stringify(defaults)), a = page(s);
    s[mode] = true;
    const input = structuredClone(progress);
    assert.equal(a.write(input), false);
    input.best[0] = 99;
    a.load().best[0] = 88;
    assert.deepEqual(a.load(), progress);
    s[mode] = false;
    assert.deepEqual(a.load(), progress);
    assert.equal(a.write(a.load()), true);
    assert.deepEqual(page(s).load(), progress);
  }
  const a = page(undefined);
  assert.equal(a.write(progress), false);
  assert.deepEqual(a.load(), progress);
  assert.equal(a.write(null), false);
});

test('旧页面重玩刷新第一关时保留新页面已解锁的关卡和其他最好成绩', () => {
  const s = store(JSON.stringify(progress)), a = page(s), b = page(s);
  const older = a.load();
  assert.equal(b.write({ index: 3, best: [3, 2, 6, 0, 0], sound: false }), true);
  older.best[0] = 1;
  older.index = 0;
  older.sound = true;
  assert.equal(a.write(older), true);
  assert.deepEqual(b.load(), { index: 0, best: [1, 2, 6, 0, 0], sound: true, record: 0 });
});

test('没有显式存档时，调用方修改 load 返回的数组不会影响内存', () => {
  const scope = {};
  runInNewContext(source, scope);
  const api = scope.DiveSave;
  const first = api.load();
  first.best[0] = 2;
  first.sound = false;
  assert.deepEqual(structuredClone(api.load()), defaults);
});

test('旧档和非法深渊纪录均按零处理，不影响已有剧情进度和声音设置', () => {
  for (const record of [undefined, null, -1, 1.2, '5', true, [9], Number.MAX_SAFE_INTEGER + 1]) {
    const s = store(JSON.stringify({ ...progress, record }));
    const a = page(s);
    assert.deepEqual(a.load(), progress);
    assert.equal(a.write({ ...progress, record }), true);
    assert.deepEqual(JSON.parse(s.raw), progress);
  }
  for (const record of [0, 1, 22, Number.MAX_SAFE_INTEGER]) {
    const s = store(), a = page(s);
    assert.equal(a.write({ ...progress, record }), true);
    assert.deepEqual(page(s).load(), { ...progress, record });
  }
});

test('深渊纪录跨页取最大值，写入失败后的重试保留本页新纪录', () => {
  const s = store(), a = page(s), b = page(s);
  const older = a.load();
  assert.equal(b.write({ ...progress, record: 18 }), true);
  assert.equal(a.write({ ...older, record: 6 }), true);
  assert.equal(b.load().record, 18);
  s.full = true;
  assert.equal(a.write({ ...progress, record: 27 }), false);
  assert.equal(a.load().record, 27);
  s.full = false;
  assert.equal(b.write({ ...progress, record: 20 }), true);
  assert.equal(a.write(a.load()), true);
  assert.equal(b.load().record, 27);
  assert.equal(b.write({ index: 1, best: [2, 0, 0, 0, 0], sound: true }), true);
  assert.deepEqual(page(s).load(), { index: 1, best: [2, 4, 0, 0, 0], sound: true, record: 27 });
});
