import { tokenize } from '../src/compiler/lexer';
const cases = [
  ['LEX-01', 'program var dim a int begin # x. # a as 1 end.'],
  ['LEX-02', 'program var dim a int begin # x'],
  ['LEX-03', 'program var dim a int begin a as 1 @ end.'],
  ['LEX-04', 'program var dim a int begin a as 19O end.'],
  ['LEX-05', 'program var dim a int begin a as 1AB end.'],
  ['LEX-06', 'program var dim a float begin a as 12. end.'],
  ['LEX-07', 'program var dim a float begin a as 1.5E end.'],
];
const found = new Set();
for (const [exp, src] of cases) {
  const codes = tokenize(src).errors.map(e => e.code);
  const ok = codes.includes(exp) ? 'OK' : 'FAIL';
  console.log(`  ${exp}: ${JSON.stringify(codes)} ${ok}`);
  codes.forEach(c => found.add(c));
}
console.log(`\nвыдано: ${found.size} из 7`);
