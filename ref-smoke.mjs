import { JSDOM } from "jsdom";
import { readFileSync, readdirSync } from "node:fs";
const dir = `reference-apps/angular-standalone/dist/browser`;
const dom = new JSDOM(`<app-root></app-root>`, { runScripts: "outside-only", pretendToBeVisual: true });
const errs = [];
dom.window.console.error = (...a) => errs.push(a.join(" ").slice(0, 300));
for (const f of readdirSync(dir).filter((f) => f.endsWith(".js"))) dom.window.eval(readFileSync(`${dir}/${f}`, "utf8"));
const wait = (ms = 200) => new Promise((r) => setTimeout(r, ms));
const d = dom.window.document;
const t = (id) => d.getElementById(id)?.textContent;
setTimeout(() => {
  console.log("TIMEOUT; errors:", errs.slice(0, 5));
  process.exit(1);
}, 20000);
await wait(500);
const sch = d.querySelector("#scheduler ensue-scheduler");
console.log("step1 click event");
sch.querySelector('[data-event-id="1"]').click();
console.log("clicked");
await wait();
console.log(
  "custom popup:",
  sch.querySelector(".custom-popup")?.textContent.trim().replace(/\s+/g, " "),
  "| img:",
  sch.querySelector(".custom-popup img")?.getAttribute("src"),
);
sch.querySelector(".custom-edit").click();
console.log("edit clicked");
await wait();
const attach = sch.querySelector("dialog.ec-editor .attach");
console.log("extras:", attach?.textContent.trim());
attach.click();
await wait();
console.log("extras after:", sch.querySelector("dialog.ec-editor .attach")?.textContent.trim());
[...sch.querySelectorAll("dialog.ec-editor button")].find((b) => b.textContent.trim() === "Save").click();
await wait();
console.log("state:", t("sched-state"));
[...sch.querySelectorAll(".ec-toolbar-view")].find((b) => b.dataset.view === "week").click();
await wait();
console.log("view after switch:", t("sched-state"), "| errors:", errs);
process.exit(0);
