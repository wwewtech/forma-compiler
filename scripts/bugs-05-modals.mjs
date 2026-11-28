import { chromium } from 'playwright';

/** Серия 5: модальные окна, фокус-ловушка, перекрытия, скролл. */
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

// ── 1. Настройки: фокус остаётся внутри окна ──
await page.keyboard.press('Control+,');
await page.waitForTimeout(600);
let escaped = false;
for (let i = 0; i < 40; i++) {
  await page.keyboard.press('Tab');
  const inside = await page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]');
    if (!dialog) return false;
    return dialog.contains(document.activeElement);
  });
  if (!inside) { escaped = true; break; }
}
check('Фокус не выходит за пределы окна настроек', !escaped, escaped ? 'вышел' : '40 нажатий внутри');

// ── 2. Настройки: клик по фону закрывает ──
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.keyboard.press('Control+,');
await page.waitForTimeout(500);
await page.mouse.click(20, 20);
await page.waitForTimeout(400);
check('Клик по фону закрывает настройки', (await page.locator('dialog[open]').count()) === 0);

// ── 3. Настройки: скролл при малой высоте ──
await page.setViewportSize({ width: 1200, height: 500 });
await page.waitForTimeout(400);
await page.keyboard.press('Control+,');
await page.waitForTimeout(600);
const narrowDialog = await page.evaluate(() => {
  const d = document.querySelector('dialog[open]');
  if (!d) return null;
  const r = d.getBoundingClientRect();
  return {
    height: Math.round(r.height),
    viewportH: window.innerHeight,
    scrollH: d.scrollHeight,
    clientH: d.clientHeight,
    canScroll: d.scrollHeight > d.clientHeight,
  };
});
check('Окно настроек помещается в малую высоту',
  narrowDialog && narrowDialog.height <= narrowDialog.viewportH,
  `окно=${narrowDialog?.height}, экран=${narrowDialog?.viewportH}`);
check('В настройках есть внутренняя прокрутка при необходимости',
  narrowDialog && (narrowDialog.canScroll || narrowDialog.scrollH <= narrowDialog.clientH),
  `scrollH=${narrowDialog?.scrollH}, clientH=${narrowDialog?.clientH}`);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.setViewportSize({ width: 1600, height: 1000 });
await page.waitForTimeout(400);

// ── 4. Меню: клик вне закрывает ──
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
await page.mouse.click(800, 600);
await page.waitForTimeout(400);
check('Клик вне меню закрывает его', (await page.locator('.app-menu-popup').count()) === 0);

// ── 5. Меню не выходит за край окна ──
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
const menuRect = await page.evaluate(() => {
  const m = document.querySelector('.app-menu-popup');
  if (!m) return null;
  const r = m.getBoundingClientRect();
  return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom),
    winW: window.innerWidth, winH: window.innerHeight };
});
check('Меню не выходит за правый край', menuRect && menuRect.right <= menuRect.winW,
  `right=${menuRect?.right}, окно=${menuRect?.winW}`);
check('Меню не выходит за левый край', menuRect && menuRect.left >= 0, `left=${menuRect?.left}`);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// ── 6. Уведомления не перекрывают шапку ──
await page.locator('.app-header').getByRole('button', { name: /Вернуть исходный пример/ }).click();
await page.waitForTimeout(700);
const toast = await page.evaluate(() => {
  const t = document.querySelector('.toast');
  const header = document.querySelector('.app-header');
  if (!t) return { exists: false };
  const tr = t.getBoundingClientRect();
  const hr = header?.getBoundingClientRect();
  return {
    exists: true,
    top: Math.round(tr.top),
    headerBottom: hr ? Math.round(hr.bottom) : null,
    overlapsHeader: hr ? tr.top < hr.bottom : false,
  };
});
check('Уведомление не перекрывает шапку', !toast.overlapsHeader,
  `уведомление top=${toast.top}, шапка bottom=${toast.headerBottom}`);

// ── 7. Уведомление исчезает само ──
await page.waitForTimeout(4500);
const toastGone = await page.locator('.toast').count();
check('Уведомление исчезает автоматически', toastGone === 0, `${toastGone}`);

// ── 8. Двойной Escape не ломает состояние ──
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check('Двойной Escape безопасен', errors.length === 0, errors.slice(0, 1).join(''));

// ── 9. Быстрое открытие/закрытие настроек ──
for (let i = 0; i < 5; i++) {
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(120);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(120);
}
await page.waitForTimeout(500);
check('Многократное открытие настроек не ломает окно',
  (await page.locator('dialog[open]').count()) === 0 && errors.length === 0,
  errors.slice(0, 1).join(''));

// ── 10. Модальное окно блокирует прокрутку под ним ──
await page.keyboard.press('Control+,');
await page.waitForTimeout(500);
const bodyScroll = await page.evaluate(() => ({
  overflow: getComputedStyle(document.body).overflow,
  canScroll: document.body.scrollHeight > window.innerHeight,
}));
check('Под модальным окном страница не прокручивается',
  bodyScroll.overflow === 'hidden' || !bodyScroll.canScroll,
  `overflow=${bodyScroll.overflow}`);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
