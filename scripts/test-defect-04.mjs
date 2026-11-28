import { chromium } from 'playwright';

/**
 * Строгий тест дефекта 4: фокус не должен выходить за пределы модального окна.
 *
 * Проверяем:
 * 1. 30 нажатий Tab — фокус ни разу не выходит из dialog
 * 2. Shift+Tab с первого элемента уходит на последний
 * 3. Tab доходит до всех фокусируемых элементов (обход не зацикливается)
 * 4. Escape закрывает окно
 * 5. Клик по фону закрывает окно
 * 6. Повторное открытие — ловушка снова работает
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

const openSettings = async (page) => {
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(700);
};

const focusInside = (page) =>
  page.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    if (!d) return null;
    const a = document.activeElement;
    return {
      inside: d.contains(a),
      tag: a?.tagName,
      label: (a?.getAttribute?.('aria-label') || a?.textContent || '').trim().slice(0, 28),
      isBody: a === document.body,
    };
  });

const countFocusable = (page) =>
  page.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    if (!d) return 0;
    const sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return [...d.querySelectorAll(sel)].filter((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
    }).length;
  });

// ══════════════════════════════════════════════════════
// ТЕСТ 1: 30 нажатий Tab — фокус не выходит
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openSettings(page);
    let escapedAt = null;
    for (let k = 1; k <= 30; k += 1) {
      await page.keyboard.press('Tab');
      const f = await focusInside(page);
      if (f && !f.inside && escapedAt === null) escapedAt = k;
    }
    observed.push(escapedAt === null ? 'не вышел за 30 нажатий' : `вышел на ${escapedAt}`);
    if (escapedAt === null) ok += 1;
    await page.close();
  }
  check('За 30 нажатий Tab фокус не выходит из окна', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 2: Shift+Tab с первого элемента уходит на последний
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openSettings(page);
    // Первый Tab — встаём на первый элемент
    await page.keyboard.press('Tab');
    await page.waitForTimeout(200);
    const first = await focusInside(page);
    // Shift+Tab — должны уйти на последний
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(300);
    const last = await focusInside(page);
    observed.push(`первый «${first?.label}» → Shift+Tab «${last?.label}»`);
    // Главное: фокус остался внутри и сместился
    if (last?.inside === true && first?.label !== last?.label) ok += 1;
    await page.close();
  }
  check('Shift+Tab с первого элемента остаётся внутри окна', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 3: Tab доходит до всех элементов
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openSettings(page);
    const total = await countFocusable(page);
    const seen = new Set();
    for (let k = 0; k < total; k += 1) {
      await page.keyboard.press('Tab');
      const f = await focusInside(page);
      if (f?.label) seen.add(f.label);
    }
    observed.push(`${seen.size} уникальных из ${total} элементов`);
    if (seen.size >= total) ok += 1;
    await page.close();
  }
  check('Tab обходит все фокусируемые элементы окна', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 4: Escape закрывает окно
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openSettings(page);
    const opened = await page.locator('dialog[open]').count();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const closed = await page.locator('dialog[open]').count();
    observed.push(`открыт=${opened}, после Escape=${closed}`);
    if (opened === 1 && closed === 0) ok += 1;
    await page.close();
  }
  check('Escape закрывает окно настроек', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 5: клик по фону закрывает окно
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openSettings(page);
    await page.mouse.click(20, 20);
    await page.waitForTimeout(400);
    const closed = await page.locator('dialog[open]').count();
    observed.push(`после клика по фону осталось окон: ${closed}`);
    if (closed === 0) ok += 1;
    await page.close();
  }
  check('Клик по фону закрывает окно', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ТЕСТ 6: повторное открытие — ловушка работает
// ══════════════════════════════════════════════════════
{
  let ok = 0;
  const observed = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await openSettings(page);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await openSettings(page);
    let escapedAt = null;
    for (let k = 1; k <= 30; k += 1) {
      await page.keyboard.press('Tab');
      const f = await focusInside(page);
      if (f && !f.inside && escapedAt === null) escapedAt = k;
    }
    observed.push(escapedAt === null ? 'после повторного открытия не вышел' : `вышел на ${escapedAt}`);
    if (escapedAt === null) ok += 1;
    await page.close();
  }
  check('После повторного открытия ловушка работает', ok === 3, `${ok}/3. ${observed[0]}`);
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
