'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { GroupStat, NightPoint } from '@/lib/stats';
import { formatCycles, formatDuration } from '@/lib/sleep';

// Chart theme: square bars, 2px ink axes, and a stripe pattern instead of a second colour.
const INK = 'var(--ink)';
const ACCENT = 'var(--accent)';
const LINE = 'var(--line)';
const STRIPES = 'url(#gt-stripes)';
const axis = { stroke: LINE, strokeWidth: 2 };
const tick = { fill: INK, fontSize: 12, fontFamily: 'var(--font-mono)' };

/** Pattern defs live in their own zero-size SVG; url(#id) works across SVGs in one document. */
export function ChartPatterns() {
  return (
    <svg width="0" height="0" aria-hidden className="absolute">
      <defs>
        <pattern id="gt-stripes" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="var(--surface)" />
          {/* Thin muted stripes: full-contrast stripes shimmer on screen. */}
          <rect width="3" height="8" fill="var(--muted)" />
        </pattern>
      </defs>
    </svg>
  );
}

function TooltipBox({ children }: { children: React.ReactNode }) {
  return <div className="border-3 border-line bg-surface px-3 py-2 text-sm text-ink shadow-brutal-sm">{children}</div>;
}

function shortDate(dateStr: string, locale: string) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

const BOUNDARIES_H = [4.5, 6, 7.5, 9];

export function NightsChart({ nights }: { nights: NightPoint[] }) {
  const t = useTranslations('stats');
  const tl = useTranslations('log');
  const locale = useLocale();
  const data = nights.map((n) => ({ ...n, hours: n.asleepMinutes / 60, label: shortDate(n.date, locale) }));
  const maxHours = Math.max(10, ...data.map((d) => Math.ceil(d.hours)));

  return (
    <div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap="20%">
            <CartesianGrid vertical={false} stroke="var(--gray-2)" strokeDasharray="0" />
            <XAxis dataKey="label" axisLine={axis} tickLine={axis} tick={tick} interval="preserveStartEnd" minTickGap={12} />
            <YAxis
              domain={[0, maxHours]}
              ticks={[0, 1.5, 3, 4.5, 6, 7.5, 9]}
              tickFormatter={(h: number) => `${h}h`}
              axisLine={axis}
              tickLine={axis}
              tick={tick}
            />
            {BOUNDARIES_H.map((h) => (
              <ReferenceLine key={h} y={h} stroke={LINE} strokeWidth={1.5} strokeDasharray="6 4" ifOverflow="extendDomain" />
            ))}
            <Tooltip
              cursor={{ fill: 'var(--gray-1)' }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!active || !p) return null;
                return (
                  <TooltipBox>
                    <p className="font-bold">{p.label}</p>
                    <p className="font-mono tabular">
                      {t('tooltipAsleep', {
                        duration: formatDuration(p.asleepMinutes, locale),
                        cycles: formatCycles(p.cycles, locale),
                      })}
                    </p>
                    <p>{p.cleanWake ? tl('cleanWake') : tl('midCycle')}</p>
                  </TooltipBox>
                );
              }}
            />
            <Bar dataKey="hours" isAnimationActive={false} stroke={LINE} strokeWidth={2} radius={0}>
              {data.map((d) => (
                <Cell key={d.id} fill={d.cleanWake ? ACCENT : STRIPES} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Legend />
    </div>
  );
}

function Legend() {
  const t = useTranslations('stats');
  return (
    <div className="mt-3 flex flex-wrap gap-5 text-sm">
      <span className="flex items-center gap-2">
        <span className="h-4 w-4 border-2 border-line bg-accent" aria-hidden />
        {t('legendClean')}
      </span>
      <span className="flex items-center gap-2">
        <svg width="16" height="16" aria-hidden className="border-2 border-line">
          <rect width="16" height="16" fill={STRIPES} />
        </svg>
        {t('legendMid')}
      </span>
      <span className="flex items-center gap-2">
        <span className="w-6 border-t-2 border-dashed border-line" aria-hidden />
        4h30 · 6h · 7h30 · 9h
      </span>
    </div>
  );
}

export function FeelingChart({ clean, mid }: { clean: GroupStat; mid: GroupStat }) {
  const t = useTranslations('stats');
  const locale = useLocale();
  const fmt = (v: number | null) =>
    v === null ? '—' : new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(v);
  const data = [
    { key: 'clean', name: t('cleanWakes'), feeling: clean.avgFeeling ?? 0, raw: clean },
    { key: 'mid', name: t('midWakes'), feeling: mid.avgFeeling ?? 0, raw: mid },
  ];

  return (
    <div className="@container">
    <div className="grid items-end gap-6 @xl:grid-cols-[1fr_14rem]">
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 24, right: 8, bottom: 0, left: -16 }} barCategoryGap="30%">
            <CartesianGrid vertical={false} stroke="var(--gray-2)" />
            <XAxis dataKey="name" axisLine={axis} tickLine={axis} tick={{ ...tick, fontFamily: 'var(--font-display)', fontWeight: 700 }} />
            <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} axisLine={axis} tickLine={axis} tick={tick} />
            <Bar
              dataKey="feeling"
              isAnimationActive={false}
              stroke={LINE}
              strokeWidth={2}
              radius={0}
              label={{ position: 'top', fill: INK, fontFamily: 'var(--font-mono)', fontWeight: 700, formatter: (v: unknown) => fmt(Number(v) || null) }}
            >
              <Cell fill={ACCENT} />
              <Cell fill={STRIPES} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <dl className="space-y-3 text-sm">
        {data.map((d) => (
          <div key={d.key} className="border-2 border-line p-3">
            <dt className="font-bold uppercase">{d.name}</dt>
            <dd className="font-mono tabular">
              {fmt(d.raw.avgFeeling)} / 5 · {t('nights', { count: d.raw.nights })}
              {d.raw.nights > 0 && d.raw.avgFeeling === null && <span className="block text-muted">{t('noFeelingData')}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
    </div>
  );
}
