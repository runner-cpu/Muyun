import { describe, expect, it } from 'vitest';
import { createRun } from '../src/sim/run';
import { createWinterChallenge } from '../src/sim/scenarios';
import { captureMetrics } from '../src/sim/history';
import { comparePolicies, playRotationWeek, simulatePolicy, strategyActionCounts } from '../src/sim/policies';
import { exportRun, replayRun } from '../src/sim/replay';

describe('轮牧规则与实际经营共用结算', () => {
  it.each([createRun(20261013), createWinterChallenge()])('起点第 $week 周，逐头出售、不插入首周事件、结果可重放', origin => {
    const original = JSON.stringify(origin);
    const { state, actions, failure, expanded } = simulatePolicy(origin, 'rotation-rule-v1');
    expect(failure).toBeNull();
    expect(expanded).toBe(0);
    expect(JSON.stringify(origin)).toBe(original);
    expect(state.ended).toBe(true);
    const weeks = state.tracking!.weeks;
    expect(weeks).toHaveLength(14 - origin.week);
    expect(weeks[0].decisions.some(d => d.kind === 'event')).toBe(false);
    const all = weeks.flatMap(w => w.decisions).filter(d => d.kind === 'action');
    expect(actions).toBe(all.length);
    expect(strategyActionCounts(state)).toEqual({
      grazes: all.filter(d => d.action.kind === 'graze').length,
      breeds: all.filter(d => d.action.kind === 'breed').length,
    });
    expect(all.some(d => d.action.kind === 'breed')).toBe(origin.week === 1);
    expect(all.some(d => d.action.kind === 'sell')).toBe(true);
    for (const { action } of all) if (action.kind === 'sell') expect(action.animalIds).toHaveLength(1);
    expect(captureMetrics(replayRun(exportRun(state)))).toEqual(captureMetrics(state));
  });

  it('对照报告实际结局与轮牧动作次数，四周挑战没有足够时间完成首轮休牧后再放牧', () => {
    const challenge = simulatePolicy(createWinterChallenge(), 'greedy').state;
    const comparison = comparePolicies(challenge);
    expect(comparison.rows.map(row => row.ending)).toEqual(Array(4).fill('subsistence'));
    expect(comparison.notes.join('')).toContain('实际放牧 0 次、配种 0 次');
    const year = simulatePolicy(createRun(20261002), 'greedy').state;
    const yearly = comparePolicies(year);
    expect(yearly.rows.find(row => row.id === 'rotation-rule-v1')?.ending).toBe('cooperative');
    expect(yearly.rows.find(row => row.id === 'greedy')?.ending).toBe(year.ending);
    expect(yearly.notes.join('')).toMatch(/实际放牧 [1-9]\d* 次、配种 [1-9]\d* 次/);
  });

  it('只利用休满四周的小区，给存活项圈与固定费留出预算', () => {
    const start = createWinterChallenge();
    start.pasture[0].restedWeeks = 3;
    start.pasture[1].restedWeeks = 4;
    start.hayKg = 0;
    start.actionsLeft = 1;
    expect(playRotationWeek(start).state.tracking!.pending[0]).toMatchObject({ action: { kind: 'graze', cellId: 'P2' } });
    start.pasture[1].restedWeeks = 2;
    start.money = 605;
    const { state } = playRotationWeek(start);
    expect(state.hayKg).toBe(10);
    expect(state.money).toBe(581);
    expect(playRotationWeek(state)).toEqual({ state, actions: 0 });
  });
});
