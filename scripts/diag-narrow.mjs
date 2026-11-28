import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(900);

const info = await page.evaluate(() => {
  const scroll = document.querySelector(".stage-view .table-scroll");
  const table = scroll?.querySelector(".data-table");
  const ths = table ? [...table.querySelectorAll("thead th")].map(th => Math.round(th.getBoundingClientRect().width)) : [];
  return {
    scrollClient: scroll?.clientWidth,
    scrollScroll: scroll?.scrollWidth,
    tableWidth: table ? Math.round(table.getBoundingClientRect().width) : null,
    tableMinWidth: table?.style.minWidth,
    thWidths: ths,
    thSum: ths.reduce((a, b) => a + b, 0),
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
