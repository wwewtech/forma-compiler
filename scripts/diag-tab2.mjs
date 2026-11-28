import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);

// Сценарий A: фокус на body, потом Tab
await page.evaluate(() => document.body.focus());
let presses = 0, reached = false;
for (let i = 0; i < 60; i++) {
  await page.keyboard.press("Tab");
  presses++;
  reached = await page.evaluate(() => document.activeElement?.classList?.contains("code-editor") === true);
  if (reached) break;
}
console.log("A. с body:", presses, "нажатий,", reached ? "дошло" : "не дошло");

// Сценарий B: свежая страница без клика
const page2 = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page2.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page2.waitForSelector(".code-editor");
await page2.waitForTimeout(800);
let p2 = 0, r2 = false;
for (let i = 0; i < 60; i++) {
  await page2.keyboard.press("Tab");
  p2++;
  r2 = await page2.evaluate(() => document.activeElement?.classList?.contains("code-editor") === true);
  if (r2) break;
}
console.log("B. свежая страница:", p2, "нажатий,", r2 ? "дошло" : "не дошло");

// Сценарий C: поиск в фокусе
await page2.locator(".rail-search input").focus();
let p3 = 0, r3 = false;
for (let i = 0; i < 60; i++) {
  await page2.keyboard.press("Tab");
  p3++;
  r3 = await page2.evaluate(() => document.activeElement?.classList?.contains("code-editor") === true);
  if (r3) break;
}
console.log("C. из поиска:", p3, "нажатий,", r3 ? "дошло" : "не дошло");
await browser.close();
