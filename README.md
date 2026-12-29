# 牧云 · Muyun: Highland Ranch

[![Play online](https://img.shields.io/badge/Play%20online-牧云-203c31?style=for-the-badge)](https://runner-cpu.github.io/Muyun/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](client/)
[![Tests](https://img.shields.io/badge/tests-427%20passing-315f3d?style=flat-square)](docs/ACCEPTANCE.md)
[![License](https://img.shields.io/badge/license-MIT-dec285?style=flat-square)](LICENSE)

> **[🎮 立即在线游玩](https://runner-cpu.github.io/Muyun/)** · [English README](README.en.md)

![牧云实机演示：四季高原、侧边抽屉放牧、集市补草与结局明信片](docs/evidence/muyun-demo.gif)

冬天只剩四周。用最后一个行动点买草，给牛羊留足口粮，还是让一块草场多休息一周？《牧云》是一款中文像素牧场经营游戏。用有限的现金和行动安排放牧、储草和繁育，再用实际结算检验自己的判断。

[在线游玩](https://runner-cpu.github.io/Muyun/) · [演示指南](docs/DEMO.md) · [课堂实验单](docs/winter-challenge-worksheet.md) · [参与改进](CONTRIBUTING.md)


## 选一个起点

| 想做什么 | 标题页入口 | 这一局可以试什么 |
|---|---|---|
| 第一次接触 | 教学周 · 饲草练习 | 8 头牦牛、一个草区、2 个行动点。先放牧，再按缺口买草。可以反复练习，两个正式存档都保留。 |
| 和同学比一局 | 越冬挑战 · 四周 | 同样的 12 头牦牛、18 只羊、6,000 元和 2,200 kg 干草。走完第 10 至 13 周，比较谁保住了体况、存栏和现金。 |
| 跨四季经营 | 开始新的一局 | 春季轮牧、夏季恢复、秋季储草、冬季越冬。第 13 周核对经营、生态、动物健康三项成果。 |

**直接试玩**　[教学周](https://runner-cpu.github.io/Muyun/#tutorial) · [越冬挑战](https://runner-cpu.github.io/Muyun/#winter) · [每日高原挑战](https://runner-cpu.github.io/Muyun/?mode=daily)。支持 `?mode=winter&seed=20261218` 同种子分享、结局明信片 PNG 导出、高原档案成就与好友 JSON 回放校验，右上角可切换中/英界面。链接只打开对应界面，开始新挑战前可以取消。正式存档保存在当前浏览器和站点下，重开仅替换相应模式。

## 走完第一周

1. 展开「本周安排」，进入概览看本周缺口、固定费用和本季使命。每周有 3 个基础行动点，雇工从下周增加上限，最多 5 点。剩余点数不会结转。
2. 用 **1 畜群、2 草场、3 集市、4 科技** 打开经营工具。放牧抵扣本周需草，割草增加仓库干草。每区每周最多用一次，两种做法都会打断休牧。未使用的草区周末自动恢复。
3. 买草前看实时费用和扣除周费后的余额。卖畜前核对耳标、售价、妊娠状态和剩余羊单位。点击「结束本周」后再确认，查看实际结果并处理新周事件。
4. 在概览打开「四季进程与最近记录」查看逐周复盘。趋势图分别显示现金、草场现存草量和存栏，仓库干草另列在下方表格。

![逐周回顾，可选时点核对现金、草场现存草量和存栏](docs/evidence/history-1280.png)

用 WASD 或方向键移动，靠近设施按 E 或空格互动。Esc 关闭可关闭的面板。手机探索建议横屏。场景按物种抽取 45% 的在栏个体，每种最多 18 头，点击可核对耳标。完整数量以畜群表为准。

## 用一局检验一个想法

- **行动前**，三周储备账用当前畜群、体重和设备估算压力。开通草场监测后，可在本周试算中比较均衡、草场优先和资产优先三种偏好。试算保留实际存档，行动由你执行。挑战已预装监测和 10 个项圈，仍收周费。
- **结算后**，从真实记录起点重跑固定贪心、每周搜索、轮牧与繁育三种策略。最高成果需要经营 ≥40、生态 ≥60、健康 ≥70，现金为正且保留起点至少一半羊单位。越冬使命有独立条件。
- **再试一次**，完整的默认挑战可复制成绩和挑战链接。战报不含存档。想核对一次配种怎样改变结局，可看[配对实验与两份真实导出](docs/winter-challenge-worksheet.md#教师参考)。

## 本地运行与验证

使用 Node.js 20.19+ 的 20.x 或 ≥22.12 的版本以及 npm。生产构建包含 TypeScript 检查。以下命令从仓库根目录开始。

```sh
cd client
npm ci
npm run dev
```

开发服务器默认使用 `http://localhost:5173/`，以终端实际地址为准。另开终端进入 `client` 验证。

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run sim:verify-week -- reports/browser/week-experiment.json
npm run sim:verify-week -- tests/fixtures/beam-v2-blizzard.json
npm run sim:strategies
npm run sim:winter-timing
npm run sim:verify-evidence
```

`npm run test:browser` 默认使用 Chromium。Firefox、WebKit 的安装和复算步骤见[跨浏览器检查](docs/mobile-device-checklist.md#复现补充检查)。

使用 `npm run preview` 预览 `client/dist`。[180 局策略基准](docs/SIMULATION.md#同条件策略对照与公开基准)和[150 局配种时机实验](docs/SIMULATION.md#独立配种时机实验)分别输出到本机 `client/reports/`。最后一条命令将这两批结果和浏览器下载的两份经营记录与[仓库快照](docs/evidence/README.md)逐项核对。

`npm run sim:verify-week -- <文件路径>` 支持当前 v3 与历史 v2 周实验单。实际经营 JSON 由 `replayRun` 重放，游戏界面暂不支持导入续档。

## 项目资料

- [多角度评估与同类项目研究](docs/2026-12-13-project-review.md) · [当前验收](docs/ACCEPTANCE.md) · [截图和数据](docs/evidence/README.md)
- [模拟公式与策略实验](docs/SIMULATION.md) · [工程现状](PROJECT.md) · [产品](PRODUCT.md) · [设计](DESIGN.md)
- [真机测试清单](docs/mobile-device-checklist.md) · [素材来源与许可](ASSETS.md) · [代码许可](LICENSE)

模拟独立于 Phaser。体况、天气、价格和评分采用游戏参数，尚无专业校准或课堂效果验证。搜索只看当前周，虚拟设备只读游戏状态。请勿据此作真实养殖决策。

Vite 使用相对资源路径。静态托管发布 `client/dist`，仓库已有 [Pages 工作流](.github/workflows/pages.yml) 和 [Netlify 配置](netlify.toml)。Git 标签 `campus-v0.1` 保留早期校园版，历史资料见 [docs/archive](docs/archive/)。
