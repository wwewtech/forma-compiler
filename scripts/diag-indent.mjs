import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);

// Меняем размер отступа на 4 и проверяем сохранение в localStorage
await page.keyboard.press("Control+,");
await page.waitForTimeout(600);
await page.locator(".settings-nav-item", { hasText: "Редактор" }).click();
await page.waitForTimeout(300);
await page.locator(".settings-choice button", { hasText: "4" }).first().click();
await page.waitForTimeout(500);

const stored = await page.evaluate(() => {
  const raw = localStorage.getItem("forma.settings.v1");
  return raw ? JSON.parse(raw) : null;
});
console.log("сохранено в localStorage:", JSON.stringify({ indentSize: stored?.indentSize, tabSize: stored?.tabSize }));

await page.keyboard.press("Escape");
await page.waitForTimeout(500);

// Проверяем, что реально читает EditorPane
const editor = page.locator(".code-editor");
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await page.keyboard.insertText("program var\n  dim a int\nbegin\n  a as 1\nend.");
await page.waitForTimeout(500);
await editor.click();
await page.keyboard.press("Control+End");
await page.keyboard.press("Enter");
await page.keyboard.press("Tab");
await page.waitForTimeout(400);
const line = (await editor.inputValue()).split("\n").at(-1);
console.log("после Tab при indentSize=4:", JSON.stringify(line), "→ пробелов:", line.length);

// Проверяем ещё раз localStorage после работы
const stored2 = await page.evaluate(() => JSON.parse(localStorage.getItem("forma.settings.v1") ?? "{}"));
console.log("после работы indentSize в хранилище:", stored2.indentSize);
await browser.close();
