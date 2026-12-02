/**
 * Svelte action that turns an element into a popup (PRD §8.4, DP-7, CO-4, A11Y-3):
 * top layer via the Popover API (fixed + z-index fallback), positioning, focus trap and restore,
 * Esc and outside-click dismissal. Mount the element only while open (`{#if open}`).
 */
import { position, type Placement } from "./position";
import { getFocusable, trapTab } from "./focus";

export type CloseReason = "escape" | "outside";

export interface PopupOptions {
  /** Element the popup is attached to; clicks on it do not count as outside clicks. */
  anchor: Element | null | undefined;
  placement?: Placement;
  /** Called when the user dismisses the popup; the owner decides whether to close it. */
  onclose?: (reason: CloseReason) => void;
  /** Element to focus on open; defaults to the first tabbable element, then the popup itself. */
  initialFocus?: () => HTMLElement | null | undefined;
  /** Trap Tab inside the popup (default true). */
  trapFocus?: boolean;
  /** Restore focus to the previously focused element on close (default true). */
  restoreFocus?: boolean;
  /** Move focus into the popup when it opens (default true; false for tooltips). */
  autoFocus?: boolean;
}

const supportsPopover = () => typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;

export function popup(node: HTMLElement, initial: PopupOptions) {
  let options = initial;
  const doc = node.ownerDocument;
  const returnTo = doc.activeElement as HTMLElement | null;

  node.classList.add("ec-popup");
  if (!node.hasAttribute("tabindex")) node.tabIndex = -1;
  if (supportsPopover()) {
    node.setAttribute("popover", "manual");
    node.showPopover();
  } else {
    node.classList.add("ec-popup-fallback");
  }

  let stopPositioning = options.anchor ? position(options.anchor, node, { placement: options.placement }) : () => {};

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      // Handled here so surrounding dialogs (native <dialog>, CDK overlays) stay open.
      event.preventDefault();
      event.stopPropagation();
      options.onclose?.("escape");
      return;
    }
    if (options.trapFocus !== false) trapTab(event, node);
  };
  const onPointerdown = (event: PointerEvent | MouseEvent) => {
    const target = event.composedPath()[0] as Node | undefined;
    if (!target || node.contains(target) || options.anchor?.contains(target)) return;
    options.onclose?.("outside");
  };
  node.addEventListener("keydown", onKeydown);
  doc.addEventListener("pointerdown", onPointerdown, true);

  queueMicrotask(() => {
    if (!node.isConnected || options.autoFocus === false) return;
    const target = options.initialFocus?.() ?? getFocusable(node)[0] ?? node;
    target.focus({ preventScroll: true });
  });

  return {
    update(next: PopupOptions) {
      if (next.anchor !== options.anchor || next.placement !== options.placement) {
        stopPositioning();
        stopPositioning = next.anchor ? position(next.anchor, node, { placement: next.placement }) : () => {};
      }
      options = next;
    },
    destroy() {
      stopPositioning();
      node.removeEventListener("keydown", onKeydown);
      doc.removeEventListener("pointerdown", onPointerdown, true);
      if (supportsPopover() && node.matches(":popover-open")) node.hidePopover();
      const active = doc.activeElement;
      const focusLost = !active || active === doc.body || node.contains(active);
      if (options.restoreFocus !== false && focusLost && returnTo?.isConnected) returnTo.focus({ preventScroll: true });
    },
  };
}
