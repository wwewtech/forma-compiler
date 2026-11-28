import { chromium } from 'playwright';

/**
 * Строгий тест дефекта 3: статусбар должен сбрасываться при смене программы.
 *
 * Проверяем:
 * 1. Смена программы сбрасывает статусбар на «Стр 1, Стлб 1»
 * 2. Обратная смена тоже сбрасывает
 * 3. Статусбар совпадает с реальной позицией в textarea (selectionStart)
 * 4. После сброса движение стрелкой обновляет статусбар корректно
 * 5. Клик по строке таблицы по-прежнему обновляет подсветку (не сломано)
 * 6. Подсветка активной строки и статусбар показывают одну и ту же строку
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

const statusText = (page) =>
  page.evaluate(() => {
    const items = [...document.querySelectorAll('.ide-statusbar-item')];
    return items.find((i) => /Стр \d+/.test(i.textContent ?? ''))?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  });

const realCaret = (page) =>
  page.evaluate(() => {
    const ta = document.querySelector('.code-editor');
    const before = ta.value.slice(0, ta.selectionStart).split('\n');
    return { line: before.length, column: (before.at(-1)?.length ?? 0) + 1, selectionStart: ta.selectionStart };
  });

const activeHighlightLine = (page) =>
  page.evaluate(() => {
    const lines = [...document.querySelectorAll('.line-highlights > div')];
    const active = document.querySelector('.line-highlights .is-active');
    return active ? lines.indexOf(active) + 1 : -1;
  });

const openPreset = async (page, id) => {
  await page.locator(`[data-preset-id="${id}"]`).click();
  await page.waitForTimeout(800);
};

// ══════════════════════════════════════════════════════
// ТЕСТ 1: смена программы A → B сбрасывает статусбар
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, 'valid-1-radices-and-branch');
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+End');
    await page.waitForTimeout(500);
    const beforeSwitch = await statusText(page);

    await openPreset(page, 'valid-3-while-euclid');
    const afterSwitch = await statusText(page);
    const lines = await page.evaluate(() => document.querySelector('.code-editor').value.split('\n').length);

    observed.push(`до "${beforeSwitch}" → после "${afterSwitch}" (документ ${lines} строк)`);
    if (afterSwitch === 'Стр 1, Стлб 1') ok += 1;
    await page.close();
  }
  check('Смена программы A→B сбрасывает статусбар на «Стр 1, Стлб 1»', ok === 3,
    `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 2: обратная смена B → A тоже сбрасывает
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, 'valid-3-while-euclid');
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+End');
    await page.waitForTimeout(500);
    const beforeSwitch = await statusText(page);

    await openPreset(page, 'valid-1-radices-and-branch');
    const afterSwitch = await statusText(page);
    observed.push(`до "${beforeSwitch}" → после "${afterSwitch}"`);
    if (afterSwitch === 'Стр 1, Стлб 1') ok += 1;
    await page.close();
  }
  check('Обратная смена B→A тоже сбрасывает статусбар', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 3: статусбар совпадает с реальной позицией textarea
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, 'valid-1-radices-and-branch');
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+End');
    await page.waitForTimeout(400);

    await openPreset(page, 'valid-2-for-factorial-sum');
    const status = await statusText(page);
    const real = await realCaret(page);
    const expected = `Стр ${real.line}, Стлб ${real.column}`;

    observed.push(`статус "${status}" vs реальная "${expected}" (selectionStart=${real.selectionStart})`);
    if (status === expected) ok += 1;
    await page.close();
  }
  check('Статусбар совпадает с реальной позицией в textarea', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 4: после сброса стрелки обновляют статусбар
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, 'valid-1-radices-and-branch');
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+End');
    await page.waitForTimeout(400);
    await openPreset(page, 'valid-3-while-euclid');

    // Клик ставим в начало области кода, чтобы не попасть в конец документа:
    // клик по умолчанию ставит каретку в конец текста.
    await page.locator('.code-editor').click({ position: { x: 60, y: 20 } });
    await page.waitForTimeout(300);
    await page.keyboard.press('Control+Home');
    await page.waitForTimeout(300);
    const afterSwitch = await statusText(page);
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(400);
    const afterDown = await statusText(page);

    observed.push(`после Ctrl+Home "${afterSwitch}" → после ArrowDown "${afterDown}"`);
    if (afterSwitch === 'Стр 1, Стлб 1' && afterDown === 'Стр 2, Стлб 1') ok += 1;
    await page.close();
  }
  check('После сброса стрелки обновляют статусбар', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 5: клик по строке таблицы обновляет подсветку (не сломано)
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(800);
    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(500);

    const target = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.stage-view .data-table tbody tr')];
      for (let k = 0; k < rows.length; k += 1) {
        const cells = [...rows[k].querySelectorAll('td')];
        if (Number(cells[cells.length - 1]?.textContent?.trim()) === 5) return k;
      }
      return null;
    });
    if (target !== null) {
      await page.locator('.stage-view .data-table tbody tr').nth(target).click();
      await page.waitForTimeout(700);
    }
    const highlight = await activeHighlightLine(page);
    observed.push(`подсвечена строка ${highlight}`);
    if (highlight === 5) ok += 1;
    await page.close();
  }
  check('Клик по строке таблицы подсвечивает нужную строку', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 6: подсветка и статусбар показывают одну строку
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, 'valid-2-for-factorial-sum');
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+Home');
    await page.waitForTimeout(300);
    // Двигаемся на 3 строки вниз
    for (let k = 0; k < 3; k += 1) {
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(400);
    const status = await statusText(page);
    const highlight = await activeHighlightLine(page);
    const statusLine = Number(/Стр (\d+)/.exec(status ?? '')?.[1] ?? -1);

    observed.push(`статус "${status}" (строка ${statusLine}), подсветка строка ${highlight}`);
    if (statusLine === highlight && statusLine > 0) ok += 1;
    await page.close();
  }
  check('Подсветка и статусбар показывают одну строку', ok === 3, `${ok}/3. ${observed[0]}`);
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
