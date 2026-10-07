import { describe, expect, it } from 'vitest';
import { computeStats, parseRange, type StatsLog } from '@/lib/stats';

const VN = 'Asia/Ho_Chi_Minh';
const base = { cycleMinutes: 90, fallAsleepMinutes: 15 };

function log(id: string, bed: string, wake: string, feeling: number | null, tagIds: string[] = []): StatsLog {
  return { id, bedAt: new Date(bed), wakeAt: new Date(wake), feeling, tagIds, ...base };
}

describe('computeStats', () => {
  const logs = [
    // 23:00 → 06:45 VN: 450 asleep, 5.0 cycles, clean
    log('a', '2026-10-01T16:00:00Z', '2026-10-01T23:45:00Z', 5, ['coffee']),
    // 23:00 → 06:00 VN: 405 asleep, 4.5 cycles, mid-cycle
    log('b', '2026-10-02T16:00:00Z', '2026-10-02T23:00:00Z', 2, ['coffee']),
    // 01:00 → 07:00 VN: 345 asleep, 3.83 cycles, clean
    log('c', '2026-10-03T18:00:00Z', '2026-10-04T00:00:00Z', 4),
  ];
  const stats = computeStats(logs, VN);

  it('summarises the nights', () => {
    expect(stats.count).toBe(3);
    expect(stats.summary.avgAsleepMinutes).toBe(400);
    expect(stats.summary.cleanWakeShare).toBeCloseTo(2 / 3);
    // bedtimes from noon: 660, 660, 780
    expect(stats.summary.bedtimeStdDev).toBeCloseTo(56.57, 1);
  });

  it('assigns after-midnight bedtimes to the previous date', () => {
    expect(stats.nights.map((n) => n.date)).toEqual(['2026-10-01', '2026-10-02', '2026-10-03']);
  });

  it('compares feeling on clean vs mid-cycle wakes', () => {
    expect(stats.feelingByWake.clean).toMatchObject({ nights: 2, avgFeeling: 4.5 });
    expect(stats.feelingByWake.mid).toMatchObject({ nights: 1, avgFeeling: 2 });
  });

  it('computes tag impact with vs without', () => {
    expect(stats.tagImpact).toHaveLength(1);
    const [coffee] = stats.tagImpact;
    expect(coffee.with).toMatchObject({ nights: 2, avgFeeling: 3.5 });
    expect(coffee.without).toMatchObject({ nights: 1, avgFeeling: 4 });
  });

  it('handles an empty range', () => {
    const empty = computeStats([], VN);
    expect(empty.summary.avgCycles).toBeNull();
    expect(empty.summary.cleanWakeShare).toBeNull();
  });
});

describe('parseRange', () => {
  it('accepts 7/30/90 and falls back to 30', () => {
    expect(parseRange('7')).toBe(7);
    expect(parseRange('90')).toBe(90);
    expect(parseRange('12')).toBe(30);
    expect(parseRange(undefined)).toBe(30);
  });
});
