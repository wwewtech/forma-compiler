import { chromium } from 'playwright';

/**
 * Проверка того, что при body { overflow: hidden } (мобильная раскладка)
 * прокрутка колонки к сфокусированному элементу и работа редактора целы.
 *
 * Запуск: bun scripts/m06-access.mjs
 */

const BASE = 'http://127.0.0.1:4173/';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch();

for (const [width, height] of [[900, 700], [360, 640]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);

  // 1. Фокус на глубокий элемент инспектора: колонка должна прокрутиться к нему.
  const focusResult = await page.evaluate(() => {
    const mws = document.querySelector('.mobile-workspace');
    const row = document.querySelector('.data-table tbody tr');
    if (!row) return { error: 'нет строки таблицы' };
    const before = mws.scrollTop;
    row.focus();
    return { before, focused: document.activeElement === row };
  });
  await page.waitForTimeout(700);
  const afterFocus = await page.evaluate(() => {
    const mws = document.querySelector('.mobile-workspace');
    const row = document.querySelector('.data-table tbody tr');
    const r = row.getBoundingClientRect();
    return {
      scrollTop: mws.scrollTop,
      inViewport: r.top >= 0 && r.bottom <= window.innerHeight,
      docOverflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    };
  });
  check(
    `${width}x${height}: фокус на строке таблицы прокручивает колонку, строка в окне`,
    focusResult.focused === true &&
      afterFocus.scrollTop > focusResult.before &&
      afterFocus.inViewport &&
      afterFocus.docOverflow === 0,
    `scrollTop ${focusResult.before} → ${afterFocus.scrollTop}, в окне=${afterFocus.inViewport}, overflow=${afterFocus.docOverflow}`,
  );

  // 2. Все вкладки этапов отрисованы; полоса прокручивается, если не влезает.
  const tabs = await page.evaluate(() => {
    const bar = document.querySelector('.stage-bar');
    const items = [...document.querySelectorAll('.stage-tab')];
    return {
      count: items.length,
      barClientW: bar.clientWidth,
      barScrollW: bar.scrollWidth,
      overflowX: getComputedStyle(bar).overflowX,
      allRendered: items.every((t) => t.getBoundingClientRect().width > 0),
    };
  });
  check(
    `${width}x${height}: все 5 вкладок этапов отрисованы`,
    tabs.count === 5 && tabs.allRendered,
    `count=${tabs.count}, bar=${tabs.barClientW}/${tabs.barScrollW}, overflowX=${tabs.overflowX}`,
  );

  // 3. Последняя вкладка открывается (в т.ч. при переполнении полосы).
  await page.getByRole('tab', { name: /^Выполнение/ }).click();
  await page.waitForTimeout(600);
  const last = await page.evaluate(() => ({
    active: document.querySelector('.stage-tab.is-active')?.textContent?.trim() ?? null,
    overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    stageH: Math.round(document.querySelector('.stage-view')?.getBoundingClientRect().height ?? 0),
    tableScrolls: (() => {
      const s = document.querySelector('.table-scroll');
      return s ? s.scrollHeight > s.clientHeight : null;
    })(),
  }));
  check(
    `${width}x${height}: вкладка «Выполнение» открывается, документ не раздут`,
    last.active === 'Выполнение' && last.overflow === 0 && last.stageH > 0,
    `active=${last.active}, overflow=${last.overflow}, stageH=${last.stageH}`,
  );

  // 4. Редактор принимает ввод (текст реально меняется) и не раздувает документ.
  const beforeType = await page.evaluate(() => {
    const ta = document.querySelector('.code-editor');
    ta.focus();
    ta.setSelectionRange(0, 0);
    return { value: ta.value };
  });
  await page.waitForTimeout(300);
  await page.keyboard.type('// m06 ');
  await page.waitForTimeout(500);
  const afterType = await page.evaluate(() => {
    const ta = document.querySelector('.code-editor');
    return {
      value: ta.value,
      activeTag: document.activeElement?.tagName,
      overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      mwsScrolls: (() => {
        const m = document.querySelector('.mobile-workspace');
        return m ? m.scrollHeight > m.clientHeight : null;
      })(),
    };
  });
  check(
    `${width}x${height}: ввод в редакторе работает, переполнения нет`,
    afterType.activeTag === 'TEXTAREA' &&
      afterType.value !== beforeType.value &&
      afterType.value.startsWith('// m06') &&
      afterType.overflow === 0 &&
      afterType.mwsScrolls === true,
    `текст изменился=${afterType.value !== beforeType.value}, начало="${afterType.value.slice(0, 12)}", overflow=${afterType.overflow}, mwsScrolls=${afterType.mwsScrolls}`,
  );

  // 5. После ввода и компиляции документ по-прежнему не выше окна.
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  const afterRun = await page.evaluate(() => ({
    overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    tableScrolls: (() => {
      const s = document.querySelector('.table-scroll');
      return s ? s.scrollHeight > s.clientHeight : null;
    })(),
  }));
  check(
    `${width}x${height}: после правки и повторной компиляции документ не раздут`,
    afterRun.overflow === 0 && afterRun.overflowX <= 1,
    `overflow=${afterRun.overflow}, overflowX=${afterRun.overflowX}, table=${afterRun.tableScrolls}`,
  );

  await page.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(64)}`);
console.log(`ПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('НЕ ПРОЙДЕНО:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
process.exit(failed.length ? 1 : 0);
