import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(900);

const m = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const h = (el) => el ? Math.round(el.getBoundingClientRect().height) : null;
  return {
    viewport: window.innerHeight,
    docScroll: document.documentElement.scrollHeight,
    body: { h: h(document.body), overflow: getComputedStyle(document.body).overflow },
    appShell: { h: h(q(".app-shell")), css: getComputedStyle(q(".app-shell")).height },
    appBody: { h: h(q(".app-body")), overflow: getComputedStyle(q(".app-body")).overflow },
    workspaceShell: { h: h(q(".workspace-shell")), css: getComputedStyle(q(".workspace-shell")).height },
    workspaceMain: { h: h(q(".workspace-main")), overflow: getComputedStyle(q(".workspace-main")).overflow },
    mobileWorkspace: { h: h(q(".mobile-workspace")), css: getComputedStyle(q(".mobile-workspace")).height, overflow: getComputedStyle(q(".mobile-workspace")).overflowY },
    inspector: { h: h(q(".inspector-pane")), minH: getComputedStyle(q(".inspector-pane")).minHeight },
    stageView: { h: h(q(".stage-view")), overflow: getComputedStyle(q(".stage-view")).overflow },
    tableScroll: { h: h(q(".table-scroll")), scrollH: q(".table-scroll")?.scrollHeight },
  };
});
console.log(JSON.stringify(m, null, 1));
await browser.close();
