import type { Metadata } from 'next';
import { locale as rootLocale } from 'next/root-params';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { LogForm, LogFormCard } from '@/components/log-form';
import { LogList } from '@/components/log-list';
import { PageHeader } from '@/components/page-header';
import { TipsCard } from '@/components/tips-card';
import { buttonClass } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { lastNightTimes } from '@/lib/log-view';
import { getLogsPage, getRecentLogs } from '@/lib/queries';
import { requireUser } from '@/lib/session';
import { typicalTimes } from '@/lib/sleep';
import { getTagOptions } from '@/lib/tag-options';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('log');
  return { title: t('title') };
}

export default async function LogPage({ searchParams }: PageProps<'/[locale]/log'>) {
  const t = await getTranslations('log');
  return (
    <>
      <PageHeader title={t('title')}>
        <Link href="/log/new" className={buttonClass('secondary')}>
          {t('addEntry')}
        </Link>
      </PageHeader>
      <Suspense fallback={<LogSkeleton />}>
        <LogContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function LogContent({ searchParams }: { searchParams: PageProps<'/[locale]/log'>['searchParams'] }) {
  const locale = await rootLocale();
  const user = await requireUser(locale);
  const query = await searchParams;
  const page = Math.max(1, Number(query.page) || 1);

  const [t, tt, tagOptions, recent, { logs, pageCount }] = await Promise.all([
    getTranslations('log'),
    getTranslations('tips'),
    getTagOptions(user.id),
    getRecentLogs(user.id, 14),
    getLogsPage(user.id, page),
  ]);
  const { timezone, timeFormat, cycleMinutes, fallAsleepMinutes } = user.settings;
  const typical = typicalTimes(recent, timezone);
  const tagLabels = new Map(tagOptions.map((o) => [o.id, o.label]));

  return (
    // From xl, the quick-add card and tips sit in a column beside the list.
    <div
      className={
        page === 1
          ? 'grid gap-12 xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] xl:items-start xl:gap-10'
          : 'space-y-12'
      }
    >
      {page === 1 && (
        <div className="space-y-8">
          <LogFormCard title={t('quickAddTitle')} intro={t('quickAddIntro')}>
          <LogForm
            // Reset the quick-add form after a save adds a new newest entry.
            key={logs[0]?.id ?? 'empty'}
            compact
            initial={{ ...lastNightTimes(typical, new Date(), timezone), feeling: null, notes: '', tagIds: [] }}
            tags={tagOptions}
            timeZone={timezone}
            timeFormat={timeFormat}
            params={{ cycleMinutes, fallAsleepMinutes }}
            paramsNote={t('usesSettings', { cycle: cycleMinutes, fallAsleep: fallAsleepMinutes })}
          />
          </LogFormCard>
          <TipsCard
            className="hidden xl:block"
            title={tt('logTitle')}
            tips={[tt('log1'), tt('log2'), tt('log3'), tt('log4')]}
          />
        </div>
      )}
      <LogList logs={logs} tagLabels={tagLabels} user={user} page={Math.min(page, pageCount)} pageCount={pageCount} />
    </div>
  );
}

function LogSkeleton() {
  return (
    <div className="grid gap-12 xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] xl:gap-10" aria-hidden>
      <div className="h-96 border-3 border-gray-2 bg-gray-1" />
      <div className="h-64 border-3 border-gray-2 bg-gray-1" />
    </div>
  );
}
