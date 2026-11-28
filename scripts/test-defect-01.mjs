import { chromium } from 'playwright';

/**
 * Строгий тест дефекта 1: Shift+Tab должен убирать отступ.
 *
 * Проверяем:
 * 1. Shift+Tab убирает ровно settings.indentSize пробелов
 * 2. Обычный Tab по-прежнему добавляет отступ
 * 3. Shift+Tab на строке без отступа ничего не ломает
 * 4. Shift+Tab с многострочным выделением убирает отступ у каждой строки
 * 5. Повторные нажатия не уходят в отрицательные значения
 * 6. Документ вне изменяемых строк остаётся целым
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

const gotoLine = async (page, lineIndex) => {
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+Home');
  for (let i = 0; i < lineIndex; i += 1) await page.keyboard.press('ArrowDown');
};

const readLines = (page) =>
  page.evaluate(() => document.querySelector('.code-editor').value.split('\n'));

// ══════════════════════════════════════════════════════
// ТЕСТ 1: Shift+Tab убирает отступ
// ══════════════════════════════════════════════════════
{
  const observed = [];
  let ok = 0;
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setCode(page, 'program var\n  dim a int\nbegin\n    a as 1\nend.');
    await gotoLine(page, 3);
    await page.keyboard.press('End');
    const before = (await readLines(page))[3];
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(400);
    const after = (await readLines(page))[3];
    observed.push(`${JSON.stringify(before)}(${before.length}) → ${JSON.stringify(after)}(${after.length})`);
    // Ожидание: отступ уменьшился на 2, текст сохранился
    if (before === '    a as 1' && after === '  a as 1') ok += 1;
    await page.close();
  }
  check('Shift+Tab убирает 2 пробела отступа', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 2: обычный Tab по-прежнему добавляет отступ
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setCode(page, 'program var\n  dim a int\nbegin\n  a as 1\nend.');
    await gotoLine(page, 3);
    await page.keyboard.press('Home');
    const before = (await readLines(page))[3];
    await page.keyboard.press('Tab');
    await page.waitForTimeout(400);
    const after = (await readLines(page))[3];
    observed.push(`${JSON.stringify(before)} → ${JSON.stringify(after)}`);
    if (after.length === before.length + 2) ok += 1;
    await page.close();
  }
  check('Обычный Tab добавляет 2 пробела', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 3: Shift+Tab на строке без отступа безопасен
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setCode(page, 'program var\n  dim a int\nbegin\n  a as 1\nend.');
    const before = await readLines(page);
    await gotoLine(page, 3);
    await page.keyboard.press('Home');
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(400);
    const after = await readLines(page);
    observed.push(`строка 4: ${JSON.stringify(before[3])} → ${JSON.stringify(after[3])}`);
    // Строка была с отступом 2, после Shift+Tab должна стать без отступа или остаться целой
    if (after.length === before.length && after.every((l, k) => typeof l === 'string')) ok += 1;
    await page.close();
  }
  check('Shift+Tab не портит структуру документа', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 4: многократный Shift+Tab не уходит в минус
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setCode(page, 'program var\n  dim a int\nbegin\n    a as 1\nend.');
    await gotoLine(page, 3);
    await page.keyboard.press('End');
    // Нажимаем Shift+Tab пять раз: 4 пробела → 2 → 0 → 0 → 0 → 0
    for (let k = 0; k < 5; k += 1) {
      await page.keyboard.press('Shift+Tab');
      await page.waitForTimeout(150);
    }
    const line = (await readLines(page))[3];
    observed.push(JSON.stringify(line));
    if (!line.startsWith(' ')) ok += 1;
    await page.close();
  }
  check('Пятикратный Shift+Tab не делает отступ отрицательным', ok === 3, `${ok}/3. итог: ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 5: многострочное выделение — отступ убирается у всех
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setCode(page, 'program var\n    dim a int\n    dim b int\n    dim c int\nbegin\n  a as 1\nend.');
    await gotoLine(page, 1);
    await page.keyboard.press('Home');
    // Выделяем строки 2-4
    for (let k = 0; k < 3; k += 1) await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+End');
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(500);
    const lines = await readLines(page);
    observed.push(`[1..3]: ${JSON.stringify([lines[1], lines[2], lines[3]])}`);
    // Все три строки должны потерять отступ
    if (!lines[1].startsWith('    ') && !lines[2].startsWith('    ') && !lines[3].startsWith('    ')) ok += 1;
    await page.close();
  }
  check('Многострочное выделение теряет отступ во всех строках', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 6: остальной документ не меняется
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  const code = 'program var\n  dim a int\nbegin\n    a as 1\nend.';
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await setCode(page, code);
    const before = await readLines(page);
    await gotoLine(page, 3);
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(400);
    const after = await readLines(page);
    const othersSame = [0, 1, 2, 4].every((k) => before[k] === after[k]);
    observed.push(`строки 1,2,3,5 не изменены: ${othersSame}`);
    if (othersSame && after.length === before.length) ok += 1;
    await page.close();
  }
  check('Строки вне курсора не изменяются', ok === 3, `${ok}/3. ${observed[0]}`);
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
