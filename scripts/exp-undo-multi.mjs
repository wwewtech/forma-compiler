import { chromium } from 'playwright';

/**
 * Диагностика: что происходит с документом при многократном Ctrl+Z
 * после Ctrl+D. Цель — понять, являются ли состояния «предыдущими
 * настоящими» состояниями документа (законная отмена) или мусором.
 */

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(700);

const value = () => page.evaluate(() => document.querySelector('.code-editor').value);
const editor = page.locator('.code-editor');

console.log('стартовый документ приложения:', JSON.stringify(await value()));
console.log('строк:', (await value()).split('\n').length);

await editor.click();
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await page.waitForTimeout(300);
console.log('\nпосле Ctrl+A + Delete:', JSON.stringify(await value()));

const BASE = 'program var\n  dim a int\nbegin\n  a as 1\nend.';
await page.keyboard.insertText(BASE);
await page.waitForTimeout(400);
console.log('после ввода программы (5 строк):', JSON.stringify(await value()));

await page.keyboard.press('Control+Home');
await page.keyboard.press('Control+d');
await page.waitForTimeout(400);
const afterDup = await value();
console.log('\nпосле Ctrl+D, строк:', afterDup.split('\n').length);

console.log('\n--- пять Ctrl+Z подряд ---');
let prev = afterDup;
for (let i = 1; i <= 5; i += 1) {
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(350);
  const now = await value();
  const lines = now.split('\n');
  console.log(
    `Z#${i}: строк=${lines.length}, символов=${now.length}, ` +
      `изменился=${now !== prev ? 'да' : 'НЕТ (упёрлись в начало истории)'}`,
  );
  console.log(`      ${JSON.stringify(now.slice(0, 90))}${now.length > 90 ? '…' : ''}`);
  prev = now;
}

console.log('\n--- Ctrl+Shift+Z (повтор) ---');
for (let i = 1; i <= 2; i += 1) {
  await page.keyboard.press('Control+Shift+z');
  await page.waitForTimeout(300);
  const now = await value();
  console.log(`Y#${i}: строк=${now.split('\n').length}, ${JSON.stringify(now.slice(0, 60))}`);
}

await browser.close();
