import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);

const editor = page.locator(".code-editor");
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await page.waitForTimeout(300);

// indentSize по умолчанию 2 — Tab вставляет 2
await editor.click();
await page.keyboard.press("Tab");
await page.waitForTimeout(400);
const two = (await editor.inputValue()).length;
console.log("indentSize=2: Tab вставил", two, "пробелов");

// Меняем на 4
await page.keyboard.press("Control+,");
await page.waitForTimeout(600);
await page.locator(".settings-nav-item", { hasText: "Редактор" }).click();
await page.waitForTimeout(300);
await page.locator(".settings-choice button", { hasText: "4" }).first().click();
await page.waitForTimeout(400);
await page.keyboard.press("Escape");
await page.waitForTimeout(500);

await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await page.waitForTimeout(300);
await editor.click();
await page.keyboard.press("Tab");
await page.waitForTimeout(400);
const four = (await editor.inputValue()).length;
console.log("indentSize=4: Tab вставил", four, "пробелов");
console.log("дефект 8 всё ещё есть:", four !== 4 ? "ДА (вставлено " + four + ")" : "исправлен");
await browser.close();
