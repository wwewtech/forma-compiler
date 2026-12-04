import { chromium } from 'playwright';

/** Сбор фактов о компиляторе через интерфейс: реальные цифры, не пересказ кода. */

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(900);

const run = async () => {
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
};

const status = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.ide-statusbar-item')].map((i) => i.textContent.replace(/\s+/g, ' ').trim()));

const output = () =>
  page.evaluate(() => {
    const el = document.querySelector('.console');
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
  });

const loadPreset = async (id) => {
  await page.locator(`[data-preset-id="${id}"]`).click();
  await page.waitForTimeout(1000);
};

// ═══ 1. Минимальная программа ═══
console.log('=== МИНИМАЛЬНАЯ ПРОГРАММА ===');
await loadPreset('minimal-derivation');
const minCode = await page.evaluate(() => document.querySelector('.code-editor').value);
console.log('текст:', JSON.stringify(minCode));
await run();
console.log('статус:', JSON.stringify(await status()));

// ═══ 2. Пять содержательных программ ═══
const programs = [
  'valid-1-radices-and-branch',
  'valid-2-for-factorial-sum',
  'valid-3-while-euclid',
  'valid-4-physics-trajectory',
  'valid-5-logic-classifier',
];
for (const id of programs) {
  console.log(`\n=== ${id} ===`);
  await loadPreset(id);
  const code = await page.evaluate(() => document.querySelector('.code-editor').value);
  console.log('длина:', code.length, 'строк:', code.split('\n').length);
  await run();
  const st = await status();
  console.log('статус:', JSON.stringify(st.filter((s) => /лексем|ПОЛИЗ|шагов|правил/.test(s))));
}

// ═══ 3. Пограничные числовые литералы ═══
const edge = {
  '19O': 'program var\n  dim a int\nbegin\n  a as 19O;\n  write(a)\nend.',
  '5.5.5': 'program var\n  dim a float\nbegin\n  a as 5.5.5;\n  write(a)\nend.',
  '12.': 'program var\n  dim a float\nbegin\n  a as 12.;\n  write(a)\nend.',
  '1AB': 'program var\n  dim a int\nbegin\n  a as 1AB;\n  write(a)\nend.',
};
for (const [name, code] of Object.entries(edge)) {
  console.log(`\n=== ЛИТЕРАЛ ${name} ===`);
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await editor.click();
  await page.keyboard.insertText(code);
  await page.waitForTimeout(500);
  await run();
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(600);
  const lexRows = await page.locator('.stage-view .data-table tbody tr').count();
  const errs = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.problem-row')];
    return rows.map((r) => r.textContent.replace(/\s+/g, ' ').trim().slice(0, 90));
  });
  console.log('строк в таблице лексера:', lexRows);
  console.log('ошибки:', JSON.stringify(errs.slice(0, 2)));
}

// ═══ 4. Комментарий с точкой ═══
console.log('\n=== КОММЕНТАРИЙ С ТОЧКОЙ ===');
await loadPreset('err-lex-comment-dot');
await run();
let errs = await page.evaluate(() =>
  [...document.querySelectorAll('.problem-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim().slice(0, 90)));
console.log('ошибки:', JSON.stringify(errs));

// ═══ 5. Ошибки: сколько собирается за раз ═══
console.log('\n=== НЕСКОЛЬКО ОШИБОК СРАЗУ ===');
const editor = page.locator('.code-editor');
await editor.click();
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await editor.click();
await page.keyboard.insertText('program var\n  dim a int\nbegin\n  b as 1;\n  c as 2;\n  write(d)\nend.');
await page.waitForTimeout(500);
await run();
errs = await page.evaluate(() =>
  [...document.querySelectorAll('.problem-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim().slice(0, 100)));
console.log('ошибок найдено:', errs.length);
errs.forEach((e, i) => console.log(`  ${i + 1}. ${e}`));

await browser.close();
