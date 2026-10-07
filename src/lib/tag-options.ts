import 'server-only';
import { getTranslations } from 'next-intl/server';
import { tagLabel } from './log-view';
import { getUserTags } from './queries';

/** The user's tags with display labels (built-in keys translated). */
export async function getTagOptions(userId: string): Promise<{ id: string; label: string }[]> {
  const [tags, t] = await Promise.all([getUserTags(userId), getTranslations('tags')]);
  return tags.map((tag) => ({ id: tag.id, label: tagLabel(tag, (key) => t(key as 'coffee')) }));
}
