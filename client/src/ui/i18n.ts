export type Lang = 'zh-CN' | 'en';

const LANG_KEY = 'muyun-ui-lang';

const DICT: Record<Lang, Record<string, string>> = {
  'zh-CN': {
    'title.wordmark': '牧云',
    'title.archive': '档案',
    'title.guide': '玩法说明',
    'title.settings': '设置',
    'title.lang': 'EN',
    'title.tagline': '山野有时，放牧有度。',
    'title.copy': '在高原安顿一座牧场。<br />照料牛羊，养护草地，走过十三周四季。',
    'title.new': '开始新的一局',
    'title.winter': '越冬挑战 · 四周',
    'title.daily': '每日挑战',
    'title.tutorial': '教学周 · 饲草练习',
    'title.footer.left': '一座牧场，十三周四季。',
    'title.footer.right': '键鼠游玩 / 触屏横屏',
    'hud.cash': '现金',
    'hud.hay': '干草',
    'hud.gap': '本周缺草',
    'hud.herd': '存栏',
    'hud.actions': '行动',
    'hud.nav.herd': '畜群',
    'hud.nav.pasture': '草场',
    'hud.nav.market': '集市',
    'hud.nav.tech': '科技',
    'hud.end': '结束本周',
    'hud.hide': '赏景',
    'hud.show': '显示界面 · H',
    'hud.help': '帮助',
    'hud.tools': '经营工具',
    'hud.turn': '周结算',
    'hud.note': '本周安排',
    'hud.archive': '高原档案与回放',
  },
  en: {
    'title.wordmark': 'MUYUN',
    'title.archive': 'Archive',
    'title.guide': 'Guide',
    'title.settings': 'Settings',
    'title.lang': '中文',
    'title.tagline': 'Seasons turn. Graze with balance.',
    'title.copy': 'Tend a highland ranch.<br />Care for yaks & sheep across 13 seasonal weeks.',
    'title.new': 'New 13-Week Run',
    'title.winter': 'Winter Challenge · 4W',
    'title.daily': 'Daily Challenge',
    'title.tutorial': 'Tutorial Week · Feeding',
    'title.footer.left': 'One ranch, thirteen seasonal weeks.',
    'title.footer.right': 'Keyboard / Landscape Touch',
    'hud.cash': 'Cash',
    'hud.hay': 'Hay',
    'hud.gap': 'Feed Gap',
    'hud.herd': 'Herd',
    'hud.actions': 'AP',
    'hud.nav.herd': 'Herd',
    'hud.nav.pasture': 'Pasture',
    'hud.nav.market': 'Market',
    'hud.nav.tech': 'Tech',
    'hud.end': 'End Week',
    'hud.hide': 'View',
    'hud.show': 'Show HUD · H',
    'hud.help': 'Help',
    'hud.tools': 'Tools',
    'hud.turn': 'Settle',
    'hud.note': 'Plan',
    'hud.archive': 'Archive & Replay',
  },
};

let currentLang: Lang = 'zh-CN';

export function getLang(): Lang {
  return currentLang;
}

export function t(key: string): string {
  return DICT[currentLang][key] ?? DICT['zh-CN'][key] ?? key;
}

export function restoreLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    currentLang = saved === 'en' ? 'en' : 'zh-CN';
  } catch {
    currentLang = 'zh-CN';
  }
  applyPageLocale();
  return currentLang;
}

export function setLang(lang: Lang): void {
  currentLang = lang === 'en' ? 'en' : 'zh-CN';
  try {
    localStorage.setItem(LANG_KEY, currentLang);
  } catch { /* Keep session locale when browser storage is blocked. */ }
  applyPageLocale();
}

export function toggleLang(): Lang {
  const next: Lang = currentLang === 'en' ? 'zh-CN' : 'en';
  setLang(next);
  return next;
}

export function applyPageLocale(): void {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  if (document.documentElement) {
    document.documentElement.lang = currentLang;
    document.documentElement.dataset.lang = currentLang;
  }
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-i18n]'))) {
    const key = el.dataset.i18n;
    if (!key) continue;
    if (el.dataset.i18nHtml === 'true') el.innerHTML = t(key);
    else el.textContent = t(key);
  }
}
