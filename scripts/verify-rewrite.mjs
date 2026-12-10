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

// ── 1. Баг с подсветкой строки ──
async function snapshot() {
  return page.evaluate(() => {
    const editor = document.querySelector('.code-editor');
    const lines = [...document.querySelectorAll('.line-highlights > div')];
    const active = lines.findIndex((d) => d.classList.contains('is-active')) + 1;
    return { active, total: editor.value.split('\n').length };
  });
}
await page.locator('.code-editor').click();
await page.locator('.code-editor').press('Control+End');
await page.waitForTimeout(250);
await page.locator('[data-preset-id="minimal-derivation"]').click();
await page.waitForTimeout(600);
const s1 = await snapshot();
check('Подсветка не выходит за пределы кода', s1.active <= s1.total && s1.active > 0,
  `строка ${s1.active} из ${s1.total}`);
check('После переключения активна первая строка', s1.active === 1, String(s1.active));

await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
await page.waitForTimeout(500);
await page.locator('[data-preset-id="valid-2-for-factorial-sum"]').click();
await page.waitForTimeout(600);
const leftover = await page.locator('.line-highlights .has-error').count();
check('Следы ошибок прошлой программы убраны', leftover === 0, `${leftover}`);

// ── 2. Таблицы не наезжают ──
for (const [stage, label, subTab] of [['Лексер', 'лексера', null], ['Синтаксис', 'синтаксиса', /Вывод/], ['Семантика', 'семантики', null], ['ПОЛИЗ', 'ПОЛИЗА', null], ['Выполнение', 'интерпретатора', null]]) {
  await page.locator('.stage-tab', { hasText: new RegExp(stage) }).click();
  await page.waitForTimeout(350);
  if (subTab) {
    await page.locator('.segmented-tabs button', { hasText: subTab }).click();
    await page.waitForTimeout(350);
  }
  const t = await page.evaluate(() => {
    const table = document.querySelector('.stage-view .data-table');
    if (!table) return null;
    const scroll = table.closest('.table-scroll');
    const ths = [...table.querySelectorAll('thead th')];
    const firstRow = table.querySelector('tbody tr');
    const tds = firstRow ? [...firstRow.querySelectorAll('td')] : [];
    const cells = (ths.length ? ths : tds).map((c) => c.getBoundingClientRect());
    let overlap = 0;
    for (let i = 0; i < cells.length - 1; i++) if (cells[i].right > cells[i + 1].left + 1) overlap++;
    return {
      overlap,
      headerCount: ths.length,
      cellCount: tds.length,
      scrollWidth: scroll.scrollWidth,
      clientWidth: scroll.clientWidth,
      lastRight: Math.round(cells[cells.length - 1].right),
      scrollRight: Math.round(scroll.getBoundingClientRect().right),
    };
  });
  if (!t) { check(`Таблица ${label}: нет таблицы`, false); continue; }
  check(`Таблица ${label}: без наездов`, t.overlap === 0, `${t.overlap}`);
  check(`Таблица ${label}: заголовков = ячеек`, t.headerCount === t.cellCount, `${t.headerCount}/${t.cellCount}`);
  check(`Таблица ${label}: не выходит за край и оставляет поле`,
    t.lastRight <= t.scrollRight + 1 && t.scrollRight - t.lastRight <= 24,
    `${t.lastRight} / ${t.scrollRight} (поле ${t.scrollRight - t.lastRight}px)`);
}

// ── 3. Дерево разбора как граф ──
await page.locator('.stage-tab', { hasText: /Синтаксис/ }).click();
await page.waitForTimeout(500);
const tree = await page.evaluate(() => ({
  rows: document.querySelectorAll('.graph-node').length,
  branches: document.querySelectorAll('.graph-wires path').length,
  terminals: document.querySelectorAll('.graph-node.is-terminal').length,
  nonterminals: document.querySelectorAll('.graph-node.is-rule').length,
}));
check('Дерево разбора построено', tree.rows > 5, `${tree.rows} узлов`);
check('У графа есть связи между узлами', tree.branches > 3, `${tree.branches}`);
check('Терминалы и правила различаются', tree.terminals > 0 && tree.nonterminals > 0,
  `${tree.terminals}/${tree.nonterminals}`);

// Ветвление: узлы стоят не по одной вертикали, а разбросаны влево и вправо.
const spread = await page.evaluate(() => {
  const nodes = [...document.querySelectorAll('.graph-node')];
  const lefts = nodes.map((n) => Math.round(n.getBoundingClientRect().left));
  return { unique: new Set(lefts).size, min: Math.min(...lefts), max: Math.max(...lefts) };
});
check('Граф ветвится по горизонтали', spread.unique > 5 && spread.max - spread.min > 200,
  `${spread.unique} позиций, размах ${spread.max - spread.min}px`);

// ── 4. Статусбар ──
const status = await page.evaluate(() => {
  const bar = document.querySelector('.ide-statusbar');
  if (!bar) return null;
  return {
    exists: true,
    height: Math.round(bar.getBoundingClientRect().height),
    bottom: Math.round(bar.getBoundingClientRect().bottom),
    windowHeight: window.innerHeight,
    text: bar.textContent.replace(/\s+/g, ' ').trim().slice(0, 80),
    isOk: !!bar.querySelector('.is-ok'),
  };
});
check('Статусбар есть', status && status.exists);
check('Статусбар прижат к низу окна', status && Math.abs(status.bottom - status.windowHeight) <= 2,
  `${status?.bottom} / ${status?.windowHeight}`);
