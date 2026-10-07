'use client';

type Props = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  unit: string;
  decreaseLabel: string;
  increaseLabel: string;
};

const btn =
  'grid h-10 w-10 place-items-center border-3 border-line bg-surface text-xl font-bold brutal-press disabled:border-gray-2 disabled:text-gray-2 disabled:shadow-none';

/** − value + control for C and L. */
export function Stepper({ label, value, onChange, min, max, step = 5, unit, decreaseLabel, increaseLabel }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <span className="text-xs font-bold uppercase tracking-wider">{label}</span>
      <div className="flex items-center">
        <button
          type="button"
          className={btn}
          aria-label={`${decreaseLabel}: ${label}`}
          disabled={value - step < min}
          onClick={() => onChange(Math.max(min, value - step))}
        >
          −
        </button>
        <output aria-live="polite" className="mx-2 min-w-20 text-center font-mono text-lg font-bold tabular">
          {value} {unit}
        </output>
        <button
          type="button"
          className={btn}
          aria-label={`${increaseLabel}: ${label}`}
          disabled={value + step > max}
          onClick={() => onChange(Math.min(max, value + step))}
        >
          +
        </button>
      </div>
    </div>
  );
}
