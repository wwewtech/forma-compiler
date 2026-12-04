import { compileAndRun } from '../src/compiler';
import { PROGRAM_PRESETS } from '../src/compiler/presets';

// === Карта: ID из задания -> реальный ID ===
const MAP = {
  'prog-1-arithmetic': 'valid-1-radices-and-branch',
  'minimal-derivation': 'minimal-derivation',
  'err-sem-type-mismatch': 'err-sem-type-mismatch',
  'err-lex-dot-in-comment': 'err-lex-comment-dot',
  'err-sem-redeclare': 'err-sem-redeclared',
  'err-syn-missing-then': 'err-syn-no-then',
};
console.log('=== КАРТА ID ===');
for (const [given, real] of Object.entries(MAP)) {
  const exists = PROGRAM_PRESETS.some(p => p.id === real);
  console.log(`${given.padEnd(28)} -> ${real.padEnd(28)} ${exists ? 'найден' : 'НЕ НАЙДЕН'}`);
}

// === Проверка кодов ошибок на пресетах ===
console.log('\n=== КОДЫ ОШИБОК НА ПРЕСЕТАХ ИЗ ЗАДАНИЯ ===');
const expected = {
  'err-sem-type-mismatch': 'SEM-03',
  'err-lex-comment-dot': 'LEX-01',
  'err-sem-redeclared': 'SEM-01',
  'err-syn-no-then': 'SYN-09',
};
for (const [id, exp] of Object.entries(expected)) {
  const p = PROGRAM_PRESETS.find(x => x.id === id);
  if (!p) { console.log(`${id}: НЕ НАЙДЕН`); continue; }
  const r = compileAndRun(p.code, p.defaultInputs ?? []);
  const codes = r.allErrors.map(e => e.code);
  const match = codes.includes(exp);
  console.log(`${id.padEnd(24)} ожидался ${exp}: получено ${JSON.stringify(codes)} ${match ? 'СОВПАЛО' : 'РАСХОЖДЕНИЕ'}`);
  if (!match) {
    console.log(`   сообщение: ${r.allErrors[0]?.message?.slice(0, 90)}`);
  }
}

// === Префиксы пресетов ===
console.log('\n=== ГРУППЫ ПРЕСЕТОВ ===');
const groups = {};
for (const p of PROGRAM_PRESETS) {
  const g = p.id.startsWith('valid-') ? 'valid' : p.id.startsWith('err-') ? 'err' : p.id.startsWith('hard-') ? 'hard' : 'other';
  groups[g] = (groups[g] || 0) + 1;
}
console.log(JSON.stringify(groups));
