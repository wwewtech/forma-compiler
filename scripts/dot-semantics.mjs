import { compileAndRun } from '../src/compiler';

// Точка после чисел в разных ситуациях — точные факты для отчёта
const cases = [
  ['a as 12. end.', 'точка как часть числа'],
  ['a as 12 . end.', 'точка как КОНЕЦ ПРОГРАММЫ'],
  ['a as 12.5 end.', 'точка в дроби'],
  ['a as 12.5. end.', 'дробь + завершающая точка'],
];

for (const [expr, label] of cases) {
  const src = `program var dim a float begin ${expr}`;
  const r = compileAndRun(src, []);
  const errs = r.allErrors.map(e => `${e.code}: ${e.message.slice(0,50)}`);
  const tokens = r.lexer.tokens.map(t => t.lexeme);
  console.log(`\n${label}`);
  console.log(`  код:       ${expr}`);
  console.log(`  лексемы:   ${JSON.stringify(tokens)}`);
  console.log(`  ошибки:    ${JSON.stringify(errs)}`);
  if (r.lexer.steps.length > 3) {
    console.log(`  путь числа: ${r.lexer.steps[r.lexer.steps.length-3]?.statePath}`);
  }
}
