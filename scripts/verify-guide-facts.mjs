/** Проверка фактов из COMPILER-GUIDE.md. */
import { readFileSync } from 'node:fs';
import { TW_TABLE, TL_TABLE, TOP_TABLE } from '../src/compiler/tables';
import { PROGRAM_PRESETS } from '../src/compiler/presets';
import { HARD_PROGRAMS } from '../src/compiler/hard-programs';

let ok = 0, fail = 0;
const check = (name, cond, detail = '') => {
  if (cond) { ok++; console.log(`  OK   ${name}${detail ? ' — ' + detail : ''}`); }
  else { fail++; console.log(`  FAIL ${name}${detail ? ' — ' + detail : ''}`); }
};

console.log('='.repeat(66));
console.log('ПРОВЕРКА ФАКТОВ ИЗ COMPILER-GUIDE.md');
console.log('='.repeat(66));

// Таблицы
check('TW_TABLE = 19', TW_TABLE.length === 19, String(TW_TABLE.length));
check('TL_TABLE = 21', TL_TABLE.length === 21, String(TL_TABLE.length));
check('TOP_TABLE = 44', TOP_TABLE.length === 44, String(TOP_TABLE.length));

// Программы
check('presets = 35', PROGRAM_PRESETS.length === 35, String(PROGRAM_PRESETS.length));
check('hard-programs = 20', HARD_PROGRAMS.length === 20, String(HARD_PROGRAMS.length));

// Номера строк функций — читаем файлы
const lineOf = (file, pattern) => {
  const lines = readFileSync(`src/compiler/${file}`, 'utf8').split('\n');
  const idx = lines.findIndex(l => l.includes(pattern));
  return idx >= 0 ? idx + 1 : null;
};

console.log('\n--- номера строк ---');
const positions = [
  ['lexer.ts', 'export function tokenize', 41],
  ['parser.ts', 'export function parse', 77],
  ['semantic.ts', 'export function analyzeSemantics', 44],
  ['poliz.ts', 'export function generatePoliz', 48],
  ['poliz.ts', 'export function executePoliz', 443],
  ['tables.ts', 'function binarySearchCode', 118],
  ['tables.ts', 'export function formatTnMachineRepresentation', 277],
];
for (const [file, pat, expected] of positions) {
  const actual = lineOf(file, pat);
  check(`${file}: ${pat.slice(0, 40)} = стр ${expected}`, actual === expected, actual === null ? 'НЕ НАЙДЕНО' : `факт ${actual}`);
}

// Коды ошибок
console.log('\n--- коды ошибок ---');
const codesIn = (file) => {
  const src = readFileSync(`src/compiler/${file}`, 'utf8');
  const m = src.match(/'(LEX|SYN|SEM|RUN)-\d+'/g) || [];
  return [...new Set(m.map(c => c.replace(/'/g, '')))];
};
const lex = codesIn('lexer.ts');
const syn = codesIn('parser.ts');
const sem = codesIn('semantic.ts');
const run = codesIn('poliz.ts');
check('LEX = 7', lex.length === 7, lex.join(','));
check('SYN = 30 (включая SYN-99)', syn.length === 30, `${syn.length} кодов`);
check('SEM = 8', sem.length === 8, sem.join(','));
check('RUN = 16', run.length === 16, `${run.length} кодов`);

// Разделитель \n в TL под номером 20
const nlIdx = TL_TABLE.indexOf('\n');
check('TL: перевод строки под № 20', nlIdx === 19, `индекс ${nlIdx} → код ${nlIdx + 1}`);

// Слова TL: or, and, not, as
const tlWords = TL_TABLE.filter(d => /^[a-z]+$/i.test(d));
check('TL: 4 алфавитных слова', tlWords.length === 4, tlWords.join(','));

console.log(`\n${'='.repeat(66)}`);
console.log(`РЕЗУЛЬТАТ: OK ${ok}, FAIL ${fail}`);
if (fail > 0) process.exit(1);

