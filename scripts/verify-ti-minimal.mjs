import { compileAndRun } from '../src/compiler';
import { PROGRAM_PRESETS } from '../src/compiler/presets';

// Таблица 3.4 строится по МИНИМАЛЬНОЙ программе (подпись: "минимальной программы")
const min = PROGRAM_PRESETS.find(p => p.id === 'minimal-derivation');
console.log('=== МИНИМАЛЬНАЯ ПРОГРАММА ===');
console.log(min.code.split('\n').map(l => '  ' + l).join('\n'));
const r = compileAndRun(min.code, []);
console.log(`\nTI записей: ${r.lexer.ti.length}`);
console.log('\nпосле ЛА:');
r.lexer.ti.forEach(e => console.log(`  [${e.index}] ${e.name}: declared=${e.declared}, dataType=${e.dataType}, address=${e.address}, redeclared=${e.redeclared}`));
console.log('\nпосле СиА:');
r.parser.tiAfterSyntax.forEach(e => console.log(`  [${e.index}] ${e.name}: declared=${e.declared}, dataType=${e.dataType}, address=${e.address}, redeclared=${e.redeclared}`));

// Сверка с .docx
const DOCX = [['a','int',1],['b','int',2]];
const PROG = r.parser.tiAfterSyntax.map(e => [e.name, e.dataType, e.address]);
console.log('\n=== СВЕРКА с Таблицей 3.4 ===');
console.log('docx:', JSON.stringify(DOCX));
console.log('прог:', JSON.stringify(PROG));
console.log(JSON.stringify(PROG) === JSON.stringify(DOCX) ? 'СОВПАДАЕТ' : 'РАСХОЖДЕНИЕ');
