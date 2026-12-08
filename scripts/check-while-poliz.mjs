/** Сравнение: как выглядит while в ПОЛИЗ (корректный синтаксис с ;). */
import { compileAndRun } from '../src/compiler';

const whileSrc = `program var
  dim i, s int
begin
  i as 1;
  s as 0;
  while i <= 5 do begin
    s as s + i;
    i as i + 1
  end
end.`;

const r = compileAndRun(whileSrc, []);
console.log(`ошибок: ${r.allErrors.length}`);
console.log(`ПОЛИЗ: ${r.poliz ? r.poliz.items.length : 0} элементов`);
if (r.poliz) {
  for (const it of r.poliz.items) {
    console.log(`  ${String(it.index).padStart(2)}  (${it.table},${it.code}) ${it.display.padEnd(8)} ${it.kind}`);
  }
}
