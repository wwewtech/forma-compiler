import { chromium } from 'playwright';

/**
 * Строгий тест дефекта 7: редактор кода должен быть достижим за разумное
 * число нажатий Tab, а список программ — занимать одну позицию.
 *
 * Проверяем:
 * 1. Tab до редактора — не больше 15 нажатий (до правки было 44)
 * 2. Список программ занимает одну позицию в табуляции
 * 3. Стрелки перемещают фокус по программам
 * 4. Enter выбирает программу под фокусом
 * 5. Клик мышью по программе по-прежнему работает
 * 6. Поиск программ фильтрует список
 * 7. Tab после списка доходит до редактора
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

const resetFocus = async (page) => {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    document.body.focus();
  });
  await page.waitForTimeout(250);
};

const tabToEditor = async (page, max = 60) => {
  for (let i = 1; i <= max; i += 1) {
    await page.keyboard.press('Tab');
    const reached = await page.evaluate(() => document.activeElement?.classList?.contains('code-editor') === true);
    if (reached) return i;
  }
  return null;
};

const focusedInfo = (page) =>
  page.evaluate(() => {
    const a = document.activeElement;
    return {
      tag: a?.tagName,
      cls: String(a?.className ?? ''),
      isProgram: a?.classList?.contains('program-item') === true,
      label: (a?.getAttribute?.('aria-label') || a?.textContent || '').trim().slice(0, 40),
    };
  });

const editorCode = (page) => page.evaluate(() => document.querySelector('.code-editor').value);

// ══════════════════════════════════════════════════════
// ТЕСТ 1: Tab до редактора — не больше 15
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await resetFocus(page);
    const presses = await tabToEditor(page);
    observed.push(presses === null ? 'не дошёл' : `${presses}`);
    if (presses !== null && presses <= 15) ok += 1;
    await page.close();
  }
  check('Tab до редактора — не больше 15 нажатий', ok === 3, `${ok}/3. нажатий: ${observed[0]} (до правки 44)`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 2: список программ занимает одну позицию
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const tabbable = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.program-item')];
      return {
        total: items.length,
        inTabOrder: items.filter((el) => el.tabIndex >= 0).length,
      };
    });
    observed.push(`${tabbable.inTabOrder} из ${tabbable.total} программ в порядке Tab`);
    if (tabbable.total > 10 && tabbable.inTabOrder <= 1) ok += 1;
    await page.close();
  }
  check('Список программ занимает одну позицию в Tab', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 3: стрелки перемещают фокус по программам
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    // Ставим фокус на первую программу программно
    await page.locator('.program-item').first().focus();
    await page.waitForTimeout(300);
    const first = await focusedInfo(page);

    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(300);
    const afterDown = await focusedInfo(page);

    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(300);
    const afterUp = await focusedInfo(page);

    observed.push(`«${first.label.slice(0, 20)}» → вниз «${afterDown.label.slice(0, 20)}» → вверх «${afterUp.label.slice(0, 20)}»`);
    if (afterDown.isProgram && afterDown.label !== first.label && afterUp.label === first.label) ok += 1;
    await page.close();
  }
  check('Стрелки перемещают фокус по программам', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 4: Enter выбирает программу под фокусом
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const before = await editorCode(page);
    await page.locator('.program-item').nth(2).focus();
    await page.waitForTimeout(300);
    const focused = await focusedInfo(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(900);
    const after = await editorCode(page);
    observed.push(`Enter на «${focused.label.slice(0, 20)}» → код изменился: ${before !== after}`);
    if (before !== after) ok += 1;
    await page.close();
  }
  check('Enter выбирает программу под фокусом', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 5: клик мышью по программе работает
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const before = await editorCode(page);
    await page.locator('.program-item').nth(4).click();
    await page.waitForTimeout(900);
    const after = await editorCode(page);
    const activeCount = await page.locator('.program-item.is-active').count();
    observed.push(`код изменился: ${before !== after}, активных: ${activeCount}`);
    if (before !== after && activeCount === 1) ok += 1;
    await page.close();
  }
  check('Клик мышью по программе загружает код', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 6: поиск программ фильтрует список
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const all = await page.locator('.program-item').count();
    await page.locator('.rail-search input').fill('Евклид');
    await page.waitForTimeout(500);
    const filtered = await page.locator('.program-item').count();
    await page.locator('.rail-search input').fill('');
    await page.waitForTimeout(400);
    const restored = await page.locator('.program-item').count();
    observed.push(`${all} → «Евклид» ${filtered} → очистка ${restored}`);
    if (filtered < all && restored === all) ok += 1;
    await page.close();
  }
  check('Поиск программ фильтрует список', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 7: Tab после списка доходит до редактора
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.locator('.program-item').first().focus();
    await page.waitForTimeout(300);
    // Нажимаем Tab и ищем редактор в пределах 20 нажатий
    let found = null;
    for (let k = 1; k <= 20; k += 1) {
      await page.keyboard.press('Tab');
      const reached = await page.evaluate(() => document.activeElement?.classList?.contains('code-editor') === true);
      if (reached) { found = k; break; }
    }
    observed.push(found === null ? 'не дошёл за 20' : `дошёл за ${found}`);
    if (found !== null) ok += 1;
    await page.close();
  }
  check('Tab из списка доходит до редактора', ok === 3, `${ok}/3. ${observed[0]}`);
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
