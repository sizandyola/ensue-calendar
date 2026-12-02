/**
 * Wrap a props object in Svelte state so a mounted component updates in place when a property
 * is assigned, instead of being remounted (wysiwyg `createReactiveProps` pattern, PRD §8.3).
 */
export function createReactiveProps<T extends Record<string, unknown>>(initial: T): T {
  const props = $state(initial);
  return props;
}
