import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(900);

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`); };

const activeLine = () => page.evaluate(() => {
  const lines = [...document.querySelectorAll(".line-highlights > div")];
  const active = document.querySelector(".line-highlights .is-active");
  return active ? lines.indexOf(active) + 1 : -1;
});

// 1. Клик по строке таблицы подсвечивает нужную строку
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(400);
const rowLine = await page.evaluate(() => {
  const rows = [...document.querySelectorAll(".stage-view .data-table tbody tr")];
  const r = rows[6];
  const cells = [...r.querySelectorAll("td")];
  return cells.length ? Number(cells[cells.length - 1].textContent.trim()) : null;
});
await page.locator(".stage-view .data-table tbody tr").nth(6).click();
await page.waitForTimeout(600);
const fromTable = await activeLine();
check("Клик по строке таблицы подсвечивает её строку", fromTable === rowLine, `таблица=${rowLine}, подсветка=${fromTable}`);

// 2. Возврат в код перехватывает управление
await page.locator(".code-editor").click();
await page.keyboard.press("Control+Home");
await page.waitForTimeout(400);
const afterHome = await activeLine();
check("Ctrl+Home возвращает подсветку на первую строку", afterHome === 1, `${afterHome}`);

// 3. Стрелки вниз двигают подсветку
await page.keyboard.press("ArrowDown");
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(400);
const afterDown = await activeLine();
check("Стрелки двигают подсветку", afterDown === 3, `${afterDown}`);

// 4. Многократное переключение вкладок не ломает подсветку
for (const tab of ["Синтаксис", "Семантика", "ПОЛИЗ", "Выполнение", "Лексер"]) {
  await page.locator(".stage-tab", { hasText: new RegExp(tab) }).click();
  await page.waitForTimeout(250);
}
await page.locator(".code-editor").click();
await page.keyboard.press("Control+End");
await page.waitForTimeout(500);
const afterTabs = await activeLine();
check("После многих переключений подсветка работает", afterTabs > 0, `строка ${afterTabs}`);

// 5. Клик по пустой области панели не сбрасывает каретку.
// Берём именно пустое место шапки вкладок, а не строку таблицы:
// клик по строке намеренно переводит подсветку на её строку.
const beforeEmpty = await activeLine();
await page.locator(".stage-bar").click({ position: { x: 400, y: 15 } });
await page.waitForTimeout(400);
const afterEmpty = await activeLine();
check("Клик по пустому месту панели не сбрасывает подсветку", afterEmpty === beforeEmpty, `${beforeEmpty} → ${afterEmpty}`);

// 6. Настройки не ломают
await page.keyboard.press("Control+,");
await page.waitForTimeout(500);
await page.keyboard.press("Escape");
await page.waitForTimeout(400);
const afterSettings = await activeLine();
check("После настроек подсветка на месте", afterSettings === beforeEmpty, `${afterSettings}`);

await browser.close();
const failed = results.filter(r => !r.ok);
console.log(`\n${"=".repeat(50)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) failed.forEach(r => console.log(" -", r.name));
process.exit(failed.length ? 1 : 0);
