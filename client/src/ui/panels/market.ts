import { gameState } from '../../core/GameState';
import { animalPrice, HIRE_COST, LABOUR_WEEKLY } from '../../sim/economy';
import type { RunState } from '../../sim/types';
import { feedBudget } from '../../sim/feedBudget';
import { captureMetrics } from '../../sim/history';
import { sheepUnitEquivalent } from '../../sim/pasture';
import { actionLimit } from '../../sim/rules';
import { ui } from '../instance';
import { animalFilters, animalPage, animalPagination, bindAnimalList } from './animalList';
import type { AnimalFilter } from './animalList';
import { actFromPanel, actionStatus } from './panelActions';
import { actionControl, escapeHtml, panelStatus, yuan } from './shared';
import { openReservePanel } from './reserves';

export function customHayQuote(state: RunState, input: string): { kg: number | null; cost: number; reason: string | null } {
  const kg = input.trim() ? Number(input) : NaN;
  if (!Number.isSafeInteger(kg) || kg <= 0) return { kg: null, cost: 0, reason: '请输入大于零的整数公斤数。' };
  return { kg, ...actionStatus(state, { kind: 'buy-hay', kg }) };
}

const kg = (n: number) => `${n.toLocaleString('zh-CN')} kg`;

export function hayQuoteText(state: RunState, quote: ReturnType<typeof customHayQuote>): string {
  if (quote.kg === null) return '每次购买消耗 1 行动点。';
  const cost = `1 行动点，费用 ${yuan(quote.cost)}`;
  if (quote.reason) return cost;
  const { gapKg, fixedCost } = feedBudget(state);
  const cash = state.money - quote.cost - fixedCost;
  const feed = gapKg > quote.kg ? `还缺 ${kg(gapKg - quote.kg)}` : '本周饲草已齐';
  return `${cost}。买后${feed}，扣除周费后${cash > 0 ? `结余 ${yuan(cash)}` : '现金将耗尽'}。`;
}

export function salePreview(state: RunState, id: string) {
  const animal = state.animals.find(item => item.id === id && item.alive);
  if (!animal) return null;
  const remainingUnits = captureMetrics(state).sheepUnits - sheepUnitEquivalent(animal);
  const minimum = state.tracking ? state.tracking.baseline.sheepUnits / 2 : null;
  return {
    tag: animal.tag, pregnant: animal.pregnant, price: animalPrice(animal, state.season), remainingUnits,
    minimum, belowTarget: minimum !== null && remainingUnits < minimum,
  };
}

export function batchSalePreview(state: RunState, ids: string[]) {
  const wanted = new Set(ids);
  const animals = state.animals.filter(item => item.alive && wanted.has(item.id));
  if (!animals.length) return null;
  const soldUnits = animals.reduce((sum, item) => sum + sheepUnitEquivalent(item), 0);
  const remainingUnits = captureMetrics(state).sheepUnits - soldUnits;
  const minimum = state.tracking ? state.tracking.baseline.sheepUnits / 2 : null;
  const price = animals.reduce((sum, item) => sum + animalPrice(item, state.season), 0);
  const pregnantCount = animals.filter(item => item.pregnant).length;
  return {
    ids: animals.map(item => item.id),
    tags: animals.map(item => item.tag),
    count: animals.length,
    pregnantCount,
    price,
    remainingUnits,
    minimum,
    belowTarget: minimum !== null && remainingUnits < minimum,
  };
}

type MarketSort = 'price' | 'bcs' | 'weight';

