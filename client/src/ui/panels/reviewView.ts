import { assessRun, GOAL } from '../../sim/assessment';
import { animalPrice } from '../../sim/economy';
import { goalScore } from '../goalScore';
import { findCard } from '../../sim/events';
import { seasonObjectives } from '../../sim/objectives';
import { pastureUse } from '../../sim/rules';
import type { Action, Decision, RunMetrics, RunState, RunTracking, Season } from '../../sim/types';
import { escapeHtml, percent, yuan } from './shared';
import { INCOMPLETE_WEEK_ATTRIBUTION, recordedWeekAttributions } from '../attribution';

const SEASONS: Record<Season, string> = { spring: '春季', summer: '夏季', autumn: '秋季', winter: '冬季' };
export const OBJECTIVE_STATUS = { active: '进行中', complete: '已达成', missed: '未达成', unrecorded: '未记录' };
export const formatKg = (value: number): string => `${Math.round(value).toLocaleString('zh-CN')} kg`;

export function actionDescription(state: RunState, action: Action): string {
  switch (action.kind) {
    case 'graze': return `${action.cellId} 区放牧`;
    case 'cut-hay': return `${action.cellId} 区收割干草`;
    case 'buy-hay': return `购买 ${formatKg(action.kg)} 干草`;
    case 'vet': return '请兽医治疗患病个体';
    case 'breed': return '安排符合条件的母畜配种';
    case 'hire': return '雇用一名帮工';
    case 'tech': return action.tech === 'scan' ? '开通草场监测' : action.tech === 'vaccine' ? '全群免疫' : '为牲畜佩戴项圈';
    case 'sell': {
      const tags = action.animalIds.map(id => state.animals.find(animal => animal.id === id)?.tag ?? id);
      return `出售 ${tags.length} 头：${tags.join('、')}`;
    }
  }
}

export function objectiveMarkup(state: RunState, currentOnly = false): string {
  const objectives = seasonObjectives(state).filter(objective => !currentOnly || objective.season === state.season);
  return `<div class="decision-objectives">${objectives.length ? objectives.map(objective => `
    <article class="decision-objective" data-status="${objective.status}">
      <div class="decision-section-title"><h3>${escapeHtml(SEASONS[objective.season])}使命 · ${escapeHtml(objective.title.replace(/^[春夏秋冬]季\s*·\s*/, ''))}</h3><span class="status-label">${OBJECTIVE_STATUS[objective.status]}</span></div>
      <p>${escapeHtml(objective.description)}</p>
      <dl class="decision-facts"><div><dt>当前记录</dt><dd>${escapeHtml(objective.current)}</dd></div><div><dt>达成条件</dt><dd>${escapeHtml(objective.target)}</dd></div></dl>
    </article>`).join('') : '<p class="empty-state">这个场景没有当前季节的使命记录。</p>'}</div>`;
}

export function baselineDescription(state: RunState): string {
  if (!state.tracking) return '当前没有可靠的开局基准；这里只展示原始状态，不补造历史增长。';
  const start = state.tracking.origin.week;
  return state.tracking.provenance === 'continued'
    ? `评价基准为第 ${start} 周的本次续玩起点；之前的经营与损失未记录。`
    : `评价基准为${state.scenario === 'winter-challenge-v1' ? '第 10 周挑战给定配置' : '第 1 周开局配置'}，畜群与干草按固定冬季价格估值。`;
}

