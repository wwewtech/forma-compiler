import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

/**
 * Снимки «до/после» дефекта 6 при 900x700.
 * «До» воспроизводится внедрением исходного медиазапроса поверх текущего CSS.
 *
 * Запуск: bun scripts/m06-shots.mjs
 */

const BASE = 'http://127.0.0.1:4173/';
const OUT = 'shots';
mkdirSync(OUT, { recursive: true });

const ORIGINAL_MOBILE_CSS = `
@media (max-width: 1023px) {
  body { overflow: auto; }
  .app-shell { height: auto; min-height: 100dvh; }
  .app-body { flex-direction: column; overflow: visible; min-height: auto; }
  .workspace-shell { height: auto; overflow: visible; min-height: auto; }
  .workspace-main { overflow: visible; min-height: auto; }
}
`;

const browser = await chromium.launch();

const shoot = async (injectOriginal, prefix) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  if (injectOriginal) await page.addStyleTag({ content: ORIGINAL_MOBILE_CSS });
  await page.waitForTimeout(500);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/${prefix}-900-top.png` });

  // Прокручиваем колонку/документ до панели этапов.
  await page.evaluate((legacy) => {
    const mws = document.querySelector('.mobile-workspace');
    if (legacy) window.scrollTo(0, document.documentElement.scrollHeight);
    else if (mws) mws.scrollTop = mws.scrollHeight;
  }, injectOriginal);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${prefix}-900-stages.png` });

  const m = await page.evaluate(() => ({
    overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    doc: document.documentElement.scrollHeight,
    tableScrolls: (() => {
      const s = document.querySelector('.table-scroll');
      return s ? s.scrollHeight > s.clientHeight : null;
    })(),
  }));
  console.log(`${prefix}: overflow=${m.overflow}, doc=${m.doc}, tableScrolls=${m.tableScrolls}`);
  await page.close();
};

await shoot(true, '06-before');
await shoot(false, '06-after');
await browser.close();
