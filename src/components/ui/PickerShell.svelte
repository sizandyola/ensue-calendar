<script module lang="ts">
  export type CloseReason = "select" | "escape" | "outside" | "api";
  export interface PickerApi {
    /** Set the value from the popup (normalised by the picker); fires `input` + `change` when it changed. */
    commit: (value: Date | null) => void;
    close: (reason?: CloseReason) => void;
    /** Popup mode chosen by the toggle that opened it (`modes[i].id`), or `"default"` with a single toggle. */
    readonly mode: string;
  }
  /** One popup toggle of a picker with several (e.g. date + time in the date-time picker, TP-3). */
  export interface PickerMode {
    id: string;
    icon: import("./icons").IconName;
    label: string;
  }
</script>

<script lang="ts" generics="V extends { valid: boolean }">
  /**
   * Single-value picker logic shared by the date, time and date-time pickers (PRD DP-1 – DP-7, TP-1 – TP-4):
   * field + popup, optional typing with parse errors, validity publishing (property, `validitychange`,
   * ElementInternals), form value, `change`/`input`/`open`/`close` events. Pickers supply formatting, parsing,
   * validation and the popup content.
   */
  import type { Snippet } from "svelte";
  import Popup from "./Popup.svelte";
  import PickerField from "./PickerField.svelte";
  import type { IconName } from "./icons";
  import type { ElementContext } from "../../elements/base";
  import { sameFlags, type ValidityFlags } from "../../lib/calendar/validity-flags";

  let {
    ctx,
    value,
    disabled,
    required,
    allowTyping,
    clearable,
    label,
    inputId,
    placeholder,
    popupLabel,
    popupClass,
    toggleLabel,
    clearLabel,
    toggleIcon,
    format,
    parse,
    validate,
    report,
    serialize,
    equals,
    modes,
    onopen,
    initialFocus,
    popup,
  }: {
    ctx: ElementContext;
    value: Date | null;
    disabled: boolean;
    required: boolean;
    allowTyping: boolean;
    /** `showClear` option; the shell hides the button when empty or disabled. */
    clearable: boolean;
    label?: string;
    inputId?: string;
    placeholder: string;
    popupLabel: string;
    popupClass: string;
    toggleLabel: string;
    clearLabel: string;
    toggleIcon: IconName;
    format: (value: Date) => string;
    parse: (text: string) => Date | null;
    validate: (value: Date | null, parseError: boolean) => V;
    /** ElementInternals flags + message for a validity object. */
    report: (validity: V) => { flags: ValidityStateFlags; message: string };
    serialize: (value: Date) => string;
    /** Same value for the purpose of change events (e.g. same day for the date picker). */
    equals: (a: Date, b: Date) => boolean;
    /** Several toggles, each opening the popup in its own mode; the first is the default (field click, Alt+↓). */
    modes?: PickerMode[];
    /** Prepare popup state before it opens (or switches to another mode). */
    onopen: (mode: string) => void;
    initialFocus: () => HTMLElement | null | undefined;
    popup: Snippet<[PickerApi]>;
  } = $props();

  const uid = `ec-picker-${Math.random().toString(36).slice(2, 9)}`;
  let input: HTMLInputElement | undefined = $state();
  let field: HTMLDivElement | undefined = $state();
  let open = $state(false);
  let mode = $state("default");
  const toggles = $derived(
    (modes ?? [{ id: "default", icon: toggleIcon, label: toggleLabel }]).map((m) => ({
      icon: m.icon,
      label: m.label,
      active: open && mode === m.id,
      onclick: () => toggle(m.id),
    })),
  );
  let draft: string | null = $state(null);
  let parseError = $state(false);
  let touched = $state(false);

  const display = $derived(draft ?? (value ? format(value) : ""));
  const validity = $derived(validate(value, parseError));
  const invalid = $derived(touched && !validity.valid);

  $effect(() => {
    const v = validity;
    const current = (ctx as unknown as { validity?: ValidityFlags }).validity;
    if (!current || !sameFlags(v as ValidityFlags, current)) {
      ctx.set("validity", v);
      ctx.emit("validitychange", v);
    }
    const { flags, message } = report(v);
    ctx.internals?.setValidity?.(flags, message, input);
  });

  $effect(() => {
    ctx.internals?.setFormValue?.(value ? serialize(value) : null);
  });

  // An external value change (property, form reset) discards any half-typed text.
  let ownValue: Date | null | undefined = undefined;
  $effect(() => {
    if (value === ownValue) return;
    ownValue = undefined;
    draft = null;
    parseError = false;
  });

  function commit(next: Date | null) {
    if ((next === null && value === null) || (next && value && equals(next, value))) return;
    ownValue = next;
    ctx.set("value", next);
    ctx.emit("input", { value: next });
    ctx.emit("change", { value: next });
  }

  export function openPicker(next: string = modes?.[0]?.id ?? "default") {
    if (disabled || open) return;
    mode = next;
    onopen(next);
    open = true;
    ctx.emit("open");
  }

  /** A toggle closes its own popup, or switches an open popup to its mode. */
  function toggle(id: string) {
    if (!open) openPicker(id);
    else if (mode === id) closePicker("api");
    else {
      mode = id;
      onopen(id);
      queueMicrotask(() => initialFocus()?.focus());
    }
  }

  export function closePicker(reason: CloseReason = "api") {
    if (!open) return;
    open = false;
    touched = true;
    ctx.emit("close", { reason });
  }

  export function focusInput() {
    input?.focus();
  }

  function commitTyped() {
    if (draft === null) return;
    touched = true; // a commit attempt shows errors right away
    const text = draft.trim();
    if (text === "") {
      parseError = false;
      draft = null;
      commit(null);
      return;
    }
    const parsed = parse(text);
    if (parsed) {
      parseError = false;
      draft = null;
      commit(parsed);
    } else {
      commit(null);
      parseError = true;
      draft = text;
    }
  }

  function onkeydown(event: KeyboardEvent) {
    if (disabled) return;
    if (allowTyping) {
      if (event.key === "Enter") commitTyped();
      else if (event.altKey && event.key === "ArrowDown") {
        event.preventDefault();
        openPicker();
      }
      return;
    }
    if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
      event.preventDefault();
      openPicker();
    }
  }

  function clear() {
    draft = null;
    parseError = false;
    commit(null);
    touched = true;
    input?.focus();
  }

  const api: PickerApi = {
    commit,
    close: closePicker,
    get mode() {
      return mode;
    },
  };
</script>

<PickerField
  bind:input
  bind:field
  value={display}
  {placeholder}
  readonly={!allowTyping}
  {disabled}
  {required}
  {invalid}
  {open}
  popupId="{uid}-popup"
  {label}
  {inputId}
  clearable={clearable && !!value && !disabled}
  {clearLabel}
  {toggles}
  onclear={clear}
  oninput={(text) => (draft = text)}
  onblur={() => {
    commitTyped();
    if (!open) touched = true;
  }}
  {onkeydown}
  onclick={() => !allowTyping && openPicker()}
/>

<Popup
  {open}
  anchor={field}
  id="{uid}-popup"
  label={popupLabel}
  class={popupClass}
  {initialFocus}
  onclose={(reason) => closePicker(reason)}
>
  {@render popup(api)}
</Popup>
