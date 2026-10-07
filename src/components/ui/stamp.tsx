import { cn } from './cn';

/**
 * Rotated label like "BEST" or "CLEAN WAKE". Gold by default; `ink` for use
 * on top of a gold card.
 */
export function Stamp({
  children,
  tone = 'accent',
  className,
}: {
  children: React.ReactNode;
  tone?: 'accent' | 'ink';
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-block -rotate-4 border-3 border-line px-2 py-0.5 font-display text-xs font-bold uppercase tracking-widest',
        tone === 'ink' ? 'bg-ink text-ink-inverse' : 'bg-accent text-accent-ink',
        className,
      )}
    >
      {children}
    </span>
  );
}
