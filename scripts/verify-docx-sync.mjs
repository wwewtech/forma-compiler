/**
 * Сверка ready.docx с настольной программой по всем ключевым таблицам.
 * Данные .docx извлечены скриптами docx-key.py / docx-detail.py.
 */
import { compileAndRun } from '../src/compiler';
import { PROGRAM_PRESETS } from '../src/compiler/presets';
import { TW_TABLE, TL_TABLE, TOP_TABLE } from '../src/compiler/tables';

const line = (t) => console.log(`\n${'='.repeat(72)}\n${t}\n${'='.repeat(72)}`);
let totalChecks = 0;
let totalFails = 0;
const fail = (msg) => { totalFails++; console.log(`  ✗ ${msg}`); };
const ok = (msg) => console.log(`  ✓ ${msg}`);

// ═══════════════════════════════════════════════════════════
line('1. Программа № 1 — по ней строятся все таблицы раздела 3');
// ═══════════════════════════════════════════════════════════
const p1 = PROGRAM_PRESETS.find((p) => p.id === 'valid-1-radices-and-branch');
const r1 = compileAndRun(p1.code, p1.defaultInputs ?? []);
console.log('код программы:');
console.log(p1.code.split('\n').map((l) => '  ' + l).join('\n'));
console.log(`\nлексем: ${r1.lexer.tokens.length}, ПОЛИЗ: ${r1.poliz.items.length}, ошибок: ${r1.allErrors.length}`);
console.log('вывод write():', JSON.stringify(r1.interpreter.output));

// ═══════════════════════════════════════════════════════════
line('2. Таблица 3.3 (TN) — сверка посимвольно');
// ═══════════════════════════════════════════════════════════
const DOCX_TN = [
  ['1', 'int (2сс)', '0x00000005 (машинный код: …0000 0000 0000 0101₂; знач. 5)', '(101B)'],
  ['2', 'int (8сс)', '0x0000000F (машинный код: …0000 0000 0000 1111₂; знач. 15)', '(17O)'],
  ['3', 'int (16сс)', '0x0000001A (машинный код: …0000 0000 0001 1010₂; знач. 26)', '(1AH)'],
  ['4', 'int (10сс)', '0x0000000A (машинный код: …0000 0000 0000 1010₂; знач. 10)', '(10D)'],
  ['5', 'int (10сс)', '0x00000004 (машинный код: …0000 0000 0000 0100₂; знач. 4)', '(4)'],
  ['6', 'float (веществ.)', '0x3E800000 (IEEE 754: S=0, E=01111101₂ [125], M=000000000000…₂; знач. 0.25)', '(2.5E-1)'],
  ['7', 'int (10сс)', '0x00000028 (машинный код: …0000 0000 0010 1000₂; знач. 40)', '(40)'],
  ['8', 'int (10сс)', '0x00000000 (машинный код: …0000 0000 0000 0000₂; знач. 0)', '(0)'],
];
{
  const { formatTnMachineRepresentation } = await import('../src/compiler/tables');
  console.log(`записей в программе TN: ${r1.lexer.tn.length}, в .docx: ${DOCX_TN.length}`);
  DOCX_TN.forEach((row, i) => {
    const entry = r1.lexer.tn[i];
    totalChecks++;
    if (!entry) { fail(`строки ${i + 1} нет в TN программы`); return; }
    const m = formatTnMachineRepresentation(entry);
    const allMatch = m.typeLabel === row[1] && m.machineRepr === row[2] && m.lexemeInParens === row[3];
    if (!allMatch) {
      fail(`строка ${i + 1}: расхождение`);
      if (m.typeLabel !== row[1]) console.log(`      тип: docx=${JSON.stringify(row[1])} прог=${JSON.stringify(m.typeLabel)}`);
      if (m.machineRepr !== row[2]) console.log(`      машинное:\n        docx=${JSON.stringify(row[2])}\n        прог=${JSON.stringify(m.machineRepr)}`);
      if (m.lexemeInParens !== row[3]) console.log(`      лексема: docx=${JSON.stringify(row[3])} прог=${JSON.stringify(m.lexemeInParens)}`);
    } else {
      ok(`строка ${i + 1}: ${row[3]} — все три поля совпадают`);
    }
  });
}

