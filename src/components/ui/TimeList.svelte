<script lang="ts">
  /**
   * Time slot list (PRD TP-2, A11Y-1, A11Y-2): ARIA listbox with `aria-activedescendant`.
   * ↑ ↓ ±1 slot · PageUp/PageDown ±1 hour · Home/End first/last · Enter/Space select · type digits to jump.
   */
  import { tick } from "svelte";
  import { buildTimeSlots, nearestSlot } from "../../lib/time";

  let {
    day,
    step = 30,
    format,
    locale = "en-US",
    min = null,
    max = null,
    selected = null,
    label,
    listbox = $bindable(),
    onselect,
  }: {
    day: Date;
    step?: number;
    format: string;
    locale?: string;
    min?: Date | null;
    max?: Date | null;
    selected?: Date | null;
    label: string;
    listbox?: HTMLElement;
    onselect?: (date: Date) => void;
  } = $props();

  const uid = `ec-times-${Math.random().toString(36).slice(2, 9)}`;
  const slots = $derived(buildTimeSlots({ day, step, min, max, selected, format, locale }));
  let active = $state(-1);
  let typed = "";
  let typedAt = 0;

  // Start on the selected slot, else the one nearest to now.
  $effect(() => {
    const list = slots;
    if (active < 0 || active >= list.length) {
      const sel = list.findIndex((s) => s.isSelected);
      active = sel >= 0 ? sel : nearestSlot(list, selected ?? new Date());
    }
  });

  $effect(() => {
    if (active < 0) return;
    void tick().then(() => {
      const el = listbox?.querySelector<HTMLElement>(`#${uid}-${active}`);
      if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" });
    });
  });

  function choose(index: number) {
    const slot = slots[index];
    if (!slot || slot.isDisabled) return;
    onselect?.(slot.date);
  }

  function onkeydown(event: KeyboardEvent) {
    const perHour = Math.max(1, Math.round(60 / Math.max(1, step)));
    const last = slots.length - 1;
    let next: number | null = null;
    switch (event.key) {
      case "ArrowDown":
        next = Math.min(last, active + 1);
        break;
      case "ArrowUp":
        next = Math.max(0, active - 1);
        break;
      case "PageDown":
        next = Math.min(last, active + perHour);
        break;
      case "PageUp":
        next = Math.max(0, active - perHour);
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        choose(active);
        return;
      default:
        if (/^\d$/.test(event.key)) {
          // Type-ahead on the label, e.g. "1", "10", "10:3"
          const now = Date.now();
          typed = now - typedAt < 800 ? typed + event.key : event.key;
          typedAt = now;
          // Prefer a whole hour ("1" → 1:00 before 12:00), then any label starting with the digits.
          const strip = (l: string) => l.replace(/^0(?=\d)/, "");
          let match = slots.findIndex((s) => strip(s.label).startsWith(`${typed}:`));
          if (match < 0) match = slots.findIndex((s) => strip(s.label).startsWith(typed));
          if (match >= 0) next = match;
        }
    }
    if (next !== null) {
      event.preventDefault();
      active = next;
    }
  }
</script>

<div
  bind:this={listbox}
  class="ec-time-list"
  role="listbox"
  tabindex="0"
  aria-label={label}
  aria-activedescendant={active >= 0 ? `${uid}-${active}` : undefined}
  {onkeydown}
>
  {#each slots as slot, i (slot.key)}
    <div
      id="{uid}-{i}"
      class="ec-time-option"
      class:ec-time-active={i === active}
      role="option"
      tabindex="-1"
      data-time={slot.key}
      aria-selected={slot.isSelected}
      aria-disabled={slot.isDisabled ? "true" : undefined}
      onclick={() => choose(i)}
      onkeydown={() => {}}
      onpointerenter={() => (active = i)}
    >
      {slot.label}
    </div>
  {/each}
</div>

<style>
  .ec-time-list {
    display: flex;
    flex-direction: column;
    min-width: 110px;
    max-height: min(280px, var(--ec-popup-max-height, 280px));
    overflow-y: auto;
    border-radius: var(--ec-radius);
    outline: none;
  }
  .ec-time-list:focus-visible {
    box-shadow: var(--ec-focus-ring);
  }
  .ec-time-option {
    flex: none;
    padding: var(--ec-space-1) var(--ec-space-3);
    border-radius: var(--ec-radius-small);
    cursor: pointer;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .ec-time-active {
    background: var(--ec-color-hover);
  }
  .ec-time-list:focus-visible .ec-time-active {
    outline: 2px solid var(--ec-color-focus);
    outline-offset: -2px;
  }
  .ec-time-option[aria-selected="true"] {
    background: var(--ec-color-accent);
    color: var(--ec-color-on-accent);
  }
  .ec-time-option[aria-disabled] {
    color: var(--ec-color-text-disabled);
    cursor: not-allowed;
  }
</style>
