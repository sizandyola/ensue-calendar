<script lang="ts">
  /** Token reference (TASKS 2.4): every --ec-* token with its live value in the current theme. */
  let { theme }: { theme: "light" | "dark" | "auto" } = $props();

  const groups: Record<string, string[]> = {
    Colour: [
      "surface",
      "surface-raised",
      "surface-sunken",
      "text",
      "text-muted",
      "text-disabled",
      "border",
      "border-strong",
      "hover",
      "accent",
      "accent-hover",
      "on-accent",
      "accent-soft",
      "on-accent-soft",
      "today",
      "danger",
      "on-danger",
      "focus",
      "backdrop",
    ].map((n) => `--ec-color-${n}`),
    "Shape & spacing": [
      "--ec-radius",
      "--ec-radius-small",
      "--ec-radius-round",
      "--ec-space-1",
      "--ec-space-2",
      "--ec-space-3",
      "--ec-space-4",
      "--ec-cell-size",
    ],
    Type: [
      "--ec-font-family",
      "--ec-font-size",
      "--ec-font-size-small",
      "--ec-font-size-large",
      "--ec-line-height",
      "--ec-font-weight-strong",
    ],
    "Elevation & motion": ["--ec-shadow-popup", "--ec-focus-ring", "--ec-z-popup", "--ec-transition"],
  };

  let root: HTMLElement | undefined = $state();
  const values = $derived.by(() => {
    void theme;
    if (!root) return {} as Record<string, string>;
    const style = getComputedStyle(root);
    return Object.fromEntries(
      Object.values(groups)
        .flat()
        .map((t) => [t, style.getPropertyValue(t).trim()]),
    );
  });
</script>

<div class="ec-root ec-theme-{theme} tokens" bind:this={root} data-testid="tokens">
  <p class="muted">
    Override any token on <code>.ec-root</code> (or a parent) to map your design system. Sass users can use
    <code>@include ec-theme((…))</code>
    from <code>@ensue/calendar-core/theme.scss</code>.
  </p>
  {#each Object.entries(groups) as [group, tokens] (group)}
    <h3>{group}</h3>
    <table>
      <tbody>
        {#each tokens as token (token)}
          <tr>
            <td><code>{token}</code></td>
            <td>
              {#if token.startsWith("--ec-color")}<span class="swatch" style="background: var({token})"></span>{/if}
              <code class="muted">{values[token] ?? ""}</code>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/each}
  <h3>Buttons</h3>
  <div class="row">
    <button type="button" class="ec-button">Default</button>
    <button type="button" class="ec-button ec-button-primary">Primary</button>
    <button type="button" class="ec-button" disabled>Disabled</button>
  </div>
</div>

<style>
  .tokens {
    display: block;
    padding: var(--ec-space-3);
    background: var(--ec-color-surface);
    border-radius: var(--ec-radius);
  }
  table {
    border-collapse: collapse;
  }
  td {
    padding: 2px 12px 2px 0;
    vertical-align: middle;
  }
  .swatch {
    display: inline-block;
    width: 20px;
    height: 20px;
    margin-right: 8px;
    vertical-align: middle;
    border: 1px solid var(--ec-color-border);
    border-radius: var(--ec-radius-small);
  }
  .muted {
    color: var(--ec-color-text-muted);
  }
  .row {
    display: flex;
    gap: var(--ec-space-2);
  }
</style>
