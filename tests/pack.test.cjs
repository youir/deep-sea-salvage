'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { once } = require('node:events');

const game = '深海打捞探险';
const entry = game + '_暗海夺宝.html';
const font = 'fusion-pixel-12px-proportional-zh_hans.ttf.woff2';

// 临时项目与游戏交付目录隔离，不依赖真实项目的脚本数量和排列。
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'salvage-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(path.resolve(__dirname, '../scripts'), path.join(dir, 'scripts'), { recursive: true });
  const put = (name, data) => {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
  };
  put('lantern.html', '<!doctype html><link rel="stylesheet" href="src/lantern.css" />' +
    '<script src="src/b.js"></script><script src="src/a.js"></script>');
  put('src/lantern.css', '@font-face{src:url(\'../assets/fonts/' + font + '\')}/* $& </style> */');
  put('src/b.js', 'const text = "$& </ScRiPt>";');
  put('src/a.js', 'globalThis.result = text + "!";');
  put('assets/fonts/' + font, 'font-binary');
  put('assets/fonts/OFL.txt', 'Main license $&');
  put('assets/fonts/LICENSES/sub/OFL.txt', 'Secondary license');
  put('assets/fonts/LICENSES/sub/LICENSE.txt', 'Other license');
  put('assets/fonts/LICENSES/sub/.DS_Store', 'ignore');
  put('output/draft.html', 'private');
  put('unrelated.txt', 'private');
  return dir;
}

test('单文件保留脚本顺序、特殊字符及字体许可，压缩包仅含交付文件', t => {
  const dir = fixture(t);
  const build = (...args) => execFileSync(process.execPath, ['scripts/build.cjs', ...args], { cwd: dir });
  build();
  assert.equal(fs.existsSync(path.join(dir, 'output', game + '.html')), false);
  const page = fs.readFileSync(path.join(dir, 'output', entry), 'utf8');
  assert.ok(page.includes('data:font/woff2;base64,' + Buffer.from('font-binary').toString('base64')));
  assert.doesNotMatch(page, /src\/lantern\.css|<script src|\.\.\/assets\//);
  assert.equal(page.match(/<\/style>/gi).length, 1);
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 2);
  const sandbox = vm.createContext({});
  for (const [, js] of scripts) vm.runInContext(js, sandbox);
  assert.equal(sandbox.result, '$& </ScRiPt>!');
  const comment = page.match(/<!-- 字体许可([\s\S]*?)-->/)[1];
  for (const value of ['Main license $&', 'Secondary license', 'Other license']) assert.ok(comment.includes(value));

  const zip = path.join(dir, 'output', game + '_试玩版.zip');
  const inspect = 'import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); ' +
    'print(json.dumps([[i.filename, i.flag_bits & 2048] for i in z.infolist()]))';
  const entries = JSON.parse(execFileSync('python3', ['-c', inspect, zip], { encoding: 'utf8' }));
  assert.deepEqual(entries, [entry, '字体许可/OFL.txt', '字体许可/LICENSES/sub/LICENSE.txt',
    '字体许可/LICENSES/sub/OFL.txt'].map(name => [name, 2048]));
  const first = fs.readFileSync(zip);
  // 旧命令也应生成同一个 ZIP，不可误用上次留下的包。
  fs.unlinkSync(zip);
  build('--lantern');
  assert.deepEqual(fs.readFileSync(zip), first);
});

test('本地服务只开放游戏入口、素材和试玩页面，拒绝回退路径及其他文件', async t => {
  const dir = fs.realpathSync(fixture(t));
  const source = fs.readFileSync(path.join(dir, 'lantern.html'), 'utf8');
  if (process.platform !== 'win32') fs.symlinkSync('lantern.html', path.join(dir, 'index.html'));
  fs.writeFileSync(path.join(dir, 'output', entry), 'offline');
  fs.writeFileSync(path.join(dir, 'output', game + '.html'), 'legacy');
  const server = require(path.join(dir, 'scripts/serve.cjs')).createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const get = (route, method = 'GET') => fetch(origin + route, { method });
  for (const url of ['/', '/index.html?test=1', '/lantern.html']) {
    assert.equal(await (await get(url)).text(), source, url);
  }
  for (const url of ['/src/a.js', '/src/lantern.css']) {
    assert.equal((await get(url)).status, 200, url);
  }
  const header = await get('/assets/fonts/' + font, 'HEAD');
  assert.equal(header.headers.get('content-type'), 'font/woff2');
  assert.equal(await header.text(), '');
  assert.equal(await (await get('/output/' + entry)).text(), 'offline');
  for (const url of ['/output/' + game + '.html', '/scripts/build.cjs', '/output/draft.html',
    '/unrelated.txt', '/src/%2E%2E%2Funrelated.txt',
    '/src/%2e%2e%5Cunrelated.txt', '/assets/fonts/LICENSES/sub/.DS_Store', '/src/missing.js']) {
    assert.equal((await get(url)).status, 404, url);
  }
  assert.equal((await get('/%xx')).status, 400);
  assert.equal((await get('/', 'POST')).status, 405);
  if (process.platform !== 'win32') {
    fs.symlinkSync('../unrelated.txt', path.join(dir, 'src', 'alias.txt'));
    assert.equal((await get('/src/alias.txt')).status, 404);
  }
});
