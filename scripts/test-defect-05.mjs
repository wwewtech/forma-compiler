import { chromium } from 'playwright';

/**
 * Строгий тест дефекта 5: ширина столбца сохраняется при смене этапа.
 *
 * Проверяем:
 * 1. Ширина переживает уход на другой этап и возврат
 * 2. Ширина переживает обход всех пяти этапов
 * 3. Двойной клик сбрасывает к исходной
 * 4. Растягивание мышью работает
 * 5. Столбцы не наезжают друг на друга
 * 6. Ширины независимы по столбцам (растяжение одного не меняет другой)
 *
 * Каждая проверка — 3 повтора в свежем окне.
 */

const browser = await chromium.launch();
const results = [];

const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const fresh = async () => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(500);
  return page;
};

const colWidth = (page, index) =>
  page.evaluate(
    (i) => Math.round(document.querySelectorAll('.data-table thead th')[i].getBoundingClientRect().width),
    index,
  );

const dragColumn = async (page, index, deltaX) => {
  const handle = page.locator(`.data-table thead th:nth-child(${index + 1}) .col-resizer`);
  const box = await handle.boundingBox();
  if (!box) return false;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + deltaX, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  return true;
};

const gotoStage = async (page, name) => {
  await page.locator('.stage-tab', { hasText: new RegExp(name) }).click();
  await page.waitForTimeout(500);
};

// ══════════════════════════════════════════════════════
// ТЕСТ 1: ширина переживает уход и возврат
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const before = await colWidth(page, 2);
    await dragColumn(page, 2, 70);
    const widened = await colWidth(page, 2);
    await gotoStage(page, 'ПОЛИЗ');
    await gotoStage(page, 'Лексер');
    const afterReturn = await colWidth(page, 2);
    observed.push(`${before}→${widened}→${afterReturn}`);
    if (widened > before + 40 && afterReturn === widened) ok += 1;
    await page.close();
  }
  check('Ширина переживает уход на «ПОЛИЗ» и возврат', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 2: ширина переживает обход всех пяти этапов
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await dragColumn(page, 2, 70);
    const widened = await colWidth(page, 2);
    for (const stage of ['Синтаксис', 'Семантика', 'ПОЛИЗ', 'Выполнение', 'Лексер']) {
      await gotoStage(page, stage);
    }
    const after = await colWidth(page, 2);
    observed.push(`растянуто ${widened} → после обхода 5 этапов ${after}`);
    if (after === widened) ok += 1;
    await page.close();
  }
  check('Ширина переживает обход всех пяти этапов', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 3: двойной клик сбрасывает к исходной
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const original = await colWidth(page, 2);
    await dragColumn(page, 2, 70);
    const widened = await colWidth(page, 2);
    await page.locator('.data-table thead th:nth-child(3) .col-resizer').dblclick();
    await page.waitForTimeout(500);
    const reset = await colWidth(page, 2);
    observed.push(`${original}→${widened}→после двойного клика ${reset}`);
    if (widened > original && Math.abs(reset - original) <= 2) ok += 1;
    await page.close();
  }
  check('Двойной клик сбрасывает ширину к исходной', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 4: растягивание мышью работает
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const before = await colWidth(page, 1);
    await dragColumn(page, 1, 50);
    const after = await colWidth(page, 1);
    observed.push(`столбец 2: ${before} → ${after}`);
    if (after > before + 30) ok += 1;
    await page.close();
  }
  check('Растягивание столбца мышью работает', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 5: столбцы не наезжают друг на друга
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await dragColumn(page, 2, 120);
    const overlaps = await page.evaluate(() => {
      const ths = [...document.querySelectorAll('.data-table thead th')];
      const boxes = ths.map((t) => t.getBoundingClientRect());
      let count = 0;
      for (let k = 1; k < boxes.length; k += 1) {
        if (boxes[k].left < boxes[k - 1].right - 1) count += 1;
      }
      return count;
    });
    observed.push(`пересечений: ${overlaps}`);
    if (overlaps === 0) ok += 1;
    await page.close();
  }
  check('После растяжения столбцы не наезжают', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 6: ширины независимы по столбцам
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const before2 = await colWidth(page, 2);
    const before3 = await colWidth(page, 3);
    await dragColumn(page, 2, 70);
    const after2 = await colWidth(page, 2);
    const after3 = await colWidth(page, 3);
    observed.push(`столбец 3: ${before2}→${after2}, столбец 4: ${before3}→${after3}`);
    // Растяжение третьего не должно радикально менять четвёртый
    if (after2 > before2 + 40 && Math.abs(after3 - before3) <= 20) ok += 1;
    await page.close();
  }
  check('Ширины столбцов независимы', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ИТОГ
// ══════════════════════════════════════════════════════
const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(60)}`);
console.log(`ПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНЕ ПРОЙДЕНО:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(failed.length ? 1 : 0);
