import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1000);

// Вкладка «Вывод»
await page.locator(".console-tabs button", { hasText: "Вывод" }).click();
await page.waitForTimeout(500);

const info = await page.evaluate(() => {
  const btn = document.querySelector('button[aria-label="Копировать вывод"]');
  const output = document.querySelector(".console-body, .console-output, .console-tail");
  return {
    disabled: btn?.disabled,
    ariaDisabled: btn?.getAttribute("aria-disabled"),
    consoleText: output?.textContent?.trim().slice(0, 60),
    hasRows: document.querySelectorAll(".console-output-row, .console-line").length,
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
