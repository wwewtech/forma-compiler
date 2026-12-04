import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", e => errors.push(String(e).slice(0, 100)));
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(900);

const src = "program var\n  dim a int\n  dim f float\nbegin\n  a as 101B;\n  a as 17O;\n  a as 42;\n  a as 1AH;\n  f as 2.5;\n  f as 0.1\nend.";
const editor = page.locator(".code-editor");
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await editor.click();
await page.keyboard.insertText(src);
await page.waitForTimeout(500);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1000);

await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);
await page.locator(".segmented-tabs button", { hasText: /Таблицы/ }).click();
await page.waitForTimeout(700);

const tn = await page.evaluate(() => {
  const cards = [...document.querySelectorAll(".board-card")];
  const card = cards.find(c => c.querySelector(".board-card-title")?.textContent?.includes("TN"));
  const rows = [...card.querySelectorAll(".board-row")];
  return rows.map(r => [...r.children].map(s => s.textContent.trim().replace(/\s+/g, " ")));
});
console.log("=== TN: 4 колонки ===");
tn.forEach(r => {
  console.log(`[${r[0]}] лексема="${r[1]}"`);
  console.log(`    тип: ${r[2]}`);
  console.log(`    машинное: ${r[3]}`);
});
console.log("\nошибок JS:", errors.length, errors[0] ?? "");

// Скриншот таблицы
const card = page.locator(".board-card").filter({ hasText: "TN · числа" });
await card.screenshot({ path: "shots/tn-machine-repr.png" });
console.log("\nскриншот: shots/tn-machine-repr.png");
await browser.close();
