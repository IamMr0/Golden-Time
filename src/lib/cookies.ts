// Cookie names and parsing shared by server and client code.
import { clampParams, DEFAULT_CYCLE_MINUTES, DEFAULT_FALL_ASLEEP_MINUTES, type SleepParams } from './sleep';

export const THEME_COOKIE = 'theme';
export const GUEST_COOKIE = 'gt_guest';
export const LOCALE_COOKIE = 'NEXT_LOCALE';
export const ONE_YEAR = 60 * 60 * 24 * 365;

export type Theme = 'system' | 'light' | 'dark';

export function parseTheme(value: string | undefined): Theme {
  return value === 'light' || value === 'dark' ? value : 'system';
}

/** Guest C and L, stored as "90.15". Falls back to the defaults. */
export function parseGuestParams(value: string | undefined): SleepParams {
  const [c, l] = (value ?? '').split('.').map(Number);
  if (!Number.isFinite(c) || !Number.isFinite(l)) {
    return { cycleMinutes: DEFAULT_CYCLE_MINUTES, fallAsleepMinutes: DEFAULT_FALL_ASLEEP_MINUTES };
  }
  return clampParams({ cycleMinutes: c, fallAsleepMinutes: l });
}

export function serializeGuestParams(params: SleepParams): string {
  return `${params.cycleMinutes}.${params.fallAsleepMinutes}`;
}
