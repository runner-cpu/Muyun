// Check fresh local runs against the published snapshot without editing it.
// Run after test:browser, sim:strategies and sim:winter-timing from client/.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const evidence = '../docs/evidence';
const read = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
const json = file => JSON.parse(read(file));
const snapshot = json(`${evidence}/2026-12-13-strategies.json`);

// Both stored tables contain only unquoted numbers, booleans and enum names.
function table(file) {
  const text = read(file).trimEnd();
  assert.ok(!text.includes('"'), `Unexpected quoted field in ${file}`);
  const [header, ...lines] = text.split(/\r?\n/);
  const keys = header.split(',');
  assert.equal(new Set(keys).size, keys.length, `Duplicate column in ${file}`);
  return lines.map((line, index) => {
    const values = line.split(',');
    assert.equal(values.length, keys.length, `${file}, row ${index + 2}`);
    return Object.fromEntries(keys.map((k, i) => [k, values[i]]));
  });
}

function compareRows(actual, expected, label) {
  assert.equal(actual.length, expected.length, `${label} row count`);
  expected.forEach((row, i) => {
    const id = `${row.scenario ?? label} ${row.seed} ${row.policy ?? row.breedWeek}`;
    assert.deepEqual(Object.keys(actual[i]).sort(), Object.keys(row).sort(), `${id} columns`);
    for (const [field, value] of Object.entries(row)) {
      assert.equal(String(actual[i][field] ?? ''), value, `${id} ${field}`);
    }
  });
}

const actualRuns = [];
const summaries = [];
const reports = { year: 'strategy-benchmark-v3', 'winter-challenge-v1': 'strategy-benchmark-challenge-v3' };
assert.deepEqual(Object.keys(snapshot.scenarios).sort(), Object.keys(reports).sort(), 'benchmark scenarios');
for (const [scenario, name] of Object.entries(reports)) {
  const report = json(`reports/${name}.json`);
  const { rows } = report;
  const reference = snapshot.scenarios[scenario];
  assert.equal(report.scenario, scenario);
  assert.equal(reference.scenario, scenario);
  assert.equal(report.schema, snapshot.schema);
  assert.equal(report.simulationVersion, snapshot.versions.simulation);
  assert.equal(report.plannerVersion, snapshot.versions.planner);
  assert.equal(report.assessmentFormulaVersion, snapshot.versions.assessment);
  for (const field of ['seeds', 'policies', 'beamWidth', 'maxDepth', 'maxCandidatesPerNode', 'maxExpandedPerProfile', 'rotationMinRest']) {
    assert.deepEqual(report[field], reference[field], `${scenario} ${field}`);
    const methodKey = field === 'rotationMinRest' ? 'rotationMinRestWeeks' : field;
    assert.deepEqual(report[field], snapshot.method[methodKey], `method ${methodKey}`);
  }
  assert.equal(rows.length, reference.runs);
  assert.equal(rows.length, report.policies.length * report.seeds.length, `${scenario} benchmark coverage`);
  for (const { elapsedMs, searchMs, notes, ...row } of rows) actualRuns.push({ scenario, ...row });
  const summary = report.summary.map(({ elapsedMs, searchMs, ...base }) => {
    const group = rows.filter(row => row.policy === base.policy);
    const total = field => group.reduce((sum, row) => sum + row[field], 0);
    return { ...base, grazesTotal: total('grazes'), breedsTotal: total('breeds'), birthsTotal: total('births') };
  });
  summaries.push({ scenario, rows, summary, reference });
  assert.deepEqual(report.failures.map(({ seed, policy, ending, failure }) => ({ seed, policy, ending, failure })),
    reference.failureRows, `${scenario} failures`);
}
compareRows(actualRuns, table(`${evidence}/${snapshot.rowsFile}`), 'benchmark');
for (const { scenario, rows, summary, reference } of summaries) {
  assert.deepEqual(summary, reference.summary, `${scenario} policy summary`);
  // Rebuild the published lists independently. Totals alone cannot identify a swapped seed.
  for (const policy of reference.policies) {
    const group = rows.filter(row => row.policy === policy);
    const id = `${scenario} ${policy}`;
    const seeds = predicate => group.filter(predicate).map(row => row.seed);
    assert.deepEqual(group.map(row => row.seed), reference.seeds, `${id} coverage`);
    assert.deepEqual(seeds(row => row.winterMission === 'complete'), reference.missionSeeds[policy], `${id} missionSeeds`);
    assert.deepEqual(seeds(row => row.goalReached), reference.goalSeeds[policy], `${id} goalSeeds`);
    assert.deepEqual(seeds(row => row.retainedHalf), reference.retentionMetSeeds[policy], `${id} retentionMetSeeds`);
    const counts = {};
    for (const { ending } of group) counts[ending] = (counts[ending] ?? 0) + 1;
    assert.deepEqual(counts, reference.outcomeCounts[policy], `${id} outcomeCounts`);
  }
}
const fixedFields = ['seed', 'policy', 'ending', 'economy', 'ecology', 'health', 'overall', 'netAssets', 'money',
  'aliveCount', 'sheepUnits', 'averageBcs', 'winterMission', 'goalReached', 'eligible', 'retainedShare', 'failed'];
