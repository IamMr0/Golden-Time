// Stats for a range of logged nights. Pure: takes plain rows, returns numbers.
import { bedtimeMinutesFromNoon, mean, nightDate, scoreNight, stdDev } from './sleep';

export const STATS_RANGES = [7, 30, 90] as const;
export type StatsRange = (typeof STATS_RANGES)[number];
export const MIN_LOGS_FOR_STATS = 5;

export type StatsLog = {
  id: string;
  bedAt: Date;
  wakeAt: Date;
  cycleMinutes: number;
  fallAsleepMinutes: number;
  feeling: number | null;
  tagIds: string[];
};

export type NightPoint = {
  id: string;
  /** yyyy-MM-dd the night belongs to */
  date: string;
  asleepMinutes: number;
  cycles: number;
  cleanWake: boolean;
  feeling: number | null;
};

export type GroupStat = { nights: number; avgFeeling: number | null; avgCycles: number | null };

export type TagImpact = { tagId: string; with: GroupStat; without: GroupStat };

export type Stats = {
  count: number;
  nights: NightPoint[];
  summary: {
    avgAsleepMinutes: number | null;
    avgCycles: number | null;
    /** Standard deviation of bedtime in minutes */
    bedtimeStdDev: number | null;
    /** 0–1 */
    cleanWakeShare: number | null;
  };
  feelingByWake: { clean: GroupStat; mid: GroupStat };
  tagImpact: TagImpact[];
};

function group(points: NightPoint[]): GroupStat {
  const feelings = points.map((p) => p.feeling).filter((f): f is number => f !== null);
  return { nights: points.length, avgFeeling: mean(feelings), avgCycles: mean(points.map((p) => p.cycles)) };
}

export function computeStats(logs: StatsLog[], timeZone: string): Stats {
  const sorted = [...logs].sort((a, b) => a.bedAt.getTime() - b.bedAt.getTime());
  const nights: NightPoint[] = sorted.map((log) => {
    const score = scoreNight(log.bedAt, log.wakeAt, {
      cycleMinutes: log.cycleMinutes,
      fallAsleepMinutes: log.fallAsleepMinutes,
    });
    return {
      id: log.id,
      date: nightDate(log.bedAt, timeZone),
      asleepMinutes: score.asleepMinutes,
      cycles: score.cycles,
      cleanWake: score.cleanWake,
      feeling: log.feeling,
    };
  });

  const clean = nights.filter((n) => n.cleanWake);
  const mid = nights.filter((n) => !n.cleanWake);

  const usedTagIds = [...new Set(sorted.flatMap((l) => l.tagIds))];
  const tagImpact = usedTagIds.map((tagId) => {
    const withTag = nights.filter((_, i) => sorted[i].tagIds.includes(tagId));
    const withoutTag = nights.filter((_, i) => !sorted[i].tagIds.includes(tagId));
    return { tagId, with: group(withTag), without: group(withoutTag) };
  });
  tagImpact.sort((a, b) => b.with.nights - a.with.nights);

  return {
    count: nights.length,
    nights,
    summary: {
      avgAsleepMinutes: mean(nights.map((n) => n.asleepMinutes)),
      avgCycles: mean(nights.map((n) => n.cycles)),
      bedtimeStdDev: stdDev(sorted.map((l) => bedtimeMinutesFromNoon(l.bedAt, timeZone))),
      cleanWakeShare: nights.length ? clean.length / nights.length : null,
    },
    feelingByWake: { clean: group(clean), mid: group(mid) },
    tagImpact,
  };
}

export function parseRange(value: unknown): StatsRange {
  const n = Number(value);
  return (STATS_RANGES as readonly number[]).includes(n) ? (n as StatsRange) : 30;
}

/** Start of a stats range: `days` days before now. */
export function rangeStart(days: StatsRange, now = new Date()): Date {
  return new Date(now.getTime() - days * 24 * 60 * 60_000);
}
