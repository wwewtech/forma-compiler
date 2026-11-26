import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileAndRun,
  executePoliz,
  lookTL,
  lookTW,
  lookupBinaryOpType,
  parse,
  TL_SORTED_INDEX,
  TL_TABLE,
  tokenize,
  TOP_TABLE,
  TW_SORTED_INDEX,
  TW_TABLE,
} from './index';
import { PROGRAM_PRESETS } from './presets';
import { ParseTreeNode } from './types';

const FORMAL_GRAMMAR_RULES = `Prog  → program var DclL begin StL end .
DclL  → Dcl | Dcl DclL
Dcl   → dim IdL Typ
IdL   → Id | Id , IdL
Typ   → int | float | bool
StL   → Stm | Stm ; StL
Stm   → Smp | Smp : Stm | Smp \\n Stm
Smp   → Id as Expr
       | if Expr then Stm
       | if Expr then Stm else Stm
       | for Id as Expr to Expr do Stm
       | while Expr do Stm
       | read ( IdL )
       | write ( ExL )
ExL   → Expr | Expr , ExL
Expr  → Opd | Opd RelOp Expr
Opd   → Trm | Trm AddOp Opd
Trm   → Fct | Fct MulOp Trm
Fct   → Id | Num | Log | UnOp Fct | ( Expr )
RelOp → <> | = | < | <= | > | >=
AddOp → + | - | or
MulOp → * | / | and
UnOp  → not
Log   → true | false
Id    → Let | Let IdT
IdT   → Let | Dig | Let IdT | Dig IdT
Num   → Int | Real
Int   → Bin | Oct | Dec | Hex
Bin   → BinD B | BinD b
BinD  → 0 | 1 | 0 BinD | 1 BinD
Oct   → OctD O | OctD o
OctD  → OctS | OctS OctD
Dec   → NS | NS D | NS d
Hex   → Dig H | Dig h | Dig HexT H | Dig HexT h
HexT  → HexS | HexS HexT
Real  → NS Ord | . NS | . NS Ord | NS . NS | NS . NS Ord
Ord   → E NS | E + NS | E - NS | e NS | e + NS | e - NS
NS    → Dig | Dig NS
Let   → A | B | ... | Z | a | b | ... | z
Dig   → 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
OctS  → 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
HexS  → Dig | A | B | C | D | E | F | a | b | c | d | e | f`;

function collectLeaves(node: ParseTreeNode, acc: string[] = []): string[] {
  if (node.isTerminal || node.children.length === 0) {
    acc.push(node.label);
    return acc;
  }
  for (const child of node.children) {
    collectLeaves(child, acc);
  }
  return acc;
}

function buildAllowedProductionSet(grammarText: string): Set<string> {
  const allowed = new Set<string>();
  let currentLhs = '';
  for (const rawLine of grammarText.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    let rhsPart = '';
    const arrow = line.includes('→') ? '→' : line.includes('->') ? '->' : null;
    if (arrow) {
      const [lhs, rhs] = line.split(arrow);
      currentLhs = lhs.trim();
      rhsPart = rhs.trim();
    } else if (line.startsWith('|')) {
      rhsPart = line.slice(1).trim();
    } else {
      continue;
    }
    for (const alt of rhsPart.split('|').map((s) => s.trim()).filter(Boolean)) {
      allowed.add(`${currentLhs} → ${alt}`);
    }
  }
  // Разворачиваем сокращённую запись A | B | ... | Z | a | b | ... | z в Let
  for (let c = 65; c <= 90; c++) allowed.add(`Let → ${String.fromCharCode(c)}`);
  for (let c = 97; c <= 122; c++) allowed.add(`Let → ${String.fromCharCode(c)}`);
  return allowed;
}

