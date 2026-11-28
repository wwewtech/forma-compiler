import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(900);
await page.locator(".stage-tab", { hasText: /Синтаксис/ }).click();
await page.waitForTimeout(700);

const info = await page.evaluate(() => ({
  tables: document.querySelectorAll(".stage-view .data-table").length,
  rows: document.querySelectorAll(".stage-view .data-table tbody tr").length,
  subtabs: [...document.querySelectorAll(".subview-tab, .sub-tab, .subview-tabs button")].map(b => b.textContent.trim()),
  viewClass: document.querySelector(".stage-view")?.className,
  html: document.querySelector(".stage-view")?.innerHTML.slice(0, 300),
}));
console.log(JSON.stringify(info, null, 1));
await browser.close();
