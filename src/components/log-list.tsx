import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { CurrentUser } from '@/lib/session';
import { formatDay, groupByWeek } from '@/lib/log-view';
import type { LogWithTags } from '@/lib/queries';
import { formatClock, formatCycles, nightDate, scoreNight } from '@/lib/sleep';
import { DeleteLogButton } from './delete-log-button';
import { RatingDisplay } from './ui/rating';
import { TagChip } from './ui/tag-chip';

type Props = {
  logs: LogWithTags[];
  tagLabels: Map<string, string>;
  user: CurrentUser;
  page: number;
  pageCount: number;
};

/** Log entries grouped by week, newest first. */
export async function LogList({ logs, tagLabels, user, page, pageCount }: Props) {
  const t = await getTranslations('log');
  const locale = await getLocale();
  const { timezone: timeZone, timeFormat } = user.settings;
  const clock = (d: Date) => formatClock(d, { timeZone, timeFormat, locale });

  if (logs.length === 0) {
    return <p className="border-3 border-dashed border-line p-6 text-center text-muted">{t('empty')}</p>;
  }

  return (
    <div className="space-y-8">
      {groupByWeek(logs, timeZone).map((group) => (
        <section key={group.week} aria-labelledby={`week-${group.week}`}>
          <h3 id={`week-${group.week}`} className="mb-3 text-sm font-bold uppercase tracking-widest text-muted">
            {t('week', { date: formatDay(group.week, locale, true) })}
          </h3>
          <ul className="border-3 border-line bg-surface shadow-brutal">
            {group.rows.map((log) => {
              const score = scoreNight(log.bedAt, log.wakeAt, log);
              const date = nightDate(log.bedAt, timeZone);
              return (
                <li key={log.id} className="flex items-stretch border-b-2 border-line last:border-b-0 hover:bg-gray-1">
                  <Link
                    href={`/log/${log.id}`}
                    className="grid flex-1 grid-cols-[6.5rem_1fr] items-center gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[7rem_12rem_5rem_5.5rem_1fr]"
                  >
                    <span className="font-bold">{formatDay(date, locale)}</span>
                    <span className="font-mono tabular">
                      {clock(log.bedAt)} → {clock(log.wakeAt)}
                    </span>
                    <span className="font-mono tabular" title={score.cleanWake ? t('cleanWake') : t('midCycle')}>
                      <span className="sr-only">{t('cycles')}: </span>
                      {formatCycles(score.cycles, locale)}
                      {score.cleanWake ? ' ✓' : ' ~'}
                    </span>
                    <span>
                      <RatingDisplay
                        value={log.feeling}
                        label={log.feeling ? t('feelingLabel', { value: log.feeling }) : t('noFeeling')}
                      />
                    </span>
                    <span className="col-span-2 flex flex-wrap gap-1 sm:col-span-1">
                      {log.tagIds.map((id) =>
                        tagLabels.has(id) ? <TagChip key={id} label={tagLabels.get(id)!} selected={false} /> : null,
                      )}
                    </span>
                  </Link>
                  <DeleteLogButton id={log.id} dateLabel={formatDay(date, locale, true)} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {pageCount > 1 && (
        <nav className="flex items-center justify-between gap-4" aria-label={t('page', { page, pageCount })}>
          {page > 1 ? (
            <Link href={{ pathname: '/log', query: { page: page - 1 } }} className="border-3 border-line bg-surface px-4 py-2 font-bold uppercase brutal-press">
              ← {t('prev')}
            </Link>
          ) : (
            <span />
          )}
          <span className="font-mono tabular">{t('page', { page, pageCount })}</span>
          {page < pageCount ? (
            <Link href={{ pathname: '/log', query: { page: page + 1 } }} className="border-3 border-line bg-surface px-4 py-2 font-bold uppercase brutal-press">
              {t('next')} →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
