/** Проверка численных фактов: меню, LEX-06, for/while POLIZ. */
import { compileAndRun } from '../src/compiler';

console.log('='.repeat(64));
console.log('ПРОВЕРКА ЗАМЕЧАНИЙ 2-4');
console.log('='.repeat(64));

// ── Замечание 3: точка после цифр ──────────────────────────────
console.log('\n=== 3. ТОЧКА ПОСЛЕ ЦИФР: B/O/D → Вещ → ? ===');
const cases = [
  ['12.', 'десятичное + точка без цифры'],
  ['101B.', 'двоичное + точка'],
  ['17O.', 'восьмеричное + точка'],
  ['1AH.', 'шестнадцатеричное + точка'],
  ['12.5', 'десятичное + точка + цифра (дробь)'],
];
for (const [src, label] of cases) {
  const full = `program var dim a int begin a as ${src} end.`;
  const r = compileAndRun(full, []);
  const codes = r.allErrors.map(e => e.code);
  const last = r.lexer.tokens[r.lexer.tokens.length - 1];
  console.log(`  ${label.padEnd(36)} ${JSON.stringify(codes.length ? codes : 'нет ошибок')}`);
  if (codes.length) {
    console.log(`    сообщение: ${r.allErrors[0].message.slice(0, 70)}`);
  }
}

// ── Замечание 4: for и while ───────────────────────────────────
console.log('\n=== 4. ГЕНЕРАЦИЯ ПОЛИЗ: for vs while ===');
const forSrc = `program var
  dim i, s int
begin
  s as 0;
  for i as 1 to 5 do
    s as s + i
end.`;
const whileSrc = `program var
  dim i, s int
begin
  i as 1:
  s as 0:
  while i <= 5 do begin
    s as s + i:
    i as i + 1
  end
end.`;

for (const [name, src] of [['for', forSrc], ['while', whileSrc]]) {
  const r = compileAndRun(src, []);
  console.log(`\n  ${name}: ${r.poliz ? r.poliz.items.length : 0} элементов ПОЛИЗ`);
  if (r.poliz) {
    r.poliz.items.forEach((it) => {
      console.log(`    ${String(it.index).padStart(2)}  (${it.table},${it.code}) ${it.display.padEnd(8)} ${it.kind}`);
    });
  }
}
