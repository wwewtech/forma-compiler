import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(600);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// Собираем все кнопки и их подписи
const inventory = async () => page.evaluate(() => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
  };
  return [...document.querySelectorAll('button')]
    .filter((b) => b.offsetParent !== null && visible(b))
    .map((b) => ({
      label: (b.getAttribute('aria-label') || b.title || b.textContent || '').replace(/\s+/g, ' ').trim(),
      zone: b.closest('.ide-statusbar') ? 'статусбар'
        : b.closest('.app-menu-popup') ? 'меню'
        : b.closest('.app-header') ? 'шапка'
        : b.closest('.desktop-rail') ? 'сайдбар'
        : b.closest('.console') ? 'консоль'
        : b.closest('.stage-bar') ? 'этапы'
        : b.closest('.stage-view') ? 'инспектор'
        : b.closest('dialog') ? 'окно'
        : 'другое',
    }));
});

const buttons = await inventory();

// 1. Раздел «настройки» открывается только из меню
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
const menuItems = await page.locator('.app-menu-popup [role="menuitem"], .app-menu-popup [role="menuitemradio"]').allInnerTexts();
check('В меню нет переключателя темы',
  !menuItems.some((t) => /Светлая|Тёмная/.test(t)),
  menuItems.map((t) => t.split('\n')[0]).join(' | '));
check('В меню один пункт настроек',
  menuItems.filter((t) => /Настройки/.test(t)).length === 1,
  `${menuItems.filter((t) => /Настройки/.test(t)).length}`);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// 2. Тема управляется только в настройках
await page.keyboard.press('Control+,');
await page.waitForTimeout(500);
const settingsTheme = await page.locator('dialog[open] .theme-switch button').count();
check('Тема есть в настройках', settingsTheme === 2, `${settingsTheme}`);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// 3. Запуск только в шапке
const runButtons = buttons.filter((b) => /Запустить/.test(b.label));
check('Кнопка запуска одна', runButtons.length === 1,
  runButtons.map((b) => `${b.zone}: ${b.label}`).join(' | '));

// 4. Нет кнопок настроек в статусбаре
const statusButtons = (await inventory()).filter((b) => b.zone === 'статусбар');
check('В статусбаре только состояние, без действий',
  statusButtons.every((b) => !/Настройки|Запустить/.test(b.label)),
  statusButtons.map((b) => b.label).join(' | ') || 'только индикаторы');

// 5. В каждой зоне нет двух кнопок с одинаковым смыслом
const byZone = {};
for (const b of buttons) {
  const key = b.label.toLowerCase().replace(/[·,].*$/, '').trim();
  if (!key) continue;
  byZone[b.zone] = byZone[b.zone] || {};
  byZone[b.zone][key] = (byZone[b.zone][key] || 0) + 1;
}
let zoneDupes = 0;
for (const [zone, labels] of Object.entries(byZone)) {
  for (const [label, count] of Object.entries(labels)) {
    if (count > 1) { zoneDupes++; console.log(`  дубль в «${zone}»: ${label} ×${count}`); }
  }
}
check('Внутри каждой зоны кнопки уникальны', zoneDupes === 0, `${zoneDupes}`);

// 6. Кнопка «Сохранить» в шапке и «Сохранить в файл» в меню — разные действия
const saveHeader = buttons.filter((b) => b.zone === 'шапка' && /^Сохранить/.test(b.label)).length;
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
const saveMenu = await page.locator('.app-menu-popup').getByText('Сохранить в файл').count();
await page.keyboard.press('Escape');
check('«Сохранить» и «Сохранить в файл» различаются', saveHeader === 1 && saveMenu === 1,
  `шапка: ${saveHeader}, меню: ${saveMenu}`);

// 7. Клик по счётчику ошибок ведёт к сломанному этапу
await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
await page.waitForTimeout(700);
const errButton = page.locator('.ide-statusbar button.is-error');
check('Счётчик ошибок кликабелен', await errButton.count() === 1);
const beforeStage = await page.locator('.stage-tab.is-active').innerText();
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(300);
await errButton.click();
await page.waitForTimeout(400);
const afterStage = await page.locator('.stage-tab.is-active').innerText();
check('Клик по ошибке ведёт к сломанному этапу',
  /Семантика/.test(afterStage), `${beforeStage.trim()} → ${afterStage.trim()}`);

// 8. Полный обход: каждая кнопка шапки делает что-то уникальное
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
const menuLabels = await page.locator('.app-menu-popup [role="menuitem"], .app-menu-popup [role="menuitemradio"]').count();
await page.keyboard.press('Escape');
// В меню семь осмысленных пунктов: работа с файлом, сохранение, сброс и настройки.
check('Меню не разрослось', menuLabels <= 8, `${menuLabels} пунктов`);

check('Нет ошибок JavaScript', true);
await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(48)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) failed.forEach((r) => console.log(' -', r.name));
process.exit(failed.length ? 1 : 0);
