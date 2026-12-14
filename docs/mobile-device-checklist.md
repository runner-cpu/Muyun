# 触控、方向切换与真机检查表

更新于 2026-12-13。自动化使用本地构建和桌面版 Chromium 156.0.8078.4、Firefox 157.0 和 WebKit 27.2。桌面 WebKit 的结果不能代替 iPhone Safari 真机验收。下表区分桌面调整视口、浏览器模拟触摸和真实设备三类证据。原始结果见[本轮记录](evidence/2026-12-13-browser.json)，画面见[截图索引](evidence/README.md)。

## 本轮浏览器覆盖

| 脚本 | 已通过 | 输入与范围 |
|---|---:|---|
| [生产冒烟](../client/scripts/browser-smoke.mjs) | 各 5 组 | 桌面鼠标、键盘和视口调整。检查四种标题尺寸、双存档、链接、出售确认、输入、只读趋势、分享、完整挑战、试算与实际下载 |
| [生产学习层](../tools/learning-layer-check.mjs) | Chromium 17 组 | 1280×720 使用鼠标。844×390 和 667×375 启用触摸及移动模拟，完成教学、实际动作、周结算、复盘和弹窗滚动，检查背景隔离 |
| [开发交互](../tools/browser-quality-check.mjs) | Chromium 13 组 | 开发服务器下检查面板往返、取消、并发回调、实际状态变化后重新试算、必要素材失败恢复和 1280×720、844×390 两种主题 |

- [667×375 双存档](evidence/both-saves-667.png)能同时看到继续经营、查看挑战结局和开局入口。测试确认打开挑战说明后取消会保留两个存档。
- 390×844 竖屏时，[购草输入](evidence/market-portrait.png)和[复盘时点选择](evidence/history-390.png)可以命中控件中心，已打开的面板不被横屏提示挡住。关闭弹窗回到竖屏场景后仍提示横屏。桌面缩放没有触发真实软键盘。
- 生产冒烟检查了输入框键入 `123`、售畜取消后的焦点、按键选择周末和无法自动复制时的手动回退。只有 Chromium 实测了剪贴板写入与读取。真实移动浏览器的剪贴板权限和系统分享仍需实测。
- WebKit 曾在关闭弹窗后将下一次按键发给隐藏的面板。修复后，先聚焦草场弹窗、按 Esc、立即按 `3`，三个引擎均能进入集市。
- 生产学习层使用独立浏览器上下文，检查教学前后两个正式存档、首次邀请、确认替换与取消。长弹窗滚动时标题和关闭入口保留，场景不应随手势移动。

## 复现补充检查

先在 `client` 目录运行 `npm ci`、`npm run build`、`npx playwright install chromium` 和 `npm run test:browser`。生产冒烟会自行启停预览。补测另外两个引擎时，在同一目录运行以下命令。

```sh
npx playwright install firefox webkit
npm run test:browser -- firefox
npm run sim:verify-week -- reports/browser/firefox/week-experiment.json
npm run test:browser -- webkit
npm run sim:verify-week -- reports/browser/webkit/week-experiment.json
```

若要另跑学习层，在 `client` 目录启动 `npm run preview -- --port 5189 --strictPort`，然后在仓库根目录另开 PowerShell 运行下列命令。

```powershell
$env:PLAYWRIGHT_MODULE = (Resolve-Path 'client/node_modules/playwright/index.mjs').Path
$env:MUYUN_CHECK_OUTPUT = Join-Path $PWD 'client/reports/checks'
node tools/learning-layer-check.mjs http://127.0.0.1:5189/ preview all
```

开发交互脚本需要 Vite 开发服务器。另在 `client` 目录启动 `npm run dev -- --port 5188 --strictPort`，再在运行过上述命令的同一个根目录 PowerShell 窗口执行以下命令。检查完成后可停止两个本地服务器。

```powershell
$env:MUYUN_TEST_URL = 'http://127.0.0.1:5188/'
node tools/browser-quality-check.mjs
```

## 待真机核验

截至 2026-12-13，下面所有项目仍待真机验证。每次使用独立测试存档，记录日期、设备型号、系统版本、浏览器版本、站点及构建、复现步骤和截图或录屏位置。若出现异常，先记下复现步骤与最后可恢复的周次。

| 设备 | 检查操作 | 预期 | 结果 |
|---|---|---|---|
| iPhone / Safari | 横屏冷启动，上下滚动触发地址栏伸缩 | 画布与面板保持可见，关闭、结算、摇杆和互动键避开刘海与底部安全区 | 未验证 |
| iPhone / Safari | 教学周完成两次操作，取消替换，再进入正式经营 | 练习可完成，取消时两个正式档保留，确认后能操作 | 未验证 |
| iPhone / Safari | 在长面板滑到顶部和底部并触发回弹 | 标题与关闭入口可触达，手势不拖动背景牧场 | 未验证 |
| Android / Chrome | 横屏约 844×390 触控移动、靠近设施互动、实际结算再返回 | 摇杆和互动可触达，面板打开后背景不响应 | 未验证 |
| 窄屏 Android / Chrome | 横屏约 667×375，查看双存档、集市与策略表 | 标题控件完整可触达，宽表格在容器内滚动 | 未验证 |
| iOS / Android | 集市输入整公斤，软键盘展开中旋转，再收起并确认购买 | 能查看报价与余额，键盘收起后视口复原，实际扣费与报价一致 | 未验证 |
| iOS / Android | 翻页筛选后点出售，再取消。随后检查保留预警和确认路径 | 取消回到原个体，数量、现金及行动点不变，确认后只售一头 | 未验证 |
| iOS / Android | 已打开弹窗时转竖屏，再切换到周末时点和横屏 | 方向提示不阻挡弹窗，复盘数值与周表一致 | 未验证 |
| iOS / Android | 完成挑战，复制战报，分别允许与拒绝剪贴板访问，下载两类 JSON | 成功时可粘贴，失败时可手动选取。战报无查询参数和存档，下载可区分 | 未验证 |
| iOS / Android | 两种模式分别进入后刷新、切换后台、重新打开，取消共享挑战 | 两个存档分别对应正确的周次或结局，取消不覆盖 | 未验证 |
| iOS / Android | 断网或素材加载失败，恢复网络后重试 | 能重试，原进度保留，提示可读 | 未验证 |
| VoiceOver / TalkBack | 依次读取对话框、趋势时点、售畜确认、取消和战报回退 | 朗读名称、状态、数量及单位，焦点不进入背景 | 未验证 |
| 低端 Android | 冷启动、连续多周、策略试算、取消和重试 | 实测首次可操作时间、卡顿与内存，确认取消可达且无长时间无响应 | 未验证 |

## 历史记录

2026-11-12 的本地生产预览和当时发布的 Pages 均通过 17 组学习层与当时的 5 项生产冒烟。原记录保留在 `output/review/2026-11-12-learning/` 中的 `preview-results.json`、`preview-legacy-results.json`、`pages-results.json` 和 `pages-legacy-results.json`。这些结果只对应旧构建和当时的 Chromium 模拟。
