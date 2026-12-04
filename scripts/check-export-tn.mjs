import { compileAndRun } from '../src/compiler';

// Что попадает в экспортируемый отчёт (по коду App.tsx:179-195)
const r = compileAndRun('program var dim a int dim f float begin a as 1AH; f as 2.5 end.', []);
const report = {
  tokens: r.lexer.tokens,
  symbols: r.semantic.symbols,
  poliz: r.poliz?.items ?? [],
};
console.log('=== ЭКСПОРТ ОТЧЁТА: есть ли TN ===');
console.log('ключи отчёта по коду App.tsx: generatedAt, program, source, inputs, success, errors, tokens, symbols, poliz, output, variables, stepsExecuted');
console.log('TN в отчёте:', 'tn' in report ? 'да' : 'НЕТ (в отчёт не включена)');
console.log('');
console.log('=== токены содержат numberKind и numericValue ===');
r.lexer.tokens.filter(t => t.table === 3).forEach(t => console.log('  ' + JSON.stringify(t)));

console.log('');
console.log('=== ЧТО БЫЛО БЫ МАШИННЫМ ПРЕДСТАВЛЕНИЕМ ===');
const buf = new ArrayBuffer(8);
const f64 = new Float64Array(buf);
const u8 = new Uint8Array(buf);
f64[0] = 2.5;
console.log('2.5 как float64:');
console.log('  hex:', [...u8].reverse().map(b => b.toString(16).padStart(2,'0')).join(''));
console.log('  биты:', [...u8].reverse().map(b => b.toString(2).padStart(8,'0')).join(''));
f64[0] = 0.1;
console.log('0.1 как float64 hex:', [...u8].reverse().map(b => b.toString(16).padStart(2,'0')).join(''));
console.log('26 (int) hex:', (26).toString(16), '| binary:', (26).toString(2));
