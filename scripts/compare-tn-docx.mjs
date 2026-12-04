/**
 * Посимвольная сверка Таблицы 3.3 из ready.docx с выводом настольной программы.
 * Каждая строка сравнивается целиком, расхождения показываются посимвольно.
 */
import { chromium } from 'playwright';
import { formatTnMachineRepresentation } from '../src/compiler/tables';
import { readFileSync } from 'node:fs';

// ── Таблица 3.3 из .docx (извлечена скриптом docx-tn.py) ──
const DOCX_ROWS = [
  { n: '1', type: 'int (2сс)',   machine: '0x00000005 (машинный код: …0000 0000 0000 0101₂; знач. 5)',  lexeme: '(101B)' },
  { n: '2', type: 'int (8сс)',   machine: '0x0000000F (машинный код: …0000 0000 0000 1111₂; знач. 15)', lexeme: '(17O)' },
  { n: '3', type: 'int (16сс)',  machine: '0x0000001A (машинный код: …0000 0000 0001 1010₂; знач. 26)', lexeme: '(1AH)' },
  { n: '4', type: 'int (10сс)',  machine: '0x0000000A (машинный код: …0000 0000 0000 1010₂; знач. 10)', lexeme: '(10D)' },
  { n: '5', type: 'int (10сс)',  machine: '0x00000004 (машинный код: …0000 0000 0000 0100₂; знач. 4)',  lexeme: '(4)' },
  { n: '6', type: 'float (веществ.)', machine: '0x3E800000 (IEEE 754: S=0, E=01111101₂ [125], M=000000000000…₂; знач. 0.25)', lexeme: '(2.5E-1)' },
  { n: '7', type: 'int (10сс)',  machine: '0x00000028 (машинный код: …0000 0000 0010 1000₂; знач. 40)', lexeme: '(40)' },
  { n: '8', type: 'int (10сс)',  machine: '0x00000000 (машинный код: …0000 0000 0000 0000₂; знач. 0)',  lexeme: '(0)' },
];

console.log('='.repeat(70));
console.log('СВЕРКА: Таблица 3.3 (.docx) ↔ вывод программы');
console.log('='.repeat(70));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(900);

// Загружаем Программу № 1 (validRuns[0]) — по ней строится Таблица 3.3
await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
await page.waitForTimeout(1000);
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(1000);
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);
await page.locator('.segmented-tabs button', { hasText: /Таблицы/ }).click();
await page.waitForTimeout(800);

const program = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.board-card')].find((c) =>
    c.querySelector('.board-card-title')?.textContent?.includes('TN'));
  if (!card) return null;
  return [...card.querySelectorAll('.board-row')].map((r) => {
    const cells = [...r.children].map((c) => c.textContent.trim().replace(/\s+/g, ' '));
    return { index: cells[0], lexeme: cells[1], type: cells[2], machine: cells[3] };
  });
});

console.log(`\nЗаписей в программе: ${program?.length ?? 0}`);
console.log(`Записей в .docx:     ${DOCX_ROWS.length}`);

let mismatches = 0;
let matches = 0;

for (const row of DOCX_ROWS) {
  const n = Number(row.n);
  const prog = program?.[n - 1];
  console.log(`\n--- строка ${row.n} ---`);
  if (!prog) {
    console.log('  НЕТ ЗАПИСИ В ПРОГРАММЕ');
    mismatches++;
    continue;
  }
  const checks = [
    ['лексема', prog.lexeme, row.lexeme],
    ['тип', prog.type, row.type],
    ['машинное', prog.machine, row.machine],
  ];
  let rowOk = true;
  for (const [label, actual, expected] of checks) {
    const same = actual === expected;
    if (!same) {
      rowOk = false;
      console.log(`  ✗ ${label}: РАСХОЖДЕНИЕ`);
      console.log(`      .docx:     ${JSON.stringify(expected)}`);
      console.log(`      программа: ${JSON.stringify(actual)}`);
      // Посимвольное сравнение
      const a = String(actual), e = String(expected);
      for (let i = 0; i < Math.max(a.length, e.length); i++) {
        if (a[i] !== e[i]) {
          console.log(`      первое расхождение на позиции ${i}: docx=${JSON.stringify(e[i])} прог=${JSON.stringify(a[i])}`);
          break;
        }
      }
    } else {
      console.log(`  ✓ ${label}: совпадает`);
    }
  }
  if (rowOk) matches++; else mismatches++;
}

console.log(`\n${'='.repeat(70)}`);
console.log(`СОВПАЛО строк: ${matches} / ${DOCX_ROWS.length}`);
console.log(`РАСХОЖДЕНИЙ: ${mismatches}`);
console.log('='.repeat(70));

await browser.close();
process.exit(mismatches === 0 ? 0 : 1);
