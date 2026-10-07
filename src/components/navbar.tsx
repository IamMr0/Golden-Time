import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { logout } from '@/actions/auth';
import { Link } from '@/i18n/navigation';
import { getCurrentUser } from '@/lib/session';
import { LocaleSwitch } from './locale-switch';
import { NavLinks } from './nav-links';
import { ThemeSwitch } from './theme-switch';
import { ThemeSync } from './theme-sync';

export async function Navbar() {
  const t = await getTranslations('nav');
  return (
    <header className="border-b-3 border-line bg-surface">
      <nav aria-label={t('main')} className="shell flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
        <Link
          href="/"
          aria-label={t('home')}
          className="flex items-center gap-2 border-3 border-line bg-ink px-2 py-1 font-display text-lg font-bold uppercase tracking-tight text-ink-inverse"
        >
          <span aria-hidden className="inline-block h-3 w-3 bg-ink-inverse" />
          Golden Time
        </Link>
        <div className="order-3 w-full sm:order-none sm:w-auto sm:flex-1">
          <NavLinks />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <LocaleSwitch />
          <ThemeSwitch />
          <Suspense fallback={<div className="h-9 w-20" />}>
            <NavAuth />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}

/** Reads the session, so it streams in behind its own Suspense boundary. */
async function NavAuth() {
  const [user, t, locale] = await Promise.all([getCurrentUser(), getTranslations('nav'), getLocale()]);
  const linkClass = 'border-2 border-line px-2.5 py-1 text-xs font-bold uppercase hover:bg-gray-1';
  if (!user) {
    return (
      <Link href="/login" className={linkClass}>
        {t('signIn')}
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <ThemeSync theme={user.settings.theme} />
      <Link href="/settings" className={linkClass} title={user.email}>
        {t('settings')}
      </Link>
      <form action={logout}>
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className={linkClass}>
          {t('signOut')}
        </button>
      </form>
    </div>
  );
}
