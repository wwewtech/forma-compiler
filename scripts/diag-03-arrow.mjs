import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);

const status = () => page.evaluate(() => {
  const items = [...document.querySelectorAll(".ide-statusbar-item")];
  return items.find(i => /Стр \d+/.test(i.textContent ?? ""))?.textContent?.replace(/\s+/g, " ").trim();
});
const sel = () => page.evaluate(() => document.querySelector(".code-editor").selectionStart);

await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
await page.waitForTimeout(700);
await page.locator(".code-editor").click();
await page.keyboard.press("Control+End");
await page.waitForTimeout(400);

await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
await page.waitForTimeout(900);
console.log("после смены: статус =", await status(), "| selectionStart =", await sel());

// Клик в редактор ставит каретку туда, куда кликнули
await page.locator(".code-editor").click({ position: { x: 100, y: 60 } });
await page.waitForTimeout(500);
console.log("после клика: статус =", await status(), "| selectionStart =", await sel());

const before = await status();
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(500);
const after = await status();
console.log("после ArrowDown: статус =", after, "| selectionStart =", await sel());
console.log("стрелка сдвинула статус:", before !== after ? "ДА" : "НЕТ");
await browser.close();
