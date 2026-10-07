import { Card } from './ui/card';
import { cn } from './ui/cn';

/** A titled list of short tips. `columns` lays them out two per row from sm. */
export function TipsCard({
  title,
  tips,
  columns = false,
  className,
}: {
  title: string;
  tips: string[];
  columns?: boolean;
  className?: string;
}) {
  return (
    <Card className={className}>
      <div className="flex items-center gap-2 border-b-3 border-line px-5 py-3">
        <span aria-hidden className="inline-block h-3 w-3 bg-accent outline-2 outline-line" />
        <h2 className="text-sm font-bold uppercase tracking-widest">{title}</h2>
      </div>
      <ol className={cn(columns && 'grid sm:grid-cols-2')}>
        {tips.map((tip, i) => (
          <li
            key={i}
            className={cn(
              'flex gap-3 border-t-2 border-gray-1 px-5 py-3 text-sm leading-relaxed first:border-t-0',
              columns && 'sm:odd:border-r-2 sm:[&:nth-child(2)]:border-t-0',
            )}
          >
            <span className="font-mono font-bold tabular text-muted">{String(i + 1).padStart(2, '0')}</span>
            <span>{tip}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
