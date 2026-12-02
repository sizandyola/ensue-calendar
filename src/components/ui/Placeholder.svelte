<script lang="ts">
  import type { CalendarTheme } from "../../types";
  import { resolveConfig } from "../config.svelte";
  import type { CalendarConfigInput } from "../../lib/config";

  /** Stand-in rendered by elements whose phase has not landed yet (TASKS 3.1, 4.1, 5.1, 5.2, 6.3). */
  let {
    title,
    phase,
    theme = "auto",
    locale,
    labels,
  }: {
    title: string;
    phase: string;
    theme?: CalendarTheme;
    locale?: string;
    labels?: CalendarConfigInput["labels"];
  } = $props();

  const config = $derived(resolveConfig({ locale, labels }));
</script>

<div class="ec-root ec-theme-{theme} ec-placeholder" role="note" lang={config.locale}>
  <strong>{title}</strong>
  <span>Coming in {phase}</span>
</div>

<style>
  .ec-placeholder {
    display: inline-flex;
    flex-direction: column;
    gap: var(--ec-space-1);
    padding: var(--ec-space-2) var(--ec-space-3);
    border: 1px dashed var(--ec-color-border-strong);
    border-radius: var(--ec-radius);
    background: var(--ec-color-surface);
  }
  .ec-placeholder span {
    color: var(--ec-color-text-muted);
  }
</style>
