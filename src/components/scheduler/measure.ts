/** Svelte action: report an element's content-box height (ResizeObserver when available). */
export function measureHeight(node: HTMLElement, callback: (height: number) => void) {
  callback(node.clientHeight);
  if (typeof ResizeObserver === "undefined") return {};
  const ro = new ResizeObserver(() => callback(node.clientHeight));
  ro.observe(node);
  return { destroy: () => ro.disconnect() };
}
