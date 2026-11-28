import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(900);

const editor = page.locator(".code-editor");
const lex = () => page.evaluate(() => (document.querySelector(".ide-statusbar")?.textContent ?? "").match(/(\d+)\s*лексем/)?.[1]);
console.log("до правки:", await lex());
console.log("код конец:", JSON.stringify((await editor.inputValue()).slice(-30)));

await editor.click();
await page.keyboard.press("Control+End");
await page.keyboard.insertText("\nwrite(98765)");
await page.waitForTimeout(500);
const code = await editor.inputValue();
console.log("после вставки, конец кода:", JSON.stringify(code.slice(-40)));
console.log("лексем без компиляции:", await lex());

await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1500);
console.log("лексем после Ctrl+Enter:", await lex());
await browser.close();
