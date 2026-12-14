import { goalScore } from './goalScore';
import { assessRun } from '../sim/assessment';
import { winterMissionStatus } from '../sim/objectives';
import { sameJson } from '../sim/replay';
import { SIM_VERSION } from '../sim/types';
import { createWinterChallenge, WINTER_CHALLENGE_SEED } from '../sim/scenarios';
import type { RunState } from '../sim/types';

/** Only a complete, fixed challenge is comparable via the public winter link. */
export function challengeShareText(state: RunState, page: string): string | null {
  const tracking = state.tracking;
  if (!state.ended || state.scenario !== 'winter-challenge-v1' || state.seed !== WINTER_CHALLENGE_SEED
    || tracking?.provenance !== 'new-run' || tracking.version !== SIM_VERSION || tracking.weeks.length !== 4
    || tracking.weeks.some((record, index) => record.week !== 10 + index)) return null;
  const preset = createWinterChallenge().tracking!;
  if (!sameJson(tracking.origin, preset.origin) || !sameJson(tracking.baseline, preset.baseline)) return null;
  const mission = winterMissionStatus(state) === 'complete' ? '已达成' : '未达成';
  const link = new URL(page);
  if (!['http:', 'https:'].includes(link.protocol)) return null;
  const { economy, ecology, health, metrics } = assessRun(state);
  return `我在《牧云》完成了四周越冬挑战，留下 ${metrics.aliveCount} 头牲畜，越冬使命${mission}。\n`
    + `经营 ${goalScore('economy', economy, 1)} 分，生态 ${goalScore('ecology', ecology, 1)} 分，动物健康 ${goalScore('health', health, 1)} 分。\n`
    + `用同一座牧场试试看 ${link.origin}${link.pathname}#winter`;
}

export function bindChallengeShare(root: HTMLElement, text: string): void {
  const button = root.querySelector<HTMLButtonElement>('#challenge-copy')!;
  const status = root.querySelector<HTMLElement>('#challenge-copy-status')!;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = '已复制成绩和挑战链接，不含存档。';
    } catch {
      if (!root.isConnected) return;
      const fallback = root.querySelector<HTMLTextAreaElement>('#challenge-text')!;
      fallback.value = text;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      status.textContent = '浏览器未允许自动复制，请手动复制下方文字。';
    }
  });
}
