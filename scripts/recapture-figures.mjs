/**
 * Пересъёмка 11 скриншотов без тоста и с полной прокруткой TN.
 *
 * Два исправления по замечаниям:
 * 1. Ждём исчезновения тоста (живёт ~3 с) перед снимком — он перекрывает
 *    правый край строки состояния.
 * 2. На fig_5_2_lexer прокручиваем карточку TN так, чтобы были видны
 *    все 8 строк (контейнер 240 px, содержимое 536 px), и снимаем
 *    карточку целиком, а не только видимую часть.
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
const shot = async (name) => {
  const path = `${OUT}/${name}`;
  await page.screenshot({ path });
  shots.push(name);
  console.log(`  снят: ${name}`);
};

/** Ждёт, пока исчезнут все тосты. */
const waitNoToast = async (maxMs = 8000) => {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const n = await page.locator('.toast').count();
    if (n === 0) return true;
    await page.waitForTimeout(250);
  }
  return false;
};

const loadPreset = async (id) => {
  await page.locator(`[data-preset-id="${id}"]`).click();
  await page.waitForTimeout(1100);
};

const run = async () => {
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(1200);
  // После запуска появляется тост «Программа выполнена» — ждём его исчезновения
  const clean = await waitNoToast();
  if (!clean) console.log('    ВНИМАНИЕ: тост не исчез');
  await page.waitForTimeout(300);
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

// ═══════════════════════════════════════════════════════
console.log('\n[5.1] Главное окно — Программа 1');
await loadPreset('valid-1-radices-and-branch');
await run();
await openPhase('Лексер');
await shot('fig_5_1_main.png');

// ═══════════════════════════════════════════════════════
console.log('\n[5.2] Вкладка «Лексер → Таблицы» — Программа 1');
await openSubTab('Таблицы');
await page.waitForTimeout(500);

// Прокручиваем TN так, чтобы все 8 строк были в поле зрения
const scrolled = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.board-card')].find((c) =>
    c.querySelector('.board-card-title')?.textContent?.includes('TN'));
  if (!card) return null;
  const body = card.querySelector('.board-card-body');
  if (!body) return null;
  // Растягиваем контейнер под всё содержимое — тогда все 8 строк видны
  body.style.maxHeight = 'none';
  body.style.height = 'auto';
  body.style.overflow = 'visible';
  return { scrollH: body.scrollHeight, clientH: body.clientHeight };
});
console.log('  TN растянута:', JSON.stringify(scrolled));
await page.waitForTimeout(600);

// Проверяем, что все 8 строк теперь видны
const vis = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.board-card')].find((c) =>
    c.querySelector('.board-card-title')?.textContent?.includes('TN'));
  const rows = [...card.querySelectorAll('.board-row')];
  const br = card.getBoundingClientRect();
  const fully = rows.filter((r) => {
    const rr = r.getBoundingClientRect();
    return rr.top >= br.top - 1 && rr.bottom <= br.bottom + 1;
  }).length;
  return { total: rows.length, fullyVisible: fully };
});
console.log(`  строк TN: ${vis.total}, полностью видно: ${vis.fullyVisible}`);
await shot('fig_5_2_lexer.png');

// ═══════════════════════════════════════════════════════
console.log('\n[5.3] Вкладка «Синтаксис» — минимальная программа');
await loadPreset('minimal-derivation');
await run();
await openPhase('Синтаксис');
await shot('fig_5_3_syntax.png');
await openSubTab('Вывод');
await shot('fig_5_3c_syntax_derivation.png');

// ═══════════════════════════════════════════════════════
console.log('\n[5.4] Вкладка «Семантика» — Программа 1');
await loadPreset('valid-1-radices-and-branch');
await run();
await openPhase('Семантика');
await shot('fig_5_4_semantic.png');
await openSubTab('Стек');
await shot('fig_5_4b_semantic_stack.png');
await openSubTab('TOP');
await shot('fig_5_4c_semantic_top.png');

// ═══════════════════════════════════════════════════════
console.log('\n[5.5] Вкладка «ПОЛИЗ» — минимальная программа');
await loadPreset('minimal-derivation');
await run();
await openPhase('ПОЛИЗ');
await shot('fig_5_5_poliz.png');

// ═══════════════════════════════════════════════════════
console.log('\n[5.6] Вкладка «Выполнение» — минимальная программа');
await openPhase('Выполнение');
await shot('fig_5_6_interpreter.png');

// ═══════════════════════════════════════════════════════
console.log('\n[5.7] Пример 1 — успешная трансляция');
await loadPreset('minimal-derivation');
await run();
await openPhase('Лексер');
await openSubTab('Лексемы');
await page.waitForTimeout(400);
await shot('fig_5_7_valid.png');

// ═══════════════════════════════════════════════════════
console.log('\n[5.8] Пример 2 — несовместимость типов');
await loadPreset('err-sem-type-mismatch');
await run();
await openPhase('Семантика');
await shot('fig_5_8_type_mismatch.png');

// ═══════════════════════════════════════════════════════
console.log('\n[5.9] Пример 3 — точка внутри комментария');
await loadPreset('err-lex-comment-dot');
await run();
await openPhase('Лексер');
await shot('fig_5_9_comment_error.png');

// ═══════════════════════════════════════════════════════
console.log('\n[5.10] Пример 4 — повторное объявление');
await loadPreset('err-sem-redeclared');
await run();
await openPhase('Семантика');
await shot('fig_5_10_redeclare.png');

// ═══════════════════════════════════════════════════════
console.log('\n[5.11] Пример 5 — пропущено then');
await loadPreset('err-syn-no-then');
await run();
await openPhase('Синтаксис');
await shot('fig_5_11_syntax_error.png');

console.log(`\n${'='.repeat(60)}`);
console.log(`СНЯТО: ${shots.length}`);
shots.forEach((s) => console.log('  ' + s));

await browser.close();
