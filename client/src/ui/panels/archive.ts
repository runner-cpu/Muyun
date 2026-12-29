import { assessRun } from '../../sim/assessment';
import { replayRun } from '../../sim/replay';
import type { Ending, ScenarioId } from '../../sim/types';
import { BADGES, loadArchive } from '../achievements';
import { goalScore } from '../goalScore';
import { getLang } from '../i18n';
import { ui } from '../instance';
import { escapeHtml, yuan } from './shared';

const ENDING_LABELS: Record<Ending, [string, string]> = {
  bankrupt: ['资金耗尽', 'Bankrupt'],
  collapse: ['生态失衡', 'Collapse'],
  subsistence: ['维持经营', 'Subsistence'],
  'well-off': ['经营有余', 'Well-off'],
  cooperative: ['均衡经营', 'Cooperative'],
};

export function openArchivePanel(onLaunchSeed?: (scenario: ScenarioId, seed: number) => void): void {
  const en = getLang() === 'en';
  const archive = loadArchive();
  const unlocked = new Set(archive.badges);
  const endingSet = new Set(archive.endings);

  const badgesHtml = BADGES.map(b => {
    const got = unlocked.has(b.id);
    return `<article class="archive-badge ${got ? 'unlocked' : ''}"><span class="archive-badge-icon" aria-hidden="true">${b.icon}</span><div><strong>${escapeHtml(en ? b.enName : b.name)}</strong><p>${escapeHtml(en ? b.enDesc : b.desc)}</p></div><span class="status-label">${got ? (en ? 'Unlocked' : '已解锁') : (en ? 'Locked' : '未解锁')}</span></article>`;
  }).join('');

  const endingsHtml = (Object.keys(ENDING_LABELS) as Ending[]).map(key => {
    const got = endingSet.has(key);
    return `<span class="archive-ending ${got ? 'unlocked' : ''}">${got ? '✓ ' : ''}${escapeHtml(ENDING_LABELS[key][en ? 1 : 0])}</span>`;
  }).join('');

  const recordsHtml = archive.records.length
    ? `<div class="table-wrap" role="region" aria-label="${en ? 'Best records' : '历史最佳纪录'}" tabindex="0"><table class="data-table"><thead><tr><th>${en ? 'Date' : '日期'}</th><th>${en ? 'Mode' : '模式'}</th><th>Seed</th><th>${en ? 'Ending' : '结局'}</th><th>${en ? 'Score' : '均分'}</th><th>${en ? 'Cash' : '现金'}</th><th>${en ? 'Herd' : '存栏'}</th></tr></thead><tbody>${archive.records.map(r => `<tr><td>${escapeHtml(r.date)}</td><td>${r.scenario === 'winter-challenge-v1' ? (en ? 'Winter' : '越冬') : (en ? 'Year' : '四季')}</td><td>${r.seed}</td><td>${escapeHtml(ENDING_LABELS[r.ending]?.[en ? 1 : 0] ?? r.ending)}</td><td>${r.overall.toFixed(1)}${r.eligible ? ' ★' : ''}</td><td>${yuan(r.money)}</td><td>${r.aliveCount}</td></tr>`).join('')}</tbody></table></div>`
    : `<p class="empty-state">${en ? 'Complete a run to record your best highland ranch results here.' : '完成任意一局结算后，最佳纪录会自动保存在这里。'}</p>`;

  const root = ui.openModal({
    title: en ? 'Highland Archive & Replay' : '高原档案与回放对照',
    subtitle: en ? 'Badges, endings & JSON replay verification (separate from saves).' : '成就徽章、五结局图鉴、最佳纪录与好友 JSON 回放校验（独立存储，不影响存档）。',
    context: false,
    body: `
      <div class="stat-row">
        <div><b>${archive.runsCompleted}</b><span>${en ? 'Runs Finished' : '完成局数'}</span></div>
        <div><b>${archive.badges.length} / ${BADGES.length}</b><span>${en ? 'Badges' : '成就徽章'}</span></div>
        <div><b>${archive.endings.length} / 5</b><span>${en ? 'Endings' : '结局图鉴'}</span></div>
      </div>
      <section class="panel-section"><h3>${en ? 'Endings Collected' : '结局收集'}</h3><div class="archive-endings">${endingsHtml}</div></section>
      <section class="panel-section"><h3>${en ? 'Highland Badges' : '成就徽章'}</h3><div class="archive-badges">${badgesHtml}</div></section>
      <section class="panel-section"><h3>${en ? 'Best Records' : '最佳纪录榜'}</h3>${recordsHtml}</section>
      <section class="panel-section" id="archive-replay-section">
        <h3>${en ? 'Import Run JSON Replay' : '导入本局 JSON 回放 / 对照'}</h3>
        <p class="modal-note">${en ? 'Paste or load an exported run JSON to verify its replay and challenge the exact same seed.' : '粘贴或选择好友导出的局末经营 JSON，校验完整重放轨迹，并用同一组种子发起挑战。'}</p>
        <div class="replay-import-bar">
          <label class="pixel-btn tiny" for="replay-file-input">${en ? 'Choose JSON File' : '选择 JSON 文件'}</label>
          <input id="replay-file-input" type="file" accept=".json,application/json" hidden />
          <button type="button" class="pixel-btn primary tiny" id="replay-verify-btn">${en ? 'Verify & Replay' : '校验并重放'}</button>
        </div>
        <textarea id="replay-json-input" class="replay-textarea" rows="4" placeholder="${en ? 'Paste exported muyun-run-v1 JSON here...' : '在此粘贴导出的 muyun-run-v1 JSON...'}"></textarea>
        <div id="replay-import-result" aria-live="polite"></div>
      </section>
    `,
  });

  const textarea = root.querySelector<HTMLTextAreaElement>('#replay-json-input')!;
  const fileInput = root.querySelector<HTMLInputElement>('#replay-file-input')!;
  const output = root.querySelector<HTMLElement>('#replay-import-result')!;

  const runVerify = (raw: string): void => {
    if (!raw.trim()) {
      output.innerHTML = `<p class="danger-text">${en ? 'Please paste or select a JSON file first.' : '请先粘贴或选择一份经营记录 JSON。'}</p>`;
      return;
    }
    try {
      const replayed = replayRun(raw);
      const a = assessRun(replayed);
      const scenario: ScenarioId = replayed.scenario ?? 'year';
      const endingLabel = replayed.ending ? ENDING_LABELS[replayed.ending][en ? 1 : 0] : (en ? 'In progress' : '进行中');
      output.innerHTML = `<div class="replay-summary">
        <strong>${en ? 'Replay verified' : '重放校验通过'} · ${scenario === 'winter-challenge-v1' ? (en ? 'Winter Challenge' : '越冬挑战') : (en ? '13-Week Run' : '完整经营')} · seed ${replayed.seed}</strong>
        <p>${en ? 'Ending' : '结局'}：${escapeHtml(endingLabel)} · ${en ? 'Economy' : '经营'} ${goalScore('economy', a.economy, 1)} · ${en ? 'Ecology' : '生态'} ${goalScore('ecology', a.ecology, 1)} · ${en ? 'Health' : '健康'} ${goalScore('health', a.health, 1)}</p>
        <p class="modal-note">${en ? 'Cash' : '期末现金'} ${yuan(a.metrics.money)} · ${en ? 'Herd' : '存栏'} ${a.metrics.aliveCount} ${en ? 'head' : '头'} · ${en ? 'Degradation' : '退化'} ${Math.round(a.metrics.averageDegradation * 100)}%</p>
        ${onLaunchSeed ? `<button type="button" class="pixel-btn primary tiny" id="replay-challenge-same">${en ? 'Challenge Same Seed' : '用相同条件挑战此种子'}</button>` : ''}
      </div>`;
      output.querySelector('#replay-challenge-same')?.addEventListener('click', () => {
        ui.closeModal();
        onLaunchSeed?.(scenario, replayed.seed);
      });
    } catch (error) {
      output.innerHTML = `<p class="danger-text">${escapeHtml(error instanceof Error ? error.message : (en ? 'Invalid JSON file.' : '无法解析或校验该 JSON 文件。'))}</p>`;
    }
  };

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const text = await file.text();
    textarea.value = text;
    runVerify(text);
  });
  root.querySelector('#replay-verify-btn')?.addEventListener('click', () => runVerify(textarea.value));
}
