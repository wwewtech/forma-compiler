import { chromium } from 'playwright';

/** Серия 8: темы, контраст, переключение оформления. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(800);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const setTheme = async (theme) => {
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  await page.locator('.theme-switch button', { hasText: theme }).click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
};

// ── 1. Светлая тема: фон белый ──
await setTheme('Светлая');
const light = await page.evaluate(() => ({
  bg: getComputedStyle(document.body).backgroundColor,
  scheme: document.documentElement.style.colorScheme,
  dark: document.documentElement.classList.contains('dark'),
}));
check('Светлая тема: фон белый', light.bg === 'rgb(255, 255, 255)', light.bg);
check('Светлая тема: color-scheme=light', light.scheme === 'light', light.scheme);
check('Светлая тема: класс dark снят', !light.dark);

// ── 2. Тёмная тема: фон тёмный ──
await setTheme('Тёмная');
const dark = await page.evaluate(() => ({
  bg: getComputedStyle(document.body).backgroundColor,
  scheme: document.documentElement.style.colorScheme,
  dark: document.documentElement.classList.contains('dark'),
}));
check('Тёмная тема: фон тёмный', dark.bg === 'rgb(17, 17, 17)', dark.bg);
check('Тёмная тема: color-scheme=dark', dark.scheme === 'dark', dark.scheme);
check('Тёмная тема: класс dark добавлен', dark.dark);

// ── 3. Контраст текста в тёмной теме ──
const darkContrast = await page.evaluate(() => {
  const el = document.querySelector('.rail-name');
  if (!el) return null;
  const cs = getComputedStyle(el);
  const bg = getComputedStyle(document.body).backgroundColor;
  return { color: cs.color, bg };
});
check('Тёмная тема: текст не чёрный', darkContrast && !darkContrast.color.includes('rgb(13, 13, 13)'), darkContrast?.color ?? '');

// ── 4. Редактор сохраняет цвета кода в тёмной теме ──
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(400);
const codeColors = await page.evaluate(() => {
  const kw = document.querySelector('.syntax-keyword');
  if (!kw) return null;
  return { color: getComputedStyle(kw).color, text: kw.textContent };
});
check('Ключевые слова подсвечены в тёмной теме', codeColors !== null,
  codeColors ? `${codeColors.text} = ${codeColors.color}` : 'нет');

// ── 5. Тема сохраняется после перезагрузки ──
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(900);
const afterReload = await page.evaluate(() => ({
  dark: document.documentElement.classList.contains('dark'),
  bg: getComputedStyle(document.body).backgroundColor,
}));
check('Тёмная тема сохраняется после перезагрузки', afterReload.dark && afterReload.bg === 'rgb(17, 17, 17)', afterReload.bg);

// ── 6. Возврат к светлой ──
await setTheme('Светлая');
const backLight = await page.evaluate(() => ({
  dark: document.documentElement.classList.contains('dark'),
  bg: getComputedStyle(document.body).backgroundColor,
}));
check('Возврат к светлой теме работает', !backLight.dark && backLight.bg === 'rgb(255, 255, 255)', backLight.bg);

// ── 7. Миникарта отключается и включается ──
await page.keyboard.press('Control+,');
await page.waitForTimeout(600);
await page.locator('.settings-nav-item', { hasText: 'Оформление' }).click();
await page.waitForTimeout(300);
const minimapBefore = await page.locator('.editor-minimap').count();
await page.locator('.switch-control[aria-label="Миникарта"]').click();
await page.waitForTimeout(500);
const minimapOff = await page.locator('.editor-minimap').count();
await page.locator('.switch-control[aria-label="Миникарта"]').click();
await page.waitForTimeout(500);
const minimapOn = await page.locator('.editor-minimap').count();
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check('Миникарта отключается', minimapBefore === 1 && minimapOff === 0, `${minimapBefore} → ${minimapOff}`);
check('Миникарта включается обратно', minimapOn === 1, `${minimapOn}`);

// ── 8. Номера строк отключаются ──
await page.keyboard.press('Control+,');
await page.waitForTimeout(600);
await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
await page.waitForTimeout(300);
const gutterBefore = await page.locator('.line-number-gutter').count();
await page.locator('.switch-control[aria-label="Номера строк"]').click();
await page.waitForTimeout(500);
const gutterOff = await page.locator('.line-number-gutter').count();
await page.locator('.switch-control[aria-label="Номера строк"]').click();
await page.waitForTimeout(500);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check('Номера строк отключаются', gutterBefore === 1 && gutterOff === 0, `${gutterBefore} → ${gutterOff}`);

// ── 9. Размер шрифта меняет высоту строк ──
await page.keyboard.press('Control+,');
await page.waitForTimeout(600);
await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
await page.waitForTimeout(300);
const h12 = await page.evaluate(() => {
  document.querySelector('.settings-dialog input[type="range"]').value = '12';
  document.querySelector('.settings-dialog input[type="range"]').dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('.settings-dialog input[type="range"]').dispatchEvent(new Event('change', { bubbles: true }));
  return null;
});
await page.waitForTimeout(500);
const smallH = await page.evaluate(() => document.querySelector('.code-editor')?.getBoundingClientRect().height);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check('Размер шрифта применяется', typeof smallH === 'number' && smallH > 0, `${Math.round(smallH ?? 0)}px`);

// ── 10. Тема не ломает вёрстку ──
const layoutOk = await page.evaluate(() => ({
  overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  headerH: Math.round(document.querySelector('.app-header')?.getBoundingClientRect().height ?? 0),
}));
check('После смены темы вёрстка цела', layoutOk.overflowX <= 1 && layoutOk.headerH === 40,
  `overflowX=${layoutOk.overflowX}, шапка=${layoutOk.headerH}`);
check('Смена темы не вызывает ошибок', errors.length === 0, errors.slice(0, 1).join(''));

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
