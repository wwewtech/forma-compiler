/** Проверка эквивалентности наборов: какие слова в подсветке vs в ядре. */
import { TW_TABLE, TL_TABLE } from '../src/compiler/tables';

// Текущие наборы из syntaxHighlight.ts (до правки)
const KEYWORDS = ['program','var','dim','begin','end','if','then','else','for','to','do','while','read','write','as','and','or','not'];
const TYPES = ['int','float','bool'];
const BOOLS = ['true','false'];
const OPERATOR_WORDS = ['and','or','not'];

const hlAll = new Set([...KEYWORDS, ...TYPES, ...BOOLS, ...OPERATOR_WORDS]);
const coreAll = new Set([...TW_TABLE, ...TL_TABLE]);

console.log('=== ТЕКУЩИЕ НАБОРЫ ПОДСВЕТКИ ===');
console.log(`  KEYWORDS: ${KEYWORDS.length} — ${KEYWORDS.join(' ')}`);
console.log(`  TYPES:    ${TYPES.length} — ${TYPES.join(' ')}`);
console.log(`  BOOLS:    ${BOOLS.length} — ${BOOLS.join(' ')}`);
console.log(`  OPERATOR_WORDS: ${OPERATOR_WORDS.length} — ${OPERATOR_WORDS.join(' ')}`);
console.log(`  всего уникальных: ${hlAll.size}`);

console.log('\n=== ЯДРО TW_TABLE ===');
console.log(`  ${TW_TABLE.length} слов — ${TW_TABLE.join(' ')}`);

console.log('\n=== СРАВНЕНИЕ ===');
const onlyCore = [...coreAll].filter(w => !hlAll.has(w));
const onlyHl = [...hlAll].filter(w => !coreAll.has(w));
console.log(`  в ядре, но НЕ в подсветке: ${JSON.stringify(onlyCore)}`);
console.log(`  в подсветке, но НЕ в ядре: ${JSON.stringify(onlyHl)}`);

// Категории: какие слова TW_TABLE попадают в какую группу
console.log('\n=== РАСКЛАДКА TW_TABLE ПО ГРУППАМ ПОДСВЕТКИ ===');
const groups = { types: [], bools: [], operatorWords: [], keywords: [] };
for (const w of TW_TABLE) {
  if (TYPES.includes(w)) groups.types.push(w);
  else if (BOOLS.includes(w)) groups.bools.push(w);
  else if (OPERATOR_WORDS.includes(w)) groups.operatorWords.push(w);
  else groups.keywords.push(w);
}
console.log(`  типы:      ${JSON.stringify(groups.types)}`);
console.log(`  bool:      ${JSON.stringify(groups.bools)}`);
console.log(`  операторы: ${JSON.stringify(groups.operatorWords)}`);
console.log(`  прочее:    ${JSON.stringify(groups.keywords)}`);

// ВСЕ слова из TW_TABLE покрыты?
const covered = new Set([...groups.types, ...groups.bools, ...groups.operatorWords, ...groups.keywords]);
console.log(`\n  покрыто TW_TABLE: ${covered.size} из ${TW_TABLE.length}`);
console.log(`  не покрыто: ${JSON.stringify(TW_TABLE.filter(w => !covered.has(w)))}`);
