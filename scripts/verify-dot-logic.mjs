import { compileAndRun } from '../src/compiler';

console.log("=== ПУНКТ 3: точка после цифр — код ===");
console.log("");
console.log("Схема (Рис. 3.4) утверждает: точка после B/O/D -> Вещ -> без цифры -> V (end)");
console.log("Код (lexer.ts:571-576, 738-742):");
console.log("  - точка ВНУТРИ числа (12.) -> путь H->B->O->Вещ -> scanFractionAndOptionalExp");
console.log("  - если после точки НЕ цифра -> LEX-06, состояние ER");
console.log("");

const cases = [
  ['a as 12. end.', 'точка сразу после цифр'],
  ['a as 12.5 end.', 'точка + цифра'],
];
for (const [expr] of cases) {
  const src = `program var dim a float begin ${expr}`;
  const r = compileAndRun(src, []);
  console.log(`  ${expr}`);
  console.log(`    ошибки: ${r.allErrors.map(e => e.code).join(',') || 'нет'}`);
}

console.log("");
console.log("=== ВЫВОД ===");
console.log("Код: H->B->O->D...-> '.' -> Вещ -> [нет цифры] -> ER (LEX-06)");
console.log("Схема: утверждается выход в V, а не ER");
console.log("=> РАСХОЖДЕНИЕ ПОДТВЕРЖДАЕТСЯ на уровне описания, но проверить");
console.log("   саму картинку я не могу — модель не читает изображения.");
