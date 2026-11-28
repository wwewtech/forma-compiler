import { chromium } from 'playwright';

/**
 * Полная проверка дефекта 6 (мобильная раскладка не раздувает документ).
 *
 * Для каждой ширины (1023, 1000, 900, 800) — 3 повтора:
 *   1. переполнение документа по вертикали;
 *   2. таблица этапа прокручивается внутри .table-scroll;
 *   3. редактор и инспектор имеют ненулевые размеры;
 *   4. .mobile-workspace реально прокручивается (scrollHeight > clientHeight).
 *
 * Десктоп (1600, 1200, 1024) — 3 повтора:
 *   переполнение 0, горизонтальное 0, мобильной раскладки нет, обе панели рядом,
 *   таблица прокручивается.
 *
 * Дополнительно: переключение этапов на мобильной ширине, прокрутка таблицы
 * колесом, низкие окна (ландшафт), клавиатурный запуск.
 *
 * Запуск: bun scripts/m06-verify.mjs
 */

const BASE = 'http://127.0.0.1:4173/';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const open = async (browser, width, height) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  return page;
};

const metrics = (page) =>
  page.evaluate(() => {
    const el = (s) => document.querySelector(s);
    const box = (s) => {
      const n = el(s);
      if (!n) return null;
      const r = n.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) };
    };
    const scroller = el('.table-scroll');
    const mws = el('.mobile-workspace');
    return {
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
      doc: document.documentElement.scrollHeight,
      overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bodyScrollable: getComputedStyle(document.body).overflow,
      mobile: Boolean(mws),
      mws: box('.mobile-workspace'),
      mwsScrolls: mws ? mws.scrollHeight > mws.clientHeight : null,
      mwsScrollH: mws ? mws.scrollHeight : null,
      mwsClientH: mws ? mws.clientHeight : null,
      editor: box('.editor-pane'),
      inspector: box('.inspector-pane'),
      stageView: box('.stage-view'),
      table: box('.table-scroll'),
      tableScrolls: scroller ? scroller.scrollHeight > scroller.clientHeight : null,
      tableClientH: scroller ? scroller.clientHeight : null,
      tableScrollH: scroller ? scroller.scrollHeight : null,
      activeStage: el('.stage-tab.is-active')?.textContent?.trim() ?? null,
      stageTabs: [...document.querySelectorAll('.stage-tab')].map((t) => t.textContent?.trim() ?? ''),
    };
  });

const browser = await chromium.launch();

// ═════════════════════════════════════════════════════════
// 1. МОБИЛЬНЫЕ ШИРИНЫ
// ═════════════════════════════════════════════════════════
for (const width of [1023, 1000, 900, 800]) {
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await open(browser, width, 700);
    runs.push(await metrics(page));
    await page.close();
  }
  const all = (fn) => runs.every(fn);
  const first = runs[0];

  check(
    `${width}px: переполнение документа 0`,
    all((m) => m.mobile === true && m.overflow === 0 && m.overflowX === 0),
    runs.map((m) => `overflow=${m.overflow}, overflowX=${m.overflowX}`).join(' | '),
  );
  check(
    `${width}px: таблица прокручивается внутри`,
    all((m) => m.tableScrolls === true),
    runs.map((m) => `scrollH=${m.tableScrollH}/clientH=${m.tableClientH}`).join(' | '),
  );
  check(
    `${width}px: редактор и инспектор видны`,
    all((m) => m.editor?.w > 0 && m.editor?.h > 0 && m.inspector?.w > 0 && m.inspector?.h > 0),
    `editor=${first.editor?.w}x${first.editor?.h}, inspector=${first.inspector?.w}x${first.inspector?.h}`,
  );
  check(
    `${width}px: .mobile-workspace прокручивается (высота ограничена окном)`,
    all((m) => m.mwsScrolls === true && m.mwsClientH < 700),
    runs.map((m) => `clientH=${m.mwsClientH}, scrollH=${m.mwsScrollH}`).join(' | '),
  );
  check(
    `${width}px: колонка панелей не выше окна`,
    all((m) => m.mws && m.mws.h <= 700),
    `mws.h=${first.mws?.h}`,
  );
}

// ═════════════════════════════════════════════════════════
// 2. ДЕСКТОП
// ═════════════════════════════════════════════════════════
for (const width of [1600, 1200, 1024]) {
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await open(browser, width, 900);
    runs.push(await metrics(page));
    await page.close();
  }
  const all = (fn) => runs.every(fn);
  const first = runs[0];

  check(
    `${width}px: десктопная раскладка цела`,
    all((m) => m.mobile === false && m.overflow === 0 && m.overflowX === 0),
    runs.map((m) => `overflow=${m.overflow}, overflowX=${m.overflowX}, mobile=${m.mobile}`).join(' | '),
  );
  check(
    `${width}px: обе панели рядом, не нулевые`,
    all((m) => m.editor?.w > 200 && m.inspector?.w > 200 && m.editor?.y === m.inspector?.y),
    `editor=${first.editor?.w}x${first.editor?.h}@${first.editor?.x},${first.editor?.y} inspector=${first.inspector?.w}x${first.inspector?.h}@${first.inspector?.x},${first.inspector?.y}`,
  );
  check(
    `${width}px: таблица прокручивается внутри`,
    all((m) => m.tableScrolls === true),
    runs.map((m) => `scrollH=${m.tableScrollH}/clientH=${m.tableClientH}`).join(' | '),
  );
}

