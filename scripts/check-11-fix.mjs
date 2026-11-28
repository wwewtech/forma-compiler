import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(900);
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);

const target = await page.evaluate(() => {
  const rows = [...document.querySelectorAll(".stage-view .data-table tbody tr")];
  for (let k = 0; k < rows.length; k++) {
    const cells = [...rows[k].querySelectorAll("td")];
    if (Number(cells[cells.length - 1]?.textContent?.trim()) === 5) return k;
  }
  return null;
});
await page.locator(".stage-view .data-table tbody tr").nth(target).click();
await page.waitForTimeout(800);

const state = await page.evaluate(() => {
  const items = [...document.querySelectorAll(".ide-statusbar-item")];
  const status = items.find(i => /Стр \d+/.test(i.textContent ?? ""))?.textContent?.replace(/\s+/g, " ").trim();
  const lines = [...document.querySelectorAll(".line-highlights > div")];
  const a = document.querySelector(".line-highlights .is-active");
  return { status, active: a ? lines.indexOf(a) + 1 : -1 };
});
console.log("подсветка: строка", state.active);
console.log("статусбар:", state.status);
console.log("совпадает:", state.status === `Стр ${state.active}, Стлб 1` ? "ДА" : "НЕТ");
await browser.close();
