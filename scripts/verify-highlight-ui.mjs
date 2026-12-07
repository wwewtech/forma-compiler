/** Проверка подсветки в живом интерфейсе: слова красятся после правки. */
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 100)));

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(900);

// Загружаем программу, где есть все категории слов
await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
await page.waitForTimeout(1000);

const spans = await page.evaluate(() => {
  const root = document.querySelector('.code-highlight');
  if (!root) return null;
  const nodes = [...root.querySelectorAll('span')];
  const byClass = {};
  for (const n of nodes) {
    for (const c of n.classList) {
      if (c.startsWith('syntax-')) {
        byClass[c] = (byClass[c] || 0) + 1;
      }
    }
  }
  return { total: nodes.length, byClass };
});

console.log('=== ПОДСВЕТКА В ИНТЕРФЕЙСЕ ===');
console.log(JSON.stringify(spans, null, 1));

// Проверяем каждую категорию
const expected = ['syntax-keyword', 'syntax-type', 'syntax-number', 'syntax-identifier'];
console.log('\n=== ПРОВЕРКА КАТЕГОРИЙ ===');
let allOk = true;
for (const cls of expected) {
  const n = spans?.byClass?.[cls] ?? 0;
  const ok = n > 0;
  if (!ok) allOk = false;
  console.log(`  ${cls.padEnd(22)} ${n} шт. ${ok ? 'OK' : 'НЕТ'}`);
}

// Комментарий и bool
for (const cls of ['syntax-comment', 'syntax-bool', 'syntax-operator']) {
  const n = spans?.byClass?.[cls] ?? 0;
  console.log(`  ${cls.padEnd(22)} ${n} шт. ${n > 0 ? 'OK' : '(нет в этой программе)'}`);
}

console.log(`\nошибок JS: ${errors.length} ${errors.length === 0 ? 'OK' : errors[0]}`);
console.log(allOk && errors.length === 0 ? '\nПОДСВЕТКА РАБОТАЕТ' : '\nЕСТЬ ПРОБЛЕМА');

await browser.close();
process.exit(allOk && errors.length === 0 ? 0 : 1);
