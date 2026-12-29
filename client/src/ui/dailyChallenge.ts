import type { ScenarioId } from '../sim/types';
import { WINTER_CHALLENGE_SEED } from '../sim/scenarios';

export interface LaunchChallenge {
  kind: 'daily' | 'seed';
  scenario: ScenarioId;
  seed: number;
  dateLabel?: string;
}

/** Deterministic YYYYMMDD integer seed shared globally for the same calendar day. */
export function dailySeedForDate(date = new Date()): number {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return Number(`${y}${m}${d}`);
}

export function dailyDateLabel(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parse ?mode=daily, ?seed=<int>&mode=winter|year, or #daily without touching unrelated query params. */
export function parseChallengeQuery(search: string, hash: string, now = new Date()): LaunchChallenge | null {
  const params = new URLSearchParams(search);
  const mode = params.get('mode')?.toLowerCase();
  const rawSeed = params.get('seed');
  if (hash === '#daily' || mode === 'daily') {
    return {
      kind: 'daily',
      scenario: 'winter-challenge-v1',
      seed: dailySeedForDate(now),
      dateLabel: dailyDateLabel(now),
    };
  }
  if (rawSeed !== null) {
    const trimmed = rawSeed.trim();
    if (!/^\d{1,12}$/.test(trimmed)) return null;
    const seed = Number(trimmed);
    if (!Number.isSafeInteger(seed) || seed <= 0) return null;
    const scenario: ScenarioId = mode === 'winter' || mode === 'winter-challenge-v1' ? 'winter-challenge-v1' : 'year';
    return { kind: 'seed', scenario, seed };
  }
  return null;
}

/** Build a clean shareable link preserving Pages subpaths while stripping unrelated query params. */
export function seedShareUrl(page: string, scenario: ScenarioId, seed: number): string | null {
  try {
    const link = new URL(page);
    if (!['http:', 'https:'].includes(link.protocol)) return null;
    if (scenario === 'winter-challenge-v1' && seed === WINTER_CHALLENGE_SEED) {
      return `${link.origin}${link.pathname}#winter`;
    }
    const mode = scenario === 'winter-challenge-v1' ? 'winter' : 'year';
    return `${link.origin}${link.pathname}?mode=${mode}&seed=${seed}`;
  } catch {
    return null;
  }
}
