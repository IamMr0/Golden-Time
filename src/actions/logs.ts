'use server';

import { and, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/db';
import { sleepLogTags, sleepLogs, tags } from '@/db/schema';
import { getCurrentUser } from '@/lib/session';
import { fieldErrors, logSchema } from '@/lib/validation';
import type { ActionState } from './types';
import { formLocale, isUuid } from './util';

async function ownedTagIds(userId: string, tagIds: string[]): Promise<string[]> {
  if (tagIds.length === 0) return [];
  const rows = await db
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.userId, userId), inArray(tags.id, tagIds)));
  return rows.map((r) => r.id);
}

/**
 * Creates a log (when no id is given) or updates one the user owns.
 * New entries copy the user's current C and L, so old logs keep their math;
 * edits keep the C and L the entry was saved with.
 */
export async function saveLog(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = formLocale(formData);
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/login?expired=1`);

  const parsed = logSchema.safeParse({
    bedAt: formData.get('bedAt'),
    wakeAt: formData.get('wakeAt'),
    feeling: formData.get('feeling') ?? '',
    notes: formData.get('notes') ?? undefined,
    tagIds: formData.getAll('tagIds').map(String),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { tagIds, ...values } = parsed.data;
  const id = formData.get('id');
  const validTagIds = await ownedTagIds(user.id, tagIds);

  if (id) {
    if (!isUuid(id)) return { error: 'notFound' };
    const updated = await db.transaction(async (tx) => {
      const rows = await tx
        .update(sleepLogs)
        .set(values)
        .where(and(eq(sleepLogs.id, id), eq(sleepLogs.userId, user.id)))
        .returning({ id: sleepLogs.id });
      if (rows.length === 0) return false;
      await tx.delete(sleepLogTags).where(eq(sleepLogTags.logId, id));
      if (validTagIds.length) await tx.insert(sleepLogTags).values(validTagIds.map((tagId) => ({ logId: id, tagId })));
      return true;
    });
    if (!updated) return { error: 'notFound' };
  } else {
    await db.transaction(async (tx) => {
      const [log] = await tx
        .insert(sleepLogs)
        .values({
          ...values,
          userId: user.id,
          cycleMinutes: user.settings.cycleMinutes,
          fallAsleepMinutes: user.settings.fallAsleepMinutes,
        })
        .returning({ id: sleepLogs.id });
      if (validTagIds.length) {
        await tx.insert(sleepLogTags).values(validTagIds.map((tagId) => ({ logId: log.id, tagId })));
      }
    });
  }

  revalidatePath('/', 'layout');
  redirect(`/${locale}/log`);
}

export async function deleteLog(formData: FormData): Promise<ActionState> {
  const locale = formLocale(formData);
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/login?expired=1`);
  const id = formData.get('id');
  if (!isUuid(id)) return { error: 'notFound' };

  await db.delete(sleepLogs).where(and(eq(sleepLogs.id, id), eq(sleepLogs.userId, user.id)));
  revalidatePath('/', 'layout');
  if (formData.get('redirect') === '1') redirect(`/${locale}/log`);
  return { ok: true };
}