/** Decompose the recorded net asset delta using the same fixed valuation as the score. */
function assetChanges(state: RunState, start: RunMetrics, end: RunMetrics): string {
  // Newborns are appended at final settlement. Existing animals remain in the ledger after exit.
  const born = state.ended ? state.animals.slice(start.population).filter(a => a.alive && a.ageWeeks === 0) : [];
  const bornValue = born.reduce((sum, a) => sum + animalPrice(a, 'winter'), 0);
  const delta = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${yuan(Math.abs(value))}`;
  const cash = end.money - start.money;
  const herd = end.herdValue - start.herdValue;
  const total = end.netAssets - start.netAssets;
  return `<details class="panel-disclosure" id="result-asset-changes">
    <summary>净资产变化 ${delta(total)}，查看构成</summary>
    <dl class="asset-changes">
      <div><dt>现金变化</dt><dd>${delta(cash)}</dd></div>
      <div><dt>畜群估值变化</dt><dd>${delta(herd)}</dd></div>
      <div><dt>库存干草估值变化</dt><dd>${delta(total - cash - herd)}</dd></div>
    </dl>
    ${born.length ? `<p class="modal-note">其中本局出生的 ${born.length} 头幼畜计入畜群估值 ${yuan(bornValue)}，现金不变。</p>` : ''}
    <p class="modal-note">相对记录起点，畜群和存草按冬季价格估值。买草会减少现金并增加库存，出生的幼畜也会计入畜群估值。只有现金能直接支付周费。</p>
  </details>`;
}

export function assessmentMarkup(state: RunState): string {
  const assessment = assessRun(state);
  const metrics = assessment.metrics;
  const baseline = state.tracking ? assessment.baseline : null;
  const economyScore = baseline ? goalScore('economy', assessment.economy) : '未记录';
  const growth = baseline && baseline.netAssets > 0 ? (metrics.netAssets / baseline.netAssets - 1) * 100 : null;
  const unmet = [
    assessment.economy < GOAL.economy && `经营 ≥${GOAL.economy}`,
    assessment.ecology < GOAL.ecology && `生态 ≥${GOAL.ecology}`,
    assessment.health < GOAL.health && `健康 ≥${GOAL.health}`,
    assessment.retainedShare < GOAL.retainedShare && '保留至少一半起点羊单位',
    metrics.money <= 0 && '现金大于零',
  ].filter(Boolean);
  const goal = assessment.eligible ? '已满足最高成果的持续经营条件。'
    : `最高成果尚未满足的条件为${unmet.join('、')}。`;
  const suggestExperiment = state.ended && state.scenario === 'winter-challenge-v1'
    && state.tracking?.provenance === 'new-run' && state.tracking.weeks.length === 4
    && assessment.economy < GOAL.economy && !state.tracking.weeks.some(week =>
      week.decisions?.some(d => d.kind === 'action' && d.action.kind === 'breed'));
  const dimensions = [
    ['经营', economyScore, `净资产 ${yuan(metrics.netAssets)}`, growth === null ? '缺少可靠增长基准' : `相对记录起点 ${growth >= 0 ? '+' : ''}${growth.toFixed(1)}%`],
    ['生态', baseline ? goalScore('ecology', assessment.ecology) : '未记录', `草场退化 ${percent(metrics.averageDegradation)}`, `现存草量 ${formatKg(metrics.grassKg)}`],
    ['动物健康', baseline ? goalScore('health', assessment.health) : '未记录', `平均 BCS ${metrics.averageBcs.toFixed(2)}`, `健康 ${metrics.healthyCount} / 存栏 ${metrics.aliveCount} 头`],
  ];
  return `<div class="decision-table-wrap" role="region" aria-label="三维经营成果" tabindex="0"><table class="data-table decision-score-table">
    <caption>三维成果 · 游戏设计评分（0-100）</caption><thead><tr><th scope="col">评价维度</th><th scope="col">评分</th><th scope="col">原始指标</th><th scope="col">依据</th></tr></thead>
    <tbody>${dimensions.map(([label, score, metric, detail]) => `<tr><th scope="row">${label}</th><td class="decision-score">${score}</td><td>${metric}</td><td>${detail}</td></tr>`).join('')}</tbody></table></div>
    <p class="decision-outcome">${baseline ? `综合成果 <strong>${assessment.overall.toFixed(0)} / 100</strong>。` : ''}${baseline ? goal : '缺少起点记录，无法判断最高成果。'}</p>
    ${suggestExperiment ? '<p class="modal-note">再试一局时，试着只改一次配种安排。保持放牧和事件选择不变，比较第 13 周的现金、出生数和畜群估值。</p>' : ''}
    ${baseline ? assetChanges(state, baseline, metrics) : ''}
    <dl class="overview-ledger decision-result-ledger">
      <div><dt>现金</dt><dd>${yuan(metrics.money)}</dd></div><div><dt>干草库存</dt><dd>${formatKg(metrics.hayKg)}</dd></div>
      <div><dt>存栏羊单位</dt><dd>${metrics.sheepUnits.toFixed(1)}</dd></div><div><dt>畜群估值</dt><dd>${yuan(metrics.herdValue)}</dd></div>
      <div><dt>记录内已知死亡</dt><dd>${baseline ? `${assessment.knownDeaths} 头` : '未记录'}</dd></div><div><dt>记录内出生</dt><dd>${baseline ? `${assessment.births} 头` : '未记录'}</dd></div>
    </dl><p class="modal-note">${escapeHtml(baselineDescription(state))} 评分及使命阈值用于本游戏，不是农牧行业标准。</p>`;
}

function decisionDescription(state: RunState, decision: Decision): string {
  if (decision.kind === 'action') return actionDescription(state, decision.action);
  const card = findCard(decision.cardId);
  const choice = card?.choices.find(item => item.id === decision.choiceId);
  return `事件：${card?.title ?? decision.cardId} · ${choice?.label ?? decision.choiceId}`;
}

/** Read the actual current-week ledger; visiting a panel never completes a task. */
export function currentWeekMarkup(state: RunState): string {
  const pending = state.tracking?.pending ?? [];
  const actions = pending.filter(item => item.kind === 'action');
  const resting = state.pasture.filter(cell => pastureUse(state, cell) === 'resting').map(cell => cell.id);
  return `<details class="panel-disclosure" id="overview-current-actions"><summary>本周已记录 ${actions.length} 次经营 · 剩余 ${state.actionsLeft} 行动</summary>
    ${pending.length ? `<ol class="decision-record-actions">${pending.map(item => `<li>${escapeHtml(decisionDescription(state, item))}</li>`).join('')}</ol>` : '<p>当前记录区间内，本周还没有执行经营行动。查看面板或运行试算都不算实际行动。</p>'}
    <p>${resting.length ? `${escapeHtml(resting.join('、'))} 尚未利用；本周继续不放牧、不割草，就会在结算时休牧恢复。` : '四块草场本周都已利用，下周才能再次安排。'}</p>
    <p class="modal-note">${state.tracking?.provenance === 'continued' ? '从本次续玩记录起点显示，不补造此前选择。' : ''}不用花完行动点；先核对缺草、患病和现金，再决定是否结算。剩余行动点不会结转。</p>
  </details>`;
}

export function weekHistoryMarkup(state: RunState): string {
  const weeks = Array.isArray(state.tracking?.weeks) ? state.tracking.weeks : [];
  if (!weeks.length) return '<p class="empty-state">尚无已结算周记录。旧档未记录的周次不会补造。</p>';
  const attributions = recordedWeekAttributions(state);
  const cells = (metrics: RunMetrics): string => `<td>${yuan(metrics.money)}</td><td>${formatKg(metrics.hayKg)}</td><td>${yuan(metrics.netAssets)}</td><td>${metrics.aliveCount}</td><td>${metrics.averageBcs.toFixed(2)}</td><td>${formatKg(metrics.grassKg)}</td><td>${percent(metrics.averageDegradation)}</td>`;
  return `${trendMarkup(state.tracking!)}<p class="modal-note">横向滚动表格，展开「本周选择」查看当周行动和事件。</p>
    <div class="decision-table-wrap" role="region" aria-label="逐周经营记录，可横向滚动" tabindex="0"><table class="data-table decision-history-table">
    <caption>第 ${weeks[0].week}–${weeks.at(-1)!.week} 周已结算轨迹</caption>
    <thead><tr><th scope="col">周次</th><th scope="col">现金</th><th scope="col">干草</th><th scope="col">净资产</th><th scope="col">存栏</th><th scope="col">BCS</th><th scope="col">草量</th><th scope="col">退化</th><th scope="col">本周选择</th></tr></thead>
    <tbody>${weeks.map(week => {
      const recorded = Array.isArray(week.decisions);
      const decisions = recorded ? week.decisions : [];
      const summary = !recorded ? '选择未完整记录' : decisions.length ? `${decisions.length} 项选择` : '休整，无已记录选择';
      const attribution = attributions.get(week.week) ?? [INCOMPLETE_WEEK_ATTRIBUTION];
      return `<tr><th scope="row">${week.week} · ${SEASONS[week.season]}</th>${cells(week.metrics)}<td><details><summary>${summary}</summary>
        <p class="modal-note week-attribution" data-attribution-week="${week.week}">${attribution.map(escapeHtml).join(' ')}</p>
        ${decisions.length ? `<ol class="decision-record-actions">${decisions.map(decision => `<li>${escapeHtml(decisionDescription(state, decision))}</li>`).join('')}</ol>` : ''}
      </details></td></tr>`;
    }).join('')}</tbody></table></div>`;
}

export function comparisonMetricsMarkup(metrics: RunMetrics): string {
  return `<td>${yuan(metrics.netAssets)}</td><td>${metrics.aliveCount}</td><td>${metrics.averageBcs.toFixed(2)}</td><td>${percent(metrics.averageDegradation)}</td>`;
}

const TREND_FIELDS = [
  { key: 'money', label: '现金', format: yuan },
  { key: 'grassKg', label: '草场现存草量', format: formatKg },
  { key: 'aliveCount', label: '存栏', format: (value: number) => `${value} 头` },
] as const;

/** Independent scales, and only adjacent settlements from a known starting point. */
function trendMarkup({ baseline, weeks, provenance }: RunTracking): string {
  if (!baseline || weeks.some((week, i) => week.week !== baseline.week + i)) return '';
  const startLabel = provenance === 'continued' ? '续玩起点' : '开局';
  const labels = [startLabel, ...weeks.map(w => `第 ${w.week} 周末`)];
  const samples = [baseline, ...weeks.map(w => w.metrics)];
  if (samples.some(m => TREND_FIELDS.some(({ key }) => !Number.isFinite(m[key])))) return '';
  const rows = TREND_FIELDS.map(({ key, label, format }) => {
    const values = samples.map(m => Math.round(m[key]));
    const min = Math.min(...values);
    const span = Math.max(...values) - min;
    let peak = 0;
    let index = 0;
    const points = values.map((value, i) => {
      const diff = i ? value - values[i - 1] : 0;
      if (Math.abs(diff) > Math.abs(peak)) { peak = diff; index = i; }
      const y = span ? 35 - (value - min) / span * 30 : 20;
      return `${(i / weeks.length * 240).toFixed(1)},${y.toFixed(1)}`;
    });
    const change = peak ? `第 ${weeks[index - 1].week} 周${peak > 0 ? '增加' : '减少'} ${format(Math.abs(peak))}` : '各周持平';
    return `<div class="trend-row"><div><strong>${label}</strong><small>${startLabel} ${format(values[0])}</small></div>
      <div class="trend-line" aria-hidden="true"><svg viewBox="0 0 240 40" preserveAspectRatio="none"><polyline points="${points.join(' ')}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg></div>
      <div><strong data-sample="${key}">${format(values.at(-1)!)}</strong><small>${change}</small></div></div>`;
  });
  return `<div class="history-trends">
    <div class="trend-controls"><label>查看时点 <select>${labels.map((label, i) => `<option ${TREND_FIELDS.map(({key, format}) => `data-${key.toLowerCase()}="${format(samples[i][key])}"`).join(' ')} ${i === weeks.length ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    <span>各行独立刻度，标注单周最大变化</span></div>
    <div aria-live="polite" aria-atomic="true">${rows.join('')}</div></div>`;
}

export function bindHistoryTrends(root: HTMLElement): void {
  const trends = root.querySelector<HTMLElement>('.history-trends');
  if (!trends) return;
  trends.addEventListener('change', event => {
    const select = event.target as HTMLSelectElement;
    const sample = select.selectedOptions[0];
    trends.style.setProperty('--trend-position', `${100 * select.selectedIndex / (select.options.length - 1)}%`);
    for (const { key } of TREND_FIELDS) {
      trends.querySelector(`[data-sample="${key}"]`)!.textContent = sample.getAttribute(`data-${key.toLowerCase()}`);
    }
  });
}
