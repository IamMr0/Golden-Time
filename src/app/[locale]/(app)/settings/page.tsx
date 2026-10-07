import type { Metadata } from 'next';
import { locale as rootLocale } from 'next/root-params';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/page-header';
import { AccountForms, PreferencesForm, TagManager } from '@/components/settings-forms';
import { requireUser } from '@/lib/session';
import { getTagOptions } from '@/lib/tag-options';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('title') };
}

export default async function SettingsPage({ searchParams }: PageProps<'/[locale]/settings'>) {
  const t = await getTranslations('settings');
  return (
    <>
      <PageHeader title={t('title')} />
      <Suspense fallback={<div className="h-[48rem] border-3 border-gray-2 bg-gray-1" aria-hidden />}>
        <SettingsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function timeZoneList(current: string): string[] {
  const zones = Intl.supportedValuesOf('timeZone');
  return zones.includes(current) ? zones : [current, ...zones];
}

async function SettingsContent({ searchParams }: { searchParams: PageProps<'/[locale]/settings'>['searchParams'] }) {
  const locale = await rootLocale();
  const user = await requireUser(locale);
  const [{ saved }, tags] = await Promise.all([searchParams, getTagOptions(user.id)]);

  return (
    // Preferences on the left, tags and account on the right from xl.
    <div className="grid gap-8 xl:grid-cols-2 xl:items-start">
      <PreferencesForm settings={user.settings} timeZones={timeZoneList(user.settings.timezone)} justSaved={saved === '1'} />
      <div className="space-y-8">
        <TagManager tags={tags} />
        <AccountForms email={user.email} />
      </div>
    </div>
  );
}
