// Runs before every page request: locale routing first (next-intl), then an
// optimistic auth guard. Pages and Server Actions still verify the session
// themselves; this only saves a round trip for signed-out visitors.
import NextAuth from 'next-auth';
import createMiddleware from 'next-intl/middleware';
import { NextResponse } from 'next/server';
import { authConfig } from './auth.config';
import { isLocale, routing } from './i18n/routing';

const { auth } = NextAuth(authConfig);
const intl = createMiddleware(routing);

const PROTECTED = /^\/(log|stats|settings)(\/|$)/;
const SIGNED_OUT_ONLY = /^\/(login|register)(\/|$)/;

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const [, first, ...rest] = pathname.split('/');

  if (isLocale(first)) {
    const subPath = `/${rest.join('/')}`;
    const signedIn = Boolean(req.auth?.user?.id);
    // Auth.js rewrites nextUrl to AUTH_URL; redirect on the host the browser actually used.
    const origin = `${req.nextUrl.protocol}//${req.headers.get('host') ?? req.nextUrl.host}`;

    if (PROTECTED.test(subPath) && !signedIn) {
      const url = new URL(`/${first}/login`, origin);
      url.searchParams.set('next', `${subPath}${search}`);
      return NextResponse.redirect(url);
    }
    if (SIGNED_OUT_ONLY.test(subPath) && signedIn && !req.nextUrl.searchParams.has('expired')) {
      return NextResponse.redirect(new URL(`/${first}/log`, origin));
    }
  }

  return intl(req);
});

export const config = {
  // Everything except API routes, Next internals and files with an extension.
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