const fixed = actualRuns.filter(row => row.scenario === 'winter-challenge-v1' && row.seed === snapshot.fixedDefaultChallengeSeed);
assert.deepEqual(fixed.map(row => Object.fromEntries(fixedFields.map(key => [key, row[key]]))),
  snapshot.fixedDefaultChallenge, 'fixedDefaultChallenge results');
console.log(`PASS ${actualRuns.length} strategy runs, versions, summaries and failures`);

const timing = table('reports/winter-timing.csv');
compareRows(timing, table(`${evidence}/${snapshot.sensitivityStudy.file}`), 'winter-timing');
const controls = new Map(timing.filter(row => row.breedWeek === 'none').map(row => [row.seed, row]));
const arms = snapshot.sensitivityStudy.results;
assert.deepEqual(arms.map(arm => arm.breedWeek), ['none', '10', '11', '12', '13'], 'winter-timing arms');
assert.equal(timing.length, arms.length * controls.size, 'winter-timing coverage');
for (const row of timing) {
  assert.equal(row.simulation, snapshot.versions.simulation, 'winter-timing simulation');
  assert.ok(!snapshot.method.seeds.includes(Number(row.seed)), `Reused benchmark seed ${row.seed}`);
  const control = controls.get(row.seed);
  assert.ok(control, `Missing winter-timing control for ${row.seed}`);
  for (const field of ['money', 'hayKg', 'ecology']) {
    assert.equal(row[field], control[field], `winter-timing ${row.seed} ${row.breedWeek} ${field} vs control`);
  }
}
for (const arm of arms) {
  const group = timing.filter(row => row.breedWeek === arm.breedWeek);
  assert.deepEqual(group.map(row => row.seed), [...controls.keys()], `winter-timing ${arm.breedWeek} seed pairs`);
  const mean = key => group.reduce((sum, row) => sum + Number(row[key]), 0) / group.length;
  const deltas = group.map(row => Number(row.netAssets) - Number(controls.get(row.seed).netAssets)).sort((a, b) => a - b);
  const mid = Math.floor(deltas.length / 2);
  // Per-run fields above are exact. Summation order can affect the last bit of a cross-tool mean.
  const { economyMean, ...expected } = arm;
  assert.ok(Math.abs(mean('economy') - economyMean) < 1e-12, `winter-timing ${arm.breedWeek} economyMean`);
  assert.deepEqual({
    breedWeek: arm.breedWeek, runs: group.length, goalReached: group.filter(row => row.goalReached === 'true').length,
    winterMission: group.filter(row => row.winterMission === 'complete').length,
    medianAssetDeltaVsControl: (deltas[mid] + deltas[Math.floor((deltas.length - 1) / 2)]) / 2,
    moneyMean: mean('money'), netAssetsMean: mean('netAssets'), birthsMean: mean('births'),
  }, expected, `winter-timing summary ${arm.breedWeek}`);
}
console.log(`PASS ${timing.length} timing runs, matched controls and summaries`);

const pair = snapshot.pairedExample;
assert.deepEqual(pair.files, ['winter-breed.json', 'winter-control.json'], 'paired example files');
assert.equal(pair.seed, snapshot.fixedDefaultChallengeSeed, 'paired example seed');
const [trial, control] = pair.files.map(file => {
  const run = json(`reports/browser/${file}`);
  assert.deepEqual(run, json(`${evidence}/${file}`), `${file} browser download`);
  assert.equal(run.seed, pair.seed, `${file} seed`);
  assert.equal(run.simulationVersion, snapshot.versions.simulation, `${file} simulation`);
  assert.equal(run.assessmentFormulaVersion, snapshot.versions.assessment, `${file} assessment`);
  return run.result;
});
assert.equal(trial.metrics.money - control.metrics.money, pair.cashDelta, 'paired example cashDelta');
assert.equal(trial.metrics.netAssets - control.metrics.netAssets, pair.netAssetDelta, 'paired example netAssetDelta');
assert.equal(trial.assessment.births - control.assessment.births, pair.birthsDelta, 'paired example birthsDelta');
console.log(`PASS ${pair.files.length} complete browser downloads and paired differences`);
