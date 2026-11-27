import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(600);
// Пустое состояние: таблиц нет, пока программу не запустили.
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(900);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── 1. Вкладка «Таблицы» ──
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(400);
await page.locator('.segmented-tabs button', { hasText: 'Таблицы' }).click();
await page.waitForTimeout(500);

const board = await page.evaluate(() => {
  const el = document.querySelector('.table-board');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const cards = [...el.querySelectorAll('.board-card')].map((c) => {
    const cr = c.getBoundingClientRect();
    return {
      title: c.querySelector('.board-card-title')?.textContent?.trim(),
      w: Math.round(cr.width),
      h: Math.round(cr.height),
      border: getComputedStyle(c).borderRadius,
    };
  });
  // Проверяем отступы карточек от краёв доски
  const first = el.querySelector('.board-card')?.getBoundingClientRect();
  return {
    padding: style.padding,
    gap: style.gap,
    cols: style.gridTemplateColumns,
    cards,
    gapLeft: first ? Math.round(first.left - r.left) : null,
    gapRight: first ? Math.round(r.right - (el.querySelectorAll('.board-card')[1]?.getBoundingClientRect().right ?? 0)) : null,
  };
});
check('Доска таблиц использует сетку', board && board.cols.split(' ').length >= 2, board?.cols);
check('У доски есть отступы по краям',
  board && parseInt(board.padding.split(' ')[1] || board.padding, 10) >= 12, board?.padding);
check('Карточки не прижаты к краю доски',
  board && board.gapLeft >= 12 && board.gapRight >= 12,
  `слева ${board?.gapLeft}, справа ${board?.gapRight}`);
check('Четыре карточки таблиц', board && board.cards.length === 4, `${board?.cards.length}`);
check('Карточки одинаковой ширины',
  board && new Set(board.cards.map((c) => c.w)).size === 1, board?.cards.map((c) => c.w).join('/'));
check('У карточек скруглённые углы',
  board && board.cards.every((c) => c.border !== '0px'), board?.cards[0]?.border);

const counts = await page.evaluate(() => {
  const el = document.querySelector('.table-counts');
  if (!el) return null;
  const chips = [...el.querySelectorAll('.table-count')].map((c) => ({
    code: c.querySelector('.table-count-code')?.textContent,
    value: c.querySelector('.table-count-value')?.textContent,
    right: Math.round(c.getBoundingClientRect().right),
  }));
  const toolbar = document.querySelector('.subview-toolbar').getBoundingClientRect();
  return { chips, toolbarRight: Math.round(toolbar.right) };
});
check('Счётчики TW/TL/TN/TI на месте', counts && counts.chips.length === 4,
  counts?.chips.map((c) => `${c.code}=${c.value}`).join(' '));
check('Счётчики не прижаты к правому краю',
  counts && counts.toolbarRight - counts.chips[counts.chips.length - 1].right >= 12,
  `зазор ${counts ? counts.toolbarRight - counts.chips[counts.chips.length - 1].right : '?'}px`);
check('Счётчики больше не одной слипшейся строкой',
  counts && counts.chips.every((c) => c.code && c.value), 'раздельные метки');

// Горизонтальное переполнение
const overflow = await page.evaluate(() => {
  const el = document.querySelector('.table-board');
  return el.scrollWidth - el.clientWidth;
});
check('Доска без горизонтального переполнения', overflow <= 1, `${overflow}px`);

// ── 2. Отступы от правого края во всех зонах ──
const textPads = [];
for (const [tab, label, sub] of [
  ['Лексер', 'Лексер', null],
  ['Лексер', 'Лексер / Таблицы', 'Таблицы'],
  ['Синтаксис', 'Синтаксис / Дерево', null],
  ['Синтаксис', 'Синтаксис / Вывод', 'Вывод'],
  ['Семантика', 'Семантика', null],
  ['ПОЛИЗ', 'ПОЛИЗ', null],
  ['Выполнение', 'Выполнение', null],
]) {
  await page.locator('.stage-tab', { hasText: new RegExp(tab) }).click();
  await page.waitForTimeout(300);
  if (sub) {
    await page.locator('.segmented-tabs button', { hasText: new RegExp(sub) }).click();
    await page.waitForTimeout(300);
  }
  const tight = await page.evaluate(() => {
    const view = document.querySelector('.stage-view');
    const vr = view.getBoundingClientRect();
    const bad = [];
    for (const el of view.querySelectorAll('*')) {
      // Графовые узлы разбросаны по координатам — их положение не считается прижатием.
      if (el.closest('.graph-canvas')) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
      if (!own) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = [...range.getClientRects()];
      if (!rects.length) continue;
      const right = Math.max(...rects.map((r) => r.right));
      const left = Math.min(...rects.map((r) => r.left));
      if (vr.right - right < 8 || left - vr.left < 8) bad.push(own.slice(0, 20));
    }
    return bad;
  });
  textPads.push({ label, tight: tight.length });
  if (tight.length) console.log(`    ${label}: ${tight.slice(0, 3).join(', ')}`);
}
check('Текст не прижат к краям ни в одной зоне',
  textPads.every((z) => z.tight === 0),
  textPads.filter((z) => z.tight).map((z) => z.label).join(', ') || 'все зоны с полями');

