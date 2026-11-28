import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(900);

const read = () => page.evaluate(() => {
  const bar = document.querySelector(".ide-statusbar");
  const items = [...bar.querySelectorAll(".ide-statusbar-item, .pipeline-item")];
  return {
    fullText: bar.textContent.replace(/\s+/g, " ").trim(),
    items: items.map(i => i.textContent.replace(/\s+/g, " ").trim()),
  };
});

console.log("=== ДО правки ===");
const before = await read();
console.log("items:", JSON.stringify(before.items));

await page.keyboard.press("Control+,");
await page.waitForTimeout(600);
await page.locator(".settings-nav-item", { hasText: "Редактор" }).click();
await page.waitForTimeout(300);
await page.locator(".switch-control[aria-label=\"Запуск после правки\"]").click();
await page.waitForTimeout(400);
await page.keyboard.press("Escape");
await page.waitForTimeout(500);

const editor = page.locator(".code-editor");
await editor.click();
await page.keyboard.press("Control+End");
await page.keyboard.insertText("\nwrite(999)");
await page.waitForTimeout(2500);

console.log("\n=== ПОСЛЕ правки ===");
const after = await read();
console.log("items:", JSON.stringify(after.items));

// Считаем лексемы из активного этапа
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(600);
const lexTable = await page.evaluate(() => ({
  rows: document.querySelectorAll(".stage-view .data-table tbody tr").length,
}));
console.log("\nстрок в таблице лексера после правки:", lexTable.rows);
await browser.close();
