import { chromium } from 'playwright';

/** Перепроверка четырёх новых дефектов, по 3 попытки каждый. */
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
  await page.waitForTimeout(800);
  return page;
};

// ═══ НОВЫЙ ДЕФЕКТ 8: размер отступа не применяется ═══
let indentFails = 0;
for (let i = 0; i < 3; i += 1) {
  const page = await fresh();
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
  await page.waitForTimeout(300);
  await page.locator('.settings-choice button', { hasText: '4' }).first().click();
  await page.waitForTimeout(500);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('forma.settings.v1') ?? '{}').indentSize);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await editor.click();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  const spaces = (await editor.inputValue()).length;
  if (stored === 4 && spaces !== 4) indentFails += 1;
  console.log(`  попытка ${i + 1}: сохранено indentSize=${stored}, Tab дал ${spaces} пробелов`);
  await page.close();
}
check('НОВЫЙ ДЕФЕКТ 8: размер отступа не применяется к Tab', indentFails === 3, `${indentFails}/3`);

// ═══ НОВЫЙ ДЕФЕКТ 9: ширина табуляции не применяется ═══
let tabSizeFails = 0;
for (let i = 0; i < 3; i += 1) {
  const page = await fresh();
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
  await page.waitForTimeout(300);
  await page.locator('.settings-choice').nth(1).locator('button', { hasText: '4' }).click();
  await page.waitForTimeout(500);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('forma.settings.v1') ?? '{}').tabSize);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await editor.click();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  const spaces = (await editor.inputValue()).length;
  if (stored === 4 && spaces !== 4) tabSizeFails += 1;
  console.log(`  попытка ${i + 1}: сохранено tabSize=${stored}, Tab дал ${spaces} пробелов`);
  await page.close();
}
check('НОВЫЙ ДЕФЕКТ 9: ширина табуляции не применяется', tabSizeFails === 3, `${tabSizeFails}/3`);

// ═══ НОВЫЙ ДЕФЕКТ 10: автозапуск не работает ═══
let autoRunFails = 0;
for (let i = 0; i < 3; i += 1) {
  const page = await fresh();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(800);
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
  await page.waitForTimeout(300);
  const toggle = page.locator('.switch-control[aria-label="Запуск после правки"]');
  await toggle.click();
  await page.waitForTimeout(500);
  const enabled = await toggle.getAttribute('aria-checked');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+End');
  const stepsBefore = await page.evaluate(() =>
    (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*шагов/)?.[1] ?? null);
  await page.keyboard.insertText('\n# правка #');
  await page.waitForTimeout(2000);
  const stepsAfter = await page.evaluate(() =>
    (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*шагов/)?.[1] ?? null);
  // Автозапуск должен пересобрать: число шагов или лексем изменилось бы
  const lexBefore = stepsBefore;
  if (enabled === 'true' && stepsBefore === stepsAfter) autoRunFails += 1;
  console.log(`  попытка ${i + 1}: включён=${enabled}, шагов до=${stepsBefore}, после=${stepsAfter}`);
  await page.close();
}
check('НОВЫЙ ДЕФЕКТ 10: автозапуск не пересобирает программу', autoRunFails === 3, `${autoRunFails}/3`);

// ═══ НОВЫЙ ДЕФЕКТ 11: статус не следует за кликом по таблице ═══
let statusFails = 0;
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
      const line = Number(cells[cells.length - 1]?.textContent?.trim());
      if (line === 5) return { i: k, line };
    }
    return null;
  });
  if (!target) { await page.close(); continue; }
  await page.locator('.stage-view .data-table tbody tr').nth(target.i).click();
  await page.waitForTimeout(700);
  const state = await page.evaluate(() => {
    const items = [...document.querySelectorAll('.ide-statusbar-item')];
    const status = items.find((x) => /Стр \d+/.test(x.textContent ?? ''))?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const lines = [...document.querySelectorAll('.line-highlights > div')];
    const a = document.querySelector('.line-highlights .is-active');
    return { status, active: a ? lines.indexOf(a) + 1 : -1 };
  });
  if (state.active === 5 && !state.status.includes('5')) statusFails += 1;
  console.log(`  попытка ${i + 1}: подсветка=${state.active}, статус="${state.status}"`);
  await page.close();
}
check('НОВЫЙ ДЕФЕКТ 11: статус не следует за кликом по таблице', statusFails === 3, `${statusFails}/3`);

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nДЕФЕКТЫ (воспроизводимость):');
  failed.forEach((r) => console.log(`  • ${r.name} — ${r.detail}`));
}
await browser.close();
