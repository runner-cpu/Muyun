import { gameState } from '../../core/GameState';
import { winterMissionStatus } from '../../sim/objectives';
import type { PolicyComparison } from '../../sim/policies';
import { startSimulationJob } from '../../systems/SimulationJob';
import type { SimulationJob } from '../../systems/SimulationJob';
import { exportRun } from '../../sim/replay';
import type { RunState, ScenarioId } from '../../sim/types';
import { saveSystem } from '../../systems/SaveSystem';
import { ui } from '../instance';
import { goalScore } from '../goalScore';
import { assessRun } from '../../sim/assessment';
import { audio } from '../../systems/AudioManager';
import { bindChallengeShare, challengeShareText } from '../challengeShare';
import { recordCompletedRun } from '../achievements';
import { seedShareUrl } from '../dailyChallenge';
import { downloadPostcardPng } from '../postcardExport';
import { openArchivePanel } from './archive';
import { openOverviewPanel } from './overview';
import { assessmentMarkup, comparisonMetricsMarkup, OBJECTIVE_STATUS, objectiveMarkup, bindHistoryTrends, weekHistoryMarkup } from './reviewView';
import { escapeHtml, yuan } from './shared';

const ENDINGS: Record<NonNullable<RunState['ending']>, [string, string]> = {
  bankrupt: ['资金耗尽', '结算后现金已耗尽。本次复盘可以帮助你比较补草、减载与持续支出的取舍。'],
  collapse: ['生态失衡', '平均草场退化达到本游戏的失衡阈值。回看轮牧和恢复记录，寻找透支发生的周次。'],
  subsistence: ['维持经营', '这次经营结束了。结合三维成果与季末使命，看看下一次可以改善哪项条件。'],
  'well-off': ['经营有余', '经营积累了成果，继续核对草场与畜群是否具备持续经营的条件。'],
  cooperative: ['均衡经营', '经营、生态、动物健康与保留存栏均达到本游戏最高成果条件。'],
};

function comparisonMarkup(state: RunState, comparison: PolicyComparison): string {
  if (!comparison.available) return `<p class="decision-notice">${escapeHtml(comparison.reason ?? '完成本局后可运行同条件对照。')}</p>`;
  return `<h3 id="comparison-title" tabindex="-1">同条件策略对照</h3>
    <p class="modal-note">同场景、同 seed ${state.seed}，第 ${comparison.fromWeek}-${comparison.toWeek} 周${comparison.provenance === 'continued' ? '续玩记录区间' : '完整记录区间'}。自动策略采用相同的可负担事件规则；搜索策略承担实际设备购置和维护费用。</p>
    <div class="decision-table-wrap" role="region" aria-label="同条件策略对照，可横向滚动" tabindex="0"><table class="data-table decision-comparison-table">
      <caption>从相同起点到局末，横向滚动可查看评分、资产与行动</caption>
      <thead><tr><th scope="col">策略</th><th scope="col">结局</th><th scope="col">越冬使命</th><th scope="col">最高成果</th>
        <th scope="col">期末现金</th><th scope="col">保留比例（羊单位）</th><th scope="col">经营分</th><th scope="col">生态分</th>
        <th scope="col">健康分</th><th scope="col">净资产</th><th scope="col">存栏</th><th scope="col">平均 BCS</th>
        <th scope="col">退化</th><th scope="col">行动数</th><th scope="col">搜索节点</th><th scope="col">重跑耗时</th></tr></thead>
      <tbody>${comparison.rows.map(row => {
        const { completed, winterMission, goalReached, retainedHalf, retainedShare } = row.outcome;
        const ending = completed ? (row.ending ? ENDINGS[row.ending][0] : '未记录') : '未完成';
        const failed = row.ending === 'bankrupt' || row.ending === 'collapse' || !completed;
        return `<tr ${row.id === 'player' ? 'class="decision-player-row"' : ''}>
          <th scope="row">${escapeHtml(row.label)}${row.failure ? `<span class="decision-comparison-failure">未完成：${escapeHtml(row.failure)}</span>` : ''}</th>
          <td class="${failed ? 'danger-text' : ''}">${ending}</td><td>${OBJECTIVE_STATUS[winterMission]}</td>
          <td>${goalReached ? '已达标' : completed ? '未达标' : '未完成'}</td><td>${completed ? yuan(row.metrics.money) : '—'}</td>
          <td class="${retainedHalf ? '' : 'danger-text'}">${(retainedShare * 100).toFixed(1)}%${retainedHalf ? '' : ' · 低于50%'}</td>
          <td>${goalScore('economy', row.assessment.economy)}</td><td>${goalScore('ecology', row.assessment.ecology)}</td><td>${goalScore('health', row.assessment.health)}</td>
          ${comparisonMetricsMarkup(row.metrics)}<td>${row.actions}</td><td>${row.expanded}</td><td>${row.id === 'player' ? '—' : `${row.elapsedMs.toFixed(1)} ms`}</td></tr>`;
      }).join('')}</tbody></table></div>
    <ul class="decision-comparison-notes">${comparison.notes.map(note => `<li>${escapeHtml(note)}</li>`).join('')}</ul>
    <p class="modal-note">最高成果需同时满足三维评分、保留至少50%起点羊单位与正现金。完成结算或未破产均不等于达标。同 seed 可复现，但不同策略会改变风险状态，动物损失可能不同。对照只报告此模拟内的结果，不证明真实牧场收益、教学效果或搜索总能胜出。</p>`;
}

