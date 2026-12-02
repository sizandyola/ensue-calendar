/**
 * Pointer tracking for scheduler drag interactions (PRD SC-13). Starts after a 4 px move so clicks stay clicks,
 * reports moves/end in client coordinates and suppresses the click that follows a drag.
 */
export interface DragCallbacks {
  onstart?: () => void;
  onmove: (x: number, y: number) => void;
  onend: (x: number, y: number) => void;
  oncancel?: () => void;
}

const THRESHOLD = 4;

export function trackPointer(down: PointerEvent, callbacks: DragCallbacks): void {
  const doc = (down.target as Node).ownerDocument ?? document;
  const win = doc.defaultView ?? window;
  const x0 = down.clientX;
  const y0 = down.clientY;
  let active = false;

  const move = (e: PointerEvent) => {
    if (!active) {
      if (Math.abs(e.clientX - x0) < THRESHOLD && Math.abs(e.clientY - y0) < THRESHOLD) return;
      active = true;
      callbacks.onstart?.();
    }
    e.preventDefault();
    callbacks.onmove(e.clientX, e.clientY);
  };
  const up = (e: PointerEvent) => {
    cleanup();
    if (!active) return;
    // The click that follows a drag must not open a popup.
    const swallow = (c: Event) => {
      c.stopPropagation();
      c.preventDefault();
    };
    win.addEventListener("click", swallow, { capture: true, once: true });
    win.setTimeout(() => win.removeEventListener("click", swallow, { capture: true }), 0);
    callbacks.onend(e.clientX, e.clientY);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    cleanup();
    if (active) callbacks.oncancel?.();
  };
  const cleanup = () => {
    win.removeEventListener("pointermove", move);
    win.removeEventListener("pointerup", up);
    win.removeEventListener("pointercancel", cancel);
    win.removeEventListener("keydown", key, true);
  };
  const cancel = () => {
    cleanup();
    if (active) callbacks.oncancel?.();
  };
  win.addEventListener("pointermove", move);
  win.addEventListener("pointerup", up);
  win.addEventListener("pointercancel", cancel);
  win.addEventListener("keydown", key, true);
}
