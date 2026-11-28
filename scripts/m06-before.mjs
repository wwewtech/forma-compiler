import { chromium } from 'playwright';

/**
 * Воспроизведение ИСХОДНОГО CSS (до правки) без изменения файлов.
 *
 * В готовую страницу добавляется тот же медиазапрос, что был в
 * src/index.css до исправления (max-width: 1023px с height: auto и
 * overflow: visible). Так замеряется состояние «до» на текущем билде.
 *
 * Запуск: bun scripts/m06-before.mjs
 */

const BASE = 'http://127.0.0.1:4173/';

// Ровно те правила, что стояли в src/index.css:2917-2940 до правки.
const ORIGINAL_MOBILE_CSS = `
@media (max-width: 1023px) {
  body { overflow: auto; }
  .app-shell { height: auto; min-height: 100dvh; }
  .app-body { flex-direction: column; overflow: visible; min-height: auto; }
  .workspace-shell { height: auto; overflow: visible; min-height: auto; }
  .workspace-main { overflow: visible; min-height: auto; }
}
`;

const measure = async (browser, width, height, injectOriginal) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  if (injectOriginal) await page.addStyleTag({ content: ORIGINAL_MOBILE_CSS });
  await page.waitForTimeout(500);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);

  const m = await page.evaluate(() => {
    const el = (s) => document.querySelector(s);
    const h = (s) => {
      const n = el(s);
      return n ? Math.round(n.getBoundingClientRect().height) : 0;
    };
    const scroller = el('.table-scroll');
    return {
      doc: document.documentElement.scrollHeight,
      overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      mobile: Boolean(el('.mobile-workspace')),
      shellH: h('.app-shell'),
      mobileWsH: h('.mobile-workspace'),
      editorH: h('.editor-pane'),
      inspectorH: h('.inspector-pane'),
      stageViewH: h('.stage-view'),
      tableH: h('.table-scroll'),
      tableScrolls: scroller ? scroller.scrollHeight > scroller.clientHeight : null,
      tableScrollH: scroller ? scroller.scrollHeight : null,
      tableClientH: scroller ? scroller.clientHeight : null,
    };
  });
  await page.close();
  return m;
};

const browser = await chromium.launch();
console.log('Ширина |        ДО (исходный CSS)        |       ПОСЛЕ (текущий CSS)');
console.log('-------|-----------------------------------|----------------------------------');
for (const width of [1023, 1000, 900, 800]) {
  const before = await measure(browser, width, 700, true);
  const after = await measure(browser, width, 700, false);
  console.log(
    `${String(width).padStart(6)} | overflow=${String(before.overflow).padStart(5)} tableScrolls=${String(before.tableScrolls).padStart(5)} mwsH=${String(before.mobileWsH).padStart(5)} | overflow=${String(after.overflow).padStart(4)} tableScrolls=${String(after.tableScrolls).padStart(5)} mwsH=${String(after.mobileWsH).padStart(4)}`,
  );
  console.log(
    `       | doc=${before.doc} inspectorH=${before.inspectorH} stageViewH=${before.stageViewH} tableH=${before.tableH} (${before.tableClientH}/${before.tableScrollH}) | doc=${after.doc} inspectorH=${after.inspectorH} stageViewH=${after.stageViewH} tableH=${after.tableH} (${after.tableClientH}/${after.tableScrollH})`,
  );
}
await browser.close();
