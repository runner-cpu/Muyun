import { bus } from '../core/emitter';
import { gameState } from '../core/GameState';
import { ranchSnapshot } from './ranchView';
import { DialogueBox } from './dialoguebox';
import { renderHud } from './HudView';
import { openSettingsPanel, restoreTheme } from './settings';
import { openGuidePanel } from './panels/guide';
import { closeHudSection } from './HudLayout';
import { actionLimit } from '../sim/rules';
import type { ScenarioId } from '../sim/types';
import { restoreLang, toggleLang } from './i18n';
import { openArchivePanel } from './panels/archive';

export type RanchPanelId = 'overview' | 'herd' | 'pasture' | 'market' | 'tech';

interface ModalOptions {
  title: string;
  subtitle?: string;
  body: string;
  closable?: boolean;
  context?: boolean;
  panel?: RanchPanelId;
  layout?: 'dialog' | 'side';
  onClose?: () => void;
}

const MODAL_TABS: Array<[RanchPanelId, string]> = [
  ['overview', '概览'],
  ['herd', '畜群'],
  ['pasture', '草场'],
  ['market', '集市'],
  ['tech', '科技'],
];

export class UIManager {
  readonly dialogue = new DialogueBox();
  onNewGame: (() => void) | null = null;
  onTutorial: (() => void) | null = null;
  onContinue: (() => void) | null = null;
  onWinterChallenge: (() => void) | null = null;
  onContinueWinter: (() => void) | null = null;
  onReturnTitle: (() => void) | null = null;
  onEndWeek: (() => void) | null = null;
  onSwitchPanel: ((panel: RanchPanelId) => void) | null = null;
  onDailyChallenge: (() => void) | null = null;
  onLaunchSeed: ((scenario: ScenarioId, seed: number) => void) | null = null;

  private loading = document.getElementById('loading-screen')!;
  private loadingFill = document.getElementById('loading-fill')!;
  private loadingText = document.getElementById('loading-text')!;
  private title = document.getElementById('title-screen')!;
  private hud = document.getElementById('hud')!;
  private prompt = document.getElementById('prompt')!;
  private promptText = document.getElementById('prompt-text')!;
  private juiceRoot = document.getElementById('juice-root')!;
  private toastRoot = document.getElementById('toast-root')!;
  private toastHome = this.toastRoot.parentElement!;
  private modalRoot = document.getElementById('modal-root')!;
  private modalCard = document.getElementById('modal-card')!;
  private fadeEl = document.getElementById('fade')!;
  private modalClosable = true;
  private modalOnClose: (() => void) | null = null;
  private previousFocus: HTMLElement | null = null;

  constructor() {
    restoreTheme();
    restoreLang();
    document.getElementById('loading-retry')?.addEventListener('click', () => window.location.reload());
    document.getElementById('btn-new')?.addEventListener('click', () => this.onNewGame?.());
    document.getElementById('btn-tutorial')?.addEventListener('click', () => this.onTutorial?.());
    document.getElementById('btn-continue')?.addEventListener('click', () => this.onContinue?.());
    document.getElementById('btn-winter')?.addEventListener('click', () => this.onWinterChallenge?.());
    document.getElementById('btn-daily')?.addEventListener('click', () => this.onDailyChallenge?.());
    document.getElementById('btn-archive')?.addEventListener('click', () => { if (!this.isBlocking()) openArchivePanel((scenario, seed) => this.onLaunchSeed?.(scenario, seed)); });
    document.getElementById('btn-lang')?.addEventListener('click', () => { toggleLang(); this.updateHud(); });
    document.getElementById('btn-continue-winter')?.addEventListener('click', () => this.onContinueWinter?.());
    document.getElementById('btn-title-settings')?.addEventListener('click', () => this.openSettings());
    document.getElementById('btn-settings')?.addEventListener('click', () => this.openSettings());
    for (const id of ['btn-end-week', 'btn-quick-end-week']) document.getElementById(id)?.addEventListener('click', () => { if (!this.isBlocking()) { closeHudSection('turn'); this.onEndWeek?.(); } });
    document.getElementById('btn-quick-overview')?.addEventListener('click', () => document.getElementById('btn-overview-top')?.click());
    document.getElementById('btn-hud-hide')?.addEventListener('click', () => this.setHudHidden(true));
    document.getElementById('btn-hud-show')?.addEventListener('click', () => this.setHudHidden(false));
    document.getElementById('btn-guide')?.addEventListener('click', () => { if (!this.isBlocking()) openGuidePanel(); });
    this.modalRoot.querySelector('.modal-backdrop')?.addEventListener('click', () => this.closeModal());
    this.modalCard.addEventListener('keydown', this.onModalKeyDown);
    this.dialogue.setOpenCallback(() => undefined);
    bus.on('state:changed', () => this.updateHud());
    bus.on('calendar:changed', () => this.updateHud());
    window.addEventListener('keydown', this.onEscape);
  }

