import { chromium } from 'playwright';

/**
 * Строгий тест дефекта 8: размер отступа применяется к Tab.
 *
 * Проверяем:
 * 1. indentSize=2 → Tab вставляет 2 пробела
 * 2. indentSize=4 → Tab вставляет 4 пробела
 * 3. Настройка сохраняется в localStorage
 * 4. Многострочный отступ тоже использует indentSize
 * 5. Shift+Tab снимает столько же, сколько Tab добавляет
 * 6. Каретка встаёт сразу после отступа (позиция совпадает с числом пробелов)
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
  return page;
};

const setIndent = async (page, value) => {
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
  await page.waitForTimeout(300);
  await page.locator('.settings-choice button', { hasText: String(value) }).first().click();
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
};

const clearEditor = async (page) => {
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  await editor.click();
};

const readValue = (page) => page.evaluate(() => document.querySelector('.code-editor').value);
const readCaret = (page) => page.evaluate(() => document.querySelector('.code-editor').selectionStart);

// ══════════════════════════════════════════════════════
// ТЕСТ 1: indentSize=2 → 2 пробела
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setIndent(page, 2);
    await clearEditor(page);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(400);
    const value = await readValue(page);
    observed.push(`${value.length} пробелов`);
    if (value === '  ') ok += 1;
    await page.close();
  }
  check('indentSize=2: Tab вставляет 2 пробела', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 2: indentSize=4 → 4 пробела
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setIndent(page, 4);
    await clearEditor(page);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(400);
    const value = await readValue(page);
    observed.push(`${value.length} пробелов`);
    if (value === '    ') ok += 1;
    await page.close();
  }
  check('indentSize=4: Tab вставляет 4 пробела', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 3: настройка сохраняется в localStorage
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setIndent(page, 4);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('forma.settings.v1') ?? '{}').indentSize);
    observed.push(`сохранено indentSize=${stored}`);
    if (stored === 4) ok += 1;
    await page.close();
  }
  check('indentSize сохраняется в localStorage', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 4: многострочный отступ использует indentSize
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setIndent(page, 4);
    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await editor.click();
    await page.keyboard.insertText('program var\ndim a int\ndim b int\nbegin\n  a as 1\nend.');
    await page.waitForTimeout(400);
    await editor.click();
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Home');
    // Выделяем две строки
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+End');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(500);
    const lines = (await readValue(page)).split('\n');
    const line2 = lines[1];
    const line3 = lines[2];
    observed.push(`строка 2: ${JSON.stringify(line2.slice(0, 8))}, строка 3: ${JSON.stringify(line3.slice(0, 8))}`);
    if (line2.startsWith('    ') && line3.startsWith('    ')) ok += 1;
    await page.close();
  }
  check('Многострочный отступ использует indentSize', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 5: Shift+Tab снимает столько же
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setIndent(page, 4);
    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await editor.click();
    await page.keyboard.insertText('program var\n        a as 1\nend.');
    await page.waitForTimeout(400);
    await editor.click();
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(500);
    const line = (await readValue(page)).split('\n')[1];
    observed.push(`было 8 пробелов → стало ${JSON.stringify(line)}`);
    // 8 пробелов минус 4 (indentSize) = 4
    if (line === '    a as 1') ok += 1;
    await page.close();
  }
  check('Shift+Tab снимает 4 пробела при indentSize=4', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 6: каретка встаёт после отступа
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setIndent(page, 4);
    await clearEditor(page);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(400);
    const value = await readValue(page);
    const caret = await readCaret(page);
    observed.push(`текст ${value.length} символов, каретка на ${caret}`);
    if (value.length === 4 && caret === 4) ok += 1;
    await page.close();
  }
  check('Каретка встаёт сразу после отступа', ok === 3, `${ok}/3. ${observed[0]}`);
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
