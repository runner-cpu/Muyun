import { ui } from './instance';
import { openHerdPanel } from './panels/herd';
import { openPasturePanel } from './panels/pasture';
import { openMarketPanel } from './panels/market';
import { openTechPanel } from './panels/tech';
import { openOverviewPanel } from './panels/overview';
import { openGuidePanel } from './panels/guide';
import { openFieldNotes } from './panels/fieldnotes';
import { closeHudSection } from './HudLayout';
import { openOnboarding } from './onboarding';
import { openArchivePanel } from './panels/archive';

import type { RanchPanelId } from './UIManager';

const PANELS: Record<RanchPanelId, () => void> = {
  overview: openOverviewPanel,
  herd: openHerdPanel,
  pasture: () => openPasturePanel(),
  market: () => openMarketPanel(),
  tech: openTechPanel,
};

export function bindRanchNavigation(): () => void {
  const abort = new AbortController();
  ui.onSwitchPanel = (panel) => { PANELS[panel]?.(); };
  const options = { signal: abort.signal };
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-panel], [data-quick-panel]')) {
    button.addEventListener('click', () => {
      const panel = button.dataset.panel ?? button.dataset.quickPanel;
      if (!ui.isBlocking() && panel) { closeHudSection('tools'); PANELS[panel as RanchPanelId]?.(); }
    }, options);
  }
  for (const id of ['btn-overview', 'btn-overview-top']) {
    document.getElementById(id)?.addEventListener('click', () => {
      if (!ui.isBlocking()) { closeHudSection('note'); closeHudSection('status'); openOverviewPanel(); }
    }, options);
  }
  const help = (action: () => void): void => { if (!ui.isBlocking()) { closeHudSection('help'); action(); } };
  document.getElementById('btn-ranch-guide')?.addEventListener('click', () => help(() => openGuidePanel(true)), options);
  document.getElementById('btn-fieldnotes')?.addEventListener('click', () => help(() => openFieldNotes(ui)), options);
  document.getElementById('btn-onboarding')?.addEventListener('click', () => help(openOnboarding), options);
  document.getElementById('btn-hud-archive')?.addEventListener('click', () => help(() => openArchivePanel((scenario, seed) => ui.onLaunchSeed?.(scenario, seed))), options);
  document.getElementById('btn-hud-settings')?.addEventListener('click', () => help(() => ui.openSettings()), options);
  window.addEventListener('keydown', (event) => {
    if (ui.isBlocking() || event.defaultPrevented || event.isComposing || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    // Closing a panel returns focus to the corresponding HUD summary. Number
    // shortcuts still belong to the ranch there, but never to a text editor.
    if (event.target instanceof HTMLElement && (event.target.isContentEditable
      || event.target.closest('input, textarea, select, [role="textbox"]'))) return;
    if (event.key === 'h' || event.key === 'H') {
      event.preventDefault();
      ui.toggleHudHidden();
      return;
    }
    const panel = (['herd', 'pasture', 'market', 'tech'] as const)[Number(event.key) - 1];
    if (panel) { event.preventDefault(); PANELS[panel](); }
  }, options);
  return () => { abort.abort(); ui.onSwitchPanel = null; };
}
