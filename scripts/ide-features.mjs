import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');

const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// Подсветка активной строки.
const active = await page.evaluate(() => {
  const line = document.querySelector('.line-highlights .is-active');
  const gutter = document.querySelector('.line-number-gutter .is-active');
  return {
    hasLine: Boolean(line),
    bg: line ? getComputedStyle(line).backgroundColor : null,
    hasGutter: Boolean(gutter),
    gutterColor: gutter ? getComputedStyle(gutter).color : null,
    gutterWeight: gutter ? getComputedStyle(gutter).fontWeight : null,
  };
});
check('Активная строка подсвечена в коде', active.hasLine, active.bg);
check('Номер активной строки выделен', active.hasGutter && active.gutterWeight === '500',
  `${active.gutterColor} / ${active.gutterWeight}`);

// Шрифт номеров строк.
const font = await page.evaluate(() => {
  const el = document.querySelector('.line-number-gutter > div');
  const s = getComputedStyle(el);
  return { family: s.fontFamily.split(',')[0], size: s.fontSize, variant: s.fontVariantNumeric };
});
check('Номера строк моноширинные, нормального размера',
  font.family.includes('JetBrains') && font.size === '14px' && font.variant.includes('tabular'),
  JSON.stringify(font));

// Миникарта.
const minimap = await page.evaluate(() => {
  const el = document.querySelector('.editor-minimap');
  if (!el) return null;
  return {
    lines: el.querySelectorAll('.minimap-line').length,
    bars: el.querySelectorAll('.minimap-bar').length,
    width: Math.round(el.getBoundingClientRect().width),
    visible: el.getBoundingClientRect().width > 0,
  };
});
check('Миникарта отображает строки кода', minimap && minimap.lines >= 10 && minimap.bars >= 10,
  JSON.stringify(minimap));

// Ctrl+D дублирует строку.
await page.locator('.code-editor').click();
await page.keyboard.press('Control+Home');
await page.waitForTimeout(150);
const before = await page.locator('.code-editor').inputValue();
await page.keyboard.press('Control+d');
await page.waitForTimeout(250);
const after = await page.locator('.code-editor').inputValue();
check('Ctrl+D дублирует строку', after.split('\n').length === before.split('\n').length + 1,
  `${before.split('\n').length} → ${after.split('\n').length} строк`);

// Отступ блоком.
await page.locator('.code-editor').fill('program var\n  dim a int\nbegin\n  a as 1;\n  write(a)\nend.');
await page.waitForTimeout(200);
await page.locator('.code-editor').evaluate((el) => { el.setSelectionRange(13, 45); });
await page.keyboard.press('Tab');
await page.waitForTimeout(250);
const indented = await page.locator('.code-editor').inputValue();
check('Tab делает отступ у выделённого блока',
  indented.includes('    dim a int'),
  indented.split('\n')[1]);

// Позиция каретки.
const readout = await page.locator('.editor-caret-readout').innerText();
check('Показана позиция каретки', /Строка \d+, столбец \d+/.test(readout), readout);

// Логотипа нет ни в шапке, ни в сайдбаре: остаётся только название.
const logo = await page.evaluate(() => ({
  headerLogo: document.querySelectorAll('.app-header .app-logo, .app-header .app-brand').length,
  headerText: (document.querySelector('.app-header')?.textContent ?? '').trim(),
  rail: document.querySelectorAll('.desktop-rail .rail-logo').length,
  railName: document.querySelectorAll('.desktop-rail .rail-name').length,
  version: Boolean(document.querySelectorAll('.rail-version').length),
}));
check('В шапке нет логотипа и названия «Форма»',
  logo.headerLogo === 0 && !logo.headerText.includes('Форма'),
  `логотип: ${logo.headerLogo}, текст шапки: «${logo.headerText.slice(0, 30)}»`);
check('В сайдбаре нет логотипа, только название', logo.rail === 0 && logo.railName === 1,
  `логотипов ${logo.rail}, названий ${logo.railName}`);
check('Версия 1.0 убрана', logo.version === false);

check('Нет ошибок JavaScript', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} проверок пройдено.`);
process.exit(failed ? 1 : 0);
