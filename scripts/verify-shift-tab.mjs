// Проверка Shift+Tab (отступ влево) и обычного Tab в редакторе.
// Запуск: bun scripts/verify-shift-tab.mjs
import { chromium } from 'playwright';

const CODE = 'program var\n  dim a int\nbegin\n    a as 1\nend.';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');

const setCode = async (text) => {
  const area = page.locator('.code-editor');
  await area.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(text);
  await page.waitForTimeout(120);
};

// Ставит каретку в абсолютную позицию внутри textarea.
const setCaret = async (pos, endPos = pos) => {
  await page.evaluate(({ pos, endPos }) => {
    const area = document.querySelector('.code-editor');
    area.focus();
    area.setSelectionRange(pos, endPos);
  }, { pos, endPos });
  await page.waitForTimeout(80);
};

const readState = async () =>
  page.evaluate(() => {
    const area = document.querySelector('.code-editor');
    return { value: area.value, start: area.selectionStart, end: area.selectionEnd };
  });

const lineEnd = (text, lineIndex) => {
  const lines = text.split('\n');
  let offset = 0;
  for (let i = 0; i < lineIndex; i++) offset += lines[i].length + 1;
  return offset + lines[lineIndex].length;
};

const results = [];

// --- Попытка: Shift+Tab в конце строки 4 с отступом 4 пробела ---
await setCode(CODE);
let state = await readState();
const before1 = state.value;
await setCaret(lineEnd(before1, 3));
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(150);
state = await readState();
const line4Before = before1.split('\n')[3];
const line4After = state.value.split('\n')[3];
results.push({
  test: 'Shift+Tab в конце строки 4',
  expected: '"    a as 1"(10) -> "  a as 1"(8)',
  actual: `${JSON.stringify(line4Before)}(${line4Before.length}) -> ${JSON.stringify(line4After)}(${line4After.length})`,
  allLines: state.value,
  caret: { start: state.start, end: state.end },
  ok: line4After === '  a as 1' && state.value === 'program var\n  dim a int\nbegin\n  a as 1\nend.',
});

// --- Обычный Tab по-прежнему добавляет отступ (вставка 2 пробелов в каретку) ---
await setCode(CODE);
state = await readState();
const before2 = state.value;
// каретка в начало строки 4 (перед четырьмя пробелами)
const l4Start = lineEnd(before2, 2) + 1;
await setCaret(l4Start);
await page.keyboard.press('Tab');
await page.waitForTimeout(150);
state = await readState();
const tabLine = state.value.split('\n')[3];
results.push({
  test: 'Обычный Tab в начале строки 4 (добавляет отступ)',
  expected: '"    a as 1"(10) -> "      a as 1"(12)',
  actual: `${JSON.stringify(before2.split('\n')[3])}(10) -> ${JSON.stringify(tabLine)}(${tabLine.length})`,
  allLines: state.value,
  caret: { start: state.start, end: state.end },
  ok: tabLine === '      a as 1',
});

// --- Обычный Tab в конце строки: вставка 2 пробелов в каретку (как и было до правки) ---
await setCode(CODE);
state = await readState();
const before2b = state.value;
await setCaret(lineEnd(before2b, 3));
await page.keyboard.press('Tab');
await page.waitForTimeout(150);
state = await readState();
const tabLineEnd = state.value.split('\n')[3];
results.push({
  test: 'Обычный Tab в конце строки 4 (вставка в каретку)',
  expected: '"    a as 1"(10) -> "    a as 1  "(12)',
  actual: `${JSON.stringify(before2b.split('\n')[3])}(10) -> ${JSON.stringify(tabLineEnd)}(${tabLineEnd.length})`,
  allLines: state.value,
  caret: { start: state.start, end: state.end },
  ok: tabLineEnd === '    a as 1  ',
});

// --- Shift+Tab на строке без отступа ничего не ломает ---
await setCode(CODE);
state = await readState();
const before3 = state.value;
await setCaret(lineEnd(before3, 0)); // конец строки "program var"
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(150);
state = await readState();
results.push({
  test: 'Shift+Tab на строке без отступа (строка 1)',
  expected: 'документ не изменён',
  actual: state.value === before3 ? 'документ не изменён' : `изменился: ${JSON.stringify(state.value)}`,
  caret: { start: state.start, end: state.end },
  ok: state.value === before3,
});

