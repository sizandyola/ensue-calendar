<script lang="ts">
  /**
   * The text field shared by every picker: combobox input, optional clear button and a popup toggle.
   * Purely presentational; the picker owns value, typing and popup state.
   */
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons";

  let {
    input = $bindable(),
    field = $bindable(),
    value,
    placeholder,
    readonly = true,
    disabled = false,
    required = false,
    invalid = false,
    open = false,
    popupId,
    label,
    inputId,
    clearable = false,
    clearLabel,
    toggles,
    onclear,
    oninput,
    onblur,
    onfocus,
    onkeydown,
    onclick,
  }: {
    input?: HTMLInputElement;
    field?: HTMLDivElement;
    value: string;
    placeholder: string;
    readonly?: boolean;
    disabled?: boolean;
    required?: boolean;
    invalid?: boolean;
    open?: boolean;
    popupId: string;
    label?: string;
    inputId?: string;
    /** Show the clear button (caller decides: showClear && has value && !disabled). */
    clearable?: boolean;
    clearLabel: string;
    /** Popup toggle buttons, in order (one for most pickers; date + time for the date-time picker). */
    toggles: { icon: IconName; label: string; active: boolean; onclick: () => void }[];
    onclear?: () => void;
    oninput?: (text: string) => void;
    onblur?: () => void;
    onfocus?: () => void;
    onkeydown?: (event: KeyboardEvent) => void;
    onclick?: () => void;
  } = $props();
</script>

<div class="ec-field" class:ec-field-invalid={invalid} class:ec-field-disabled={disabled} bind:this={field}>
  <input
    bind:this={input}
    id={inputId}
    class="ec-field-input"
    type="text"
    autocomplete="off"
    {value}
    {placeholder}
    {readonly}
    {disabled}
    role="combobox"
    aria-label={label}
    aria-haspopup="dialog"
    aria-expanded={open}
    aria-controls={open ? popupId : undefined}
    aria-required={required ? "true" : undefined}
    aria-invalid={invalid ? "true" : undefined}
    {onclick}
    {onfocus}
    {onblur}
    {onkeydown}
    oninput={(e) => oninput?.(e.currentTarget.value)}
  />
  {#if clearable}
    <button type="button" class="ec-button ec-button-icon ec-field-clear" aria-label={clearLabel} onclick={onclear}>
      <Icon name="close" />
    </button>
  {/if}
  {#each toggles as t (t.icon)}
    <button
      type="button"
      class="ec-button ec-button-icon ec-field-toggle"
      class:ec-field-toggle-active={t.active}
      aria-label={t.label}
      aria-haspopup="dialog"
      aria-expanded={t.active}
      tabindex="-1"
      {disabled}
      onclick={t.onclick}
    >
      <Icon name={t.icon} />
    </button>
  {/each}
</div>
