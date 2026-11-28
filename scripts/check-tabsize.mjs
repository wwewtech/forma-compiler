import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
const read = () => page.evaluate(() => ({
  css: getComputedStyle(document.querySelector(".code-editor")).tabSize,
  var: getComputedStyle(document.querySelector(".code-scroll")).getPropertyValue("--editor-tab-size").trim(),
}));
console.log("по умолчанию:", JSON.stringify(await read()));
await page.keyboard.press("Control+,");
await page.waitForTimeout(600);
await page.locator(".settings-nav-item", { hasText: "Редактор" }).click();
await page.waitForTimeout(300);
await page.locator(".settings-choice").nth(1).locator("button", { hasText: "4" }).click();
await page.waitForTimeout(400);
await page.keyboard.press("Escape");
await page.waitForTimeout(400);
console.log("после tabSize=4:", JSON.stringify(await read()));
await browser.close();
