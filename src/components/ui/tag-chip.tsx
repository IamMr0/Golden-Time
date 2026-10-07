'use client';

import { cn } from './cn';

/** Toggle chip: outlined off, inverted on. Without onToggle it renders as a static label. */
export function TagChip({ label, selected, onToggle }: { label: string; selected: boolean; onToggle?: () => void }) {
  if (!onToggle) {
    return (
      <span
        className={cn(
          'inline-block border-2 border-line px-2 py-0.5 text-xs font-bold',
          selected ? 'bg-ink text-ink-inverse' : 'bg-surface',
        )}
      >
        {label}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cn(
        'border-2 border-line px-3 py-1.5 text-sm font-bold brutal-press',
        selected ? 'bg-ink text-ink-inverse' : 'bg-surface text-ink',
      )}
    >
      {selected ? '✓ ' : ''}
      {label}
    </button>
  );
}
