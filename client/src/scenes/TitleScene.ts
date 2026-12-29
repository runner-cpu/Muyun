import Phaser from 'phaser';
import { gameState } from '../core/GameState';
import { saveSystem } from '../systems/SaveSystem';
import { audio } from '../systems/AudioManager';
import { ui } from '../ui/instance';
import { launchTutorial } from '../ui/tutorialEntry';
import { WINTER_TARGET } from '../sim/objectives';
import { weekLabel } from '../systems/Calendar';
import type { RunState, ScenarioId } from '../sim/types';
import { dailyDateLabel, dailySeedForDate, parseChallengeQuery } from '../ui/dailyChallenge';
import type { LaunchChallenge } from '../ui/dailyChallenge';

function showProgress(buttonId: string, run: RunState | undefined, name: string): void {
  const button = document.getElementById(buttonId) as HTMLButtonElement | null;
  if (!button) return;
  button.hidden = button.disabled = !run;
  if (run) button.textContent = run.ended ? `查看${name}结局` : `继续${name} · ${weekLabel(run.week)}`;
}

// Only react on the title screen. A shared link must never start or replace a save.
function openTitleLink(onSeedChallenge?: (challenge: LaunchChallenge) => void): void {
  if (typeof window === 'undefined' || !window.location) return;
  const { hash, pathname, search } = window.location;
  if (hash === '#tutorial' || hash === '#winter') {
    window.history.replaceState(window.history.state, '', pathname + search);
    const button = document.getElementById(hash === '#winter' ? 'btn-winter' : 'btn-tutorial');
    button?.focus({ preventScroll: true });
    button?.click();
    return;
  }
  const challenge = parseChallengeQuery(search, hash);
  if (challenge) {
    const cleanParams = new URLSearchParams(search);
    cleanParams.delete('seed');
    cleanParams.delete('mode');
    const rest = cleanParams.toString();
    const nextUrl = `${pathname}${rest ? `?${rest}` : ''}`;
    window.history.replaceState(window.history.state, '', nextUrl);
    onSeedChallenge?.(challenge);
  }
}

export class TitleScene extends Phaser.Scene {
  constructor() { super('TitleScene'); }