check('Статусбар показывает успех зелёным', status && status.isOk, status?.text);

await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
await page.waitForTimeout(700);
const statusError = await page.evaluate(() => {
  const item = document.querySelector('.ide-statusbar .is-error');
  return item ? { text: item.textContent.trim(), color: getComputedStyle(item).color } : null;
});
check('Ошибка в статусбаре красная', statusError && /rgb\(18[0-9]|rgb\(1[0-9][0-9]/.test(statusError.color),
  statusError?.color);

// ── 5. Настройки ──
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(200);
await page.getByRole('menuitem', { name: /Настройки/ }).click();
await page.waitForTimeout(500);
const dialog = await page.evaluate(() => {
  const d = document.querySelector('dialog.app-dialog[open]');
  if (!d) return null;
  const r = d.getBoundingClientRect();
  return {
    width: Math.round(r.width),
    height: Math.round(r.height),
    centerX: Math.round(r.left + r.width / 2),
    centerY: Math.round(r.top + r.height / 2),
    windowX: Math.round(window.innerWidth / 2),
    windowY: Math.round(window.innerHeight / 2),
    shortcuts: d.querySelectorAll('.shortcut-line').length,
    hasPreview: !!d.querySelector('.settings-preview, .settings-slider'),
  };
});
check('Настройки открываются', dialog !== null);
check('Окно настроек по центру', dialog && Math.abs(dialog.centerX - dialog.windowX) <= 4 && Math.abs(dialog.centerY - dialog.windowY) <= 6,
  `${dialog?.centerX},${dialog?.centerY} vs ${dialog?.windowX},${dialog?.windowY}`);
check('Окно настроек широкое', dialog && dialog.width >= 680, `${dialog?.width}px`);
check('В настройках есть раздел горячих клавиш', dialog && (await page.locator('.settings-nav-item', { hasText: 'Клавиши' }).count()) === 1);
// Содержимое разделов переключается: клавиши и шрифт живут на своих панелях.
await page.locator('.settings-nav-item', { hasText: 'Клавиши' }).click();
await page.waitForTimeout(300);
check('Горячие клавиши отображаются', (await page.locator('.shortcut-line').count()) >= 6,
  `${await page.locator('.shortcut-line').count()} шт.`);
await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
await page.waitForTimeout(300);
check('Есть ползунок размера шрифта', (await page.locator('.settings-slider input[type="range"]').count()) === 1);

await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// ── 6. Номера строк ──
const gutter = await page.evaluate(() => {
  const g = document.querySelector('.line-number-gutter');
  const cell = g?.querySelector('div');
  if (!g || !cell) return null;
  const gr = g.getBoundingClientRect();
  const cr = cell.getBoundingClientRect();
  return {
    textAlign: getComputedStyle(cell).textAlign,
    cellRight: Math.round(cr.right),
    gutterRight: Math.round(gr.right),
    gap: Math.round(gr.right - cr.right),
    fontFamily: getComputedStyle(cell).fontFamily.split(',')[0],
  };
});
check('Номера строк прижаты к правому краю', gutter && gutter.textAlign === 'right' && gutter.gap <= 2,
  `${gutter?.textAlign}, зазор ${gutter?.gap}`);

// ── 6b. Номер строки с ошибкой красный ──
// В CSS было два правила `.line-number-gutter > div.has-error`: первое красило
// в var(--danger), второе (позже) — в var(--ink). Каскад отдавал победу
// второму, и метка ошибки становилась графитовой. Проверяем, что цвет
// действительно красный, а не просто «какой-то».
await page.evaluate(() => {
  const ta = document.querySelector('.code-editor textarea');
  if (ta) ta.focus();
});
await page.keyboard.press('Control+A');
await page.keyboard.type('program var\n  dim a int\nbegin\n  a as 5.5.5\nend.');
await page.waitForTimeout(400);
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(1500);

const errorColor = await page.evaluate(() => {
  const el = document.querySelector('.line-number-gutter > div.has-error');
  if (!el) return null;
  const cs = getComputedStyle(el);
  return { color: cs.color, bg: cs.backgroundColor };
});

// Проверяем не «красный ли это на глаз», а что цвет равен --danger из темы.
// В светлой теме это #b91c1c → rgb(185, 28, 28), в тёмной #f87171 → rgb(248, 113, 113).
// Если каскад снова перебьёт правило на var(--ink), красный канал провалится
// до 13, и проверка упадёт.
const dangerOf = async () => page.evaluate(() => {
  const probe = document.createElement('div');
  probe.style.color = 'var(--danger)';
  document.body.appendChild(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
});
const expected = await dangerOf();
check('Номер строки с ошибкой красный, а не графитовый',
  errorColor !== null && errorColor.color === expected,
  `цвет ${errorColor?.color}, ожидался var(--danger) = ${expected}`);

// ── 7. Скроллбары ──
const scrollbar = await page.evaluate(() => {
  const el = document.querySelector('.table-scroll');
  const idle = getComputedStyle(document.documentElement).scrollbarColor;
  return { idle };
});
check('Скроллбар прозрачен в покое',
  scrollbar.idle.includes('transparent') || /rgba\(0, 0, 0, 0\)/.test(scrollbar.idle),
  scrollbar.idle);

check('Нет ошибок JavaScript', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(50)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) failed.forEach((r) => console.log(' -', r.name));
process.exit(failed.length ? 1 : 0);
