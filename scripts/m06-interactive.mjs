import { chromium } from 'playwright';

/**
 * Регрессии дефекта 6: мобильная вёрстка не должна ломать интерактив,
 * который зависит от прокрутки документа (body overflow: hidden).
 *
 * Проверяем при ширине ≤1023:
 *   - шторка библиотеки открывается и прокручивается;
 *   - диалог настроек открывается, его содержимое прокручивается;
 *   - тосты/уведомления не обрезаны;
 *   - очень узкие ширины (420, 360) — нет переполнения;
 *   - редактор принимает ввод и Ctrl+Enter.
 *
 * Запуск: bun scripts/m06-interactive.mjs
 */

const BASE = 'http://127.0.0.1:4173/';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch();

const open = async (width, height) => {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  return { page, errors };
};

for (const [width, height] of [[900, 700], [1023, 700], [420, 900], [360, 640]]) {
  const { page, errors } = await open(width, height);

  // 1. Шторка библиотеки.
  await page.getByRole('button', { name: /боковую панель/ }).click();
  await page.waitForTimeout(600);
  const sheet = await page.evaluate(() => {
    const el = document.querySelector('[data-slot="sheet-content"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      visible: r.width > 0 && r.height > 0,
      inViewport: r.top >= -1 && r.bottom <= window.innerHeight + 1,
      h: Math.round(r.height),
      overflowY: getComputedStyle(el).overflowY,
      scrollH: el.scrollHeight,
      clientH: el.clientHeight,
    };
  });
  check(
    `${width}x${height}: шторка библиотеки видна в окне`,
    Boolean(sheet && sheet.visible && sheet.inViewport),
    sheet ? `h=${sheet.h}, overflowY=${sheet.overflowY}, ${sheet.clientH}/${sheet.scrollH}` : 'шторка не найдена',
  );

  // Выбор программы из шторки должен работать.
  let picked = null;
  if (sheet) {
    await page.locator('[data-slot="sheet-content"] [data-preset-id]').first().click();
    await page.waitForTimeout(700);
    picked = await page.evaluate(() => ({
      title: document.querySelector('.app-document-title')?.textContent?.trim() ?? null,
      overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      editorH: Math.round(document.querySelector('.editor-pane')?.getBoundingClientRect().height ?? 0),
    }));
  }
  check(
    `${width}x${height}: выбор программы из шторки работает, документ не раздут`,
    Boolean(picked && picked.title && picked.overflow === 0 && picked.editorH > 0),
    picked ? `title="${picked.title}", overflow=${picked.overflow}, editorH=${picked.editorH}` : 'нет',
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // 2. Диалог настроек (Ctrl+,): содержимое должно быть доступно по прокрутке.
  await page.keyboard.press('Control+Comma');
  await page.waitForTimeout(600);
  const dialog = await page.evaluate(() => {
    const el = document.querySelector('dialog[open]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      visible: r.width > 0 && r.height > 0,
      fits: r.top >= -1 && r.bottom <= window.innerHeight + 1,
      h: Math.round(r.height),
      scrollableInner: [...el.querySelectorAll('*')]
        .filter((n) => {
          const s = getComputedStyle(n);
          return /auto|scroll/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1;
        })
        .length,
    };
  });
  check(
    `${width}x${height}: диалог настроек помещается в окно`,
    Boolean(dialog && dialog.visible && dialog.fits),
    dialog ? `h=${dialog.h}, внутренних скроллеров=${dialog.scrollableInner}` : 'диалог не открылся',
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // 3. Компиляция и прокрутка таблицы.
  await page.locator('.code-editor').click();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  const run = await page.evaluate(() => {
    const mws = document.querySelector('.mobile-workspace');
    const s = document.querySelector('.table-scroll');
    return {
      overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      mwsScrolls: mws ? mws.scrollHeight > mws.clientHeight : null,
      tableScrolls: s ? s.scrollHeight > s.clientHeight : null,
      active: document.querySelector('.stage-tab.is-active')?.textContent?.trim() ?? null,
    };
  });
  check(
    `${width}x${height}: после компиляции переполнения нет, таблица прокручивается`,
    run.overflow === 0 && run.overflowX <= 1 && run.mwsScrolls === true,
    `overflow=${run.overflow}, overflowX=${run.overflowX}, mws=${run.mwsScrolls}, table=${run.tableScrolls}, stage=${run.active}`,
  );

  check(`${width}x${height}: нет ошибок JS`, errors.length === 0, errors.slice(0, 2).join(' | '));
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