export function openMarketPanel(initialHayKg?: number): void {
  let filter: AnimalFilter = 'all';
  let sort: MarketSort = 'price';
  let page = 0;
  let hireArmed = false;
  const selectedIds = new Set<string>();
  const initialBudget = feedBudget(gameState.run);
  const suggested = initialHayKg && initialHayKg > 0
    ? Math.round(initialHayKg)
    : initialBudget.safeKg > 0 ? initialBudget.safeKg
      : initialBudget.gapKg > 0 ? Math.ceil(initialBudget.gapKg) : 200;
  let hayInput = String(suggested);
  let root: HTMLElement;
  const mount = (): void => {
    root = ui.openModal({ title: '集市', subtitle: '补充草料、安排人手，或出售牲畜回笼现金。', panel: 'market', body: '' });
    render();
  };

  const render = (): void => {
    const state = gameState.run;
    const blizzard = state.weather === 'blizzard';
    const { price, fixedCost, gapKg, safeKg } = feedBudget(state);
    const quote = customHayQuote(state, hayInput);
    const preset = (quantity: number) => actionControl(state, { kind: 'buy-hay', kg: quantity },
      `买草 ${quantity} kg`, `id="buy-${quantity}"`, hayQuoteText(state, customHayQuote(state, String(quantity))));
    const herd = state.animals.filter((animal) => animal.alive)
      .sort((a, b) => sort === 'bcs' ? a.bcs - b.bcs
        : sort === 'weight' ? b.weightKg - a.weightKg
          : animalPrice(b, state.season) - animalPrice(a, state.season));
    const list = animalPage(herd, filter, page);
    page = list.page;
    const aliveIds = new Set(herd.map(a => a.id));
    for (const id of Array.from(selectedIds)) if (!aliveIds.has(id)) selectedIds.delete(id);
    const batch = selectedIds.size ? batchSalePreview(state, Array.from(selectedIds)) : null;
    const rows = list.items.map((animal) => {
      const price = animalPrice(animal, state.season);
      const checked = selectedIds.has(animal.id);
      return `<tr>
        <td><label class="batch-check-label"><input type="checkbox" data-batch-sell="${escapeHtml(animal.id)}" ${checked ? 'checked' : ''} aria-label="勾选批量出售 ${escapeHtml(animal.tag)}" /><span>${escapeHtml(animal.tag)}</span></label></td>
        <td>${animal.species === 'yak' ? '牦牛' : '藏羊'} · ${animal.sex === 'male' ? '公' : animal.pregnant ? '妊娠' : '母'}</td>
        <td>${Math.round(animal.weightKg)} kg</td><td>${animal.bcs.toFixed(1)}</td><td>${yuan(price)}</td>
        <td>${actionControl(state, { kind: 'sell', animalIds: [animal.id] }, '出售', `data-sell="${escapeHtml(animal.id)}" aria-label="出售 ${escapeHtml(animal.tag)}"`, `1 行动点，收入 ${yuan(price)}`)}</td>
      </tr>`;
    }).join('');
    root.innerHTML = `
      ${panelStatus(state)}
      <section class="panel-section"><h3>补给与人手</h3>
        <dl class="market-budget">
          <div><dt>本周饲草缺口</dt><dd class="${gapKg ? 'danger-text' : ''}">${kg(gapKg)}</dd></div>
          <div><dt>可用现金</dt><dd>${yuan(state.money)}</dd></div>
          <div><dt>人工与维护费</dt><dd>${yuan(fixedCost)}</dd></div>
        </dl>
        <form class="market-custom-hay" id="market-custom-hay" novalidate>
          <div class="market-suggestion">
            <p>草价 ${price.toFixed(2)} 元/kg${blizzard ? '（暴雪翻倍）' : ''}。${!gapKg ? '本周饲草已齐，可为下周储草。'
              : !state.actionsLeft ? '本周行动已用完。' : !safeKg ? '留足周费后无法再买草，可先放牧或回笼现金。'
              : safeKg < gapKg ? `预留周费和现金后可补 ${kg(safeKg)}，还差 ${kg(gapKg - safeKg)}。` : '补齐后仍可支付周费并保留现金。'}</p>
            ${safeKg ? `<button type="button" id="fill-hay-gap" class="text-btn" data-kg="${safeKg}">${safeKg < gapKg ? '填入可负担量' : '填入缺口'} ${kg(safeKg)}</button>` : ''}
          </div>
          <div class="market-hay-field">
            <label for="custom-hay-kg">自定义购草（整公斤）</label>
            <input id="custom-hay-kg" name="hay-kg" type="number" min="1" step="1" inputmode="numeric" required value="${escapeHtml(hayInput)}" aria-describedby="custom-hay-cost custom-hay-reason" aria-invalid="${quote.kg === null}">
          </div>
          <button type="submit" class="pixel-btn primary" id="buy-custom-hay" ${quote.reason ? 'disabled' : ''}>按数量买草</button>
          <div class="market-hay-feedback">
            <output id="custom-hay-cost" for="custom-hay-kg">${hayQuoteText(state, quote)}</output>
            <p id="custom-hay-reason" class="market-hay-reason" role="status" aria-live="polite">${escapeHtml(quote.reason ?? '')}</p>
          </div>
        </form>
        <div class="modal-actions panel-actions market-presets">
          ${preset(200)}
          ${preset(500)}
          ${actionControl(state, { kind: 'hire' }, hireArmed ? `确认雇工（${yuan(HIRE_COST)}）` : '雇一名帮工', `id="hire" data-armed="${hireArmed}"`, hireArmed ? `再次点击确认：立即扣 ${yuan(HIRE_COST)}，此后每周增加 ${yuan(LABOUR_WEEKLY)} 人工费` : `1 行动点，费用 ${yuan(HIRE_COST)}。下周行动上限 ${actionLimit({ labor: state.labor + 1 })} 点，每周增加 ${yuan(LABOUR_WEEKLY)} 人工费`)}
        </div>
        <div class="reserve-market-link"><p class="modal-note">雇工与设备会持续扣费；出售会降低需草，也会减少距保留存栏下限的余量。</p><button type="button" class="pixel-btn tiny" id="market-reserves">先看三周储备账</button></div>
      </section>
      <section class="panel-section"><div class="market-sell-head"><h3>出售牲畜</h3><label class="market-sort"><span>排序</span><select id="market-sort"><option value="price" ${sort === 'price' ? 'selected' : ''}>估价从高到低</option><option value="bcs" ${sort === 'bcs' ? 'selected' : ''}>体况从低到高</option><option value="weight" ${sort === 'weight' ? 'selected' : ''}>体重从重到轻</option></select></label></div>
        <p class="modal-note">单点出售或勾选多头批量减载，确认后离栏，每次成交消耗 1 行动点。</p>
        ${batch ? `<div class="market-batch-bar"><span>已选 <strong>${batch.count}</strong> 头 · 预计收入 <strong>${yuan(batch.price)}</strong></span><div><button type="button" class="pixel-btn tiny" id="batch-clear">清空勾选</button><button type="button" class="pixel-btn primary tiny" id="batch-sell-btn" ${state.actionsLeft <= 0 || state.ended ? 'disabled' : ''}>批量出售 ${batch.count} 头</button></div></div>` : ''}
        ${animalFilters(herd, filter, list)}
        ${list.items.length ? `<div class="table-wrap" role="region" aria-label="牲畜报价，可横向滚动" tabindex="0"><table class="data-table" aria-label="可出售的牲畜">
          <thead><tr><th scope="col">耳标</th><th scope="col">种类与性别</th><th scope="col">体重</th><th scope="col">体况</th><th scope="col">估价</th><th scope="col">操作</th></tr></thead>
          <tbody>${rows}</tbody></table></div>` : '<div class="empty-state"><h3>没有可出售的牲畜</h3><p>切换种类查看其他牲畜；所有出售和死亡记录都会同步到存栏。</p></div>'}
        ${animalPagination(list)}
      </section>`;

    bindAnimalList(root, filter, (nextFilter, nextPage) => { filter = nextFilter; page = nextPage; render(); });
    root.querySelectorAll<HTMLInputElement>('[data-batch-sell]').forEach((input) => {
      input.addEventListener('change', () => {
        const id = input.dataset.batchSell!;
        if (input.checked) selectedIds.add(id);
        else selectedIds.delete(id);
        render();
        root.querySelector<HTMLInputElement>(`[data-batch-sell="${id}"]`)?.focus({ preventScroll: true });
      });
    });
    root.querySelector('#batch-clear')?.addEventListener('click', () => { selectedIds.clear(); render(); });
    root.querySelector('#batch-sell-btn')?.addEventListener('click', () => confirmBatchSale(Array.from(selectedIds)));
    root.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach((button) => {
      button.addEventListener('click', () => confirmSale(button.dataset.sell!));
    });
    root.querySelector('#buy-200')?.addEventListener('click', () => actFromPanel({ kind: 'buy-hay', kg: 200 }, ui, render));
    root.querySelector('#buy-500')?.addEventListener('click', () => actFromPanel({ kind: 'buy-hay', kg: 500 }, ui, render));
    root.querySelector('#hire')?.addEventListener('click', () => {
      if (!hireArmed) {
        hireArmed = true;
        render();
        root.querySelector<HTMLButtonElement>('#hire')?.focus({ preventScroll: true });
        return;
      }
      hireArmed = false;
      actFromPanel({ kind: 'hire' }, ui, render);
    });
    root.querySelector<HTMLSelectElement>('#market-sort')?.addEventListener('change', (event) => {
      const next = (event.target as HTMLSelectElement).value as MarketSort;
      sort = next === 'bcs' || next === 'weight' ? next : 'price';
      page = 0;
      render();
    });
    root.querySelector('#market-reserves')?.addEventListener('click', () => openReservePanel(() => {
      mount();
      root.querySelector<HTMLButtonElement>('#market-reserves')?.focus({ preventScroll: true });
    }));
    const customInput = root.querySelector<HTMLInputElement>('#custom-hay-kg')!;
    const customButton = root.querySelector<HTMLButtonElement>('#buy-custom-hay')!;
    const updateQuote = () => {
      hayInput = customInput.value;
      const current = customHayQuote(gameState.run, hayInput);
      root.querySelector<HTMLOutputElement>('#custom-hay-cost')!.textContent = hayQuoteText(gameState.run, current);
      root.querySelector<HTMLElement>('#custom-hay-reason')!.textContent = current.reason ?? '';
      customInput.setAttribute('aria-invalid', String(current.kg === null));
      customButton.disabled = current.reason !== null;
      return current;
    };
    customInput.addEventListener('input', updateQuote);
    root.querySelector('#fill-hay-gap')?.addEventListener('click', () => {
      customInput.value = String(safeKg);
      updateQuote();
      customInput.focus();
      customInput.select();
    });
    root.querySelector<HTMLFormElement>('#market-custom-hay')!.addEventListener('submit', event => {
      event.preventDefault();
      const current = updateQuote();
      if (current.kg === null || current.reason) return;
      const restoreInputFocus = document.activeElement === customInput;
      const completed = actFromPanel({ kind: 'buy-hay', kg: current.kg }, ui, render);
      if (completed && restoreInputFocus) root.querySelector<HTMLInputElement>('#custom-hay-kg')?.focus({ preventScroll: true });
    });
  };
  // Reuse the market dialog so cancel returns to the same quantity, filter and row.
  function confirmSale(id: string): void {
    const state = gameState.run;
    const sale = salePreview(state, id);
    if (!sale) { render(); return; }
    root.innerHTML = `<section class="market-sale">
      <h3 tabindex="-1">出售 ${escapeHtml(sale.tag)}？</h3>
      <p>收入 <strong>${yuan(sale.price)}</strong>，消耗 1 行动点。成交后现金为 ${yuan(state.money + sale.price)}。</p>
      <p class="${sale.belowTarget ? 'danger-text' : ''}">出售后剩余 ${sale.remainingUnits} 羊单位。${sale.minimum === null ? '缺少起点记录。' : `最高成果需保留至少 ${sale.minimum} 羊单位。${sale.belowTarget ? '出售后将低于这个目标。' : ''}`}</p>
      ${sale.pregnant ? '<p class="danger-text">这头母畜已妊娠，离栏后无法在本场产仔。</p>' : ''}
      <p class="modal-note">确认后立即离栏并自动保存，无法撤销。</p>
      <div class="modal-actions"><button type="button" id="sale-cancel" class="pixel-btn">取消</button>
        <button type="button" id="sale-confirm" class="pixel-btn primary">确认出售</button></div>
    </section>`;
    root.querySelector<HTMLElement>('h3')?.focus();
    root.querySelector('#sale-cancel')?.addEventListener('click', () => {
      render();
      Array.from(root.querySelectorAll<HTMLButtonElement>('[data-sell]')).find(button => button.dataset.sell === id)?.focus();
    });
    root.querySelector('#sale-confirm')?.addEventListener('click', () => {
      if (state !== gameState.run) { render(); ui.toast('牧场状态已变化，请重新核对报价。', 'bad'); return; }
      if (actFromPanel({ kind: 'sell', animalIds: [id] }, ui, render)) {
        root.querySelector<HTMLButtonElement>('[data-animal-filter][aria-pressed="true"]')?.focus();
      }
    });
  }
  function confirmBatchSale(ids: string[]): void {
    const state = gameState.run;
    const sale = batchSalePreview(state, ids);
    if (!sale) { render(); return; }
    root.innerHTML = `<section class="market-sale">
      <h3 tabindex="-1">批量出售 ${sale.count} 头牲畜？</h3>
      <p>耳标：${escapeHtml(sale.tags.slice(0, 8).join('、'))}${sale.tags.length > 8 ? ` 等 ${sale.tags.length} 头` : ''}</p>
      <p>合计收入 <strong>${yuan(sale.price)}</strong>，消耗 1 行动点。成交后现金为 ${yuan(state.money + sale.price)}。</p>
      <p class="${sale.belowTarget ? 'danger-text' : ''}">出售后剩余 ${sale.remainingUnits} 羊单位。${sale.minimum === null ? '缺少起点记录。' : `最高成果需保留至少 ${sale.minimum} 羊单位。${sale.belowTarget ? '出售后将低于这个目标。' : ''}`}</p>
      ${sale.pregnantCount ? `<p class="danger-text">其中包含 ${sale.pregnantCount} 头妊娠母畜，离栏后无法在本场产仔。</p>` : ''}
      <p class="modal-note">确认后立即离栏并自动保存，无法撤销。</p>
      <div class="modal-actions"><button type="button" id="sale-cancel" class="pixel-btn">取消</button>
        <button type="button" id="sale-confirm" class="pixel-btn primary">确认批量出售</button></div>
    </section>`;
    root.querySelector<HTMLElement>('h3')?.focus();
    root.querySelector('#sale-cancel')?.addEventListener('click', () => render());
    root.querySelector('#sale-confirm')?.addEventListener('click', () => {
      if (state !== gameState.run) { render(); ui.toast('牧场状态已变化，请重新核对报价。', 'bad'); return; }
      selectedIds.clear();
      actFromPanel({ kind: 'sell', animalIds: sale.ids }, ui, render);
    });
  }
  mount();
}
