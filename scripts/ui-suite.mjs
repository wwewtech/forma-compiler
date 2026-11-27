import { chromium } from 'playwright';

/**
 * Полный UI-набор: около сотни проверок интерфейса.
 * Каждая проверка — одна строка PASS/FAIL с пояснением.
 */

const BASE = 'http://127.0.0.1:4173/';
const results = [];

function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
const page = await context.newPage();
const jsErrors = [];
page.on('pageerror', (error) => jsErrors.push(String(error)));
page.on('console', (message) => { if (message.type() === 'error') jsErrors.push(message.text()); });

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('.editor-pane');
await page.waitForTimeout(600);

const box = async (selector) => page.locator(selector).first().boundingBox();
const width = async (selector) => Math.round((await box(selector)).width);
const height = async (selector) => Math.round((await box(selector)).height);
const drag = async (selector, dx, dy, offsetY = 0) => {
  const handle = page.locator(selector).first();
  const rect = await handle.boundingBox();
  const x = rect.x + rect.width / 2;
  const y = rect.y + Math.min(rect.height / 2 + offsetY, rect.height - 10);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(250);
};

// ==================== 1. Каркас приложения ====================
console.log('\n== Каркас ==');
check('Приложение отрисовано', (await page.locator('.app-shell').count()) === 1);
check('Шапка на месте', (await page.locator('.app-header').count()) === 1);
check('Боковая панель на месте', (await page.locator('.desktop-rail').count()) === 1);
check('Редактор на месте', (await page.locator('.editor-pane').count()) === 1);
check('Инспектор на месте', (await page.locator('.inspector-pane').count()) === 1);
check('Нет горизонтального переполнения',
  (await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1);

// ==================== 2. Шапка ====================
console.log('\n== Шапка ==');
check('В шапке нет логотипа', (await page.locator('.app-header .app-logo').count()) === 0);
check('В шапке нет слова «Форма»', !(await page.locator('.app-header').innerText()).includes('Форма'));
check('Кнопка панели есть', (await page.locator('.app-header').getByRole('button', { name: /боковую панель/ }).count()) === 1);
check('Кнопка запуска есть', (await page.locator('.app-header').getByRole('button', { name: /Запустить/ }).count()) === 1);
check('Кнопка меню есть', (await page.locator('.app-header').getByRole('button', { name: 'Меню' }).count()) === 1);
check('Кнопка сохранения есть', (await page.locator('.app-header').getByRole('button', { name: 'Сохранить' }).count()) === 1);
check('Кнопка сброса есть', (await page.locator('.app-header').getByRole('button', { name: /Вернуть исходный/ }).count()) === 1);

// ==================== 3. Боковая панель ====================
console.log('\n== Боковая панель ==');
check('В сайдбаре только название без логотипа', (await page.locator('.desktop-rail .rail-logo').count()) === 0 && (await page.locator('.desktop-rail .rail-name').count()) === 1);
check('Название «Форма» в сайдбаре', (await page.locator('.rail-name').innerText()) === 'Форма');
check('Версия убрана', (await page.locator('.rail-version').count()) === 0);
check('Поиск на месте', (await page.locator('.rail-search input').count()) === 1);
check('Разделы библиотеки есть', (await page.locator('.catalog-section-title').count()) === 2);
check('Пунктов библиотеки 35', (await page.locator('.program-item').count()) === 35);

const searchBox = await page.evaluate(() => {
  const wrap = document.querySelector('.rail-search');
  const input = wrap.querySelector('input');
  const icon = wrap.querySelector('.rail-search-icon');
  const wr = wrap.getBoundingClientRect();
  const ir = input.getBoundingClientRect();
  const ic = icon.getBoundingClientRect();
  return {
    inputBorder: getComputedStyle(input).borderWidth,
    iconTop: Math.round(ic.top - wr.top),
    iconBottom: Math.round(wr.bottom - ic.bottom),
    inputWidth: Math.round(ir.width),
  };
});
check('У поиска одна рамка', searchBox.inputBorder === '0px');
check('Иконка поиска по центру', Math.abs(searchBox.iconTop - searchBox.iconBottom) <= 2,
  `${searchBox.iconTop}/${searchBox.iconBottom}`);
check('Поле поиска широкое', searchBox.inputWidth > 100, `${searchBox.inputWidth}px`);

await page.locator('.rail-search input').fill('Евклид');
await page.waitForTimeout(300);
check('Поиск фильтрует', (await page.locator('.program-item').count()) === 1);
await page.locator('.rail-search input').fill('неттакого');
await page.waitForTimeout(300);
check('Пустой результат показан', (await page.locator('.catalog-empty').count()) === 1);
await page.locator('.rail-search input').fill('');
await page.waitForTimeout(300);

// ==================== 4. Разделители ====================
console.log('\n== Разделители ==');
const handles = await page.evaluate(() => {
  return ['.rail-resizer', '.workspace-resize-handle', '.split-pane-handle', '.col-resizer'].map((selector) => {
    const el = document.querySelector(selector);
    if (!el) return { selector, missing: true };
    const r = el.getBoundingClientRect();
    return {
      selector,
      className: String(el.className),
      role: el.getAttribute('role'),
      orientation: el.getAttribute('aria-orientation'),
      label: el.getAttribute('aria-label'),
      tabIndex: el.tabIndex,
      size: `${Math.round(r.width)}x${Math.round(r.height)}`,
    };
  });
});
const present = handles.filter((h) => !h.missing);
check('Основные разделители панелей есть', present.length >= 3, present.map((h) => h.selector).join(', '));
check('У всех роль separator', present.every((h) => h.role === 'separator'));
check('У всех есть подпись', present.every((h) => h.label && h.label.length > 3));
check('У всех есть aria-orientation', present.every((h) => ['horizontal', 'vertical'].includes(h.orientation)));
check('Все доступны с клавиатуры', present.every((h) => h.tabIndex === 0));
check('Зона захвата не меньше 10px',
  present.every((h) => Math.min(...h.size.split('x').map(Number)) >= 10),
  present.map((h) => h.size).join(' '));

const railBefore = await width('.desktop-rail');
await drag('.rail-resizer', 70, 0, 300);
const railAfter = await width('.desktop-rail');
check('Сайдбар тянется мышью', railAfter > railBefore + 40, `${railBefore} → ${railAfter}`);

const splitBefore = await width('.editor-pane');
await drag('.workspace-resize-handle', 90, 0, 300);
const splitAfter = await width('.editor-pane');
check('Редактор/инспектор тянутся мышью', splitAfter > splitBefore + 50, `${splitBefore} → ${splitAfter}`);

const deckBefore = await height('.editor-pane .split-pane-side.is-fixed');
await drag('.editor-pane .split-pane-handle', 0, -50);
const deckAfter = await height('.editor-pane .split-pane-side.is-fixed');
check('Панель вывода тянется мышью', deckAfter > deckBefore + 30, `${deckBefore} → ${deckAfter}`);

// Клавиатура.
await page.locator('.rail-resizer').focus();
const kbBefore = await width('.desktop-rail');
await page.keyboard.press('ArrowRight');
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(200);
const kbAfter = await width('.desktop-rail');
check('Разделитель работает с клавиатуры', kbAfter > kbBefore, `${kbBefore} → ${kbAfter}`);

// ==================== 5. Этапы ====================
console.log('\n== Этапы ==');
const stageNames = await page.locator('.stage-tab').allInnerTexts();
check('Пять этапов', stageNames.length === 5, stageNames.map((s) => s.replace(/\s+/g, ' ')).join(', '));
const stageBar = await page.evaluate(() => {
  const el = document.querySelector('.stage-bar');
  const s = getComputedStyle(el);
  return {
    overflowY: s.overflowY,
    scrollbarWidth: s.scrollbarWidth,
    verticalOverflow: el.scrollHeight - el.clientHeight,
  };
});
check('У вкладок нет вертикальной прокрутки', stageBar.overflowY === 'hidden' || stageBar.verticalOverflow <= 0,
  JSON.stringify(stageBar));
check('Полоса прокрутки вкладок скрыта', stageBar.scrollbarWidth === 'none');

for (const name of ['Лексер', 'Синтаксис', 'Семантика', 'ПОЛИЗ', 'Выполнение']) {
  await page.locator('.stage-tab', { hasText: new RegExp(name) }).click();
  await page.waitForTimeout(250);
  const content = (await page.locator('.stage-view').innerText()).trim();
  check(`Этап «${name}» показывает содержимое`, content.length > 20, `${content.length} символов`);
}

// ==================== 6. Таблица лексера ====================
console.log('\n== Таблица лексера ==');
// Пустое состояние при первом открытии: таблиц нет, пока не запустили программу.
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(900);
// Сбрасываем ширины панелей к исходным, чтобы мерить таблицу в обычном окне.
await page.evaluate(() => {
  for (const handle of document.querySelectorAll('.rail-resizer, .workspace-resize-handle')) {
    handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  }
});
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(600);

const table = await page.evaluate(() => {
  const el = document.querySelector('.data-table');
  const scroll = el.closest('.table-scroll');
  const ths = [...el.querySelectorAll('thead th')];
  const firstRow = el.querySelector('tbody tr');
  const tds = firstRow ? [...firstRow.querySelectorAll('td')] : [];
  return {
    scrollWidth: scroll.scrollWidth,
    clientWidth: scroll.clientWidth,
    headerCount: ths.length,
    headers: ths.map((th) => th.textContent.trim()),
    headerRight: ths.map((th) => Math.round(th.getBoundingClientRect().right)),
    cellLeft: tds.map((td) => Math.round(td.getBoundingClientRect().left)),
    cellRight: tds.map((td) => Math.round(td.getBoundingClientRect().right)),
    layout: getComputedStyle(el).tableLayout,
  };
});
check('Шесть столбцов данных', table.headerCount === 6, `${table.headerCount}`);
check('Таблица без горизонтального скролла', table.scrollWidth <= table.clientWidth + 1,
  `${table.scrollWidth} vs ${table.clientWidth}`);
check('Заголовки совпадают с ячейками', table.cellLeft.length === table.headerCount,
  `${table.cellLeft.length} ячеек / ${table.headerCount} заголовков`);

let overlaps = 0;
for (let i = 0; i < table.cellRight.length - 1; i++) {
  if (table.cellRight[i] > table.cellLeft[i + 1] + 1) overlaps++;
}
check('Ячейки не наезжают друг на друга', overlaps === 0, `${overlaps} наездов`);

const pairCell = await page.evaluate(() => {
  const cell = document.querySelector('.data-table tbody tr td:nth-child(3)');
  if (!cell) return null;
  const range = document.createRange();
  range.selectNodeContents(cell);
  return {
    whiteSpace: getComputedStyle(cell).whiteSpace,
    lines: range.getClientRects().length,
    text: cell.textContent.trim(),
  };
});
check('«Пара» без переноса строк', pairCell && pairCell.whiteSpace === 'nowrap' && pairCell.lines === 1,
  JSON.stringify(pairCell));

const resizers = await page.locator('.data-table thead .col-resizer').count();
check('Маркеры ширины у всех столбцов', resizers === 6, `${resizers} шт.`);

const colNumberBefore = await width('.data-table thead th:nth-child(3)');
await drag('.data-table thead th:nth-child(3) .col-resizer', 70, 0);
const colNumberAfter = await width('.data-table thead th:nth-child(3)');
check('Столбец тянется', colNumberAfter > colNumberBefore + 40, `${colNumberBefore} → ${colNumberAfter}`);

// После растягивания ячейки не должны наезжать.
const afterResize = await page.evaluate(() => {
  const tds = [...document.querySelectorAll('.data-table tbody tr:first-child td')];
  const rects = tds.map((td) => td.getBoundingClientRect());
  let bad = 0;
  for (let i = 0; i < rects.length - 1; i++) if (rects[i].right > rects[i + 1].left + 1) bad++;
  return bad;
});
check('После растягивания наездов нет', afterResize === 0, `${afterResize}`);

// Крайние столбцы привязаны к краям.
const edges = await page.evaluate(() => {
  const table = document.querySelector('.data-table');
  const firstCell = table.querySelector('tbody td');
  const firstTh = table.querySelector('thead th');
  const lastCell = table.querySelector('tbody td.col-right') ?? [...table.querySelectorAll('tbody td')].pop();
  const lastTh = [...table.querySelectorAll('thead th')].filter((th) => !th.classList.contains('col-filler')).pop();
  const tableRect = table.getBoundingClientRect();
  return {
    firstCellPadding: parseInt(getComputedStyle(firstCell).paddingLeft, 10),
    firstThPadding: parseInt(getComputedStyle(firstTh.querySelector('.th-label') ?? firstTh).paddingLeft, 10),
    lastAlign: getComputedStyle(lastCell).textAlign,
    lastCellRight: Math.round(lastCell.getBoundingClientRect().right),
    lastThRight: Math.round(lastTh.getBoundingClientRect().right),
    tableLeft: Math.round(tableRect.left),
    firstCellLeft: Math.round(firstCell.getBoundingClientRect().left),
  };
});
check('«№» прижат к левому краю', edges.firstCellPadding >= 10 && edges.firstCellLeft === edges.tableLeft,
  `padding ${edges.firstCellPadding}, left ${edges.firstCellLeft} / ${edges.tableLeft}`);
check('Последний столбец выровнен вправо', edges.lastAlign === 'right', edges.lastAlign);
check('Последняя ячейка совпадает с заголовком', Math.abs(edges.lastCellRight - edges.lastThRight) <= 1,
  `${edges.lastCellRight} / ${edges.lastThRight}`);

// Переключение фильтров.
await page.locator('.chip-row button', { hasText: 'TW' }).click();
await page.waitForTimeout(300);
const twOnly = await page.evaluate(() =>
  [...document.querySelectorAll('.data-table tbody tr td:nth-child(4)')].every((td) => td.textContent.trim() === 'TW'));
check('Фильтр TW оставляет только TW', twOnly);
await page.locator('.chip-row button', { hasText: 'Все' }).click();
await page.waitForTimeout(300);

// ==================== 7. Редактор ====================
console.log('\n== Редактор ==');
check('Редактор на месте', (await page.locator('.code-editor').count()) === 1);
check('Нумерация строк включена', (await page.locator('.line-number-gutter > div').count()) > 10);
check('Подсветка активной строки есть', (await page.locator('.line-highlights .is-active').count()) === 1);
check('Номер активной строки выделен', (await page.locator('.line-number-gutter .is-active').count()) === 1);

const codeStyle = await page.evaluate(() => {
  const gutter = document.querySelector('.line-number-gutter > div');
  const keyword = document.querySelector('.syntax-keyword');
  const comment = document.querySelector('.syntax-comment');
  return {
    gutterFont: getComputedStyle(gutter).fontFamily.split(',')[0],
    gutterSize: getComputedStyle(gutter).fontSize,
    keywordColor: keyword ? getComputedStyle(keyword).color : null,
    commentColor: comment ? getComputedStyle(comment).color : null,
  };
});
check('Номера строк моноширинные', codeStyle.gutterFont.includes('JetBrains'), codeStyle.gutterFont);
check('Размер номеров совпадает с кодом', codeStyle.gutterSize === '14px', codeStyle.gutterSize);
check('Ключевые слова цветные', codeStyle.keywordColor && !/rgb\(1[0-9]{2}, 1[0-9]{2}, 1[0-9]{2}\)/.test(codeStyle.keywordColor),
  codeStyle.keywordColor);
check('Комментарии приглушены', Boolean(codeStyle.commentColor), codeStyle.commentColor);

check('Миникарта есть', (await page.locator('.editor-minimap').count()) === 1);
check('В миникарте есть строки', (await page.locator('.minimap-line').count()) > 5);

const caretBefore = await page.locator('.editor-caret-readout').innerText();
check('Позиция каретки показана', /Строка \d+/.test(caretBefore), caretBefore);

// Ctrl+D дублирует строку.
await page.locator('.code-editor').click();
await page.keyboard.press('Control+Home');
const linesBefore = (await page.locator('.code-editor').inputValue()).split('\n').length;
await page.keyboard.press('Control+d');
await page.waitForTimeout(250);
const linesAfter = (await page.locator('.code-editor').inputValue()).split('\n').length;
check('Ctrl+D дублирует строку', linesAfter === linesBefore + 1, `${linesBefore} → ${linesAfter}`);

// Отступ блоком.
await page.locator('.code-editor').fill('program var\n  dim a int\nbegin\n  a as 1;\n  write(a)\nend.');
await page.waitForTimeout(200);
await page.locator('.code-editor').evaluate((el) => el.setSelectionRange(13, 45));
await page.keyboard.press('Tab');
await page.waitForTimeout(250);
check('Tab делает отступ блоку',
  (await page.locator('.code-editor').inputValue()).includes('    dim a int'));

// ==================== 8. Ввод и консоль ====================
console.log('\n== Ввод и консоль ==');
check('Панель ввода есть', (await page.locator('#read-inputs').count()) === 1);
check('Вкладка «Вывод»', (await page.locator('.console-tabs button', { hasText: 'Вывод' }).count()) === 1);
check('Вкладка «Ошибки»', (await page.locator('.console-tabs button', { hasText: 'Ошибки' }).count()) === 1);

await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
await page.waitForTimeout(500);
await page.locator('.app-header').getByRole('button', { name: /Запустить/ }).click();
await page.waitForTimeout(500);
const output = await page.locator('.output-row').allInnerTexts();
check('Программа выполняется и печатает', output.length > 0, output.join(' '));
check('НОД(48,18) = 6', output.some((line) => line.includes('6')), output.join(' '));

await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
await page.waitForTimeout(600);
check('Ошибки показаны', (await page.locator('.problem-row').count()) > 0,
  `${await page.locator('.problem-row').count()} шт.`);
const activeStage = await page.locator('.stage-tab.is-active').innerText();
check('Открылся сломанный этап', /Семантика/.test(activeStage), activeStage);

await page.locator('.problem-row').first().click();
await page.waitForTimeout(300);
const caret = await page.evaluate(() => {
  const el = document.querySelector('.code-editor');
  return { focused: document.activeElement === el, offset: el.selectionStart };
});
check('Клик по ошибке ставит курсор', caret.focused && caret.offset > 0, `позиция ${caret.offset}`);

// ==================== 9. Меню ====================
console.log('\n== Меню ==');
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
check('Меню открывается', (await page.locator('.app-menu-popup').count()) === 1);
const menuCount = await page.locator('.app-menu-popup button').count();
check('В меню семь пунктов', menuCount === 7, String(menuCount));
check('Тема не дублируется в меню',
  (await page.locator('.app-menu-theme').count()) === 0);
check('Настройки открываются из меню',
  (await page.locator('.app-menu-popup').getByRole('menuitem', { name: /Настройки/ }).count()) === 1);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// Тема переключается в окне настроек — единственном месте, где она живёт.
await page.keyboard.press('Control+,');
await page.waitForTimeout(500);
const themeLayout = await page.evaluate(() => {
  const items = [...document.querySelectorAll('.theme-switch button')];
  return items.map((btn) => ({
    labelLeft: Math.round(btn.getBoundingClientRect().left),
    checked: btn.getAttribute('aria-checked'),
  }));
});
check('Тема в настройках: два варианта', themeLayout.length === 2, String(themeLayout.length));
check('Один из вариантов отмечен', themeLayout.some((t) => t.checked === 'true'));

await page.locator('.theme-switch button', { hasText: /Тёмная/ }).click();
await page.waitForTimeout(400);
const darkState = await page.evaluate(() => ({
  dark: document.documentElement.classList.contains('dark'),
  scheme: document.documentElement.style.colorScheme,
  bodyBg: getComputedStyle(document.body).backgroundColor,
}));
check('Тёмная тема включается', darkState.dark && darkState.scheme === 'dark', JSON.stringify(darkState));
check('Фон тёмный', darkState.bodyBg === 'rgb(17, 17, 17)', darkState.bodyBg);

await page.locator('.theme-switch button', { hasText: /Светлая/ }).click();
await page.waitForTimeout(300);
check('Светлая тема возвращается', (await page.evaluate(() => document.documentElement.classList.contains('dark'))) === false);

await page.keyboard.press('Escape');
await page.waitForTimeout(300);
check('Окно настроек закрывается по Escape', (await page.locator('dialog.app-dialog[open]').count()) === 0);

// ==================== 10. Доступность ====================
console.log('\n== Доступность ==');
const a11y = await page.evaluate(() => {
  const buttons = [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
  const unlabeled = buttons.filter((b) => !(b.textContent ?? '').trim() && !b.getAttribute('aria-label'));
  const inputs = [...document.querySelectorAll('input')].filter((i) => i.offsetParent !== null && i.type !== 'file');
  const unlabeledInputs = inputs.filter((i) => !i.getAttribute('aria-label') && !i.id && !i.closest('label'));
  const images = [...document.querySelectorAll('img')];
  const missingAlt = images.filter((i) => !i.alt && !i.getAttribute('aria-hidden'));
  return {
    unlabeled: unlabeled.length,
    unlabeledInputs: unlabeledInputs.length,
    missingAlt: missingAlt.length,
    smallTargets: buttons
      .map((b) => ({ r: b.getBoundingClientRect(), cls: String(b.className).slice(0, 40), aria: b.getAttribute('aria-label') }))
      .filter((x) => x.r.height > 0 && x.r.width > 0 && (x.r.height < 22 || x.r.width < 18))
      .map((x) => `${x.cls}|${x.aria}|${Math.round(x.r.width)}x${Math.round(x.r.height)}`),
  };
});
check('Все кнопки подписаны', a11y.unlabeled === 0, `${a11y.unlabeled} без подписи`);
check('Все поля подписаны', a11y.unlabeledInputs === 0);
check('У изображений есть alt', a11y.missingAlt === 0);
check('Нет слишком мелких целей', a11y.smallTargets.length === 0, a11y.smallTargets.join(', '));

const focusRing = await page.evaluate(() => {
  const button = document.querySelector('.app-header button');
  button.focus();
  const style = getComputedStyle(button);
  return { outlineWidth: style.outlineWidth, outlineStyle: style.outlineStyle };
});
check('Есть видимый фокус', focusRing.outlineStyle !== 'none' || focusRing.outlineWidth !== '0px',
  JSON.stringify(focusRing));

// ==================== 11. Устойчивость ====================
console.log('\n== Устойчивость ==');
check('Нет ошибок JavaScript', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '));

await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
check('После перезагрузки приложение работает', (await page.locator('.editor-pane').count()) === 1);

// ==================== 12. Живое «тыканье» ====================
console.log('\n== Живые действия ==');

// Переключение программ мышью.
await page.locator('[data-preset-id="valid-5-logic-classifier"]').click();
await page.waitForTimeout(500);
const switched = await page.locator('.app-document-title').innerText();
check('Программа переключается кликом', /Логические/.test(switched), switched);

// Ввод данных и запуск по Enter.
// Программа классификатора печатает три значения; меняем данные так, чтобы
// результат заведомо отличался от исходного, и проверяем именно пересчёт.
const baseline = await page.locator('.output-row').allInnerTexts();
await page.locator('#read-inputs').fill('5 10 20');
await page.locator('#read-inputs').press('Enter');
await page.waitForTimeout(700);
const classifier = await page.locator('.output-row').allInnerTexts();
check('Enter в поле ввода запускает программу',
  classifier.length > 0 && classifier.join() !== baseline.join(),
  `${baseline.join(' ')} → ${classifier.join(' ')}`);
check('Классификатор даёт три значения', classifier.length === 3, `${classifier.length}`);
check('Число вне диапазона даёт 0', classifier[2] === '0', classifier.join(' '));

// Граница отрезка.
await page.locator('#read-inputs').fill('10 10 20');
await page.locator('#read-inputs').press('Enter');
await page.waitForTimeout(700);
const onBorder = await page.locator('.output-row').allInnerTexts();
check('Граница отрезка даёт код 2', onBorder[2] === '2', onBorder.join(' '));

// Запуск через Ctrl+Enter из редактора.
await page.locator('#read-inputs').fill('15 10 20');
await page.locator('.code-editor').click();
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(700);
const viaKeyboard = await page.locator('.output-row').allInnerTexts();
check('Ctrl+Enter запускает из редактора', viaKeyboard[2] === '1', viaKeyboard.join(' '));

// Копирование вывода.
const copyButton = page.locator('.console-tail button[aria-label="Копировать вывод"]');
check('Кнопка копирования активна после запуска', !(await copyButton.isDisabled()));

// Открытие настроек из меню.
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(200);
await page.getByRole('menuitem', { name: /Настройки/ }).click();
await page.waitForTimeout(400);
check('Настройки открываются из меню', (await page.locator('dialog.app-dialog[open]').count()) === 1);
// Ползунок живёт в разделе «Редактор» — сначала переключаемся туда.
await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
await page.waitForTimeout(300);
await page.locator('.settings-dialog input[type="range"]').fill('18');
await page.waitForTimeout(250);
const fontSize = await page.locator('.code-editor').evaluate((el) => getComputedStyle(el).fontSize);
check('Размер шрифта меняется', fontSize === '18px', fontSize);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// Горячие клавиши открываются по F1 в том же окне настроек.
await page.keyboard.press('F1');
await page.waitForTimeout(600);
const f1Dialog = await page.locator('dialog.app-dialog[open]').count();
await page.locator('.settings-nav-item', { hasText: 'Клавиши' }).click();
await page.waitForTimeout(300);
const hasShortcuts = await page.locator('.shortcut-line').count();
check('F1 открывает горячие клавиши', f1Dialog >= 1 && hasShortcuts >= 6, `${hasShortcuts} штук`);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// Переключение тумблера в настройках.
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(200);
await page.getByRole('menuitem', { name: /Настройки/ }).click();
await page.waitForTimeout(400);
const gutterBefore = await page.locator('.line-number-gutter').count();
// Тумблер нумерации находится в разделе «Редактор».
await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
await page.waitForTimeout(300);
const gutterToggle = page.locator('.switch-control[aria-label="Номера строк"]');
await gutterToggle.click();
await page.waitForTimeout(350);
const gutterAfter = await page.locator('.line-number-gutter').count();
check('Номера строк отключаются', gutterBefore === 1 && gutterAfter === 0, `${gutterBefore} → ${gutterAfter}`);
await gutterToggle.click();
await page.waitForTimeout(350);
check('Номера строк возвращаются', (await page.locator('.line-number-gutter').count()) === 1);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// Свёрнутая панель и возврат.
await page.locator('.app-header').getByRole('button', { name: /Скрыть боковую панель/ }).click();
await page.waitForTimeout(400);
check('Панель скрывается', (await page.locator('.desktop-rail').count()) === 0);
await page.locator('.app-header').getByRole('button', { name: /Показать боковую панель/ }).click();
await page.waitForTimeout(400);
check('Панель возвращается', (await page.locator('.desktop-rail').count()) === 1);

// Таблица: двойной клик сбрасывает ширину столбца.
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(400);
const colHandle = page.locator('.data-table thead th:nth-child(2) .col-resizer');
const hb = await colHandle.boundingBox();
await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
await page.mouse.down();
await page.mouse.move(hb.x + hb.width / 2 + 60, hb.y + hb.height / 2, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(250);
const widened = await width('.data-table thead th:nth-child(2)');
await colHandle.dblclick();
await page.waitForTimeout(300);
const reset = await width('.data-table thead th:nth-child(2)');
check('Двойной клик сбрасывает ширину столбца', reset < widened, `${widened} → ${reset}`);

// Прокрутка длинной таблицы.
const scrolled = await page.evaluate(() => {
  const scroll = document.querySelector('.table-scroll');
  scroll.scrollTop = 120;
  return scroll.scrollTop;
});
check('Таблица прокручивается', scrolled > 0, `${scrolled}px`);

// Доступность таблицы с клавиатуры.
await page.locator('.data-table tbody tr').first().focus();
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
const focusedLine = await page.locator('.line-highlights .is-active').count();
check('Строка таблицы открывается с клавиатуры', focusedLine === 1);

// ==================== 13. Мобильная версия ====================
console.log('\n== Мобильная версия ==');
const mobile = await browser.newContext({ viewport: { width: 420, height: 900 } });
const mobilePage = await mobile.newPage();
const mobileErrors = [];
mobilePage.on('pageerror', (error) => mobileErrors.push(String(error)));
await mobilePage.goto(BASE, { waitUntil: 'networkidle' });
await mobilePage.waitForSelector('.editor-pane');
await mobilePage.waitForTimeout(500);
check('Мобильная вёрстка грузится', (await mobilePage.locator('.editor-pane').count()) === 1);
check('Нет горизонтального переполнения на мобильном',
  (await mobilePage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1);
await mobilePage.getByRole('button', { name: /боковую панель/ }).click();
await mobilePage.waitForTimeout(500);
check('На мобильном панель открывается шторкой', (await mobilePage.locator('[data-slot="sheet-content"]').isVisible()));
await mobilePage.locator('[data-slot="sheet-content"] [data-preset-id]').first().click();
await mobilePage.waitForTimeout(600);
check('Выбор программы работает на мобильном',
  (await mobilePage.locator('.editor-pane').count()) === 1);
check('Нет ошибок на мобильном', mobileErrors.length === 0, mobileErrors.slice(0, 2).join(' | '));
await mobile.close();

await context.close();
await browser.close();

const failed = results.filter((result) => !result.ok);
console.log(`\n${'='.repeat(52)}`);
console.log(`ПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНЕ ПРОЙДЕНО:');
  failed.forEach((result) => console.log(` - ${result.name}${result.detail ? ` (${result.detail})` : ''}`));
}
process.exit(failed.length ? 1 : 0);
