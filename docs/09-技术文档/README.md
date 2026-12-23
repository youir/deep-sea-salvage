---
title: 技术文档
tags: [project, design, draft]
created: 2026-12-23
type: permanent
summary: 记录玩法引擎、场景与精灵的函数接口、模拟单位和存档约定，作为整合和故障排查参考。
---

# 技术文档

SalvageEngine.create(index) 接收 0 至 4，返回 state 与 step(dt)、drop()、predict()、sonar()、toggleMagnet()。时间单位为秒，速度为逻辑像素每秒。挂点位于 (210, 209)，发射深度为 277，目标中心深度为 594。

Ocean.draw(ctx, state, left, right) 绘制环境。Sprites 提供 sub、hook、loot、bar 四个绘制入口。渲染器按每帧状态合成绳索和特效。

- `SalvageEngine.challenge(round, seed)` 接收从 1 起算的轮次和整数种子，提供与主线相同的操作接口。不要以引擎的关卡索引判断是否在挑战中，挑战也会用到第五关的装备和美术。
- `window.diveState()` 提供浏览器检查用的只读快照。phase 取 aim、down、up、won。round 和 air 只在挑战中有值。
- `DiveSave.load()` 和 `DiveSave.write(progress)` 使用浏览器本地键 `deepsea.salvage.v1`。index 是主线关卡索引，best 是五关的最少用钩数数组，0 表示未完成，sound 为音效开关，record 为挑战最高通过层数。
- 写入失败时返回 false，进度保留在当前页。若换浏览器或更换端口后找不到进度，请先回到原浏览器和原入口。不要用清空整个站点存储的方式排查。
