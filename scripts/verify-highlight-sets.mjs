/** Проверка: подсветка работает так же после перехода на TW_TABLE/TL_TABLE. */
import { PROGRAM_PRESETS } from '../src/compiler/presets';
import { TW_TABLE, TL_TABLE } from '../src/compiler/tables';

// Ожидаемый набор (тот, что был захардкожен до правки)
const OLD_KEYWORDS = ['program','var','dim','begin','end','if','then','else','for','to','do','while','read','write','as','and','or','not'];
const OLD_TYPES = ['int','float','bool'];
const OLD_BOOLS = ['true','false'];
const OLD_OPERATORS = ['and','or','not'];

// Новый набор — как в syntaxHighlight.ts после правки
const TYPES = new Set(['int','float','bool']);
const BOOLS = new Set(['true','false']);
const OPERATOR_WORDS = new Set(['and','or','not']);
const NEW_KEYWORDS = new Set([
  ...TW_TABLE.filter(w => !TYPES.has(w) && !BOOLS.has(w)),
  ...TL_TABLE.filter(d => /^[a-z]+$/i.test(d)),
]);

console.log('='.repeat(64));
console.log('СРАВНЕНИЕ НАБОРОВ: было (хардкод) vs стало (из ядра)');
console.log('='.repeat(64));

const oldSet = new Set([...OLD_KEYWORDS, ...OLD_TYPES, ...OLD_BOOLS, ...OLD_OPERATORS]);
const newSet = new Set([...NEW_KEYWORDS, ...TYPES, ...BOOLS, ...OPERATOR_WORDS]);

console.log(`  было уникальных: ${oldSet.size}`);
console.log(`  стало уникальных: ${newSet.size}`);

const onlyOld = [...oldSet].filter(w => !newSet.has(w));
const onlyNew = [...newSet].filter(w => !oldSet.has(w));
console.log(`  потеряно: ${JSON.stringify(onlyOld)}`);
console.log(`  добавлено: ${JSON.stringify(onlyNew)}`);

// Проверяем по категориям
const checks = [
  ['TYPES', OLD_TYPES, [...TYPES]],
  ['BOOLS', OLD_BOOLS, [...BOOLS]],
  ['OPERATOR_WORDS', OLD_OPERATORS, [...OPERATOR_WORDS]],
  ['KEYWORDS', OLD_KEYWORDS, [...NEW_KEYWORDS]],
];
console.log('\n=== ПО КАТЕГОРИЯМ ===');
for (const [name, oldArr, newArr] of checks) {
  const same = JSON.stringify([...oldArr].sort()) === JSON.stringify([...newArr].sort());
  console.log(`  ${name.padEnd(16)} было ${oldArr.length}, стало ${newArr.length} — ${same ? 'СОВПАДАЕТ' : 'РАЗЛИЧАЕТСЯ'}`);
  if (!same) {
    console.log(`    было:  ${JSON.stringify([...oldArr].sort())}`);
    console.log(`    стало: ${JSON.stringify([...newArr].sort())}`);
  }
}

// Финальная проверка на реальных программах
console.log('\n=== НА ВСЕХ 35 ПРОГРАММАХ ===');
const { tokenizeForHighlight } = await import('../src/components/compiler/syntaxHighlight');
let ok = 0, lossless = 0;
for (const p of PROGRAM_PRESETS) {
  const spans = tokenizeForHighlight(p.code);
  const rebuilt = spans.map(s => s.text).join('');
  if (rebuilt === p.code) lossless++;
  const hasKeyword = spans.some(s => s.kind === 'keyword' || s.kind === 'type' || s.kind === 'bool');
  if (hasKeyword) ok++;
}
console.log(`  программ: ${PROGRAM_PRESETS.length}`);
console.log(`  без потерь текста: ${lossless} из ${PROGRAM_PRESETS.length}`);
console.log(`  с распознанными словами: ${ok} из ${PROGRAM_PRESETS.length}`);
