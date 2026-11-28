import { chromium } from "playwright";
const browser = await chromium.launch();

console.log("=== Проверка утверждения «таблица должна прокручиваться на узком окне» ===");
console.log("Что говорит CSS: .data-table style.minWidth\n");

for (const w of [1600, 1200, 1000, 900, 800, 700, 638, 600, 500]) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 } });
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.waitForSelector(".code-editor");
  await page.waitForTimeout(700);
  await page.keyboard.press("Control+Enter");
  await page.waitForTimeout(900);
  const info = await page.evaluate(() => {
    const scroll = document.querySelector(".stage-view .table-scroll");
    const table = scroll?.querySelector(".data-table");
    if (!scroll || !table) return null;
    return {
      containerW: scroll.clientWidth,
      tableW: Math.round(table.getBoundingClientRect().width),
      scrollW: scroll.scrollWidth,
      minWidth: table.style.minWidth,
      scrolls: scroll.scrollWidth > scroll.clientWidth + 1,
    };
  });
  if (info) {
    console.log(`${String(w).padStart(4)}px | контейнер=${String(info.containerW).padStart(4)} таблица=${String(info.tableW).padStart(4)} прокрутка=${info.scrolls ? "ДА" : "нет"} | minWidth=${info.minWidth}`);
  }
  await page.close();
}
await browser.close();
