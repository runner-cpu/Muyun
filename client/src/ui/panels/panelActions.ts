import { gameState } from '../../core/GameState';
import type { Action } from '../../sim/types';
import { saveSystem } from '../../systems/SaveSystem';
import { audio } from '../../systems/AudioManager';
import { bus } from '../../core/emitter';

export { actionStatus } from '../../sim/rules';
import { actionStatus } from '../../sim/rules';

interface Feedback { toast(text: string, tone: '' | 'good' | 'bad' | 'gold', duration?: number): void; floatFeedback?: (text: string, tone?: '' | 'good' | 'bad' | 'gold') => void; refreshModalContext?: () => void }

/** Keep the panel mounted, report the actual simulation result, then persist it. */
function sfxForAction(action: Action): Parameters<typeof audio.playSfx>[0] {
  if (action.kind === 'graze' || action.kind === 'cut-hay') return 'collect';
  if (action.kind === 'buy-hay' || action.kind === 'sell' || action.kind === 'hire') return 'bell';
  return 'confirm';
}

function labelForAction(action: Action): string {
  switch (action.kind) {
    case 'graze': return `放牧 ${action.cellId}`;
    case 'cut-hay': return `收割 ${action.cellId}`;
    case 'buy-hay': return `补草 ${action.kg} kg`;
    case 'sell': return '出售牲畜';
    case 'hire': return '雇工';
    case 'breed': return '配种';
    case 'vet': return '治疗';
    case 'tech': return '牧场服务';
  }
}

export function actFromPanel(action: Action, feedback: Feedback, refresh: () => void): boolean {
  const before = gameState.run;
  const status = actionStatus(before, action);
  if (status.reason) { audio.unlock(); audio.playSfx?.('cancel'); feedback.toast(status.reason, 'bad'); feedback.floatFeedback?.('还不能这样安排', 'bad'); return false; }
  audio.unlock();
  gameState.act(action);
  if (gameState.run === before) {
    feedback.toast('这次操作未能完成，请检查现金、行动点和牲畜状态。', 'bad');
    return false;
  }
  const result = gameState.log.at(-1);
  const tone = result?.tone === 'bad' ? 'bad' : 'good';
  audio.playSfx?.(sfxForAction(action));
  feedback.toast(result?.text ?? '经营操作已完成。', tone);
  const summary = `${labelForAction(action)} · 完成`;
  feedback.floatFeedback?.(summary, tone);
  bus.emit('ranch:feedback', { action, label: summary, tone });
  if (!saveSystem.save(gameState.toData())) feedback.toast('操作已完成，但浏览器未能保存。请检查存储权限。', 'bad', 3600);
  const focused = typeof document === 'undefined' ? null : document.activeElement as HTMLElement | null;
  const modal = focused?.closest<HTMLElement>('[role="dialog"]');
  const focusId = focused?.id;
  refresh();
  feedback.refreshModalContext?.();
  if (modal?.isConnected && focused && !focused.isConnected) {
    const next = focusId ? document.getElementById(focusId) : null;
    if (next instanceof HTMLButtonElement && !next.disabled) next.focus({ preventScroll: true });
    else modal.focus({ preventScroll: true });
  }
  return true;
}