// ── 3. Строка статуса этапов ──
const pipeline = await page.evaluate(() => {
  const el = document.querySelector('.ide-statusbar .ide-statusbar-pipeline');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {
    height: Math.round(r.height),
    items: [...el.querySelectorAll('.pipeline-item')].map((i) => ({
      label: i.querySelector('.pipeline-label')?.textContent,
      status: [...i.classList].find((c) => c.startsWith('is-')),
      ok: Boolean(i.querySelector('.is-ok')) || i.classList.contains('is-ok'),
    })),
    greenItems: el.querySelectorAll('.pipeline-item.is-ok').length,
    text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 70),
  };
});
check('Строка статуса этапов есть', pipeline !== null);
check('Строка компактная (одна строка)', pipeline && pipeline.height <= 34, `${pipeline?.height}px`);
check('Пять этапов в строке', pipeline && pipeline.items.length === 5, `${pipeline?.items.length}`);
check('Все этапы успешны на корректной программе',
  pipeline && pipeline.greenItems === 5, `${pipeline?.greenItems}/5`);
check('Названия этапов полные',
  pipeline && pipeline.items.some((i) => /Лексический анализ/.test(i.label ?? '')),
  pipeline?.text);

// Ошибка — красная
await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
await page.waitForTimeout(700);
const pipelineErr = await page.evaluate(() => {
  const el = document.querySelector('.ide-statusbar .ide-statusbar-pipeline');
  const err = el.querySelector('.pipeline-item.is-error');
  return {
    hasError: Boolean(err),
    errText: err?.textContent?.replace(/\s+/g, ' ').trim(),
    errColor: err ? getComputedStyle(err).color : null,
    skipped: el.querySelectorAll('.pipeline-item.is-skipped').length,
  };
});
check('Ошибка видна в строке этапов', pipelineErr.hasError, pipelineErr.errText);
check('Ошибка красная', pipelineErr.errColor && /rgb\(18[0-9],\s*2[0-9]/.test(pipelineErr.errColor),
  pipelineErr.errColor);
check('Пропущенные этапы отмечены', pipelineErr.skipped >= 1, `${pipelineErr.skipped}`);

// Клик ведёт к этапу
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(300);
await page.locator('.ide-statusbar .pipeline-item.is-error').click();
await page.waitForTimeout(400);
const activeStage = await page.locator('.stage-tab.is-active').innerText();
check('Клик по ошибке открывает сломанный этап', /Семантика/.test(activeStage), activeStage.trim());

// ── 4. Расширенные настройки ──
await page.keyboard.press('Control+,');
await page.waitForTimeout(600);
const settings = await page.evaluate(() => {
  const d = document.querySelector('dialog[open]');
  if (!d) return null;
  const r = d.getBoundingClientRect();
  return {
    w: Math.round(r.width),
    centerX: Math.round(r.left + r.width / 2),
    windowX: Math.round(window.innerWidth / 2),
    sections: d.querySelectorAll('.settings-nav-item').length,
    sectionTitles: [...d.querySelectorAll('.settings-nav-item')].map((h) => h.textContent.trim()),
    toggles: d.querySelectorAll('.switch-control').length,
    shortcuts: d.querySelectorAll('.shortcut-line').length,
    choices: d.querySelectorAll('.settings-choice').length,
    hasAbout: Boolean(d.querySelector('.settings-about')),
    hasPreview: Boolean(d.querySelector('.settings-slider')),
  };
});
check('Настройки открываются', settings !== null);
check('Окно по центру экрана', settings && Math.abs(settings.centerX - settings.windowX) <= 4,
  `${settings?.centerX} / ${settings?.windowX}`);
check('Окно стало шире', settings && settings.w >= 780, `${settings?.w}px`);
check('Четыре раздела настроек', settings && settings.sections === 4, `${settings?.sections}`);
check('Есть переключатели поведения', settings && settings.toggles >= 3, `${settings?.toggles}`);
await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
await page.waitForTimeout(300);
check('Есть выбор отступов', (await page.locator('.settings-choice').count()) >= 1,
  `${await page.locator('.settings-choice').count()}`);
await page.locator('.settings-nav-item', { hasText: 'Клавиши' }).click();
await page.waitForTimeout(300);
check('Есть горячие клавиши', (await page.locator('.shortcut-line').count()) >= 8,
  `${await page.locator('.shortcut-line').count()}`);
await page.locator('.settings-nav-item', { hasText: 'О программе' }).click();
await page.waitForTimeout(300);
check('Есть сведения о программе', (await page.locator('.settings-about').count()) === 1);
console.log('    разделы:', settings?.sectionTitles.join(' | '));

// Переключатель миникарты работает
const minimapBefore = await page.locator('.editor-minimap').count();
await page.locator('.settings-nav-item', { hasText: 'Оформление' }).click();
await page.waitForTimeout(300);
await page.locator('.switch-control[aria-label="Миникарта"]').click();
await page.waitForTimeout(400);
const minimapAfter = await page.locator('.editor-minimap').count();
check('Миникарта отключается из настроек', minimapBefore === 1 && minimapAfter === 0,
  `${minimapBefore} → ${minimapAfter}`);
await page.locator('.switch-control[aria-label="Миникарта"]').click();
await page.waitForTimeout(400);
check('Миникарта возвращается', (await page.locator('.editor-minimap').count()) === 1);

await page.keyboard.press('Escape');
await page.waitForTimeout(300);

check('Нет ошибок JavaScript', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(50)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) failed.forEach((r) => console.log(' -', r.name));
process.exit(failed.length ? 1 : 0);
