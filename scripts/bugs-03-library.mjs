import { chromium } from 'playwright';

/** Серия 3: библиотека программ, поиск, переключение, состояние. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── 1. Все пресеты открываются без ошибок ──
const presets = await page.evaluate(() =>
  [...document.querySelectorAll('[data-preset-id]')].map((e) => e.getAttribute('data-preset-id')),
);
check('В библиотеке 35 программ', presets.length === 35, `${presets.length}`);

const brokenPresets = [];
for (const id of presets) {
  await page.locator(`[data-preset-id="${id}"]`).click();
  await page.waitForTimeout(250);
  const code = await page.locator('.code-editor').inputValue();
  if (!code || code.trim().length < 10) brokenPresets.push(id);
}
check('Все программы загружаются в редактор', brokenPresets.length === 0,
  brokenPresets.length ? brokenPresets.join(', ') : `${presets.length} проверено`);

// ── 2. Поиск по названию ──
await page.locator('.rail-search input').fill('Евклид');
await page.waitForTimeout(400);
const evclid = await page.locator('.program-item').count();
check('Поиск «Евклид» находит одну программу', evclid === 1, `${evclid}`);

// ── 3. Поиск по описанию ──
await page.locator('.rail-search input').fill('факториал');
await page.waitForTimeout(400);
const factorial = await page.locator('.program-item').count();
check('Поиск по слову из описания работает', factorial >= 1, `${factorial}`);

// ── 4. Поиск без учёта регистра ──
await page.locator('.rail-search input').fill('ЕВКЛИД');
await page.waitForTimeout(400);
const upper = await page.locator('.program-item').count();
check('Поиск не зависит от регистра', upper === 1, `${upper}`);

// ── 5. Очистка поиска возвращает все ──
await page.locator('.rail-search input').fill('');
await page.waitForTimeout(400);
const all = await page.locator('.program-item').count();
check('Очистка поиска возвращает 35 программ', all === 35, `${all}`);

// ── 6. Счётчик в сайдбаре совпадает с реальным числом ──
const railCount = await page.evaluate(() => {
  const text = document.querySelector('.rail-body')?.textContent ?? '';
  const matches = text.match(/(\d+)\s*(программ|примеров)/);
  return { badge: matches ? Number(matches[1]) : null, actual: document.querySelectorAll('.program-item').length };
});
if (railCount.badge !== null) {
  check('Счётчик программ в сайдбаре верный', railCount.badge === railCount.actual,
    `счётчик=${railCount.badge}, реально=${railCount.actual}`);
}

// ── 7. Ошибка в программе — красная метка на этапе ──
await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
await page.waitForTimeout(700);
const failDot = await page.locator('.stage-fail-dot').count();
check('Ошибка помечает этап красной точкой', failDot > 0, `${failDot} точек`);

// ── 8. Исправление программы убирает метку ──
await page.locator('[data-preset-id="valid-2-for-factorial-sum"]').click();
await page.waitForTimeout(700);
const noDot = await page.locator('.stage-fail-dot').count();
check('Корректная программа убирает метку ошибки', noDot === 0, `${noDot}`);

// ── 9. Смена программы сбрасывает каретку на первую строку ──
await page.locator('.code-editor').click();
await page.keyboard.press('Control+End');
await page.waitForTimeout(300);
await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
await page.waitForTimeout(700);
const caretAfterSwitch = await page.evaluate(() => {
  const items = [...document.querySelectorAll('.ide-statusbar-item')];
  const pos = items.find((i) => /Стр \d+/.test(i.textContent ?? ''));
  return pos ? pos.textContent.trim() : null;
});
check('Смена программы сбрасывает каретку', caretAfterSwitch === 'Стр 1, Стлб 1', `${caretAfterSwitch}`);

// ── 10. Ввод программы сохраняется при перезагрузке ──
await page.locator('[data-preset-id="valid-4-physics-trajectory"]').click();
await page.waitForTimeout(600);
await page.locator('.code-editor').click();
await page.keyboard.press('Control+End');
await page.keyboard.insertText('\n# метка #');
await page.waitForTimeout(900);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(900);
const restored = await page.locator('.code-editor').inputValue();
check('Правка сохраняется после перезагрузки', restored.includes('# метка #'),
  restored.includes('# метка #') ? 'сохранено' : 'потеряно');

// ── 11. Восстановленная программа восстанавливает и этап ──
const stageAfterReload = await page.locator('.stage-tab.is-active').innerText();
check('После перезагрузки этап сохраняется', stageAfterReload.length > 0, stageAfterReload.trim());

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
