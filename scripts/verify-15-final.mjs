/** Финальная строгая проверка: состояния ЛА, TI, стеки СеА, реестр кодов, дерево. */
import { compileAndRun } from '../src/compiler';
import { tokenize } from '../src/compiler/lexer';
import { TW_TABLE, TL_TABLE } from '../src/compiler/tables';
import { PROGRAM_PRESETS } from '../src/compiler/presets';

const line = (t) => console.log(`\n${'='.repeat(66)}\n${t}\n${'='.repeat(66)}`);

// ═══ 1. Незакрытый комментарий без точки ═══
line('1. НЕЗАКРЫТЫЙ КОММЕНТАРИЙ БЕЗ ТОЧКИ');
{
  const r = tokenize('program var # без точки и без закрытия');
  console.log('ошибки:', JSON.stringify(r.errors.map((e) => `${e.code}: ${e.message}`)));
  const r2 = tokenize('# только комментарий без закрытия');
  console.log('только комментарий:', JSON.stringify(r2.errors.map((e) => e.code)));
}

// ═══ 2. Состояния ЛА в steps ═══
line('2. СОСТОЯНИЯ ЛА: какие statePath встречаются');
{
  const src = 'program var dim a int begin a as 1.5 + 0AFH; b as true; # c # end.';
  const r = tokenize(src);
  const paths = new Set(r.steps.map((s) => s.statePath));
  [...paths].sort().forEach((p) => console.log('  ' + p));
  console.log('\nуникальных путей состояний:', paths.size);
  console.log('состояния из ДС, встречающиеся в путях:',
    JSON.stringify([...new Set([...paths].flatMap((p) => p.split(' → ')))].sort()));
}

// ═══ 3. TI после ЛА vs после СиА ═══
line('3. TI: состояние после ЛА и после СиА');
{
  const src = 'program var\n  dim a, b int\n  dim f float\nbegin\n  a as 1;\n  f as 2.5\nend.';
  const r = compileAndRun(src, []);
  console.log('после ЛА (ti из лексера):');
  r.lexer.ti.forEach((e) => console.log(`  [${e.index}] ${e.name}: declared=${e.declared} dataType=${e.dataType} address=${e.address}`));
  console.log('после СиА (tiAfterSyntax):');
  r.parser.tiAfterSyntax.forEach((e) => console.log(`  [${e.index}] ${e.name}: declared=${e.declared} dataType=${e.dataType} address=${e.address}`));
  console.log('семантика symbols:');
  (r.semantic.symbols ?? []).forEach((e) => console.log(`  [${e.index}] ${e.name}: declared=${e.declared} dataType=${e.dataType} address=${e.address}`));
}

// ═══ 4. Стеки семантики ═══
line('4. СТЕКИ СЕМАНТИКИ');
{
  const r = compileAndRun('program var dim a, b int begin a as 1; b as a + 2 end.', []);
  console.log('ключи semantic:', Object.keys(r.semantic));
  console.log('stackTrace шагов:', r.semantic.stackTrace?.length ?? 'нет');
  console.log('declStackTrace шагов:', r.semantic.declStackTrace?.length ?? 'нет');
  if (r.semantic.stackTrace?.length) {
    r.semantic.stackTrace.slice(0, 5).forEach((s) =>
      console.log(`  шаг ${s.step}: ${s.operation} | до=[${s.stackBefore}] после=[${s.stackAfter}]`));
  }
  if (r.semantic.declStackTrace?.length) {
    r.semantic.declStackTrace.slice(0, 5).forEach((s) =>
      console.log(`  decl ${s.step}: ${s.operation} | до=[${s.stackBefore}] после=[${s.stackAfter}]`));
  }
}

// ═══ 5. Дерево: нетерминалы ═══
line('5. ДЕРЕВО: узлы и нетерминалы');
{
  const min = PROGRAM_PRESETS.find((p) => p.id === 'minimal-derivation');
  const r = compileAndRun(min.code, []);
  const tree = r.parser.parseTree;
  const count = (n) => 1 + (n.children ?? []).reduce((s, c) => s + count(c), 0);
  const collect = (n, set) => { if (n.children?.length) set.add(n.label); (n.children ?? []).forEach((c) => collect(c, set)); return set; };
  console.log('узлов всего:', count(tree));
  console.log('корень:', tree.label);
  console.log('нетерминалы в дереве:', JSON.stringify([...collect(tree, new Set())].sort()));
  console.log('нетерминалы в выводе:', JSON.stringify([...new Set(r.parser.derivation.map((d) => d.nonTerminal))].sort()));
  console.log('шагов вывода:', r.parser.derivation.length);
}

// ═══ 6. Реестр кодов: сколько объявлено в коде ═══
line('6. РЕЕСТР КОДОВ В ИСХОДНИКАХ');
{
  const fs = await import('node:fs');
  for (const f of ['lexer', 'parser', 'semantic', 'poliz']) {
    const text = fs.readFileSync(`src/compiler/${f}.ts`, 'utf8');
    const codes = [...new Set([...text.matchAll(/'(LEX|SYN|SEM|RUN)-(\d+)'/g)].map((m) => m[0].replace(/'/g, '')))];
    const nums = codes.map((c) => Number(c.split('-')[1])).sort((a, b) => a - b);
    console.log(`${f}: ${codes.length} кодов, номера ${nums[0]}..${nums[nums.length - 1]}: ${nums.join(',')}`);
  }
}

// ═══ 7. Вывод программ с правильным вводом ═══
line('7. ВЫВОД ПРОГРАММ (с defaultInputs)');
for (const p of PROGRAM_PRESETS) {
  if (!p.id.startsWith('valid-') && p.id !== 'minimal-derivation') continue;
  const r = compileAndRun(p.code, p.defaultInputs ?? []);
  const out = r.interpreter?.output ?? [];
  console.log(`${p.id}`);
  console.log(`   строк=${p.code.split('\n').length} лексем=${r.lexer.tokens.length} полиз=${r.poliz.items.length} шагов=${r.interpreter?.stepsExecuted ?? '?'} ошибок=${r.allErrors.length}`);
  console.log(`   write(): ${JSON.stringify(out)}`);
}

// ═══ 8. Что происходит при ошибке ЛА: доходит ли до СиА ═══
line('8. ОСТАНОВКА КОНВЕЙЕРА ПРИ ОШИБКЕ ЛА');
{
  const r = compileAndRun('program var dim a int begin a as 1 @ end.', []);
  console.log('ошибок:', r.allErrors.length);
  console.log('лексер: токенов', r.lexer.tokens.length, '| ошибок', r.lexer.errors.length);
  console.log('парсер: ошибок', r.parser.errors.length, '| есть дерево?', Boolean(r.parser.parseTree));
  console.log('семантика: ошибок', r.semantic.errors.length);
  console.log('полиз: элементов', r.poliz.items.length, '| ошибок', r.poliz.errors?.length ?? 0);
}
