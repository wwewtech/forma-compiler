import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(700);
await page.evaluate(() => { document.activeElement?.blur(); document.body.focus(); });
await page.waitForTimeout(200);

const path = [];
for (let i = 1; i <= 14; i += 1) {
  await page.keyboard.press('Tab');
  const a = await page.evaluate(() => {
    const el = document.activeElement;
    return {
      isEditor: el?.classList?.contains('code-editor') === true,
      label: (el?.getAttribute?.('aria-label') || el?.getAttribute?.('title') || el?.textContent || '').trim().slice(0, 46),
      cls: String(el?.className ?? '').slice(0, 40),
      tag: el?.tagName,
      tabIdx: el?.tabIndex,
    };
  });
  path.push(`${i}. ${a.tag}${a.isEditor ? ' [code-editor]' : ''} «${a.label}» tabIndex=${a.tabIdx} cls="${a.cls}"`);
  if (a.isEditor) break;
}
console.log(path.join('\n'));
await browser.close();
