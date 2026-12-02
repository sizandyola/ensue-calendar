<script lang="ts" generics="C">
  /**
   * Renders a consumer render hook (PRD §8.5) or the built-in `fallback` when no hook is set.
   * The hook re-runs when `hook` or the `context` object changes; its cleanup runs first, and on unmount.
   * Size changes of hook content re-position the surrounding popup automatically (Popup observes its size).
   */
  import type { Snippet } from "svelte";
  import type { RenderHook } from "../../types";

  let {
    hook,
    context,
    fallback,
    class: className = "",
  }: {
    hook?: RenderHook<C> | null;
    context: C;
    fallback?: Snippet<[C]>;
    class?: string;
  } = $props();

  let container: HTMLElement | undefined = $state();

  $effect(() => {
    if (!hook || !container) return;
    const el = container;
    let cleanup: void | (() => void);
    try {
      cleanup = hook(context, el);
    } catch (error) {
      console.error("[ensue-calendar] render hook failed:", error);
    }
    return () => {
      try {
        cleanup?.();
      } finally {
        el.replaceChildren();
      }
    };
  });
</script>

{#if hook}
  <div class="ec-hook {className}" bind:this={container}></div>
{:else if fallback}
  {@render fallback(context)}
{/if}

<style>
  .ec-hook {
    display: contents;
  }
</style>
