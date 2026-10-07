import 'server-only';
import { isLocale, routing, type Locale } from '@/i18n/routing';

/** The page's locale, sent as a hidden field (root params are not available in actions). */
export function formLocale(formData: FormData, field = 'locale'): Locale {
  const value = formData.get(field);
  return isLocale(value) ? value : routing.defaultLocale;
}

/** Only same-site paths like "/log?page=2" are allowed as return targets. */
export function safeNextPath(value: FormDataEntryValue | null): string | null {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return null;
  }
  return value;
}

export function isUniqueViolation(error: unknown): boolean {
  let e: unknown = error;
  // Drizzle wraps driver errors; walk the cause chain.
  for (let i = 0; i < 4 && e; i++) {
    if (typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === '23505') return true;
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}
