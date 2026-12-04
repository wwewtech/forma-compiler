/** Проверка содержимого скриншотов: что реально попало в каждый кадр. */
import { chromium } from 'playwright';
import { readFileSync, statSync } from 'node:fs';

const OUT = 'shots/figures';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1680, height: 1050 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(1000);

const loadPreset = async (id) => {
  await page.locator(`[data-preset-id="${id}"]`).click();
  await page.waitForTimeout(1100);
};
const run = async () => { await page.keyboard.press('Control+Enter'); await page.waitForTimeout(1200); };
const openPhase = async (n) => { await page.locator('.stage-tab', { hasText: new RegExp(n) }).click(); await page.waitForTimeout(800); };
const openSubTab = async (n) => {
  const t = page.locator('.segmented-tabs button', { hasText: new RegExp(n) });
  if (await t.count() > 0) { await t.click(); await page.waitForTimeout(700); }
};

// Что должно быть видно в каждом кадре
const EXPECT = [
  { file: 'fig_5_1_main.png', preset: 'valid-1-radices-and-branch', phase: 'Лексер',
    must: ['.code-editor', '.program-item', '.stage-tab', '.ide-statusbar'] },
  { file: 'fig_5_2_lexer.png', preset: 'valid-1-radices-and-branch', phase: 'Лексер', sub: 'Таблицы',
    must: ['.board-card'] },
  { file: 'fig_5_3_syntax.png', preset: 'minimal-derivation', phase: 'Синтаксис',
    must: ['.stage-view'] },
  { file: 'fig_5_4_semantic.png', preset: 'valid-1-radices-and-branch', phase: 'Семантика',
    must: ['.stage-view'] },
  { file: 'fig_5_5_poliz.png', preset: 'minimal-derivation', phase: 'ПОЛИЗ',
    must: ['.data-table', '.stage-view'] },
  { file: 'fig_5_6_interpreter.png', preset: 'minimal-derivation', phase: 'Выполнение',
    must: ['.stage-view'] },
  { file: 'fig_5_8_type_mismatch.png', preset: 'err-sem-type-mismatch', phase: 'Семантика',
    must: ['.problem-row', '.stage-view'] },
  { file: 'fig_5_9_comment_error.png', preset: 'err-lex-comment-dot', phase: 'Лексер',
    must: ['.problem-row', '.stage-view'] },
  { file: 'fig_5_10_redeclare.png', preset: 'err-sem-redeclared', phase: 'Семантика',
    must: ['.problem-row', '.stage-view'] },
  { file: 'fig_5_11_syntax_error.png', preset: 'err-syn-no-then', phase: 'Синтаксис',
    must: ['.problem-row', '.stage-view'] },
];

console.log('='.repeat(72));
console.log('ПРОВЕРКА СКРИНШОТОВ');
console.log('='.repeat(72));

let problems = 0;
for (const exp of EXPECT) {
  let size = 0;
  try { size = statSync(`${OUT}/${exp.file}`).size; } catch { console.log(`✗ ${exp.file}: ФАЙЛА НЕТ`); problems++; continue; }

  await loadPreset(exp.preset);
  await run();
  await openPhase(exp.phase);
  if (exp.sub) await openSubTab(exp.sub);

  const found = {};
  for (const sel of exp.must) {
    found[sel] = await page.locator(sel).count();
  }
  const missing = Object.entries(found).filter(([, n]) => n === 0).map(([s]) => s);

  // Проверяем ключевые тексты в зависимости от кадра
  let extra = '';
  if (exp.file.includes('5_2')) {
    const tnText = await page.evaluate(() => {
      const c = [...document.querySelectorAll('.board-card')].find((x) =>
        x.querySelector('.board-card-title')?.textContent?.includes('TN'));
      return c ? c.textContent.replace(/\s+/g, ' ').slice(0, 80) : null;
    });
    extra = `TN: ${tnText ? 'есть 0x' + (/0x[0-9A-F]{8}/.test(tnText) ? ' ✓' : ' ✗') : 'НЕТ ✗'}`;
    if (!tnText || !/0x[0-9A-F]{8}/.test(tnText)) problems++;
  }
  if (exp.file.includes('5_8') || exp.file.includes('5_9') || exp.file.includes('5_10') || exp.file.includes('5_11')) {
    const code = await page.evaluate(() => document.querySelector('.problem-row')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 50));
    extra = `ошибка: ${code ?? 'не показана ✗'}`;
    if (!code) problems++;
  }
  if (exp.file.includes('5_5')) {
    const rowCount = await page.evaluate(() => document.querySelectorAll('.data-table tbody tr').length);
    extra = `строк ПОЛИЗ: ${rowCount}`;
    if (rowCount !== 15) { extra += ' (ожидалось 15) ✗'; problems++; }
  }
  if (exp.file.includes('5_6') || exp.file.includes('5_7')) {
    const out = await page.evaluate(() => document.querySelector('.console')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 30));
    extra = `вывод: ${out || 'нет'}`;
  }

  const status = missing.length === 0 ? '✓' : '✗';
  if (missing.length > 0) problems++;
  console.log(`${status} ${exp.file.padEnd(30)} ${(size/1024).toFixed(0).padStart(4)} КБ  ${extra}${missing.length ? '  ОТСУТСТВУЮТ: ' + missing.join(',') : ''}`);
}

console.log('\n' + '='.repeat(72));
console.log(problems === 0 ? 'ВСЕ КАДРЫ СОДЕРЖАТ НУЖНОЕ' : `ПРОБЛЕМ: ${problems}`);
await browser.close();
process.exit(problems === 0 ? 0 : 1);
