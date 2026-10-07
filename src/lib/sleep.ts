// All cycle math for Golden Time. Pure functions only: no React, no database,
// so the same code runs in the guest's browser and on the server.
//
// Every calculation works on full timestamps (Date), never bare clock times,
// so crossing midnight and DST changes are handled by the instant arithmetic.
// Time zones only matter when turning a wall-clock time into an instant, or an
// instant back into a wall-clock time for display.

import { fromZonedTime, toZonedTime, formatInTimeZone } from 'date-fns-tz';

export const DEFAULT_CYCLE_MINUTES = 90;
export const DEFAULT_FALL_ASLEEP_MINUTES = 15;
export const CYCLE_MIN = 60;
export const CYCLE_MAX = 120;
export const FALL_ASLEEP_MIN = 0;
export const FALL_ASLEEP_MAX = 60;
export const STEP_MINUTES = 5;
export const MAX_CYCLES = 6;
/** A wake within this many minutes of a cycle boundary counts as a clean wake. */
export const CLEAN_WAKE_WINDOW_MINUTES = 15;
/** Longest allowed gap between bed and wake for a log entry. */
export const MAX_NIGHT_MINUTES = 16 * 60;

const MINUTE = 60_000;
const DAY_MINUTES = 24 * 60;

export type CycleLabel = 'best' | 'ok' | 'short' | 'emergency' | 'nap';

export type SleepParams = {
  /** C: cycle length in minutes */
  cycleMinutes: number;
  /** L: minutes to fall asleep */
  fallAsleepMinutes: number;
};

export type CycleOption = {
  /** n: number of cycles */
  cycles: number;
  /** The bedtime or wake-up time this option points to */
  time: Date;
  /** n · C, the time actually asleep */
  sleepMinutes: number;
  label: CycleLabel;
};

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * MINUTE);
}

