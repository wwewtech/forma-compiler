import { compileAndRun } from '../src/compiler';
import { PROGRAM_PRESETS } from '../src/compiler/presets';

// Как выглядит корректный while в пресетах
const whilePresets = PROGRAM_PRESETS.filter(p => /while/.test(p.code));
console.log(`программ с while: ${whilePresets.length}`);
for (const p of whilePresets.slice(0, 3)) {
  console.log(`\n--- ${p.id} ---`);
  console.log(p.code);
  const r = compileAndRun(p.code, p.defaultInputs ?? []);
  console.log(`ошибок: ${r.allErrors.map(e => e.code).join(',') || 'нет'}, ПОЛИЗ: ${r.poliz?.items.length}`);
}
