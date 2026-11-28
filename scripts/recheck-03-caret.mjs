import { chromium } from 'playwright';

/** Строгая перепроверка дефекта 3: каретка при смене программы. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);

const editor = page.locator('.code-editor');
const statusLine = () => page.evaluate(() => {
  const items = [...document.querySelectorAll('.ide-statusbar-item')];
  const pos = items.find((i) => /Стр \d+/.test(i.textContent ?? ''));
  return pos ? pos.textContent.replace(/\s+/g, ' ').trim() : null;
});
const caretPos = () => page.evaluate(() => {
  const ta = document.querySelector('.code-editor');
  return { start: ta.selectionStart, end: ta.selectionEnd };
});
const activeLine = () => page.evaluate(() => {
  const lines = [...document.querySelectorAll('.line-highlights > div')];
  const active = document.querySelector('.line-highlights .is-active');
  return active ? lines.indexOf(active) + 1 : -1;
});

// Программа A, ставим курсор в конец
await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
await page.waitForTimeout(700);
await editor.click();
await page.keyboard.press('Control+End');
await page.waitForTimeout(500);
console.log('=== ПРОГРАММА A ===');
console.log('статус:', await statusLine());
console.log('selectionStart:', (await caretPos()).start);
console.log('подсвечена строка:', await activeLine());

// Переключаем на программу Б
await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
await page.waitForTimeout(1000);
console.log('\n=== ПОСЛЕ ПЕРЕКЛЮЧЕНИЯ НА Б ===');
const s1 = await statusLine();
const c1 = await caretPos();
const a1 = await activeLine();
console.log('статус:', s1);
console.log('selectionStart:', c1.start);
console.log('подсвечена строка:', a1);
console.log('статус равен "Стр 1, Стлб 1":', s1 === 'Стр 1, Стлб 1' ? 'ДА' : 'НЕТ');
console.log('подсвечена строка 1:', a1 === 1 ? 'ДА' : 'НЕТ');

// Кликаем мышью в текст — что покажет статус
await editor.click();
await page.waitForTimeout(500);
const s2 = await statusLine();
console.log('\n=== ПОСЛЕ КЛИКА В ТЕКСТ ===');
console.log('статус:', s2);
console.log('подсвечена строка:', await activeLine());

// Проверяем, что реально записано в состоянии: двигаем стрелкой
await page.keyboard.press('ArrowDown');
await page.waitForTimeout(400);
console.log('\n=== ПОСЛЕ ArrowDown ===');
console.log('статус:', await statusLine());
console.log('подсвечена строка:', await activeLine());

await browser.close();