// --- Shift+Tab с многострочным выделением ---
const MULTI = 'program var\n    dim a int\n      b as 2\n    a as 1\nend.';
await setCode(MULTI);
state = await readState();
const before4 = state.value;
// выделяем с начала строки 2 до конца строки 4
const lines4 = before4.split('\n');
const selStart = lines4[0].length + 1;
let selEnd = lines4[0].length + 1;
for (let i = 1; i < 4; i++) selEnd += lines4[i].length + 1;
await setCaret(selStart, selEnd);
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(150);
state = await readState();
results.push({
  test: 'Shift+Tab с многострочным выделением (строки 2-4)',
  expected: 'каждая строка теряет 2 пробела в начале',
  actual: JSON.stringify(state.value),
  caret: { start: state.start, end: state.end },
  ok:
    state.value === 'program var\n  dim a int\n    b as 2\n  a as 1\nend.',
});

// --- Shift+Tab на строке с одним пробелом отступа ---
await setCode('program var\n dim a int\nbegin\n a as 1\nend.');
state = await readState();
const before5 = state.value;
await setCaret(lineEnd(before5, 3));
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(150);
state = await readState();
results.push({
  test: 'Shift+Tab при одном пробеле отступа',
  expected: '" a as 1"(7) -> "a as 1"(6)',
  actual: `${JSON.stringify(before5.split('\n')[3])}(7) -> ${JSON.stringify(state.value.split('\n')[3])}(${state.value.split('\n')[3].length})`,
  caret: { start: state.start, end: state.end },
  ok: state.value.split('\n')[3] === 'a as 1',
});

// --- Shift+Tab при каретке в начале строки с отступом ---
await setCode(CODE);
state = await readState();
const before7 = state.value;
const l4Start2 = lineEnd(before7, 2) + 1;
await setCaret(l4Start2);
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(150);
state = await readState();
results.push({
  test: 'Shift+Tab при каретке в начале строки 4',
  expected: '"    a as 1"(10) -> "  a as 1"(8)',
  actual: `${JSON.stringify(before7.split('\n')[3])}(10) -> ${JSON.stringify(state.value.split('\n')[3])}(${state.value.split('\n')[3].length})`,
  caret: { start: state.start, end: state.end },
  ok: state.value.split('\n')[3] === '  a as 1',
});

// --- Shift+Tab при каретке в середине строки с отступом ---
await setCode(CODE);
state = await readState();
const before8 = state.value;
const mid = lineEnd(before8, 2) + 1 + 8; // внутри "    a as 1"
await setCaret(mid);
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(150);
state = await readState();
results.push({
  test: 'Shift+Tab при каретке в середине строки 4',
  expected: '"    a as 1"(10) -> "  a as 1"(8)',
  actual: `${JSON.stringify(before8.split('\n')[3])}(10) -> ${JSON.stringify(state.value.split('\n')[3])}(${state.value.split('\n')[3].length})`,
  caret: { start: state.start, end: state.end },
  ok: state.value.split('\n')[3] === '  a as 1',
});

// --- Shift+Tab учитывает settings.indentSize = 4.
//     Идёт последним: настройка меняется через localStorage и перезагрузку,
//     поэтому более ранние проверки должны идти при indentSize = 2. ---
await page.evaluate(() => {
  localStorage.setItem(
    'forma.settings.v1',
    JSON.stringify({ theme: 'light', fontSize: 14, lineNumbers: true, wordWrap: false, minimap: true, activeLineHighlight: true, autoRun: false, showPipelineStatus: true, indentSize: 4, tabSize: 4 }),
  );
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
const CODE4 = 'program var\n  dim a int\nbegin\n      a as 1\nend.';
await setCode(CODE4);
state = await readState();
const before6 = state.value;
await setCaret(lineEnd(before6, 3));
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(150);
state = await readState();
results.push({
  test: 'Shift+Tab при indentSize=4',
  expected: '"      a as 1"(12) -> "  a as 1"(8)',
  actual: `${JSON.stringify(before6.split('\n')[3])}(${before6.split('\n')[3].length}) -> ${JSON.stringify(state.value.split('\n')[3])}(${state.value.split('\n')[3].length})`,
  caret: { start: state.start, end: state.end },
  ok: state.value.split('\n')[3] === '  a as 1',
});

// Возвращаем настройки по умолчанию, чтобы прогон не влиял на следующие.
await page.evaluate(() => localStorage.removeItem('forma.settings.v1'));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');

console.log(`\n=== Прогон ${process.argv[2] ?? ''} ===`);
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'} | ${r.test}`);
  console.log(`   ожидалось: ${r.expected}`);
  console.log(`   получено : ${r.actual}`);
  if (r.caret) console.log(`   каретка  : ${r.caret.start}..${r.caret.end}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\nИТОГ: ${results.length - failed}/${results.length} проверок пройдено`);

await browser.close();
process.exit(failed === 0 ? 0 : 1);
