import type { HTMLAttributes } from 'react';
import { cn } from './cn';

/** Surface card; `highlight` fills it with the gold accent (Best results, key numbers). */
export function Card({
  highlight = false,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { highlight?: boolean }) {
  return (
    <div
      className={cn(
        'border-3 border-line shadow-brutal',
        highlight ? 'bg-accent text-accent-ink' : 'bg-surface text-ink',
        className,
      )}
      {...props}
    />
  );
}
