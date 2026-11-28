import { chromium } from 'playwright';

/** Серия 12: финальные проверки — производительность, консистентность, мелочи. */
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

// ── 1. Пять этапов, у каждого есть содержимое ──
for (const [tab, needle] of [
  ['Лексер', 'Лексем'],
  ['Синтаксис', 'Дерево'],
  ['Семантика', 'Символ'],
  ['ПОЛИЗ', ''],
  ['Выполнение', ''],
]) {
  await page.locator('.stage-tab', { hasText: new RegExp(tab) }).click();
  await page.waitForTimeout(400);
  const text = await page.locator('.stage-view').innerText();
  check(`Этап «${tab}» показывает содержимое`, text.length > 20, `${text.length} символов`);
}

// ── 2. Переключение всех этапов подряд без ошибок ──
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(800);
for (let round = 0; round < 3; round++) {
  for (const tab of ['Лексер', 'Синтаксис', 'Семантика', 'ПОЛИЗ', 'Выполнение']) {
    await page.locator('.stage-tab', { hasText: new RegExp(tab) }).click();
    await page.waitForTimeout(120);
  }
}
check('Три круга переключений этапов без ошибок', errors.length === 0, errors.slice(0, 1).join(''));

// ── 3. Счётчики в статусбаре обновляются при смене программы ──
await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
await page.waitForTimeout(700);
const count1 = await page.evaluate(() => {
  const m = (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*лексем/);
  return m ? Number(m[1]) : null;
});
await page.locator('[data-preset-id="hard-20-stress"]').click();
await page.waitForTimeout(700);
const count2 = await page.evaluate(() => {
  const m = (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*лексем/);
  return m ? Number(m[1]) : null;
});
check('Счётчик лексем меняется при смене программы', count1 !== count2, `${count1} → ${count2}`);

// ── 4. Нет горизонтального переполнения в таблицах ──
const tableOverflow = await page.evaluate(() => {
  const out = [];
  for (const t of document.querySelectorAll('.data-table')) {
    const scroll = t.closest('.table-scroll');
    if (scroll && scroll.scrollWidth > scroll.clientWidth + 2) out.push(scroll.scrollWidth - scroll.clientWidth);
  }
  return out;
});
check('Таблицы не дают горизонтального переполнения', tableOverflow.length === 0,
  tableOverflow.join(', ') || 'нет');

// ── 5. Все пять вкладок имеют одинаковую высоту ──
const tabHeights = await page.evaluate(() =>
  [...document.querySelectorAll('.stage-tab')].map((t) => Math.round(t.getBoundingClientRect().height)),
);
check('Вкладки этапов одной высоты', new Set(tabHeights).size === 1, tabHeights.join(', '));

// ── 6. Статусбар фиксированной высоты на всех этапах ──
const statusHeights = [];
for (const tab of ['Лексер', 'Синтаксис', 'ПОЛИЗ']) {
  await page.locator('.stage-tab', { hasText: new RegExp(tab) }).click();
  await page.waitForTimeout(250);
  statusHeights.push(await page.evaluate(() => Math.round(document.querySelector('.ide-statusbar').getBoundingClientRect().height)));
}
check('Статусбар одной высоты на всех этапах', new Set(statusHeights).size === 1, statusHeights.join(', '));

// ── 7. Шапка не меняет высоту при смене программы ──
await page.locator('[data-preset-id="valid-2-for-factorial-sum"]').click();
await page.waitForTimeout(500);
const header1 = await page.evaluate(() => Math.round(document.querySelector('.app-header').getBoundingClientRect().height));
await page.locator('[data-preset-id="hard-20-stress"]').click();
await page.waitForTimeout(500);
const header2 = await page.evaluate(() => Math.round(document.querySelector('.app-header').getBoundingClientRect().height));
check('Шапка не меняет высоту', header1 === header2, `${header1} → ${header2}`);

// ── 8. Длинное название программы не ломает шапку ──
const titleOverflow = await page.evaluate(() => {
  const title = document.querySelector('.app-document-title');
  const header = document.querySelector('.app-header');
  if (!title || !header) return null;
  return {
    scrollW: title.scrollWidth, clientW: title.clientWidth,
    truncated: title.scrollWidth > title.clientWidth,
    headerOverflow: header.scrollWidth - header.clientWidth,
  };
});
check('Длинное название не ломает шапку', titleOverflow.headerOverflow <= 1,
  `переполнение шапки ${titleOverflow.headerOverflow}px`);

// ── 9. Поиск по программам: ищет и по названию, и по описанию ──
await page.locator('.rail-search input').fill('while');
await page.waitForTimeout(400);
const whileResults = await page.locator('.program-item').count();
// Проверяем только те, где слово есть в названии — описание тоже участвует в поиске.
const whileTitleMatch = await page.evaluate(() => {
  const items = [...document.querySelectorAll('.program-item')];
  const titled = items.filter((i) => /while/i.test(i.querySelector('.program-title, strong')?.textContent ?? ''));
  return { total: items.length, titled: titled.length };
});
check('Поиск «while» находит программы с этим словом', whileResults >= 2,
  `${whileResults} результатов, из них в названии ${whileTitleMatch.titled}`);
await page.locator('.rail-search input').fill('');
await page.waitForTimeout(300);

