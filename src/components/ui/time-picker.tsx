'use client';

import { cn } from './cn';

type Props = {
  /** "HH:mm", 24h */
  value: string;
  onChange: (value: string) => void;
  timeFormat: '12h' | '24h';
  id?: string;
  label: string;
  /** Minute granularity in the dropdown */
  minuteStep?: number;
  className?: string;
};

const selectClass = 'h-11 cursor-pointer border-3 border-line bg-surface px-2 font-mono text-lg tabular text-ink';

function pad(n: number) {
  return String(n).padStart(2, '0');
}

/**
 * Hour / minute (/ AM-PM) dropdowns. Native time inputs follow the browser's
 * locale, so this keeps 12h/24h under the user's setting.
 */
export function TimePicker({ value, onChange, timeFormat, id, label, minuteStep = 1, className }: Props) {
  const [h, m] = value.split(':').map(Number);
  const hour24 = Number.isFinite(h) ? h : 0;
  const minute = Number.isFinite(m) ? m : 0;
  const emit = (nextHour: number, nextMinute: number) => onChange(`${pad(nextHour)}:${pad(nextMinute)}`);

  const minutes = Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => i * minuteStep);
  if (!minutes.includes(minute)) minutes.push(minute);
  minutes.sort((a, b) => a - b);

  const isPm = hour24 >= 12;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  return (
    <div role="group" aria-label={label} className={cn('flex items-center gap-1.5', className)}>
      {timeFormat === '24h' ? (
        <select
          id={id}
          aria-label={`${label}: hour`}
          className={selectClass}
          value={hour24}
          onChange={(e) => emit(Number(e.target.value), minute)}
        >
          {Array.from({ length: 24 }, (_, i) => (
            <option key={i} value={i}>
              {pad(i)}
            </option>
          ))}
        </select>
      ) : (
        <select
          id={id}
          aria-label={`${label}: hour`}
          className={selectClass}
          value={hour12}
          onChange={(e) => {
            const h12 = Number(e.target.value) % 12;
            emit(isPm ? h12 + 12 : h12, minute);
          }}
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      )}
      <span className="font-mono text-xl font-bold" aria-hidden>
        :
      </span>
      <select
        aria-label={`${label}: minute`}
        className={selectClass}
        value={minute}
        onChange={(e) => emit(hour24, Number(e.target.value))}
      >
        {minutes.map((n) => (
          <option key={n} value={n}>
            {pad(n)}
          </option>
        ))}
      </select>
      {timeFormat === '12h' && (
        <select
          aria-label={`${label}: AM/PM`}
          className={selectClass}
          value={isPm ? 'pm' : 'am'}
          onChange={(e) => emit((hour24 % 12) + (e.target.value === 'pm' ? 12 : 0), minute)}
        >
          <option value="am">AM</option>
          <option value="pm">PM</option>
        </select>
      )}
    </div>
  );
}
