import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);

const editor = page.locator(".code-editor");
const lex = () => page.evaluate(() => (document.querySelector(".ide-statusbar")?.textContent ?? "").match(/(\d+)\s*лексем/g));

console.log("=== проверяю, работает ли Ctrl+Enter ВООБЩЕ ===");
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await editor.click();
await page.keyboard.insertText("program var\n  dim a int\nbegin\n  a as 1;\n  write(a)\nend.");
await page.waitForTimeout(600);
console.log("до Ctrl+Enter:", await lex());

await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1200);
console.log("после Ctrl+Enter:", await lex());

// Теперь меняем программу на другую
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await editor.click();
await page.keyboard.insertText("program var\n  dim a, b int\nbegin\n  a as 1;\n  b as 2;\n  write(a + b)\nend.");
await page.waitForTimeout(600);
console.log("\nпосле замены кода, до Ctrl+Enter:", await lex());
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1200);
console.log("после Ctrl+Enter:", await lex());
await browser.close();
