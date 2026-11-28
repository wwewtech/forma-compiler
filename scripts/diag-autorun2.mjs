import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(900);

// Проверяем: меняется ли счётчик лексем вообще после Ctrl+Enter
const lex = () => page.evaluate(() => (document.querySelector(".ide-statusbar")?.textContent ?? "").match(/(\d+)\s*лексем/)?.[1]);
console.log("до правки:", await lex());

const editor = page.locator(".code-editor");
await editor.click();
await page.keyboard.press("Control+End");
await page.keyboard.insertText("\nwrite(98765)");
await page.waitForTimeout(800);
console.log("после правки, БЕЗ компиляции:", await lex());

// Теперь явный Ctrl+Enter
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1200);
console.log("после Ctrl+Enter:", await lex());

// И ещё одна правка + ожидание
await editor.click();
await page.keyboard.press("Control+End");
await page.keyboard.insertText("\nwrite(11111)");
await page.waitForTimeout(800);
console.log("после второй правки:", await lex());
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1200);
console.log("после второго Ctrl+Enter:", await lex());
await browser.close();
