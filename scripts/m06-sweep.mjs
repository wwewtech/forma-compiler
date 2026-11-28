import { chromium } from 'playwright';

/**
 * Широкий свип ширин: документ не должен переполняться нигде,
 * таблица должна прокручиваться, панели — быть ненулевыми.
 *
 * Запуск: bun scripts/m06-sweep.mjs
 */

const BASE = 'http://127.0.0.1:4173/';
const browser = await chromium.launch();

const widths = [1920, 1600, 1440, 1200, 1100, 1050, 1024, 1023, 1000, 960, 900, 860, 800, 768, 700, 640, 600, 500, 420, 390, 360, 320];
const bad = [];
console.log('Ширина | overflow | overflowX | mobile | table | editor(w/h) | inspector(w/h)');
console.log('-------|----------|-----------|--------|-------|-------------|----------------');
for (const width of widths) {
  const height = width >= 1024 ? 900 : 700;
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(600);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(800);
  const m = await page.evaluate(() => {
    const box = (s) => {
      const n = document.querySelector(s);
      if (!n) return null;
      const r = n.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    };
    const s = document.querySelector('.table-scroll');
    return {
      overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      mobile: Boolean(document.querySelector('.mobile-workspace')),
      tableScrolls: s ? s.scrollHeight > s.clientHeight : null,
      editor: box('.editor-pane'),
      inspector: box('.inspector-pane'),
    };
  });
  const ok =
    m.overflow === 0 &&
    m.overflowX === 0 &&
    m.tableScrolls === true &&
    m.editor?.w > 0 &&
    m.editor?.h > 0 &&
    m.inspector?.w > 0 &&
    m.inspector?.h > 0;
  if (!ok) bad.push({ width, ...m });
  console.log(
    `${String(width).padStart(6)} | ${String(m.overflow).padStart(8)} | ${String(m.overflowX).padStart(9)} | ${String(m.mobile).padStart(6)} | ${String(m.tableScrolls).padStart(5)} | ${String(m.editor?.w).padStart(4)}/${String(m.editor?.h).padStart(3)}    | ${String(m.inspector?.w).padStart(4)}/${String(m.inspector?.h).padStart(3)}`,
  );
  await page.close();
}
await browser.close();
console.log(`\nПроблемных ширин: ${bad.length}`);
if (bad.length) console.log(JSON.stringify(bad, null, 2));
process.exit(bad.length ? 1 : 0);
