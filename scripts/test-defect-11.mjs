import { chromium } from 'playwright';

/**
 * Строгий тест дефекта 11: статусбар обновляется при клике по строке таблицы.
 *
 * Проверяем:
 * 1. Клик по строке таблицы обновляет статусбар на ту же строку
 * 2. Статусбар и подсветка показывают одну строку
 * 3. Работает для разных строк (не только 5)
 * 4. Работает на этапе «Синтаксис»
 * 5. После клика движение в редакторе снова ведёт статусбар
 * 6. Клик по другой строке обновляет статусбар повторно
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
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  return page;
};

const state = (page) =>
  page.evaluate(() => {
    const items = [...document.querySelectorAll('.ide-statusbar-item')];
    const status = items.find((i) => /Стр \d+/.test(i.textContent ?? ''))?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
    const lines = [...document.querySelectorAll('.line-highlights > div')];
    const active = document.querySelector('.line-highlights .is-active');
    return {
      status,
      statusLine: Number(/Стр (\d+)/.exec(status ?? '')?.[1] ?? -1),
      highlight: active ? lines.indexOf(active) + 1 : -1,
    };
  });

const clickRowForLine = async (page, line) => {
  const index = await page.evaluate((target) => {
    const rows = [...document.querySelectorAll('.stage-view .data-table tbody tr')];
    for (let k = 0; k < rows.length; k += 1) {
      const cells = [...rows[k].querySelectorAll('td')];
      if (Number(cells[cells.length - 1]?.textContent?.trim()) === target) return k;
    }
    return null;
  }, line);
  if (index === null) return false;
  await page.locator('.stage-view .data-table tbody tr').nth(index).click();
  await page.waitForTimeout(800);
  return true;
};

// ══════════════════════════════════════════════════════
// ТЕСТ 1: клик по строке 5 обновляет статусбар
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(500);
    const clicked = await clickRowForLine(page, 5);
    const s = await state(page);
    observed.push(`клик по строке 5 → статус «${s.status}»`);
    if (clicked && s.statusLine === 5) ok += 1;
    await page.close();
  }
  check('Клик по строке таблицы обновляет статусбар', ok === 3, `${ok}/3. ${observed[0]} (до правки «Стр 1, Стлб 1»)`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 2: статусбар и подсветка совпадают
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(500);
    await clickRowForLine(page, 5);
    const s = await state(page);
    observed.push(`подсветка ${s.highlight}, статус ${s.statusLine}`);
    if (s.highlight === 5 && s.statusLine === 5) ok += 1;
    await page.close();
  }
  check('Подсветка и статусбар показывают одну строку', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 3: работает для разных строк
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(500);
    const results1 = [];
    for (const line of [3, 7, 11]) {
      const clicked = await clickRowForLine(page, line);
      if (!clicked) { results1.push(`${line}: строки нет`); continue; }
      const s = await state(page);
      results1.push(`${line}→${s.statusLine}`);
      if (s.statusLine !== line) break;
    }
    observed.push(results1.join(', '));
    if (results1.every((r) => r.split('→')[1] === r.split('→')[0])) ok += 1;
    await page.close();
  }
  check('Работает для разных строк (3, 7, 11)', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 4: работает на этапе «Синтаксис»
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.locator('.stage-tab', { hasText: /Синтаксис/ }).click();
    await page.waitForTimeout(600);
    // По умолчанию открыта вкладка «Дерево», таблицы там нет — переключаем на «Вывод».
    await page.locator('.segmented-tabs button', { hasText: /Вывод/ }).click();
    await page.waitForTimeout(500);
    const rows = await page.locator('.stage-view .data-table tbody tr').count();
    if (rows === 0) { await page.close(); continue; }
    await page.locator('.stage-view .data-table tbody tr').nth(Math.min(2, rows - 1)).click();
    await page.waitForTimeout(800);
    const s = await state(page);
    observed.push(`статус «${s.status}», подсветка ${s.highlight}`);
    // Статусбар должен показать ту же строку, что подсвечена
    if (s.statusLine > 0 && s.statusLine === s.highlight) ok += 1;
    await page.close();
  }
  check('Работает на этапе «Синтаксис»', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 5: после клика движение в редакторе ведёт статусбар
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(500);
    await clickRowForLine(page, 5);
    const afterClick = await state(page);

    await page.locator('.code-editor').click({ position: { x: 80, y: 30 } });
    await page.waitForTimeout(300);
    await page.keyboard.press('Control+Home');
    await page.waitForTimeout(300);
    const afterHome = await state(page);

    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(400);
    const afterDown = await state(page);

    observed.push(`после клика «${afterClick.status}» → Ctrl+Home «${afterHome.status}» → ArrowDown «${afterDown.status}»`);
    if (afterClick.statusLine === 5 && afterHome.statusLine === 1 && afterDown.statusLine === 2) ok += 1;
    await page.close();
  }
  check('После клика движение в редакторе ведёт статусбар', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 6: клик по другой строке обновляет повторно
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(500);
    await clickRowForLine(page, 5);
    const first = await state(page);
    await clickRowForLine(page, 9);
    const second = await state(page);
    observed.push(`5→«${first.statusLine}», затем 9→«${second.statusLine}»`);
    if (first.statusLine === 5 && second.statusLine === 9) ok += 1;
    await page.close();
  }
  check('Клик по другой строке обновляет статусбар повторно', ok === 3, `${ok}/3. ${observed[0]}`);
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
