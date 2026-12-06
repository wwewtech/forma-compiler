/** Проверка переснятых скриншотов: нет тоста, TN полностью видна. */
import { chromium } from 'playwright';
import { statSync, readFileSync } from 'node:fs';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1680, height: 1050 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(1000);

const waitNoToast = async () => {
  for (let i = 0; i < 40; i++) {
    if (await page.locator('.toast').count() === 0) return true;
    await page.waitForTimeout(250);
  }
  return false;
};

const loadPreset = async (id) => {
  await page.locator(`[data-preset-id="${id}"]`).click();
  await page.waitForTimeout(1100);
};
const run = async () => {
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(1200);
  await waitNoToast();
  await page.waitForTimeout(300);
};

console.log('='.repeat(64));
console.log('ПРОВЕРКА ПЕРЕСНЯТЫХ СКРИНШОТОВ');
console.log('='.repeat(64));

// 1. Проверяем, что при съёмке тоста не было — повторяем логику
await loadPreset('valid-1-radices-and-branch');
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(1200);
const toastAtCapture = await page.locator('.toast').count();
console.log(`тост сразу после запуска: ${toastAtCapture} (ожидаем 1)`);
await waitNoToast();
const toastAfterWait = await page.locator('.toast').count();
console.log(`тост после ожидания: ${toastAfterWait} (ожидаем 0) ${toastAfterWait === 0 ? 'OK' : 'ПРОБЛЕМА'}`);

// 2. Проверяем TN при растянутом контейнере
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(600);
await page.locator('.segmented-tabs button', { hasText: /Таблицы/ }).click();
await page.waitForTimeout(700);

const stretched = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.board-card')].find((c) =>
    c.querySelector('.board-card-title')?.textContent?.includes('TN'));
  const body = card.querySelector('.board-card-body');
  body.style.maxHeight = 'none';
  body.style.height = 'auto';
  body.style.overflow = 'visible';
  const rows = [...card.querySelectorAll('.board-row')];
  const br = card.getBoundingClientRect();
  const fully = rows.filter((r) => {
    const rr = r.getBoundingClientRect();
    return rr.top >= br.top - 1 && rr.bottom <= br.bottom + 1;
  }).length;
  return { total: rows.length, fullyVisible: fully };
});
console.log(`\nTN после растяжки: ${stretched.fullyVisible} из ${stretched.total} строк полностью видны ${stretched.fullyVisible === stretched.total ? 'OK' : 'ПРОБЛЕМА'}`);

// 3. Размеры файлов
console.log('\n=== ФАЙЛЫ ===');
const files = ['fig_5_1_main.png','fig_5_2_lexer.png','fig_5_3_syntax.png','fig_5_4_semantic.png',
               'fig_5_5_poliz.png','fig_5_6_interpreter.png','fig_5_7_valid.png','fig_5_8_type_mismatch.png',
               'fig_5_9_comment_error.png','fig_5_10_redeclare.png','fig_5_11_syntax_error.png',
               'fig_5_3c_syntax_derivation.png','fig_5_4b_semantic_stack.png','fig_5_4c_semantic_top.png'];
for (const f of files) {
  try {
    const s = statSync(`shots/figures/${f}`);
    console.log(`  ${f.padEnd(32)} ${(s.size/1024).toFixed(0)} КБ  ${s.mtime.toISOString().slice(0,16)}`);
  } catch {
    console.log(`  ${f.padEnd(32)} НЕТ ФАЙЛА`);
  }
}

// 4. Уникальность
const { createHash } = await import('node:crypto');
const hashes = new Map();
for (const f of files) {
  try {
    const h = createHash('sha256').update(readFileSync(`shots/figures/${f}`)).digest('hex').slice(0, 12);
    if (hashes.has(h)) console.log(`  ДУБЛИКАТ: ${f} == ${hashes.get(h)}`);
    else hashes.set(h, f);
  } catch {}
}
console.log(`\nуникальных: ${hashes.size} из ${files.length}`);

await browser.close();
