import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173/';
const browser = await chromium.launch();
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForSelector('.editor-pane');

// 1. Ввод и консоль отделяются от кода.
const deckHandle = page.locator('.editor-pane .split-pane-handle');
check('Панель «Ввод / результат» имеет подвижную границу', await deckHandle.count() === 1);
const deckBefore = await page.locator('.editor-pane .split-pane-side.is-fixed').boundingBox();
await deckHandle.focus();
for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp');
await page.waitForTimeout(200);
const deckAfter = await page.locator('.editor-pane .split-pane-side.is-fixed').boundingBox();
check('Высота панели «Ввод / результат» меняется', deckAfter.height > deckBefore.height + 10,
  `${Math.round(deckBefore.height)}px → ${Math.round(deckAfter.height)}px`);

// 2. У вкладок этапов нет полосы прокрутки.
const stageBar = await page.evaluate(() => {
  const el = document.querySelector('.stage-bar');
  const style = getComputedStyle(el);
  return {
    scrollbarWidth: style.scrollbarWidth,
    overflowX: style.overflowX,
    overflowY: style.overflowY,
    visible: el.scrollHeight - el.clientHeight,
    hasBar: el.offsetHeight - el.clientHeight > 0,
  };
});
check('У вкладок этапов нет вертикальной полосы прокрутки',
  stageBar.overflowY === 'hidden' || stageBar.visible <= 0,
  JSON.stringify(stageBar));
check('Прокрутка вкладок скрыта стилем', stageBar.scrollbarWidth === 'none', stageBar.scrollbarWidth);

// 3. Столбцы таблицы лексера растягиваются.
// При первом открытии показывается пустое состояние: таблиц нет, пока не запустили.
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(900);
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(400);
const resizers = await page.locator('.data-table thead .col-resizer').count();
check('У столбцов таблицы есть маркеры изменения ширины', resizers >= 4, `${resizers} шт.`);

const colBefore = await page.evaluate(() => {
  const ths = [...document.querySelectorAll('.data-table thead th')];
  return ths.map((th) => Math.round(th.getBoundingClientRect().width));
});
const pairResizer = page.locator('.data-table thead th', { hasText: 'Пара' }).locator('.col-resizer');
const box = await pairResizer.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(300);
const colAfter = await page.evaluate(() => {
  const ths = [...document.querySelectorAll('.data-table thead th')];
  return ths.map((th) => Math.round(th.getBoundingClientRect().width));
});
const pairIndex = 2;
check('Столбец «Пара» можно растянуть',
  colAfter[pairIndex] > colBefore[pairIndex] + 40,
  `${colBefore[pairIndex]}px → ${colAfter[pairIndex]}px`);

// 4. В столбце «Пара» нет переноса строки.
const pairWrapping = await page.evaluate(() => {
  const cell = document.querySelector('.data-table tbody tr td:nth-child(3)');
  if (!cell) return null;
  const style = getComputedStyle(cell);
  const range = document.createRange();
  range.selectNodeContents(cell);
  const rects = range.getClientRects().length;
  return { whiteSpace: style.whiteSpace, lines: rects, text: cell.textContent };
});
check('Значения в «Паре» не переносятся на две строки',
  pairWrapping && pairWrapping.whiteSpace === 'nowrap' && pairWrapping.lines === 1,
  JSON.stringify(pairWrapping));

// 5. Поиск в сайдбаре ровный.
const searchBox = await page.evaluate(() => {
  const wrap = document.querySelector('.rail-search');
  const input = wrap.querySelector('input');
  const icon = wrap.querySelector('.rail-search-icon');
  const wr = wrap.getBoundingClientRect();
  const ir = input.getBoundingClientRect();
  const icr = icon.getBoundingClientRect();
  return {
    wrapHeight: Math.round(wr.height),
    inputHeight: Math.round(ir.height),
    inputBorder: getComputedStyle(input).borderWidth,
    iconTop: Math.round(icr.top - wr.top),
    iconBottom: Math.round(wr.bottom - icr.bottom),
    inputVisible: ir.width > 40,
  };
});
check('Поле поиска без двойной рамки', searchBox.inputBorder === '0px', searchBox.inputBorder);
check('Иконка поиска выровнена по центру',
  Math.abs(searchBox.iconTop - searchBox.iconBottom) <= 2,
  `top ${searchBox.iconTop} / bottom ${searchBox.iconBottom}`);
