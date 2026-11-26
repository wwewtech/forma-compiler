import { chromium } from 'playwright';

const shots = process.argv.slice(2);
const base = 'http://127.0.0.1:4173/';

const browser = await chromium.launch();

async function capture(name, width, height, theme = 'light', actions) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    colorScheme: theme,
  });
  const page = await context.newPage();
  await page.addInitScript((mode) => {
    localStorage.setItem('forma.settings.v1', JSON.stringify({
      theme: mode, fontSize: 14, lineNumbers: true, wordWrap: false,
    }));
  }, theme);
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  if (actions) await actions(page);
  await page.screenshot({ path: `shots/${name}.png` });
  await context.close();
  console.log('captured', name);
}

await capture('01-light-lexer', 1600, 1000, 'light');

await capture('02-dark-interpreter', 1600, 1000, 'dark', async (page) => {
  await page.getByRole('tab', { name: /Выполнение/ }).click();
  await page.waitForTimeout(700);
});

await capture('03-semantic', 1600, 1000, 'light', async (page) => {
  await page.getByRole('tab', { name: /Семантика/ }).click();
  await page.waitForTimeout(500);
});

await capture('04-syntax-tree', 1600, 1000, 'light', async (page) => {
  await page.getByRole('tab', { name: /Синтаксис/ }).click();
  await page.waitForTimeout(600);
});

await capture('05-error-program', 1600, 1000, 'light', async (page) => {
  await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
  await page.waitForTimeout(800);
});

await capture('06-narrow', 1100, 900, 'light');

await capture('07-mobile', 420, 900, 'light');

await capture('08-menu', 1600, 1000, 'light', async (page) => {
  await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
  await page.waitForTimeout(500);
});

await browser.close();
if (shots.length) console.log(shots);
