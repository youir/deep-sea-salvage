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
