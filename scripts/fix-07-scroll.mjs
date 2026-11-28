import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(700);

const scrollTop = () => page.evaluate(() => {
  const el = [...document.querySelectorAll('[data-slot="scroll-area-viewport"]')][0];
  return Math.round(el?.scrollTop ?? -1);
});

await page.locator('.program-item').first().focus();
await page.waitForTimeout(200);
console.log('scrollTop старт:', await scrollTop());
for (let i = 0; i < 12; i += 1) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(60); }
await page.waitForTimeout(300);
console.log('scrollTop после 12×ArrowDown:', await scrollTop());
console.log('фокус:', await page.evaluate(() => {
  const a = document.activeElement;
  const r = a.getBoundingClientRect();
  const vp = [...document.querySelectorAll('[data-slot="scroll-area-viewport"]')][0].getBoundingClientRect();
  return { text: a.textContent?.trim().slice(0, 30), insideViewport: r.top >= vp.top - 1 && r.bottom <= vp.bottom + 1, outline: getComputedStyle(a).outline };
}));

// End — последний элемент виден?
await page.keyboard.press('End');
await page.waitForTimeout(400);
console.log('после End:', await page.evaluate(() => {
  const a = document.activeElement;
  const r = a.getBoundingClientRect();
  const vp = [...document.querySelectorAll('[data-slot="scroll-area-viewport"]')][0].getBoundingClientRect();
  return { text: a.textContent?.trim().slice(0, 30), insideViewport: r.top >= vp.top - 1 && r.bottom <= vp.bottom + 1, scrollTop: Math.round(a.closest('[data-slot="scroll-area-viewport"]')?.scrollTop ?? -1) };
}));

// страница не прокручивается стрелками
const winY = await page.evaluate(() => window.scrollY);
await page.keyboard.press('Home');
await page.waitForTimeout(300);
console.log('window.scrollY не изменился:', winY === await page.evaluate(() => window.scrollY));
await browser.close();
