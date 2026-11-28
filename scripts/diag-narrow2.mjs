import { chromium } from "playwright";
const browser = await chromium.launch();
for (const w of [900, 800, 700, 600]) {
  const page = await browser.newPage({ viewport: { width: w, height: 800 } });
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.waitForSelector(".code-editor");
  await page.waitForTimeout(700);
  await page.keyboard.press("Control+Enter");
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => {
    const scroll = document.querySelector(".stage-view .table-scroll");
    const table = scroll?.querySelector(".data-table");
    return {
      scrollC: scroll?.clientWidth, scrollS: scroll?.scrollWidth,
      tableW: table ? Math.round(table.getBoundingClientRect().width) : null,
      minW: table?.style.minWidth,
    };
  });
  console.log(`${w}px: контейнер=${info.scrollC} прокрутка=${info.scrollS} таблица=${info.tableW} minWidth=${info.minW} ${info.scrollS > info.scrollC ? "прокручивается" : "НЕ прокручивается"}`);
  await page.close();
}
await browser.close();