test('TW, TL и TOP используют упорядоченный бинарный поиск с сохранением точных 1-индексированных кодов варианта 112315', () => {
  // Проверка лексикографической отсортированности индексных таблиц
  for (let i = 1; i < TW_SORTED_INDEX.length; i++) {
    assert.ok(TW_SORTED_INDEX[i - 1].key < TW_SORTED_INDEX[i].key);
  }
  for (let i = 1; i < TL_SORTED_INDEX.length; i++) {
    assert.ok(TL_SORTED_INDEX[i - 1].key < TL_SORTED_INDEX[i].key);
  }

  // Все 19 ключевых слов и 21 разделитель находят свой точный 1-based код
  TW_TABLE.forEach((word, idx) => {
    assert.equal(lookTW(word), idx + 1);
  });
  TL_TABLE.forEach((delim, idx) => {
    assert.equal(lookTL(delim), idx + 1);
  });
  assert.equal(lookTW('nonexistent'), 0);
  assert.equal(lookTL('@@'), 0);

  // Все 44 записи TOP находятся бинарным поиском
  assert.equal(TOP_TABLE.length, 44);
  for (const r of TOP_TABLE) {
    assert.equal(lookupBinaryOpType(r.operator, r.leftType, r.rightType), r.resultType);
  }
  assert.equal(lookupBinaryOpType('+', 'int', 'bool'), null);
});

test('Прямой ЛА завершается в состоянии V по завершающей точке (2, 11) и немедленно останавливается в ER при ошибке', () => {
  // 1. Ошибка LEX-01 (точка в комментарии) останавливает сканирование немедленно в ER
  const errComment = PROGRAM_PRESETS.find((p) => p.id === 'err-lex-comment-dot')!;
  const resErr = compileAndRun(errComment.code);
  assert.equal(resErr.lexer.errors.length, 1);
  assert.equal(resErr.lexer.errors[0].code, 'LEX-01');
  // После комментария на строке 4 строка 5 ('a as 5;') НЕ должна быть просканирована
  assert.equal(resErr.lexer.tn.length, 0, 'После ER лексер не должен добавлять числа в TN');
  assert.ok(!resErr.lexer.tokens.some((t) => t.lexeme === 'write'));

  // 2. Завершающая точка программы (end.) выдаёт (2, 11) и переводит автомат в V (игнорируя хвостовой мусор)
  const minimal = PROGRAM_PRESETS.find((p) => p.id === 'minimal-derivation')!;
  const resMin = compileAndRun(minimal.code);
  const lastToken = resMin.lexer.tokens[resMin.lexer.tokens.length - 1];
  assert.equal(lastToken.table, 2);
  assert.equal(lastToken.index, 11);
  assert.equal(lastToken.lexeme, '.');
  const lastStep = resMin.lexer.steps[resMin.lexer.steps.length - 1];
  assert.ok(lastStep.statePath.includes('→ V'));
});

test('СиА строит изоморфные формальной грамматике G (разд. 2.3) дерево разбора без наложений и цепочку левостороннего вывода', () => {
  const allowedRules = buildAllowedProductionSet(FORMAL_GRAMMAR_RULES);
  const minimal = PROGRAM_PRESETS.find((p) => p.id === 'minimal-derivation')!;
  const res = compileAndRun(minimal.code);
  assert.equal(res.allErrors.length, 0);
  assert.ok(res.parser.parseTree !== null);
  assert.equal(res.parser.parseTree!.label, 'Prog');

  // Каждый шаг левостороннего вывода обязан строго принадлежать множеству правил P из раздела 2.3
  assert.ok(res.parser.derivation.length > 60, `Ожидалось >60 шагов вывода, получено ${res.parser.derivation.length}`);
  for (const step of res.parser.derivation) {
    assert.ok(
      allowedRules.has(step.rule),
      `Шаг ${step.step} содержит правило вне грамматики G: «${step.rule}»`,
    );
  }

  // То же самое проверяем на всех 5 содержательных программах (2сс/8сс/10сс/16сс/вещ/for/while/if/else/read/write/not/составной)
  for (const preset of PROGRAM_PRESETS.filter((p) => p.category === 'valid')) {
    const r = compileAndRun(preset.code, preset.defaultInputs);
    assert.equal(r.allErrors.length, 0);
    for (const step of r.parser.derivation) {
      assert.ok(
        allowedRules.has(step.rule),
        `В пресете ${preset.id} шаг ${step.step} не входит в P: «${step.rule}»`,
      );
    }
  }

  const finalSentential = res.parser.derivation[res.parser.derivation.length - 1].sententialForm;
  assert.equal(
    finalSentential,
    'program var dim a , b int begin a as 1 0 + 2 * 3 ; b as a - 4 ; write ( b ) end .',
  );

  // Листья дерева разбора слева направо совпадают с финальной цепочкой терминалов
  const leaves = collectLeaves(res.parser.parseTree!);
  assert.equal(leaves.join(' '), finalSentential);
});

