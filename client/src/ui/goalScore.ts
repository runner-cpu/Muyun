import { GOAL } from '../sim/assessment';

/** Avoid displaying a passing number when the unrounded score fell short. */
export function goalScore(key: 'economy' | 'ecology' | 'health', value: number, digits = 0): string {
  const text = value.toFixed(digits);
  return value < GOAL[key] && Number(text) >= GOAL[key] ? `不足${GOAL[key]}` : text;
}