function restartRun(seed: number | undefined, scenario: ScenarioId): void {
  const settings = { ...gameState.settings };
  // Replace in one storage write. A quota failure must leave the previous save intact.
  gameState.newGame(seed, scenario);
  gameState.setSettings(settings);
  const saved = saveSystem.save(gameState.toData());
  ui.closeModal(true);
  openOverviewPanel();
  if (!saved) ui.toast('新局已经开始，但浏览器未能保存。请检查存储权限。', 'bad', 4000);
}

function outcomePostcard(state: RunState): string {
  const assessment = assessRun(state);
  const ending = state.ending ?? 'subsistence';
  const title: Record<NonNullable<RunState['ending']>, string> = {
    bankrupt: '风雪前，现金先见底',
    collapse: '草场需要一季休息',
    subsistence: '牧场在风雪里守住了火种',
    'well-off': '草棚里留下了余粮',
    cooperative: '风雪过去，牛羊安稳越冬',
  };
  const copy: Record<NonNullable<RunState['ending']>, string> = {
    bankrupt: '现金的余量比想象中更早成为了这局的天气。',
    collapse: '这一局提醒你，草场也需要被照料和等待。',
    subsistence: '没有完美答案，但每一次取舍都留下了痕迹。',
    'well-off': '你把现金、草场和存栏都带到了下一季的门口。',
    cooperative: '这片高原把你的耐心、取舍和照料都记了下来。',
  };
  const scores = [['经营', assessment.economy, 40], ['生态', assessment.ecology, 60], ['健康', assessment.health, 70]] as const;
  const weeks = state.tracking?.weeks ?? [];
  const trail = weeks.map(week => ({ spring: '春', summer: '夏', autumn: '秋', winter: '冬' }[week.season])).join(' · ');
  let turningHtml = '';
  if (weeks.length && state.tracking?.baseline) {
    let prev = state.tracking.baseline;
    let best: { week: number; score: number; summary: string } | null = null;
    for (const w of weeks) {
      const cashDelta = w.metrics.money - prev.money;
      const degDelta = (w.metrics.averageDegradation - prev.averageDegradation) * 100;
      const herdDelta = w.metrics.aliveCount - prev.aliveCount;
      const impact = Math.abs(cashDelta) / 400 + Math.abs(degDelta) * 1.4 + Math.abs(herdDelta) * 2.5;
      const parts: string[] = [];
      if (Math.abs(cashDelta) >= 400) parts.push(`现金 ${cashDelta > 0 ? '+' : ''}${yuan(cashDelta)}`);
      if (Math.abs(degDelta) >= 1) parts.push(`退化 ${degDelta > 0 ? '+' : ''}${degDelta.toFixed(1)}%`);
      if (herdDelta !== 0) parts.push(`存栏 ${herdDelta > 0 ? '+' : ''}${herdDelta} 头`);
      const summary = parts.length ? parts.join('，') : '指标保持平稳';
      if (!best || impact > best.score) best = { week: w.week, score: impact, summary };
      prev = w.metrics;
    }
    if (best) {
      turningHtml = `<div class="outcome-turning-point" aria-label="关键转折周"><span>关键转折 · 第 ${best.week} 周</span><strong>${escapeHtml(best.summary)}</strong></div>`;
    }
  }
  return `<section class="outcome-postcard" aria-label="牧场明信片">
    <div class="outcome-postcard-top"><span>牧云 · ${state.scenario === 'winter-challenge-v1' ? '越冬挑战' : '四季经营'}</span><span>seed ${state.seed}</span></div>
    <h3>${title[ending]}</h3><p>${copy[ending]}</p>
    <div class="season-trail" aria-label="走过的季节">${trail || '春 · 夏 · 秋 · 冬'}</div>
    <div class="outcome-bars">${scores.map(([label, value, goal]) => `<div class="outcome-bar" style="--outcome-score:${Math.max(0, Math.min(100, value))}%"><div><span>${label}</span><b>${goalScore(label === '经营' ? 'economy' : label === '生态' ? 'ecology' : 'health', value)}</b></div><i aria-hidden="true"></i><small>目标 ${goal}</small></div>`).join('')}</div>
    ${turningHtml}
    <p class="outcome-postcard-foot">${assessment.eligible ? '最高成果已达成 · 这片牧场可以继续讲下一个故事。' : '下一次可以只改一个变量，再看看哪一周改变了结局。'}</p>
  </section>`;
}

