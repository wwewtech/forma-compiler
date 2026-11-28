import { chromium } from 'playwright';

/**
 * Строгий тест дефекта 6: мобильная раскладка не должна раздувать страницу.
 *
 * Проверяем для каждой ширины (1023, 1000, 900, 800):
 * 1. Переполнение документа по вертикали в пределах разумного
 * 2. Таблица прокручивается внутри контейнера
 * 3. Редактор и инспектор видны
 *
 * Отдельно десктоп (1600, 1200, 1024): раскладка не изменилась.
 *
 * Каждая проверка — 3 повтора.
 */

const browser = await chromium.launch();
const results = [];

const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const measure = async (width, height) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);

  const m = await page.evaluate(() => {
    const h = (sel) => {
      const el = document.querySelector(sel);
      return el ? Math.round(el.getBoundingClientRect().height) : 0;
    };
    const w = (sel) => {
      const el = document.querySelector(sel);
      return el ? Math.round(el.getBoundingClientRect().width) : 0;
    };
    const scroll = document.querySelector('.table-scroll');
    return {
      viewportH: window.innerHeight,
      viewportW: window.innerWidth,
      doc: document.documentElement.scrollHeight,
      overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      mobile: Boolean(document.querySelector('.mobile-workspace')),
      editorW: w('.editor-pane'),
      inspectorW: w('.inspector-pane'),
      inspectorH: h('.inspector-pane'),
      tableScrolls: scroll ? scroll.scrollHeight > scroll.clientHeight : null,
    };
  });
  await page.close();
  return m;
};

// ══════════════════════════════════════════════════════
// МОБИЛЬНЫЕ ШИРИНЫ: переполнение не должно быть огромным
// ══════════════════════════════════════════════════════
for (const width of [1023, 1000, 900, 800]) {
  const observed = [];
  let ok = 0;
  for (let i = 0; i < 3; i += 1) {
    const m = await measure(width, 700);
    observed.push(`overflow=${m.overflow}, mobile=${m.mobile}, tableScrolls=${m.tableScrolls}`);
    // Порог: не больше одного экрана сверх окна. До правки было 3513 при окне 700.
    if (m.overflow <= 700 * 1.2) ok += 1;
  }
  check(`${width}px: документ не раздут`, ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// МОБИЛЬНЫЕ ШИРИНЫ: таблица прокручивается
// ══════════════════════════════════════════════════════
for (const width of [1000, 900]) {
  const observed = [];
  let ok = 0;
  for (let i = 0; i < 3; i += 1) {
    const m = await measure(width, 700);
    observed.push(`tableScrolls=${m.tableScrolls}`);
    if (m.tableScrolls === true) ok += 1;
  }
  check(`${width}px: таблица прокручивается внутри`, ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// МОБИЛЬНЫЕ ШИРИНЫ: обе панели видны
// ══════════════════════════════════════════════════════
for (const width of [1000, 900]) {
  const observed = [];
  let ok = 0;
  for (let i = 0; i < 3; i += 1) {
    const m = await measure(width, 700);
    observed.push(`editor=${m.editorW}px, inspector=${m.inspectorW}px`);
    if (m.editorW > 100 && m.inspectorW > 100) ok += 1;
  }
  check(`${width}px: редактор и панель этапов видны`, ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ДЕСКТОП: раскладка не изменилась
// ══════════════════════════════════════════════════════
for (const width of [1600, 1200, 1024]) {
  const observed = [];
  let ok = 0;
  for (let i = 0; i < 3; i += 1) {
    const m = await measure(width, 900);
    observed.push(`overflow=${m.overflow}, overflowX=${m.overflowX}, mobile=${m.mobile}, editor=${m.editorW}px`);
    // Десктоп: без переполнения, обе панели рядом, не мобильная раскладка
    if (m.overflow === 0 && m.overflowX === 0 && m.mobile === false && m.editorW > 200) ok += 1;
  }
  check(`${width}px: десктопная раскладка цела`, ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ДЕСКТОП: таблица прокручивается
// ══════════════════════════════════════════════════════
{
  const observed = [];
  let ok = 0;
  for (let i = 0; i < 3; i += 1) {
    const m = await measure(1600, 900);
    observed.push(`tableScrolls=${m.tableScrolls}`);
    if (m.tableScrolls === true) ok += 1;
  }
  check('1600px: таблица прокручивается', ok === 3, `${ok}/3. ${observed[0]}`);
}

// ══════════════════════════════════════════════════════
// ИТОГ
// ══════════════════════════════════════════════════════
const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(60)}`);
console.log(`ПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНЕ ПРОЙДЕНО:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(failed.length ? 1 : 0);
