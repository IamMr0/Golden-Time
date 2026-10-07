import type { Metadata } from 'next';
import { JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import { locale as rootLocale } from 'next/root-params';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Navbar } from '@/components/navbar';
import { ThemeScript } from '@/components/theme-script';
import { ToastProvider } from '@/components/ui/toast';
import { isLocale, locales } from '@/i18n/routing';
import '../globals.css';

// Both fonts include Vietnamese diacritics.
const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '700'],
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta');
  return {
    title: { default: t('title'), template: `%s · ${t('title')}` },
    description: t('description'),
  };
}

export default async function RootLayout({ children }: LayoutProps<'/[locale]'>) {
  const locale = await rootLocale();
  if (!isLocale(locale)) notFound();
  const t = await getTranslations('common');
  const nav = await getTranslations('nav');

  return (
    <html
      lang={locale}
      data-theme="light"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <ThemeScript />
      </head>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <NextIntlClientProvider>
          <ToastProvider>
            <a
              href="#main"
              className="sr-only z-50 border-3 border-line bg-surface px-3 py-2 font-bold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
            >
              {nav('skip')}
            </a>
            <Navbar />
            <main id="main" className="shell flex-1 py-8 sm:py-12">
              {children}
            </main>
            <footer className="border-t-3 border-line bg-surface">
              <p className="shell py-4 text-sm text-muted">{t('disclaimer')}</p>
            </footer>
          </ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
