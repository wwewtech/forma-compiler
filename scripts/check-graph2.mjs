import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.locator(".stage-tab", { hasText: /Синтаксис/ }).click();
await page.waitForTimeout(600);

// Свёрнутый вид — компактно
const collapsed = await page.evaluate(() => {
  const c = document.querySelector(".graph-canvas");
  return { innerW: Math.round(document.querySelector(".graph-inner")?.getBoundingClientRect().width ?? 0), scrollW: c?.scrollWidth };
});
console.log("развёрнуто:", JSON.stringify(collapsed));

// Свернём до корня и уменьшим масштаб
await page.locator(".tree-tools .text-button", { hasText: "Свернуть" }).click();
await page.waitForTimeout(500);
for (let i = 0; i < 3; i++) { await page.locator('.tree-zoom button[aria-label="Уменьшить масштаб"]').click(); await page.waitForTimeout(150); }
const zoomed = await page.evaluate(() => {
  const c = document.querySelector(".graph-canvas");
  return {
    nodes: document.querySelectorAll(".graph-node").length,
    zoom: document.querySelector(".tree-zoom span")?.textContent,
    innerW: Math.round(document.querySelector(".graph-inner")?.getBoundingClientRect().width ?? 0),
    fits: (document.querySelector(".graph-inner")?.getBoundingClientRect().width ?? 0) <= (c?.clientWidth ?? 0),
  };
});
console.log("свёрнуто + зум:", JSON.stringify(zoomed));
await page.locator(".stage-view").screenshot({ path: "shots/tree-collapsed.png" });

// Развернём обратно
await page.locator(".tree-tools .text-button", { hasText: "Развернуть" }).click();
await page.waitForTimeout(600);
const expanded = await page.evaluate(() => ({
  nodes: document.querySelectorAll(".graph-node").length,
  wires: document.querySelectorAll(".graph-wires path").length,
}));
console.log("развёрнуто снова:", JSON.stringify(expanded));
await browser.close();
