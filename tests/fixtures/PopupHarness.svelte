<script lang="ts">
  import Popup from "../../src/components/ui/Popup.svelte";
  import type { CloseReason } from "../../src/components/ui/popup/popup";

  let { onclose, onouterkey }: { onclose?: (r: CloseReason) => void; onouterkey?: (k: string) => void } = $props();
  let open = $state(false);
  let trigger: HTMLButtonElement | undefined = $state();
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="outer" onkeydown={(e) => onouterkey?.(e.key)}>
  <button bind:this={trigger} type="button" onclick={() => (open = !open)}>trigger</button>
  <button type="button" class="elsewhere">elsewhere</button>
  <Popup
    bind:open
    anchor={trigger}
    label="Test popup"
    onclose={(r) => {
      open = false;
      onclose?.(r);
    }}
  >
    <button type="button" class="first">first</button>
    <button type="button" class="last">last</button>
  </Popup>
</div>
