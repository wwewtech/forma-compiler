import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(900);

// Показываем ВСЕ элементы статусбара
const items = await page.evaluate(() =>
  [...document.querySelectorAll(".ide-statusbar-item, .pipeline-item")].map(i => i.textContent.replace(/\s+/g, " ").trim())
);
console.log("элементы статусбара:", JSON.stringify(items, null, 1));

const editor = page.locator(".code-editor");
await editor.click();
await page.keyboard.press("Control+End");
await page.keyboard.insertText("\nwrite(98765)");
await page.waitForTimeout(600);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1200);

const after = await page.evaluate(() =>
  [...document.querySelectorAll(".ide-statusbar-item, .pipeline-item")].map(i => i.textContent.replace(/\s+/g, " ").trim())
);
console.log("\nпосле правки и Ctrl+Enter:", JSON.stringify(after, null, 1));
await browser.close();
