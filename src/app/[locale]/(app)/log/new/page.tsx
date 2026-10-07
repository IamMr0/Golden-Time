import type { Metadata } from 'next';
import { locale as rootLocale } from 'next/root-params';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { LogForm, LogFormCard } from '@/components/log-form';
import { Link } from '@/i18n/navigation';
import { lastNightTimes, toFormTimes } from '@/lib/log-view';
import { getRecentLogs } from '@/lib/queries';
import { requireUser } from '@/lib/session';
import { MAX_NIGHT_MINUTES, typicalTimes } from '@/lib/sleep';
import { getTagOptions } from '@/lib/tag-options';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('log');
  return { title: t('newTitle') };
}

export default async function NewLogPage({ searchParams }: PageProps<'/[locale]/log/new'>) {
  const t = await getTranslations('common');
  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/log" className="mb-6 inline-block font-bold underline decoration-2 underline-offset-2">
        ← {t('back')}
      </Link>
      <Suspense fallback={<div className="h-[40rem] border-3 border-gray-2 bg-gray-1" aria-hidden />}>
        <NewLog searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function parsePrefill(bed: unknown, wake: unknown): { bedAt: Date; wakeAt: Date } | null {
  if (typeof bed !== 'string' || typeof wake !== 'string') return null;
  const bedAt = new Date(bed);
  const wakeAt = new Date(wake);
  const gap = wakeAt.getTime() - bedAt.getTime();
  if (Number.isNaN(gap) || gap <= 0 || gap > MAX_NIGHT_MINUTES * 60_000) return null;
  return { bedAt, wakeAt };
}

/** Prefilled from the calculator's "Log this night" (?bed=&wake=) or from typical times. */
async function NewLog({ searchParams }: { searchParams: PageProps<'/[locale]/log/new'>['searchParams'] }) {
  const locale = await rootLocale();
  const user = await requireUser(locale);
  const query = await searchParams;
  const [t, tagOptions] = await Promise.all([getTranslations('log'), getTagOptions(user.id)]);
  const { timezone, timeFormat, cycleMinutes, fallAsleepMinutes } = user.settings;

  const prefill = parsePrefill(query.bed, query.wake);
  const times = prefill
    ? toFormTimes(prefill.bedAt, prefill.wakeAt, timezone)
    : lastNightTimes(typicalTimes(await getRecentLogs(user.id, 14), timezone), new Date(), timezone);

  return (
    <LogFormCard title={t('newTitle')}>
      <LogForm
        initial={{ ...times, feeling: null, notes: '', tagIds: [] }}
        tags={tagOptions}
        timeZone={timezone}
        timeFormat={timeFormat}
        params={{ cycleMinutes, fallAsleepMinutes }}
        paramsNote={t('usesSettings', { cycle: cycleMinutes, fallAsleep: fallAsleepMinutes })}
      />
    </LogFormCard>
  );
}
