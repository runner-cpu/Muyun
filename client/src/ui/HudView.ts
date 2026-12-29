import { gameState } from '../core/GameState';
import { audio } from '../systems/AudioManager';
import { seasonLabel, weekLabel } from '../systems/Calendar';
import { ranchSnapshot, weeklyAlert } from './ranchView';
import { actionLimit } from '../sim/rules';
import { seasonObjectives } from '../sim/objectives';

export function setText(id: string, text: string): void {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

export function renderHud(): void {
  const snapshot = ranchSnapshot(gameState.run);
  const number = (n: number): string => Math.ceil(n).toLocaleString('zh-CN');
  setText('hud-week', weekLabel(gameState.week));
  setText('hud-week-compact', weekLabel(gameState.week));
  setText('hud-quick-week', weekLabel(gameState.week));
  setText('hud-season', seasonLabel(gameState.season));
  setText('hud-quick-season', seasonLabel(gameState.season));
  setText('hud-weather', snapshot.weatherLabel);
  setText('hud-quick-weather', snapshot.weatherLabel);
  setText('hud-money', number(gameState.money));
  setText('hud-quick-money', number(gameState.money));
  setText('hud-hay', number(gameState.hayKg));
  setText('hud-quick-hay', number(gameState.hayKg));
  setText('hud-quick-feed', snapshot.feedGapKg > 0 ? `${number(snapshot.feedGapKg)} kg` : '已齐');
  setText('hud-quick-herd', String(snapshot.aliveCount));
  setText('hud-reputation', String(gameState.reputation));
  setText('hud-actions', String(gameState.actionsLeft));
  setText('hud-action-limit', String(actionLimit(gameState.run)));
  setText('hud-actions-compact', `行动 ${gameState.actionsLeft}/${actionLimit(gameState.run)}`);
  const limit = actionLimit(gameState.run);
  setText('hud-quick-actions', `${gameState.actionsLeft}/${limit}`);
  const pips = document.getElementById('hud-quick-pips');
  if (pips) pips.innerHTML = Array.from({ length: limit }, (_, i) => `<i class="${i < gameState.actionsLeft ? 'on' : ''}"></i>`).join('');
  const sickBadge = document.getElementById('hud-quick-sick');
  if (sickBadge) {
    sickBadge.classList.toggle('hidden', snapshot.sickCount === 0);
    sickBadge.textContent = snapshot.sickCount > 0 ? `${snapshot.sickCount}病` : '';
  }
  const objective = seasonObjectives(gameState.run).find(item => item.season === gameState.season);
  setText('hud-objective', objective ? `${objective.title} · ${objective.current}` : '先安排放牧，再补足饲草。');
  setText('hud-herd', String(snapshot.aliveCount));
  setText('hint-text', snapshot.hint);
  setText('hud-feed-need', number(snapshot.feedRequiredHayKg));
  setText('hud-feed-status', snapshot.feedGapKg > 0 ? `库存还缺 ${number(snapshot.feedGapKg)} kg` : `喂养后预计剩余 ${number(snapshot.hayAfterFeedingKg)} kg`);
  document.getElementById('hud-feed-status')?.classList.toggle('bad', snapshot.feedGapKg > 0);
  document.getElementById('hud-quick-bar')?.classList.toggle('is-alert', snapshot.feedGapKg > 0 || snapshot.cashAtRisk || snapshot.sickCount > 0);
  const alert = weeklyAlert(gameState.run);
  setText('hud-alert-compact', gameState.ended ? '已结束' : !snapshot.aliveCount ? '暂无存栏' : snapshot.feedGapKg > 0
    ? `缺草 ${number(snapshot.feedGapKg)} kg` : snapshot.cashAtRisk ? '现金将耗尽'
    : snapshot.sickCount > 0 ? `${snapshot.sickCount} 头患病` : '草料已齐');
  const note = document.getElementById('hud-note');
  if (note) { note.dataset.tone = alert.tone; note.title = alert.text; }
  const track = document.getElementById('week-track');
  const startWeek = gameState.run.scenario === 'winter-challenge-v1' ? 10 : 1;
  if (track) track.innerHTML = Array.from({ length: 14 - startWeek }, (_, i) => { const week = i + startWeek; return `<i class="${week < gameState.week || gameState.ended ? 'passed' : week === gameState.week ? 'current' : ''}"></i>`; }).join('');
  setText('btn-end-week', gameState.ended ? '查看结算' : '结束本周');
  setText('btn-quick-end-week', gameState.ended ? '查看结算' : '结束本周');
  audio.setSeason(gameState.season);
}
