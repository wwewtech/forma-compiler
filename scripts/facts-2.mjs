import { chromium } from 'playwright';

/** Проверка: остановка на точке, формат ПОЛИЗ, сбор ошибок по фазам. */

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(900);

const setCode = async (code) => {
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await editor.click();
  await page.keyboard.insertText(code);
  await page.waitForTimeout(500);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
};

// ═══ 1. Останавливается ли сканер на точке ═══
console.log('=== ОСТАНОВКА НА ТОЧКЕ ===');
await setCode('program var\n  dim a int\nbegin\n  a as 1\nend.\nwrite(999)');
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(700);
const afterDot = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.stage-view .data-table tbody tr')];
  return rows.map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent.trim()));
});
console.log('всего лексем:', afterDot.length);
console.log('последние 4:', JSON.stringify(afterDot.slice(-4)));
const has999 = afterDot.some((r) => r.some((c) => c.includes('999')));
console.log('лексема 999 после точки найдена:', has999 ? 'ДА (сканер продолжил)' : 'НЕТ (сканер остановился на точке)');

// ═══ 2. Формат ПОЛИЗ ═══
console.log('\n=== ФОРМАТ ПОЛИЗ ===');
await setCode('program var\n  dim a int\nbegin\n  a as 2 + 3;\n  write(a)\nend.');
await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
await page.waitForTimeout(800);
const poliz = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.stage-view .data-table tbody tr')];
  return rows.map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent.trim()));
});
console.log('элементов ПОЛИЗ:', poliz.length);
console.log('первые 12:', JSON.stringify(poliz.slice(0, 12)));
console.log('последние 3:', JSON.stringify(poliz.slice(-3)));
const lastItem = poliz[poliz.length - 1];
console.log('последний элемент:', JSON.stringify(lastItem));

// ═══ 3. Сколько ошибок ЛА собирается ═══
console.log('\n=== НЕСКОЛЬКО ОШИБОК ЛА ===');
await setCode('program var\n  dim a int\nbegin\n  a as 1 @ 2 $;\nend.');
const lexErrors = await page.evaluate(() =>
  [...document.querySelectorAll('.problem-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim().slice(0, 80)));
console.log('ошибок ЛА:', lexErrors.length, JSON.stringify(lexErrors));

// ═══ 4. Сколько ошибок СиА собирается ═══
console.log('\n=== НЕСКОЛЬКО ОШИБОК СиА ===');
await setCode('program var\n  dim a int\nbegin\n  a as ;\n  b as ;\nend.');
const synErrors = await page.evaluate(() =>
  [...document.querySelectorAll('.problem-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim().slice(0, 90)));
console.log('ошибок СиА:', synErrors.length, JSON.stringify(synErrors));

await browser.close();
