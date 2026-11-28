import { chromium } from 'playwright';

/** Проверка: настройки, которые объявлены, но могут не работать. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);

const editor = page.locator('.code-editor');
const setCode = async (code) => {
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(code);
  await page.waitForTimeout(400);
};

const openSettings = async (section) => {
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  if (section) {
    await page.locator('.settings-nav-item', { hasText: section }).click();
    await page.waitForTimeout(300);
  }
};

const closeSettings = async () => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
};

// ═══ A. Размер отступа 4 против 2 ═══
await setCode('program var\n  dim a int\nbegin\n  a as 1\nend.');
await editor.click();
await page.keyboard.press('Control+End');
await page.keyboard.press('Enter');
await page.waitForTimeout(200);

// Сначала отступ 2
await openSettings('Редактор');
const indent2 = await page.evaluate(() =>
  document.querySelector('.settings-choice [aria-checked="true"]')?.textContent?.trim());
console.log('=== A. РАЗМЕР ОТСТУПА ===');
console.log('текущий выбор:', indent2);
await closeSettings();

const before2 = (await editor.inputValue()).split('\n').length;
await editor.click();
await page.keyboard.press('Control+End');
await page.keyboard.press('Enter');
await page.keyboard.press('Tab');
await page.waitForTimeout(300);
const lineAfterTab2 = (await editor.inputValue()).split('\n').at(-1);
console.log('отступ 2 → Tab даёт:', JSON.stringify(lineAfterTab2), `(${lineAfterTab2.length} пробелов)`);

// Ставим отступ 4
await openSettings('Редактор');
await page.locator('.settings-choice button', { hasText: '4' }).first().click();
await page.waitForTimeout(400);
await closeSettings();

await setCode('program var\n  dim a int\nbegin\n  a as 1\nend.');
await editor.click();
await page.keyboard.press('Control+End');
await page.keyboard.press('Enter');
await page.keyboard.press('Tab');
await page.waitForTimeout(300);
const lineAfterTab4 = (await editor.inputValue()).split('\n').at(-1);
console.log('отступ 4 → Tab даёт:', JSON.stringify(lineAfterTab4), `(${lineAfterTab4.length} пробелов)`);
console.log('настройка влияет:', lineAfterTab2.length !== lineAfterTab4.length ? 'ДА' : 'НЕТ — дефект');

// ═══ B. Ширина табуляции ═══
console.log('\n=== B. ШИРИНА ТАБУЛЯЦИИ ===');
await openSettings('Редактор');
const tabSizeButtons = await page.locator('.settings-choice').nth(1).locator('button').allInnerTexts();
console.log('доступные значения:', JSON.stringify(tabSizeButtons));
// Меняем с 2 на 4
await page.locator('.settings-choice').nth(1).locator('button', { hasText: '4' }).click();
await page.waitForTimeout(400);
await closeSettings();

await setCode('program var\n  dim a int\nbegin\n  a as 1\nend.');
await editor.click();
await page.keyboard.press('Control+End');
await page.keyboard.press('Enter');
await page.keyboard.press('Tab');
await page.waitForTimeout(300);
const afterTabSize = (await editor.inputValue()).split('\n').at(-1);
console.log('Tab при tabSize=4 даёт:', JSON.stringify(afterTabSize), `(${afterTabSize.length} пробелов)`);

// Проверяем, где вообще читается tabSize в коде
const tabSizeUsage = await page.evaluate(() => {
  // Ищем в исходниках через загруженные модули невозможно, поэтому проверяем косвенно:
  // меняем tabSize и смотрим, меняется ли что-то в поведении редактирования
  return null;
});

// ═══ C. Автозапуск ═══
console.log('\n=== C. АВТОЗАПУСК ===');
await openSettings('Редактор');
const autoRunToggle = page.locator('.switch-control[aria-label="Запуск после правки"]');
const autoRunBefore = await autoRunToggle.getAttribute('aria-checked');
console.log('автозапуск выключен по умолчанию:', autoRunBefore === 'false');
await autoRunToggle.click();
await page.waitForTimeout(400);
await closeSettings();

await setCode('program var\n  dim a int\nbegin\n  a as 1;\n  write(a)\nend.');
await page.waitForTimeout(300);
// Запоминаем состояние статуса, потом правим код БЕЗ Ctrl+Enter
const statusBefore = await page.evaluate(() =>
  document.querySelector('.ide-statusbar')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 60));
await editor.click();
await page.keyboard.press('Control+End');
await page.keyboard.insertText('\n# правка #');
await page.waitForTimeout(1500);
const statusAfter = await page.evaluate(() =>
  document.querySelector('.ide-statusbar')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 60));
console.log('статус до правки:', statusBefore);
console.log('статус после правки (без Ctrl+Enter):', statusAfter);
console.log('автозапуск сработал:', statusBefore !== statusAfter ? 'ДА' : 'НЕТ — дефект');

await browser.close();
