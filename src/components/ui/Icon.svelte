<script lang="ts">
  import { ICONS, type IconName } from "./icons";

  /** Decorative by default; pass `label` when the icon is the only content of a control. */
  let { name, label }: { name: IconName; label?: string } = $props();
</script>

<svg
  class="ec-icon"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  role={label ? "img" : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : "true"}
  focusable="false"
>
  <path d={ICONS[name]} />
</svg>
