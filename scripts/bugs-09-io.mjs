import { chromium } from 'playwright';
import { existsSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

/** Серия 9: экспорт, импорт, отчёт, буфер обмена, скачивание. */
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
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

const outDir = resolve('.tmp-downloads');
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// ── 1. Экспорт программы в файл ──
const downloadPromise = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
await page.getByRole('menuitem', { name: /Сохранить в файл/ }).click();
const download = await downloadPromise;
if (download) {
  const path = resolve(outDir, download.suggestedFilename());
  await download.saveAs(path);
  const content = readFileSync(path, 'utf8');
  check('Экспорт программы создаёт файл', existsSync(path), download.suggestedFilename());
  check('Экспортированный файл содержит код', content.includes('program'), `${content.slice(0, 40)}`);
  check('Расширение файла .forma', download.suggestedFilename().endsWith('.forma'), download.suggestedFilename());
} else {
  check('Экспорт программы создаёт файл', false, 'скачивание не началось');
}

// ── 2. Экспорт отчёта о компиляции ──
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
const reportPromise = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
await page.getByRole('menuitem', { name: /Отчёт о компиляции/ }).click();
const report = await reportPromise;
if (report) {
  const path = resolve(outDir, report.suggestedFilename());
  await report.saveAs(path);
  const content = readFileSync(path, 'utf8');
  check('Отчёт создаётся', existsSync(path), report.suggestedFilename());
  check('Отчёт валидный JSON', (() => { try { JSON.parse(content); return true; } catch { return false; } })());
  const parsed = JSON.parse(content);
  check('В отчёте есть этапы компиляции',
    Boolean(parsed.lexer || parsed.tokens || parsed.parser || parsed.syntax),
    Object.keys(parsed).slice(0, 6).join(', '));
} else {
  check('Отчёт создаётся', false, 'скачивание не началось');
}

// ── 3. Копирование вывода ──
await page.locator('.console-tabs button', { hasText: 'Вывод' }).click();
await page.waitForTimeout(400);
const copyBtn = page.locator('button[aria-label="Копировать вывод"]');
if (await copyBtn.count() > 0) {
  await copyBtn.click();
  await page.waitForTimeout(600);
  const toastText = await page.evaluate(() => document.querySelector('.toast')?.textContent?.trim() ?? '');
  check('Копирование вывода показывает уведомление', toastText.length > 0, toastText.slice(0, 40));
} else {
  check('Копирование вывода показывает уведомление', false, 'кнопка не найдена');
}

// ── 4. Импорт файла ──
await page.locator('.app-header').getByRole('button', { name: 'Меню' }).click();
await page.waitForTimeout(300);
const filePromise = page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null);
await page.getByRole('menuitem', { name: /Открыть файл/ }).click();
const chooser = await filePromise;
check('Открытие файла вызывает диалог выбора', chooser !== null);

if (chooser) {
  await chooser.setFiles({
    name: 'test.forma',
    mimeType: 'text/plain',
    buffer: Buffer.from('program var\n  dim z int\nbegin\n  z as 99;\n  write(z)\nend.'),
  });
  await page.waitForTimeout(900);
  const imported = await page.locator('.code-editor').inputValue();
  check('Импортированный код попал в редактор', imported.includes('z as 99'), imported.slice(0, 40));
}

// ── 5. Экспорт не ломает состояние ──
await page.waitForTimeout(500);
const stillWorks = await page.evaluate(() => ({
  editor: Boolean(document.querySelector('.code-editor')),
  stage: Boolean(document.querySelector('.stage-view')),
  errors: Boolean(document.querySelector('.ide-statusbar .is-error')),
}));
check('После экспорта/импорта интерфейс цел', stillWorks.editor && stillWorks.stage);

// ── 6. Копирование без вывода: кнопка должна быть заблокирована ──
await page.locator('.code-editor').click();
await page.keyboard.press('Control+a');
await page.keyboard.press('Delete');
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(900);
const emptyCopy = await page.evaluate(() => {
  const btn = document.querySelector('button[aria-label="Копировать вывод"]');
  return btn ? { disabled: btn.disabled, exists: true } : { exists: false };
});
check('Без вывода кнопка копирования заблокирована',
  !emptyCopy.exists || emptyCopy.disabled,
  emptyCopy.exists ? (emptyCopy.disabled ? 'заблокирована' : 'АКТИВНА — БАГ') : 'кнопки нет');

rmSync(outDir, { recursive: true, force: true });
const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
