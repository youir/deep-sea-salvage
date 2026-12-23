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
