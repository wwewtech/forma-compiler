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
await editor.click();
await page.keyboard.insertText("program var\n  dim a int\nbegin\n    a as 1\nend.");
await page.waitForTimeout(400);

// Каретка в НАЧАЛЕ строки 4
await editor.click();
await page.keyboard.press("Control+Home");
for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
await page.keyboard.press("Home");
const before = (await editor.inputValue()).split("\n")[3];
await page.keyboard.press("Shift+Tab");
await page.waitForTimeout(400);
const after = (await editor.inputValue()).split("\n")[3];
console.log("=== каретка В НАЧАЛЕ строки ===");
console.log("до:   ", JSON.stringify(before));
console.log("после:", JSON.stringify(after));
console.log("отступ снят:", after.length < before.length ? "ДА" : "НЕТ");

// Каретка в СЕРЕДИНЕ строки
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await editor.click();
await page.keyboard.insertText("program var\n  dim a int\nbegin\n    a as 1\nend.");
await page.waitForTimeout(400);
await editor.click();
await page.keyboard.press("Control+Home");
for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowRight");
const before2 = (await editor.inputValue()).split("\n")[3];
await page.keyboard.press("Shift+Tab");
await page.waitForTimeout(400);
const after2 = (await editor.inputValue()).split("\n")[3];
console.log("\n=== каретка В СЕРЕДИНЕ строки ===");
console.log("до:   ", JSON.stringify(before2));
console.log("после:", JSON.stringify(after2));
console.log("отступ снят:", after2.length < before2.length ? "ДА" : "НЕТ");
await browser.close();
