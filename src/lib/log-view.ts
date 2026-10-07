// Helpers that turn stored rows into what the log pages show.
import type { Tag } from '@/db/schema';
import { nightDate, shiftDate, zonedClock, zonedDate } from './sleep';

/** Monday of the week a "yyyy-MM-dd" date falls in. */
export function weekStart(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return shiftDate(dateStr, -((dow + 6) % 7));
}

/** Groups rows (already sorted newest first) by the week of their night. */
export function groupByWeek<T extends { bedAt: Date }>(rows: T[], timeZone: string): { week: string; rows: T[] }[] {
  const groups: { week: string; rows: T[] }[] = [];
  for (const row of rows) {
    const week = weekStart(nightDate(row.bedAt, timeZone));
    const last = groups.at(-1);
    if (last?.week === week) last.rows.push(row);
    else groups.push({ week, rows: [row] });
  }
  return groups;
}

/** "Mon, 7 Oct" for a "yyyy-MM-dd" date, in the active locale. */
export function formatDay(dateStr: string, locale: string, withYear = false): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function tagLabel(tag: Pick<Tag, 'key' | 'name'>, translateKey: (key: string) => string): string {
  return tag.key ? translateKey(tag.key) : (tag.name ?? '');
}

/** Wall-clock form values for a stored night. */
export function toFormTimes(bedAt: Date, wakeAt: Date, timeZone: string) {
  return {
    bedDate: zonedDate(bedAt, timeZone),
    bedClock: zonedClock(bedAt, timeZone),
    wakeDate: zonedDate(wakeAt, timeZone),
    wakeClock: zonedClock(wakeAt, timeZone),
  };
}

/**
 * Form values for "last night" from typical clocks: wake today, bed the
 * evening before (or today when the typical bedtime is after midnight).
 */
export function lastNightTimes(typical: { bed: string; wake: string }, now: Date, timeZone: string) {
  const today = zonedDate(now, timeZone);
  const bedAfterMidnight = typical.bed < '12:00';
  return {
    bedDate: bedAfterMidnight ? today : shiftDate(today, -1),
    bedClock: typical.bed,
    wakeDate: today,
    wakeClock: typical.wake,
  };
}
