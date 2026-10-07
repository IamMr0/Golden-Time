'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { saveTheme } from '@/actions/settings';
import { ONE_YEAR, THEME_COOKIE, type Theme } from '@/lib/cookies';
import { cn } from './ui/cn';

const listeners = new Set<() => void>();

function readPref(): Theme {
  const value = document.documentElement.getAttribute('data-theme-pref');
  return value === 'light' || value === 'dark' ? value : 'system';
}

function apply(pref: Theme) {
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  root.setAttribute('data-theme-pref', pref);
}

/** Sets the theme everywhere: <html>, the cookie (read before paint) and, when signed in, settings. */
export function setTheme(pref: Theme, persist = true) {
  apply(pref);
  document.cookie = `${THEME_COOKIE}=${pref}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  listeners.forEach((l) => l());
  if (persist) void saveTheme(pref);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useThemePref(): Theme {
  return useSyncExternalStore(subscribe, readPref, () => 'system');
}

const OPTIONS: { id: Theme; icon: string }[] = [
  { id: 'system', icon: '◐' },
  { id: 'light', icon: '○' },
  { id: 'dark', icon: '●' },
];

export function ThemeSwitch() {
  const t = useTranslations('nav');
  const pref = useThemePref();

  // Follow the OS while the preference is "system".
  useEffect(() => {
    if (pref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => apply('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [pref]);

  const names = { system: t('themeSystem'), light: t('themeLight'), dark: t('themeDark') };
  return (
    <div role="radiogroup" aria-label={t('theme')} className="flex border-2 border-line">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={pref === o.id}
          aria-label={names[o.id]}
          title={names[o.id]}
          onClick={() => setTheme(o.id)}
          className={cn(
            'grid h-8 w-8 place-items-center text-sm font-bold',
            pref === o.id ? 'bg-ink text-ink-inverse' : 'bg-surface text-ink hover:bg-gray-1',
          )}
        >
          <span aria-hidden>{o.icon}</span>
        </button>
      ))}
    </div>
  );
}
