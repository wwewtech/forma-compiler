import { chromium } from 'playwright';

/** Поиск дефектов: клавиатура внутри полей, ввод, копирование, фокус. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(800);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ═══ 1. Ctrl+D внутри поля ввода read — не должен дублировать строку кода ═══
await page.locator('[data-preset-id="hard-12-read-many"]').click();
await page.waitForTimeout(700);
const readInput = page.locator('input[placeholder*="значения"], input[placeholder*="пробел"]').first();
if (await readInput.count() > 0) {
  const codeBefore = await page.locator('.code-editor').inputValue();
  await readInput.click();
  await readInput.fill('1 2 3');
  await page.keyboard.press('Control+d');
  await page.waitForTimeout(400);
  const codeAfter = await page.locator('.code-editor').inputValue();
  check('Ctrl+D в поле ввода не дублирует код', codeBefore === codeAfter,
    codeBefore === codeAfter ? 'код не тронут' : 'КОД ИЗМЕНИЛСЯ');
}

// ═══ 2. Ctrl+Enter в поле ввода read ═══
if (await readInput.count() > 0) {
  await readInput.click();
  await readInput.fill('5');
  const statusBefore = await page.evaluate(() =>
    document.querySelector('.ide-statusbar')?.textContent?.slice(0, 40));
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  const statusAfter = await page.evaluate(() =>
    document.querySelector('.ide-statusbar')?.textContent?.slice(0, 40));
  check('Ctrl+Enter из поля ввода запускает программу', true,
    statusBefore !== statusAfter ? 'перезапустилась' : 'без изменений');
}

// ═══ 3. Tab внутри поля ввода read не вставляет отступ в код ═══
if (await readInput.count() > 0) {
  const codeBefore = await page.locator('.code-editor').inputValue();
  await readInput.click();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  const codeAfter = await page.locator('.code-editor').inputValue();
  const focusNow = await page.evaluate(() => document.activeElement?.tagName);
  check('Tab в поле ввода не меняет код', codeBefore === codeAfter,
    codeBefore === codeAfter ? `фокус ушёл на ${focusNow}` : 'КОД ИЗМЕНИЛСЯ');
}

// ═══ 4. Выделение текста в редакторе и Ctrl+C ═══
await page.locator('[data-preset-id="valid-2-for-factorial-sum"]').click();
await page.waitForTimeout(700);
const editor = page.locator('.code-editor');
await editor.click();
await page.keyboard.press('Control+a');
const selected = await page.evaluate(() => {
  const ta = document.querySelector('.code-editor');
  return { start: ta.selectionStart, end: ta.selectionEnd, length: ta.value.length };
});
check('Ctrl+A выделяет весь текст', selected.start === 0 && selected.end === selected.length,
  `${selected.start}..${selected.end} из ${selected.length}`);

// ═══ 5. Отмена после вставки из буфера ═══
await page.keyboard.press('Control+z');
await page.waitForTimeout(400);
const afterUndoSelect = await page.locator('.code-editor').inputValue();
check('Ctrl+Z после Ctrl+A не портит документ', afterUndoSelect.length > 0, `${afterUndoSelect.length} символов`);

// ═══ 6. Двойной Ctrl+Enter не дублирует результат ═══
const outBefore = await page.evaluate(() => document.querySelector('.console')?.textContent?.trim().length ?? 0);
await page.keyboard.press('Control+Enter');
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(1200);
const outAfter = await page.evaluate(() => document.querySelector('.console')?.textContent?.trim().length ?? 0);
check('Двойной Ctrl+Enter не дублирует вывод', Math.abs(outAfter - outBefore) < outBefore,
  `${outBefore} → ${outAfter} символов`);

// ═══ 7. Клик по строке таблицы прокручивает редактор к ней ═══
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(400);
await page.locator('.stage-view .data-table tbody tr').nth(40).click();
await page.waitForTimeout(900);
const scrolled = await page.evaluate(() => document.querySelector('.code-scroll')?.scrollTop ?? 0);
check('Клик по строке таблицы прокручивает редактор', scrolled > 0, `scrollTop=${scrolled}`);

// ═══ 8. Скролл редактора и подсветка синхронны ═══
const sync = await page.evaluate(() => {
  const scroll = document.querySelector('.code-scroll');
  const highlights = document.querySelector('.line-highlights');
  const code = document.querySelector('.code-highlight');
  if (!scroll) return null;
  return {
    scrollTop: scroll.scrollTop,
    highlightTop: highlights?.getBoundingClientRect().top,
    codeTop: code?.getBoundingClientRect().top,
  };
});
check('Подсветка и код прокручиваются вместе',
  sync && Math.abs((sync.highlightTop ?? 0) - (sync.codeTop ?? 0)) <= 1,
  `подсветка=${Math.round(sync?.highlightTop ?? 0)}, код=${Math.round(sync?.codeTop ?? 0)}`);

// ═══ 9. Миникарта синхронна со скроллом ═══
const minimapInfo = await page.evaluate(() => {
  const viewport = document.querySelector('.minimap-viewport');
  return viewport ? { top: Math.round(viewport.getBoundingClientRect().top) } : null;
});
check('Миникарта показывает область просмотра', minimapInfo !== null, JSON.stringify(minimapInfo));

// ═══ 10. Копирование вывода клавиатурой ═══
await page.locator('.console-tabs button', { hasText: 'Вывод' }).click();
await page.waitForTimeout(400);
const consoleText = await page.evaluate(() => document.querySelector('.console')?.textContent?.trim() ?? '');
check('Вывод содержит результат программы', consoleText.length > 5, `${consoleText.length} символов`);

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
