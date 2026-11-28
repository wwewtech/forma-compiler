import { chromium } from 'playwright';

/** Серия 2: таблицы, сортировка, прокрутка, выделение. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(900);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── 1. Таблица лексера: количество строк совпадает со счётчиком ──
const lexerCount = await page.evaluate(() => {
  const rows = document.querySelectorAll('.stage-view .data-table tbody tr').length;
  const badge = document.querySelector('.ide-statusbar')?.textContent ?? '';
  const m = badge.match(/(\d+)\s*лексем/);
  return { rows, badgeCount: m ? Number(m[1]) : null };
});
check('Число строк таблицы совпадает со счётчиком лексем',
  lexerCount.rows === lexerCount.badgeCount,
  `строк=${lexerCount.rows}, в статусе=${lexerCount.badgeCount}`);

// ── 2. Фильтры TW/TL/TN/TI дают непустой результат ──
for (const filter of ['TW', 'TL', 'TN', 'TI']) {
  await page.locator('.chip-row button', { hasText: filter }).click();
  await page.waitForTimeout(300);
  const rows = await page.locator('.stage-view .data-table tbody tr').count();
  check(`Фильтр ${filter} даёт строки`, rows > 0, `${rows} строк`);
  await page.locator('.stage-view .data-table tbody tr').first().click();
  await page.waitForTimeout(200);
}

// ── 3. Фильтр «Все» возвращает больше строк, чем любой отдельный ──
await page.locator('.chip-row button', { hasText: 'Все' }).click();
await page.waitForTimeout(300);
const allRows = await page.locator('.stage-view .data-table tbody tr').count();
await page.locator('.chip-row button', { hasText: 'TW' }).click();
await page.waitForTimeout(300);
const twRows = await page.locator('.stage-view .data-table tbody tr').count();
check('Фильтр «Все» показывает больше, чем TW', allRows > twRows, `все=${allRows}, TW=${twRows}`);

// ── 4. Поиск по таблице ──
await page.locator('.chip-row button', { hasText: 'Все' }).click();
await page.waitForTimeout(200);
await page.locator('.mini-search input').fill('write');
await page.waitForTimeout(500);
const searchRows = await page.locator('.stage-view .data-table tbody tr').count();
check('Поиск по «write» что-то находит', searchRows > 0, `${searchRows} строк`);
const searchAllMatch = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.stage-view .data-table tbody tr')];
  return rows.every((r) => r.textContent.toLowerCase().includes('write'));
});
check('Все строки поиска содержат «write»', searchAllMatch);

// ── 5. Поиск без результата ──
await page.locator('.mini-search input').fill('zzzzzz');
await page.waitForTimeout(500);
const noRows = await page.locator('.stage-view .data-table tbody tr').count();
const emptyMsg = await page.locator('.stage-empty').count();
check('Поиск без результата показывает пустое состояние', noRows === 0 && emptyMsg > 0,
  `строк=${noRows}, пустое=${emptyMsg}`);
await page.locator('.mini-search input').fill('');
await page.waitForTimeout(400);

// ── 6. Изменение ширины столбца сохраняется при переключении вкладок ──
const thBefore = await page.evaluate(() => {
  const th = document.querySelectorAll('.data-table thead th')[2];
  return Math.round(th.getBoundingClientRect().width);
});
// Тянем мышью: dragTo не подходит, разделитель перекрывается заголовком.
const handle = page.locator('.data-table thead th:nth-child(3) .col-resizer');
const box = await handle.boundingBox();
if (box) {
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
}
await page.waitForTimeout(400);
const thAfter = await page.evaluate(() => {
  const th = document.querySelectorAll('.data-table thead th')[2];
  return Math.round(th.getBoundingClientRect().width);
});
check('Столбец растягивается', thAfter > thBefore, `${thBefore} → ${thAfter}`);

// ── 7. Переключение вкладок сохраняет ширину ──
await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
await page.waitForTimeout(400);
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);
const thRestored = await page.evaluate(() => {
  const th = document.querySelectorAll('.data-table thead th')[2];
  return Math.round(th.getBoundingClientRect().width);
});
check('Ширина столбца сохраняется между вкладками', thRestored === thAfter,
  `после возврата=${thRestored}, было=${thAfter}`);

// ── 8. Таблица не вылезает за контейнер ──
const overflow = await page.evaluate(() => {
  const scroll = document.querySelector('.stage-view .table-scroll');
  const table = scroll?.querySelector('.data-table');
  if (!scroll || !table) return null;
  return { scrollW: scroll.clientWidth, tableW: table.getBoundingClientRect().width };
});
check('Таблица не шире контейнера', overflow && overflow.tableW <= overflow.scrollW + 2,
  `таблица=${Math.round(overflow?.tableW)}, контейнер=${overflow?.scrollW}`);

// ── 9. Горизонтальная прокрутка таблицы при узком окне ──
await page.setViewportSize({ width: 900, height: 800 });
await page.waitForTimeout(600);
const narrow = await page.evaluate(() => {
  const scroll = document.querySelector('.stage-view .table-scroll');
  return { scrollW: scroll?.scrollWidth, clientW: scroll?.clientWidth };
});
check('На узком окне таблица прокручивается горизонтально',
  narrow.scrollW > narrow.clientW, `scroll=${narrow.scrollW}, client=${narrow.clientW}`);
await page.setViewportSize({ width: 1600, height: 1000 });
await page.waitForTimeout(500);

// ── 10. Двойной клик по разделителю сбрасывает ширину ──
await page.locator('.data-table thead th:nth-child(3) .col-resizer').dblclick();
await page.waitForTimeout(400);
const thReset = await page.evaluate(() => {
  const th = document.querySelectorAll('.data-table thead th')[2];
  return Math.round(th.getBoundingClientRect().width);
});
check('Двойной клик сбрасывает ширину столбца', thReset !== thAfter,
  `после сброса=${thReset}, было=${thAfter}`);

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
