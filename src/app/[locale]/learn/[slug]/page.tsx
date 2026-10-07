import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { locale as rootLocale } from 'next/root-params';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { TipsCard } from '@/components/tips-card';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { Link } from '@/i18n/navigation';
import { isLocale } from '@/i18n/routing';
import { isLearnSlug, LEARN_SLUGS, LEARN_TAB, loadLearnPage } from '@/lib/learn';

type Params = PageProps<'/[locale]/learn/[slug]'>['params'];

export function generateStaticParams() {
  return LEARN_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  if (!isLearnSlug(slug)) return {};
  const t = await getTranslations('learn');
  return { title: t(`pages.${slug}.title`), description: t(`pages.${slug}.summary`) };
}

export default async function LearnPage({ params }: { params: Params }) {
  const t = await getTranslations('learn');
  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/learn" className="mb-6 inline-block font-bold underline decoration-2 underline-offset-2">
        ← {t('back')}
      </Link>
      {/* The slug is URL data: the article streams in on client navigations, while every slug is still prerendered. */}
      <Suspense fallback={<ArticleSkeleton />}>
        <LearnArticle params={params} />
      </Suspense>
    </div>
  );
}

async function LearnArticle({ params }: { params: Params }) {
  const [{ slug }, locale] = await Promise.all([params, rootLocale()]);
  if (!isLearnSlug(slug) || !isLocale(locale)) notFound();

  const [t, tt, Content] = await Promise.all([
    getTranslations('learn'),
    getTranslations('tips'),
    loadLearnPage(locale, slug),
  ]);
  const index = LEARN_SLUGS.indexOf(slug);
  const next = LEARN_SLUGS[index + 1];
  // A different set of three tips on each page.
  const tipKeys = [0, 1, 2].map((k) => `sleep${((index * 3 + k) % 6) + 1}` as 'sleep1');

  return (
    // Prose keeps a readable width; from xl a side column lists the series and tips.
    <div className="grid gap-12 xl:grid-cols-[minmax(0,48rem)_minmax(0,20rem)] xl:justify-between">
      <article className="min-w-0">
        <p className="font-mono text-sm font-bold tabular text-muted">
          0{index + 1} / 0{LEARN_SLUGS.length}
        </p>
        <h1 className="mt-2 mb-8 text-4xl font-bold uppercase leading-none tracking-tight sm:text-5xl">
          {t(`pages.${slug}.title`)}
        </h1>
        <div className="prose-brutal">
          <Content />
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t-3 border-line pt-6">
          <Link href={{ pathname: '/', query: { tab: LEARN_TAB[slug] } }} className={buttonClass('primary', 'lg')}>
            {t('tryIt')} →
          </Link>
          {next && (
            <Link href={`/learn/${next}`} className="font-bold underline decoration-2 underline-offset-2">
              {t(`pages.${next}.title`)} →
            </Link>
          )}
        </div>
      </article>
      <aside className="hidden space-y-8 xl:block">
        <Card>
          <h2 className="border-b-3 border-line px-5 py-3 text-sm font-bold uppercase tracking-widest">{t('title')}</h2>
          <ol>
            {LEARN_SLUGS.map((s, i) => (
              <li key={s} className="border-b-2 border-gray-1 last:border-b-0">
                <Link
                  href={`/learn/${s}`}
                  aria-current={s === slug ? 'page' : undefined}
                  className={cn(
                    'flex gap-3 px-5 py-3 text-sm font-bold hover:bg-gray-1',
                    s === slug && 'bg-accent text-accent-ink hover:bg-accent',
                  )}
                >
                  <span className="font-mono tabular">0{i + 1}</span>
                  <span>{t(`pages.${s}.title`)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
        <TipsCard title={tt('sleepTitle')} tips={tipKeys.map((k) => tt(k))} />
      </aside>
    </div>
  );
}

function ArticleSkeleton() {
  return (
    <div aria-hidden className="space-y-4">
      <div className="h-4 w-16 bg-gray-1" />
      <div className="h-12 w-3/4 bg-gray-1" />
      <div className="h-64 bg-gray-1" />
    </div>
  );
}
