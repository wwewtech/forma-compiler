import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1680, height: 1050 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(1000);

console.log("=== ПОЧЕМУ fig_5_3 == fig_5_3b (Синтаксис, Дерево) ===");
await page.locator('[data-preset-id="minimal-derivation"]').click();
await page.waitForTimeout(1100);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1200);
await page.locator(".stage-tab", { hasText: /Синтаксис/ }).click();
await page.waitForTimeout(900);

const tabs = await page.evaluate(() => ({
  subtabs: [...document.querySelectorAll(".segmented-tabs button")].map(b => ({
    text: b.textContent.trim(),
    active: b.getAttribute("aria-selected") === "true" || b.classList.contains("is-active"),
  })),
}));
console.log("вкладки Синтаксиса:", JSON.stringify(tabs, null, 1));

console.log("\n=== ПОЧЕМУ fig_5_1 == fig_5_2b (Лексер) ===");
await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
await page.waitForTimeout(1100);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1200);
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(900);
const lexTabs = await page.evaluate(() => ({
  subtabs: [...document.querySelectorAll(".segmented-tabs button")].map(b => ({
    text: b.textContent.trim(),
    active: b.getAttribute("aria-selected") === "true" || b.classList.contains("is-active"),
  })),
}));
console.log("вкладки Лексера:", JSON.stringify(lexTabs, null, 1));
await browser.close();
