# 参与《牧云》

第一次贡献可以从一次试玩开始。请先检查已有议题，写下你想解决的具体困惑与复现方式。能明确指出自己在哪一步看不懂、误点或改变了判断，就能帮助我们改进游戏。

## 不写代码也能参与

| 方向 | 建议提交的材料 |
|---|---|
| 首次试玩 | 从标题到首次结算的操作顺序、卡住的按钮、当时理解的后果与实际结果。请区分首次游玩和看过教程后的重试。 |
| 设备兼容 | 按[真机清单](docs/mobile-device-checklist.md)记录机型、系统、浏览器、屏幕方向、输入法、可触达性和截图。模拟视口请单独标明。 |
| 教学和用词 | 标出原句和位置，说明玩家可能如何误读。可用[课堂实验单](docs/winter-challenge-worksheet.md)记录匿名反馈，避免上传姓名、班级或浏览器个人信息。 |
| 模型与资料 | 指出公式、单位、参数适用范围和原始出处。将游戏规则、真实观察、文献和推测分开，先说明拟修改的含义和受影响场景。 |
| 美术和声音 | 给出自制或授权来源、修改经过、许可及署名要求，更新 [ASSETS.md](ASSETS.md)。请如实说明生成工具的使用情况。 |

## 报告问题

可将下面的内容复制到仓库的 Issue。公开提交前删去无关存档、下载路径和个人信息。

```text
版本或提交号、网址或本地构建、设备和浏览器
模式、seed、周次、是否从旧档续玩
从标题开始的操作顺序（含小区、交易数量、事件选项）
预期结果、实际结果、出现频率
可选的截图或经本人检查的游戏导出文件
```

默认挑战 seed 为 `20261030`。复现同一局还需要同一配置、规则版本和选择顺序。挑战战报只含成绩摘要和入口。研究试算时请用本周实验单，研究实际后果时请用局末经营 JSON。不要用清空站点数据代替复现。

## 本地开发

`.nvmrc` 和 CI 采用 Node 20，使用该主版本时请选择 20.19 及以上。也可以使用 Node ≥22.12。依赖由 `client/package-lock.json` 锁定。

```sh
cd client
npm ci
npm run dev
```

`src/sim/` 维护纯规则、可复现随机和回放。`src/core/` 和 `src/systems/` 接入运行状态、存档和计算任务。Phaser 场景在 `src/scenes/`，经营面板在 `src/ui/panels/`。请让报价、按钮可用性和实际执行共用规则。不要在显示层推测缺失的旧档历史。

## 验证改动

从 `client` 运行相关测试。浏览器冒烟依赖刚生成的 `dist`，会自行启动和关闭本地预览。下方命令默认使用 Chromium。涉及焦点、键盘、输入或下载时，建议按[跨浏览器步骤](docs/mobile-device-checklist.md#复现补充检查)补测 Firefox 和 WebKit。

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

- **界面改动**需给出受影响流程的前后截图。建议检查 1280×720、844×390、667×375 与 390×844，分别记录横屏探索和已打开的竖屏弹窗。核对键盘、焦点、文本对比度、输入、取消和保存失败提示。
- **策略或公式改动**请比较两个场景的 180 行基准和独立的 150 行配种实验。参数探索单列，避免把事后挑选的案例计入固定基准。复现步骤见 [SIMULATION.md](docs/SIMULATION.md)。
- **核对快照**时先用本次构建重新生成浏览器下载和两组实验报告，再运行 `npm run sim:verify-evidence`。遇到差异时按报错核对场景、种子、策略或时机和字段。若规则有意改变，记录版本和预期影响，保留旧快照与复算样例。核实新版本的逐局数据、失败和汇总后，另存带日期的新材料，同步更新[核验脚本](client/scripts/verify-evidence.mjs)的引用和文档。
- **轨迹或存档改动**保持模拟、规划器、评分、存档与导出格式分别编号。若语义变化，说明旧档如何续玩、旧轨迹用哪个版本复算。测试应覆盖两种模式互不覆盖。保留 [默认挑战配对导出](docs/evidence/README.md) 的历史证据。
- **提交说明**列出问题、改动、复现方法、实际通过的检查和未覆盖的环境。`client/reports/` 是本地生成目录。仅把经过核对的必要快照放入 `docs/evidence/`，保留来源与日期。

[拉取请求工作流](.github/workflows/ci.yml)依次执行安装、测试、构建、Chromium、Firefox 和 WebKit 的生产冒烟及对应的 v3 和历史 v2 周实验单复算、两组模拟实验和快照核验。失败时会尝试保留已生成的浏览器文件、策略 JSON 和时机实验 CSV，方便定位问题。Pages 发布使用[单独的工作流](.github/workflows/pages.yml)。更改文档或课堂材料同样欢迎单独提交。
