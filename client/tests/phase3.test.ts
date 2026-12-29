import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultState } from '../src/core/defaultState';
import { createWinterChallenge } from '../src/sim/scenarios';
import { simulatePolicy } from '../src/sim/policies';
import { migrateSave } from '../src/systems/SaveSystem';
import { dailyDateLabel, dailySeedForDate, parseChallengeQuery, seedShareUrl } from '../src/ui/dailyChallenge';
import { ARCHIVE_KEY, loadArchive, recordCompletedRun } from '../src/ui/achievements';
import { getLang, restoreLang, setLang, t, toggleLang } from '../src/ui/i18n';
import { batchSalePreview } from '../src/ui/panels/market';

vi.mock('../src/ui/instance', () => ({ ui: {} }));

describe('Phase 3: 每日挑战、URL 种子、成就档案与双语', () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('按日期生成确定性每日挑战种子，并解析 URL 种子与分享链接', () => {
    const day = new Date(2026, 11, 29);
    expect(dailySeedForDate(day)).toBe(20261229);
    expect(dailyDateLabel(day)).toBe('2026-12-29');
    expect(parseChallengeQuery('?mode=daily', '', day)).toEqual({
      kind: 'daily', scenario: 'winter-challenge-v1', seed: 20261229, dateLabel: '2026-12-29',
    });
    expect(parseChallengeQuery('?seed=20261218&mode=winter', '', day)).toEqual({
      kind: 'seed', scenario: 'winter-challenge-v1', seed: 20261218,
    });
    expect(parseChallengeQuery('?seed=4242', '', day)).toEqual({
      kind: 'seed', scenario: 'year', seed: 4242,
    });
    expect(parseChallengeQuery('?seed=notanumber', '', day)).toBeNull();
    expect(seedShareUrl('https://runner-cpu.github.io/Muyun/?ref=1', 'winter-challenge-v1', 20261030))
      .toBe('https://runner-cpu.github.io/Muyun/#winter');
    expect(seedShareUrl('https://runner-cpu.github.io/Muyun/?ref=1', 'winter-challenge-v1', 20261229))
      .toBe('https://runner-cpu.github.io/Muyun/?mode=winter&seed=20261229');
    expect(seedShareUrl('https://runner-cpu.github.io/Muyun/', 'year', 777))
      .toBe('https://runner-cpu.github.io/Muyun/?mode=year&seed=777');
  });

  it('支持自定义种子的越冬挑战，且损坏存档的数值兜底按场景区分', () => {
    const custom = createDefaultState(20261229, 'winter-challenge-v1');
    expect(custom.run.scenario).toBe('winter-challenge-v1');
    expect(custom.run.seed).toBe(20261229);
    expect(custom.run.money).toBe(6000);

    const damaged = createDefaultState(20261229, 'winter-challenge-v1');
    (damaged.run as unknown as { money: unknown }).money = Number.NaN;
    const migrated = migrateSave({ version: 2, data: damaged });
    expect(migrated?.data.run.money).toBe(6000);
  });

  it('完成结算后记录成就徽章与最佳纪录，并去重避免重复计数', () => {
    const day = new Date(2026, 11, 29);
    const start = createWinterChallenge(dailySeedForDate(day));
    const { state } = simulatePolicy(start, 'greedy');
    const first = recordCompletedRun(state, day);
    expect(first.archive.runsCompleted).toBe(1);
    expect(first.archive.badges).toContain('first_finish');
    expect(first.archive.badges).toContain('daily_challenger');
    expect(first.newlyUnlocked.length).toBeGreaterThanOrEqual(2);
    expect(store.has(ARCHIVE_KEY)).toBe(true);

    const duplicate = recordCompletedRun(state, day);
    expect(duplicate.archive.runsCompleted).toBe(1);
    expect(duplicate.newlyUnlocked).toEqual([]);
    expect(loadArchive().records).toHaveLength(1);
  });

  it('支持中英双语切换与持久化', () => {
    restoreLang();
    expect(getLang()).toBe('zh-CN');
    expect(t('title.daily')).toBe('每日挑战');
    expect(toggleLang()).toBe('en');
    expect(t('title.daily')).toBe('Daily Challenge');
    expect(restoreLang()).toBe('en');
    setLang('zh-CN');
    expect(getLang()).toBe('zh-CN');
  });

  it('集市批量出售预览正确汇总多头收入、妊娠数量与剩余羊单位', () => {
    const state = createWinterChallenge();
    state.animals[0].pregnant = true;
    const ids = [state.animals[0].id, state.animals[1].id];
    const preview = batchSalePreview(state, ids);
    expect(preview).not.toBeNull();
    expect(preview!.count).toBe(2);
    expect(preview!.pregnantCount).toBe(1);
    expect(preview!.price).toBeGreaterThan(0);
    expect(preview!.remainingUnits).toBeLessThan(state.tracking!.baseline.sheepUnits);
  });
});
