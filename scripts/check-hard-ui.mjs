import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", e => errors.push(String(e)));
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(900);

const list = await page.evaluate(() => ({
  count: document.querySelectorAll('[data-preset-id]').length,
  hard: [...document.querySelectorAll('[data-preset-id]')].filter(e => e.getAttribute("data-preset-id").startsWith("hard-")).length,
}));
console.log("СПИСОК:", JSON.stringify(list));

// Открываем сложную программу и запускаем
await page.locator('[data-preset-id="hard-20-stress"]').click();
await page.waitForTimeout(900);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1200);
const result = await page.evaluate(() => ({
  welcome: Boolean(document.querySelector(".stage-welcome")),
  lexerRows: document.querySelectorAll(".stage-view .data-table tbody tr").length,
  status: document.querySelector(".ide-statusbar")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 60),
}));
console.log("ПОСЛЕ ЗАПУСКА:", JSON.stringify(result));
console.log("ошибок JS:", errors.length);
await browser.close();
