import { chromium } from 'playwright';

/**
 * Строгий тест дефектов 9 и 10.
 *
 * Дефект 9: «Ширина табуляции» ни на что не влияет.
 * Дефект 10: «Запуск после правки» не работает.
 *
 * Проверяем:
 * 1. tabSize меняет CSS-свойство tab-size у редактора
 * 2. tabSize=4 и tabSize=2 дают разные значения
 * 3. tabSize сохраняется в localStorage
 * 4. autoRun пересобирает программу после правки
 * 5. autoRun не срабатывает, когда выключен
 * 6. autoRun обновляет число лексем в статусбаре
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

const openEditorSection = async (page) => {
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
  await page.waitForTimeout(300);
};

const closeSettings = async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
};

const tabSizeCss = (page) =>
  page.evaluate(() => getComputedStyle(document.querySelector('.code-editor')).tabSize);

const lexCount = (page) =>
  page.evaluate(() => {
    const m = (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*лексем/);
    return m ? Number(m[1]) : null;
  });

// ══════════════════════════════════════════════════════
// ДЕФЕКТ 9: tabSize влияет на CSS tab-size
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openEditorSection(page);
    await page.locator('.settings-choice').nth(1).locator('button', { hasText: '2' }).click();
    await page.waitForTimeout(400);
    await closeSettings(page);
    const css2 = await tabSizeCss(page);

    await openEditorSection(page);
    await page.locator('.settings-choice').nth(1).locator('button', { hasText: '4' }).click();
    await page.waitForTimeout(400);
    await closeSettings(page);
    const css4 = await tabSizeCss(page);

    observed.push(`tabSize=2 → CSS ${css2}, tabSize=4 → CSS ${css4}`);
    if (css2 === '2' && css4 === '4') ok += 1;
    await page.close();
  }
  check('tabSize меняет CSS tab-size редактора', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ДЕФЕКТ 9: tabSize сохраняется
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openEditorSection(page);
    await page.locator('.settings-choice').nth(1).locator('button', { hasText: '4' }).click();
    await page.waitForTimeout(400);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('forma.settings.v1') ?? '{}').tabSize);
    await closeSettings(page);
    observed.push(`сохранено tabSize=${stored}`);
    if (stored === 4) ok += 1;
    await page.close();
  }
  check('tabSize сохраняется в localStorage', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ДЕФЕКТ 10: autoRun пересобирает программу
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(900);
    await openEditorSection(page);
    await page.locator('.switch-control[aria-label="Запуск после правки"]').click();
    await page.waitForTimeout(400);
    const enabled = await page.locator('.switch-control[aria-label="Запуск после правки"]').getAttribute('aria-checked');
    await closeSettings(page);

    const before = await lexCount(page);
    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+End');
    // Вставляем строку ВНУТРЬ программы (перед «end.»), иначе она окажется
    // после завершающей точки и программа станет невалидной.
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('End');
    await page.keyboard.insertText('\nwrite(98765);');
    await page.waitForTimeout(2500);
    const after = await lexCount(page);

    observed.push(`включён=${enabled}, лексем ${before}→${after}`);
    if (enabled === 'true' && after !== null && before !== null && after > before) ok += 1;
    await page.close();
  }
  check('autoRun пересобирает программу после правки', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ДЕФЕКТ 10: при выключенном autoRun пересборки нет
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(900);
    const before = await lexCount(page);
    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('End');
    await page.keyboard.insertText('\nwrite(98765);');
    await page.waitForTimeout(2500);
    const after = await lexCount(page);
    observed.push(`лексем ${before}→${after} (autoRun выключен)`);
    if (before === after) ok += 1;
    await page.close();
  }
  check('При выключенном autoRun пересборки нет', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ДЕФЕКТ 10: autoRun обновляет таблицу лексера
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(900);
    await openEditorSection(page);
    await page.locator('.switch-control[aria-label="Запуск после правки"]').click();
    await page.waitForTimeout(400);
    await closeSettings(page);

    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(500);
    const rowsBefore = await page.locator('.stage-view .data-table tbody tr').count();

    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('End');
    await page.keyboard.insertText('\nwrite(98765);');
    await page.waitForTimeout(2500);

    const rowsAfter = await page.locator('.stage-view .data-table tbody tr').count();
    observed.push(`строк таблицы ${rowsBefore}→${rowsAfter}`);
    if (rowsAfter > rowsBefore) ok += 1;
    await page.close();
  }
  check('autoRun обновляет таблицу лексера', ok === 3, `${ok}/3. ${observed[0]}`);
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
