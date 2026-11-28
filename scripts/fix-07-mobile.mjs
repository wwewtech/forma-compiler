import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(1000);

const info0 = await page.evaluate(() => ({
  items: document.querySelectorAll('.program-item').length,
  sheet: document.querySelectorAll('[data-slot="sheet-content"]').length,
  visibleItems: [...document.querySelectorAll('.program-item')].filter((e) => e.getBoundingClientRect().height > 0).length,
}));
console.log('до открытия:', JSON.stringify(info0));

await page.locator('button[aria-label="Показать боковую панель"]').click();
await page.waitForTimeout(1200);

const info1 = await page.evaluate(() => ({
  items: document.querySelectorAll('.program-item').length,
  visibleItems: [...document.querySelectorAll('.program-item')].filter((e) => e.getBoundingClientRect().height > 0).length,
  inTab: [...document.querySelectorAll('.program-item')].filter((e) => e.tabIndex >= 0).length,
  dialogOpen: !!document.querySelector('[role="dialog"]'),
}));
console.log('после открытия:', JSON.stringify(info1));

const before = await page.evaluate(() => document.querySelector('.code-editor').value);
const items = page.locator('.program-item');
const n = await items.count();
let target = null;
for (let i = 0; i < n; i += 1) {
  const el = items.nth(i);
  if (!(await el.isVisible())) continue;
  const cls = (await el.getAttribute('class')) ?? '';
  if (cls.includes('is-active')) continue;
  target = el;
  break;
}
if (target) {
  await target.click();
  await page.waitForTimeout(900);
}
const after = await page.evaluate(() => document.querySelector('.code-editor').value);
const sheetStillOpen = await page.evaluate(() => !!document.querySelector('[role="dialog"]'));
console.log(JSON.stringify({ clickedVisible: !!target, codeChanged: before !== after, sheetClosedAfterPick: !sheetStillOpen }));
await browser.close();
