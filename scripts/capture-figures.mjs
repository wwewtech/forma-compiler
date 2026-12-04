/**
 * Снятие 11 скриншотов для раздела 5 пояснительной записки.
 *
 * ID пресетов — реальные из src/compiler/presets.ts.
 * Задание ссылалось на 4 несуществующих ID; соответствие:
 *   prog-1-arithmetic     → valid-1-radices-and-branch
 *   err-lex-dot-in-comment→ err-lex-comment-dot
 *   err-sem-redeclare     → err-sem-redeclared
 *   err-syn-missing-then  → err-syn-no-then
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = 'shots/figures';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1680, height: 1050 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(1000);

const shots = [];
const shot = async (name, opts = {}) => {
  const path = `${OUT}/${name}`;
  if (opts.selector) {
    await page.locator(opts.selector).screenshot({ path });
  } else {
    await page.screenshot({ path });
  }
  shots.push(name);
  console.log(`  снят: ${name}`);
};

const loadPreset = async (id) => {
  const el = page.locator(`[data-preset-id="${id}"]`);
  const count = await el.count();
  if (count === 0) throw new Error(`пресет ${id} не найден в интерфейсе`);
  await el.click();
  await page.waitForTimeout(1100);
};

const run = async () => {
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(1200);
};

const openPhase = async (name) => {
  await page.locator('.stage-tab', { hasText: new RegExp(name) }).click();
  await page.waitForTimeout(800);
};

const openSubTab = async (name) => {
  const tab = page.locator('.segmented-tabs button', { hasText: new RegExp(name) });
  if (await tab.count() > 0) {
    await tab.click();
    await page.waitForTimeout(700);
  }
};

// ═══════════════════════════════════════════════════════════
console.log('\n[5.1] Главное окно — Программа 1');
await loadPreset('valid-1-radices-and-branch');
await run();
await openPhase('Лексер');
// Вкладка «Лексемы» открыта по умолчанию — это общий вид окна с потоком пар (n, k)
await shot('fig_5_1_main.png');

// ═══════════════════════════════════════════════════════════
console.log('\n[5.2] Вкладка «Лексер» — Программа 1 (TW, TL, TN, TI)');
// Переключаемся на «Таблицы»: здесь видны TW, TL, TN с машинным кодом и TI
await openSubTab('Таблицы');
await shot('fig_5_2_lexer.png');

// ═══════════════════════════════════════════════════════════
console.log('\n[5.3] Вкладка «Синтаксис» — минимальная программа');
await loadPreset('minimal-derivation');
await run();
await openPhase('Синтаксис');
// Вкладка «Дерево» открыта по умолчанию — общий вид этапа
await shot('fig_5_3_syntax.png');
// Цепочка левостороннего вывода — отдельная вкладка
await openSubTab('Вывод');
await shot('fig_5_3c_syntax_derivation.png');

// ═══════════════════════════════════════════════════════════
console.log('\n[5.4] Вкладка «Семантика» — Программа 1');
await loadPreset('valid-1-radices-and-branch');
await run();
await openPhase('Семантика');
await shot('fig_5_4_semantic.png');
await openSubTab('Стек');
await shot('fig_5_4b_semantic_stack.png');
await openSubTab('TOP');
await shot('fig_5_4c_semantic_top.png');

// ═══════════════════════════════════════════════════════════
console.log('\n[5.5] Вкладка «ПОЛИЗ» — минимальная программа');
await loadPreset('minimal-derivation');
await run();
await openPhase('ПОЛИЗ');
await shot('fig_5_5_poliz.png');

// ═══════════════════════════════════════════════════════════
console.log('\n[5.6] Вкладка «Выполнение» — минимальная программа');
await openPhase('Выполнение');
await shot('fig_5_6_interpreter.png');

// ═══════════════════════════════════════════════════════════
console.log('\n[5.7] Пример 1 — успешная трансляция (кадр с редактором и выводом)');
await loadPreset('minimal-derivation');
await run();
// Для этого кадра нужны и код, и результат: остаёмся на этапе «Лексер»,
// чтобы в кадре были видны исходник и успешный статус всех этапов.
await openPhase('Лексер');
await openSubTab('Лексемы');
await page.waitForTimeout(400);
await shot('fig_5_7_valid.png');

// ═══════════════════════════════════════════════════════════
console.log('\n[5.8] Пример 2 — несовместимость типов');
await loadPreset('err-sem-type-mismatch');
await run();
await openPhase('Семантика');
await shot('fig_5_8_type_mismatch.png');

// ═══════════════════════════════════════════════════════════
console.log('\n[5.9] Пример 3 — точка внутри комментария');
await loadPreset('err-lex-comment-dot');
await run();
await openPhase('Лексер');
await shot('fig_5_9_comment_error.png');

// ═══════════════════════════════════════════════════════════
console.log('\n[5.10] Пример 4 — повторное объявление переменной');
await loadPreset('err-sem-redeclared');
await run();
await openPhase('Семантика');
await shot('fig_5_10_redeclare.png');

// ═══════════════════════════════════════════════════════════
console.log('\n[5.11] Пример 5 — пропущено ключевое слово then');
await loadPreset('err-syn-no-then');
await run();
await openPhase('Синтаксис');
await shot('fig_5_11_syntax_error.png');

console.log(`\n${'='.repeat(60)}`);
console.log(`СНЯТО ФАЙЛОВ: ${shots.length}`);
console.log('='.repeat(60));
shots.forEach((s) => console.log('  ' + s));

await browser.close();
