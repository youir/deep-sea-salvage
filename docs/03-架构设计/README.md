---
title: 架构设计
tags: [project, design, draft]
created: 2026-12-23
type: permanent
summary: 说明静态资源、物理模拟、画面分层和控制器之间的接口，保留后续运行环境替换空间。
---

# 架构设计

复用浏览器内建 Canvas 2D、Web Audio 与本地存储，用原生 JavaScript 定义轻量的物理和绘制接口。项目只需五个固定场景和少量碰撞体，直接按水深算洋流偏移，声呐预测和实发共用同一算法。

加载顺序由 index.html 指定。引擎不访问 DOM，绘图层不改存档，控制器管理流程、输入与暂停。未来接入抖音须单独替换浏览器界面和存档层，并检查推荐流手势与端内安全区。

## 数据流

入口及 src/game.css 提供浏览器按钮和弹窗。src/game.js 接收键盘和点按事件，驱动 src/engine.js，调用 src/draw.js 合成 src/ocean.js 的环境与 src/sprites.js 的精灵。src/audio.js 合成短音，src/save.js 维护版本化的进度。引擎数值以秒和逻辑像素为单位。

深渊挑战用海图编号和层数作为种子。生成器先确定一条可行路线，沿水流推导落点，再在轨迹两侧生成横梁。第三层起有两道障碍，第十三层起难度不再上调。重新玩同一张图时不会改变布局。
