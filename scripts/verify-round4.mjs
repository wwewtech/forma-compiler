import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(600);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── 1. Меню: у каждого пункта свой хоткей ──
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
const menu = await page.evaluate(() => {
  const popup = document.querySelector('.app-menu-popup');
  return [...popup.querySelectorAll('[role="menuitem"]')].map((el) => ({
    text: el.querySelector('.app-menu-text')?.textContent?.trim(),
    kbd: el.querySelector('kbd')?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
  }));
});
console.log('МЕНЮ:');
menu.forEach((m) => console.log(`  ${(m.text ?? '?').padEnd(26)} ${m.kbd ?? '— НЕТ ХОТКЕЯ'}`));
check('Все пункты меню подписаны', menu.length === 7, `${menu.length} пунктов`);
check('У каждого пункта есть хоткей',
  menu.every((m) => m.kbd && m.kbd.length > 2),
  menu.filter((m) => !m.kbd).map((m) => m.text).join(', ') || 'у всех');
check('Хоткеи не повторяются',
  new Set(menu.map((m) => m.kbd)).size === menu.length);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// ── 2. Хоткеи работают ──
// Ctrl+N — новая программа
await page.keyboard.press('Control+n');
await page.waitForTimeout(600);
const afterNew = await page.locator('.code-editor').inputValue();
check('Ctrl+N создаёт новую программу', afterNew.includes('Ваша программа'), afterNew.split('\n')[3]?.trim());

// Ctrl+R — вернуть пример
await page.keyboard.press('Control+r');
await page.waitForTimeout(600);
const afterReset = await page.locator('.code-editor').inputValue();
check('Ctrl+R возвращает исходный пример', !afterReset.includes('Ваша программа'), afterReset.split('\n')[0]);

// Ctrl+D не должен ломаться от хоткеев (в редакторе дублирует строку)
await page.locator('.code-editor').click();
await page.keyboard.press('Control+Home');
const linesBefore = (await page.locator('.code-editor').inputValue()).split('\n').length;
await page.keyboard.press('Control+d');
await page.waitForTimeout(300);
const linesAfter = (await page.locator('.code-editor').inputValue()).split('\n').length;
check('Ctrl+D в редакторе по-прежнему дублирует строку', linesAfter === linesBefore + 1,
  `${linesBefore} → ${linesAfter}`);

await page.keyboard.press('Control+r');
await page.waitForTimeout(500);

// ── 3. Футер без дубля активного этапа ──
const footer = await page.evaluate(() => {
  const bar = document.querySelector('.ide-statusbar');
  const meta = [...bar.querySelectorAll('.ide-statusbar-meta .ide-statusbar-item')].map((i) => i.textContent.replace(/\s+/g, ' ').trim());
  return {
    meta,
    hasPhase: Boolean(bar.querySelector('.ide-statusbar-phase')),
    fullText: bar.textContent.replace(/\s+/g, ' ').trim(),
  };
});
console.log('\nФУТЕР (метрики справа):', footer.meta.join(' | '));
check('В футере нет дубля активного этапа', !footer.hasPhase, footer.hasPhase ? 'есть ● Лексер' : 'убран');
check('Метрики справа на месте', footer.meta.length >= 3, `${footer.meta.length}`);
check('Лексер больше не дублируется справа',
  !footer.meta.some((m) => m === 'Лексер'), footer.meta.join(' | '));

// ── 4. Дерево как граф: развернуть/свернуть, потом ручное переключение ──
await page.locator('.stage-tab', { hasText: /Синтаксис/ }).click();
await page.waitForTimeout(500);

const treeBefore = await page.evaluate(() => document.querySelectorAll('.graph-node').length);
// Сначала сворачиваем до корня, затем разворачиваем — проверяем рост узлов.
await page.locator('.tree-tools .text-button', { hasText: 'Свернуть' }).click();
await page.waitForTimeout(500);
const collapsedBefore = await page.evaluate(() => document.querySelectorAll('.graph-node').length);
await page.locator('.tree-tools .text-button', { hasText: 'Развернуть' }).click();
await page.waitForTimeout(500);
const treeExpanded = await page.evaluate(() => document.querySelectorAll('.graph-node').length);
check('Кнопка «Развернуть» раскрывает дерево', treeExpanded > collapsedBefore,
  `${collapsedBefore} → ${treeExpanded} узлов`);

