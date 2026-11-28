import { chromium } from 'playwright';

/** Строгая перепроверка дефекта 5: ширина столбца при смене вкладки. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(900);

const colWidth = () => page.evaluate(() =>
  Math.round(document.querySelectorAll('.data-table thead th')[2].getBoundingClientRect().width));

const dragColumn = async (deltaX) => {
  const handle = page.locator('.data-table thead th:nth-child(3) .col-resizer');
  const box = await handle.boundingBox();
  if (!box) return false;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + deltaX, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  return true;
};

await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);

const w0 = await colWidth();
console.log('исходная ширина столбца 3:', w0);

await dragColumn(70);
const w1 = await colWidth();
console.log('после растяжки:', w1, '(изменилась:', w1 !== w0, ')');

// Смена вкладки
await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
await page.waitForTimeout(500);
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(700);
const w2 = await colWidth();
console.log('после возврата на Лексер:', w2);
console.log('ширина сохранилась:', w2 === w1 ? 'ДА' : 'НЕТ');

// Контроль: сохраняется ли ширина внутри самой вкладки (без ухода)
await dragColumn(40);
const w3 = await colWidth();
await page.locator('.segmented-tabs button', { hasText: 'Таблицы' }).click();
await page.waitForTimeout(600);
await page.locator('.segmented-tabs button', { hasText: 'Лексемы' }).click();
await page.waitForTimeout(700);
const w4 = await colWidth();
console.log('\nКонтроль: суб-вкладки внутри Лексера');
console.log('после растяжки:', w3, '→ после возврата:', w4, '(сохранилось:', w4 === w3 ? 'ДА' : 'НЕТ', ')');

// Проверяем, живёт ли состояние в компоненте: читаем исходник
await browser.close();
