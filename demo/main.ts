// Consume the library from source, exactly as an app would consume the ESM entry.
import "../src/entries/index";
import { mount, unmount } from "svelte";
import type { CalendarTheme } from "../src/types";
import { createReactiveProps } from "../src/elements/reactive-props.svelte";
import { pages } from "./pages";

const nav = document.getElementById("nav")!;
const page = document.getElementById("page")!;
const themeSelect = document.getElementById("theme") as HTMLSelectElement;
const state = createReactiveProps({ theme: "auto" as CalendarTheme });
let mounted: Record<string, unknown> | null = null;

nav.innerHTML = (["Components", "Foundations"] as const)
  .map(
    (group) =>
      `<h2 class="demo-nav-group">${group}</h2>` +
      pages
        .filter((p) => p.group === group)
        .map((p) => `<a href="#/${p.id}" data-page="${p.id}">${p.title}</a>`)
        .join(""),
  )
  .join("");

function applyTheme() {
  state.theme = themeSelect.value as CalendarTheme;
  document.documentElement.dataset.theme = state.theme;
  page.querySelectorAll<HTMLElement & { theme: CalendarTheme }>("[data-ec]").forEach((el) => (el.theme = state.theme));
}

function render() {
  if (mounted) {
    void unmount(mounted);
    mounted = null;
  }
  const id = location.hash.replace(/^#\//, "") || pages[0].id;
  const current = pages.find((p) => p.id === id) ?? pages[0];
  page.innerHTML = `<h2>${current.title}</h2><section class="demo-stage" data-testid="stage">${current.html ?? ""}</section>`;
  const stage = page.querySelector<HTMLElement>(".demo-stage")!;
  if (current.component) mounted = mount(current.component, { target: stage, props: state });
  stage.querySelectorAll<HTMLElement>(":scope > *").forEach((el) => {
    if (el.tagName.startsWith("ENSUE-")) el.dataset.ec = "";
  });
  nav.querySelectorAll("a").forEach((a) => a.toggleAttribute("aria-current", a.dataset.page === current.id));
  applyTheme();
}

themeSelect.addEventListener("change", applyTheme);
window.addEventListener("hashchange", render);
render();