export function openResultPanel(): void {
  let job: SimulationJob<PolicyComparison> | undefined;
  const state = gameState.toData().run;
  audio.unlock();
  audio.playSfx?.(state.ending === 'cooperative' || state.ending === 'well-off' ? 'win' : 'lose');
  const scenario = state.scenario ?? 'year';
  const challenge = scenario === 'winter-challenge-v1';
  const continuation = state.tracking?.provenance === 'continued';
  const ending = state.ending ?? 'subsistence';
  const [title, text] = ENDINGS[ending] ?? ['经营复盘', '查看本次经营的指标与选择。'];
  const logs = state.log.slice(-8);
  const archiveResult = state.ended ? recordCompletedRun(state) : null;
  const newlyUnlocked = archiveResult?.newlyUnlocked ?? [];
  const shareText = challenge && typeof window !== 'undefined' && window.location?.href ? challengeShareText(state, window.location.href) : null;
  const customSeedLink = state.ended && typeof window !== 'undefined' && window.location?.href ? seedShareUrl(window.location.href, scenario, state.seed) : null;
  const unlockedBanner = newlyUnlocked.length
    ? `<div class="archive-unlock-banner" role="status"><strong>解锁高原徽章</strong><span>${newlyUnlocked.map(b => `${b.icon} ${escapeHtml(b.name)}`).join(' · ')}</span></div>`
    : '';
  const root = ui.openModal({
    title: `${state.ended ? '结局' : '经营复盘'} · ${title}`,
    subtitle: `${challenge ? '四周越冬挑战' : '十三周完整经营'} · seed ${state.seed} · 第 ${state.week} 周`,
    closable: !state.ended,
    onClose: () => job?.cancel(),
    body: `
      <p class="decision-ending-copy">${challenge ? `<strong>越冬使命${OBJECTIVE_STATUS[winterMissionStatus(state)]}。</strong> 这项使命关注体况、存栏和现金。最高成果还要看三维评分。` : text}</p>
      ${shareText ? `<div class="challenge-share"><button class="pixel-btn" type="button" id="challenge-copy">复制战报与挑战链接</button>
        <span id="challenge-copy-status" role="status">只分享本次成绩，不含存档。</span>
        <textarea hidden readonly id="challenge-text" aria-label="可手动复制的挑战战报" rows="4"></textarea></div>` : ''}
      ${unlockedBanner}
      ${outcomePostcard(state)}
      ${state.ended ? `<div class="outcome-actions">
        <button type="button" class="pixel-btn tiny" id="result-postcard-png">保存明信片 PNG</button>
        ${customSeedLink ? '<button type="button" class="pixel-btn tiny" id="result-seed-link">复制同种子挑战链接</button>' : ''}
        <button type="button" class="pixel-btn tiny" id="result-archive">查看高原档案</button>
        <span id="result-postcard-status" class="modal-note" role="status" aria-live="polite"></span>
      </div>` : ''}
      ${assessmentMarkup(state)}
      <section class="panel-section"><h3>季末使命</h3>${objectiveMarkup(state)}</section>
      <section class="panel-section"><h3>逐周记录</h3>${weekHistoryMarkup(state)}</section>
      <section class="panel-section"><h3>同条件实验与导出</h3><p>从相同起点重跑三种策略，分别比较固定贪心、每周搜索、轮牧与繁育的结果。</p>
        <div class="decision-inline-actions"><button type="button" class="pixel-btn" id="result-compare" ${state.ended ? '' : 'disabled'}>运行同条件对照</button><button type="button" class="pixel-btn" id="result-export" ${state.ended ? '' : 'disabled'}>导出本局 JSON</button></div>
        <p id="result-export-status" class="modal-note" aria-live="polite"></p><div id="result-comparison" aria-live="polite"></div>
      </section>
      <details class="decision-method"><summary>查看最近经营日志</summary><div class="timeline">${logs.length ? logs.map(entry => `<p class="log-${entry.tone === 'bad' ? 'bad' : entry.tone === 'good' ? 'good' : 'info'}">第 ${entry.week} 周 · ${escapeHtml(entry.text)}</p>`).join('') : '<p>没有可显示的经营日志。</p>'}</div></details>
      <div class="modal-actions"><button type="button" class="pixel-btn" id="result-title">返回主菜单</button><button type="button" class="pixel-btn primary" id="result-again">${challenge ? '重新挑战相同条件' : continuation ? '用相同 seed 重开完整局' : '用相同条件再试'}</button>${challenge ? '' : '<button type="button" class="pixel-btn" id="result-new-seed">换一组条件开始完整局</button>'}</div>
      <p class="modal-note decision-restart-note">重开只替换当前${challenge ? '挑战' : '完整经营'}存档，保留另一模式的存档。${challenge ? '挑战固定从第 10 周开始，使用相同给定配置。' : continuation ? '本次为旧档续玩；重开保留 seed，从第 1 周初始配置开始，不会恢复到续玩起点。' : '相同条件会保留本局 seed；换一组条件会创建新的 seed。'}</p>`,
  });
  bindHistoryTrends(root);
  if (shareText) bindChallengeShare(root, shareText);
  root.querySelector('#result-postcard-png')?.addEventListener('click', () => {
    const status = root.querySelector<HTMLElement>('#result-postcard-status');
    const ok = downloadPostcardPng(state, typeof window !== 'undefined' ? window.location?.href : undefined);
    if (status) status.textContent = ok ? '已生成牧场明信片 PNG 并发起下载。' : '当前浏览器未能导出图片，请重试。';
  });
  root.querySelector('#result-seed-link')?.addEventListener('click', async () => {
    if (!customSeedLink) return;
    const status = root.querySelector<HTMLElement>('#result-postcard-status');
    try {
      await navigator.clipboard.writeText(customSeedLink);
      if (status) status.textContent = `已复制同种子链接：${customSeedLink}`;
    } catch {
      if (status) status.textContent = `同种子链接：${customSeedLink}`;
    }
  });
  root.querySelector('#result-archive')?.addEventListener('click', () => {
    openArchivePanel((targetScenario, targetSeed) => {
      ui.onReturnTitle?.();
      ui.onLaunchSeed?.(targetScenario, targetSeed);
    });
  });
  root.querySelector('#result-again')?.addEventListener('click', () => restartRun(state.seed, scenario));
  root.querySelector('#result-new-seed')?.addEventListener('click', () => restartRun(undefined, 'year'));
  root.querySelector('#result-title')?.addEventListener('click', () => {
    if (!saveSystem.save(gameState.toData())) ui.toast('浏览器未能保存本局，请检查存储权限。', 'bad', 4000);
    ui.closeModal(true);
    ui.onReturnTitle?.();
  });
  root.querySelector<HTMLButtonElement>('#result-compare')?.addEventListener('click', async event => {
    if (!state.ended) return;
    const button = event.currentTarget as HTMLButtonElement;
    const output = root.querySelector<HTMLElement>('#result-comparison')!;
    button.disabled = true;
    button.textContent = '正在重跑三种策略…';
    output.setAttribute('aria-busy', 'true');
    output.innerHTML = '<p class="decision-loading" role="status">正在后台从同一记录起点重跑模拟，可继续查看复盘或取消。</p><button type="button" class="pixel-btn" id="comparison-cancel">取消计算</button>';
    job = startSimulationJob('policies', state);
    output.querySelector('#comparison-cancel')?.addEventListener('click', () => job?.cancel());
    try {
      const comparison = await job.result;
      if (!root.isConnected) return;
      output.innerHTML = comparisonMarkup(state, comparison);
      output.querySelector<HTMLElement>('#comparison-title')?.focus({ preventScroll: true });
      button.textContent = '对照已完成';
    } catch (error) {
      if (!root.isConnected) return;
      output.innerHTML = `<p class="modal-note" role="status">${escapeHtml(error instanceof Error ? error.message : '本次对照未完成。')} 实际经营记录仍可导出。</p>`;
      button.disabled = false;
      button.textContent = '重新运行对照';
    } finally {
      output.setAttribute('aria-busy', 'false');
    }
  });
  root.querySelector('#result-export')?.addEventListener('click', () => {
    if (!state.ended) return;
    const status = root.querySelector<HTMLElement>('#result-export-status')!;
    try {
      const blob = new Blob([exportRun(state)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `muyun-${scenario}-${state.seed}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = '已发起 JSON 下载，包含场景、记录起点、行动轨迹、逐周指标与公式版本。';
    } catch {
      status.textContent = '浏览器未能生成下载文件，请重试或检查下载权限。';
    }
  });
}
