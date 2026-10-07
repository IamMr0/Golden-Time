import type { MDXComponents } from 'mdx/types';

// Learn pages are styled by the `.prose-brutal` wrapper, so no overrides are needed.
const components: MDXComponents = {};

export function useMDXComponents(): MDXComponents {
  return components;
}