test('СеА ведёт стек описаний (inst(0)/instl/dec) и стек типов со знаками операций (методичка рис. 2.7–2.8) и требует int в for', () => {
  const minimal = PROGRAM_PRESETS.find((p) => p.id === 'minimal-derivation')!;
  const res = compileAndRun(minimal.code);
  assert.ok((res.semantic.declStackTrace?.length ?? 0) >= 4);
  // В стеке проверки типов для 10 + 2 * 3 должны встречаться знаки операций '+' и '*'
  assert.ok(res.semantic.stackTrace.some((s) => s.stackAfter.includes('+')));
  assert.ok(res.semantic.stackTrace.some((s) => s.stackAfter.includes('*')));

  // Цикл for со счётчиком float обязан вызывать SEM-08
  const badFor = `program var
    dim x float
  begin
    for x as 1.0 to 5.0 do
      write(x)
  end.`;
  const resBadFor = compileAndRun(badFor);
  assert.ok(resBadFor.semantic.errors.some((e) => e.code === 'SEM-08'));
});

test('ПОЛИЗ использует 1-индексацию, завершается точкой (2, 11) без TN[0], и все 5 содержательных программ выполняются корректно', () => {
  const validPresets = PROGRAM_PRESETS.filter((p) => p.category === 'valid' || p.category === 'minimal');
  for (const preset of validPresets) {
    const res = compileAndRun(preset.code, preset.defaultInputs);
    assert.equal(res.allErrors.length, 0, `Ошибка в пресете ${preset.id}: ${res.allErrors.map((e) => e.message).join('; ')}`);
    assert.ok(res.poliz !== null);
    assert.equal(res.poliz!.items[0].index, 1, 'Нумерация ПОЛИЗ должна начинаться с 1');
    const last = res.poliz!.items[res.poliz!.items.length - 1];
    assert.equal(last.table, 2);
    assert.equal(last.code, 11);
    assert.equal(last.display, '.');
    // Ни один элемент TN в ПОЛИЗ не должен иметь фиктивный индекс 0
    for (const item of res.poliz!.items) {
      if (item.table === 3) {
        assert.ok(item.code >= 1, `Фиктивный индекс TN[0] найден в пресете ${preset.id}`);
      }
    }
    assert.ok(res.interpreter !== null && res.interpreter.errors.length === 0);
  }

  // Проверка точных вычислений программ
  const rMin = compileAndRun(PROGRAM_PRESETS.find((p) => p.id === 'minimal-derivation')!.code);
  assert.deepEqual(rMin.interpreter?.output, ['12']);

  const r2 = compileAndRun(PROGRAM_PRESETS.find((p) => p.id === 'valid-2-for-factorial-sum')!.code, ['5']);
  assert.deepEqual(r2.interpreter?.output, ['5', '120', '55']);

  const r3 = compileAndRun(PROGRAM_PRESETS.find((p) => p.id === 'valid-3-while-euclid')!.code, ['48', '18']);
  assert.deepEqual(r3.interpreter?.output, ['6']);
});

