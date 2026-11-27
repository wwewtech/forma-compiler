import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173/';
const browser = await chromium.launch();
const results = [];

function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
// Clear persisted state once, then start from a clean first load.
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');

// 1. Default program compiles and produces output.
await page.locator('.app-header').getByRole('button', { name: /Запустить/ }).click();
await page.waitForTimeout(400);
let output = await page.locator('.output-row').allInnerTexts();
check('Стартовая программа выполняется и печатает значения', output.length > 0, output.join(' / ').replace(/\s+/g, ' ').slice(0, 80));

// 2. Euclid preset with inputs 48/18 gives 6.
await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
await page.waitForTimeout(500);
output = await page.locator('.output-row').allInnerTexts();
check('НОД(48, 18) = 6', output.some((line) => line.includes('6')), output.join(' / ').replace(/\s+/g, ' '));

// 3. Factorial preset: 5! = 120.
await page.locator('[data-preset-id="valid-2-for-factorial-sum"]').click();
await page.waitForTimeout(500);
output = await page.locator('.output-row').allInnerTexts();
check('5! = 120', output.some((line) => line.includes('120')), output.join(' / ').replace(/\s+/g, ' '));

// 4. Error program automatically switches to the failing stage and lists problems.
await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
await page.waitForTimeout(600);
const activeTab = await page.locator('.stage-tab.is-active').innerText();
const problemCount = await page.locator('.problem-row').count();
check('Ошибка семантики открывает этап «Семантика»', /Семантика/.test(activeTab), `активный этап: ${activeTab}`);
check('Консоль показывает проблемы', problemCount > 0, `${problemCount} шт.`);

// 5. Clicking a problem moves the caret to that line in the editor.
await page.locator('.problem-row').first().click();
await page.waitForTimeout(400);
const caret = await page.locator('.code-editor').evaluate((el) => ({
  focused: document.activeElement === el,
  offset: el.selectionStart,
}));
check('Переход к строке из списка проблем', caret.focused && caret.offset > 0, `курсор на позиции ${caret.offset}`);

// 6. Theme switch lives in the header menu and persists across reload.
await page.keyboard.press('Control+,');
await page.waitForTimeout(500);
await page.locator('.theme-switch button', { hasText: /Тёмная/ }).click();
await page.waitForTimeout(300);
const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
check('Тёмная тема включается', isDark);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
const stillDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
check('Тема сохраняется после перезагрузки', stillDark);

// 7. Edited source persists (autosave).
await page.locator('.code-editor').fill('program var\n  dim a int\nbegin\n  a as 41 + 1;\n  write(a)\nend.');
await page.waitForTimeout(900);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
const savedSource = await page.locator('.code-editor').inputValue();
check('Текст программы сохраняется автоматически', savedSource.includes('41 + 1'), savedSource.split('\n')[3] ?? '');

// 8. Run edited program.
await page.locator('.app-header').getByRole('button', { name: /Запустить/ }).click();
await page.waitForTimeout(500);
output = await page.locator('.output-row').allInnerTexts();
check('Отредактированная программа даёт 42', output.some((line) => line.includes('42')), output.join(' / ').replace(/\s+/g, ' '));

// 9. New program clears editor.
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click(); await page.getByRole('menuitem', { name: /Новая программа/ }).click();
await page.waitForTimeout(400);
const newSource = await page.locator('.code-editor').inputValue();
check('Кнопка «Новая программа» создаёт шаблон', newSource.includes('Ваша программа'), newSource.split('\n')[3]);

// 10. Settings dialog opens and changes font size.
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click(); await page.getByRole('menuitem', { name: /Настройки/ }).click();
await page.waitForTimeout(300);
const dialogVisible = await page.locator('dialog.app-dialog[open]').isVisible();
check('Окно настроек открывается', dialogVisible);
// Ползунок размера шрифта находится в разделе «Редактор».
await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
await page.waitForTimeout(300);
await page.locator('.settings-dialog input[type="range"]').fill('18');
await page.waitForTimeout(200);
const fontSize = await page.locator('.code-editor').evaluate((el) => getComputedStyle(el).fontSize);
check('Размер шрифта редактора применяется', fontSize === '18px', fontSize);
await page.keyboard.press('Escape');
await page.waitForTimeout(250);

// 11. Every stage tab renders content without crashing.
for (const label of [/Лексер/, /Синтаксис/, /Семантика/, /ПОЛИЗ/, /Выполнение/]) {
  await page.locator('[data-preset-id="valid-2-for-factorial-sum"]').click();
  await page.waitForTimeout(350);
  await page.locator('.stage-tab', { hasText: label }).click();
  await page.waitForTimeout(250);
  const content = await page.locator('.stage-view').innerText();
  check(`Этап ${String(label)} отображается`, content.trim().length > 0);
}

// 12. Interpreter stepping changes the current row.
await page.locator('.stage-tab', { hasText: /Выполнение/ }).click();
await page.waitForTimeout(300);
const beforeStep = await page.locator('.debugger-counter').innerText();
await page.getByRole('button', { name: 'Предыдущий шаг' }).click();
await page.waitForTimeout(250);
const afterStep = await page.locator('.debugger-counter').innerText();
check('Пошаговый отладчик переключает шаги', beforeStep !== afterStep, `${beforeStep.replace(/\s+/g, ' ')} → ${afterStep.replace(/\s+/g, ' ')}`);

// 13. Library search filters programs.
await page.getByLabel('Поиск программы').fill('Евклид');
await page.waitForTimeout(300);
const items = await page.locator('.program-item').count();
check('Поиск в библиотеке фильтрует список', items === 1, `${items} результат(ов)`);
await page.getByLabel('Поиск программы').fill('');

// 14. Mobile layout: rail opens as a sheet and program selection works.
const mobile = await browser.newContext({ viewport: { width: 420, height: 900 } });
const mobilePage = await mobile.newPage();
await mobilePage.goto(base, { waitUntil: 'networkidle' });
await mobilePage.waitForSelector('.editor-pane');
await mobilePage.getByRole('button', { name: 'Показать боковую панель' }).click();
await mobilePage.waitForTimeout(500);
const sheetVisible = await mobilePage.locator('[data-slot="sheet-content"]').isVisible();
check('На мобильном библиотека открывается шторкой', sheetVisible);
const sheet = mobilePage.locator('[data-slot="sheet-content"]');
await sheet.locator('[data-preset-id="valid-5-logic-classifier"]').click();
await mobilePage.waitForTimeout(600);
const mobileTitle = await mobilePage.locator('.app-document-title').innerText();
check('Выбор программы работает на мобильном', /Логические выражения/.test(mobileTitle), mobileTitle);
await mobile.close();

check('Нет ошибок JavaScript в консоли', errors.length === 0, errors.slice(0, 3).join(' | '));

// 15. Инспектор и редактор разделяются перетаскиванием.
await page.locator('[data-preset-id="valid-2-for-factorial-sum"]').click();
await page.waitForTimeout(400);
const splitHandle = page.locator('.workspace-resize-handle');
const editorBefore = (await page.locator('.editor-pane').boundingBox()).width;
await splitHandle.focus();
for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
await page.waitForTimeout(250);
const editorAfter = (await page.locator('.editor-pane').boundingBox()).width;
check(
  'Ширину редактора можно менять',
  editorAfter > editorBefore + 20,
  `${Math.round(editorBefore)}px → ${Math.round(editorAfter)}px`,
);

await context.close();
await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} проверок пройдено.`);
process.exit(failed.length ? 1 : 0);
