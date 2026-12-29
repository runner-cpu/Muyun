# Muyun · Highland Ranch

[![Play online](https://img.shields.io/badge/Play%20online-Muyun-203c31?style=for-the-badge)](https://runner-cpu.github.io/Muyun/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](client/)
[![Tests](https://img.shields.io/badge/tests-427%20passing-315f3d?style=flat-square)](docs/ACCEPTANCE.md)
[![License](https://img.shields.io/badge/license-MIT-dec285?style=flat-square)](LICENSE)

> **[🎮 Play Muyun online](https://runner-cpu.github.io/Muyun/)** · [中文 README](README.md)

![Muyun gameplay demo: highland ranch, side-sheet grazing, market trading and outcome postcard](docs/evidence/muyun-demo.gif)

Muyun is a small browser management game about balancing pasture, hay, cash and animal care across a highland year. Start with a short feeding lesson, try the four-week winter challenge, or manage a full thirteen-week season.

## Why play?

- **A visible ecological trade-off:** graze now, cut hay for later, or let a pasture recover.
- **A short challenge with a clear question:** can the same ranch preserve cash, animals and grass through four winter weeks?
- **A replayable, inspectable model:** every run has a seed, an action history and a JSON export that can be replayed.
- **A warm pixel world with serious simulation underneath:** the research appendix is available without making the first playthrough read like a paper.
- **Shareable & installable:** daily global seed (`?mode=daily`), custom URL seed links, Canvas PNG postcard export, Highland Archive badges, JSON replay import, EN/中文 toggle, and offline PWA support.

## Start in ten seconds

1. Open the [online game](https://runner-cpu.github.io/Muyun/).
2. Choose **Tutorial Week** to learn grazing and hay, or **Winter Challenge** for a four-week run.
3. Watch the always-visible resource strip: cash, hay, shortage, herd and action points.
4. At the end, compare your outcome with three deterministic strategies or export the run JSON.

## Local development

```sh
cd client
npm ci
npm run dev
```

For a production preview and the full verification suite:

```sh
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:browser
npm run sim:strategies
npm run sim:winter-timing
npm run sim:verify-evidence
```

## Project guide

- [Chinese product overview](README.md)
- [Project assessment and benchmark report](docs/2026-12-13-project-review.md)
- [Acceptance record](docs/ACCEPTANCE.md)
- [Simulation and strategy experiments](docs/SIMULATION.md)
- [Contributing](CONTRIBUTING.md)
- [Mobile and browser checklist](docs/mobile-device-checklist.md)

The `decision-v2` simulation remains the stable public baseline. New UI and distribution work does not rewrite historical benchmark data. A future `decision-v3` can be evaluated as a separately versioned ruleset.
