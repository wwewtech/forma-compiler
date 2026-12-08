/** ПОЛИЗ цикла while — на реальной программе из каталога. */
import { compileAndRun } from '../src/compiler';
import { PROGRAM_PRESETS } from '../src/compiler/presets';

const p = PROGRAM_PRESETS.find((x) => x.id === 'valid-3-while-euclid');
const r = compileAndRun(p.code, p.defaultInputs ?? []);

console.log(`программа: ${p.id}`);
console.log(`ошибок: ${r.allErrors.length}`);
console.log(`ПОЛИЗ: ${r.poliz.items.length} элементов\n`);

for (const it of r.poliz.items) {
  console.log(`  ${String(it.index).padStart(2)}  (${it.table},${it.code})  ${it.display.padEnd(10)} ${it.kind.padEnd(8)} ${it.meta ?? ''}`);
}

console.log('\n=== метки ===');
for (const l of r.poliz.labels) {
  console.log(`  метка ${l.index} -> адрес ${l.targetPolizIndex}  ${l.description}`);
}

// Выделяем структуру while: <условие> !F метка ... метка_начала !
console.log("\n=== СТРУКТУРА ЦИКЛА ===");
const items = r.poliz.items;
const jumps = items.filter((i) => i.kind === 'jump');
for (const j of jumps) {
  console.log(`  переход на позиции ${j.index}: (${j.table},${j.code}) ${j.display}`);
}
