import { chromium } from 'playwright';

/**
 * Серия 1: граничные случаи ввода и редактор.
 * Ищем воспроизводимые баги, не чиним — только фиксируем.
 */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const editor = page.locator('.code-editor');
const setCode = async (code) => {
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  if (code) await page.keyboard.insertText(code);
  await page.waitForTimeout(400);
};

const statusText = () => page.evaluate(() => document.querySelector('.ide-statusbar')?.textContent?.replace(/\s+/g, ' ').trim() ?? '');

// ── 1. Пустой ввод ──
await setCode('');
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(700);
check('Пустая программа не ломает приложение', errors.length === 0, errors.slice(0, 1).join(''));
check('Пустая программа: панель не пустует', (await page.locator('.stage-view').innerText()).length > 0);
const emptyStatus = await statusText();
check('Пустая программа: статус что-то сообщает', emptyStatus.length > 0, emptyStatus.slice(0, 60));

// ── 2. Только пробелы ──
await setCode('   \n\n\t\t\n   ');
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(700);
check('Программа из пробелов не падает', errors.length === 0, errors.slice(0, 1).join(''));

// ── 3. Очень длинная строка ──
await setCode(`program var\n  dim a int\nbegin\n  a as ${'1 + '.repeat(200)}1;\n  write(a)\nend.`);
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(900);
const longLine = await page.evaluate(() => {
  const wrap = document.querySelector('.code-highlight');
  const scroll = document.querySelector('.code-scroll');
  return { wrapWidth: wrap?.scrollWidth, scrollWidth: scroll?.scrollWidth, clientWidth: scroll?.clientWidth };
});
check('Длинное выражение не ломает редактор', errors.length === 0, errors.slice(0, 1).join(''));
check('Длинная строка даёт горизонтальную прокрутку', longLine.scrollWidth > longLine.clientWidth,
  `scroll=${longLine.scrollWidth} client=${longLine.clientWidth}`);

// ── 4. Кириллица в коде ──
await setCode('program var\n  dim имя int\nbegin\n  имя as 5;\n  write(имя)\nend.');
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(800);
const cyrillic = await page.evaluate(() => {
  const view = document.querySelector('.stage-view');
  return { text: view?.textContent?.slice(0, 80), hasError: Boolean(document.querySelector('.ide-statusbar .is-error')) };
});
check('Кириллический идентификатор обрабатывается предсказуемо', errors.length === 0, errors.slice(0, 1).join(''));

// ── 5. Ctrl+D в конце файла ──
await setCode('program var\n  dim a int\nbegin\n  a as 1\nend.');
await editor.click();
await page.keyboard.press('Control+End');
const beforeDup = (await editor.inputValue()).split('\n').length;
await page.keyboard.press('Control+d');
await page.waitForTimeout(400);
const afterDup = (await editor.inputValue()).split('\n').length;
check('Ctrl+D на последней строке добавляет строку', afterDup === beforeDup + 1, `${beforeDup} → ${afterDup}`);

// ── 6. Tab в пустой строке ──
await editor.click();
await page.keyboard.press('Control+End');
await page.keyboard.press('Enter');
const beforeTab = await editor.inputValue();
await page.keyboard.press('Tab');
await page.waitForTimeout(300);
const afterTab = await editor.inputValue();
check('Tab добавляет отступ', afterTab.length > beforeTab.length, `${beforeTab.length} → ${afterTab.length}`);

// ── 7. Shift+Tab убирает отступ ──
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(300);
const afterShiftTab = await editor.inputValue();
check('Shift+Tab убирает отступ', afterShiftTab.length < afterTab.length, `${afterTab.length} → ${afterShiftTab.length}`);

// ── 8. Undo после Ctrl+D ──
await setCode('program var\n  dim a int\nbegin\n  a as 1\nend.');
await editor.click();
await page.keyboard.press('Control+Home');
const beforeUndo = await editor.inputValue();
await page.keyboard.press('Control+d');
await page.waitForTimeout(300);
await page.keyboard.press('Control+z');
await page.waitForTimeout(400);
const afterUndo = await editor.inputValue();
check('Ctrl+Z отменяет дублирование строки', afterUndo === beforeUndo,
  `было ${beforeUndo.split('\n').length} строк, стало ${afterUndo.split('\n').length}`);

// ── 9. Выделение и замена ──
await setCode('program var\n  dim a int\nbegin\n  a as 1\nend.');
await editor.click();
await page.keyboard.press('Control+Home');
await page.keyboard.press('Control+Shift+ArrowDown');
await page.keyboard.insertText('X');
await page.waitForTimeout(400);
const replaced = await editor.inputValue();
check('Выделение нескольких строк заменяется', !replaced.includes('dim a int') || replaced.startsWith('X'),
  replaced.split('\n')[0].slice(0, 30));

// ── 10. Вставка многострочного текста ──
await setCode('');
await page.keyboard.insertText('program var\n  dim x int\nbegin\n  x as 2;\n  write(x)\nend.');
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(800);
check('Многострочная вставка компилируется', errors.length === 0, errors.slice(0, 1).join(''));

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
