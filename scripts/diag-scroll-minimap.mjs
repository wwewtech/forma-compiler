import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(800);

console.log("=== A. ПРОКРУТКА ПРИ КЛИКЕ ПО СТРОКЕ ТАБЛИЦЫ ===");
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);

const scrollable = await page.evaluate(() => {
  const s = document.querySelector(".code-scroll");
  return { scrollH: s?.scrollHeight, clientH: s?.clientHeight, canScroll: (s?.scrollHeight ?? 0) > (s?.clientHeight ?? 0) };
});
console.log("редактор прокручиваем:", JSON.stringify(scrollable));

// Кликаем по строке в середине таблицы, соответствующей строке 15 кода
const rows = await page.evaluate(() =>
  [...document.querySelectorAll(".stage-view .data-table tbody tr")].map((r, i) => {
    const cells = [...r.querySelectorAll("td")];
    return { i, line: cells[cells.length - 1]?.textContent?.trim() };
  }).slice(0, 20)
);
console.log("первые строки таблицы (line):", JSON.stringify(rows.slice(0, 10)));

// Найдём строку с максимальным номером строки кода
const maxRow = rows.reduce((a, b) => (Number(b.line) > Number(a.line) ? b : a), rows[0]);
console.log("берём строку таблицы с line =", maxRow.line);
await page.locator(".stage-view .data-table tbody tr").nth(maxRow.i).click();
await page.waitForTimeout(1200);
const after = await page.evaluate(() => {
  const s = document.querySelector(".code-scroll");
  const active = document.querySelector(".line-highlights .is-active");
  const lines = [...document.querySelectorAll(".line-highlights > div")];
  return {
    scrollTop: s?.scrollTop,
    activeLine: active ? lines.indexOf(active) + 1 : -1,
    status: [...document.querySelectorAll(".ide-statusbar-item")].find(i => /Стр \d+/.test(i.textContent ?? ""))?.textContent?.trim(),
  };
});
console.log("после клика:", JSON.stringify(after));

console.log("\n=== B. МИНИКАРТА ===");
const minimap = await page.evaluate(() => {
  const m = document.querySelector(".editor-minimap");
  if (!m) return { exists: false };
  return {
    exists: true,
    cls: m.className,
    children: [...m.children].map(c => c.className),
    html: m.innerHTML.slice(0, 200),
  };
});
console.log(JSON.stringify(minimap, null, 1));
await browser.close();
