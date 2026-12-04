/**
 * Прямая проверка фактов о компиляторе: импортируем модули, а не смотрим UI.
 * Каждое число здесь — вычислено, не пересказано.
 */
import { TW_TABLE, TL_TABLE, TOP_TABLE, lookTW, lookTL, lookupBinaryOpType, isAssignable } from '../src/compiler/tables';
import { tokenize } from '../src/compiler/lexer';
import { compileAndRun } from '../src/compiler';
import { PROGRAM_PRESETS } from '../src/compiler/presets';

const line = (t) => console.log(`\n${'='.repeat(64)}\n${t}\n${'='.repeat(64)}`);

// ═══ 1. TW / TL ═══
line('1. TW И TL: состав, нумерация, порядок');
console.log('TW длина:', TW_TABLE.length);
console.log('TW:', TW_TABLE.map((w, i) => `${i + 1}=${w}`).join(' '));
console.log('TL длина:', TL_TABLE.length);
console.log('TL:', TL_TABLE.map((w, i) => `${i + 1}=${JSON.stringify(w)}`).join(' '));
console.log('lookTW проверка всех TW:', TW_TABLE.every((w, i) => lookTW(w) === i + 1) ? 'все коды верны' : 'ОШИБКА');
console.log('lookTL проверка всех TL:', TL_TABLE.every((w, i) => lookTL(w) === i + 1) ? 'все коды верны' : 'ОШИБКА');
console.log('lookTW("true") =', lookTW('true'), '| lookTW("false") =', lookTW('false'));
console.log('lookTL("as") =', lookTL('as'), '| lookTL("or") =', lookTL('or'), '| lookTL("and") =', lookTL('and'), '| lookTL("not") =', lookTL('not'));
console.log('lookTL("\\n") =', lookTL('\n'));
console.log('lookTW("as") =', lookTW('as'), '(0 = не найдено, значит as не в TW)');
console.log('lookTL("true") =', lookTL('true'), '(0 = не найдено, значит true не в TL)');
console.log('lookTW("несуществующее") =', lookTW('несуществующее'));

// ═══ 2. TOP ═══
line('2. TOP: количество правил');
console.log('TOP_TABLE.length =', TOP_TABLE.length);
const byOp = {};
for (const r of TOP_TABLE) byOp[r.operator] = (byOp[r.operator] ?? 0) + 1;
console.log('по операторам:', JSON.stringify(byOp));
console.log('lookupBinaryOpType("+","int","int") =', lookupBinaryOpType('+', 'int', 'int'));
console.log('lookupBinaryOpType("/","int","int") =', lookupBinaryOpType('/', 'int', 'int'));
console.log('lookupBinaryOpType("and","bool","bool") =', lookupBinaryOpType('and', 'bool', 'bool'));
console.log('lookupBinaryOpType("+","bool","bool") =', lookupBinaryOpType('+', 'bool', 'bool'), '(null = запрещено)');
console.log('lookupBinaryOpType("=","bool","bool") =', lookupBinaryOpType('=', 'bool', 'bool'));
console.log('isAssignable("float","int") =', isAssignable('float', 'int'));
console.log('isAssignable("int","float") =', isAssignable('int', 'float'));
console.log('isAssignable("bool","int") =', isAssignable('bool', 'int'));

// ═══ 3. Лексер: пограничные литералы ═══
line('3. ЛЕКСЕР на пограничных литералах');
const probe = (src, label) => {
  const r = tokenize(src);
  const nonNl = r.tokens.filter((t) => !(t.table === 2 && t.index === 20));
  console.log(`${label}: токенов=${r.tokens.length} (без \\n: ${nonNl.length})`);
  console.log('  лексемы:', JSON.stringify(nonNl.map((t) => `${t.lexeme}(${t.table},${t.index})`)));
  if (r.errors.length) console.log('  ошибки:', JSON.stringify(r.errors.map((e) => `${e.code}: ${e.message}`)));
};
probe('19O', '19O');
probe('5.5.5', '5.5.5');
probe('12.', '12.');
probe('1AB', '1AB');
probe('.', 'точка');
probe('.5', '.5');
probe('program var dim a int begin a as 1 end.', 'полная минимальная');

// ═══ 4. Комментарии ═══
line('4. КОММЕНТАРИИ');
probe('# комментарий\n1', 'комментарий без точки');
probe('# комм.ентарий\n1', 'комментарий С точкой');
probe('# незакрытый комментарий', 'незакрытый комментарий');
probe('#\n#\n1', 'пустой комментарий');

// ═══ 5. Точка как конец программы ═══
line('5. ОСТАНОВКА НА ТОЧКЕ');
const withTail = tokenize('program var dim a int begin a as 1 end.\nwrite(999)');
console.log('лексем всего:', withTail.tokens.length);
console.log('последние 3:', JSON.stringify(withTail.tokens.slice(-3).map((t) => `${t.lexeme}(${t.table},${t.index})`)));
console.log('есть ли 999 после точки:', withTail.tokens.some((t) => t.lexeme === '999') ? 'ДА' : 'НЕТ');

// ═══ 6. Программы ═══
line('6. ПРЕСЕТЫ: точные метрики');
for (const p of PROGRAM_PRESETS) {
  if (!p.id.startsWith('valid-') && p.id !== 'minimal-derivation') continue;
  const r = compileAndRun(p.code, []);
  console.log(`${p.id}: строк=${p.code.split('\n').length} лексем=${r.lexer.tokens.length} полиз=${r.poliz.items.length} ошибок=${r.allErrors.length}`);
}

// ═══ 7. ПОЛИЗ ═══
line('7. ПОЛИЗ: индексация, формат, завершение');
{
  const r = compileAndRun('program var dim a int begin a as 2 + 3; write(a) end.', []);
  const items = r.poliz.items;
  console.log('индексы:', JSON.stringify(items.map((i) => i.index)));
  console.log('первый index =', items[0].index, '| последний index =', items[items.length - 1].index);
  console.log('элементы:', JSON.stringify(items.map((i) => `[${i.index}](${i.table},${i.code}) "${i.display}"`)));
  console.log('последний элемент:', JSON.stringify(items[items.length - 1]));
  console.log('TN:', JSON.stringify(r.lexer.tn.map((n) => `${n.index}=${n.lexeme}`)));
}

// ═══ 8. Ошибки: сколько собирается ═══
line('8. ОШИБКИ ПО ФАЗАМ');
const errProbe = (src, label) => {
  const r = compileAndRun(src, []);
  console.log(`${label}: всего ошибок=${r.allErrors.length}`);
  for (const e of r.allErrors) console.log(`  [${e.phase}] ${e.code}: ${e.message.slice(0, 70)} (стр ${e.line}, стлб ${e.column})`);
};
errProbe('program var dim a int begin a as 1 @ 2 $; end.', 'ЛА: две ошибки @ и $');
errProbe('program var dim a int begin a as ; b as ; end.', 'СиА: две ошибки');
errProbe('program var dim a int begin b as 1; c as 2; write(d) end.', 'СеА: три ошибки');
errProbe('program var dim a int begin a as 1 @; b as ; end.', 'ЛА + СиА вместе');
