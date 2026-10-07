import { describe, expect, it } from 'vitest';
import {
  bedtimesForWakeTime,
  bedtimeMinutesFromNoon,
  clampParams,
  daysBetween,
  formatClock,
  formatCycles,
  formatDuration,
  labelForCycles,
  lateNight,
  nextOccurrence,
  nightDate,
  normalizeNightInputs,
  parseClock,
  resolveNight,
  scoreNight,
  stdDev,
  typicalTimes,
  wakeTimesForBedtime,
  zonedClock,
} from '@/lib/sleep';

const DEFAULT = { cycleMinutes: 90, fallAsleepMinutes: 15 };
const at = (iso: string) => new Date(iso);
const VN = 'Asia/Ho_Chi_Minh';
const NY = 'America/New_York';

describe('labels', () => {
  it('maps cycle counts to labels', () => {
    expect([6, 5, 4, 3, 2, 1].map(labelForCycles)).toEqual(['best', 'best', 'ok', 'short', 'emergency', 'nap']);
  });
});

describe('wake times for a bedtime', () => {
  it('adds L + n·C and sorts 6 → 1', () => {
    const results = wakeTimesForBedtime(at('2026-10-07T16:00:00Z'), DEFAULT); // 23:00 in VN
    expect(results.map((r) => r.cycles)).toEqual([6, 5, 4, 3, 2, 1]);
    expect(zonedClock(results[0].time, VN)).toBe('08:15');
    expect(zonedClock(results[1].time, VN)).toBe('06:45');
    expect(zonedClock(results[5].time, VN)).toBe('00:45');
    expect(results[1].sleepMinutes).toBe(450);
  });

  it('crosses midnight using full timestamps', () => {
    const [six] = wakeTimesForBedtime(at('2026-10-07T23:30:00Z'), DEFAULT);
    expect(six.time.toISOString()).toBe('2026-10-08T08:45:00.000Z');
  });
});

describe('bedtimes for a wake time', () => {
  it('subtracts L + n·C', () => {
    const results = bedtimesForWakeTime(at('2026-10-08T00:00:00Z'), DEFAULT); // 07:00 VN
    expect(zonedClock(results[0].time, VN)).toBe('21:45');
    expect(zonedClock(results[1].time, VN)).toBe('23:15');
    expect(zonedClock(results[2].time, VN)).toBe('00:45');
  });

  it('respects C and L at their limits', () => {
    const wake = at('2026-10-08T00:00:00Z');
    const short = bedtimesForWakeTime(wake, { cycleMinutes: 60, fallAsleepMinutes: 0 });
    expect(short[0].time.toISOString()).toBe('2026-10-07T18:00:00.000Z');
    const long = bedtimesForWakeTime(wake, { cycleMinutes: 120, fallAsleepMinutes: 60 });
    expect(long[0].time.toISOString()).toBe('2026-10-07T11:00:00.000Z');
  });

  it('clamps params into the allowed range', () => {
    expect(clampParams({ cycleMinutes: 30, fallAsleepMinutes: 90 })).toEqual({ cycleMinutes: 60, fallAsleepMinutes: 60 });
    expect(clampParams({ cycleMinutes: 200, fallAsleepMinutes: -5 })).toEqual({ cycleMinutes: 120, fallAsleepMinutes: 0 });
  });
});

describe('late-night mode', () => {
  it('picks the most cycles that fit and lands at or before W', () => {
    const now = at('2026-10-07T19:00:00Z'); // 02:00 VN
    const wake = at('2026-10-08T00:00:00Z'); // 07:00 VN
    const result = lateNight(now, wake, DEFAULT);
    expect(result.kind).toBe('sleep');
    if (result.kind !== 'sleep') return;
    expect(result.cycles).toBe(3); // (300 − 15) / 90 = 3.16
    expect(result.alarm.toISOString()).toBe('2026-10-07T23:45:00.000Z');
    expect(result.alarm.getTime()).toBeLessThanOrEqual(wake.getTime());
    expect(result.label).toBe('short');
  });

  it('lands exactly on W when it fits exactly', () => {
    // 105 min left = 15 + 1·90 exactly
    const result = lateNight(at('2026-10-07T21:15:00Z'), at('2026-10-07T23:00:00Z'), DEFAULT);
    expect(result.kind).toBe('sleep');
    if (result.kind === 'sleep') {
      expect(result.cycles).toBe(1);
      expect(result.alarm.toISOString()).toBe('2026-10-07T23:00:00.000Z');
    }
  });

  it('suggests staying up with less than one cycle left', () => {
    const now = at('2026-10-07T23:00:00Z');
    const wake = at('2026-10-08T00:00:00Z'); // 60 min left
    const result = lateNight(now, wake, DEFAULT);
    expect(result).toEqual({ kind: 'stay-up', minutesLeft: 60 });
  });

  it('caps at six cycles', () => {
    const result = lateNight(at('2026-10-07T10:00:00Z'), at('2026-10-08T00:00:00Z'), DEFAULT);
    expect(result.kind === 'sleep' && result.cycles).toBe(6);
    expect(result.kind === 'sleep' && result.capped).toBe(true);
  });
});

