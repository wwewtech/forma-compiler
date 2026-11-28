import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);

const editor = page.locator(".code-editor");

// Точная проверка Shift+Tab
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await page.keyboard.insertText("program var\n  dim a int\nbegin\n    a as 1\nend.");
await page.waitForTimeout(400);

// Ставим курсор на строку с отступом
await editor.click();
await page.keyboard.press("Control+Home");
await page.keyboard.press("ArrowDown");
await page.keyboard.press("ArrowDown");
await page.keyboard.press("ArrowDown");
await page.keyboard.press("End");
const before = await editor.inputValue();
const beforeLine = before.split("\n")[3];

await page.keyboard.press("Shift+Tab");
await page.waitForTimeout(400);
const after = await editor.inputValue();
const afterLine = after.split("\n")[3];

console.log("строка до Shift+Tab:", JSON.stringify(beforeLine));
console.log("строка после Shift+Tab:", JSON.stringify(afterLine));
console.log("убрался ли отступ:", afterLine.length < beforeLine.length ? "ДА" : "НЕТ — БАГ");

// Ctrl+Z после Ctrl+D
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await page.keyboard.insertText("program var\n  dim a int\nbegin\n  a as 1\nend.");
await page.waitForTimeout(400);
await editor.click();
await page.keyboard.press("Control+Home");
const b = await editor.inputValue();
await page.keyboard.press("Control+d");
await page.waitForTimeout(400);
const mid = await editor.inputValue();
await page.keyboard.press("Control+z");
await page.waitForTimeout(500);
const a = await editor.inputValue();
console.log("\nстрок до Ctrl+D:", b.split("\n").length);
console.log("строк после Ctrl+D:", mid.split("\n").length);
console.log("строк после Ctrl+Z:", a.split("\n").length);
console.log("undo работает:", a === b ? "ДА" : "НЕТ — БАГ");
await browser.close();