  create(): void {
    // The full-screen DOM menu already owns the artwork. Don't load and render it again in Phaser.
    saveSystem.setMode('year');
    const save = saveSystem.load('year');
    if (save) gameState.setSettings(save.settings);
    ui.showTitle(Boolean(save));
    const winter = saveSystem.load('winter-challenge-v1');
    showProgress('btn-continue', save?.run, '经营');
    showProgress('btn-continue-winter', winter?.run, '挑战');
    const status = document.getElementById('save-status');
    if (status) status.textContent = save || winter ? '进度保存在当前浏览器，两种模式分别存档。' : '第一次来？先试试教学周，不会写入经营存档。';
    const unreadable = [!save && saveSystem.exists('year') ? '完整经营' : '', !winter && saveSystem.exists('winter-challenge-v1') ? '越冬挑战' : ''].filter(Boolean);
    if (unreadable.length && status) {
      status.classList.add('save-warning');
      status.textContent = `${unreadable.join('、')}存档无法读取，原始数据仍保留。请勿直接重开覆盖，可先保留浏览器数据再排查。`;
    }
    audio.setSettings(gameState.settings);
    ui.onTutorial = launchTutorial;

    ui.onNewGame = () => {
      if (saveSystem.exists('year')) {
        const root = ui.openModal({ title: '重新开始完整经营？', body: '<p>开始新局会替换当前浏览器的完整经营存档。越冬挑战进度会保留。</p><div class="modal-actions"><button type="button" class="pixel-btn" id="new-cancel">保留进度</button><button type="button" class="pixel-btn primary" id="new-confirm">开始新局</button></div>' });
        root.querySelector('#new-cancel')?.addEventListener('click', () => ui.closeModal());
        root.querySelector('#new-confirm')?.addEventListener('click', () => { ui.closeModal(); beginYear(); }, { once: true });
      } else beginYear();
    };
    const beginYear = () => {
      audio.unlock();
      const settings = { ...gameState.settings };
      gameState.newGame();
      gameState.setSettings(settings);
      saveSystem.setMode('year');
      if (!saveSystem.save(gameState.toData())) ui.toast('新局已开始，但浏览器未能保存，请保持页面打开。', 'bad', 4500);
      this.startRanch();
    };
    ui.onContinue = () => {
      const save = saveSystem.load('year');
      if (!save) {
        ui.toast('没有找到存档，先开始新的一局吧', 'bad');
        return;
      }
      audio.unlock();
      saveSystem.setMode('year');
      gameState.load(save);
      this.startRanch();
    };
    ui.onWinterChallenge = () => {
      const begin = (): void => {
        audio.unlock();
        const settings = { ...gameState.settings };
        gameState.newGame(undefined, 'winter-challenge-v1');
        gameState.setSettings(settings);
        saveSystem.setMode('winter-challenge-v1');
        if (!saveSystem.save(gameState.toData())) ui.toast('挑战已开始，但浏览器未能保存，请保持页面打开。', 'bad', 4500);
        ui.closeModal();
        this.startRanch();
      };
      const el = ui.openModal({ title: '四周越冬挑战', subtitle: '固定初始条件，试出自己的经营方案。', body: `
        <p>从第 10 周开始，照料 12 头牦牛与 18 只羊，走过四次周结算。</p>
        <p><strong>越冬使命</strong>　${WINTER_TARGET}。三维评分另计。</p>
        <dl class="overview-ledger"><div><dt>可用现金</dt><dd>¥6,000</dd></div><div><dt>干草</dt><dd>2,200 kg</dd></div><div><dt>预设设备</dt><dd>草场监测 + 10 个项圈</dd></div><div><dt>每周行动</dt><dd>3 点</dd></div></dl>
        <p class="modal-note">设备已安装，现金不再扣购置费；每周收取人工与设备维护。挑战使用独立存档。${saveSystem.exists('winter-challenge-v1') ? '开始将替换已有挑战存档（包括暂时无法读取的数据），可关闭以保留。' : ''}</p>
        <div class="modal-actions"><button class="pixel-btn primary" id="challenge-start">开始越冬</button></div>` });
      el.querySelector('#challenge-start')?.addEventListener('click', begin);
    };
    ui.onContinueWinter = () => {
      const saved = saveSystem.load('winter-challenge-v1');
      if (!saved) { ui.toast('没有找到挑战存档，可以开始一次越冬挑战。', 'bad'); return; }
      audio.unlock();
      saveSystem.setMode('winter-challenge-v1');
      gameState.load(saved);
      this.startRanch();
    };
    const openSeedChallengeModal = (challenge: LaunchChallenge): void => {
      const isWinter = challenge.scenario === 'winter-challenge-v1';
      const titleText = challenge.kind === 'daily'
        ? `每日高原挑战 · ${challenge.dateLabel ?? dailyDateLabel()}`
        : `同种子挑战 · ${isWinter ? '四周越冬' : '十三周四季'}`;
      const subtitleText = `固定种子 ${challenge.seed} · 与全球玩家使用相同的天气与事件序列`;
      const existing = saveSystem.exists(challenge.scenario);
      const el = ui.openModal({
        title: titleText,
        subtitle: subtitleText,
        context: false,
        body: `
          <p>${isWinter ? '从第 10 周开始，照料 12 头牦牛与 18 只羊，走过四周越冬结算。' : '从第 1 周开春开始，走过十三周四季，按相同种子检验经营策略。'}</p>
          <dl class="overview-ledger"><div><dt>挑战模式</dt><dd>${isWinter ? '四周越冬挑战' : '十三周完整经营'}</dd></div><div><dt>固定种子</dt><dd>${challenge.seed}</dd></div></dl>
          <p class="modal-note">${existing ? `开始后将替换当前浏览器的${isWinter ? '越冬挑战' : '完整经营'}存档，另一模式进度保留；关闭弹窗不会改动存档。` : '开始后将写入对应模式存档，另一模式进度互不影响。'}</p>
          <div class="modal-actions"><button type="button" class="pixel-btn" id="seed-challenge-cancel">取消</button><button type="button" class="pixel-btn primary" id="seed-challenge-start">开始此种子</button></div>`,
      });
      el.querySelector('#seed-challenge-cancel')?.addEventListener('click', () => ui.closeModal());
      el.querySelector('#seed-challenge-start')?.addEventListener('click', () => {
        audio.unlock();
        const settings = { ...gameState.settings };
        gameState.newGame(challenge.seed, challenge.scenario);
        gameState.setSettings(settings);
        saveSystem.setMode(challenge.scenario);
        if (!saveSystem.save(gameState.toData())) ui.toast('挑战已开始，但浏览器未能保存，请保持页面打开。', 'bad', 4500);
        ui.closeModal();
        this.startRanch();
      }, { once: true });
    };
    ui.onDailyChallenge = () => openSeedChallengeModal({
      kind: 'daily',
      scenario: 'winter-challenge-v1',
      seed: dailySeedForDate(),
      dateLabel: dailyDateLabel(),
    });
    ui.onLaunchSeed = (scenario: ScenarioId, seed: number) => openSeedChallengeModal({ kind: 'seed', scenario, seed });
    ui.onReturnTitle = () => {
      ui.closeModal(true);
      ui.hideHud();
      this.scene.get('RanchScene').scene.stop();
      this.scene.start('TitleScene');
    };
    const handleLink = (): void => openTitleLink(openSeedChallengeModal);
    handleLink();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('hashchange', handleLink);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('hashchange', handleLink));
    }
  }

  private startRanch(): void {
    ui.hideTitle();
    this.scene.start('RanchScene');
  }
}
