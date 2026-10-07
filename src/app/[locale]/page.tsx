import { cookies } from 'next/headers';
import { locale as rootLocale } from 'next/root-params';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Calculator } from '@/components/calculator';
import { PageHeader } from '@/components/page-header';
import { TipsCard } from '@/components/tips-card';
import { parseTab } from '@/lib/calculator-tabs';
import { GUEST_COOKIE, parseGuestParams } from '@/lib/cookies';
import { getCurrentUser } from '@/lib/session';
import { defaultTimeFormat } from '@/lib/sleep';

export default async function CalculatorPage({ searchParams }: PageProps<'/[locale]'>) {
  const t = await getTranslations('calculator');
  return (
    <>
      <PageHeader title={t('title')} intro={t('intro')} />
      <Suspense fallback={<CalculatorFallback />}>
        <CalculatorLoader searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** Reads cookies, session and the URL, so it renders at request time. */
async function CalculatorLoader({ searchParams }: { searchParams: PageProps<'/[locale]'>['searchParams'] }) {
  const [query, user, cookieStore, locale, tt] = await Promise.all([
    searchParams,
    getCurrentUser(),
    cookies(),
    rootLocale(),
    getTranslations('tips'),
  ]);
  const tab = parseTab(query.tab);
  const params = user
    ? { cycleMinutes: user.settings.cycleMinutes, fallAsleepMinutes: user.settings.fallAsleepMinutes }
    : parseGuestParams(cookieStore.get(GUEST_COOKIE)?.value);

  return (
    <Calculator
      // Pages stay mounted between navigations; a new ?tab= from a link must reset the calculator.
      key={tab}
      initialTab={tab}
      initialParams={params}
      timeFormat={user?.settings.timeFormat ?? defaultTimeFormat(locale)}
      timeZone={user?.settings.timezone ?? null}
      signedIn={Boolean(user)}
      tips={
        <TipsCard
          columns
          title={tt('sleepTitle')}
          tips={[tt('sleep1'), tt('sleep2'), tt('sleep3'), tt('sleep4'), tt('sleep5'), tt('sleep6')]}
        />
      }
    />
  );
}

function CalculatorFallback() {
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(22rem,26rem)_minmax(0,1fr)] xl:gap-10" aria-hidden>
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3 xl:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-12 border-3 border-gray-2 bg-gray-1" />
          ))}
        </div>
        <div className="h-36 border-3 border-gray-2 bg-gray-1" />
      </div>
      <div className="grid content-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-44 border-3 border-gray-2 bg-gray-1" />
        ))}
      </div>
    </div>
  );
}