// ═══════════════════════════════════════════════════════════
line('3. Таблица 3.1 (TW) — 19 слов');
// ═══════════════════════════════════════════════════════════
const DOCX_TW = ['int','float','bool','program','var','begin','end','while','do','for','read','dim','then','if','else','write','to','true','false'];
totalChecks++;
if (JSON.stringify([...TW_TABLE]) === JSON.stringify(DOCX_TW)) ok('TW: все 19 слов и порядок совпадают');
else fail(`TW расходятся:\n      docx=${JSON.stringify(DOCX_TW)}\n      прог=${JSON.stringify([...TW_TABLE])}`);

// ═══════════════════════════════════════════════════════════
line('4. Таблица 3.2 (TL) — 21 разделитель');
// ═══════════════════════════════════════════════════════════
const DOCX_TL = ['*','/','+','-','<','>=','or','and','not',';','.','as','(',')','>','<>','=','<=',':','\n',','];
totalChecks++;
if (JSON.stringify([...TL_TABLE]) === JSON.stringify(DOCX_TL)) ok('TL: все 21 разделитель и порядок совпадают');
else fail(`TL расходятся:\n      docx=${JSON.stringify(DOCX_TL)}\n      прог=${JSON.stringify([...TL_TABLE])}`);

// ═══════════════════════════════════════════════════════════
line('5. Таблица 3.5 (TOP) — 44 правила');
// ═══════════════════════════════════════════════════════════
console.log(`правил в программе: ${TOP_TABLE.length}, строк в таблице .docx: 44 (без заголовка)`);
totalChecks++;
if (TOP_TABLE.length === 44) ok('TOP: 44 правила — совпадает с .docx');
else fail(`TOP: в программе ${TOP_TABLE.length}, в .docx 44`);

// ═══════════════════════════════════════════════════════════
line('6. Таблица 2.2 (5 программ) — лексемы, ПОЛИЗ, вывод');
// ═══════════════════════════════════════════════════════════
const DOCX_PROGRAMS = [
  ['valid-1-radices-and-branch', 111, 57, ['48', '12.25', 'true']],
  ['valid-2-for-factorial-sum', 66, 42, ['5', '120', '55']],
  ['valid-3-while-euclid', 54, 31, ['6']],
  ['valid-4-physics-trajectory', 79, 48, ['1','20.095','true','2','30.38','true','3','30.855','true','4','21.52','true','5','2.375','true']],
  ['valid-5-logic-classifier', 101, 53, ['true', 'false', '1']],
];
DOCX_PROGRAMS.forEach(([id, lex, poliz, output], i) => {
  const p = PROGRAM_PRESETS.find((x) => x.id === id);
  const r = compileAndRun(p.code, p.defaultInputs ?? []);
  totalChecks++;
  const lexOk = r.lexer.tokens.length === lex;
  const polizOk = r.poliz.items.length === poliz;
  const outOk = JSON.stringify(r.interpreter.output) === JSON.stringify(output);
  if (lexOk && polizOk && outOk) {
    ok(`программа ${i + 1}: лексем ${lex}, ПОЛИЗ ${poliz}, вывод ${JSON.stringify(output)}`);
  } else {
    fail(`программа ${i + 1} (${id}):`);
    if (!lexOk) console.log(`      лексем: docx=${lex} прог=${r.lexer.tokens.length}`);
    if (!polizOk) console.log(`      ПОЛИЗ: docx=${poliz} прог=${r.poliz.items.length}`);
    if (!outOk) console.log(`      вывод: docx=${JSON.stringify(output)} прог=${JSON.stringify(r.interpreter.output)}`);
  }
});

