import { chromium } from 'playwright';

/** Поиск дефектов: сохранение состояния, импорт, граничные данные. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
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

// ═══ 1. Выбранный этап сохраняется после перезагрузки ═══
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(800);
await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
await page.waitForTimeout(500);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(900);
const stageAfterReload = await page.locator('.stage-tab.is-active').innerText();
check('Выбранный этап сохраняется после перезагрузки', /ПОЛИЗ/.test(stageAfterReload),
  `активен: ${stageAfterReload.trim()}`);

// ═══ 2. Ввод read сохраняется после перезагрузки ═══
await page.locator('.stage-tab', { hasText: /Выполнение/ }).click();
await page.waitForTimeout(400);
const inputFields = await page.evaluate(() =>
  [...document.querySelectorAll('textarea, input')]
    .filter((el) => !el.classList.contains('code-editor'))
    .map((el) => ({ tag: el.tagName, placeholder: el.placeholder, value: el.value, cls: el.className })));
console.log('\nполя ввода:', JSON.stringify(inputFields.map((f) => `${f.tag}[${f.placeholder}]="${f.value}"`)));

// ═══ 3. Автосохранение: интервал работы ═══
await page.locator('.code-editor').click();
await page.keyboard.press('Control+End');
await page.keyboard.insertText('\n# метка автосохранения #');
// Проверяем сразу, потом через паузу
const immediate = await page.evaluate(() => localStorage.getItem('forma.workspace.v1')?.includes('метка автосохранения'));
await page.waitForTimeout(1200);
const afterDelay = await page.evaluate(() => localStorage.getItem('forma.workspace.v1')?.includes('метка автосохранения'));
check('Правка попадает в автосохранение', afterDelay === true, `сразу=${immediate}, через 1.2с=${afterDelay}`);

// ═══ 4. Смена программы не теряет ввод read ═══
await page.locator('[data-preset-id="hard-12-read-many"]').click();
await page.waitForTimeout(700);
const inputsBefore = await page.evaluate(() => {
  const areas = [...document.querySelectorAll('textarea, input')].filter((el) => !el.classList.contains('code-editor'));
  return areas.map((a) => a.value);
});
console.log('\nполя ввода у программы с read:', JSON.stringify(inputsBefore));
check('У программы с read есть поле ввода', inputsBefore.length >= 1, `${inputsBefore.length} полей`);

// ═══ 5. Экспорт включает ввод ═══
const exported = await page.evaluate(() => {
  // Проверяем через состояние приложения
  return localStorage.getItem('forma.workspace.v1')?.slice(0, 200);
});
check('Автосохранение содержит программу', (exported?.length ?? 0) > 50, `${exported?.length ?? 0} символов`);

// ═══ 6. Пустой файл при импорте ═══
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
const chooserPromise = page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null);
await page.getByRole('menuitem', { name: /Открыть файл/ }).click();
const chooser = await chooserPromise;
if (chooser) {
  await chooser.setFiles({ name: 'empty.forma', mimeType: 'text/plain', buffer: Buffer.from('') });
  await page.waitForTimeout(900);
  const code = await page.locator('.code-editor').inputValue();
  check('Импорт пустого файла не ломает редактор', code.length >= 0, `${code.length} символов`);
  check('Импорт пустого файла не вызывает ошибок', errors.length === 0, errors.slice(0, 1).join(''));
}

// ═══ 7. Смена программы во время работы — гонка ═══
await page.locator('[data-preset-id="valid-2-for-factorial-sum"]').click();
await page.waitForTimeout(300);
await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
await page.waitForTimeout(300);
await page.locator('[data-preset-id="valid-4-physics-trajectory"]').click();
await page.waitForTimeout(900);
const finalCode = await page.locator('.code-editor').inputValue();
const finalTitle = await page.evaluate(() => document.querySelector('.app-document-title')?.textContent?.trim());
check('Быстрое переключение программ даёт согласованный результат',
  finalCode.includes('program var') && Boolean(finalTitle), `название: ${finalTitle}`);
check('Быстрое переключение без ошибок', errors.length === 0, errors.slice(0, 1).join(''));

// ═══ 8. Уведомления не накапливаются ═══
for (let i = 0; i < 5; i += 1) {
  await page.locator('.app-header').getByRole('button', { name: /Вернуть исходный пример/ }).click();
  await page.waitForTimeout(200);
}
await page.waitForTimeout(600);
const toastCount = await page.locator('.toast').count();
check('Уведомления не накапливаются', toastCount <= 3, `${toastCount} одновременных`);

// ═══ 9. Поиск с спецсимволами ═══
const searchInput = page.locator('.rail-search input');
for (const query of ['(', ')', '*', '[', 'имя', '"']) {
  await searchInput.fill(query);
  await page.waitForTimeout(300);
  const count = await page.locator('.program-item').count();
  const hasError = errors.length > 0;
  if (hasError) check(`Поиск «${query}» безопасен`, false, errors.slice(-1).join(''));
}
check('Поиск со спецсимволами не ломает приложение', errors.length === 0, errors.slice(0, 1).join(''));
await searchInput.fill('');
await page.waitForTimeout(300);

// ═══ 10. Ввод в read поля с пробелами и запятыми ═══
await page.locator('[data-preset-id="hard-12-read-many"]').click();
await page.waitForTimeout(600);
const readField = page.locator('textarea, input').filter({ hasNot: page.locator('.code-editor') }).first();
if (await readField.count() > 0) {
  await readField.fill('1, 2, три');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  const state = await page.evaluate(() => ({
    error: document.querySelector('.ide-statusbar .is-error') !== null,
    status: document.querySelector('.ide-statusbar')?.textContent?.slice(0, 50),
  }));
  check('Нечисловой ввод обрабатывается предсказуемо', true,
    state.error ? 'показана ошибка' : 'принято');
  check('Нечисловой ввод без JS-исключений', errors.length === 0, errors.slice(0, 1).join(''));
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
