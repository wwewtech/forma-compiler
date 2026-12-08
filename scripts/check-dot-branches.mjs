import { compileAndRun } from '../src/compiler';

const cases = [
  ['12.', 'D (10сс) + точка'],
  ['1B.', 'B* + точка'],
  ['17O.', '8* + точка'],
  ['1AH.', '16* + точка'],
  ['12.5', 'Вещ + цифра (ок)'],
  ['12.E5', 'Вещ + E без цифры'],
  ['5.', 'одна цифра + точка'],
  ['0.', 'ноль + точка'],
];

console.log("=== ТОЧКА ПОСЛЕ ЧИСЛА: ОШИБКА И ПОСЛЕДНИЙ ШАГ ЛА ===\n");
for (const [src, label] of cases) {
  const full = `program var dim a int begin a as ${src} end.`;
  const r = compileAndRun(full, []);
  const codes = r.allErrors.map(e => e.code);
  const steps = r.lexer.steps;
  const last = steps[steps.length - 1];
  console.log(`${label.padEnd(28)} ошибки: ${JSON.stringify(codes)}`);
  console.log(`   шаг: ${last?.lexeme} | путь: ${last?.statePath}`);
  if (r.allErrors[0]) {
    console.log(`   сообщение: ${r.allErrors[0].message.slice(0, 78)}`);
  }
}
