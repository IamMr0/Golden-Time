'use client';

import { useEffect } from 'react';
import type { Theme } from '@/lib/cookies';
import { setTheme } from './theme-switch';

/**
 * Applies a signed-in user's saved theme. Login redirects with a client-side
 * navigation, so the inline <head> script doesn't run again to pick up the
 * theme cookie the login set.
 */
export function ThemeSync({ theme }: { theme: Theme }) {
  useEffect(() => {
    if (document.documentElement.getAttribute('data-theme-pref') !== theme) setTheme(theme, false);
  }, [theme]);
  return null;
}
