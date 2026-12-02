<script lang="ts">
  /**
   * Modal dialog on the native `<dialog>` element (top layer, inert background, Esc to cancel, focus restore).
   * Used by the scheduler editor and delete confirmation (PRD SC-8, SC-9, A11Y-3).
   */
  import type { Snippet } from "svelte";

  let {
    open,
    label,
    role = "dialog",
    class: className = "",
    oncancel,
    children,
  }: {
    open: boolean;
    label: string;
    role?: "dialog" | "alertdialog";
    class?: string;
    /** Esc or backdrop: the owner closes the dialog. */
    oncancel: () => void;
    children: Snippet;
  } = $props();

  let dialog: HTMLDialogElement | undefined = $state();
  let returnTo: HTMLElement | null = null;

  $effect(() => {
    const el = dialog;
    if (!el) return;
    if (open && !el.open) {
      returnTo = el.ownerDocument.activeElement as HTMLElement | null;
      if (typeof el.showModal === "function") el.showModal();
      else el.setAttribute("open", "");
    } else if (!open && el.open) {
      if (typeof el.close === "function") el.close();
      else el.removeAttribute("open");
      if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
    }
  });
</script>

<dialog
  bind:this={dialog}
  class="ec-dialog {className}"
  {role}
  aria-label={label}
  aria-modal="true"
  oncancel={(e) => {
    e.preventDefault();
    oncancel();
  }}
  onkeydown={(e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      oncancel();
    }
  }}
>
  {#if open}{@render children()}{/if}
</dialog>

<style>
  .ec-dialog {
    max-width: min(560px, calc(100vw - 32px));
    max-height: calc(100vh - 32px);
    padding: var(--ec-space-4);
    overflow: auto;
    border: 1px solid var(--ec-color-border);
    border-radius: var(--ec-radius);
    background: var(--ec-color-surface-raised);
    color: var(--ec-color-text);
    box-shadow: var(--ec-shadow-popup);
    font: var(--ec-font);
  }
  .ec-dialog::backdrop {
    background: var(--ec-color-backdrop, rgb(31 35 40 / 0.4));
  }
</style>
