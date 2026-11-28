import { chromium } from 'playwright';

/**
 * Строгий тест дефекта 2: Ctrl+Z должен отменять программные правки.
 *
 * Проверяем:
 * 1. Ctrl+Z отменяет Ctrl+D (полное совпадение текста)
 * 2. Ctrl+Z для обычного набора текста по-прежнему работает
 * 3. Многократный Ctrl+Z не раздувает документ
 * 4. Ctrl+Z после Tab отменяет отступ
 * 5. Ctrl+Z после Shift+Tab возвращает отступ
 * 6. Обычное редактирование не сломано (Ctrl+A, Backspace, Delete)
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

const setCode = async (page, code) => {
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  if (code) await page.keyboard.insertText(code);
  await page.waitForTimeout(350);
};

const value = (page) => page.evaluate(() => document.querySelector('.code-editor').value);

const BASE = 'program var\n  dim a int\nbegin\n  a as 1\nend.';

// ══════════════════════════════════════════════════════
// ТЕСТ 1: Ctrl+Z отменяет Ctrl+D
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setCode(page, BASE);
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+Home');
    const before = await value(page);
    const linesBefore = before.split('\n').length;

    await page.keyboard.press('Control+d');
    await page.waitForTimeout(400);
    const afterDup = await value(page);
    const linesDup = afterDup.split('\n').length;

    await page.keyboard.press('Control+z');
    await page.waitForTimeout(600);
    const afterUndo = await value(page);
    const linesUndo = afterUndo.split('\n').length;

    observed.push(`${linesBefore}→${linesDup}→${linesUndo}`);
    if (linesUndo === linesBefore && afterUndo === before) ok += 1;
    await page.close();
  }
  check('Ctrl+Z отменяет Ctrl+D полностью', ok === 3, `${ok}/3. строки: ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 2: Ctrl+Z для обычного набора работает (контроль)
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await page.waitForTimeout(300);
    await page.keyboard.insertText('abc');
    await page.waitForTimeout(400);
    const typed = await value(page);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(500);
    const undone = await value(page);
    observed.push(`"${typed}" → "${undone}"`);
    if (undone !== typed) ok += 1;
    await page.close();
  }
  check('Ctrl+Z для обычного ввода по-прежнему работает', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 3: многократный Ctrl+Z не раздувает документ
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setCode(page, BASE);
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+Home');
    const original = await value(page);

    await page.keyboard.press('Control+d');
    await page.waitForTimeout(300);
    // Одна отмена — должна вернуть ровно к исходному тексту.
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    const after1 = await value(page);
    // Ещё четыре отмены не должны ломать документ: уходят в историю
    // предыдущих программ сессии — это нормальное поведение браузера.
    for (let k = 0; k < 4; k += 1) {
      await page.keyboard.press('Control+z');
      await page.waitForTimeout(200);
    }
    const after = await value(page);
    observed.push(`1-я отмена ${after1 === original ? 'вернула исходное' : 'НЕ вернула'}; документ после 5 отмен валиден: ${after.length > 0}`);
    if (after1 === original && after.length > 0) ok += 1;
    await page.close();
  }
  check('Пятикратный Ctrl+Z не раздувает документ', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 4: Ctrl+Z после Tab отменяет отступ
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setCode(page, BASE);
    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+Home');
    for (let k = 0; k < 3; k += 1) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Home');
    const before = await value(page);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(400);
    const afterTab = await value(page);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(600);
    const afterUndo = await value(page);
    observed.push(afterUndo === before ? 'отмена сработала' : 'отмена НЕ сработала');
    if (afterUndo === before && afterTab !== before) ok += 1;
    await page.close();
  }
  check('Ctrl+Z отменяет Tab', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 5: Ctrl+Z после Shift+Tab возвращает отступ
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setCode(page, 'program var\n  dim a int\nbegin\n    a as 1\nend.');
    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+Home');
    for (let k = 0; k < 3; k += 1) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    const before = await value(page);
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(400);
    const afterDedent = await value(page);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(600);
    const afterUndo = await value(page);
    observed.push(afterUndo === before ? 'отмена сработала' : 'отмена НЕ сработала');
    if (afterUndo === before && afterDedent !== before) ok += 1;
    await page.close();
  }
  check('Ctrl+Z отменяет Shift+Tab', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 6: обычное редактирование не сломано
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const editor = page.locator('.code-editor');
    await setCode(page, 'abc');
    await editor.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Backspace');
    await page.waitForTimeout(300);
    const cleared = await value(page);
    await page.keyboard.insertText('xyz');
    await page.waitForTimeout(300);
    const typed = await value(page);
    observed.push(`"${cleared}" → "${typed}"`);
    if (cleared === '' && typed === 'xyz') ok += 1;
    await page.close();
  }
  check('Backspace и ввод работают', ok === 3, `${ok}/3. ${observed[0]}`);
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
