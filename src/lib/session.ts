import 'server-only';
import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { cache } from 'react';
import { auth } from '@/auth';
import { db } from '@/db';
import { userSettings, users, type UserSettings } from '@/db/schema';

export type CurrentUser = {
  id: string;
  email: string;
  name: string | null;
  settings: UserSettings;
};

/** The signed-in user's id from the session cookie, or null. Request-time only. */
export async function getSessionUserId(): Promise<string | null> {
  // Auth.js creates a random CSRF token on every call, so mark this as request-time work.
  await connection();
  const session = await auth();
  return session?.user?.id ?? null;
}

/**
 * The signed-in user with settings, or null. Also returns null when the
 * session points to a deleted account. Deduplicated per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const userId = await getSessionUserId();
  if (!userId) return null;
  const [row] = await db
    .select({ id: users.id, email: users.email, name: users.name, settings: userSettings })
    .from(users)
    .innerJoin(userSettings, eq(userSettings.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  return row ?? null;
});

/**
 * Same as getCurrentUser, but sends signed-out visitors to the login page.
 * A session whose account no longer exists gets `?expired=1`, which tells the
 * proxy not to bounce it back here (that would loop).
 */
export async function requireUser(locale: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/login?expired=1`);
  return user;
}
