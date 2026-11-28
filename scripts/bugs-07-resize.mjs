import { chromium } from 'playwright';

/** Серия 7: ресайзы, адаптивность, переполнения на разных экранах. */
const browser = await chromium.launch();
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── Прогон по всем разрешениям ──
for (const [w, h] of [[1920, 1080], [1600, 1000], [1440, 900], [1280, 800], [1024, 768], [900, 700], [768, 1024]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(800);

  const layout = await page.evaluate(() => ({
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    overflowY: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    headerH: Math.round(document.querySelector('.app-header')?.getBoundingClientRect().height ?? 0),
    statusH: Math.round(document.querySelector('.ide-statusbar')?.getBoundingClientRect().height ?? 0),
    editorVisible: (document.querySelector('.editor-pane')?.getBoundingClientRect().width ?? 0) > 0,
    stageVisible: (document.querySelector('.inspector-pane')?.getBoundingClientRect().width ?? 0) > 0,
  }));

  check(`${w}×${h}: без горизонтального переполнения`, layout.overflowX <= 1, `${layout.overflowX}px`);
  check(`${w}×${h}: без вертикального переполнения`, layout.overflowY <= 1, `${layout.overflowY}px`);
  check(`${w}×${h}: шапка не выше 48px`, layout.headerH <= 48, `${layout.headerH}px`);
  check(`${w}×${h}: статусбар не выше 32px`, layout.statusH <= 32, `${layout.statusH}px`);
  check(`${w}×${h}: редактор и панель видны`, layout.editorVisible && layout.stageVisible);
  check(`${w}×${h}: нет ошибок JS`, errors.length === 0, errors.slice(0, 1).join(''));

  await page.close();
}

// ── Ресайз боковой панели: пределы ──
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(700);

const railBefore = await page.evaluate(() => Math.round(document.querySelector('.desktop-rail').getBoundingClientRect().width));
const railHandle = page.locator('.rail-resizer');
const rbox = await railHandle.boundingBox();
if (rbox) {
  // Тянем далеко влево — не должна уйти в ноль
  await page.mouse.move(rbox.x + rbox.width / 2, rbox.y + 300);
  await page.mouse.down();
  await page.mouse.move(10, rbox.y + 300, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(400);
}
const railMin = await page.evaluate(() => Math.round(document.querySelector('.desktop-rail').getBoundingClientRect().width));
check('Боковая панель не сжимается ниже минимума', railMin >= 180, `${railBefore} → ${railMin}px`);

if (rbox) {
  // Тянем далеко вправо — не должна съесть весь экран
  const rbox2 = await page.locator('.rail-resizer').boundingBox();
  await page.mouse.move(rbox2.x + rbox2.width / 2, rbox2.y + 300);
  await page.mouse.down();
  await page.mouse.move(1400, rbox2.y + 300, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(400);
}
const railMax = await page.evaluate(() => Math.round(document.querySelector('.desktop-rail').getBoundingClientRect().width));
check('Боковая панель не растягивается больше максимума', railMax <= 500, `${railMax}px`);
check('После растяжения редактор остаётся видимым',
  await page.evaluate(() => (document.querySelector('.editor-pane')?.getBoundingClientRect().width ?? 0) > 100));

// ── Двойной клик сбрасывает ширину сайдбара ──
await page.locator('.rail-resizer').dblclick();
await page.waitForTimeout(400);
const railReset = await page.evaluate(() => Math.round(document.querySelector('.desktop-rail').getBoundingClientRect().width));
check('Двойной клик сбрасывает ширину сайдбара', Math.abs(railReset - railBefore) <= 4, `${railReset}px (было ${railBefore})`);

// ── Клавиатурный ресайз ──
await page.locator('.rail-resizer').focus();
const beforeKey = await page.evaluate(() => Math.round(document.querySelector('.desktop-rail').getBoundingClientRect().width));
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(300);
const afterKey = await page.evaluate(() => Math.round(document.querySelector('.desktop-rail').getBoundingClientRect().width));
check('Стрелка меняет ширину сайдбара', afterKey > beforeKey, `${beforeKey} → ${afterKey}px`);

// ── Свёрнутая панель не занимает место ──
await page.locator('.app-header').getByRole('button', { name: /Скрыть боковую панель/ }).click();
await page.waitForTimeout(500);
const railHidden = await page.evaluate(() => {
  const rail = document.querySelector('.desktop-rail');
  return rail ? Math.round(rail.getBoundingClientRect().width) : 0;
});
check('Свёрнутая панель не занимает ширину', railHidden === 0, `${railHidden}px`);
await page.locator('.app-header').getByRole('button', { name: /Показать боковую панель/ }).click();
await page.waitForTimeout(500);
check('Панель возвращается', await page.evaluate(() => (document.querySelector('.desktop-rail')?.getBoundingClientRect().width ?? 0) > 100));

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
