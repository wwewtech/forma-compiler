/** Сравнение двух лексеров: ядро (tokenize) vs подсветка (tokenizeForHighlight). */
import { tokenize } from '../src/compiler/lexer';
import { tokenizeForHighlight } from '../src/components/compiler/syntaxHighlight';
import { TW_TABLE, TL_TABLE } from '../src/compiler/tables';

const cases = [
  'program var dim a int begin a as 1 end.',
  'a as 101B + 17O + 1AH + 2.5E-1',
  '# комментарий # a as 1',
  'if x > 0 then write(x)',
  'while a <> b do a as a - b',
  'read(a, b); write(a)',
  'true and not false or true',
  'a as .5',
  'a as 5.5.5',
  '1AB',
];

console.log('='.repeat(70));
console.log('СРАВНЕНИЕ ЛЕКСЕРОВ');
console.log('='.repeat(70));

// 1. Списки слов
const HL_KEYWORDS = ['program','var','dim','begin','end','if','then','else','for','to','do','while','read','write','as','and','or','not'];
const HL_TYPES = ['int','float','bool'];

console.log('\n1. СПИСКИ СЛОВ');
console.log(`  TW_TABLE (ядро): ${TW_TABLE.length} слов`);
console.log(`  ключевые в подсветке: ${HL_KEYWORDS.length}`);
console.log(`  типы в подсветке: ${HL_TYPES.length}`);

const coreAll = new Set([...TW_TABLE, ...TL_TABLE]);
const hlAll = new Set([...HL_KEYWORDS, ...HL_TYPES, 'true', 'false']);
const onlyCore = [...coreAll].filter(w => !hlAll.has(w));
const onlyHl = [...hlAll].filter(w => !coreAll.has(w));
console.log(`  есть в ядре, нет в подсветке: ${JSON.stringify(onlyCore)}`);
console.log(`  есть в подсветке, нет в ядре: ${JSON.stringify(onlyHl)}`);

// 2. Поведение на примерах
console.log('\n2. ПОВЕДЕНИЕ');
for (const src of cases) {
  const core = tokenize(src);
  const hl = tokenizeForHighlight(src);

  const coreLexemes = core.tokens.map(t => t.lexeme);
  const hlText = hl.map(s => s.text).join('');
  const lossless = hlText === src;
  const coreErrors = core.errors.map(e => e.code);

  console.log(`\n  ${JSON.stringify(src.slice(0, 45))}`);
  console.log(`    ядро:      ${core.tokens.length} лексем, ошибки ${JSON.stringify(coreErrors)}`);
  console.log(`    подсветка: ${hl.length} спанов, без потерь=${lossless}`);
}

// 3. Ключевой тест: ero ошибки в некорректном коде
console.log('\n3. НЕКОРРЕКТНЫЙ КОД: ядро ругается, подсветка?');
const bad = ['19O', '1AB', '5.5.5', '12.', '@', 'dim a int'];
for (const src of bad) {
  const core = tokenize(src);
  const hl = tokenizeForHighlight(src);
  console.log(`  ${JSON.stringify(src).padEnd(12)} ядро: ${JSON.stringify(core.errors.map(e => e.code))} | подсветка: ${hl.length} спанов, ошибок нет (по дизайну)`);
}
