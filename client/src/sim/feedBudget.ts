import { currentWeeklyCosts, hayPricePerKg } from './economy';
import { budgetKg, feedRequirementKg } from './nutrition';
import type { RunState } from './types';

/** A read-only whole-kg order. Reserve upkeep and at least one yuan for next week. */
export function feedBudget(state: RunState) {
  const feedNeedKg = feedRequirementKg(state.animals);
  const feedRequiredHayKg = budgetKg(feedNeedKg - state.grazedKg);
  const feedGapKg = budgetKg(feedRequiredHayKg - state.hayKg);
  const gapKg = Math.ceil(feedGapKg);
  const fixedCost = currentWeeklyCosts(state);
  const price = hayPricePerKg(state.season, state.weather === 'blizzard');
  // Orders are billed to the nearest yuan. A fraction of a yuan below the
  // nominal price can still be enough for the last kg (e.g. 4 kg for ¥19.20).
  const budget = Math.max(0, Math.floor(state.money - fixedCost - 1));
  const candidate = Math.min(gapKg, Math.ceil(budget / price));
  const affordable = Math.round(candidate * price) <= budget ? candidate : candidate - 1;
  const safeKg = state.ended || state.actionsLeft <= 0 ? 0 : affordable;
  return { feedNeedKg, feedRequiredHayKg, feedGapKg, gapKg, safeKg, fixedCost, price };
}
