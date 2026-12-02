<script lang="ts">
  import type { Snippet } from "svelte";
  import { popup, type CloseReason } from "./popup/popup";
  import type { Placement } from "./popup/position";

  /**
   * Popup container (PRD §8.4). Rendered only while `open`; inherits theme tokens because it stays inside
   * the component's `.ec-root` in the DOM while the browser shows it in the top layer.
   */
  let {
    open = $bindable(false),
    anchor,
    placement = "bottom-start",
    label,
    role = "dialog",
    trapFocus = true,
    autoFocus = true,
    initialFocus,
    onclose,
    class: className = "",
    id,
    children,
  }: {
    open?: boolean;
    anchor: HTMLElement | null | undefined;
    placement?: Placement;
    label?: string;
    role?: "dialog" | "listbox" | "menu" | "tooltip";
    trapFocus?: boolean;
    /** Focus the popup's content on open (false for tooltips, which never take focus). */
    autoFocus?: boolean;
    initialFocus?: () => HTMLElement | null | undefined;
    onclose?: (reason: CloseReason) => void;
    class?: string;
    id?: string;
    children: Snippet;
  } = $props();

  /** With `onclose` the owner decides whether to close (and must set `open`); otherwise the popup closes itself. */
  function dismiss(reason: CloseReason) {
    if (onclose) onclose(reason);
    else open = false;
  }
</script>

{#if open}
  <div
    class="ec-popup-panel {className}"
    {id}
    {role}
    aria-label={label}
    aria-modal={role === "dialog" && trapFocus ? "true" : undefined}
    use:popup={{ anchor, placement, trapFocus, initialFocus, autoFocus, restoreFocus: autoFocus, onclose: dismiss }}
  >
    {@render children()}
  </div>
{/if}

<style>
  .ec-popup-panel {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: var(--ec-space-2);
    max-width: var(--ec-popup-max-width, calc(100vw - 16px));
    max-height: var(--ec-popup-max-height, calc(100vh - 16px));
    overflow: auto;
    border: 1px solid var(--ec-color-border);
    border-radius: var(--ec-radius);
    background: var(--ec-color-surface-raised);
    color: var(--ec-color-text);
    box-shadow: var(--ec-shadow-popup);
    font: var(--ec-font);
  }
  .ec-popup-panel:focus-visible {
    outline: none;
    box-shadow: var(--ec-shadow-popup), var(--ec-focus-ring);
  }
  :global(.ec-popup-fallback) {
    z-index: var(--ec-z-popup);
  }
</style>
