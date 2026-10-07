'use client';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from './ui/cn';

const LINKS = [
  { href: '/', key: 'calculator' },
  { href: '/learn', key: 'learn' },
  { href: '/log', key: 'log' },
  { href: '/stats', key: 'stats' },
] as const;

function Links({ pathname }: { pathname: string | null }) {
  const t = useTranslations('nav');
  return (
    <ul className="flex gap-1 overflow-x-auto sm:gap-2">
      {LINKS.map((link) => {
        const active =
          pathname !== null &&
          // Whole segments only: "/login" must not light up "/log".
          (link.href === '/' ? pathname === '/' : pathname === link.href || pathname.startsWith(`${link.href}/`));
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'block border-2 px-2.5 py-1.5 text-xs font-bold uppercase tracking-wide whitespace-nowrap sm:px-3 sm:text-sm',
                active ? 'border-line bg-ink text-ink-inverse' : 'border-transparent hover:border-line',
              )}
            >
              {t(link.key)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ActiveLinks() {
  return <Links pathname={usePathname()} />;
}

/** The pathname is URL data, so the active state streams in; the static shell shows plain links. */
export function NavLinks() {
  return (
    <Suspense fallback={<Links pathname={null} />}>
      <ActiveLinks />
    </Suspense>
  );
}
