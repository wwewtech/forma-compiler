import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

/**
 * Verifies the native window theme path without launching the desktop build:
 * the bridge module must call setTheme, and the config must not pin a theme.
 */
const conf = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'));
const windowConf = conf.app.windows[0];
const problems = [];

if ('theme' in windowConf) problems.push(`tauri.conf.json всё ещё фиксирует theme: ${windowConf.theme}`);
if (!windowConf.backgroundColor) problems.push('не задан backgroundColor — окно может мигнуть белым до отрисовки');
if (!windowConf.title) problems.push('не задан заголовок окна');

const capability = JSON.parse(readFileSync('src-tauri/capabilities/default.json', 'utf8'));
if (!capability.permissions.includes('core:window:allow-set-theme')) {
  problems.push('в capabilities нет разрешения core:window:allow-set-theme');
}

const bridge = readFileSync('src/lib/use-native-theme.ts', 'utf8');
if (!bridge.includes('setTheme')) problems.push('мост темы не вызывает setTheme');
if (!bridge.includes('__TAURI_INTERNALS__')) problems.push('нет проверки окружения Tauri');

console.log('theme в конфиге окна:', 'theme' in windowConf ? windowConf.theme : 'не задан (правильно)');
console.log('backgroundColor:', windowConf.backgroundColor);
console.log('заголовок:', windowConf.title);
console.log('разрешение set-theme:', capability.permissions.includes('core:window:allow-set-theme'));
console.log(`\nПРОБЛЕМЫ: ${problems.length}`);
problems.forEach((p) => console.log(' -', p));

// In the browser the theme must still apply instantly to the document.
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.app-header');
const initial = await page.evaluate(() => ({
  dark: document.documentElement.classList.contains('dark'),
  scheme: document.documentElement.style.colorScheme,
  meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
  bg: getComputedStyle(document.body).backgroundColor,
}));
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.getByRole('menuitemradio', { name: /Тёмная/ }).click();
await page.waitForTimeout(400);
const after = await page.evaluate(() => ({
  dark: document.documentElement.classList.contains('dark'),
  scheme: document.documentElement.style.colorScheme,
  meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
  bg: getComputedStyle(document.body).backgroundColor,
}));
console.log('\nсветлая:', JSON.stringify(initial));
console.log('тёмная: ', JSON.stringify(after));
if (after.dark !== true) problems.push('тёмная тема не применилась к документу');
if (after.scheme !== 'dark') problems.push('color-scheme не переключился на dark');
if (after.meta === initial.meta) problems.push('theme-color не обновился');

await browser.close();
console.log(`\nИТОГ: ${problems.length === 0 ? 'тема синхронизирована' : 'есть проблемы'}`);
process.exit(problems.length ? 1 : 0);