  showLoading(): void { this.loading.classList.remove('hidden'); }
  setLoading(progress: number, text?: string): void {
    this.loadingFill.style.transform = `scaleX(${Math.max(0, Math.min(1, progress))})`;
    this.loadingFill.parentElement?.setAttribute('aria-valuenow', String(Math.round(Math.max(0, Math.min(1, progress)) * 100)));
    if (text) this.loadingText.textContent = text;
  }
  hideLoading(): void { this.loading.classList.add('hidden'); }

  showLoadingFailure(count: number): void {
    this.loading.classList.remove('hidden');
    this.loadingText.textContent = `${count} 项牧场资源未能加载。请检查网络后重试，已有存档会保留。`;
    document.getElementById('loading-retry')?.classList.remove('hidden');
    this.loadingFill.parentElement?.setAttribute('aria-label', '牧场资源加载未完成');
  }

  showTitle(hasSave: boolean): void {
    this.hideLoading();
    this.title.classList.remove('hidden');
    document.getElementById('btn-new')?.classList.toggle('primary', !hasSave);
    document.getElementById('save-status')?.classList.remove('save-warning');
    document.getElementById('app')!.dataset.playing = 'false';
  }
  hideTitle(): void { this.title.classList.add('hidden'); }

  showHud(): void { this.hud.classList.remove('hidden'); document.getElementById('app')!.dataset.playing = 'true'; this.updateHud(); }
  hideHud(): void { this.setHudHidden(false); this.hud.classList.add('hidden'); }

  setHudHidden(hidden: boolean): void {
    if (hidden) this.hud.dataset.hudHidden = 'true';
    else delete this.hud.dataset.hudHidden;
    document.getElementById('btn-hud-show')?.classList.toggle('hidden', !hidden);
  }

  toggleHudHidden(): void {
    this.setHudHidden(this.hud.dataset.hudHidden !== 'true');
  }

  updateHud(): void {
    if (this.hud.classList.contains('hidden')) return;
    renderHud();
  }

  showPrompt(text: string): void {
    this.promptText.textContent = text;
    this.prompt.classList.remove('hidden');
  }
  hidePrompt(): void { this.prompt.classList.add('hidden'); }

  floatFeedback(text: string, tone: '' | 'good' | 'bad' | 'gold' = 'good'): void {
    const el = document.createElement('div');
    el.className = `juice-feedback ${tone}`.trim();
    el.textContent = text;
    el.style.setProperty('--juice-drift', `${Math.round((Math.random() - 0.5) * 90)}px`);
    this.juiceRoot.appendChild(el);
    window.setTimeout(() => el.remove(), 1250);
  }

  toast(text: string, tone: '' | 'good' | 'bad' | 'gold' = '', duration = 1900): void {
    const el = document.createElement('div');
    el.className = `toast ${tone}`.trim();
    el.textContent = text;
    this.toastRoot.appendChild(el);
    while (this.toastRoot.children.length > 3) this.toastRoot.firstElementChild?.remove();
    window.setTimeout(() => el.remove(), duration);
  }

  isModalOpen(): boolean { return !this.modalRoot.classList.contains('hidden'); }
  isBlocking(): boolean { return this.isModalOpen() || this.dialogue.isOpen(); }

