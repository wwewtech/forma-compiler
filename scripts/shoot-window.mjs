import { chromium } from 'playwright';

/**
 * Снимок окна приложения целиком — так, как его видит человек в настольной сборке.
 * Кадр используется в README и в релизе.
 */
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await context.newPage();
await page.addInitScript(() => {
  localStorage.setItem('forma.settings.v1', JSON.stringify({
    theme: 'light', fontSize: 14, lineNumbers: true, wordWrap: false,
    minimap: true, activeLineHighlight: true, autoRun: false,
    showPipelineStatus: true, indentSize: 2, tabSize: 2,
  }));
  localStorage.removeItem('forma.workspace.v1');
});

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(900);

// Чистый кадр: без уведомлений и фокусных обводок.
await page.evaluate(() => {
  document.querySelectorAll('.toast').forEach((el) => el.remove());
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
});
await page.waitForTimeout(400);

await page.screenshot({ path: 'shots/desktop-window.png' });
console.log('shots/desktop-window.png обновлён');

await browser.close();
