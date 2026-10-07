import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AuthLayout } from '@/components/auth-layout';
import { LoginForm } from '@/components/auth-forms';
import { Link } from '@/i18n/navigation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return { title: t('loginTitle') };
}

export default async function LoginPage({ searchParams }: PageProps<'/[locale]/login'>) {
  const t = await getTranslations('auth');
  return (
    <AuthLayout
      title={t('loginTitle')}
      intro={t('loginIntro')}
      footer={
        <p>
          {t('noAccount')}{' '}
          <Link href="/register" className="font-bold underline decoration-2 underline-offset-2">
            {t('submitRegister')}
          </Link>
        </p>
      }
    >
      <Suspense fallback={<LoginForm next={null} />}>
        <LoginWithNext searchParams={searchParams} />
      </Suspense>
    </AuthLayout>
  );
}

async function LoginWithNext({ searchParams }: { searchParams: PageProps<'/[locale]/login'>['searchParams'] }) {
  const { next } = await searchParams;
  return <LoginForm next={typeof next === 'string' ? next : null} />;
}
