---
title: 技术文档
tags: [project, design, draft]
created: 2026-12-23
type: permanent
summary: 给出抽装、构建对局、操作和单次结算的接口，说明存档恢复条件和本机排查方式。
---

# 技术文档

## 逻辑接口

- `Lantern.newLog()` 建立船坞记录。`normalize(v)` 验证等级、已开海域、补给和在途快照。`draw(log, random)` 生成三张部位不重复的卡，有现成补给时拒绝重抽。
- `combo(log)` 解析本潜组合。`stats(log)` 汇总潜水员、潜艇、永久装备和补给。`buy(log,id)` 检查价格、解锁与购买阶段。
- `create(log)` 用地图种子建立局面。返回对象的 `s` 保存当前状态。`move(dx,dy,seconds)` 分步推进。可用 `fire()`、`cut()` 和 `force()` 解围。`canUseSite()` 与 `useSite()` 判断并使用机关。
- `settle(log,s)` 仅处理本次航次和种子匹配的终局。尝试计数 trips 每次结算后递增，带宝返航次数 clears 只在成功带货时增加。仅成功带货才清空 bundle。开发验收可读取 `window.lanternState()` 的副本。

## 恢复与排查

本地键为 `deepsea.lantern.v1`。levels、coins、collection 和 unlocked 保存永久进度，bundle 保存三件补给及随机种子，active 保存水下快照。无 layout 的旧在途快照按布局 1 继续，下一潜启用布局 2。价格、箱位、能力及机关类型按种子或装备重算，已开密舱会重建对应的第五箱。

若在另一页看到进度变更提示，回到最新页面或刷新旧页面。revision 用于识别部分陈旧写入。浏览器禁用存储、清除站点数据或更换本地路径可能影响续玩。早期独立键 `deepsea.reef.v1` 和 `deepsea.salvage.v1` 不参与本版结算。

[文档索引](../README.md) · [项目入口](../../README.md)
