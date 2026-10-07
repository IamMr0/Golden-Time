// Read queries. Every function takes the session's user id and filters by it,
// so one user can never load another user's rows by guessing an id.
import 'server-only';
import { and, asc, count, desc, eq, gte, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { BUILT_IN_TAG_KEYS, sleepLogTags, sleepLogs, tags, type SleepLog, type Tag } from '@/db/schema';

export type LogWithTags = SleepLog & { tagIds: string[] };

export const LOGS_PAGE_SIZE = 20;

async function attachTags(logs: SleepLog[]): Promise<LogWithTags[]> {
  if (logs.length === 0) return [];
  const links = await db
    .select({ logId: sleepLogTags.logId, tagId: sleepLogTags.tagId })
    .from(sleepLogTags)
    .where(
      inArray(
        sleepLogTags.logId,
        logs.map((l) => l.id),
      ),
    );
  const byLog = new Map<string, string[]>();
  for (const link of links) byLog.set(link.logId, [...(byLog.get(link.logId) ?? []), link.tagId]);
  return logs.map((l) => ({ ...l, tagIds: byLog.get(l.id) ?? [] }));
}

/** Built-in tags first (in their fixed order), then custom tags by name. */
export async function getUserTags(userId: string): Promise<Tag[]> {
  const rows = await db.select().from(tags).where(eq(tags.userId, userId)).orderBy(asc(tags.name));
  const order = (t: Tag) => (t.key ? BUILT_IN_TAG_KEYS.indexOf(t.key as never) : BUILT_IN_TAG_KEYS.length);
  return rows.sort((a, b) => order(a) - order(b));
}

export async function getRecentLogs(userId: string, limit: number): Promise<SleepLog[]> {
  return db
    .select()
    .from(sleepLogs)
    .where(eq(sleepLogs.userId, userId))
    .orderBy(desc(sleepLogs.bedAt))
    .limit(limit);
}

export async function getLogsPage(
  userId: string,
  page: number,
): Promise<{ logs: LogWithTags[]; total: number; pageCount: number }> {
  const [{ total }] = await db.select({ total: count() }).from(sleepLogs).where(eq(sleepLogs.userId, userId));
  const pageCount = Math.max(1, Math.ceil(total / LOGS_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const logs = await db
    .select()
    .from(sleepLogs)
    .where(eq(sleepLogs.userId, userId))
    .orderBy(desc(sleepLogs.bedAt))
    .limit(LOGS_PAGE_SIZE)
    .offset((safePage - 1) * LOGS_PAGE_SIZE);
  return { logs: await attachTags(logs), total, pageCount };
}

export async function getLog(userId: string, logId: string): Promise<LogWithTags | null> {
  const [log] = await db
    .select()
    .from(sleepLogs)
    .where(and(eq(sleepLogs.id, logId), eq(sleepLogs.userId, userId)))
    .limit(1);
  if (!log) return null;
  const [withTags] = await attachTags([log]);
  return withTags;
}

export async function getLogsSince(userId: string, since: Date): Promise<LogWithTags[]> {
  const logs = await db
    .select()
    .from(sleepLogs)
    .where(and(eq(sleepLogs.userId, userId), gte(sleepLogs.bedAt, since)))
    .orderBy(asc(sleepLogs.bedAt));
  return attachTags(logs);
}