export function diffMinutes(later: Date, earlier: Date): number {
  return (later.getTime() - earlier.getTime()) / MINUTE;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampParams(params: SleepParams): SleepParams {
  return {
    cycleMinutes: clamp(Math.round(params.cycleMinutes), CYCLE_MIN, CYCLE_MAX),
    fallAsleepMinutes: clamp(Math.round(params.fallAsleepMinutes), FALL_ASLEEP_MIN, FALL_ASLEEP_MAX),
  };
}

export function labelForCycles(cycles: number): CycleLabel {
  if (cycles >= 5) return 'best';
  if (cycles === 4) return 'ok';
  if (cycles === 3) return 'short';
  if (cycles === 2) return 'emergency';
  return 'nap';
}

function cycleCounts(): number[] {
  return Array.from({ length: MAX_CYCLES }, (_, i) => MAX_CYCLES - i); // 6 → 1
}

/** W_n = B + L + n·C, sorted from most to least sleep (6 → 1 cycles). */
export function wakeTimesForBedtime(bedAt: Date, params: SleepParams): CycleOption[] {
  const { cycleMinutes: C, fallAsleepMinutes: L } = params;
  return cycleCounts().map((n) => ({
    cycles: n,
    time: addMinutes(bedAt, L + n * C),
    sleepMinutes: n * C,
    label: labelForCycles(n),
  }));
}

/** B_n = W − L − n·C, sorted from most to least sleep (6 → 1 cycles). */
export function bedtimesForWakeTime(wakeAt: Date, params: SleepParams): CycleOption[] {
  const { cycleMinutes: C, fallAsleepMinutes: L } = params;
  return cycleCounts().map((n) => ({
    cycles: n,
    time: addMinutes(wakeAt, -(L + n * C)),
    sleepMinutes: n * C,
    label: labelForCycles(n),
  }));
}

/** "Sleep now" is the wake-up formula with B = now. */
export function wakeTimesFromNow(now: Date, params: SleepParams): CycleOption[] {
  return wakeTimesForBedtime(now, params);
}

export type LateNightResult =
  | {
      kind: 'sleep';
      /** n* = ⌊(W − now − L) / C⌋, capped at MAX_CYCLES */
      cycles: number;
      /** now + L + n*·C, at or before W */
      alarm: Date;
      sleepMinutes: number;
      label: CycleLabel;
      /** true when more than MAX_CYCLES would fit */
      capped: boolean;
    }
  | {
      kind: 'stay-up';
      /** Minutes until the required wake time */
      minutesLeft: number;
    };

/**
 * Late-night mode: the most cycles that still fit before a fixed wake time W.
 * The alarm lands on a cycle boundary at or before W. Fewer than one cycle →
 * suggest staying up instead of a short nap.
 */
export function lateNight(now: Date, wakeAt: Date, params: SleepParams): LateNightResult {
  const { cycleMinutes: C, fallAsleepMinutes: L } = params;
  const minutesLeft = diffMinutes(wakeAt, now);
  const fit = Math.floor((minutesLeft - L) / C);
  if (fit < 1) {
    return { kind: 'stay-up', minutesLeft: Math.max(0, Math.round(minutesLeft)) };
  }
  const cycles = Math.min(fit, MAX_CYCLES);
  return {
    kind: 'sleep',
    cycles,
    alarm: addMinutes(now, L + cycles * C),
    sleepMinutes: cycles * C,
    label: labelForCycles(cycles),
    capped: fit > MAX_CYCLES,
  };
}

export type NightScore = {
  /** wake − bed − L, never below 0 */
  asleepMinutes: number;
  /** asleep ÷ C, e.g. 4.8 */
  cycles: number;
  /** Fractional part of cycles: 0.8 means 80% through a cycle */
  position: number;
  /** Minutes to the nearest cycle boundary */
  minutesFromBoundary: number;
  /** Within CLEAN_WAKE_WINDOW_MINUTES of a cycle boundary */
  cleanWake: boolean;
};

/** Scores a logged night with the C and L saved on that entry. */
export function scoreNight(bedAt: Date, wakeAt: Date, params: SleepParams): NightScore {
  const { cycleMinutes: C, fallAsleepMinutes: L } = params;
  const asleepMinutes = Math.max(0, diffMinutes(wakeAt, bedAt) - L);
  const cycles = asleepMinutes / C;
  const position = cycles - Math.floor(cycles);
  const minutesIntoCycle = asleepMinutes - Math.floor(cycles) * C;
  const minutesFromBoundary = Math.min(minutesIntoCycle, C - minutesIntoCycle);
  // A tiny epsilon keeps exact-boundary values like 15.0000001 from flipping.
  const cleanWake = asleepMinutes > 0 && minutesFromBoundary <= CLEAN_WAKE_WINDOW_MINUTES + 1e-9;
  return { asleepMinutes, cycles, position, minutesFromBoundary, cleanWake };
}

// ---------------------------------------------------------------------------
// Wall-clock helpers (time zone aware)
// ---------------------------------------------------------------------------

/** Parses "HH:mm" (24h) into minutes since midnight, or null when invalid. */
export function parseClock(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

export function clockFromMinutes(minutes: number): string {
  const m = ((Math.round(minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** The browser's or server's own zone, used when no zone is given. */
export function localTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** Calendar date ("yyyy-MM-dd") of an instant in a zone. */
export function zonedDate(date: Date, timeZone: string): string {
  return formatInTimeZone(date, timeZone, 'yyyy-MM-dd');
}

/** Wall-clock time ("HH:mm") of an instant in a zone. */
export function zonedClock(date: Date, timeZone: string): string {
  return formatInTimeZone(date, timeZone, 'HH:mm');
}

/** Minutes since midnight of an instant in a zone. */
export function zonedMinutesOfDay(date: Date, timeZone: string): number {
  const zoned = toZonedTime(date, timeZone);
  return zoned.getHours() * 60 + zoned.getMinutes();
}

/** Turns a wall-clock date + time in a zone into an instant. */
export function fromZonedDateTime(dateStr: string, clock: string, timeZone: string): Date {
  return fromZonedTime(`${dateStr}T${clock}:00`, timeZone);
}

/** Adds whole calendar days to a "yyyy-MM-dd" string. */
export function shiftDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

/**
 * The next instant (at or after `now`) whose wall clock in `timeZone` reads
 * `clock`. Used to turn "wake up at 07:00" into a real timestamp.
 */
export function nextOccurrence(clock: string, now: Date, timeZone: string): Date {
  const today = zonedDate(now, timeZone);
  const candidate = fromZonedDateTime(today, clock, timeZone);
  if (candidate.getTime() >= now.getTime() - MINUTE + 1) return candidate;
  return fromZonedDateTime(shiftDate(today, 1), clock, timeZone);
}

/**
 * Resolves a log's bed/wake wall-clock inputs. If the wake time is earlier
 * than (or equal to) the bedtime on the same date, it moves to the next day.
 */
export function resolveNight(
  bedDate: string,
  bedClock: string,
  wakeDate: string,
  wakeClock: string,
  timeZone: string,
): { bedAt: Date; wakeAt: Date; wakeDate: string } {
  const bedAt = fromZonedDateTime(bedDate, bedClock, timeZone);
  let wakeAt = fromZonedDateTime(wakeDate, wakeClock, timeZone);
  let resolvedWakeDate = wakeDate;
  if (wakeAt.getTime() <= bedAt.getTime() && wakeDate === bedDate) {
    resolvedWakeDate = shiftDate(bedDate, 1);
    wakeAt = fromZonedDateTime(resolvedWakeDate, wakeClock, timeZone);
  }
  return { bedAt, wakeAt, wakeDate: resolvedWakeDate };
}

/** Whole calendar days from one "yyyy-MM-dd" to another. */
export function daysBetween(from: string, to: string): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(to) - toUtc(from)) / (DAY_MINUTES * MINUTE));
}

export type NightInputs = { bedDate: string; bedClock: string; wakeDate: string; wakeClock: string };

/**
 * Keeps a log form's wall-clock inputs consistent after the user changes one
 * of them:
 * - changing the bed date moves the wake date by the same number of days;
 * - a wake time at or before the bedtime on the same date moves the wake date
 *   to the next day (`moved` = true);
 * - once moved, a wake time later than the bedtime moves it back.
 */
export function normalizeNightInputs(
  prev: NightInputs & { moved?: boolean },
  patch: Partial<NightInputs>,
): NightInputs & { moved: boolean } {
  const next = { ...prev, ...patch };
  if (patch.bedDate && patch.bedDate !== prev.bedDate && !patch.wakeDate) {
    next.wakeDate = shiftDate(prev.wakeDate, daysBetween(prev.bedDate, patch.bedDate));
  }
  const bed = parseClock(next.bedClock) ?? 0;
  const wake = parseClock(next.wakeClock) ?? 0;
  const nextDay = shiftDate(next.bedDate, 1);
  let wakeDate = next.wakeDate < next.bedDate ? next.bedDate : next.wakeDate;
  let moved = Boolean(prev.moved) && wakeDate === nextDay && !patch.wakeDate;

  if (moved && wake > bed) {
    wakeDate = next.bedDate;
    moved = false;
  } else if (wakeDate === next.bedDate && wake <= bed) {
    wakeDate = nextDay;
    moved = true;
  }
  return { bedDate: next.bedDate, bedClock: next.bedClock, wakeDate, wakeClock: next.wakeClock, moved };
}

/**
 * Minutes of a bedtime measured from noon, so 23:00 → 660 and 01:00 → 780.
 * Keeps averages and medians sensible across midnight.
 */
export function bedtimeMinutesFromNoon(bedAt: Date, timeZone: string): number {
  return (zonedMinutesOfDay(bedAt, timeZone) - 12 * 60 + DAY_MINUTES) % DAY_MINUTES;
}

/** Calendar date a night belongs to: the date of (bed − 12 h), so 01:00 counts for the evening before. */
export function nightDate(bedAt: Date, timeZone: string): string {
  return zonedDate(addMinutes(bedAt, -12 * 60), timeZone);
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Population standard deviation. */
export function stdDev(values: number[]): number | null {
  const m = mean(values);
  if (m === null) return null;
  return Math.sqrt(values.reduce((acc, v) => acc + (v - m) ** 2, 0) / values.length);
}

export const DEFAULT_TYPICAL_BED = '23:00';
export const DEFAULT_TYPICAL_WAKE = '07:00';

/** Typical bed and wake clocks: median of recent logs, or 23:00 / 07:00. */
export function typicalTimes(
  logs: { bedAt: Date; wakeAt: Date }[],
  timeZone: string,
): { bed: string; wake: string } {
  if (logs.length === 0) return { bed: DEFAULT_TYPICAL_BED, wake: DEFAULT_TYPICAL_WAKE };
  const bed = median(logs.map((l) => bedtimeMinutesFromNoon(l.bedAt, timeZone)))!;
  const wake = median(logs.map((l) => zonedMinutesOfDay(l.wakeAt, timeZone)))!;
  return { bed: clockFromMinutes(bed + 12 * 60), wake: clockFromMinutes(wake) };
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

export type TimeFormat = '12h' | '24h';

/** Rounds to the minute and formats in the zone, 12h or 24h. */
export function formatClock(
  date: Date,
  opts: { timeZone?: string; timeFormat: TimeFormat; locale: string },
): string {
  const rounded = new Date(Math.round(date.getTime() / MINUTE) * MINUTE);
  return new Intl.DateTimeFormat(opts.locale, {
    hour: opts.timeFormat === '12h' ? 'numeric' : '2-digit',
    minute: '2-digit',
    hour12: opts.timeFormat === '12h',
    timeZone: opts.timeZone,
  }).format(rounded);
}

/** "7 h 30 min" / "7 giờ 30 phút". */
export function formatDuration(minutes: number, locale: string): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  const [hu, mu] = locale === 'vi' ? ['giờ', 'phút'] : ['h', 'min'];
  if (h === 0) return `${m} ${mu}`;
  if (m === 0) return `${h} ${hu}`;
  return `${h} ${hu} ${m} ${mu}`;
}

export function formatCycles(cycles: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(
    // Floor so 4.96 never shows as a full 5.0; the epsilon guards against float noise just below a tenth.
    Math.floor(cycles * 10 + 1e-9) / 10,
  );
}

export function defaultTimeFormat(locale: string): TimeFormat {
  return locale === 'vi' ? '24h' : '12h';
}
