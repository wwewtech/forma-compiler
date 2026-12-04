import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(900);

// Программа со всеми видами чисел: bin, oct, dec, hex, real
const src = "program var\n  dim a int\n  dim f float\nbegin\n  a as 101B;\n  a as 17O;\n  a as 42;\n  a as 1AH;\n  f as 2.5\nend.";
const editor = page.locator(".code-editor");
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await editor.click();
await page.keyboard.insertText(src);
await page.waitForTimeout(500);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1000);

// Открываем Лексер -> Таблицы
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);
await page.locator(".segmented-tabs button", { hasText: /Таблицы/ }).click();
await page.waitForTimeout(700);

const tn = await page.evaluate(() => {
  const cards = [...document.querySelectorAll(".board-card")];
  const card = cards.find(c => c.querySelector(".board-card-title")?.textContent?.includes("TN"));
  if (!card) return null;
  const rows = [...card.querySelectorAll(".board-row")];
  return rows.map(r => [...r.children].map(s => s.textContent.trim()));
});
console.log("=== TN В ИНТЕРФЕЙСЕ ===");
console.log("колонок в строке:", tn?.[0]?.length);
tn?.forEach(r => console.log("  " + JSON.stringify(r)));

// Что реально в данных
const data = await page.evaluate(() => window.__FORMA_DEBUG__ ?? null);
await browser.close();
