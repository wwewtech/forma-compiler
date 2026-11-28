import { chromium } from 'playwright';

/** Серия 4: клавиатура, фокус, доступность, горячие клавиши. */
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

const pressGlobal = async (key) => {
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await page.keyboard.press(key);
  await page.waitForTimeout(500);
};

// ── 1. Tab доходит до редактора ──
await page.evaluate(() => document.body.focus());
let tabCount = 0;
for (let i = 0; i < 30; i++) {
  await page.keyboard.press('Tab');
  tabCount++;
  const focused = await page.evaluate(() => document.activeElement?.classList?.contains('code-editor'));
  if (focused) break;
}
check('Tab доходит до редактора кода', tabCount < 30, `${tabCount} нажатий`);

// ── 2. Ctrl+Enter запускает программу даже из правой панели ──
await page.locator('.inspector-pane').click({ position: { x: 400, y: 400 } });
await page.waitForTimeout(300);
const stepsBefore = await page.evaluate(() => document.querySelector('.ide-statusbar')?.textContent ?? '');
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(700);
const stepsAfter = await page.evaluate(() => document.querySelector('.ide-statusbar')?.textContent ?? '');
check('Ctrl+Enter работает из правой панели', stepsBefore !== stepsAfter || stepsAfter.includes('шагов'));

// ── 3. Escape закрывает меню ──
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
check('Escape закрывает меню', (await page.locator('.app-menu-popup').count()) === 0);

// ── 4. Escape закрывает настройки ──
await page.keyboard.press('Control+,');
await page.waitForTimeout(500);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check('Escape закрывает настройки', (await page.locator('dialog[open]').count()) === 0);

// ── 5. F1 открывает настройки ──
await pressGlobal('F1');
const f1Open = await page.locator('dialog[open]').count();
check('F1 открывает настройки', f1Open === 1, `${f1Open}`);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// ── 6. Все горячие клавиши из списка работают ──
const shortcuts = [
  { key: 'Control+n', name: 'Ctrl+N (новая программа)' },
  { key: 'Control+o', name: 'Ctrl+O (открыть файл)' },
];
for (const sc of shortcuts) {
  await pressGlobal(sc.key);
  const dialogOpened = await page.locator('input[type="file"]').count();
  check(`${sc.name} обрабатывается`, errors.length === 0, errors.slice(0, 1).join(''));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
}

// ── 7. Фокус виден на кнопках ──
await page.evaluate(() => document.querySelector('.app-header button')?.focus());
await page.waitForTimeout(300);
const focusRing = await page.evaluate(() => {
  const btn = document.querySelector('.app-header button');
  if (!btn) return null;
  const cs = getComputedStyle(btn);
  return { outline: cs.outlineWidth, boxShadow: cs.boxShadow };
});
check('У кнопки шапки виден фокус', focusRing && (focusRing.outline !== '0px' || focusRing.boxShadow !== 'none'),
  JSON.stringify(focusRing));

// ── 8. Все интерактивные элементы доступны с клавиатуры ──
const unreachable = await page.evaluate(() => {
  const bad = [];
  for (const el of document.querySelectorAll('button, [role="button"], [tabindex]')) {
    const ti = el.getAttribute('tabindex');
    if (ti === '-1') continue;
    if (el.tagName === 'BUTTON' && !el.disabled) continue;
    if (ti === null) bad.push((el.className || el.tagName).toString().slice(0, 30));
  }
  return bad.slice(0, 5);
});
check('Нет интерактивных элементов без tabindex', unreachable.length === 0,
  unreachable.join(', ') || 'все доступны');

// ── 9. aria-label у иконочных кнопок ──
const unlabeled = await page.evaluate(() => {
  const bad = [];
  for (const btn of document.querySelectorAll('button')) {
    const text = (btn.textContent ?? '').trim();
    const label = btn.getAttribute('aria-label') || btn.getAttribute('title');
    if (!text && !label) bad.push(String(btn.className).split(' ')[0] || 'button');
  }
  return bad.slice(0, 5);
});
check('У всех иконочных кнопок есть подпись', unlabeled.length === 0,
  unlabeled.join(', ') || 'все подписаны');

// ── 10. Роли ARIA у вкладок ──
const tabsAria = await page.evaluate(() => {
  const tabs = [...document.querySelectorAll('.stage-tab')];
  return tabs.map((t) => ({
    role: t.getAttribute('role'),
    selected: t.getAttribute('aria-selected'),
  }));
});
check('Вкладки этапов имеют role=tab', tabsAria.every((t) => t.role === 'tab'), `${tabsAria.length} вкладок`);
check('У вкладок выставлен aria-selected', tabsAria.every((t) => t.selected !== null));

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
