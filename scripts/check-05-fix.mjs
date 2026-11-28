import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(800);
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);

const w = () => page.evaluate(() => Math.round(document.querySelectorAll(".data-table thead th")[2].getBoundingClientRect().width));
const w0 = await w();
const handle = page.locator(".data-table thead th:nth-child(3) .col-resizer");
const box = await handle.boundingBox();
if (box) {
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(500);
}
const w1 = await w();
await page.locator(".stage-tab", { hasText: /ПОЛИЗ/ }).click();
await page.waitForTimeout(400);
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(600);
const w2 = await w();
console.log(`ширина: ${w0} → ${w1} → после возврата ${w2}`);
console.log("сохраняется:", w2 === w1 ? "ДА — исправлено" : "НЕТ");

// Двойной клик сбрасывает
await page.locator(".data-table thead th:nth-child(3) .col-resizer").dblclick();
await page.waitForTimeout(500);
console.log("после двойного клика:", await w());
await browser.close();
