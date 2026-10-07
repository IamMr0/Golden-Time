'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { signOut } from '@/auth';
import { db } from '@/db';
import { userSettings, users } from '@/db/schema';
import { LOCALE_COOKIE, ONE_YEAR, THEME_COOKIE } from '@/lib/cookies';
import { hashPassword, verifyPassword } from '@/lib/password';
import { getCurrentUser, getSessionUserId } from '@/lib/session';
import type { SleepParams } from '@/lib/sleep';
import { changePasswordSchema, fieldErrors, settingsSchema, sleepParamsSchema } from '@/lib/validation';
import type { ActionState } from './types';
import { formLocale } from './util';

const cookieOptions = { path: '/', maxAge: ONE_YEAR, sameSite: 'lax' } as const;

/** Saves settings; also sets the locale and theme cookies. */
export async function updateSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  // The form's 'locale' field is the new language; the page's own locale comes separately.
  const currentLocale = formLocale(formData, 'currentLocale');
  const userId = await getSessionUserId();
  if (!userId) redirect(`/${currentLocale}/login?expired=1`);

  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  await db.update(userSettings).set(parsed.data).where(eq(userSettings.userId, userId));

  const cookieStore = await cookies();
  cookieStore.set(THEME_COOKIE, parsed.data.theme, cookieOptions);
  cookieStore.set(LOCALE_COOKIE, parsed.data.locale, cookieOptions);
  revalidatePath('/', 'layout');

  if (parsed.data.locale !== currentLocale) redirect(`/${parsed.data.locale}/settings?saved=1`);
  return { ok: true };
}

/** "Save as default?" from the calculator's Adjust row. */
export async function saveSleepDefaults(params: SleepParams): Promise<ActionState> {
  const userId = await getSessionUserId();
  if (!userId) return { error: 'signedOut' };
  const parsed = sleepParamsSchema.safeParse(params);
  if (!parsed.success) return { error: 'generic' };
  await db.update(userSettings).set(parsed.data).where(eq(userSettings.userId, userId));
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** Theme switch in the navbar, for signed-in users (guests only use the cookie). */
export async function saveTheme(theme: string): Promise<void> {
  const userId = await getSessionUserId();
  if (!userId || !['system', 'light', 'dark'].includes(theme)) return;
  await db
    .update(userSettings)
    .set({ theme: theme as 'system' | 'light' | 'dark' })
    .where(eq(userSettings.userId, userId));
}

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = formLocale(formData);
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/login?expired=1`);

  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!row || !(await verifyPassword(row.hash, parsed.data.currentPassword))) {
    return { fieldErrors: { currentPassword: 'passwordWrong' } };
  }
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(parsed.data.newPassword) })
    .where(eq(users.id, user.id));
  return { ok: true };
}

/** Deletes the account and all its data (ON DELETE CASCADE), after a typed confirmation. */
export async function deleteAccount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = formLocale(formData);
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/login?expired=1`);

  const typed = String(formData.get('confirm') ?? '').trim().toLowerCase();
  if (typed !== user.email) return { fieldErrors: { confirm: 'confirmMismatch' } };

  await db.delete(users).where(eq(users.id, user.id));
  await signOut({ redirectTo: `/${locale}` });
  return { ok: true };
}