  openModal(options: ModalOptions): HTMLElement {
    const previousTitle = this.modalCard.querySelector('h2')?.textContent;
    if (previousTitle !== options.title) {
      this.toastRoot.querySelectorAll('.toast:not(.bad)').forEach(toast => toast.remove());
    }
    if (!this.isModalOpen()) this.previousFocus = document.activeElement as HTMLElement;
    if (this.isModalOpen()) this.closeModal(true);
    this.modalClosable = options.closable ?? true;
    this.modalOnClose = options.onClose ?? null;
    const tabsMarkup = options.panel ? `<nav class="modal-tabs" aria-label="切换牧场面板">${MODAL_TABS.map(([id, label]) =>
      `<button type="button" data-modal-tab="${id}" ${id === options.panel ? 'aria-current="page"' : ''}>${label}</button>`).join('')}</nav>` : '';
    this.modalCard.innerHTML = `
      <div class="modal-head">
        <div><h2 id="modal-title">${options.title}</h2>${options.subtitle ? `<p>${options.subtitle}</p>` : ''}</div>
        ${this.modalClosable ? '<button class="modal-close" aria-label="关闭">×</button>' : ''}
      </div>
      ${tabsMarkup}
      ${options.context === false ? '' : '<div class="modal-context" aria-label="当前牧场状态"><span>现金 <b id="modal-money">—</b></span><span>干草 <b id="modal-hay">—</b></span><span>缺口 <b id="modal-gap">—</b></span><span>行动 <b id="modal-actions">—</b></span></div>'}
      <div class="modal-feedback"></div>
      <div class="modal-body">${options.body}</div>`;
    this.modalCard.querySelector('.modal-feedback')?.appendChild(this.toastRoot);
    this.modalRoot.classList.toggle('modal-side', options.layout === 'side');
    this.modalRoot.classList.remove('hidden');
    this.hud.inert = true;
    this.title.inert = true;
    this.modalCard.scrollTop = 0;
    this.modalCard.focus({ preventScroll: true });
    this.refreshModalContext();
    this.modalCard.querySelector('.modal-close')?.addEventListener('click', () => this.closeModal());
    for (const tab of Array.from(this.modalCard.querySelectorAll<HTMLButtonElement>('[data-modal-tab]'))) {
      tab.addEventListener('click', () => {
        const target = tab.dataset.modalTab as RanchPanelId | undefined;
        if (target && target !== options.panel) this.onSwitchPanel?.(target);
      });
    }
    return this.modalCard.querySelector('.modal-body') as HTMLElement;
  }

  refreshModalContext(): void {
    if (!this.isModalOpen()) return;
    const money = document.getElementById('modal-money');
    const hay = document.getElementById('modal-hay');
    const gap = document.getElementById('modal-gap');
    const actions = document.getElementById('modal-actions');
    if (!money || !hay || !gap || !actions) return;
    const snapshot = ranchSnapshot(gameState.run);
    const format = (value: number): string => Math.ceil(value).toLocaleString('zh-CN');
    money.textContent = `¥${format(gameState.money)}`;
    hay.textContent = `${format(gameState.hayKg)} kg`;
    gap.textContent = snapshot.feedGapKg > 0 ? `${format(snapshot.feedGapKg)} kg` : '已齐';
    gap.classList.toggle('bad', snapshot.feedGapKg > 0);
    actions.textContent = `${gameState.actionsLeft}/${actionLimit(gameState.run)}`;
  }

  closeModal(force = false): void {
    if (!this.isModalOpen()) return;
    if (!this.modalClosable && !force) return;
    // WebKit may keep focus on the hidden card until the next paint, swallowing a quick shortcut.
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && this.modalCard.contains(focused)) focused.blur();
    this.modalRoot.classList.remove('modal-side');
    this.modalRoot.classList.add('hidden');
    this.hud.inert = false;
    this.title.inert = false;
    this.toastHome.appendChild(this.toastRoot);
    this.modalCard.innerHTML = '';
    const callback = this.modalOnClose;
    this.modalOnClose = null;
    callback?.();
    if (!this.isModalOpen()) this.previousFocus?.focus({ preventScroll: true });
  }

  openSettings(): void {
    if (this.isBlocking()) return;
    openSettingsPanel(this);
  }

  private onModalKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') { event.preventDefault(); this.closeModal(); }
    if (event.key === 'Tab') {
      const controls = Array.from(this.modalCard.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, a[href], [tabindex="0"]'))
      .filter(control => control.tabIndex >= 0 && control.getClientRects().length > 0);
      const first = controls[0];
      const last = controls.at(-1);
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === this.modalCard)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === this.modalCard)) { event.preventDefault(); first.focus(); }
    }
    event.stopPropagation();
  };

  fadeThrough(action: () => void): void {
    this.fadeEl.classList.add('on');
    window.setTimeout(() => {
      action();
      window.setTimeout(() => this.fadeEl.classList.remove('on'), 120);
    }, 320);
  }

  private onEscape = (event: KeyboardEvent): void => {
    if (event.code !== 'Escape') return;
    if (this.isModalOpen()) {
      this.closeModal();
      return;
    }
    if (this.dialogue.isOpen()) return;
    if (!this.title.classList.contains('hidden') || !this.hud.classList.contains('hidden')) this.openSettings();
  };
}
