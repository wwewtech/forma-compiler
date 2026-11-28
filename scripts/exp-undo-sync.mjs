import { chromium } from 'playwright';

/**
 * Проверка: не рассинхронизируется ли React-состояние и DOM после
 * нативной отмены (Ctrl+Z). Если onChange не приходит на undo,
 * следующая правка «вернёт» устаревший текст — это регрессия.
 */

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(700);

const value = () => page.evaluate(() => document.querySelector('.code-editor').value);
const editor = page.locator('.code-editor');
const BASE = 'program var\n  dim a int\nbegin\n  a as 1\nend.';

await editor.click();
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await page.waitForTimeout(300);
await page.keyboard.insertText(BASE);
await page.waitForTimeout(400);
await page.keyboard.press('Control+Home');

console.log('=== A. Правка сразу после отмены: состояние не устарело? ===');
await page.keyboard.press('Control+d');
await page.waitForTimeout(350);
console.log('после Ctrl+D:', JSON.stringify(await value()));

await page.keyboard.press('Control+z');
await page.waitForTimeout(500);
const afterUndo = await value();
console.log('после Ctrl+Z:', JSON.stringify(afterUndo));

// печатаем в конец документа — если состояние устарело, текст откатится
await page.keyboard.press('Control+End');
await page.keyboard.insertText('|X');
await page.waitForTimeout(400);
const afterType = await value();
console.log('после набора "|X" в конце:', JSON.stringify(afterType));
console.log('состояние синхронно:', afterType === `${BASE}|X` ? 'ДА' : 'НЕТ');

console.log('\n=== B. Tab после отмены Ctrl+D ===');
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await page.waitForTimeout(300);
await page.keyboard.insertText(BASE);
await page.waitForTimeout(400);
await page.keyboard.press('Control+Home');
await page.keyboard.press('Control+d');
await page.waitForTimeout(300);
await page.keyboard.press('Control+z');
await page.waitForTimeout(450);
await page.keyboard.press('Control+Home');
await page.keyboard.press('End');
await page.keyboard.press('Tab');
await page.waitForTimeout(400);
const afterTab = await value();
console.log('после Tab в конце 1-й строки:', JSON.stringify(afterTab.split('\n')[0]));
console.log('отступ добавлен:', afterTab.split('\n')[0] === 'program var  ' ? 'ДА' : 'НЕТ');
await page.keyboard.press('Control+z');
await page.waitForTimeout(450);
console.log('после Ctrl+Z:', JSON.stringify((await value()).split('\n')[0]));

console.log('\n=== C. Каретка после Ctrl+D и после отмены ===');
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await page.waitForTimeout(300);
await page.keyboard.insertText(BASE);
await page.waitForTimeout(400);
await page.keyboard.press('Control+Home');
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowDown'); // 3-я строка "begin"
const caretBefore = await page.evaluate(() => document.querySelector('.code-editor').selectionStart);
await page.keyboard.press('Control+d');
await page.waitForTimeout(350);
const caretAfterDup = await page.evaluate(() => document.querySelector('.code-editor').selectionStart);
const dupValue = await value();
const caretLine = dupValue.slice(0, caretAfterDup).split('\n').length;
console.log(`каретка до: ${caretBefore}, после Ctrl+D: ${caretAfterDup}, строка каретки: ${caretLine} ("begin" — 3-я)`);
console.log('каретка на дубликате:', caretLine === 3 ? 'ДА' : 'НЕТ');

console.log('\n=== D. Ctrl+D на последней строке без \\n в конце ===');
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await page.waitForTimeout(300);
await page.keyboard.insertText('one\ntwo\nlast');
await page.waitForTimeout(400);
await page.keyboard.press('Control+End');
await page.keyboard.press('Control+d');
await page.waitForTimeout(350);
console.log('после Ctrl+D:', JSON.stringify(await value()));
await page.keyboard.press('Control+z');
await page.waitForTimeout(450);
console.log('после Ctrl+Z:', JSON.stringify(await value()), (await value()) === 'one\ntwo\nlast' ? 'OK' : 'РАСХОЖДЕНИЕ');

console.log('\n=== E. Ctrl+D на пустом документе ===');
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await page.waitForTimeout(300);
await page.keyboard.press('Control+d');
await page.waitForTimeout(350);
console.log('после Ctrl+D:', JSON.stringify(await value()));
await page.keyboard.press('Control+z');
await page.waitForTimeout(450);
const emptyUndo = await value();
console.log('после Ctrl+Z:', JSON.stringify(emptyUndo), emptyUndo === '' ? 'OK' : 'ОСТАЛОСЬ ЧТО-ТО');

await browser.close();
