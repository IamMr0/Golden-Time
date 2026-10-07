import { getTranslations } from 'next-intl/server';
import { Card } from './ui/card';

/**
 * Login / register frame: the form on its own on phones; from lg, a short
 * "what you get" panel beside it so wide screens aren't one narrow column.
 */
export async function AuthLayout({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const t = await getTranslations('auth');
  return (
    <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-center lg:gap-16">
      <div>
        <h1 className="text-4xl font-bold uppercase tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-3 text-lg text-muted">{intro}</p>
        <Card highlight className="mt-8 hidden p-6 lg:block">
          <h2 className="text-sm font-bold uppercase tracking-widest">{t('perksTitle')}</h2>
          <ul className="mt-4 space-y-3">
            {(['perk1', 'perk2', 'perk3'] as const).map((key) => (
              <li key={key} className="flex gap-3">
                <span aria-hidden className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0 bg-accent-ink" />
                <span>{t(key)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <div>
        <Card className="p-6">{children}</Card>
        <div className="mt-6 space-y-2">{footer}</div>
      </div>
    </div>
  );
}
