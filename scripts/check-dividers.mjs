import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);
const found = await page.evaluate(() => {
  const out = {};
  for (const sel of [".rail-resizer", ".workspace-resize-handle", ".split-pane-handle", ".col-resizer", "[data-col-resizer]", ".th-resizer"]) {
    out[sel] = document.querySelectorAll(sel).length;
  }
  // Ищем любые элементы с ролью separator
  out.separators = [...document.querySelectorAll('[role="separator"]')].map(e => String(e.className).split(" ")[0]);
  return out;
});
console.log(JSON.stringify(found, null, 1));
await browser.close();
