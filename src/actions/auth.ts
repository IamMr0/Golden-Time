'use server';

import { eq } from 'drizzle-orm';
import { AuthError, CredentialsSignin } from 'next-auth';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { signIn, signOut } from '@/auth';
import { db } from '@/db';
import { BUILT_IN_TAG_KEYS, tags, userSettings, users } from '@/db/schema';
import { GUEST_COOKIE, LOCALE_COOKIE, ONE_YEAR, parseGuestParams, parseTheme, THEME_COOKIE } from '@/lib/cookies';
import { hashPassword } from '@/lib/password';
import { defaultTimeFormat } from '@/lib/sleep';
import { fieldErrors, isValidTimeZone, loginSchema, registerSchema } from '@/lib/validation';
import type { ActionState } from './types';
import { formLocale, isUniqueViolation, safeNextPath } from './util';

const DEFAULT_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/** Creates user + settings + six built-in tags in one transaction, then signs in. */
export async function register(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = formLocale(formData);
  const parsed = registerSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    name: formData.get('name') ?? undefined,
    timezone: formData.get('timezone') ?? undefined,
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { email, password, name, timezone } = parsed.data;

  const cookieStore = await cookies();
  // Guest calculator values are copied into the new account.
  const guest = parseGuestParams(cookieStore.get(GUEST_COOKIE)?.value);
  const theme = parseTheme(cookieStore.get(THEME_COOKIE)?.value);
  const passwordHash = await hashPassword(password);

  try {
    await db.transaction(async (tx) => {
      const [user] = await tx.insert(users).values({ email, passwordHash, name }).returning({ id: users.id });
      await tx.insert(userSettings).values({
        userId: user.id,
        cycleMinutes: guest.cycleMinutes,
        fallAsleepMinutes: guest.fallAsleepMinutes,
        timezone: timezone && isValidTimeZone(timezone) ? timezone : DEFAULT_TIME_ZONE,
        locale,
        theme,
        timeFormat: defaultTimeFormat(locale),
      });
      await tx.insert(tags).values(BUILT_IN_TAG_KEYS.map((key) => ({ userId: user.id, key })));
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { fieldErrors: { email: 'emailTaken' } };
    throw error;
  }

  cookieStore.delete(GUEST_COOKIE);
  await signIn('credentials', { email, password, redirectTo: `/${locale}/log` });
  return { ok: true };
}

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = formLocale(formData);
  const parsed = loginSchema.safeParse({ email: formData.get('email'), password: formData.get('password') });
  if (!parsed.success) return { error: 'loginFailed' };

  try {
    await signIn('credentials', { ...parsed.data, redirect: false });
  } catch (error) {
    if (error instanceof AuthError) {
      const code = (error as AuthError & { code?: string }).code;
      if (code === 'rate_limited') return { error: 'rateLimited' };
      // Wrong email/password is CredentialsSignin; anything else (e.g. database down) is not the user's fault.
      return { error: error instanceof CredentialsSignin ? 'loginFailed' : 'generic' };
    }
    throw error;
  }

  // Signed in: continue in the user's saved language.
  const [settings] = await db
    .select({ locale: userSettings.locale, theme: userSettings.theme })
    .from(userSettings)
    .innerJoin(users, eq(users.id, userSettings.userId))
    .where(eq(users.email, parsed.data.email))
    .limit(1);
  const target = settings?.locale ?? locale;
  if (settings) {
    const cookieStore = await cookies();
    cookieStore.set(LOCALE_COOKIE, target, { path: '/', maxAge: ONE_YEAR, sameSite: 'lax' });
    cookieStore.set(THEME_COOKIE, settings.theme, { path: '/', maxAge: ONE_YEAR, sameSite: 'lax' });
  }
  redirect(`/${target}${safeNextPath(formData.get('next')) ?? '/log'}`);
}

export async function logout(formData: FormData): Promise<void> {
  const locale = formLocale(formData);
  await signOut({ redirectTo: `/${locale}` });
}