test('Все 9 контрольных тестов ошибок срабатывают с точными кодами LEX/SYN/SEM/RUN', () => {
  const expected: Record<string, string> = {
    'err-lex-bad-char': 'LEX-03',
    'err-lex-hex-no-h': 'LEX-05',
    'err-lex-comment-dot': 'LEX-01',
    'err-syn-no-dot': 'SYN-08',
    'err-syn-no-then': 'SYN-15',
    'err-sem-undeclared': 'SEM-02',
    'err-sem-redeclared': 'SEM-01',
    'err-sem-type-mismatch': 'SEM-04',
    'err-run-div-zero': 'RUN-15',
  };
  for (const [id, code] of Object.entries(expected)) {
    const preset = PROGRAM_PRESETS.find((p) => p.id === id)!;
    const res = compileAndRun(preset.code, preset.defaultInputs);
    assert.ok(
      res.allErrors.some((e) => e.code === code),
      `Пресет ${id} должен давать код ${code}, получено: ${res.allErrors.map((e) => e.code).join(', ')}`,
    );
  }
});

test('Регрессия ЛА: UTF-8 BOM, переводы строк CR (\\r), суррогатные пары (эмодзи) и переполнение чисел', () => {
  // 1. UTF-8 BOM в начале исходного текста не вызывает LEX-03
  const bomRes = compileAndRun('\uFEFFprogram var dim a int begin a as 7; write(a) end.');
  assert.equal(bomRes.allErrors.length, 0);
  assert.deepEqual(bomRes.interpreter?.output, ['7']);

  // 2. Одиночный CR (\r) трактуется как перенос строки (2, 20) и инкрементирует номер строки
  const crRes = compileAndRun('program var\rdim a int\rbegin\ra as 10\rwrite(a)\rend.');
  assert.equal(crRes.allErrors.length, 0);
  assert.deepEqual(crRes.interpreter?.output, ['10']);
  assert.ok(crRes.lexer.tokens.some((t) => t.table === 2 && t.index === 20));
  const writeTok = crRes.lexer.tokens.find((t) => t.lexeme === 'write');
  assert.equal(writeTok?.line, 5);

  // 3. CRLF (\r\n) генерирует ровно один токен (2, 20) на строку
  const crlfRes = compileAndRun('program var\r\ndim a int\r\nbegin\r\na as 1\r\nwrite(a)\r\nend.');
  assert.equal(crlfRes.allErrors.length, 0);
  const nlCount = crlfRes.lexer.tokens.filter((t) => t.table === 2 && t.index === 20).length;
  assert.equal(nlCount, 5);

  // 4. Суррогатная пара UTF-16 (🚀) отображается целиком в LEX-03 без разорванного кода
  const emojiRes = compileAndRun('program var dim a int begin a as 1 🚀; write(a) end.');
  assert.equal(emojiRes.lexer.errors.length, 1);
  assert.equal(emojiRes.lexer.errors[0].code, 'LEX-03');
  assert.equal(emojiRes.lexer.errors[0].lexeme, '🚀');
  assert.ok(emojiRes.lexer.errors[0].message.includes('«🚀»'));

  // 5. Переполнение вещественного литерала (1E309 -> LEX-06) и целого литерала (LEX-04)
  const realOverflow = compileAndRun('program var dim x float begin x as 1E309; write(x) end.');
  assert.equal(realOverflow.lexer.errors[0]?.code, 'LEX-06');

  const intOverflow = compileAndRun('program var dim x int begin x as 999999999999999999999; write(x) end.');
  assert.equal(intOverflow.lexer.errors[0]?.code, 'LEX-04');
});