check('Поле поиска занимает доступную ширину', searchBox.inputVisible);

// 6. Ширина сайдбара меняется.
const rail = page.locator('.desktop-rail');
const railBefore = await rail.boundingBox();
const railHandle = page.locator('.rail-resizer');
const rb = await railHandle.boundingBox();
await page.mouse.move(rb.x + rb.width / 2, rb.y + 300);
await page.mouse.down();
await page.mouse.move(rb.x + rb.width / 2 + 70, rb.y + 300, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(300);
const railAfter = await rail.boundingBox();
check('Ширину боковой панели можно менять',
  railAfter.width > railBefore.width + 40,
  `${Math.round(railBefore.width)}px → ${Math.round(railAfter.width)}px`);

// 7. Меню: иконка и отсутствие дублей.
const menuButton = page.locator('.app-header').getByRole('button', { name: 'Меню' });
check('Кнопка меню подписана как «Меню»', await menuButton.count() === 1);
await menuButton.click();
await page.waitForTimeout(300);
check('В меню нет переключателя темы (он живёт в настройках)',
  (await page.locator('.app-menu-theme').count()) === 0);
check('В меню один пункт настроек',
  (await page.locator('.app-menu-popup').getByRole('menuitem', { name: /Настройки/ }).count()) === 1);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// 8. Тема переключается в настройках и раскладка не прыгает.
await page.keyboard.press('Control+,');
await page.waitForTimeout(500);
const themeLayout = await page.evaluate(() => {
  const items = [...document.querySelectorAll('.theme-switch button')];
  return items.map((btn) => ({
    labelLeft: Math.round(btn.getBoundingClientRect().left),
    y: Math.round(btn.getBoundingClientRect().top),
    width: Math.round(btn.getBoundingClientRect().width),
    checked: btn.getAttribute('aria-checked'),
  }));
});
check('Пункты темы стоят рядом в одной строке',
  themeLayout.length === 2 && Math.abs(themeLayout[0].y - themeLayout[1].y) < 2,
  JSON.stringify(themeLayout.map((t) => t.y)));
check('Один из вариантов темы отмечен', themeLayout.some((t) => t.checked === 'true'));

await page.locator('.theme-switch button', { hasText: /Тёмная/ }).click();
await page.waitForTimeout(400);
const themeLayoutDark = await page.evaluate(() => {
  const items = [...document.querySelectorAll('.theme-switch button')];
  return items.map((btn) => ({
    width: Math.round(btn.getBoundingClientRect().width),
    y: Math.round(btn.getBoundingClientRect().top),
  }));
});
check('Раскладка переключателя не прыгает при смене темы',
  themeLayoutDark.every((btn, i) => Math.abs(btn.y - themeLayout[i].y) <= 2),
  JSON.stringify(themeLayoutDark.map((b) => b.y)));
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// 9. В сайдбаре осталось только название, без логотипа.
const logoInRail = await page.locator('.desktop-rail .rail-logo').count();
const nameInRail = await page.locator('.desktop-rail .rail-name').count();
check('В боковой панели название без логотипа', logoInRail === 0 && nameInRail === 1,
  `логотипов ${logoInRail}, названий ${nameInRail}`);

check('Нет ошибок JavaScript', errors.length === 0, errors.slice(0, 2).join(' | '));

await context.close();
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} проверок пройдено.`);
process.exit(failed.length ? 1 : 0);
