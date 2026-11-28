import { chromium } from 'playwright';

/**
 * Замер дефекта 6: переполнение документа и внутренняя прокрутка таблицы
 * на мобильных и десктопных ширинах.
 *
 * Запуск: bun scripts/m06-baseline.mjs
 */

const BASE = 'http://127.0.0.1:4173/';

const measure = async (browser, width, height) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);

  const m = await page.evaluate(() => {
    const el = (sel) => document.querySelector(sel);
    const rect = (sel) => {
      const node = el(sel);
      if (!node) return null;
      const r = node.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    };
    const css = (sel, prop) => {
      const node = el(sel);
      return node ? getComputedStyle(node)[prop] : null;
    };
    const scroll = el('.table-scroll');
    return {
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
      doc: document.documentElement.scrollHeight,
      overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      mobile: Boolean(el('.mobile-workspace')),
      shell: rect('.app-shell'),
      body: rect('.app-body'),
      workspace: rect('.workspace-shell'),
      main: rect('.workspace-main'),
      mobileWs: rect('.mobile-workspace'),
      mobileWsOverflow: css('.mobile-workspace', 'overflowY'),
      editor: rect('.editor-pane'),
      inspector: rect('.inspector-pane'),
      stageView: rect('.stage-view'),
      table: rect('.table-scroll'),
      tableScrolls: scroll ? scroll.scrollHeight > scroll.clientHeight : null,
      tableScrollH: scroll ? scroll.scrollHeight : null,
      tableClientH: scroll ? scroll.clientHeight : null,
      editorVisible: (() => {
        const r = rect('.editor-pane');
        return Boolean(r && r.w > 0 && r.h > 0);
      })(),
      inspectorVisible: (() => {
        const r = rect('.inspector-pane');
        return Boolean(r && r.w > 0 && r.h > 0);
      })(),
      activeStage: el('.stage-tab.is-active')?.textContent?.trim() ?? null,
    };
  });
  await page.close();
  return m;
};

const browser = await chromium.launch();
const rows = [];
for (const width of [1600, 1200, 1024, 1023, 1000, 900, 800]) {
  const height = width >= 1024 ? 900 : 700;
  const m = await measure(browser, width, height);
  rows.push({ width, ...m });
  console.log(
    `${String(width).padStart(4)}x${height}: overflow=${String(m.overflow).padStart(5)} overflowX=${String(m.overflowX).padStart(3)} mobile=${String(m.mobile).padStart(5)} tableScrolls=${m.tableScrolls} table=${m.table ? `${m.table.w}x${m.table.h} (${m.tableClientH}/${m.tableScrollH})` : 'нет'} editor=${m.editor?.w}x${m.editor?.h} inspector=${m.inspector?.w}x${m.inspector?.h} doc=${m.doc}`,
  );
}
console.log('\nПолный замер:');
console.log(JSON.stringify(rows, null, 2));
await browser.close();
