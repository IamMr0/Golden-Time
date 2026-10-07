'use client';

import { cn } from './cn';

type Props = {
  name: string;
  value: number | null;
  onChange: (value: number | null) => void;
  label: string;
  /** Text for each value 1–5 */
  valueLabels: string[];
};

/** Five large square blocks, filled up to the value. Click the current value again to clear. */
export function Rating({ name, value, onChange, label, valueLabels }: Props) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-bold uppercase tracking-wider">{label}</legend>
      <div className="flex gap-1.5 sm:gap-2" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => {
          const filled = value !== null && n <= value;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${n}: ${valueLabels[n - 1]}`}
              title={valueLabels[n - 1]}
              onClick={() => onChange(value === n ? null : n)}
              className={cn(
                'grid h-11 w-11 place-items-center border-3 border-line font-mono text-lg font-bold brutal-press sm:h-14 sm:w-14',
                filled ? 'bg-ink text-ink-inverse' : 'bg-surface text-ink',
              )}
            >
              {n}
            </button>
          );
        })}
      </div>
      <input type="hidden" name={name} value={value ?? ''} />
      <p className="mt-1.5 h-5 text-sm text-muted">{value ? valueLabels[value - 1] : ''}</p>
    </fieldset>
  );
}

/** Read-only version for lists. */
export function RatingDisplay({ value, label }: { value: number | null; label: string }) {
  if (value === null) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={cn('h-3 w-3 border-2 border-line', n <= value ? 'bg-ink' : 'bg-transparent')} />
      ))}
    </span>
  );
}
