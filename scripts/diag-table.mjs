import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.editor-pane');
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(600);

const report = await page.evaluate(() => {
  const table = document.querySelector('.data-table');
  const scroll = table.closest('.table-scroll');
  const ths = [...table.querySelectorAll('thead th')];
  const firstRow = table.querySelector('tbody tr');
  const tds = firstRow ? [...firstRow.querySelectorAll('td')] : [];

  return {
    scrollWidth: scroll.scrollWidth,
    clientWidth: scroll.clientWidth,
    tableWidth: Math.round(table.getBoundingClientRect().width),
    layout: getComputedStyle(table).tableLayout,
    header: ths.map((th) => ({
      label: th.textContent.trim(),
      x: Math.round(th.getBoundingClientRect().left),
      w: Math.round(th.getBoundingClientRect().width),
    })),
    cells: tds.map((td) => ({
      text: td.textContent.trim().slice(0, 22),
      x: Math.round(td.getBoundingClientRect().left),
      w: Math.round(td.getBoundingClientRect().width),
      scrollW: td.scrollWidth,
    })),
    // Перекрываются ли ячейки
    overlaps: tds.slice(0, -1).map((td, i) => {
      const a = td.getBoundingClientRect();
      const b = tds[i + 1].getBoundingClientRect();
      return { pair: `${i}-${i + 1}`, overlap: Math.round(a.right - b.left) };
    }),
  };
});

console.log(JSON.stringify(report, null, 1));
await browser.close();
