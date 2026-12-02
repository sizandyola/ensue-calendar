/** Where a component class mounts: an element or a CSS selector. */
export type MountTarget = HTMLElement | string;

/** Resolve a `target` option to an element, failing loudly when the selector matches nothing. */
export function resolveTarget(target: MountTarget, root: ParentNode = document): HTMLElement {
  if (typeof target !== "string") return target;
  const el = root.querySelector<HTMLElement>(target);
  if (!el) throw new Error(`@ensue/calendar-web: no element matches target "${target}"`);
  return el;
}