describe('scoring a logged night', () => {
  it('computes time asleep, cycles and position', () => {
    // 23:00 → 06:30 = 450 min in bed, 435 asleep, 4.83 cycles
    const s = scoreNight(at('2026-10-07T16:00:00Z'), at('2026-10-07T23:30:00Z'), DEFAULT);
    expect(s.asleepMinutes).toBe(435);
    expect(s.cycles).toBeCloseTo(4.8333, 3);
    expect(s.position).toBeCloseTo(0.8333, 3);
    expect(s.minutesFromBoundary).toBeCloseTo(15, 6);
    expect(s.cleanWake).toBe(true);
  });

  it('flags a mid-cycle wake', () => {
    // 23:00 → 06:00 = 405 asleep = 4.5 cycles
    const s = scoreNight(at('2026-10-07T16:00:00Z'), at('2026-10-07T23:00:00Z'), DEFAULT);
    expect(s.cycles).toBe(4.5);
    expect(s.cleanWake).toBe(false);
  });

  it('rounds the clean-wake window at exactly 15 minutes on both sides', () => {
    const bed = at('2026-10-07T16:00:00Z');
    // 15 + 5·90 = 465 → boundary at 23:45Z. ±15 is clean, ±16 is not.
    expect(scoreNight(bed, at('2026-10-08T00:00:00Z'), DEFAULT).cleanWake).toBe(true);
    expect(scoreNight(bed, at('2026-10-07T23:30:00Z'), DEFAULT).cleanWake).toBe(true);
    expect(scoreNight(bed, at('2026-10-08T00:01:00Z'), DEFAULT).cleanWake).toBe(false);
    expect(scoreNight(bed, at('2026-10-07T23:29:00Z'), DEFAULT).cleanWake).toBe(false);
  });

  it('never reports negative sleep', () => {
    const s = scoreNight(at('2026-10-07T16:00:00Z'), at('2026-10-07T16:10:00Z'), DEFAULT);
    expect(s.asleepMinutes).toBe(0);
    expect(s.cleanWake).toBe(false);
  });

  it('uses the C and L saved with the entry', () => {
    const s = scoreNight(at('2026-10-07T16:00:00Z'), at('2026-10-08T00:00:00Z'), { cycleMinutes: 100, fallAsleepMinutes: 20 });
    expect(s.asleepMinutes).toBe(460);
    expect(s.cycles).toBeCloseTo(4.6, 6);
  });
});

describe('DST change days', () => {
  it('spring forward: wall clock jumps but elapsed sleep stays exact', () => {
    // US DST starts 2026-03-08 at 02:00 local. Bed 23:00 EST = 04:00Z.
    const bed = at('2026-03-08T04:00:00Z');
    const [, five] = wakeTimesForBedtime(bed, DEFAULT);
    // 465 elapsed minutes → 11:45Z = 07:45 EDT (would be 06:45 without DST)
    expect(zonedClock(five.time, NY)).toBe('07:45');
    expect(scoreNight(bed, five.time, DEFAULT).cycles).toBe(5);
  });

  it('fall back: the repeated hour is counted once', () => {
    // US DST ends 2026-11-01 at 02:00 local. Bed 23:00 EDT = 03:00Z.
    const bed = at('2026-11-01T03:00:00Z');
    const [, five] = wakeTimesForBedtime(bed, DEFAULT);
    expect(zonedClock(five.time, NY)).toBe('05:45');
  });

  it('resolves a logged night across the DST change by real elapsed time', () => {
    const { bedAt, wakeAt } = resolveNight('2026-03-07', '23:00', '2026-03-07', '07:00', NY);
    expect((wakeAt.getTime() - bedAt.getTime()) / 60000).toBe(7 * 60); // only 7h passed
  });

  it('next occurrence on a DST day uses the zone offset of that day', () => {
    const now = at('2026-03-08T03:00:00Z'); // 22:00 EST on Mar 7
    expect(nextOccurrence('07:00', now, NY).toISOString()).toBe('2026-03-08T11:00:00.000Z');
  });
});

