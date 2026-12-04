import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(900);

const src = "program var\n  dim a int\n  dim f float\nbegin\n  a as 101B;\n  a as 1AH;\n  f as 0.1\nend.";
const editor = page.locator(".code-editor");
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await editor.click();
await page.keyboard.insertText(src);
await page.waitForTimeout(500);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(1000);
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);
await page.locator(".segmented-tabs button", { hasText: /Таблицы/ }).click();
await page.waitForTimeout(700);

const layout = await page.evaluate(() => {
  const cards = [...document.querySelectorAll(".board-card")];
  const card = cards.find(c => c.querySelector(".board-card-title")?.textContent?.includes("TN"));
  const rows = [...card.querySelectorAll(".board-row")];
  const cardBox = card.getBoundingClientRect();
  return {
    cardWidth: Math.round(cardBox.width),
    cardScrollW: card.scrollWidth,
    overflowX: card.scrollWidth - Math.round(cardBox.width),
    rows: rows.map(r => {
      const box = r.getBoundingClientRect();
      const cells = [...r.children].map(c => {
        const b = c.getBoundingClientRect();
        return { w: Math.round(b.width), overflow: c.scrollWidth > c.clientWidth + 1 };
      });
      return {
        rowH: Math.round(box.height),
        outOfCard: Math.round(box.right) > Math.round(cardBox.right) + 1,
        cells,
      };
    }),
  };
});
console.log("ширина карточки:", layout.cardWidth);
console.log("переполнение по X:", layout.overflowX, layout.overflowX <= 0 ? "OK" : "ПРОБЛЕМА");
console.log("\nстроки:");
layout.rows.forEach((r, i) => {
  console.log(`  [${i+1}] высота=${r.rowH}px выход за карточку=${r.outOfCard} ширины ячеек=${JSON.stringify(r.cells.map(c=>c.w))} переполнение=${r.cells.map(c=>c.overflow)}`);
});
await browser.close();
