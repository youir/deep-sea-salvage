---
title: 环境与构建
tags: [project, design, draft]
created: 2026-12-23
type: permanent
summary: 列出浏览器原型的运行环境、开发与构建命令，说明离线入口及本地测试素材的存放方式。
---

# 环境与构建

运行只需要支持 Canvas 2D 的现代浏览器。开发用 Node.js 20+，打包需要 Python 3 标准库。命令见[项目入口](../../README.md)。本地服务绑定回环地址，默认端口 4173，可通过 PORT 更改。

入口与相对资源放在仓库内。脚本在 output 下生成单文件，脚本和 CSS 均随页面嵌入，授权说明随分享包附带。output/playwright 保存验收截图。

构建入口是 scripts/build.cjs，调用 scripts/pack.py 完成压缩与校验。单文件位于 `output/深海打捞探险.html`，分享包位于 `output/深海打捞探险_试玩版.zip`。把单文件发给其他人即可离线玩，ZIP 同时附带独立字体许可。两种产物均不写入 Git。源代码和打包脚本可从私有仓库重建。

本次开发使用 Node.js 22.23.3，Playwright 1.64.1。Windows 用户需确保 `python3` 命令可用，打开已构建的游戏则不需要开发工具。
