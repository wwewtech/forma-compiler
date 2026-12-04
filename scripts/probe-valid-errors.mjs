/** Почему у валидных программ по 1 ошибке? Показываем полный список. */
import { compileAndRun } from '../src/compiler';
import { PROGRAM_PRESETS } from '../src/compiler/presets';

for (const p of PROGRAM_PRESETS) {
  if (!p.id.startsWith('valid-')) continue;
  const r = compileAndRun(p.code, p.defaultInputs ?? []);
  console.log(`\n=== ${p.id} ===`);
  console.log('всего ошибок:', r.allErrors.length);
  for (const e of r.allErrors) {
    console.log(`  [${e.phase}] ${e.code}: ${e.message}`);
    console.log(`      строка ${e.line}, столбец ${e.column}, лексема: ${JSON.stringify(e.lexeme)}`);
  }
  console.log('вывод интерпретатора:', JSON.stringify(r.interpreter?.output ?? null));
  console.log('шагов:', r.interpreter?.steps?.length ?? null);
}
