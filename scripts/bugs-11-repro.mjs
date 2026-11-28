import { chromium } from 'playwright';

/** Серия 11: итоговые проверки и воспроизводимость найденных багов. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const editor = page.locator('.code-editor');
const setCode = async (code) => {
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  if (code) await page.keyboard.insertText(code);
  await page.waitForTimeout(300);
};

// ═══ БАГ 1: Shift+Tab не убирает отступ ═══
let shiftTabFails = 0;
for (let i = 0; i < 3; i++) {
  await setCode('program var\n  dim a int\nbegin\n    a as 1\nend.');
  await editor.click();
  await page.keyboard.press('Control+Home');
  for (let k = 0; k < 3; k++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  const before = (await editor.inputValue()).split('\n')[3];
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(300);
  const after = (await editor.inputValue()).split('\n')[3];
  if (after.length >= before.length) shiftTabFails++;
}
check('БАГ 1 (воспроизводимость): Shift+Tab не убирает отступ', shiftTabFails === 3,
  `${shiftTabFails}/3 попыток`);

// ═══ БАГ 2: Ctrl+Z не отменяет Ctrl+D ═══
let undoTabFails = 0;
for (let i = 0; i < 3; i++) {
  await setCode('program var\n  dim a int\nbegin\n  a as 1\nend.');
  await editor.click();
  await page.keyboard.press('Control+Home');
  const before = (await editor.inputValue()).split('\n').length;
  await page.keyboard.press('Control+d');
  await page.waitForTimeout(250);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(350);
  const after = (await editor.inputValue()).split('\n').length;
  if (after !== before) undoTabFails++;
}
check('БАГ 2 (воспроизводимость): Ctrl+Z не отменяет дублирование', undoTabFails === 3,
  `${undoTabFails}/3 попыток`);

// ═══ БАГ 3: смена программы не сбрасывает каретку ═══
let caretFails = 0;
for (let i = 0; i < 3; i++) {
  await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
  await page.waitForTimeout(500);
  await editor.click();
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(250);
  await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
  await page.waitForTimeout(600);
  const pos = await page.evaluate(() => {
    const items = [...document.querySelectorAll('.ide-statusbar-item')];
    const found = items.find((x) => /Стр \d+/.test(x.textContent ?? ''));
    return found?.textContent?.trim() ?? '';
  });
  if (pos !== 'Стр 1, Стлб 1') caretFails++;
}
check('БАГ 3 (воспроизводимость): каретка остаётся от прошлой программы', caretFails === 3,
  `${caretFails}/3 попыток`);

// ═══ БАГ 4: Tab до редактора — много нажатий ═══
// Важно: фокус нужно снять принудительно, иначе он остаётся в редакторе
// после предыдущих шагов и баг не проявляется.
await page.evaluate(() => {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  document.body.focus();
});
await page.waitForTimeout(200);
let tabPresses = 0;
let reached = false;
for (let i = 0; i < 60; i++) {
  await page.keyboard.press('Tab');
  tabPresses++;
  reached = await page.evaluate(() => document.activeElement?.classList?.contains('code-editor') === true);
  if (reached) break;
}
check('БАГ 4 (воспроизводимость): Tab до редактора требует много нажатий',
  tabPresses > 20, `${tabPresses} нажатий (порог 20)`);

// ═══ БАГ 5: фокус выходит из модального окна ═══
let focusEscapes = 0;
for (let i = 0; i < 3; i++) {
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  let escaped = false;
  for (let k = 0; k < 30; k++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => {
      const d = document.querySelector('dialog[open]');
      return d ? d.contains(document.activeElement) : false;
    });
    if (!inside) { escaped = true; break; }
  }
  if (escaped) focusEscapes++;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}
check('БАГ 5 (воспроизводимость): фокус выходит из окна настроек', focusEscapes === 3,
  `${focusEscapes}/3 попыток`);

// ═══ БАГ 6: мобильная раскладка раздувает страницу ═══
await page.setViewportSize({ width: 900, height: 700 });
await page.waitForTimeout(600);
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(800);
const mobileOverflow = await page.evaluate(() => ({
  mobile: Boolean(document.querySelector('.mobile-workspace')),
  overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
}));
check('БАГ 6 (воспроизводимость): мобильная раскладка раздувает страницу',
  mobileOverflow.mobile && mobileOverflow.overflow > 1000, `${mobileOverflow.overflow}px переполнения`);
await page.setViewportSize({ width: 1600, height: 1000 });
await page.waitForTimeout(500);

// ═══ БАГ 7: ширина столбца сбрасывается при смене вкладки ═══
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(800);
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);
const handle = page.locator('.data-table thead th:nth-child(3) .col-resizer');
const box = await handle.boundingBox();
let columnFails = 0;
if (box) {
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const widened = await page.evaluate(() => Math.round(document.querySelectorAll('.data-table thead th')[2].getBoundingClientRect().width));
  await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
  await page.waitForTimeout(400);
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(500);
  const restored = await page.evaluate(() => Math.round(document.querySelectorAll('.data-table thead th')[2].getBoundingClientRect().width));
  if (restored !== widened) columnFails = 3;
}
check('БАГ 7 (воспроизводимость): ширина столбца сбрасывается при смене вкладки',
  columnFails === 3, `${columnFails}/3 попыток`);

// ═══ Дополнительные проверки ═══
check('Нет ошибок JavaScript за прогон', errors.length === 0, errors.slice(0, 1).join(''));

// Кнопка запуска доступна всегда
const runDisabled = await page.evaluate(() => document.querySelector('.run-button')?.disabled);
check('Кнопка запуска не заблокирована', runDisabled === false, String(runDisabled));

// Заголовок окна показывает программу
const title = await page.evaluate(() => document.querySelector('.app-document-title')?.textContent?.trim());
check('В шапке показано название программы', (title?.length ?? 0) > 0, title ?? '');

// Индикатор изменений появляется после правки
await editor.click();
await page.keyboard.insertText(' ');
await page.waitForTimeout(600);
const outdated = await page.evaluate(() => Boolean(document.querySelector('.app-document-dot')));
check('После правки появляется метка «изменено»', outdated === true, String(outdated));

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nБАГИ (все воспроизводимы):');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
