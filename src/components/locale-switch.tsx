'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { locales, type Locale } from '@/i18n/routing';
import { cn } from './ui/cn';

function Switch() {
  const t = useTranslations('nav');
  const locale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const go = (next: Locale) => {
    const query = Object.fromEntries(searchParams.entries());
    // next-intl sets the NEXT_LOCALE cookie, so the choice is remembered.
    router.replace({ pathname, query }, { locale: next, scroll: false });
  };

  return (
    <div role="radiogroup" aria-label={t('language')} className="flex border-2 border-line">
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={locale === l}
          lang={l}
          onClick={() => locale !== l && go(l)}
          className={cn(
            'h-8 px-2 text-xs font-bold uppercase',
            locale === l ? 'bg-ink text-ink-inverse' : 'bg-surface text-ink hover:bg-gray-1',
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

/** Language switch that keeps you on the same page (and query). */
export function LocaleSwitch() {
  return (
    <Suspense fallback={<div className="h-9 w-[4.5rem] border-2 border-line" />}>
      <Switch />
    </Suspense>
  );
}
