import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/svelte";
import Icon from "../../src/components/ui/Icon.svelte";
import { ICONS } from "../../src/components/ui/icons";

// A11Y-5: default text colours have ≥ 4.5:1 contrast on their surfaces, in light and dark.
const css = readFileSync(resolve(import.meta.dirname, "../../src/styles/tokens.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/(--ec-[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const light = block(".ec-root");
const dark = { ...light, ...block(".ec-root.ec-theme-dark") };

const pairs: [string, string][] = [
  ["--ec-color-text", "--ec-color-surface"],
  ["--ec-color-text", "--ec-color-surface-raised"],
  ["--ec-color-text", "--ec-color-hover"],
  ["--ec-color-text-muted", "--ec-color-surface"],
  ["--ec-color-text-muted", "--ec-color-surface-raised"],
  ["--ec-color-on-accent", "--ec-color-accent"],
  ["--ec-color-on-accent-soft", "--ec-color-accent-soft"],
  ["--ec-color-on-danger", "--ec-color-danger"],
  ["--ec-color-accent", "--ec-color-surface"],
];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s tokens (TH-1, A11Y-5)", (_name, tokens) => {
  it.each(pairs)("%s on %s ≥ 4.5:1", (fg, bg) => {
    expect(tokens[fg], fg).toBeDefined();
    expect(tokens[bg], bg).toBeDefined();
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(4.5);
  });
});

it("auto theme mirrors the dark preset", () => {
  const start = css.indexOf(".ec-root.ec-theme-auto {");
  const auto = Object.fromEntries(
    [...css.slice(start, css.indexOf("}", start)).matchAll(/(--ec-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
  );
  const darkStart = css.indexOf(".ec-root.ec-theme-dark {");
  const darkAll = Object.fromEntries(
    [...css.slice(darkStart, css.indexOf("}", darkStart)).matchAll(/(--ec-[\w-]+):\s*([^;]+);/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
  expect(auto).toEqual(darkAll);
});

it("has no element selectors outside .ec- scope (TH-2, TH-3)", () => {
  const selectors = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/@media[^{]+\{/g, "")
    .split("}")
    .map((rule) => rule.split("{")[0].trim())
    .filter(Boolean);
  for (const group of selectors) {
    for (const sel of group.split(/,(?![^(]*\))/)) expect(sel.trim(), sel).toMatch(/^\.ec-/);
  }
});

describe("Icon", () => {
  it("is decorative by default", () => {
    const { container } = render(Icon, { name: "calendar" });
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.querySelector("path")).toHaveAttribute("d", ICONS.calendar);
  });

  it("is an image with a name when labelled", () => {
    const { getByRole } = render(Icon, { name: "close", label: "Close" });
    expect(getByRole("img", { name: "Close" })).toBeInTheDocument();
  });
});

// TH-3: host CSS must not change the components. Checked on the source, as jsdom does no layout.
describe("host-proof layout rules", () => {
  const source = (path: string) =>
    readFileSync(resolve(import.meta.dirname, "../..", path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  it("icons set fill/stroke in CSS, so a host `svg { fill: currentColor }` cannot fill them", () => {
    const icon = /\.ec-icon \{([^}]*)\}/.exec(source("src/styles/tokens.css"))![1];
    expect(icon).toMatch(/fill:\s*none/);
    expect(icon).toMatch(/stroke:\s*currentColor/);
  });

  it('agenda like Syncfusion: date at the start of its column, "Title, location" with a visual-only comma', () => {
    const css = source("src/components/scheduler/AgendaView.svelte");
    expect(css).toMatch(/\.ec-agenda-date-button \{[^}]*align-items: flex-start/);
    expect(css).toMatch(/\.ec-event-title:has\(~ \.ec-event-location\)::after\) \{\s*content: "," \/ "";/);
  });

  it("headings keep the calendar font, whatever font the host gives h1-h6", () => {
    expect(source("src/styles/tokens.css")).toMatch(
      /\.ec-root :is\(h1, h2, h3, h4, h5, h6\) \{\s*font-family: inherit;/,
    );
  });

  it("week/day header and all-day rows reserve the body's scrollbar space, so columns line up", () => {
    const css = source("src/components/scheduler/TimeGridView.svelte");
    expect(css).toMatch(/\.ec-timegrid-scroll \{[^}]*scrollbar-gutter: stable/);
    expect(css).toMatch(/\.ec-timegrid-head,\s*\.ec-timegrid-allday \{[^}]*scrollbar-gutter: stable/);
  });

  it("one text-field style (.ec-input, with focus ring) for the editor and the new-event popup", () => {
    const css = source("src/styles/tokens.css");
    expect(css).toMatch(/\.ec-input \{[^}]*border: 1px solid var\(--ec-color-border-strong\)/);
    expect(css).toMatch(/\.ec-input:focus-visible \{[^}]*box-shadow: 0 0 0 1px var\(--ec-color-focus\)/);
    expect(source("src/components/scheduler/Editor.svelte")).not.toMatch(/\.ec-input \{/);
  });

  it("a disabled primary button keeps its text colour and fades as a whole (no grey text on the accent fill)", () => {
    const rule = /\.ec-button-primary:disabled \{([^}]*)\}/.exec(source("src/styles/tokens.css"))![1];
    expect(rule).toMatch(/color:\s*var\(--ec-color-on-accent\)/);
    expect(rule).toMatch(/opacity:\s*0\.5/);
  });

  it("lines of a timed event do not shrink, so a 30-minute event shows its title instead of squashing it", () => {
    expect(source("src/components/scheduler/TimeGridView.svelte")).toMatch(
      /\.ec-timed-event > :global\(\*\) \{\s*flex-shrink:\s*0;/,
    );
  });
});
