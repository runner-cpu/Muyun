import { describe, expect, it } from 'vitest';
import { challengeShareText } from '../src/ui/challengeShare';
import { createWinterChallenge } from '../src/sim/scenarios';
import { policyOutcome, simulatePolicy } from '../src/sim/policies';
import { assessmentMarkup, weekHistoryMarkup } from '../src/ui/panels/reviewView';
import { applyAction, createRun, endWeek } from '../src/sim/run';

describe('结局交流与资产核对', () => {
  it('挑战战报只含成绩与游戏入口，保留 Pages 子路径，不带查询参数或个人记录', () => {
    const start = createWinterChallenge();
    const url = 'https://example.org/Muyun/?name=tester#tutorial';
    expect(challengeShareText(start, url)).toBeNull();
    const { state } = simulatePolicy(start, 'greedy');
    const text = challengeShareText(state, url)!;
    expect(text).toContain('https://example.org/Muyun/#winter');
    expect(text).toContain('经营');
    expect(text).toContain('越冬使命已达成');
    expect(policyOutcome(state)).toMatchObject({ winterMission: 'complete', goalReached: false });
    expect(assessmentMarkup(state)).toContain('尚未满足');
    expect(assessmentMarkup(state)).toContain('经营 ≥40');
    expect(assessmentMarkup(state)).toContain('试着只改一次配种安排');
    expect(assessmentMarkup(start)).not.toContain('试着只改一次配种安排');
    const changed = structuredClone(state);
    changed.tracking!.origin.money++;
    expect(challengeShareText(changed, url)).toBeNull();
    const reordered = structuredClone(state);
    reordered.tracking!.origin = Object.fromEntries(Object.entries(reordered.tracking!.origin).reverse()) as NonNullable<typeof changed.tracking>['origin'];
    expect(challengeShareText(reordered, url)).toBe(text);
    const differentBaseline = structuredClone(state);
    differentBaseline.tracking!.baseline.money++;
    expect(challengeShareText(differentBaseline, url)).toBeNull();
    const repeated = structuredClone(state);
    repeated.tracking!.weeks[1].week = 10;
    expect(challengeShareText(repeated, url)).toBeNull();
    expect(text).not.toMatch(/tester|tutorial|B-001|tracking/);
    expect(challengeShareText({ ...state, seed: 3 }, url)).toBeNull();
    expect(challengeShareText({ ...state, tracking: undefined }, url)).toBeNull();
    expect(challengeShareText({ ...state, scenario: 'year' }, url)).toBeNull();
    expect(challengeShareText({ ...state, tracking: { ...state.tracking!, provenance: 'continued' } }, url)).toBeNull();
  });
  it('经营分舍入后刚好碰到门槛时，复盘和战报仍明确未过线', () => {
    const state = simulatePolicy(createWinterChallenge(), 'greedy').state;
    const tracking = state.tracking!;
    const m = tracking.weeks.at(-1)!.metrics;
    const below = { ...state, money: state.money + Math.floor(tracking.baseline.netAssets * .96) - m.netAssets };
    expect(assessmentMarkup(below)).toContain('不足40');
    expect(challengeShareText(below, 'https://example.org/Muyun/')).toContain('经营 不足40 分');
  });
  it('局末在畜群变化中单列真实出生个体的估值，避免把估值读成收到的现金', () => {
    const start = { ...createWinterChallenge(), week: 13 };
    const state = endWeek(applyAction(start, { kind: 'breed' }));
    expect(assessmentMarkup(state)).toContain('其中本局出生');
    expect(assessmentMarkup(endWeek(start))).not.toContain('其中本局出生');
  });
  it('购草使现金和估值反向变化，回顾区分现金、存草估价与资产变化', () => {
    const s = applyAction(createRun(3), {kind: 'buy-hay', kg: 100});
    const html = assessmentMarkup(s);
    expect(html).toContain('净资产变化');
    expect(html).toContain('−¥176');
    expect(html).toContain('+¥240');
    expect(html).toContain('+¥64');
    expect(assessmentMarkup({...s, tracking: undefined})).not.toContain('净资产变化');
  });
});

describe('逐周趋势', () => {
  it('只展示已结算的周和真实起点，不纳入未结算操作', () => {
    const start = createWinterChallenge();
    expect(weekHistoryMarkup(start)).not.toContain('history-trends');
    const first = endWeek(start);
    const withPurchase = applyAction(first, { kind: 'buy-hay', kg: 5 });
    expect(withPurchase.money).toBeLessThan(first.money);
    const html = weekHistoryMarkup(first);
    expect(weekHistoryMarkup(withPurchase)).toBe(html);
    expect(html).toContain('第 10 周末');
    expect(html).toContain('¥6,000');
    expect(html.match(/<polyline/g)).toHaveLength(3);
    expect(html).toContain('data-attribution-week="10"');
    expect(html).not.toContain('第 11 周末');
  });
  it('续玩只显示记录区间，平线、零值均可读，缺周时保留表格但不跨缺口连线', () => {
    const { state } = simulatePolicy(createWinterChallenge(), 'greedy');
    const tracking = state.tracking!;
    tracking.provenance = 'continued';
    for (const metrics of [tracking.baseline, ...tracking.weeks.map(w => w.metrics)]) metrics.money = 0;
    const html = weekHistoryMarkup(state);
    expect(html).toContain('续玩起点');
    expect(html).toContain('各周持平');
    expect(html).not.toMatch(/NaN|Infinity/);
    expect(html).toContain('第 13 周末');
    tracking.weeks.splice(1, 1);
    expect(weekHistoryMarkup(state)).not.toContain('history-trends');
    expect(weekHistoryMarkup(state)).toContain('decision-history-table');
  });
});