// Нажимаем «Свернуть»
await page.locator('.tree-tools .text-button', { hasText: 'Свернуть' }).click();
await page.waitForTimeout(500);
const treeCollapsed = await page.evaluate(() => document.querySelectorAll('.graph-node').length);
check('Кнопка «Свернуть» сворачивает дерево', treeCollapsed < treeExpanded,
  `${treeExpanded} → ${treeCollapsed} узлов`);

// Ручное переключение: разворачиваем из свёрнутого состояния, затем сворачиваем обратно.
const manualExpand = await page.evaluate(() => {
  const node = document.querySelector('.graph-node.has-children');
  if (!node) return null;
  const before = document.querySelectorAll('.graph-node').length;
  node.click();
  return { before };
});
await page.waitForTimeout(500);
const afterExpand = await page.evaluate(() => document.querySelectorAll('.graph-node').length);
check('Ручное разворачивание работает после кнопок',
  manualExpand && afterExpand > manualExpand.before,
  `${manualExpand?.before} → ${afterExpand}`);

// И обратно: сворачиваем развёрнутый узел.
const manualCollapse = await page.evaluate(() => {
  const node = document.querySelector('.graph-node.has-children');
  if (!node) return null;
  const before = document.querySelectorAll('.graph-node').length;
  node.click();
  return { before };
});
await page.waitForTimeout(500);
const afterCollapse = await page.evaluate(() => document.querySelectorAll('.graph-node').length);
check('Ручное сворачивание тоже работает',
  manualCollapse && afterCollapse < manualCollapse.before,
  `${manualCollapse?.before} → ${afterCollapse}`);

// ── 5. Подсветка строки работает после работы с деревом ──
// Перед кликом раскрываем дерево, иначе терминалов на экране нет.
await page.locator('.tree-tools .text-button', { hasText: 'Развернуть' }).click();
await page.waitForTimeout(500);
await page.locator('.graph-node.is-terminal').first().click();
await page.waitForTimeout(500);
const highlight = await page.evaluate(() => {
  const active = document.querySelector('.line-highlights .is-active');
  const gutter = document.querySelector('.line-number-gutter .is-active');
  const lines = [...document.querySelectorAll('.line-highlights > div')];
  return {
    hasHighlight: Boolean(active),
    lineIndex: active ? lines.indexOf(active) + 1 : -1,
    hasGutter: Boolean(gutter),
  };
});
check('Клик по терминалу подсвечивает строку', highlight.hasHighlight, `строка ${highlight.lineIndex}`);
check('Номер строки тоже подсвечен', highlight.hasGutter);

// ── 6. Таблица «Вывод» прокручивается ──
await page.locator('.segmented-tabs button', { hasText: /Вывод/ }).click();
await page.waitForTimeout(500);
const derivation = await page.evaluate(() => {
  const scroll = document.querySelector('.stage-view .table-scroll');
  if (!scroll) return null;
  const before = scroll.scrollTop;
  // Прокручиваем программно и ждём кадр, чтобы измерение успело примениться.
  scroll.scrollTop = 200;
  return {
    rows: document.querySelectorAll('.stage-view .data-table tbody tr').length,
    scrollHeight: scroll.scrollHeight,
    clientHeight: scroll.clientHeight,
    canScroll: scroll.scrollHeight > scroll.clientHeight,
    scrolledTo: scroll.scrollTop,
    before,
  };
});
console.log('\nТАБЛИЦА ВЫВОДА:', JSON.stringify(derivation));
check('Таблица «Вывод» содержит много строк', derivation && derivation.rows > 20, `${derivation?.rows} строк`);
check('Таблица «Вывод» прокручивается',
  derivation && derivation.canScroll && derivation.scrolledTo > 0,
  `${derivation?.clientHeight}px окно / ${derivation?.scrollHeight}px содержимое, scrollTop=${derivation?.scrolledTo}`);
check('Таблица «Вывод» прокручивается',
  derivation && derivation.canScroll && derivation.scrolledTo > 0,
  `${derivation?.clientHeight}px окно / ${derivation?.scrollHeight}px содержимое, scrollTop=${derivation?.scrolledTo}`);

check('Нет ошибок JavaScript', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(52)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) failed.forEach((r) => console.log(' -', r.name));
process.exit(failed.length ? 1 : 0);
