# 《牧云》验收记录

## 2026-12-13 本地验证

基线 `d17c925`。模拟 `decision-v2`，规划器 `beam-profile-v3`，评分 `decision-assessment-v1`，正式基准 `muyun-strategy-benchmark-v3`，存档 schema v2。[当前分析](2026-12-13-project-review.md)和[材料索引](evidence/README.md)可按主题查阅。

| 验证对象 | 本地结果 | 证据和范围 |
|---|---|---|
| Vitest | 58 个文件，421 项通过 | 包含补草浮点边界、低现金优先顺序、旧实验单、逐头出售、结算口径和两局真实导出重放 |
| 类型检查与生产构建 | 通过 | `npm run build` 先运行 `tsc --noEmit`。主 JS 1,419.48 kB，gzip 407.66 kB，CSS 60.37 kB，Worker 38.97 kB，教学分包 6.06 kB |
| [生产浏览器冒烟](../client/scripts/browser-smoke.mjs) | 三个桌面引擎各 5 组通过 | 标题与两种链接、输入和焦点、可选时点、四周完整流程、Worker 试算、下载、分享与回退、独立存档、配对路线 |
| [生产学习层](../tools/learning-layer-check.mjs) | Chromium 17 组通过 | 首次邀请、教学隔离、概览与储备、真实周结算归因、触摸模拟、键盘与弹窗背景隔离。无资源加载失败记录 |
| [开发版交互](../tools/browser-quality-check.mjs) | Chromium 13 组通过 | 面板往返、取消和重试、状态变化后重新计算、深浅主题和必要素材失败恢复。脚本使用开发模块入口 |
| 邀请文字对比度 | 浅色、深色均通过脚本检查 | 指定正文 10.37∶1，辅助文字 7.34∶1。未覆盖全部页面与读屏软件 |
| 周实验单 | 当前与历史版本均复算通过 | 三个引擎各从生产预览下载一份 v3 文件，均复算通过，另用[合成档案](../client/tests/fixtures/beam-v2-blizzard.json)验证 v2。测试还覆盖换标签被拒绝、旧结果无法直接重新导出 |
| [正式策略基准](evidence/2026-12-13-runs.csv) | 30 个种子 × 2 个场景 × 3 种策略，180 局走完 | 保留全部失败。全年贪心失败 30 局，四周贪心失败 1 局。全年轮牧与繁育 9/30 达到最高成果。升级规划器前后相同输入逐行非计时字段一致 |
| [默认挑战配对验证](../client/tests/winterEvidence.test.ts) | 2 局真实点击，下载并重放 | 除第 10 周一次配种，其他选择相同。现金均 1,998 元，[配种组](evidence/winter-breed.json)比[对照组](evidence/winter-control.json)多 13 头幼畜和 14,700 元估值 |
| [配种时机实验](evidence/2026-12-13-winter-timing.csv) | 独立 30 个种子 × 5 种安排，150 局导出和重放 | 先不配种，再分别只在第 10 至 13 周配种一次。五组最高成果局数依次为 0、21、21、20、20。详见[实验方法](SIMULATION.md#独立配种时机实验) |
| [快照核验](../client/scripts/verify-evidence.mjs) | 180 行策略、150 行配种实验与 2 份完整下载一致 | 在隔离副本中分别改动现金、干草、下载字段、达标种子、出生差额、实验分组、默认挑战结果和搜索深度，8 次均以退出码 1 检出。还原副本后通过。正式材料保持不变 |

本机使用 Chromium 156.0.8078.4、Firefox 157.0 和 WebKit 27.2。三个引擎均验证了手动复制回退、两份配对经营记录和 Esc 后立即按 `3` 进入集市。仅 Chromium 额外检查实际剪贴板读写与横屏触摸模拟。设备、屏幕阅读器与课堂体验仍需单独验收，见[真机核验清单](mobile-device-checklist.md)。

### 性能口径

[逐次观测和检查明细](evidence/2026-12-13-browser.json)保留了四轮共 40 次观测。第 1、3 轮先测基线，第 2、4 轮先测新版。每轮每版使用五个独立上下文，同机 Chromium，1280×720，禁用 HTTP 缓存，无 CPU 或网络限速。单次计时保留到 0.1 ms，每版合并 20 次后取中间两个值的平均数。标题可见时间含自动化观测延迟。两版首屏均未提前创建计算 Worker。

| 指标 | 基线 `d17c925` | 本轮 | 变化 |
|---|---:|---:|---:|
| 标题可见中位数 | 543.55 ms | 288.80 ms | −46.9% |
| 资源传输量 | 1,689,435 B | 1,498,904 B | −11.3% |
| 脚本传输量 | 404,997 B | 407,955 B | +0.7% |
| DOMContentLoaded 中位数 | 167.10 ms | 160.05 ms | −7.05 ms |
| load 事件中位数 | 194.60 ms | 188.55 ms | −6.05 ms |

移除了 180 ms 固定等待和标题装饰的重复渲染。四轮标题可见中位数分别从 887.8、544.2、529.9、515.5 ms 降至 519.5、254.7、261.5、261.9 ms。首轮两个版本都较慢，仍纳入汇总。整页 load 事件的变化方向随轮次而异。结果仅代表本机预览，真实网络和设备仍需另测。

### 复现与发布状态

从项目根目录执行以下命令。生产冒烟自动启动和关闭本地预览，需先构建。

```sh
cd client
npm ci
npm test -- --reporter=dot
npm run build
npx playwright install chromium firefox webkit
npm run test:browser
npm run sim:verify-week -- reports/browser/week-experiment.json
npm run test:browser -- firefox
npm run sim:verify-week -- reports/browser/firefox/week-experiment.json
npm run test:browser -- webkit
npm run sim:verify-week -- reports/browser/webkit/week-experiment.json
npm run sim:verify-week -- tests/fixtures/beam-v2-blizzard.json
npm run sim:strategies
npm run sim:winter-timing
npm run sim:verify-evidence
```

另外两组脚本的 PowerShell 调用方式见[真机检查表](mobile-device-checklist.md#复现补充检查)。本机 `client/reports/` 为生成目录，随仓库提供经过核对的 [CSV、JSON 和截图](evidence/README.md)。

[PR 工作流](../.github/workflows/ci.yml)已配置三个引擎的生产冒烟与周实验单复算，尚未实际在 GitHub Actions 运行。[Pages 工作流](../.github/workflows/pages.yml)独立发布。2026-12-13 首次检查并于 2026-12-14 再次读取[既有线上页面](https://runner-cpu.github.io/Muyun/)时，页面返回 HTTP 200 并引用 `index-CxMRa_Qk.js`，本地构建入口为 `index-30txa0R7.js`。以上为推送前的快照，[后续部署记录](https://github.com/runner-cpu/Muyun/actions/workflows/pages.yml)按提交归档。见[构建核对记录](evidence/2026-12-13-sources.json)。

---

# 历史阶段记录

以下为 2026 年 10 月早期开发记录与当时的验收目标。名称、界面、模型、基准和测试数量沿用当时版本。当前验收以上方 2026-12-13 记录为准。

## Phase 2 · 游戏外壳（2026-10-29）

| 场景 | 结果 |
|---|---|
| `tsc --noEmit` / `npm test` / `npm run build` | 通过（94 用例，gzip JS ≈353 KB） |
| HUD 读取真实 `RunState` | 第 1 周 / 春季 / ¥12,000 / 草 2200 / 畜 50 / 行动 3 |
| 畜群面板 | 50 头，表格显示 40 行，请兽医 / 配种按钮可用 |
| 配种动作 | 23 头妊娠，行动点 3 → 2，HUD 同步 |
| 结束本周 | 第 2 周，行动点重置为 3，现金 12,000 → 11,480，草 2200 → 578 |
| 事件卡 | 第 2 周抽到「牲畜走失」，选「组织寻找」后现金 −300，弹窗关闭 |
| 结局页 | 第 13 周结算为「温饱」，四项统计与 8 条日志正确，含「再来一局」 |
| 控制台报错 | 0 |

## Phase 1 · sim 内核（2026-10-29）

| 项目 | 结果 |
|---|---|
| `npx tsc --noEmit` | 通过（含 `scripts/`） |
| `npm test` | 92 / 92 通过（sim 83 + calendar 5 + save 4） |
| `npm run build` | 通过，gzip JS ≈343 KB |
| `npm run sim:monte` | 1000 局 / 4 档载畜量，写出 2 个 CSV |
| 确定性 | 同 seed + 同操作序列，状态深度相等 |
| 阈值结论 | 0.8× 期末现金 5.6 万 / 退化 0.37；1.0× 期末现金 1.0 万 / 退化 0.65；1.2× 崩溃率 100% |

**注意**：Playwright headless 默认把 rAF 限到 1 fps，测移动前必须
`page.bringToFront()`，否则位置不会变化。

## Phase 0 · 骨架（2026-10-29）

| 场景 | 结果 |
|---|---|
| 标题页渲染 | 通过 |
| 进入牧场场景 | 通过 |
| HUD 周/季/钱/草/工/口碑 | 通过 |
| WASD 移动 | 通过（78 px/s ≈ 设定值） |
| 靠近畜群显示提示 | 通过 |
| 按 E 打开面板 | 通过 |
| 控制台报错 | 0 |

## 当时未验收的项目

- iOS Safari / Android Chrome 真机
- 触屏摇杆与互动按钮（DOM 结构保留，逻辑未改）
- 中端手机帧率
- 公网部署

## Phase 3 当时拟定的验收标准

- `ranch-tiles.png`、牦牛与藏羊精灵由脚本生成，登记进 `ASSETS.md`
- 场景里能看见畜群移动、四季色罩、雪粒子
- impeccable 的 `polish` + `audit` 各跑一次，DOM UI 通过无障碍与对比度检查
- 仍然 94 个以上测试全绿，首屏 < 3 MB
