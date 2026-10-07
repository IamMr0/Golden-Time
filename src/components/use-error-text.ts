'use client';

import { useTranslations } from 'next-intl';

/** Turns an error key from a Server Action or Zod schema into text, falling back to a generic message. */
export function useErrorText() {
  const t = useTranslations('errors');
  return (key: string) => (t.has(key as 'generic') ? t(key as 'generic') : t('generic'));
}
