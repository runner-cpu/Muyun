import { assessRun } from '../sim/assessment';
import type { Ending, RunState, ScenarioId } from '../sim/types';
import { dailySeedForDate } from './dailyChallenge';

export const ARCHIVE_KEY = 'muyun-archive-v1';

export interface BadgeDef {
  id: string;
  name: string;
  enName: string;
  desc: string;
  enDesc: string;
  icon: string;
}

export const BADGES: BadgeDef[] = [
  { id: 'first_finish', name: '初试高原', enName: 'First Season', desc: '完成任意一局牧场经营并抵达结局。', enDesc: 'Finish any ranch run.', icon: '🏔' },
  { id: 'winter_guardian', name: '雪夜守护者', enName: 'Snow Guardian', desc: '以 0 伤亡完成一局经营结算。', enDesc: 'Complete a run with zero animal deaths.', icon: '❄' },
  { id: 'pasture_master', name: '四季休牧大师', enName: 'Rotation Master', desc: '结局平均草场退化 ≤ 15% 且生态分 ≥ 80。', enDesc: 'Finish with degradation ≤ 15% and ecology ≥ 80.', icon: '🌿' },
  { id: 'goal_reached', name: '高原典范', enName: 'Highland Steward', desc: '达成全部三维评分与存栏留存的最高成果。', enDesc: 'Achieve the highest balanced goal.', icon: '★' },
  { id: 'daily_challenger', name: '每日同行', enName: 'Daily Challenger', desc: '完成一局当日每日挑战种子。', enDesc: "Complete a run using today's daily seed.", icon: '☀' },
  { id: 'all_endings', name: '牧场全卷', enName: 'All Five Endings', desc: '累计解锁全部 5 种牧场结局。', enDesc: 'Unlock all 5 ranch endings.', icon: '✦' },
];

export interface ArchiveRecord {
  signature: string;
  date: string;
  scenario: ScenarioId;
  seed: number;
  ending: Ending;
  overall: number;
  economy: number;
  ecology: number;
  health: number;
  aliveCount: number;
  money: number;
  eligible: boolean;
}

export interface ArchiveData {
  version: 1;
  runsCompleted: number;
  endings: Ending[];
  badges: string[];
  records: ArchiveRecord[];
  signatures: string[];
}

const ALL_ENDINGS: Ending[] = ['bankrupt', 'collapse', 'subsistence', 'well-off', 'cooperative'];

export function emptyArchive(): ArchiveData {
  return { version: 1, runsCompleted: 0, endings: [], badges: [], records: [], signatures: [] };
}

export function loadArchive(): ArchiveData {
  try {
    const raw = localStorage.getItem(ARCHIVE_KEY);
    if (!raw) return emptyArchive();
    const parsed = JSON.parse(raw) as Partial<ArchiveData>;
    if (!parsed || typeof parsed !== 'object') return emptyArchive();
    return {
      version: 1,
      runsCompleted: typeof parsed.runsCompleted === 'number' && Number.isFinite(parsed.runsCompleted) ? Math.max(0, Math.floor(parsed.runsCompleted)) : 0,
      endings: Array.isArray(parsed.endings) ? parsed.endings.filter((e): e is Ending => ALL_ENDINGS.includes(e as Ending)) : [],
      badges: Array.isArray(parsed.badges) ? parsed.badges.filter((b): b is string => typeof b === 'string') : [],
      records: Array.isArray(parsed.records) ? parsed.records.slice(0, 12) : [],
      signatures: Array.isArray(parsed.signatures) ? parsed.signatures.filter((s): s is string => typeof s === 'string').slice(-60) : [],
    };
  } catch {
    return emptyArchive();
  }
}

function saveArchive(archive: ArchiveData): boolean {
  try {
    localStorage.setItem(ARCHIVE_KEY, JSON.stringify(archive));
    return true;
  } catch {
    return false;
  }
}

export function runSignature(state: RunState): string {
  const a = assessRun(state);
  return `${state.scenario ?? 'year'}:${state.seed}:${state.week}:${state.ending}:${Math.round(a.metrics.money)}:${Math.round(a.metrics.netAssets)}:${a.metrics.aliveCount}`;
}

export function recordCompletedRun(state: RunState, now = new Date()): { archive: ArchiveData; newlyUnlocked: BadgeDef[] } {
  const archive = loadArchive();
  if (!state.ended || !state.ending) return { archive, newlyUnlocked: [] };
  const sig = runSignature(state);
  if (archive.signatures.includes(sig)) return { archive, newlyUnlocked: [] };

  const a = assessRun(state);
  const ending = state.ending;
  const endings = new Set<Ending>(archive.endings);
  endings.add(ending);

  const badges = new Set<string>(archive.badges);
  const beforeBadges = new Set<string>(archive.badges);
  badges.add('first_finish');
  if (a.knownDeaths === 0 && a.metrics.aliveCount > 0) badges.add('winter_guardian');
  if (a.metrics.averageDegradation <= 0.15 && a.ecology >= 80) badges.add('pasture_master');
  if (a.eligible) badges.add('goal_reached');
  if (state.seed === dailySeedForDate(now)) badges.add('daily_challenger');
  if (endings.size >= ALL_ENDINGS.length) badges.add('all_endings');

  const record: ArchiveRecord = {
    signature: sig,
    date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
    scenario: state.scenario ?? 'year',
    seed: state.seed,
    ending,
    overall: Math.round(a.overall * 10) / 10,
    economy: Math.round(a.economy * 10) / 10,
    ecology: Math.round(a.ecology * 10) / 10,
    health: Math.round(a.health * 10) / 10,
    aliveCount: a.metrics.aliveCount,
    money: Math.round(a.metrics.money),
    eligible: a.eligible,
  };
  const records = [record, ...archive.records]
    .sort((x, y) => Number(y.eligible) - Number(x.eligible) || y.overall - x.overall || y.money - x.money)
    .slice(0, 8);

  const next: ArchiveData = {
    version: 1,
    runsCompleted: archive.runsCompleted + 1,
    endings: Array.from(endings),
    badges: Array.from(badges),
    records,
    signatures: [...archive.signatures, sig].slice(-60),
  };
  saveArchive(next);
  const newlyUnlocked = BADGES.filter(b => badges.has(b.id) && !beforeBadges.has(b.id));
  return { archive: next, newlyUnlocked };
}
