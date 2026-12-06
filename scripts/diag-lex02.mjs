import { tokenize } from '../src/compiler/lexer';

// Почему тест на LEX-02 дал LEX-01?
const tests = [
  ['с точкой в конце', 'program var dim a int begin # x a as 1 end.'],
  ['без точки вообще', 'program var dim a int begin # x'],
  ['только комментарий', '# незакрытый'],
  ['с переводом строки', 'program var\n# незакрытый\n'],
];
for (const [label, src] of tests) {
  const r = tokenize(src);
  console.log(`  ${label.padEnd(24)} -> ${JSON.stringify(r.errors.map(e => `${e.code}: ${e.message.slice(0,45)}`))}`);
}
