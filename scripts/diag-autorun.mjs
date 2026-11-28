import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const logs = [];
page.on("console", m => logs.push(`[${m.type()}] ${m.text().slice(0, 100)}`));
page.on("pageerror", e => logs.push(`[ERR] ${String(e).slice(0, 100)}`));
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(900);

// Включаем autoRun
await page.keyboard.press("Control+,");
await page.waitForTimeout(600);
await page.locator(".settings-nav-item", { hasText: "Редактор" }).click();
await page.waitForTimeout(300);
await page.locator('.switch-control[aria-label="Запуск после правки"]').click();
await page.waitForTimeout(500);
const settings = await page.evaluate(() => JSON.parse(localStorage.getItem("forma.settings.v1") ?? "{}"));
console.log("autoRun в localStorage:", settings.autoRun);
await page.keyboard.press("Escape");
await page.waitForTimeout(500);

const lex = () => page.evaluate(() => (document.querySelector(".ide-statusbar")?.textContent ?? "").match(/(\d+)\s*лексем/)?.[1]);
console.log("лексем до правки:", await lex());

// Правим
const editor = page.locator(".code-editor");
await editor.click();
await page.keyboard.press("Control+End");
await page.keyboard.insertText("\nwrite(98765)");
await page.waitForTimeout(3000);
console.log("лексем после правки:", await lex());
console.log("код содержит write(98765):", (await editor.inputValue()).includes("98765"));
console.log("\nлоги:", logs.slice(-5).join(" | ") || "нет");
await browser.close();
