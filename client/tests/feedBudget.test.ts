import { describe, expect, it } from 'vitest';
import { createRun, applyAction } from '../src/sim/run';
import { TutorialWeek } from '../src/core/TutorialWeek';
import { createWinterChallenge } from '../src/sim/scenarios';
import { feedBudget } from '../src/sim/feedBudget';
import { settleDeterministic } from '../src/sim/settlement';
import { reserveBudget } from '../src/sim/reserves';

describe('集市与策略的购草预算', () => {
  it('已放牧只抵本周，整公斤缺口覆盖实际需要，使用结算扣费结果', () => {
    const start = createRun(20261030);
    expect(feedBudget(start).gapKg).toBe(0);
    const s = applyAction({ ...start, hayKg: 0 }, { kind: 'graze', cellId: 'P1' });
    const budget = feedBudget(s);
    expect(budget.gapKg).toBeGreaterThan(0);
    expect(budget.gapKg).toBe(reserveBudget(s).weeks[0].topUpKg);
    expect(budget.safeKg).toBe(budget.gapKg);
    const bought = applyAction(s, { kind: 'buy-hay', kg: budget.safeKg });
    expect(feedBudget(bought).gapKg).toBe(0);
    expect(settleDeterministic(bought).money).toBe(reserveBudget(s).weeks[0].cashAfterTopUp);
  });
  it('教学周的整公斤浮点尾差不会引起多买一公斤或错误的缺草提示', () => {
    const practice = new TutorialWeek();
    expect(feedBudget(practice.state).gapKg).toBe(462);
    expect(reserveBudget(practice.state).weeks[0].topUpKg).toBe(462);
    const stocked = { ...practice.state, hayKg: 462 };
    expect(feedBudget(stocked).feedGapKg).toBe(0);
    expect(reserveBudget(stocked).weeks[0].stockGapKg).toBe(0);
  });
  it('暴雪按实际四舍五入报价，优先保留本周费用和正现金', () => {
    const s = createWinterChallenge();
    s.hayKg = 0;
    s.weather = 'blizzard';
    s.money = 600;
    expect(feedBudget(s)).toMatchObject({ fixedCost: 580, safeKg: 4 });
    expect(settleDeterministic(applyAction(s, {kind: 'buy-hay', kg: 4})).money).toBe(1);
    expect(feedBudget({ ...s, money: 580 }).safeKg).toBe(0);
    expect(feedBudget({ ...s, actionsLeft: 0 }).safeKg).toBe(0);
  });
});