// ═══════════════════════════════════════════════════════════
line('7. Таблица 3.4 (TI после СиА) — поля');
// ═══════════════════════════════════════════════════════════
{
  console.log(`TI в программе: ${r1.lexer.ti.length} записей`);
  r1.lexer.ti.forEach((e) => console.log(`  ЛА: [${e.index}] ${e.name}: declared=${e.declared}, dataType=${e.dataType}, address=${e.address}`));
  r1.parser.tiAfterSyntax.forEach((e) => console.log(`  СиА: [${e.index}] ${e.name}: declared=${e.declared}, dataType=${e.dataType}, address=${e.address}`));
  totalChecks++;
  // Таблица 3.4 строится по МИНИМАЛЬНОЙ программе (dim a, b int), не по Программе №1.
  const minP = PROGRAM_PRESETS.find((p) => p.id === 'minimal-derivation');
  const minR = compileAndRun(minP.code, []);
  const docxTI = [['a', 'int', 1], ['b', 'int', 2]];
  const progTI = minR.parser.tiAfterSyntax.map((e) => [e.name, e.dataType, e.address]);
  if (JSON.stringify(progTI) === JSON.stringify(docxTI)) ok('TI после СиА: имена, типы и адреса совпадают');
  else fail(`TI: docx=${JSON.stringify(docxTI)} прог=${JSON.stringify(progTI)}`);
}

// ═══════════════════════════════════════════════════════════
line('8. Таблица 3.6 (левосторонний вывод) — 73 шага');
// ═══════════════════════════════════════════════════════════
{
  const min = PROGRAM_PRESETS.find((p) => p.id === 'minimal-derivation');
  const r = compileAndRun(min.code, []);
  console.log(`шагов вывода в программе: ${r.parser.derivation.length}, строк в .docx: 73 (без заголовка)`);
  totalChecks++;
  if (r.parser.derivation.length === 73) ok('вывод: 73 шага — совпадает');
  else fail(`вывод: прог=${r.parser.derivation.length}, docx=73`);
  console.log('первые 3 шага программы:');
  r.parser.derivation.slice(0, 3).forEach((d) => console.log(`  ${d.step}. ${d.rule}`));
}

// ═══════════════════════════════════════════════════════════
line('9. Таблица 3.7 (правила ПОЛИЗ) — код операций');
// ═══════════════════════════════════════════════════════════
{
  const checks = [
    ['завершение точкой (2,11)', () => r1.poliz.items.at(-1).table === 2 && r1.poliz.items.at(-1).code === 11],
    ['присваивание as = (2,12)', () => r1.poliz.items.some((i) => i.table === 2 && i.code === 12)],
    ['чтение R = (2,24)', () => compileAndRun('program var dim a int begin read(a) end.', ['1']).poliz.items.some((i) => i.table === 2 && i.code === 24)],
    ['вывод W = (2,25)', () => r1.poliz.items.some((i) => i.table === 2 && i.code === 25)],
    ['переход ! = (2,22)', () => compileAndRun('program var dim a int begin while a < 3 do a as a + 1 end.', []).poliz.items.some((i) => i.table === 2 && i.code === 22)],
    ['!F = (2,23)', () => compileAndRun('program var dim a int begin if a = 0 then a as 1 end.', []).poliz.items.some((i) => i.table === 2 && i.code === 23)],
  ];
  checks.forEach(([name, fn]) => { totalChecks++; fn() ? ok(name) : fail(name); });
}

// ═══════════════════════════════════════════════════════════
line('10. Таблица 3.9 (трассировка) — 15 шагов');
// ═══════════════════════════════════════════════════════════
{
  const min = PROGRAM_PRESETS.find((p) => p.id === 'minimal-derivation');
  const r = compileAndRun(min.code, []);
  console.log(`шагов интерпретатора: ${r.interpreter.stepsExecuted}, строк в .docx: 15`);
  totalChecks++;
  if (r.interpreter.stepsExecuted === 15) ok('трассировка: 15 шагов — совпадает');
  else fail(`трассировка: прог=${r.interpreter.stepsExecuted}, docx=15`);
  console.log('вывод:', JSON.stringify(r.interpreter.output));
}

console.log(`\n${'='.repeat(72)}`);
console.log(`ПРОВЕРОК: ${totalChecks}, НЕ ПРОШЛО: ${totalFails}`);
console.log('='.repeat(72));
process.exit(totalFails === 0 ? 0 : 1);
