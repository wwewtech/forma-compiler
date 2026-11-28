import { chromium } from 'playwright';

/**
 * Строгая перепроверка дефекта 1: Shift+Tab.
 * Фиксируем: что приходит в событие, что происходит с текстом, где курсор.
 */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);

const editor = page.locator('.code-editor');

// Инструментируем: пишем в window, что пришло в keydown
await page.evaluate(() => {
  window.__keys = [];
  const ta = document.querySelector('.code-editor');
  ta.addEventListener('keydown', (e) => {
    window.__keys.push({
      key: e.key,
      shift: e.shiftKey,
      ctrl: e.ctrlKey,
      defaultPrevented: e.defaultPrevented,
    });
  }, true); // capture — до обработчика React
});

await editor.click();
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await page.keyboard.insertText('program var\n  dim a int\nbegin\n    a as 1\nend.');
await page.waitForTimeout(400);

// Ставим курсор в конец строки 4 (там 4 пробела отступа)
await editor.click();
await page.keyboard.press('Control+Home');
for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowDown');
await page.keyboard.press('End');
await page.waitForTimeout(300);

const before = await page.evaluate(() => {
  const ta = document.querySelector('.code-editor');
  return {
    value: ta.value,
    line4: ta.value.split('\n')[3],
    caret: ta.selectionStart,
    keys: [],
  };
});
await page.evaluate(() => { window.__keys = []; });

await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(500);

const after = await page.evaluate(() => {
  const ta = document.querySelector('.code-editor');
  return {
    value: ta.value,
    line4: ta.value.split('\n')[3],
    caret: ta.selectionStart,
    keys: window.__keys,
  };
});

console.log('=== СОБЫТИЕ KEYDOWN ===');
console.log(JSON.stringify(after.keys, null, 1));

console.log('\n=== ТЕКСТ ===');
console.log('до   строка 4:', JSON.stringify(before.line4), 'длина', before.line4.length);
console.log('после строка 4:', JSON.stringify(after.line4), 'длина', after.line4.length);
console.log('длина изменилась на:', after.line4.length - before.line4.length);
console.log('каретка:', before.caret, '→', after.caret);

// Контрольный опыт: то же самое на Tab
await page.keyboard.press('Control+z');
await page.waitForTimeout(300);
await page.evaluate(() => {
  const ta = document.querySelector('.code-editor');
  ta.value = 'program var\n  dim a int\nbegin\n    a as 1\nend.';
  ta.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.waitForTimeout(500);
await editor.click();
await page.keyboard.press('Control+Home');
for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowDown');
await page.keyboard.press('End');
await page.evaluate(() => { window.__keys = []; });
const t0 = await page.evaluate(() => document.querySelector('.code-editor').value.split('\n')[3]);
await page.keyboard.press('Tab');
await page.waitForTimeout(400);
const t1 = await page.evaluate(() => document.querySelector('.code-editor').value.split('\n')[3]);
const tkeys = await page.evaluate(() => window.__keys);
console.log('\n=== КОНТРОЛЬ: Tab ===');
console.log('событие:', JSON.stringify(tkeys));
console.log('до:', JSON.stringify(t0), 'после:', JSON.stringify(t1));
console.log('длина:', t0.length, '→', t1.length);

await browser.close();
