/**
 * Popup positioning (PRD §8.4). The only place that touches `@floating-ui/dom`, so it can be swapped.
 * Popups live in the top layer (fixed strategy), flip/shift to stay in the viewport, shrink to the
 * available space and re-position on scroll, resize and content-size changes (SC-7, TASKS 2.9).
 */
import { autoUpdate, computePosition, flip, offset, shift, size, type Placement } from "@floating-ui/dom";

export type { Placement };

export interface PositionOptions {
  placement?: Placement;
  /** Gap between anchor and popup in px. */
  gap?: number;
  /** Minimum distance from the viewport edge in px. */
  padding?: number;
}

/** Keep `floating` attached to `anchor` until the returned cleanup runs. */
export function position(anchor: Element, floating: HTMLElement, options: PositionOptions = {}): () => void {
  const { placement = "bottom-start", gap = 4, padding = 8 } = options;
  const update = async () => {
    const {
      x,
      y,
      placement: actual,
    } = await computePosition(anchor, floating, {
      strategy: "fixed",
      placement,
      middleware: [
        offset(gap),
        flip({ padding }),
        shift({ padding }),
        size({
          padding,
          apply({ availableWidth, availableHeight }) {
            floating.style.setProperty("--ec-popup-max-width", `${Math.max(0, availableWidth)}px`);
            floating.style.setProperty("--ec-popup-max-height", `${Math.max(0, availableHeight)}px`);
          },
        }),
      ],
    });
    Object.assign(floating.style, { left: `${x}px`, top: `${y}px` });
    floating.dataset.placement = actual;
  };
  return autoUpdate(anchor, floating, update, {
    // Observers are missing in some test environments; scroll/resize listeners still work there.
    elementResize: typeof ResizeObserver !== "undefined",
    layoutShift: typeof IntersectionObserver !== "undefined",
  });
}
