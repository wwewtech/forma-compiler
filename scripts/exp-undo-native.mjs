import { chromium } from 'playwright';

/**
 * Эксперимент (не тест продукта): выясняем поведение нативной истории
 * отмены Chromium для программных правок textarea.
 *
 * Вопросы:
 * 1. Создаёт ли execCommand('insertText') запись в истории отмены?
 * 2. Не добавляется ли лишний перевод строки, если вставляемый текст
 *    заканчивается на \n?
 * 3. Что делает execCommand('insertText', false, '')?
 * 4. Сбрасывает ли история отмены прямая установка node.value?
 */

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<textarea id="t" style="width:600px;height:300px"></textarea>');

const setup = async (initial) => {
  await page.evaluate((text) => {
    const t = document.getElementById('t');
    t.value = text;
    t.focus();
    t.setSelectionRange(0, 0);
  }, initial);
  // небольшая пауза, чтобы история отмены «устоялась»
  await page.waitForTimeout(120);
};

const value = () => page.evaluate(() => document.getElementById('t').value);

const replaceAll = (text) =>
  page.evaluate((next) => {
    const t = document.getElementById('t');
    t.focus();
    t.setSelectionRange(0, t.value.length);
    const ok = document.execCommand('insertText', false, next);
    return { ok, value: t.value };
  }, text);

const undo = async () => {
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(120);
  return value();
};

console.log('=== 1. execCommand(insertText) создаёт отменяемую запись? ===');
await setup('abc');
await page.keyboard.insertText('X'); // нативная правка, чтобы история была непустой
console.log('после нативного ввода:', JSON.stringify(await value()));
const r1 = await replaceAll('abcX\nabcX');
console.log('execCommand вернул:', JSON.stringify(r1));
console.log('после программной замены:', JSON.stringify(await value()));
console.log('после Ctrl+Z:', JSON.stringify(await undo()));

console.log('\n=== 2. Хвостовой перевод строки ===');
await setup('abc');
const r2 = await replaceAll('abc\nabc');
console.log('execCommand вернул:', JSON.stringify(r2));

console.log('\n=== 3. Пустая строка как замена ===');
await setup('abc');
const r3 = await replaceAll('');
console.log('execCommand вернул:', JSON.stringify(r3));

console.log('\n=== 4. Прямая установка value — сбрасывает ли историю? ===');
await setup('abc');
await page.keyboard.insertText('Y');
console.log('после ввода:', JSON.stringify(await value()));
await page.evaluate(() => {
  const t = document.getElementById('t');
  t.value = 'ZZZ';
  t.focus();
  t.setSelectionRange(0, 0);
});
await page.waitForTimeout(100);
console.log('после t.value = "ZZZ":', JSON.stringify(await value()));
console.log('после Ctrl+Z:', JSON.stringify(await undo()));

console.log('\n=== 5. Вставка в позицию (не замена всего) ===');
await setup('a\nb');
const r5 = await page.evaluate(() => {
  const t = document.getElementById('t');
  t.focus();
  const pos = t.value.length;
  t.setSelectionRange(pos, pos);
  const ok = document.execCommand('insertText', false, '\nb');
  return { ok, value: t.value };
});
console.log('вставка "\\nb" в конец:', JSON.stringify(r5));
console.log('после Ctrl+Z:', JSON.stringify(await undo()));

await browser.close();
