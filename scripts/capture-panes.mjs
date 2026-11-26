import { chromium } from 'playwright';

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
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
await page.waitForTimeout(700);

const pane = page.locator('.inspector-pane');

// Таблицы лексера
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(300);
await page.locator('.segmented-tabs button', { hasText: 'Таблицы' }).click();
await page.waitForTimeout(700);
await pane.screenshot({ path: 'videos/forma-tour/assets/pane-tables.png' });
console.log('pane-tables');

// Дерево разбора
await page.locator('.stage-tab', { hasText: /Синтаксис/ }).click();
await page.waitForTimeout(500);
await page.locator('.toolbar-controls .text-button', { hasText: 'Развернуть' }).click();
await page.waitForTimeout(700);
await pane.screenshot({ path: 'videos/forma-tour/assets/pane-tree.png' });
console.log('pane-tree');

// Семантика
await page.locator('.stage-tab', { hasText: /Семантика/ }).click();
await page.waitForTimeout(600);
await pane.screenshot({ path: 'videos/forma-tour/assets/pane-semantic.png' });
console.log('pane-semantic');

await browser.close();
