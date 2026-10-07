'use client';

import { THEME_COOKIE } from '@/lib/cookies';

// Runs while the browser parses <head>, before first paint: reads the theme
// cookie and sets data-theme on <html>, so the page never flashes the wrong
// theme and the static shell does not depend on cookies.
const script = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark|system)/);var p=m?m[1]:'system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.setAttribute('data-theme',d?'dark':'light');r.setAttribute('data-theme-pref',p);}catch(e){}})();`;

/**
 * Executable on the server-rendered HTML; inert (text/plain) when React renders
 * it in the browser, which avoids React's "script tag" warning on client renders.
 */
export function ThemeScript() {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: script }}
    />
  );
}
