import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(900);
const src = "program var\n  dim a int\n  dim f float\nbegin\n  a as 1AH;\n  f as 0.1\nend.";
const editor = page.locator(".code-editor");
await editor.click(); await page.keyboard.press("Control+a"); await page.keyboard.press("Delete");
await editor.click(); await page.keyboard.insertText(src); await page.waitForTimeout(500);
await page.keyboard.press("Control+Enter"); await page.waitForTimeout(1000);
await page.locator(".stage-tab", { hasText: /Лексер/ }).click(); await page.waitForTimeout(500);
await page.locator(".segmented-tabs button", { hasText: /Таблицы/ }).click(); await page.waitForTimeout(700);

const info = await page.evaluate(() => {
  const card = [...document.querySelectorAll(".board-card")].find(c => c.querySelector(".board-card-title")?.textContent?.includes("TN"));
  const cells = [...card.querySelectorAll(".board-row")[0].children];
  const repr = cells[3];
  const b = repr.getBoundingClientRect();
  return {
    cellWidth: Math.round(b.width),
    scrollWidth: repr.scrollWidth,
    clientWidth: repr.clientWidth,
    realOverflow: repr.scrollWidth - repr.clientWidth,
    text: repr.textContent.trim().slice(0, 60),
    whiteSpace: getComputedStyle(repr).whiteSpace,
    wordBreak: getComputedStyle(repr).wordBreak,
    cardInner: Math.round(card.getBoundingClientRect().width) - 24,
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
