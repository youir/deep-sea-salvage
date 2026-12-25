'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'output');
// 沿用暗海夺宝的离线路径，避免更换 file URL 影响本地存档。
const entry = 'lantern.html';
const mainStyle = 'src/lantern.css';
const htmlName = '深海打捞探险_暗海夺宝.html';
const zipName = '深海打捞探险_试玩版.zip';
const fonts = 'assets/fonts';
const font = 'fusion-pixel-12px-proportional-zh_hans.ttf.woff2';
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

// 只收录字体包中的许可文本，既不复制字体二进制，也不收录系统隐藏文件。
const licenses = ['OFL.txt', ...fs.readdirSync(path.join(root, fonts, 'LICENSES'), { recursive: true })
  .filter(name => /^(?:[\w.-]+[\\/])*(?:OFL|LICENSE)\.txt$/i.test(name))
  .map(name => 'LICENSES/' + name.replaceAll('\\', '/')).sort()];
if (licenses.length === 1) throw new Error('没有找到字体来源的附属许可');
const notices = licenses.map(name => name + '\n' + read(fonts + '/' + name)).join('\n\n');
if (/<!--|--!?>/.test(notices)) throw new Error('字体许可中有 HTML 注释边界，无法按原文内嵌');

const cssSource = read(mainStyle);
if (!cssSource.includes('../' + fonts + '/' + font)) throw new Error(mainStyle + ' 未引用预期的字体文件');
const fontData = fs.readFileSync(path.join(root, fonts, font)).toString('base64');
const css = cssSource.replaceAll('../' + fonts + '/' + font, () => 'data:font/woff2;base64,' + fontData);

// 对入口单次替换，避免 JS 中的标签再次被解析，回调可保留源码里的 $& 等字面量。
// 转义 HTML 原始文本的结束标签，JavaScript 字符串中的斜线仍还原为 /。
const entryTags = /<link\s+rel=["']stylesheet["']\s+href=["'](src\/[\w.-]+\.css)(?:\?[^"']*)?["']\s*\/?>|<script\s+src=["'](src\/[\w.-]+\.js)(?:\?[^"']*)?["']\s*>\s*<\/script>/gi;
let styles = 0, scripts = 0;
const html = read(entry).replace(entryTags, (_, stylesheet, source) => {
  if (source) {
    scripts++;
    const js = read(source).replace(/<\/script/gi, match => '<\\/' + match.slice(2));
    return '<script>\n' + js + '\n</script>';
  }
  const content = stylesheet === mainStyle ? css : read(stylesheet);
  if (stylesheet === mainStyle) styles++;
  return '<style>\n' + content.replace(/<\/style/gi, match => '<\\/' + match.slice(2)) + '\n</style>';
}) + '\n<!-- 字体许可\n' + notices + '\n-->\n';
if (styles !== 1 || !scripts) throw new Error('请检查 ' + entry + ' 中的样式表和脚本标签');

// ZIP 校验通过后再替换交付件，避免 Python 缺失等异常覆盖上次可用的试玩版。
fs.mkdirSync(out, { recursive: true });
const stage = fs.mkdtempSync(path.join(out, '.build-'));
try {
  fs.writeFileSync(path.join(stage, htmlName), html);
  execFileSync('python3', [
    path.join(__dirname, 'pack.py'), path.join(stage, htmlName), path.join(stage, zipName), ...licenses
  ], { stdio: 'inherit' });
  for (const name of [htmlName, zipName]) {
    fs.renameSync(path.join(stage, name), path.join(out, name));
    console.log('已生成 output/' + name);
  }
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