describe('wall-clock helpers', () => {
  it('parses clocks', () => {
    expect(parseClock('07:05')).toBe(425);
    expect(parseClock('7:05')).toBe(425);
    expect(parseClock('24:00')).toBeNull();
    expect(parseClock('abc')).toBeNull();
  });

  it('finds the next occurrence of a clock time', () => {
    const now = at('2026-10-07T15:30:00Z'); // 22:30 VN
    expect(nextOccurrence('23:00', now, VN).toISOString()).toBe('2026-10-07T16:00:00.000Z');
    expect(nextOccurrence('07:00', now, VN).toISOString()).toBe('2026-10-08T00:00:00.000Z');
    expect(nextOccurrence('22:30', now, VN).toISOString()).toBe('2026-10-07T15:30:00.000Z');
  });

  it('moves the wake date forward when wake is before bed', () => {
    const r = resolveNight('2026-10-07', '23:00', '2026-10-07', '07:00', VN);
    expect(r.wakeDate).toBe('2026-10-08');
    expect(r.wakeAt.toISOString()).toBe('2026-10-08T00:00:00.000Z');
  });

  it('keeps an explicit later wake date', () => {
    const r = resolveNight('2026-10-07', '01:00', '2026-10-07', '08:00', VN);
    expect(r.wakeDate).toBe('2026-10-07');
  });

  it('keeps log form inputs consistent', () => {
    const base = { bedDate: '2026-10-07', bedClock: '23:00', wakeDate: '2026-10-07', wakeClock: '22:00' };
    // Wake before bed on the same date → next day
    const moved = normalizeNightInputs(base, { wakeClock: '07:00' });
    expect(moved).toMatchObject({ wakeDate: '2026-10-08', moved: true });
    // Once moved, a wake time after the bedtime moves it back
    const back = normalizeNightInputs(moved, { wakeClock: '23:30' });
    expect(back).toMatchObject({ wakeDate: '2026-10-07', moved: false });
    // Changing the bed date carries the wake date along
    const shifted = normalizeNightInputs(moved, { bedDate: '2026-10-01' });
    expect(shifted).toMatchObject({ bedDate: '2026-10-01', wakeDate: '2026-10-02' });
    // An explicit wake date is respected, but never before the bed date
    expect(normalizeNightInputs(moved, { wakeDate: '2026-10-08', wakeClock: '23:30' })).toMatchObject({
      wakeDate: '2026-10-08',
      moved: false,
    });
    expect(normalizeNightInputs(base, { wakeDate: '2026-10-01' }).wakeDate).toBe('2026-10-08');
    expect(daysBetween('2026-10-30', '2026-11-02')).toBe(3);
  });

  it('assigns after-midnight bedtimes to the previous night', () => {
    expect(nightDate(at('2026-10-07T18:30:00Z'), VN)).toBe('2026-10-07'); // 01:30 on Oct 8 VN
    expect(nightDate(at('2026-10-07T15:00:00Z'), VN)).toBe('2026-10-07'); // 22:00 on Oct 7 VN
  });

  it('measures bedtimes from noon so midnight does not split them', () => {
    expect(bedtimeMinutesFromNoon(at('2026-10-07T16:00:00Z'), VN)).toBe(660); // 23:00
    expect(bedtimeMinutesFromNoon(at('2026-10-07T18:00:00Z'), VN)).toBe(780); // 01:00
    expect(stdDev([660, 780])).toBe(60);
  });

  it('computes typical times from the median, defaulting to 23:00 / 07:00', () => {
    expect(typicalTimes([], VN)).toEqual({ bed: '23:00', wake: '07:00' });
    const logs = [
      { bedAt: at('2026-10-01T16:30:00Z'), wakeAt: at('2026-10-01T23:30:00Z') }, // 23:30 → 06:30
      { bedAt: at('2026-10-02T17:30:00Z'), wakeAt: at('2026-10-03T00:30:00Z') }, // 00:30 → 07:30
      { bedAt: at('2026-10-03T16:00:00Z'), wakeAt: at('2026-10-04T00:00:00Z') }, // 23:00 → 07:00
    ];
    expect(typicalTimes(logs, VN)).toEqual({ bed: '23:30', wake: '07:00' });
  });
});

describe('display', () => {
  it('formats 12h and 24h, rounded to the minute', () => {
    const d = at('2026-10-07T23:44:40Z');
    expect(formatClock(d, { timeZone: 'UTC', timeFormat: '24h', locale: 'en' })).toBe('23:45');
    expect(formatClock(d, { timeZone: 'UTC', timeFormat: '12h', locale: 'en' })).toMatch(/^11:45\sPM$/);
  });

  it('formats durations per language', () => {
    expect(formatDuration(450, 'en')).toBe('7 h 30 min');
    expect(formatDuration(540, 'vi')).toBe('9 giờ');
    expect(formatDuration(25, 'en')).toBe('25 min');
  });

  it('formats cycles with one decimal, never rounding up past a boundary', () => {
    expect(formatCycles(4.83, 'en')).toBe('4.8');
    expect(formatCycles(4.99, 'en')).toBe('4.9');
    expect(formatCycles(5, 'vi')).toBe('5,0');
  });
});
