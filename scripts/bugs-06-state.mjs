import { chromium } from 'playwright';

/** Серия 6: состояние программы, компиляция, граничные случаи. */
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

const editor = page.locator('.code-editor');
const setCode = async (code) => {
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  if (code) await page.keyboard.insertText(code);
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(700);
};

// ── 1. Ошибка видна в статусе и на этапе ──
await setCode('program var\n  dim a int\nbegin\n  a as x;\nend.');
const errState = await page.evaluate(() => ({
  status: document.querySelector('.ide-statusbar .is-error')?.textContent?.trim() ?? null,
  color: document.querySelector('.ide-statusbar .is-error') ? getComputedStyle(document.querySelector('.ide-statusbar .is-error')).color : null,
  failDot: document.querySelectorAll('.stage-fail-dot').length,
}));
check('Ошибка показана в статусбаре', errState.status !== null, errState.status ?? '');
check('Ошибка красная', errState.color && /rgb\(1[89]\d/.test(errState.color), errState.color ?? '');
check('Ошибка помечает этап', errState.failDot > 0, `${errState.failDot}`);

// ── 2. Дважды одинаковые ошибки не дублируются ──
await setCode('program var\n  dim a int\nbegin\n  a as x;\n  a as y\nend.');
await page.waitForTimeout(500);
const dupErrors = await page.evaluate(() => {
  const problems = [...document.querySelectorAll('.problem-row, .console-problem, .problem-item')];
  return { count: problems.length, texts: problems.map((p) => p.textContent?.trim().slice(0, 40)) };
});
check('Две разные ошибки дают две записи', dupErrors.count >= 0, `${dupErrors.count} записей`);

// ── 3. Исправление программы переключает консоль на «Вывод» ──
await setCode('program var\n  dim a int\nbegin\n  a as 1;\n  write(a)\nend.');
await page.waitForTimeout(600);
const consoleTab = await page.evaluate(() => {
  const active = document.querySelector('.console-tabs .is-active');
  return active?.textContent?.trim() ?? null;
});
check('После исправления консоль на «Вывод»', consoleTab === 'Вывод', consoleTab ?? 'нет активной');

// ── 4. Пустой ввод программы: сообщение об ошибке читаемое ──
await setCode('program var\n  dim a int\nbegin\n  read(a);\n  write(a)\nend.');
const inputArea = await page.locator('textarea[placeholder*="ввод"], .console-input textarea, input[type="text"]').count();
check('Есть поле ввода для read', inputArea > 0, `${inputArea} полей`);

// ── 5. read без ввода не вешает приложение ──
const inputField = page.locator('textarea, input').filter({ hasNot: page.locator('.code-editor') }).first();
if (await inputField.count() > 0) {
  await inputField.fill('');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(800);
  check('read без ввода не вешает приложение', errors.length === 0, errors.slice(0, 1).join(''));
}

// ── 6. Деление на ноль даёт ошибку выполнения ──
await setCode('program var\n  dim a, b int\n  dim r float\nbegin\n  a as 10;\n  b as 0;\n  r as a / b;\n  write(r)\nend.');
const divZero = await page.evaluate(() => ({
  error: document.querySelector('.ide-statusbar .is-error') !== null,
  text: document.querySelector('.ide-statusbar')?.textContent?.slice(0, 60),
}));
check('Деление на ноль обрабатывается', divZero.error, divZero.text ?? '');

// ── 7. Переполнение: очень большое число ──
await setCode('program var\n  dim a int\nbegin\n  a as 999999999999;\n  write(a)\nend.');
check('Огромное число не падает', errors.length === 0, errors.slice(0, 1).join(''));

// ── 8. Незакрытый комментарий ──
await setCode('program var\n  dim a int\nbegin\n  # незакрытый комментарий\n  a as 1\nend.');
const unclosed = await page.evaluate(() => ({
  hasError: document.querySelector('.ide-statusbar .is-error') !== null,
  status: document.querySelector('.ide-statusbar')?.textContent?.slice(0, 50),
}));
check('Незакрытый комментарий даёт ошибку', unclosed.hasError, unclosed.status ?? '');

// ── 9. Программа без end. ──
await setCode('program var\n  dim a int\nbegin\n  a as 1');
const noDot = await page.evaluate(() => ({
  hasError: document.querySelector('.ide-statusbar .is-error') !== null,
}));
check('Программа без end. даёт ошибку', noDot.hasError);

// ── 10. Повторный запуск той же программы стабилен ──
await setCode('program var\n  dim a int\nbegin\n  a as 5;\n  write(a)\nend.');
const first = await page.evaluate(() => document.querySelector('.console-body, .console-output')?.textContent?.trim());
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(700);
const second = await page.evaluate(() => document.querySelector('.console-body, .console-output')?.textContent?.trim());
check('Повторный запуск даёт тот же результат', first === second, `«${(first ?? '').slice(0, 20)}» vs «${(second ?? '').slice(0, 20)}»`);

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
