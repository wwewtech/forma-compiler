/** Проверка: дефекты 9 и 10 в verify-all-11 — ложные срабатывания теста? */
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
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

// ── ДЕФЕКТ 9: «Ширина табуляции» vs «Размер отступа» ──────────────
console.log('='.repeat(66));
console.log('ДЕФЕКТ 9: что на самом деле должно меняться от tabSize');
console.log('='.repeat(66));
{
  const page = await fresh();
  await openEditorSection(page);
  // Ставим tabSize = 4
  await page.locator('.settings-choice').nth(1).locator('button', { hasText: '4' }).click();
  await page.waitForTimeout(400);
  const tabSizeCss = await page.evaluate(() => getComputedStyle(document.querySelector('.code-editor')).tabSize);
  const indentCss = await page.evaluate(() => getComputedStyle(document.querySelector('.code-editor')).getPropertyValue('--editor-indent-size'));
  // Ставим indentSize = 4
  await page.locator('.settings-choice').first().locator('button', { hasText: '4' }).click();
  await page.waitForTimeout(400);
  const tabSizeCss2 = await page.evaluate(() => getComputedStyle(document.querySelector('.code-editor')).tabSize);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  check('tabSize=4 даёт CSS tab-size 4', tabSizeCss === '4', `CSS=${tabSizeCss}`);

  // Теперь проверяем вставку Tab — должна быть равна indentSize
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await editor.click();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  const inserted = await editor.inputValue();
  check('Tab вставляет 4 пробела при indentSize=4', inserted.length === 4, `длина ${inserted.length}`);

  // Ставим indentSize=2, tabSize остаётся 4
  await openEditorSection(page);
  await page.locator('.settings-choice').first().locator('button', { hasText: '2' }).click();
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await editor.click();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  const inserted2 = await editor.inputValue();
  const cssStill4 = await page.evaluate(() => getComputedStyle(document.querySelector('.code-editor')).tabSize);
  check('Tab вставляет 2 при indentSize=2, даже если tabSize=4', inserted2.length === 2, `длина ${inserted2.length}`);
  check('tab-size остаётся 4 (настройки независимы)', cssStill4 === '4', `CSS=${cssStill4}`);
  await page.close();
}

// ── ДЕФЕКТ 10: autoRun с осмысленным кодом внутри программы ───────
console.log('\n' + '='.repeat(66));
console.log('ДЕФЕКТ 10: autoRun после правки внутри программы');
console.log('='.repeat(66));
{
  const page = await fresh();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  await openEditorSection(page);
  const toggle = page.locator('.switch-control[aria-label="Запуск после правки"]');
  await toggle.click();
  await page.waitForTimeout(400);
  const enabled = await toggle.getAttribute('aria-checked');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  const lexCount = () => page.evaluate(() => {
    const m = (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*лексем/);
    return m ? Number(m[1]) : null;
  });

  const before = await lexCount();
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('End');
  await page.keyboard.insertText('\nwrite(98765);');
  await page.waitForTimeout(2500);
  const after = await lexCount();

  check('autoRun включён', enabled === 'true', `enabled=${enabled}`);
  check('автопересборка изменила число лексем', before !== null && after !== null && after > before, `${before} → ${after}`);
  await page.close();
}

console.log(`\n${'='.repeat(66)}`);
const failed = results.filter(r => !r.ok);
console.log(failed.length === 0 ? 'ОБА ДЕФЕКТА — ЛОЖНЫЕ СРАБАТЫВАНИЯ' : `ПРОБЛЕМ: ${failed.length}`);
await browser.close();