// ═════════════════════════════════════════════════════════
// 3. ПЕРЕКЛЮЧЕНИЕ ЭТАПОВ НА МОБИЛЬНОЙ ШИРИНЕ
// ═════════════════════════════════════════════════════════
{
  const page = await open(browser, 900, 700);
  const before = await metrics(page);
  // Прокручиваем колонку до панели этапов, затем жмём вкладку.
  await page.evaluate(() => {
    const mws = document.querySelector('.mobile-workspace');
    mws.scrollTop = mws.scrollHeight;
  });
  await page.waitForTimeout(400);
  const tabs = await page.locator('.stage-tab').allInnerTexts();
  const switched = [];
  for (const label of ['Синтаксис', 'Семантика', 'ПОЛИЗ', 'Выполнение', 'Лексер']) {
    await page.getByRole('tab', { name: new RegExp(`^${label}`) }).click();
    await page.waitForTimeout(500);
    const m = await metrics(page);
    switched.push({ label, active: m.activeStage, overflow: m.overflow, tableScrolls: m.tableScrolls });
  }
  check(
    '900px: переключение этапов работает, документ не растёт',
    switched.every((s) => s.overflow === 0),
    switched.map((s) => `${s.label}→${s.active}:overflow=${s.overflow}`).join(', '),
  );
  check(
    '900px: после смены этапов переполнения нет (было 3513)',
    before.overflow === 0 && switched.every((s) => s.overflow === 0),
    `tabs=[${tabs.join(', ')}]`,
  );

  // Прокрутка таблицы колесом внутри .table-scroll.
  await page.evaluate(() => {
    const mws = document.querySelector('.mobile-workspace');
    mws.scrollTop = mws.scrollHeight;
  });
  await page.waitForTimeout(300);
  const wheel = await page.evaluate(async () => {
    const scroller = document.querySelector('.table-scroll');
    const before = { table: scroller.scrollTop, outer: document.querySelector('.mobile-workspace').scrollTop };
    const r = scroller.getBoundingClientRect();
    scroller.dispatchEvent(
      new WheelEvent('wheel', {
        deltaY: 400,
        bubbles: true,
        cancelable: true,
        clientX: Math.round(r.x + r.width / 2),
        clientY: Math.round(r.y + r.height / 2),
      }),
    );
    return before;
  });
  await page.mouse.move(450, 500);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(500);
  const wheelAfter = await page.evaluate(() => {
    const scroller = document.querySelector('.table-scroll');
    return {
      table: scroller.scrollTop,
      outer: document.querySelector('.mobile-workspace').scrollTop,
      docOverflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    };
  });
  check(
    '900px: прокрутка таблицы колесом внутри контейнера',
    wheelAfter.table > 0 && wheelAfter.docOverflow === 0,
    `table.scrollTop=${wheelAfter.table}, outer.scrollTop=${wheelAfter.outer}, overflow=${wheelAfter.docOverflow}`,
  );

  // Программная прокрутка таблицы (как в ui-suite).
  const programmatic = await page.evaluate(() => {
    const s = document.querySelector('.table-scroll');
    s.scrollTop = 120;
    return { top: s.scrollTop, docOverflow: document.documentElement.scrollHeight - document.documentElement.clientHeight };
  });
  check(
    '900px: table-scroll.scrollTop применяется',
    programmatic.top === 120 && programmatic.docOverflow === 0,
    `scrollTop=${programmatic.top}, overflow=${programmatic.docOverflow}`,
  );
  await page.close();
}

// ═════════════════════════════════════════════════════════
// 4. НИЗКИЕ ОКНА (ландшафт) — документ не должен расти
// ═════════════════════════════════════════════════════════
for (const [w, h] of [[900, 400], [1023, 500], [700, 500]]) {
  const page = await open(browser, w, h);
  const m = await metrics(page);
  check(
    `${w}x${h}: документ не выше окна, колонка прокручивается`,
    m.overflow === 0 && m.overflowX === 0 && m.mwsScrolls === true,
    `overflow=${m.overflow}, overflowX=${m.overflowX}, mws=${m.mwsClientH}/${m.mwsScrollH}, doc=${m.doc}`,
  );
  await page.close();
}

// ═════════════════════════════════════════════════════════
// 5. РЕСАЙЗ ОКНА: 1600 → 900 → 1600 без перезагрузки
// ═════════════════════════════════════════════════════════
{
  const page = await open(browser, 1600, 900);
  const states = [];
  for (const [w, h] of [[900, 700], [1000, 700], [1600, 900], [1023, 700], [1024, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(600);
    const m = await metrics(page);
    states.push({ w, mobile: m.mobile, overflow: m.overflow, overflowX: m.overflowX, tableScrolls: m.tableScrolls });
  }
  check(
    'Ресайз без перезагрузки: переполнения нет',
    states.every((s) => s.overflow === 0 && s.overflowX === 0),
    states.map((s) => `${s.w}:${s.mobile ? 'mob' : 'desk'}/ov=${s.overflow}/x=${s.overflowX}`).join(' '),
  );
  check(
    'Ресайз: граница раскладки 1023/1024 соблюдена',
    states.find((s) => s.w === 1023)?.mobile === true && states.find((s) => s.w === 1024)?.mobile === false,
    states.map((s) => `${s.w}:${s.mobile}`).join(' '),
  );
  await page.close();
}

// ═════════════════════════════════════════════════════════
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(64)}`);
console.log(`ПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('НЕ ПРОЙДЕНО:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
process.exit(failed.length ? 1 : 0);