test('Регрессия СиА: многострочные выражения/разделители и вложенные циклы while/if (Prime и Collatz)', () => {
  // 1. Токен на каждой строке (перенос перед ',', ':', '+', '*')
  const tokenPerLine = compileAndRun(
    'program\nvar\ndim\na\n,\nb\nint\nbegin\na\nas\n1\n+\n2\n*\n3\n:\nb\nas\na\n-\n1\n;\nwrite\n(\na\n,\nb\n)\nend\n.',
  );
  assert.equal(tokenPerLine.allErrors.length, 0, tokenPerLine.allErrors.map((e) => e.message).join('; '));
  assert.deepEqual(tokenPerLine.interpreter?.output, ['7', '6']);

  // 2. Проверка простоты числа с однострочным внутренним while и if внутри многострочного while
  const primeCode = `program var dim n, d, rem int dim isPrime bool begin
  read(n);
  isPrime as true;
  d as 2;
  while (d * d <= n) and isPrime do
    rem as n
    while rem >= d do rem as rem - d
    if rem = 0 then isPrime as false
    d as d + 1;
  write(isPrime)
end.`;
  const p29 = compileAndRun(primeCode, ['29']);
  assert.equal(p29.allErrors.length, 0, p29.allErrors.map((e) => e.message).join('; '));
  assert.deepEqual(p29.interpreter?.output, ['true']);

  const p25 = compileAndRun(primeCode, ['25']);
  assert.equal(p25.allErrors.length, 0);
  assert.deepEqual(p25.interpreter?.output, ['false']);

  // 3. Гипотеза Коллатца с вложенным однострочным while через ':' и однострочным if-else
  const collatzCode = `program var dim n, steps, rem, q int begin
  read(n);
  steps as 0;
  while n > 1 do
    rem as n : q as 0
    while rem >= 2 do rem as rem - 2 : q as q + 1
    if rem = 0 then n as q else n as 3 * n + 1
    steps as steps + 1;
  write(steps)
end.`;
  const c6 = compileAndRun(collatzCode, ['6']);
  assert.equal(c6.allErrors.length, 0, c6.allErrors.map((e) => e.message).join('; '));
  assert.deepEqual(c6.interpreter?.output, ['8']);
});

test('Регрессия СеА, ПОЛИЗ и интерпретатора: оба необъявленных операнда, иммутабельность lexer.tn, строгий read и RUN-16', () => {
  // 1. В выражении u1 + u2 обе необъявленные переменные получают SEM-02
  const dualUndecl = compileAndRun('program var dim a int begin a as u1 + u2; write(a) end.');
  const sem02Lexemes = dualUndecl.semantic.errors
    .filter((e) => e.code === 'SEM-02')
    .map((e) => e.lexeme);
  assert.deepEqual(sem02Lexemes, ['u1', 'u2']);

  // 2. Цикл for без литерала «1» не мутирует lexer.tn (инвариант прохода 1)
  const forNoOne = compileAndRun('program var dim i, s int begin s as 0; for i as 2 to 5 do s as s + i; write(s) end.');
  assert.equal(forNoOne.allErrors.length, 0);
  assert.deepEqual(forNoOne.interpreter?.output, ['14']);
  assert.deepEqual(
    forNoOne.lexer.tn.map((n) => n.lexeme),
    ['0', '2', '5'],
    'Генерация ПОЛИЗ для for не должна мутировать таблицу TN лексера',
  );

  // 3. Строгая валидация read(float) отклоняет Infinity, -Infinity, NaN, 0x1F, 0b101, 1e999
  const readFloatCode = 'program var dim x float begin read(x); write(x) end.';
  for (const badInput of ['Infinity', '-Infinity', 'NaN', '0x1F', '0b101', '1e999', '12,5']) {
    const r = compileAndRun(readFloatCode, [badInput]);
    assert.equal(
      r.interpreter?.errors[0]?.code,
      'RUN-09',
      `Вход «${badInput}» для float должен отклоняться кодом RUN-09`,
    );
  }
  const goodFloat = compileAndRun(readFloatCode, ['-3.5e2']);
  assert.equal(goodFloat.allErrors.length, 0);
  assert.deepEqual(goodFloat.interpreter?.output, ['-350.0']);

  // 4. Переполнение при вводе int -> RUN-09
  const bigIntRead = compileAndRun('program var dim n int begin read(n); write(n) end.', ['99999999999999999999']);
  assert.equal(bigIntRead.interpreter?.errors[0]?.code, 'RUN-09');

  // 5. Арифметическое переполнение во время выполнения -> RUN-16
  const floatOverflow = compileAndRun('program var dim x float begin x as 1E308 * 10.0; write(x) end.');
  assert.equal(floatOverflow.interpreter?.errors[0]?.code, 'RUN-16');

  const intMulOverflow = compileAndRun(
    'program var dim a, b int begin a as 900000000; b as a * a; write(b) end.',
  );
  assert.equal(intMulOverflow.interpreter?.errors[0]?.code, 'RUN-16');

  // 6. Нормализация -0.0 -> 0.0
  const negZero = compileAndRun('program var dim x float begin read(x); x as x * 0.0; write(x) end.', ['-1.5']);
  assert.equal(negZero.allErrors.length, 0);
  assert.deepEqual(negZero.interpreter?.output, ['0.0']);
});

