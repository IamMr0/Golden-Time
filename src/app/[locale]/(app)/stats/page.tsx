import type { Metadata } from 'next';
import { locale as rootLocale } from 'next/root-params';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/page-header';
import { ChartPatterns, FeelingChart, NightsChart } from '@/components/stats-charts';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { Link } from '@/i18n/navigation';
import { getLogsSince } from '@/lib/queries';
import { requireUser } from '@/lib/session';
import { formatCycles, formatDuration } from '@/lib/sleep';
import { computeStats, MIN_LOGS_FOR_STATS, parseRange, rangeStart, STATS_RANGES, type GroupStat } from '@/lib/stats';
import { getTagOptions } from '@/lib/tag-options';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('stats');
  return { title: t('title') };
}

export default async function StatsPage({ searchParams }: PageProps<'/[locale]/stats'>) {
  const t = await getTranslations('stats');
  return (
    <>
      <PageHeader title={t('title')} />
      <Suspense fallback={<div className="h-[36rem] border-3 border-gray-2 bg-gray-1" aria-hidden />}>
        <StatsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function StatsContent({ searchParams }: { searchParams: PageProps<'/[locale]/stats'>['searchParams'] }) {
  const locale = await rootLocale();
  const user = await requireUser(locale);
  const range = parseRange((await searchParams).range);
  const since = rangeStart(range);

  const [t, logs, tagOptions] = await Promise.all([
    getTranslations('stats'),
    getLogsSince(user.id, since),
    getTagOptions(user.id),
  ]);
  const stats = computeStats(logs, user.settings.timezone);
  const tagLabels = new Map(tagOptions.map((o) => [o.id, o.label]));
  const num = (v: number, digits = 1) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v);

  const rangeSwitch = (
    <nav aria-label={t('rangeLabel')} className="mb-8 flex gap-2">
      {STATS_RANGES.map((days) => (
        <Link
          key={days}
          href={{ pathname: '/stats', query: { range: days } }}
          aria-current={days === range ? 'page' : undefined}
          className={cn(
            'border-3 border-line px-4 py-2 font-bold uppercase brutal-press',
            days === range ? 'bg-ink text-ink-inverse' : 'bg-surface',
          )}
        >
          {t('range', { days })}
        </Link>
      ))}
    </nav>
  );

  if (stats.count < MIN_LOGS_FOR_STATS) {
    return (
      <>
        {rangeSwitch}
        <Card className="p-8 text-center">
          <h2 className="text-2xl font-bold uppercase">{t('emptyTitle')}</h2>
          <p className="mx-auto mt-2 mb-6 max-w-md text-muted">{t('emptyBody', { count: stats.count })}</p>
          <Link href="/log" className={buttonClass('primary', 'lg')}>
            {t('emptyCta')}
          </Link>
        </Card>
      </>
    );
  }

  const { summary, feelingByWake } = stats;
  const { clean, mid } = feelingByWake;
  const diff = clean.avgFeeling !== null && mid.avgFeeling !== null ? clean.avgFeeling - mid.avgFeeling : null;
  const verdict =
    diff === null
      ? t('verdictNeedBoth')
      : diff >= 0.3
        ? t('verdictBetter', { diff: num(diff) })
        : diff <= -0.3
          ? t('verdictWorse', { diff: num(diff) })
          : t('verdictSame');

  return (
    <div className="space-y-10">
      <ChartPatterns />
      {rangeSwitch}

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SummaryCard label={t('avgAsleep')} value={formatDuration(summary.avgAsleepMinutes ?? 0, locale)} />
        <SummaryCard label={t('avgCycles')} value={formatCycles(summary.avgCycles ?? 0, locale)} />
        <SummaryCard
          label={t('consistency')}
          value={t('consistencyValue', { minutes: Math.round(summary.bedtimeStdDev ?? 0) })}
          hint={t('consistencyHint')}
        />
        <SummaryCard label={t('cleanShare')} value={`${Math.round((summary.cleanWakeShare ?? 0) * 100)}%`} highlight />
      </dl>

      <Card className="p-5 sm:p-6">
        <h2 className="text-2xl font-bold uppercase">{t('nightsTitle')}</h2>
        <p className="mt-1 mb-5 text-muted">{t('nightsIntro')}</p>
        <NightsChart nights={stats.nights} />
      </Card>

      {/* Side by side from xl, stacked below. */}
      <div className="grid gap-10 xl:grid-cols-2 xl:items-start">
        <Card className="p-5 sm:p-6">
          <h2 className="text-2xl font-bold uppercase">{t('feelingTitle')}</h2>
          <p className="mt-1 mb-5 text-muted">{t('feelingIntro')}</p>
          <FeelingChart clean={clean} mid={mid} />
          <p className="mt-5 border-t-3 border-line pt-4 text-lg font-bold">{verdict}</p>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-2xl font-bold uppercase">{t('tagsTitle')}</h2>
          <p className="mt-1 mb-5 text-muted">{t('tagsIntro')}</p>
          {stats.tagImpact.length === 0 ? (
            <p className="text-muted">{t('noTags')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse border-3 border-line text-sm">
                <thead>
                  <tr className="bg-ink text-left text-xs uppercase tracking-wider text-ink-inverse">
                    <th scope="col" className="px-3 py-2">{t('tag')}</th>
                    <th scope="col" className="px-3 py-2">{t('feeling')} · {t('with')}</th>
                    <th scope="col" className="px-3 py-2">{t('feeling')} · {t('without')}</th>
                    <th scope="col" className="px-3 py-2">{t('cycles')} · {t('with')}</th>
                    <th scope="col" className="px-3 py-2">{t('cycles')} · {t('without')}</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.tagImpact.map((row) => (
                    <tr key={row.tagId} className="border-t-2 border-line even:bg-gray-1">
                      <th scope="row" className="px-3 py-2 text-left font-bold">
                        {tagLabels.get(row.tagId) ?? '—'}
                        <span className="block text-xs font-normal text-muted">{t('nights', { count: row.with.nights })}</span>
                      </th>
                      <FeelingCell stat={row.with} other={row.without} num={num} />
                      <FeelingCell stat={row.without} num={num} />
                      <td className="px-3 py-2 font-mono tabular">{row.with.avgCycles === null ? '—' : num(row.with.avgCycles)}</td>
                      <td className="px-3 py-2 font-mono tabular">{row.without.avgCycles === null ? '—' : num(row.without.avgCycles)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, hint, highlight }: { label: string; value: string; hint?: string; highlight?: boolean }) {
  return (
    <Card highlight={highlight} className="p-4">
      <dt className="text-xs font-bold uppercase tracking-wider">{label}</dt>
      <dd className="mt-2 font-mono text-2xl font-bold tabular sm:text-3xl">{value}</dd>
      {hint && <p className={cn('mt-1 text-xs', highlight ? 'opacity-80' : 'text-muted')}>{hint}</p>}
    </Card>
  );
}

/** Feeling value with a small square bar out of 5; the "with" cell marks a better or worse value. */
function FeelingCell({ stat, other, num }: { stat: GroupStat; other?: GroupStat; num: (v: number) => string }) {
  if (stat.avgFeeling === null) return <td className="px-3 py-2 text-muted">—</td>;
  const delta = other?.avgFeeling != null ? stat.avgFeeling - other.avgFeeling : null;
  return (
    <td className="px-3 py-2">
      <span className="flex items-center gap-2">
        <span className="h-3 w-20 border-2 border-line bg-surface" aria-hidden>
          <span className="block h-full bg-ink" style={{ width: `${(stat.avgFeeling / 5) * 100}%` }} />
        </span>
        <span className="font-mono tabular">{num(stat.avgFeeling)}</span>
        {delta !== null && Math.abs(delta) >= 0.3 && (
          <span className="font-mono text-xs font-bold" aria-hidden>
            {delta > 0 ? '▲' : '▼'}
          </span>
        )}
      </span>
    </td>
  );
}
