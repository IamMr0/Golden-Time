import { getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <p className="font-mono text-7xl font-bold tabular">404</p>
      <h1 className="mt-4 text-3xl font-bold uppercase">{t('title')}</h1>
      <p className="mt-2 mb-8 text-muted">{t('body')}</p>
      <Link href="/" className={buttonClass('primary', 'lg')}>
        {t('home')}
      </Link>
    </div>
  );
}
