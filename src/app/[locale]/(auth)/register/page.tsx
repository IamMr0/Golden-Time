import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AuthLayout } from '@/components/auth-layout';
import { RegisterForm } from '@/components/auth-forms';
import { Link } from '@/i18n/navigation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return { title: t('registerTitle') };
}

export default async function RegisterPage() {
  const t = await getTranslations('auth');
  return (
    <AuthLayout
      title={t('registerTitle')}
      intro={t('registerIntro')}
      footer={
        <>
          <p className="text-sm text-muted">{t('guestNote')}</p>
          <p className="text-sm text-muted">{t('forgotNote')}</p>
          <p className="pt-2">
            {t('haveAccount')}{' '}
            <Link href="/login" className="font-bold underline decoration-2 underline-offset-2">
              {t('submitLogin')}
            </Link>
          </p>
        </>
      }
    >
      <RegisterForm />
    </AuthLayout>
  );
}
