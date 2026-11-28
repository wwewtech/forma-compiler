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
await page.keyboard.insertText("program var\n  dim a int\nbegin\n    a as 1\nend.");
await page.waitForTimeout(400);
await editor.click();
await page.keyboard.press("Control+Home");
for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
await page.keyboard.press("End");

const before = (await editor.inputValue()).split("\n")[3];
await page.keyboard.press("Shift+Tab");
await page.waitForTimeout(400);
const afterDedent = (await editor.inputValue()).split("\n")[3];
await page.keyboard.press("Control+z");
await page.waitForTimeout(600);
const afterUndo = (await editor.inputValue()).split("\n")[3];

console.log("=== ГРАНИЧНЫЙ СЛУЧАЙ: Ctrl+Z после Shift+Tab ===");
console.log("до Shift+Tab:    ", JSON.stringify(before));
console.log("после Shift+Tab: ", JSON.stringify(afterDedent));
console.log("после Ctrl+Z:    ", JSON.stringify(afterUndo));
console.log("отмена восстановила отступ:", afterUndo === before ? "ДА" : "НЕТ");

// Проверяем пустой документ
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await page.waitForTimeout(300);
await page.keyboard.press("Shift+Tab");
await page.waitForTimeout(300);
const emptyLen = (await editor.inputValue()).length;
console.log("\nпустой документ + Shift+Tab: длина =", emptyLen, emptyLen === 0 ? "OK" : "ИЗМЕНИЛСЯ");
await browser.close();
