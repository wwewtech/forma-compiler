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

const bar = await page.evaluate(() => {
  const el = document.querySelector('.ide-statusbar');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const rail = document.querySelector('.desktop-rail');
  const rr = rail ? rail.getBoundingClientRect() : null;
  const header = document.querySelector('.app-header').getBoundingClientRect();
  return {
    left: Math.round(r.left),
    right: Math.round(r.right),
    width: Math.round(r.width),
    bottom: Math.round(r.bottom),
    height: Math.round(r.height),
    windowW: window.innerWidth,
    windowH: window.innerHeight,
    railLeft: rr ? Math.round(rr.left) : null,
    railRight: rr ? Math.round(rr.right) : null,
    headerLeft: Math.round(header.left),
    headerRight: Math.round(header.right),
    stages: [...el.querySelectorAll('.pipeline-item')].map((i) => ({
      label: i.querySelector('.pipeline-label')?.textContent,
      detail: i.querySelector('.pipeline-detail')?.textContent,
      count: i.querySelector('.pipeline-count')?.textContent ?? '',
      status: [...i.classList].find((c) => c.startsWith('is-')),
    })),
    meta: [...el.querySelectorAll('.ide-statusbar-meta .ide-statusbar-item')].map((i) => i.textContent.trim()),
  };
});

console.log('СТАТУСБАР:', JSON.stringify(bar, null, 1));

check('Статусбар есть', bar !== null);
check('Прижат к низу окна', bar && Math.abs(bar.bottom - bar.windowH) <= 2,
  `${bar?.bottom} / ${bar?.windowH}`);
check('Начинается от левого края окна', bar && bar.left === 0, `${bar?.left}`);
check('Доходит до правого края окна', bar && Math.abs(bar.right - bar.windowW) <= 1,
  `${bar?.right} / ${bar?.windowW}`);
check('Шире сайдбара — перекрывает его', bar && bar.railLeft !== null && bar.left < bar.railRight,
  `футер ${bar?.left}..${bar?.right}, сайдбар ${bar?.railLeft}..${bar?.railRight}`);
check('Совпадает по ширине с шапкой',
  bar && bar.left === bar.headerLeft && Math.abs(bar.right - bar.headerRight) <= 1,
  `шапка ${bar?.headerLeft}..${bar?.headerRight}`);
check('Пять этапов в футере', bar && bar.stages.length === 5, `${bar?.stages.length}`);
check('У этапов есть подписи и счётчики',
  bar && bar.stages.every((s) => s.label && s.detail), 
  bar?.stages.map((s) => `${s.label}=${s.detail}`).join(' '));
check('Все этапы успешны на корректной программе',
  bar && bar.stages.every((s) => s.status === 'is-ok'));
console.log('    метрики справа:', bar?.meta.join(' | '));

// В инспекторе больше нет отдельной строки этапов
const notInInspector = await page.evaluate(() => ({
  inspectorPipeline: document.querySelectorAll('.inspector-pane .pipeline-status, .inspector-pane .pipeline-item').length,
  stageBarTop: Math.round(document.querySelector('.stage-bar')?.getBoundingClientRect().top ?? 0),
}));
check('Строка этапов убрана из правой панели', notInInspector.inspectorPipeline === 0,
  `${notInInspector.inspectorPipeline}`);

// Клик по этапу в футере переключает вкладку
await page.locator('.ide-statusbar .pipeline-item').nth(2).click();
await page.waitForTimeout(400);
const activeTab = await page.locator('.stage-tab.is-active').innerText();
check('Клик по этапу в футере открывает вкладку', /Семантика/.test(activeTab), activeTab.trim());

// Ошибка — красная
await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
await page.waitForTimeout(700);
const errBar = await page.evaluate(() => {
  const el = document.querySelector('.ide-statusbar');
  const err = el.querySelector('.pipeline-item.is-error');
  return {
    has: Boolean(err),
    text: err?.textContent?.replace(/\s+/g, ' ').trim(),
    color: err ? getComputedStyle(err).color : null,
    skipped: el.querySelectorAll('.pipeline-item.is-skipped').length,
  };
});
check('Ошибка видна в футере', errBar.has, errBar.text);
check('Ошибка красная', errBar.color && /rgb\(18[0-9]/.test(errBar.color), errBar.color);
check('Пропущенные этапы приглушены', errBar.skipped >= 1, `${errBar.skipped}`);

// Узкое окно: футер не ломается
await page.setViewportSize({ width: 1100, height: 800 });
await page.waitForTimeout(500);
const narrow = await page.evaluate(() => {
  const el = document.querySelector('.ide-statusbar');
  const r = el.getBoundingClientRect();
  return {
    left: Math.round(r.left),
    right: Math.round(r.right),
    w: window.innerWidth,
    overflowX: el.scrollWidth - el.clientWidth,
  };
});
check('На узком окне футер тоже во всю ширину',
  narrow.left === 0 && Math.abs(narrow.right - narrow.w) <= 1, `${narrow.left}..${narrow.right} / ${narrow.w}`);
check('Футер не даёт горизонтального переполнения', narrow.overflowX <= 1, `${narrow.overflowX}px`);

// Настройка отключает этапы, оставляя краткий статус
await page.setViewportSize({ width: 1600, height: 1000 });
await page.waitForTimeout(300);
await page.keyboard.press('Control+,');
await page.waitForTimeout(600);
// Тумблер строки этапов находится в разделе «Оформление».
await page.locator('.settings-nav-item', { hasText: 'Оформление' }).click();
await page.waitForTimeout(300);
const toggle = page.locator('.switch-control[aria-label="Строка этапов"]');
await toggle.click();
await page.waitForTimeout(400);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
const hidden = await page.evaluate(() => {
  const bar = document.querySelector('.ide-statusbar');
  const ok = bar.querySelector('.ide-statusbar-item.is-ok');
  const err = bar.querySelector('.ide-statusbar-item.is-error');
  return {
    stages: bar.querySelectorAll('.pipeline-item').length,
    summary: (ok ?? err)?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
  };
});
check('Настройка скрывает этапы из футера', hidden.stages === 0, `${hidden.stages}`);
// На этом шаге открыта программа с ошибкой, поэтому краткий статус сообщает об ошибке.
check('Вместо этапов остаётся краткий статус',
  hidden.summary !== null && /ошибк|успешна/.test(hidden.summary),
  `«${hidden.summary}»`);

// На корректной программе краткий статус говорит об успехе.
await page.locator('[data-preset-id="valid-2-for-factorial-sum"]').click();
await page.waitForTimeout(700);
const hiddenOk = await page.evaluate(() => {
  const ok = document.querySelector('.ide-statusbar .ide-statusbar-item.is-ok');
  return ok ? ok.textContent.replace(/\s+/g, ' ').trim() : null;
});
check('На корректной программе статус «Компиляция успешна»',
  hiddenOk === 'Компиляция успешна', `«${hiddenOk}»`);

// Возвращаем настройку, чтобы этапы снова появились.
await page.keyboard.press('Control+,');
await page.waitForTimeout(500);
// Тумблер строки этапов находится в разделе «Оформление».
await page.locator('.settings-nav-item', { hasText: 'Оформление' }).click();
await page.waitForTimeout(300);
await page.locator('.switch-control[aria-label="Строка этапов"]').click();
await page.waitForTimeout(400);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check('Этапы возвращаются после включения настройки',
  (await page.locator('.ide-statusbar .pipeline-item').count()) === 5);

check('Нет ошибок JavaScript', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(50)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) failed.forEach((r) => console.log(' -', r.name));
process.exit(failed.length ? 1 : 0);
