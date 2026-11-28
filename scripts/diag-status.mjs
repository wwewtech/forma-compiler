import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(800);

await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);

const status = () => page.evaluate(() => {
  const items = [...document.querySelectorAll(".ide-statusbar-item")];
  return items.find(i => /Стр \d+/.test(i.textContent ?? ""))?.textContent?.replace(/\s+/g, " ").trim();
});
const activeLine = () => page.evaluate(() => {
  const lines = [...document.querySelectorAll(".line-highlights > div")];
  const a = document.querySelector(".line-highlights .is-active");
  return a ? lines.indexOf(a) + 1 : -1;
});

console.log("=== ДЕФЕКТ: статус не следует за кликом по таблице ===");
console.log("до клика: статус =", await status(), "| подсветка =", await activeLine());

// Кликаем по строке таблицы с номером строки кода 5
const target = await page.evaluate(() => {
  const rows = [...document.querySelectorAll(".stage-view .data-table tbody tr")];
  for (let i = 0; i < rows.length; i++) {
    const cells = [...rows[i].querySelectorAll("td")];
    const line = Number(cells[cells.length - 1]?.textContent?.trim());
    if (line === 5) return { i, line };
  }
  return null;
});
console.log("кликаем по строке таблицы, соответствующей строке кода", target?.line);
await page.locator(".stage-view .data-table tbody tr").nth(target.i).click();
await page.waitForTimeout(800);

console.log("после клика: статус =", await status(), "| подсветка =", await activeLine());
console.log("проблема: подсветка на строке", await activeLine(), ", а статус показывает", await status());

// Проверяем, обновится ли статус при движении в редакторе
await page.locator(".code-editor").click();
await page.waitForTimeout(400);
console.log("\nпосле клика в редактор: статус =", await status());
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(400);
console.log("после ArrowDown: статус =", await status());
await browser.close();
