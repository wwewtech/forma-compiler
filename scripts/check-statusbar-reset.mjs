import { chromium } from 'playwright';

/**
 * Проверка дефекта «статусбар показывает устаревшую позицию курсора
 * после смены программы».
 *
 * Каждая проверка выполняется 3 раза, каждый раз в свежем окне браузера.
 * Запуск: bun scripts/check-statusbar-reset.mjs
 */

const URL = 'http://127.0.0.1:4173/';
const A = 'valid-1-radices-and-branch'; // 18 строк
const B = 'valid-3-while-euclid'; // 12 строк
const C = 'valid-2-for-factorial-sum';

const browser = await chromium.launch();
const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const fresh = async () => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  return page;
};

const statusText = (page) =>
  page.evaluate(() => {
    const items = [...document.querySelectorAll('.ide-statusbar-item')];
    const text = items.find((i) => /Стр \d+/.test(i.textContent ?? ''))?.textContent ?? null;
    return text ? text.replace(/\s+/g, ' ').trim() : null;
  });

const lineCountText = (page) =>
  page.evaluate(() => {
    const items = [...document.querySelectorAll('.ide-statusbar-item')];
    const text = items.find((i) => /^\s*\d+\s+строк/.test(i.textContent ?? ''))?.textContent ?? null;
    return text ? text.replace(/\s+/g, ' ').trim() : null;
  });

const realCaret = (page) =>
  page.evaluate(() => {
    const ta = document.querySelector('.code-editor');
    const before = ta.value.slice(0, ta.selectionStart).split('\n');
    return {
      line: before.length,
      column: (before.at(-1)?.length ?? 0) + 1,
      selectionStart: ta.selectionStart,
      text: `Стр ${before.length}, Стлб ${(before.at(-1)?.length ?? 0) + 1}`,
    };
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

const lineCount = (page) =>
  page.evaluate(() => document.querySelector('.code-editor').value.split('\n').length);

// ── Проверка 1: A (18 строк) → B (12 строк) ─────────────────────────────
{
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, A);
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+End');
    await page.waitForTimeout(500);
    const before = await statusText(page);
    const beforeDoc = await lineCount(page);

    await openPreset(page, B);
    const after = await statusText(page);
    const afterDoc = await lineCount(page);
    const counter = await lineCountText(page);

    runs.push({ before, beforeDoc, after, afterDoc, counter });
    await page.close();
  }
  const ok = runs.every((r) => r.after === 'Стр 1, Стлб 1');
  check(
    '1) A(18) → B(12): после смены «Стр 1, Стлб 1»',
    ok,
    runs.map((r, i) => `#${i + 1} до «${r.before}» (${r.beforeDoc} стр) → после «${r.after}» (${r.afterDoc} стр, счётчик «${r.counter}»)`).join(' | '),
  );
}

// ── Проверка 2: обратная смена B (12 строк) → A (18 строк) ──────────────
{
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, B);
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+End');
    await page.waitForTimeout(500);
    const before = await statusText(page);

    await openPreset(page, A);
    const after = await statusText(page);
    const afterDoc = await lineCount(page);
    runs.push({ before, after, afterDoc });
    await page.close();
  }
  const ok = runs.every((r) => r.after === 'Стр 1, Стлб 1');
  check(
    '2) B(12) → A(18): после смены «Стр 1, Стлб 1»',
    ok,
    runs.map((r, i) => `#${i + 1} до «${r.before}» → после «${r.after}» (${r.afterDoc} стр)`).join(' | '),
  );
}

// ── Проверка 3: после смены стрелка обновляет статусбар ────────────────
{
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, A);
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+End');
    await page.waitForTimeout(400);
    await openPreset(page, B);

    // Возвращаем фокус в редактор кликом (как в реальном сценарии после
    // выбора программы) и двигаем стрелку.
    await page.locator('.code-editor').click();
    await page.waitForTimeout(200);
    const afterSwitch = await statusText(page);
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(400);
    const afterDown = await statusText(page);
    const real = await realCaret(page);
    const highlight = await activeHighlightLine(page);
    runs.push({ afterSwitch, afterDown, real, highlight });
    await page.close();
  }
  const ok = runs.every(
    (r) => r.afterSwitch === 'Стр 1, Стлб 1' && r.afterDown !== r.afterSwitch && r.afterDown === r.real.text,
  );
  check(
    '3) после смены ArrowDown двигает статусбар и совпадает с textarea',
    ok,
    runs
      .map((r, i) => `#${i + 1} смена «${r.afterSwitch}» → ArrowDown «${r.afterDown}» / textarea «${r.real.text}» (selectionStart=${r.real.selectionStart}, подсветка ${r.highlight})`)
      .join(' | '),
  );
}

// ── Проверка 4: статусбар == реальная позиция textarea после смены ─────
{
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, A);
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+End');
    await page.waitForTimeout(400);
    await openPreset(page, C);
    const status = await statusText(page);
    const real = await realCaret(page);
    runs.push({ status, real });
    await page.close();
  }
  const ok = runs.every((r) => r.status === r.real.text);
  check(
    '4) статусбар == позиция selectionStart в textarea',
    ok,
    runs.map((r, i) => `#${i + 1} «${r.status}» vs «${r.real.text}» (selectionStart=${r.real.selectionStart})`).join(' | '),
  );
}

// ── Проверка 5: клик по строке таблицы лексера подсвечивает строку ─────
{
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, C);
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
    runs.push({ highlight, target });
    await page.close();
  }
  const ok = runs.every((r) => r.highlight === 5);
  check('5) клик по строке таблицы лексера подсвечивает строку 5', ok, runs.map((r, i) => `#${i + 1} подсветка ${r.highlight}`).join(' | '));
}

// ── Проверка 6: обычное движение курсора обновляет статусбар ───────────
{
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openPreset(page, C);
    await page.locator('.code-editor').click();
    await page.keyboard.press('Control+Home');
    await page.waitForTimeout(300);
    for (let k = 0; k < 3; k += 1) {
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(400);
    const status = await statusText(page);
    const real = await realCaret(page);
    const highlight = await activeHighlightLine(page);
    runs.push({ status, real, highlight });
    await page.close();
  }
  const ok = runs.every((r) => r.status === r.real.text && r.status.startsWith('Стр 4,'));
  check(
    '6) стрелки вниз 3× → «Стр 4, …» и совпадает с textarea',
    ok,
    runs.map((r, i) => `#${i + 1} «${r.status}» / textarea «${r.real.text}» / подсветка ${r.highlight}`).join(' | '),
  );
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(70)}`);
console.log(`ИТОГО: ${results.length - failed.length} / ${results.length} проверок пройдено`);
if (failed.length) {
  console.log('НЕ ПРОЙДЕНО:');
  failed.forEach((r) => console.log(`  • ${r.name}`));
}
await browser.close();
process.exit(failed.length ? 1 : 0);
