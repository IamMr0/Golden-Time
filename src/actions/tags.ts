'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { tags, type Tag } from '@/db/schema';
import { getSessionUserId } from '@/lib/session';
import { firstError, tagNameSchema } from '@/lib/validation';
import { isUniqueViolation, isUuid } from './util';

type TagResult = { tag?: Tag; error?: string };

export async function createTag(name: string): Promise<TagResult> {
  const userId = await getSessionUserId();
  if (!userId) return { error: 'signedOut' };
  const parsed = tagNameSchema.safeParse(name);
  if (!parsed.success) return { error: firstError(parsed.error) };
  try {
    const [tag] = await db.insert(tags).values({ userId, name: parsed.data }).returning();
    revalidatePath('/', 'layout');
    return { tag };
  } catch (error) {
    if (isUniqueViolation(error)) return { error: 'tagExists' };
    throw error;
  }
}

/** Renaming a built-in tag turns it into a custom tag with the typed name. */
export async function renameTag(id: string, name: string): Promise<TagResult> {
  const userId = await getSessionUserId();
  if (!userId) return { error: 'signedOut' };
  if (!isUuid(id)) return { error: 'notFound' };
  const parsed = tagNameSchema.safeParse(name);
  if (!parsed.success) return { error: firstError(parsed.error) };
  try {
    const [tag] = await db
      .update(tags)
      .set({ name: parsed.data, key: null })
      .where(and(eq(tags.id, id), eq(tags.userId, userId)))
      .returning();
    if (!tag) return { error: 'notFound' };
    revalidatePath('/', 'layout');
    return { tag };
  } catch (error) {
    if (isUniqueViolation(error)) return { error: 'tagExists' };
    throw error;
  }
}

export async function deleteTag(id: string): Promise<{ error?: string }> {
  const userId = await getSessionUserId();
  if (!userId) return { error: 'signedOut' };
  if (!isUuid(id)) return { error: 'notFound' };
  await db.delete(tags).where(and(eq(tags.id, id), eq(tags.userId, userId)));
  revalidatePath('/', 'layout');
  return {};
}
