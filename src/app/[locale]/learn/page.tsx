import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/page-header';
import { Link } from '@/i18n/navigation';
import { LEARN_SLUGS } from '@/lib/learn';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learn');
  return { title: t('title') };
}

export default async function LearnIndexPage() {
  const t = await getTranslations('learn');
  return (
    <>
      <PageHeader title={t('title')} intro={t('intro')} />
      <ol className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {LEARN_SLUGS.map((slug, i) => (
          <li key={slug}>
            <Link
              href={`/learn/${slug}`}
              className="flex h-full flex-col border-3 border-line bg-surface p-5 brutal-press-lg"
            >
              <span className="font-mono text-sm font-bold tabular text-muted">0{i + 1}</span>
              <span className="mt-2 text-2xl font-bold uppercase leading-tight">{t(`pages.${slug}.title`)}</span>
              <span className="mt-2 flex-1 text-muted">{t(`pages.${slug}.summary`)}</span>
              <span className="mt-4 text-sm font-bold uppercase">{t('readMore')} →</span>
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
