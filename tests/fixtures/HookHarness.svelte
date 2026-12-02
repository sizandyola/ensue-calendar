<script lang="ts">
  import HookSlot from "../../src/components/ui/HookSlot.svelte";
  import type { RenderHook } from "../../src/types";

  let {
    hook = $bindable(),
    context = $bindable({ title: "a" }),
    visible = $bindable(true),
  }: { hook?: RenderHook<{ title: string }> | null; context?: { title: string }; visible?: boolean } = $props();
</script>

{#if visible}
  <HookSlot {hook} {context}>
    {#snippet fallback(ctx)}<p class="fallback">Default {ctx.title}</p>{/snippet}
  </HookSlot>
{/if}
