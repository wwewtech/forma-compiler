/** Строгая проверка: ПОЛИЗ для for, дерево, коды ошибок, шаги интерпретатора. */
import { compileAndRun } from '../src/compiler';
import { PROGRAM_PRESETS } from '../src/compiler/presets';
import { tokenize } from '../src/compiler/lexer';

const line = (t) => console.log(`\n${'='.repeat(66)}\n${t}\n${'='.repeat(66)}`);

// ═══ 1. ПОЛИЗ для for ═══
line('1. ПОЛИЗ ДЛЯ ЦИКЛА for');
{
  const src = 'program var\n  dim i int\nbegin\n  for i as 1 to 3 do\n    write(i)\nend.';
  const r = compileAndRun(src, []);
  console.log('ошибки:', r.allErrors.length);
  const items = r.poliz.items;
  console.log('элементов:', items.length);
  items.forEach((it) => {
    const label = it.table === 0 ? `M${it.code}` : `(${it.table},${it.code})`;
    console.log(`  [${it.index}] ${label.padEnd(8)} "${it.display}"  — ${it.meta ?? ''}`);
  });
  console.log('TN:', JSON.stringify(r.lexer.tn.map((n) => `${n.index}=${n.lexeme}`)));
}

// ═══ 2. Дерево и левосторонний вывод ═══
line('2. ДЕРЕВО РАЗБОРА И ВЫВОД');
{
  const min = PROGRAM_PRESETS.find((p) => p.id === 'minimal-derivation');
  const r = compileAndRun(min.code, []);
  console.log('минимальная программа:');
  console.log(min.code.split('\n').map((l) => '  ' + l).join('\n'));
  console.log('лексем:', r.lexer.tokens.length);
  console.log('узлов дерева:', r.parser.tree ? (function count(n) { return 1 + (n.children ?? []).reduce((s, c) => s + count(c), 0); })(r.parser.tree) : null);
  console.log('шагов вывода:', r.parser.derivation?.length ?? null);
  if (r.parser.derivation?.length) {
    r.parser.derivation.slice(0, 8).forEach((d) => console.log(`  ${d.step ?? ''}: ${d.sentential ?? d.form ?? JSON.stringify(d).slice(0, 80)}`));
  }
  console.log('ключи parser:', Object.keys(r.parser));
}

// ═══ 3. Все коды ошибок: точный список ═══
line('3. КОДЫ ОШИБОК: точный список');
const cases = [
  ['ЛА @', 'program var dim a int begin a as 1 @ end.'],
  ['ЛА $', 'program var dim a int begin a as 1 $ end.'],
  ['ЛА 19O', 'program var dim a int begin a as 19O end.'],
  ['ЛА 5.5.5', 'program var dim a float begin a as 5.5.5 end.'],
  ['ЛА 1AB', 'program var dim a int begin a as 1AB end.'],
  ['ЛА точка в комм.', 'program var dim a int begin # x. # a as 1 end.'],
  ['ЛА незакрытый комм.', 'program var dim a int begin # x a as 1 end.'],
  ['СиА нет точки', 'program var dim a int begin a as 1 end'],
  ['СиА нет then', 'program var dim a int begin if a = 1 write(a) end.'],
  ['СеА не объявл.', 'program var dim a int begin b as 1 end.'],
  ['СеА повторно', 'program var dim a int dim a int begin a as 1 end.'],
  ['СеА типы', 'program var dim a int dim f float begin a as f end.'],
  ['RUN деление', 'program var dim a int begin a as 0; write(1 / a) end.'],
];
const found = new Map();
for (const [label, src] of cases) {
  const r = compileAndRun(src, []);
  const codes = r.allErrors.map((e) => e.code);
  console.log(`${label.padEnd(20)} → ${codes.length ? codes.join(', ') : 'нет ошибок'}`);
  for (const e of r.allErrors) {
    if (!found.has(e.code)) found.set(e.code, e.message.slice(0, 60));
  }
}
console.log('\nуникальные коды, полученные опытом:', JSON.stringify([...found.keys()].sort()));

// ═══ 4. Шаги интерпретатора ═══
line('4. ИНТЕРПРЕТАТОР: шаги');
{
  const r = compileAndRun('program var dim a int begin a as 2 + 3; write(a) end.', []);
  console.log('ключи interpreter:', Object.keys(r.interpreter ?? {}));
  console.log('steps:', r.interpreter?.steps?.length ?? 'нет');
  console.log('output:', JSON.stringify(r.interpreter?.output));
}

// ═══ 5. ПОЛИЗ: классы ═══
line('5. ПОЛИЗ: какие классы встречаются');
{
  const r = compileAndRun('program var dim a int begin a as 2 + 3; write(a) end.', []);
  const tables = new Set(r.poliz.items.map((i) => i.table));
  console.log('использованные классы:', JSON.stringify([...tables].sort()));
  for (const t of [...tables].sort()) {
    const ex = r.poliz.items.filter((i) => i.table === t).slice(0, 3);
    console.log(`  класс ${t}: ${JSON.stringify(ex.map((e) => `(${e.table},${e.code}) "${e.display}"`))}`);
  }
}
