import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1680, height: 1050 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(1000);

await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
await page.waitForTimeout(1100);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1200);
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(900);

const snap = async (label) => {
  const s = await page.evaluate(() => ({
    active: [...document.querySelectorAll(".segmented-tabs button")].find(b => b.getAttribute("aria-selected")==="true" || b.classList.contains("is-active"))?.textContent?.trim(),
    hasTable: document.querySelectorAll(".data-table").length,
    hasBoard: document.querySelectorAll(".board-card").length,
    viewHtmlLen: document.querySelector(".stage-view")?.innerHTML.length,
  }));
  console.log(`${label}: ${JSON.stringify(s)}`);
};

await snap("до переключения");
const btn = page.locator(".segmented-tabs button", { hasText: /Таблицы/ });
console.log("кнопка «Таблицы» найдена:", await btn.count());
await btn.click();
await page.waitForTimeout(1000);
await snap("после клика на «Таблицы»");

// Пробуем через текст точнее
const allBtns = await page.evaluate(() => [...document.querySelectorAll(".segmented-tabs button")].map(b => b.textContent.trim()));
console.log("все кнопки:", JSON.stringify(allBtns));
await browser.close();
