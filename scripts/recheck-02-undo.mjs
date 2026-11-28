import { chromium } from 'playwright';

/** Строгая перепроверка дефекта 2: Ctrl+Z после Ctrl+D. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);

const editor = page.locator('.code-editor');

const read = () => page.evaluate(() => ({
  value: document.querySelector('.code-editor').value,
  lines: document.querySelector('.code-editor').value.split('\n').length,
}));

// Контроль: работает ли Ctrl+Z для обычного набора текста вообще
await editor.click();
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await editor.click();
await page.keyboard.insertText('abc');
await page.waitForTimeout(400);
const typed = await read();
await page.keyboard.press('Control+z');
await page.waitForTimeout(400);
const undoneType = await read();

console.log('=== КОНТРОЛЬ: Ctrl+Z для обычного ввода ===');
console.log('после набора: ', JSON.stringify(typed.value));
console.log('после Ctrl+Z: ', JSON.stringify(undoneType.value));
console.log('отмена сработала:', typed.value !== undoneType.value ? 'ДА' : 'НЕТ');

// Тест: Ctrl+D затем Ctrl+Z
await editor.click();
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await page.keyboard.insertText('program var\n  dim a int\nbegin\n  a as 1\nend.');
await page.waitForTimeout(500);

await editor.click();
await page.keyboard.press('Control+Home');
await page.waitForTimeout(200);
const beforeDup = await read();

await page.keyboard.press('Control+d');
await page.waitForTimeout(400);
const afterDup = await read();

await page.keyboard.press('Control+z');
await page.waitForTimeout(600);
const afterUndo = await read();

console.log('\n=== Ctrl+D и Ctrl+Z ===');
console.log('до Ctrl+D:    ', beforeDup.lines, 'строк');
console.log('после Ctrl+D: ', afterDup.lines, 'строк');
console.log('после Ctrl+Z: ', afterUndo.lines, 'строк');
console.log('вернулось к исходному:', afterUndo.value === beforeDup.value ? 'ДА' : 'НЕТ');

// Сколько Ctrl+Z нужно, чтобы вернуть
let presses = 0;
let current = afterUndo;
while (current.value !== beforeDup.value && presses < 10) {
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(350);
  current = await read();
  presses += 1;
}
console.log('нужно ещё Ctrl+Z:', presses, '→', current.lines, 'строк');
console.log('итог совпал с исходным:', current.value === beforeDup.value ? 'ДА' : 'НЕТ');

await browser.close();
