'use client';

import { useRef } from 'react';
import { cn } from './cn';

type Tab<T extends string> = { id: T; label: string };

/** Active tab inverted, others outlined. Arrow keys move between tabs. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  idPrefix,
  className = 'grid-cols-2 sm:grid-cols-4',
}: {
  tabs: Tab<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  idPrefix: string;
  /** Column classes; defaults to 2 columns on phones, 4 from sm */
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <div role="tablist" aria-label={label} className={cn('grid gap-2 sm:gap-3', className)}>
      {tabs.map((tab, i) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`${idPrefix}-tab-${tab.id}`}
            aria-selected={active}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => {
              const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              if (!dir) return;
              e.preventDefault();
              const next = (i + dir + tabs.length) % tabs.length;
              onChange(tabs[next].id);
              refs.current[next]?.focus();
            }}
            className={cn(
              'border-3 border-line px-3 py-3 text-sm font-bold uppercase tracking-wide brutal-press sm:text-base',
              active ? 'bg-ink text-ink-inverse' : 'bg-surface text-ink',
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
