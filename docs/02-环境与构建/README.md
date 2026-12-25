---
title: 环境与构建
tags: [project, design, draft]
created: 2026-12-23
type: permanent
summary: 使用一套开发源码生成唯一的单文件和离线包，说明建包、浏览器测试及本地入口。
---

# 环境与构建

直接试玩只需解压并用支持 Canvas 2D 和原生对话框的浏览器打开包内 HTML。构建使用 Node.js 20 以上和 Python 3 标准库。首次安装依赖后，如本机缺少测试浏览器，运行 `npx playwright install chromium`。

| 命令 | 用途 |
| --- | --- |
| `npm ci` | 安装锁定的开发依赖 |
| `npm start` | 在本机 127.0.0.1 的 4173 端口运行，可用 PORT 调整 |
| `npm run build` | 由 `lantern.html` 内联样式、字体、许可和脚本，校验后替换交付物 |
| `npm test` | 执行引擎、地图、存档及构建测试 |
| `npm run smoke` | 断网 Chromium 试玩当前离线 HTML，可用 GAME_FILE 指定解压文件 |

构建产出 `output/深海打捞探险_暗海夺宝.html` 和 `output/深海打捞探险_试玩版.zip`。ZIP 内只有一个游戏和字体许可。`index.html` 是指向 `lantern.html` 的相对链接。本地服务会把两个地址和根路径都映射到同一份源码。

旧命令 `npm run build:lantern` 等同于默认构建。`npm run test:lantern` 顺序执行单测和离线试玩。生成目录未纳入 Git。

[文档索引](../README.md) · [项目入口](../../README.md)
