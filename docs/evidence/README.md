# 2026-12-13 验证材料

本目录保留《牧云》的本地生产构建截图、实验数据和来源。分析见[项目评估](../2026-12-13-project-review.md)。复现方法见[模拟文档](../SIMULATION.md)、[验收记录](../ACCEPTANCE.md)和[贡献指南](../../CONTRIBUTING.md)。

## 实验与检查

| 文件 | 内容 |
|---|---|
| [策略汇总](2026-12-13-strategies.json) · [逐局 CSV](2026-12-13-runs.csv) | 30 个公开 seed × 2 个场景 × 3 种策略。CSV 保留全部 180 行，包括失败和实际放牧、配种次数，剔除机器相关的两个耗时列。 |
| [独立配种时机 CSV](2026-12-13-winter-timing.csv) | 另外 30 个 seed × 5 组时机，共 150 局。每局导出和重放，按 seed 配对，汇总见策略 JSON 的 `sensitivityStudy`。在 `client` 运行 `npm run sim:winter-timing`。 |
| [配种组](winter-breed.json) · [对照组](winter-control.json) | 默认挑战的两份原始游戏导出。两局只差第 10 周一次配种，独立于 180 行基准。由[浏览器脚本](../../client/scripts/browser-smoke.mjs)下载，用[回归测试](../../client/tests/winterEvidence.test.ts)重放。 |
| [浏览器与性能](2026-12-13-browser.json) | 58 个测试文件，421 项测试。Chromium、Firefox 和 WebKit 各通过 5 组生产冒烟。Chromium 另通过生产学习层和开发交互检查。载入时间保留四轮共 40 次观测，每版 20 次。 |
| [周实验单复算用例](../../client/tests/weekExperiment.test.ts) · [历史 v2 样例](../../client/tests/fixtures/beam-v2-blizzard.json) | v2 暴雪输入是合成边界案例。`npm run test:browser` 另从生产界面下载 v3 周实验单到 `client/reports/browser/week-experiment.json`。Firefox、WebKit 各下载一份到同名子目录。三份 v3 与历史 v2 均已复算。 |
| [公开资料索引](2026-12-13-sources.json) | GitHub 仓库关注度、项目官网与手册原链接。受众和教学效果需另行验证。 |

### 复算并核对快照

在 `client` 完成依赖安装、构建和 Chromium 安装后，按顺序运行以下命令。完整环境准备和周实验单复算见[验收记录](../ACCEPTANCE.md#复现与发布状态)。

```sh
npm run test:browser
npm run sim:strategies
npm run sim:winter-timing
npm run sim:verify-evidence
```

[核验脚本](../../client/scripts/verify-evidence.mjs)只读本机报告和本目录的快照。它逐项比较两张表的字段，核对版本、搜索参数、结局和种子分组、失败局、默认挑战三种策略的结果，以及两份经营导出和组间差额。时机实验还要求每个种子有五组记录，与正式基准不重叠，组间现金、干草和生态分相同。只对时机实验汇总的经营分均值允许小于 `1e-12` 的绝对误差。性能、截图和外部关注量不参与数值核验。

可按[补充检查](../mobile-device-checklist.md#复现补充检查)运行 `npm run test:browser -- firefox` 和 `npm run test:browser -- webkit`，各自将下载的两份经营记录与本目录的 JSON 逐字段核对。

本机 `client/reports/` 还包含原始基准 JSON 的 `rows`、`failures`、场景配置和运行耗时。该目录由 Git 忽略。重跑 `npm run sim:strategies` 会重新生成这些文件。当前截图来自本地生产预览，未验证线上新版本、真实手机或 Safari。

## 界面截图

| 操作 | 桌面 | 窄屏 |
|---|---|---|
| 查看标题与存档 | [标题](title-1280.png) | [横屏标题](title-667.png) · [两个存档](both-saves-667.png) |
| 核对补草量、价格与周费 | [集市](market.png) | [竖屏输入](market-portrait.png) |
| 查看第 12 周末 | [趋势与周表](history-1280.png) | [竖屏复盘](history-390.png) |
| 阅读三维结算 | [未达标案例](result.png) · [配种组达标案例](winter-goal.png) | |
| 对照三种自动策略 | [玩家记录与三策略](comparison.png) | |

上表使用 Chromium 截图。另有 [Firefox 竖屏购草](firefox-market-portrait.png)、[WebKit 竖屏复盘](webkit-history-390.png)和 [WebKit 横屏双存档](webkit-both-saves-667.png)。

未达标截图来自只按缺口补草的浏览器冒烟流程。配对实验的 A 组使用了三次放牧，具体数值请以 `winter-control.json` 为准。
