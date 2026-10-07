import type { ComponentType } from 'react';
import type { CalculatorTab } from './calculator-tabs';
import type { Locale } from '@/i18n/routing';

export const LEARN_SLUGS = ['sleep-cycles', 'how-much-sleep', 'when-to-wake', 'late-night-method'] as const;
export type LearnSlug = (typeof LEARN_SLUGS)[number];

/** Each learn page ends with a button into the matching calculator tab. */
export const LEARN_TAB: Record<LearnSlug, CalculatorTab> = {
  'sleep-cycles': 'now',
  'how-much-sleep': 'wake',
  'when-to-wake': 'bed',
  'late-night-method': 'late',
};

type Loader = () => Promise<{ default: ComponentType }>;

// Explicit imports so the bundler knows every MDX file up front.
const pages: Record<Locale, Record<LearnSlug, Loader>> = {
  en: {
    'sleep-cycles': () => import('../../content/learn/en/sleep-cycles.mdx'),
    'how-much-sleep': () => import('../../content/learn/en/how-much-sleep.mdx'),
    'when-to-wake': () => import('../../content/learn/en/when-to-wake.mdx'),
    'late-night-method': () => import('../../content/learn/en/late-night-method.mdx'),
  },
  vi: {
    'sleep-cycles': () => import('../../content/learn/vi/sleep-cycles.mdx'),
    'how-much-sleep': () => import('../../content/learn/vi/how-much-sleep.mdx'),
    'when-to-wake': () => import('../../content/learn/vi/when-to-wake.mdx'),
    'late-night-method': () => import('../../content/learn/vi/late-night-method.mdx'),
  },
};

export function isLearnSlug(value: string): value is LearnSlug {
  return (LEARN_SLUGS as readonly string[]).includes(value);
}

export async function loadLearnPage(locale: Locale, slug: LearnSlug): Promise<ComponentType> {
  return (await pages[locale][slug]()).default;
}
