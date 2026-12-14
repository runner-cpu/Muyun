// Sensitivity check outside the 180-run benchmark. Hold grazing and event
// decisions constant within each seed and move just one breeding action.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { assessRun } from '../src/sim/assessment';
import { ensureTracking } from '../src/sim/history';
import { winterMissionStatus } from '../src/sim/objectives';
import { strategyActionCounts } from '../src/sim/policies';
import { exportRun, replayRun } from '../src/sim/replay';
import { eventChoiceStatus } from '../src/sim/rules';
import { applyAction, endWeek, resolveEvent, weekEvent } from '../src/sim/run';
import { createWinterChallenge } from '../src/sim/scenarios';
import { SIM_VERSION } from '../src/sim/types';

const seeds = Array.from({ length: 30 }, (_, i) => 20261101 + i);
const arms = ['none', 10, 11, 12, 13] as const;

function play(seed: number, breedWeek: typeof arms[number]) {
  const { tracking: _tracking, ...preset } = createWinterChallenge();
  let state = ensureTracking({ ...preset, seed }, 'new-run');
  for (let week = 10; week <= 13; week++) {
    assert.equal(state.week, week);
    const card = week === 10 ? null : weekEvent(state);
    if (card) {
      const choice = card.choices.find(c => !eventChoiceStatus(state, card.id, c.id).reason);
      assert.ok(choice, `No valid choice for ${seed} at week ${week}`);
      state = resolveEvent(state, card.id, choice.id);
    }
    if (week === breedWeek) state = applyAction(state, { kind: 'breed' });
    if (week < 13) state = applyAction(state, { kind: 'graze', cellId: `P${week - 9}` });
    state = endWeek(state);
  }
  const replay = replayRun(exportRun(state));
  assert.ok(replay.ended);
  assert.deepEqual(strategyActionCounts(replay), { grazes: 3, breeds: breedWeek === 'none' ? 0 : 1 });
  const common = replay.tracking!.weeks.map(w => w.decisions.filter(d => d.kind !== 'action' || d.action.kind !== 'breed'));
  const { metrics, births, economy, ecology, health, eligible } = assessRun(replay);
  const row = {
    simulation: SIM_VERSION, seed, breedWeek, ending: replay.ending, winterMission: winterMissionStatus(replay),
    goalReached: eligible, births, money: metrics.money, hayKg: metrics.hayKg, netAssets: metrics.netAssets,
    sheepUnits: metrics.sheepUnits, economy, ecology, health,
  };
  return { common, row };
}

const rows = seeds.flatMap(seed => {
  const [control, ...treatments] = arms.map(week => play(seed, week));
  for (const treatment of treatments) {
    assert.deepEqual(treatment.common, control.common, `Unmatched actions or events for ${seed}`);
  }
  return [control, ...treatments].map(r => r.row);
});
mkdirSync('reports', { recursive: true });
writeFileSync('reports/winter-timing.csv', [Object.keys(rows[0]).join(','), ...rows.map(row => Object.values(row).join(','))].join('\n') + '\n');
console.table(arms.map(breedWeek => {
  const group = rows.filter(row => row.breedWeek === breedWeek);
  const mean = (key: 'money' | 'births' | 'netAssets' | 'economy') => group.reduce((sum, row) => sum + row[key], 0) / group.length;
  return {
    breedWeek, runs: group.length, money: mean('money'), births: mean('births'), netAssets: mean('netAssets'), economy: mean('economy'),
    winter: group.filter(row => row.winterMission === 'complete').length, goal: group.filter(row => row.goalReached).length,
  };
}));
