import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1680, height: 1050 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(1000);

await page.locator('[data-preset-id="minimal-derivation"]').click();
await page.waitForTimeout(1100);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1200);
await page.locator(".stage-tab", { hasText: /Выполнение/ }).click();
await page.waitForTimeout(900);

// Смотрим, что в консоли и какие вкладки есть
const info = await page.evaluate(() => ({
  consoleTabs: [...document.querySelectorAll(".console-tabs button")].map(b => b.textContent.trim()),
  activeTab: document.querySelector(".console-tabs button.is-active, .console-tabs button[aria-selected='true']")?.textContent?.trim(),
  consoleText: document.querySelector(".console")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 150),
  problemRows: document.querySelectorAll(".problem-row").length,
  outputLines: document.querySelectorAll(".console-line, .output-line").length,
}));
console.log(JSON.stringify(info, null, 1));

// Переключаем на «Вывод»
const outTab = page.locator(".console-tabs button", { hasText: /Вывод/ });
if (await outTab.count() > 0) {
  await outTab.click();
  await page.waitForTimeout(700);
  const after = await page.evaluate(() => ({
    activeTab: document.querySelector(".console-tabs button.is-active, .console-tabs button[aria-selected='true']")?.textContent?.trim(),
    consoleText: document.querySelector(".console")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 100),
  }));
  console.log("\nпосле переключения на «Вывод»:", JSON.stringify(after));
}
await browser.close();