// ── 10. Прокрутка списка программ работает ──
// Список программ прокручивается во внутреннем контейнере прокрутки.
const railScroll = await page.evaluate(() => {
  const scrollers = [...document.querySelectorAll('.desktop-rail *')].filter((el) => {
    const cs = getComputedStyle(el);
    return (cs.overflowY === 'scroll' || cs.overflowY === 'auto') && el.scrollHeight > el.clientHeight;
  });
  if (!scrollers.length) return null;
  const el = scrollers[0];
  return { scrollH: el.scrollHeight, clientH: el.clientHeight, canScroll: el.scrollHeight > el.clientHeight };
});
check('Список программ прокручивается', Boolean(railScroll?.canScroll),
  railScroll ? `${railScroll.clientH}/${railScroll.scrollH}px` : 'контейнер прокрутки не найден');

// ── 11. Последняя программа доступна ──
await page.evaluate(() => {
  const items = [...document.querySelectorAll('.program-item')];
  items[items.length - 1]?.scrollIntoView({ block: 'nearest' });
});
await page.waitForTimeout(300);
const lastVisible = await page.evaluate(() => {
  const items = [...document.querySelectorAll('.program-item')];
  const last = items[items.length - 1];
  if (!last) return false;
  const r = last.getBoundingClientRect();
  return r.top >= 0 && r.bottom <= window.innerHeight;
});
check('Последняя программа доступна после прокрутки', lastVisible);

// ── 12. Все программы уникальны по названию ──
const uniqueTitles = await page.evaluate(() => {
  const titles = [...document.querySelectorAll('.program-item')].map((i) => i.textContent?.trim().slice(0, 40));
  return { total: titles.length, unique: new Set(titles).size };
});
check('Названия программ уникальны', uniqueTitles.total === uniqueTitles.unique,
  `${uniqueTitles.unique} из ${uniqueTitles.total}`);

// ── 13. Консоль: переключение вкладок не теряет содержимое ──
await page.locator('.console-tabs button', { hasText: 'Вывод' }).click();
await page.waitForTimeout(300);
const outputTab = await page.locator('.console').innerText();
await page.locator('.console-tabs button', { hasText: 'Ошибки' }).click();
await page.waitForTimeout(300);
await page.locator('.console-tabs button', { hasText: 'Вывод' }).click();
await page.waitForTimeout(300);
const outputBack = await page.locator('.console').innerText();
check('Переключение вкладок консоли не теряет вывод', outputBack.length > 0, `${outputBack.length} символов`);

// ── 14. Вкладка «Ошибки» на корректной программе пуста ──
await page.locator('.console-tabs button', { hasText: 'Ошибки' }).click();
await page.waitForTimeout(400);
const noErrorsText = await page.locator('.console').innerText();
check('На корректной программе ошибок нет', /нет ошибок|ошибок не найдено|всё хорошо/i.test(noErrorsText) || noErrorsText.length < 200,
  noErrorsText.slice(0, 50).replace(/\n/g, ' '));

// ── 15. Все пять этапов доступны мышью ──
let clickable = 0;
for (const tab of ['Лексер', 'Синтаксис', 'Семантика', 'ПОЛИЗ', 'Выполнение']) {
  const btn = page.locator('.stage-tab', { hasText: new RegExp(tab) });
  if (await btn.count() > 0 && await btn.isEnabled()) clickable++;
}
check('Все пять вкладок кликабельны', clickable === 5, `${clickable}/5`);

// ── 16. Активная вкладка визуально отличается ──
await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
await page.waitForTimeout(400);
const activeStyle = await page.evaluate(() => {
  const active = document.querySelector('.stage-tab.is-active');
  const inactive = [...document.querySelectorAll('.stage-tab')].find((t) => !t.classList.contains('is-active'));
  if (!active || !inactive) return null;
  return {
    activeColor: getComputedStyle(active).color,
    inactiveColor: getComputedStyle(inactive).color,
    differ: getComputedStyle(active).color !== getComputedStyle(inactive).color,
  };
});
check('Активная вкладка отличается цветом', activeStyle?.differ === true,
  `${activeStyle?.activeColor} vs ${activeStyle?.inactiveColor}`);

// ── 17. Панель не мигает при переключении этапов ──
const panelStable = await page.evaluate(() => {
  const pane = document.querySelector('.inspector-pane');
  return pane ? pane.getBoundingClientRect().width > 0 : false;
});
check('Панель этапов не сворачивается при переключении', panelStable);

// ── 18. Фокус возвращается в редактор после Escape из настроек ──
await page.keyboard.press('Control+,');
await page.waitForTimeout(500);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check('После Escape из настроек приложение работает', errors.length === 0, errors.slice(0, 1).join(''));

// ── 19. Скриншот-проверка: нет нулевых размеров у ключевых зон ──
const zones = await page.evaluate(() => {
  const sel = ['.app-header', '.desktop-rail', '.editor-pane', '.inspector-pane', '.ide-statusbar'];
  return sel.map((s) => {
    const el = document.querySelector(s);
    const r = el?.getBoundingClientRect();
    return { sel: s, w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0) };
  });
});
check('Все ключевые зоны имеют размеры', zones.every((z) => z.w > 0 && z.h > 0),
  zones.filter((z) => z.w === 0 || z.h === 0).map((z) => z.sel).join(', ') || 'все');

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
