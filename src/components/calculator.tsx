'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState, useTransition } from 'react';
import { saveSleepDefaults } from '@/actions/settings';
import { Link } from '@/i18n/navigation';
import { CALCULATOR_TABS, type CalculatorTab } from '@/lib/calculator-tabs';
import { GUEST_COOKIE, ONE_YEAR, serializeGuestParams } from '@/lib/cookies';
import {
  bedtimesForWakeTime,
  CYCLE_MAX,
  CYCLE_MIN,
  FALL_ASLEEP_MAX,
  FALL_ASLEEP_MIN,
  formatClock,
  formatDuration,
  lateNight,
  localTimeZone,
  nextOccurrence,
  STEP_MINUTES,
  wakeTimesForBedtime,
  type CycleOption,
  type SleepParams,
  type TimeFormat,
} from '@/lib/sleep';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { cn } from './ui/cn';
import { Stamp } from './ui/stamp';
import { Stepper } from './ui/stepper';
import { Tabs } from './ui/tabs';
import { TimePicker } from './ui/time-picker';
import { useToast } from './ui/toast';
import { useNow } from './use-now';


type Props = {
  initialTab: CalculatorTab;
  initialParams: SleepParams;
  timeFormat: TimeFormat;
  /** User's saved zone; null for guests, who use the browser's zone */
  timeZone: string | null;
  signedIn: boolean;
  /** Extra box (tips) shown under the results */
  tips?: React.ReactNode;
};