test('Регрессия 150-тестового прогона (T008, T025, T037, T056, T057, T149, T150) и эталонные метрики ПГУТИ', () => {
  const allowedRules = buildAllowedProductionSet(FORMAL_GRAMMAR_RULES);

  // 0. Эталонная программа valid-1-radices-and-branch сохраняет точные метрики 111 / 462 / 7 / 57 / 51
  const refPreset = PROGRAM_PRESETS.find((p) => p.id === 'valid-1-radices-and-branch')!;
  const refRes = compileAndRun(refPreset.code, refPreset.defaultInputs);
  assert.equal(refRes.allErrors.length, 0);
  assert.equal(refRes.lexer.tokens.length, 111);
  assert.equal(refRes.parser.derivation.length, 462);
  assert.equal(refRes.semantic.symbols.length, 7);
  assert.equal(refRes.poliz?.items.length, 57);
  assert.equal(refRes.interpreter?.stepsExecuted, 51);

  // 1. T008: точка сразу после суффикса целого (10B.5, 10O.5, 10D.5, 10H.5) отклоняется именно в ЛА
  const badSuffixedDots: [string, string][] = [
    ['10B.5', 'LEX-04'],
    ['10O.5', 'LEX-04'],
    ['10D.5', 'LEX-04'],
    ['10H.5', 'LEX-05'],
  ];
  for (const [lit, expectedCode] of badSuffixedDots) {
    const r = compileAndRun(`program var dim a int begin a as ${lit}; write(a) end.`);
    assert.equal(r.lexer.errors.length, 1, `Литерал «${lit}» должен давать лексическую ошибку`);
    assert.equal(r.lexer.errors[0].code, expectedCode, `Литерал «${lit}» должен давать ${expectedCode}`);
    assert.equal(r.parser.errors.length, 0);
  }

  // 2. T025: строго по Алгоритму 2.1 методички ПГУТИ ЛА останавливается в V на точке '.',
  //    а прямой вызов parse() с лишними токенами после end. выдаёт SYN-09
  const trailingRes = compileAndRun('program var dim a int begin a as 1 end. a as 2');
  assert.equal(trailingRes.allErrors.length, 0);
  assert.ok(trailingRes.lexer.steps[trailingRes.lexer.steps.length - 1].statePath.includes('→ V'));

  const validLex = tokenize('program var dim a int begin a as 1 end.');
  const extraTokens = [
    ...validLex.tokens,
    { table: 4 as const, index: 1, lexeme: 'a', line: 1, column: 41 },
  ];
  const directSyn09 = parse(extraTokens, validLex.ti);
  assert.equal(directSyn09.errors[0]?.code, 'SYN-09');

  // 3. T037: смешанные табуляция (\t = 8 позиций) и пробелы в parseControlBody не захватывают внешние операторы
  const tabMixCode =
    'program var dim a, b int begin\n  a as 0\n  if false then\n\ta as 1\n  b as 2\n  write(a, b)\nend.';
  const tabMixRes = compileAndRun(tabMixCode);
  assert.equal(tabMixRes.allErrors.length, 0, tabMixRes.allErrors.map((e) => e.message).join('; '));
  assert.deepEqual(tabMixRes.interpreter?.output, ['0', '2']);

  // 4. T056: частичный вывод при синтаксической ошибке не портит DclL в TypL и содержит только правила из P
  const synErrCases = [
    'program var dim a int begin a as 1; if a > 0 a as 2 end.',
    'program var dim a int dim b float begin a as 1 : b as end.',
    'program var dim a int begin if a > 0 then a as 1 else a as end.',
  ];
  for (const badCode of synErrCases) {
    const r = compileAndRun(badCode);
    assert.ok(r.parser.errors.length >= 1);
    assert.ok(r.parser.derivation.length >= 3);
    let prevForm = 'Prog';
    for (const step of r.parser.derivation) {
      assert.ok(
        allowedRules.has(step.rule),
        `Частичный вывод при ошибке содержит правило вне P: «${step.rule}»`,
      );
      assert.ok(
        !step.sententialForm.includes('TypL'),
        `Обнаружено искажение нетерминала TypL: «${step.sententialForm}»`,
      );
      assert.notEqual(
        step.sententialForm,
        prevForm,
        `Шаг ${step.step} («${step.rule}») не изменил сентенциальную форму`,
      );
      prevForm = step.sententialForm;
    }
  }

  // 5. T057: buildLeftmostDerivation сохраняет реальные номера строк из исходного текста
  const multilineCode = [
    'program var', // строка 1
    '  dim a, b int', // строка 2
    'begin', // строка 3
    '  a as 5;', // строка 4
    '  b as a + 3;', // строка 5
    '', // строка 6
    '  write(a, b)', // строка 7
    'end.', // строка 8
  ].join('\n');
  const mlRes = compileAndRun(multilineCode);
  assert.equal(mlRes.allErrors.length, 0);
  const writeStep = mlRes.parser.derivation.find((s) => s.rule === 'Smp → write ( ExL )');
  assert.ok(writeStep, 'Шаг Smp → write ( ExL ) должен присутствовать в выводе');
  assert.equal(writeStep.line, 7, `Ожидалась строка 7 исходника, получено ${writeStep.line}`);
  const dclStep = mlRes.parser.derivation.find((s) => s.rule === 'Dcl → dim IdL Typ');
  assert.equal(dclStep?.line, 2);

  // 6. T149: прямой вызов executePoliz отклоняет сравнение bool с int/float кодом RUN-14
  const badEqPoliz = {
    items: [
      { index: 1, table: 1 as const, code: 18, display: 'true', kind: 'const' as const },
      { index: 2, table: 3 as const, code: 1, display: '1', kind: 'const' as const },
      { index: 3, table: 2 as const, code: lookTL('='), display: '=', kind: 'op' as const },
      { index: 4, table: 2 as const, code: 11, display: '.', kind: 'end' as const },
    ],
    labels: [],
  };
  const badEqRes = executePoliz(
    badEqPoliz,
    [],
    [{ index: 1, lexeme: '1', kind: 'dec', dataType: 'int', value: 1 }],
  );
  assert.equal(badEqRes.errors[0]?.code, 'RUN-14');

  // 7. T150: прямой вызов executePoliz отклоняет переход за границы ПОЛИЗ кодами RUN-05 / RUN-06
  const badJmpPoliz = {
    items: [
      { index: 1, table: 0 as const, code: 999, display: 'p999', kind: 'label' as const },
      { index: 2, table: 2 as const, code: 22, display: '!', kind: 'jump' as const },
      { index: 3, table: 2 as const, code: 11, display: '.', kind: 'end' as const },
    ],
    labels: [],
  };
  assert.equal(executePoliz(badJmpPoliz, [], []).errors[0]?.code, 'RUN-05');

  const badJmpFalsePoliz = {
    items: [
      { index: 1, table: 1 as const, code: 19, display: 'false', kind: 'const' as const },
      { index: 2, table: 0 as const, code: 0, display: 'p0', kind: 'label' as const },
      { index: 3, table: 2 as const, code: 23, display: '!F', kind: 'jump' as const },
      { index: 4, table: 2 as const, code: 11, display: '.', kind: 'end' as const },
    ],
    labels: [],
  };
  assert.equal(executePoliz(badJmpFalsePoliz, [], []).errors[0]?.code, 'RUN-06');
});


