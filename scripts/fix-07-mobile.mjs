import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(700);

// открыть мобильную панель
const opened = await page.evaluate(() => {
  const btns = [...document.querySelectorAll('button')];
  const b = btns.find((x) => /панел|библиотек|меню/i.test(x.getAttribute('aria-label') || ''));
  b?.click();
  return b?.getAttribute('aria-label') ?? null;
});
await page.waitForTimeout(600);
const sheetVisible = await page.locator('.mobile-rail-head').count();
const items = await page.locator('.program-item').count();
const inTab = await page.evaluate(() => [...document.querySelectorAll('.program-item')].filter((e) => e.tabIndex >= 0).length);
const before = await page.evaluate(() => document.querySelector('.code-editor').value);
if (items > 3) {
  await page.locator('.program-item').nth(3).click();
  await page.waitForTimeout(800);
}
const after = await page.evaluate(() => document.querySelector('.code-editor').value);
console.log(JSON.stringify({ toggled: opened, mobileHead: sheetVisible, items, inTab, codeChangedByClick: before !== after }));
await browser.close();