export function Calculator({ initialTab, initialParams, timeFormat, timeZone, signedIn, tips }: Props) {
  const t = useTranslations('calculator');
  const tc = useTranslations('common');
  const locale = useLocale();
  const toast = useToast();
  const now = useNow();

  const [tab, setTab] = useState<CalculatorTab>(initialTab);
  const [params, setParams] = useState<SleepParams>(initialParams);
  const [savedParams, setSavedParams] = useState<SleepParams>(initialParams);
  const [wakeClock, setWakeClock] = useState('07:00');
  const [bedClock, setBedClock] = useState('23:00');
  const [saving, startSaving] = useTransition();

  // Guests and the server render without a zone until the browser's clock is known.
  const zone = timeZone ?? (now ? localTimeZone() : 'UTC');
  const fmt = (d: Date) => formatClock(d, { timeZone: zone, timeFormat, locale });

  const changeTab = (next: CalculatorTab) => {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', next);
    window.history.replaceState(null, '', url);
  };

  const changeParams = (next: SleepParams) => {
    setParams(next);
    if (!signedIn) {
      document.cookie = `${GUEST_COOKIE}=${serializeGuestParams(next)}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    }
  };

  const dirty =
    signedIn &&
    (params.cycleMinutes !== savedParams.cycleMinutes || params.fallAsleepMinutes !== savedParams.fallAsleepMinutes);

  const saveDefaults = () =>
    startSaving(async () => {
      const result = await saveSleepDefaults(params);
      if (result.ok) {
        setSavedParams(params);
        toast(t('savedDefault'));
      }
    });

  const results = useMemo(() => {
    if (!now) return null;
    if (tab === 'wake') {
      const wakeAt = nextOccurrence(wakeClock, now, zone);
      return { kind: 'list' as const, heading: t('bedResults'), anchor: wakeAt, mode: 'bed' as const, options: bedtimesForWakeTime(wakeAt, params) };
    }
    if (tab === 'bed') {
      const bedAt = nextOccurrence(bedClock, now, zone);
      return { kind: 'list' as const, heading: t('wakeResults'), anchor: bedAt, mode: 'wake' as const, options: wakeTimesForBedtime(bedAt, params) };
    }
    if (tab === 'now') {
      return { kind: 'list' as const, heading: t('wakeResults'), anchor: now, mode: 'wake' as const, options: wakeTimesForBedtime(now, params) };
    }
    return { kind: 'late' as const, result: lateNight(now, nextOccurrence(wakeClock, now, zone), params) };
  }, [now, tab, wakeClock, bedClock, zone, params, t]);

  const tabs = CALCULATOR_TABS.map((id) => ({ id, label: t(`tabs.${id}`) }));

  return (
    // Stacked on small screens; from xl, tabs and inputs sit in a sticky left column beside the results.
    <div className="grid gap-8 xl:grid-cols-[minmax(22rem,26rem)_minmax(0,1fr)] xl:items-start xl:gap-10">
      <div className="space-y-6">
        <Tabs
          tabs={tabs}
          value={tab}
          onChange={changeTab}
          label={t('tabsLabel')}
          idPrefix="calc"
          className="grid-cols-2 sm:grid-cols-4 xl:grid-cols-2"
        />
        <Card className="space-y-5 p-5 sm:p-6">
          {tab === 'wake' && (
            <InputRow label={t('wakeInput')} id="wake-time">
              <TimePicker id="wake-time" label={t('wakeInput')} value={wakeClock} onChange={setWakeClock} timeFormat={timeFormat} minuteStep={5} />
            </InputRow>
          )}
          {tab === 'bed' && (
            <InputRow label={t('bedInput')} id="bed-time">
              <TimePicker id="bed-time" label={t('bedInput')} value={bedClock} onChange={setBedClock} timeFormat={timeFormat} minuteStep={5} />
            </InputRow>
          )}
          {tab === 'now' && (
            <p className="text-lg font-medium">
              {t('nowInput', { time: now ? fmt(now) : '—:—' })}
            </p>
          )}
          {tab === 'late' && (
            <>
              <p className="text-muted">{t('lateIntro')}</p>
              <InputRow label={t('lateInput')} id="late-time">
                <TimePicker id="late-time" label={t('lateInput')} value={wakeClock} onChange={setWakeClock} timeFormat={timeFormat} minuteStep={5} />
              </InputRow>
            </>
          )}

          <details className="group border-t-3 border-line pt-4">
            <summary className="cursor-pointer list-none text-sm font-bold uppercase tracking-wider">
              <span className="mr-2 inline-block transition-transform group-open:rotate-90" aria-hidden>
                ▸
              </span>
              {t('adjust')}{' '}
              <span className="ml-2 font-mono font-normal normal-case tabular text-muted">
                C = {params.cycleMinutes} {tc('min')} · L = {params.fallAsleepMinutes} {tc('min')}
              </span>
            </summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:gap-8 xl:grid-cols-1 xl:gap-4">
              <Stepper
                label={t('cycleLength')}
                value={params.cycleMinutes}
                onChange={(v) => changeParams({ ...params, cycleMinutes: v })}
                min={CYCLE_MIN}
                max={CYCLE_MAX}
                step={STEP_MINUTES}
                unit={tc('min')}
                decreaseLabel={tc('decrease')}
                increaseLabel={tc('increase')}
              />
              <Stepper
                label={t('fallAsleep')}
                value={params.fallAsleepMinutes}
                onChange={(v) => changeParams({ ...params, fallAsleepMinutes: v })}
                min={FALL_ASLEEP_MIN}
                max={FALL_ASLEEP_MAX}
                step={STEP_MINUTES}
                unit={tc('min')}
                decreaseLabel={tc('decrease')}
                increaseLabel={tc('increase')}
              />
            </div>
            {dirty && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="font-bold">{t('saveDefault')}</span>
                <Button size="sm" onClick={saveDefaults} disabled={saving}>
                  {saving ? tc('saving') : t('saveDefaultButton')}
                </Button>
              </div>
            )}
          </details>
        </Card>

        <p className="text-sm text-muted">
          {t('footnote', { minutes: params.fallAsleepMinutes })}{' '}
          <Link href="/learn/when-to-wake" className="font-bold text-ink underline decoration-2 underline-offset-2">
            {t('footnoteLink')}
          </Link>
        </p>
        <HowItWorks tab={tab} params={params} />
      </div>

      <section id="calc-panel" role="tabpanel" aria-labelledby={`calc-tab-${tab}`} className="min-w-0">
        {!results && <ResultsSkeleton />}

        {results?.kind === 'list' && (
          <div>
            <h2 id="calc-results-heading" className="mb-4 text-xl font-bold uppercase">
              {results.heading}
            </h2>
            <ul aria-labelledby="calc-results-heading" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {results.options.map((option) => {
                const night =
                  results.mode === 'bed'
                    ? { bed: option.time, wake: results.anchor }
                    : { bed: results.anchor, wake: option.time };
                return (
                  <li key={option.cycles}>
                    <ResultCard option={option} display={fmt(option.time)} night={signedIn ? night : null} />
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {results?.kind === 'late' && now && (
          <LateNightCard result={results.result} display={fmt} now={now} signedIn={signedIn} />
        )}
        {tips && <div className="mt-8">{tips}</div>}
      </section>
    </div>
  );
}

/** The formula behind the current tab, with the user's own C and L. Wide screens only. */
function HowItWorks({ tab, params }: { tab: CalculatorTab; params: SleepParams }) {
  const t = useTranslations('calculator');
  const tl = useTranslations('labels');
  const values = { cycle: params.cycleMinutes, fallAsleep: params.fallAsleepMinutes };
  const formula = {
    wake: t('howWake', values),
    bed: t('howBed', values),
    now: t('howNow', values),
    late: t('howLate', values),
  }[tab];
  const labels: [string, string][] = [
    ['6 · 5', tl('best')],
    ['4', tl('ok')],
    ['3', tl('short')],
    ['2', tl('emergency')],
    ['1', tl('nap')],
  ];
  return (
    <Card className="hidden xl:block">
      <h2 className="border-b-3 border-line px-5 py-3 text-sm font-bold uppercase tracking-widest">{t('howTitle')}</h2>
      <p className="px-5 py-4 font-mono text-sm leading-relaxed">{formula}</p>
      <div className="border-t-2 border-gray-1 px-5 py-4">
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">{t('howLabels')}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {labels.map(([cycles, label]) => (
            <div key={cycles} className="contents">
              <dt className="font-mono font-bold tabular">{cycles}</dt>
              <dd>{label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}

function InputRow({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label htmlFor={id} className="text-lg font-bold">
        {label}
      </label>
      {children}
    </div>
  );
}

function logHref(night: { bed: Date; wake: Date }) {
  return { pathname: '/log/new', query: { bed: night.bed.toISOString(), wake: night.wake.toISOString() } } as const;
}

/** Small outlined action; on a gold card it uses the accent's text colour. */
function smallAction(highlight: boolean) {
  return cn(
    'border-2 px-2 py-1 text-xs font-bold uppercase',
    highlight ? 'border-accent-ink hover:bg-accent-ink hover:text-accent' : 'border-line hover:bg-gray-1',
  );
}

function CopyButton({ text, highlight }: { text: string; highlight: boolean }) {
  const t = useTranslations('calculator');
  const tc = useTranslations('common');
  const toast = useToast();
  return (
    <button
      type="button"
      aria-label={t('copyTime', { time: text })}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          toast(tc('copied', { time: text }));
        } catch {
          /* clipboard blocked: nothing to do */
        }
      }}
      className={smallAction(highlight)}
    >
      {tc('copy')}
    </button>
  );
}

function ResultCard({
  option,
  display,
  night,
}: {
  option: CycleOption;
  display: string;
  night: { bed: Date; wake: Date } | null;
}) {
  const t = useTranslations('calculator');
  const tl = useTranslations('labels');
  const locale = useLocale();
  const best = option.label === 'best';

  return (
    <Card highlight={best} className="relative flex h-full flex-col p-5">
      {best && <Stamp tone="ink" className="absolute -top-3 right-4">{tl('best')}</Stamp>}
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-widest">{t('cycles', { count: option.cycles })}</span>
        {!best && (
          <span className="border-2 border-line px-1.5 text-xs font-bold uppercase">{tl(option.label)}</span>
        )}
      </div>
      <BigTime text={display} className="my-3 text-5xl sm:text-6xl lg:text-5xl xl:text-6xl" />
      <p className={cn('text-sm', best ? 'opacity-80' : 'text-muted')}>
        {t('sleepTotal', { duration: formatDuration(option.sleepMinutes, locale) })}
      </p>
      <div className="mt-4 flex flex-wrap gap-2 pt-1">
        <CopyButton text={display} highlight={best} />
        {night && (
          <Link href={logHref(night)} className={smallAction(best)}>
            {t('logNight')}
          </Link>
        )}
      </div>
    </Card>
  );
}

function LateNightCard({
  result,
  display,
  now,
  signedIn,
}: {
  result: ReturnType<typeof lateNight>;
  display: (d: Date) => string;
  now: Date;
  signedIn: boolean;
}) {
  const t = useTranslations('calculator');
  const tl = useTranslations('labels');
  const locale = useLocale();

  if (result.kind === 'stay-up') {
    return (
      <Card className="p-6 sm:p-8">
        <Stamp>{t('stayUpTitle')}</Stamp>
        <p className="mt-4 max-w-xl text-lg">
          {t('stayUpBody', { duration: formatDuration(result.minutesLeft, locale) })}
        </p>
      </Card>
    );
  }

  const time = display(result.alarm);
  const best = result.label === 'best';
  return (
    <Card highlight={best} className="relative p-6 sm:p-8">
      <Stamp tone="ink" className="absolute -top-3 right-6">
        {tl(result.label)}
      </Stamp>
      <p className="text-sm font-bold uppercase tracking-widest">{t('lateSetAlarm')}</p>
      <BigTime text={time} className="my-3 text-6xl sm:text-7xl" />
      <p className="text-lg">
        {t('lateSummary', {
          cycles: t('cycles', { count: result.cycles }),
          duration: formatDuration(result.sleepMinutes, locale),
        })}
      </p>
      {result.capped && <p className={cn('mt-3', best ? 'opacity-80' : 'text-muted')}>{t('lateCapped')}</p>}
      {!best && <p className="mt-3 max-w-xl text-muted">{t('fiveBetter')}</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        <CopyButton text={time} highlight={best} />
        {signedIn && (
          <Link href={logHref({ bed: now, wake: result.alarm })} className={smallAction(best)}>
            {t('logNight')}
          </Link>
        )}
      </div>
    </Card>
  );
}

/** A big clock time; a 12h period ("PM") is set smaller so the time never wraps. */
function BigTime({ text, className }: { text: string; className: string }) {
  const match = /^([\d:.]+)\s*(\S.*)?$/.exec(text);
  return (
    <p className={cn('font-mono font-bold leading-none whitespace-nowrap tabular', className)}>
      {match ? match[1] : text}
      {match?.[2] && <span className="ml-2 text-[0.45em]">{match[2]}</span>}
    </p>
  );
}

function ResultsSkeleton() {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="h-44 border-3 border-gray-2 bg-gray-1" />
      ))}
    </ul>
  );
}
