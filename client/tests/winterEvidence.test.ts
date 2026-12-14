import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assessRun } from '../src/sim/assessment';
import { winterMissionStatus } from '../src/sim/objectives';
import { replayRun } from '../src/sim/replay';
import { createWinterChallenge } from '../src/sim/scenarios';
import { strategyActionCounts } from '../src/sim/policies';

// Actual production downloads, not inputs to the formal policy benchmark.
const replay = (file: string) => replayRun(readFileSync(new URL(`../../docs/evidence/${file}.json`, import.meta.url), 'utf8'));

describe('默认越冬挑战的浏览器导出与配对复算', () => {
  it('两局只差第 10 周的一次配种，现金相同，幼畜估值改变结局', () => {
    const trial = replay('winter-breed');
    const control = replay('winter-control');
    const decisions = (state: typeof trial) => state.tracking!.weeks.map(w => w.decisions);
    const [first, ...rest] = decisions(trial);
    expect(first[0]).toEqual({ kind: 'action', action: { kind: 'breed' } });
    expect([first.slice(1), ...rest]).toEqual(decisions(control));
    for (const state of [trial, control]) {
      expect(state.tracking!.origin).toEqual(createWinterChallenge().tracking!.origin);
      expect(state.tracking!.weeks.map(w => w.week)).toEqual([10, 11, 12, 13]);
      expect(state.money).toBe(1998);
      expect(winterMissionStatus(state)).toBe('complete');
    }
    expect(strategyActionCounts(trial)).toEqual({ grazes: 3, breeds: 1 });
    expect(strategyActionCounts(control)).toEqual({ grazes: 3, breeds: 0 });
    expect(trial.ending).toBe('cooperative');
    expect(control.ending).toBe('subsistence');
    const a = assessRun(trial);
    const b = assessRun(control);
    expect(a.ecology).toBe(b.ecology);
    expect(a.births).toBe(13);
    expect(b.births).toBe(0);
    expect(a.metrics.netAssets - b.metrics.netAssets).toBe(14700);
    expect(a.metrics.herdValue - b.metrics.herdValue).toBe(14700);
  });
});
