import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { locale as rootLocale } from 'next/root-params';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { isUuid } from '@/actions/util';
import { LogForm, LogFormCard } from '@/components/log-form';
import { Link } from '@/i18n/navigation';
import { toFormTimes } from '@/lib/log-view';
import { getLog } from '@/lib/queries';
import { requireUser } from '@/lib/session';
import { getTagOptions } from '@/lib/tag-options';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('log');
  return { title: t('editTitle') };
}

export default async function EditLogPage({ params }: PageProps<'/[locale]/log/[id]'>) {
  const t = await getTranslations('common');
  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/log" className="mb-6 inline-block font-bold underline decoration-2 underline-offset-2">
        ← {t('back')}
      </Link>
      <Suspense fallback={<div className="h-[40rem] border-3 border-gray-2 bg-gray-1" aria-hidden />}>
        <EditLog params={params} />
      </Suspense>
    </div>
  );
}

/** Only the owner's entries load: getLog filters by the session's user id. */
async function EditLog({ params }: { params: PageProps<'/[locale]/log/[id]'>['params'] }) {
  const locale = await rootLocale();
  const user = await requireUser(locale);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const log = await getLog(user.id, id);
  if (!log) notFound();

  const [t, tagOptions] = await Promise.all([getTranslations('log'), getTagOptions(user.id)]);
  const { timezone, timeFormat } = user.settings;

  return (
    <LogFormCard title={t('editTitle')}>
      <LogForm
        id={log.id}
        initial={{
          ...toFormTimes(log.bedAt, log.wakeAt, timezone),
          feeling: log.feeling,
          notes: log.notes ?? '',
          tagIds: log.tagIds,
        }}
        tags={tagOptions}
        timeZone={timezone}
        timeFormat={timeFormat}
        params={{ cycleMinutes: log.cycleMinutes, fallAsleepMinutes: log.fallAsleepMinutes }}
        paramsNote={t('usesEntry', { cycle: log.cycleMinutes, fallAsleep: log.fallAsleepMinutes })}
      />
    </LogFormCard>
  );
}
