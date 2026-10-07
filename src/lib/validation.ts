// Zod schemas shared by forms (client) and Server Actions (server).
// Error messages are translation keys under `errors.*`.
import { z } from 'zod';
import {
  CYCLE_MAX,
  CYCLE_MIN,
  FALL_ASLEEP_MAX,
  FALL_ASLEEP_MIN,
  MAX_NIGHT_MINUTES,
} from './sleep';

export const localeSchema = z.enum(['en', 'vi']);
export const themeSchema = z.enum(['system', 'light', 'dark']);
export const timeFormatSchema = z.enum(['12h', '24h']);

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const timeZoneSchema = z.string().min(1).max(64).refine(isValidTimeZone, 'invalidTimeZone');

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'emailInvalid')
  .pipe(z.email('emailInvalid'));

export const passwordSchema = z.string().min(8, 'passwordShort').max(200, 'passwordLong');

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z
    .string()
    .trim()
    .max(80, 'nameLong')
    .optional()
    .transform((v) => (v ? v : null)),
  timezone: z.string().optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'passwordRequired').max(200),
});

export const cycleMinutesSchema = z.coerce.number().int().min(CYCLE_MIN, 'cycleRange').max(CYCLE_MAX, 'cycleRange');
export const fallAsleepMinutesSchema = z.coerce
  .number()
  .int()
  .min(FALL_ASLEEP_MIN, 'fallAsleepRange')
  .max(FALL_ASLEEP_MAX, 'fallAsleepRange');

export const sleepParamsSchema = z.object({
  cycleMinutes: cycleMinutesSchema,
  fallAsleepMinutes: fallAsleepMinutesSchema,
});

export const logSchema = z
  .object({
    bedAt: z.iso.datetime({ offset: true, message: 'dateInvalid' }).transform((v) => new Date(v)),
    wakeAt: z.iso.datetime({ offset: true, message: 'dateInvalid' }).transform((v) => new Date(v)),
    feeling: z
      .union([z.literal(''), z.coerce.number().int().min(1).max(5)])
      .optional()
      .transform((v) => (v === '' || v === undefined ? null : v)),
    notes: z
      .string()
      .max(1000, 'notesLong')
      .optional()
      .transform((v) => (v?.trim() ? v.trim() : null)),
    tagIds: z.array(z.uuid()).max(50).default([]),
  })
  .refine((v) => v.wakeAt.getTime() > v.bedAt.getTime(), { message: 'wakeBeforeBed', path: ['wakeAt'] })
  .refine((v) => v.wakeAt.getTime() - v.bedAt.getTime() <= MAX_NIGHT_MINUTES * 60_000, {
    message: 'nightTooLong',
    path: ['wakeAt'],
  });

export const tagNameSchema = z.string().trim().min(1, 'tagNameRequired').max(40, 'tagNameLong');

export const settingsSchema = z.object({
  cycleMinutes: cycleMinutesSchema,
  fallAsleepMinutes: fallAsleepMinutesSchema,
  timezone: timeZoneSchema,
  locale: localeSchema,
  theme: themeSchema,
  timeFormat: timeFormatSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'passwordRequired'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { message: 'passwordMismatch', path: ['confirmPassword'] });

/** First error message (a translation key) from a failed parse. */
export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'generic';
}

/** Error key per field, for showing messages next to inputs. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
