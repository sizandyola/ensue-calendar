<script lang="ts">
  /**
   * Popup layer in hostile containers (TASKS 2.6, PRD DP-7, CO-4): a Material/CDK-style overlay pane
   * (transform + overflow hidden + z-index), a native modal <dialog>, and a small scroll container.
   */
  import Popup from "../../src/components/ui/Popup.svelte";
  import CalendarGrid from "../../src/components/ui/CalendarGrid.svelte";
  import { resolveConfig } from "../../src/components/config.svelte";

  let { theme }: { theme: "light" | "dark" | "auto" } = $props();
  const config = $derived(resolveConfig());

  let overlayOpen = $state(false);
  let dialog: HTMLDialogElement | undefined = $state();
  const open = $state({ overlay: false, dialog: false, scroll: false });
  const anchors: Record<string, HTMLButtonElement | undefined> = $state({});
  let picked = $state("—");

  function pick(date: Date, key: keyof typeof open) {
    picked = date.toDateString();
    open[key] = false;
  }
</script>

<div class="ec-root ec-theme-{theme} page">
  <p>Last picked: <strong data-testid="picked">{picked}</strong></p>

  <section>
    <h3>1. Material-style overlay dialog</h3>
    <button type="button" class="ec-button" data-testid="open-overlay" onclick={() => (overlayOpen = true)}>
      Open overlay dialog
    </button>
    {#if overlayOpen}
      <div class="cdk-backdrop"></div>
      <div class="cdk-pane" role="dialog" aria-label="Overlay dialog" data-testid="overlay-pane">
        <p>Pane uses <code>transform</code>, <code>overflow: hidden</code> and <code>z-index: 1000</code>.</p>
        <button
          type="button"
          class="ec-button"
          bind:this={anchors.overlay}
          data-testid="trigger-overlay"
          onclick={() => (open.overlay = !open.overlay)}
        >
          Pick a date
        </button>
        <button type="button" class="ec-button" onclick={() => (overlayOpen = false)}>Close dialog</button>
        <Popup bind:open={open.overlay} anchor={anchors.overlay} label="Choose date">
          <CalendarGrid {config} onselect={(d) => pick(d, "overlay")} />
        </Popup>
      </div>
    {/if}
  </section>

  <section>
    <h3>2. Native modal &lt;dialog&gt;</h3>
    <button type="button" class="ec-button" data-testid="open-dialog" onclick={() => dialog?.showModal()}>
      Open native dialog
    </button>
    <dialog bind:this={dialog} class="native" data-testid="native-dialog">
      <p>Esc closes the popup first, then the dialog.</p>
      <button
        type="button"
        class="ec-button"
        bind:this={anchors.dialog}
        data-testid="trigger-dialog"
        onclick={() => (open.dialog = !open.dialog)}
      >
        Pick a date
      </button>
      <button type="button" class="ec-button" onclick={() => dialog?.close()}>Close dialog</button>
      <Popup bind:open={open.dialog} anchor={anchors.dialog} label="Choose date">
        <CalendarGrid {config} onselect={(d) => pick(d, "dialog")} />
      </Popup>
    </dialog>
  </section>

  <section>
    <h3>3. Scroll container</h3>
    <div class="scroller" data-testid="scroller">
      <p>Scroll down to the trigger; the popup follows it and is never clipped.</p>
      <div style="height: 160px"></div>
      <button
        type="button"
        class="ec-button"
        bind:this={anchors.scroll}
        data-testid="trigger-scroll"
        onclick={() => (open.scroll = !open.scroll)}
      >
        Pick a date
      </button>
      <div style="height: 300px"></div>
      <Popup bind:open={open.scroll} anchor={anchors.scroll} label="Choose date">
        <CalendarGrid {config} onselect={(d) => pick(d, "scroll")} />
      </Popup>
    </div>
  </section>
</div>

<style>
  .page {
    display: block;
    padding: var(--ec-space-3);
    background: var(--ec-color-surface);
    border-radius: var(--ec-radius);
  }
  section {
    margin-bottom: var(--ec-space-4);
  }
  .cdk-backdrop {
    position: fixed;
    inset: 0;
    z-index: 1000;
    background: var(--ec-color-backdrop);
  }
  .cdk-pane {
    position: fixed;
    top: 50%;
    left: 50%;
    z-index: 1000;
    width: min(360px, calc(100vw - 32px));
    max-height: 200px;
    padding: var(--ec-space-4);
    overflow: hidden;
    transform: translate(-50%, -50%);
    border-radius: var(--ec-radius);
    background: var(--ec-color-surface-raised);
    box-shadow: var(--ec-shadow-popup);
  }
  .native {
    border: 1px solid var(--ec-color-border);
    border-radius: var(--ec-radius);
    background: var(--ec-color-surface-raised);
    color: var(--ec-color-text);
  }
  .scroller {
    height: 160px;
    overflow: auto;
    padding: var(--ec-space-2);
    border: 1px solid var(--ec-color-border);
    border-radius: var(--ec-radius);
  }
</style>
