import { chromium } from 'playwright';

/**
 * Проверка подписей переноса строки: в интерфейсе не должно быть
 * технического «\n» — только человеческое «Перенос строки».
 */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(700);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// --- Лексер: поток лексем ---
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);
// Пустое состояние: таблиц нет, пока не запустили программу.
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(900);

// Фильтр TL — там живут разделители
await page.locator('.chip-row button', { hasText: 'TL' }).click();
await page.waitForTimeout(500);

const stream = await page.evaluate(() => {
  const view = document.querySelector('.stage-view');
  const text = view?.textContent ?? '';
  const rows = [...document.querySelectorAll('.stage-view .data-table tbody tr')];
  return {
    hasBackslashN: /\\n/.test(text),
    rows: rows.length,
    withLabel: rows.filter((r) => /Перенос строки/.test(r.textContent ?? '')).length,
  };
});
check('В потоке лексем нет технического «\\n»', !stream.hasBackslashN,
  stream.hasBackslashN ? 'найден \\n' : 'чисто');
check('Разделитель подписан как «Перенос строки»', stream.withLabel > 0,
  `${stream.withLabel} из ${stream.rows} строк`);

// --- Лексер: таблица TL ---
await page.locator('.chip-row button', { hasText: 'Все' }).click();
await page.waitForTimeout(300);
await page.locator('.segmented-tabs button', { hasText: 'Таблицы' }).click();
await page.waitForTimeout(600);

const tables = await page.evaluate(() => {
  const board = document.querySelector('.table-board');
  const text = board?.textContent ?? '';
  const chips = [...document.querySelectorAll('.board-chip-text')].map((c) => c.textContent?.trim() ?? '');
  return {
    hasBackslashN: /\\n/.test(text),
    hasLabel: text.includes('Перенос строки'),
    chipLabels: chips.filter((c) => /Перенос|\\n/.test(c)),
  };
});
check('В таблицах нет технического «\\n»', !tables.hasBackslashN);
check('В таблице TL подпись «Перенос строки»', tables.hasLabel,
  JSON.stringify(tables.chipLabels));

// --- Все этапы: сквозная проверка ---
const staged = {};
for (const tab of ['Лексер', 'Синтаксис', 'Семантика', 'ПОЛИЗ', 'Выполнение']) {
  await page.locator('.stage-tab', { hasText: new RegExp(tab) }).click();
  await page.waitForTimeout(400);
  staged[tab] = await page.evaluate(() => {
    const view = document.querySelector('.stage-view');
    return /\\n/.test(view?.textContent ?? '');
  });
}
const dirty = Object.entries(staged).filter(([, bad]) => bad).map(([tab]) => tab);
check('Ни на одном этапе нет «\\n»', dirty.length === 0,
  dirty.length ? dirty.join(', ') : 'все этапы чистые');

// --- Дерево разбора ---
await page.locator('.stage-tab', { hasText: /Синтаксис/ }).click();
await page.waitForTimeout(400);
await page.locator('.segmented-tabs button', { hasText: 'Дерево' }).click();
await page.waitForTimeout(300);
await page.locator('.tree-tools .text-button', { hasText: 'Развернуть' }).click();
await page.waitForTimeout(700);

const tree = await page.evaluate(() => {
  const scroll = document.querySelector('.tree-scroll');
  const text = scroll?.textContent ?? '';
  return {
    hasBackslashN: /\\n/.test(text),
    nodes: document.querySelectorAll('.tree-name').length,
  };
});
check('В дереве разбора нет «\\n»', !tree.hasBackslashN, `${tree.nodes} узлов`);

check('Нет ошибок JavaScript', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(50)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) failed.forEach((r) => console.log(' -', r.name));
process.exit(failed.length ? 1 : 0);
