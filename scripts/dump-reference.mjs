import { writeFileSync } from 'node:fs';
import { PROGRAM_PRESETS } from '../src/compiler/presets';
import { compileAndRun } from '../src/compiler';

const rows = [];
for (const p of PROGRAM_PRESETS) {
  const r = compileAndRun(p.code, p.defaultInputs ?? []);
  rows.push({
    id: p.id,
    category: p.category,
    errorKind: p.errorKind ?? null,
    code: p.code,
    inputs: p.defaultInputs ?? [],
    lexer: { tokens: r.lexer.tokens.length, tn: r.lexer.tn.length, ti: r.lexer.ti.length,
             errors: r.lexer.errors.map(e => [e.code, e.line, e.column]) },
    parser: { derivation: r.parser.derivation?.length ?? 0, errors: r.parser.errors.map(e => [e.code, e.line, e.column]),
              hasTree: !!r.parser.parseTree, hasAst: !!r.parser.ast },
    semantic: { symbols: r.semantic.symbols.length, typeSteps: r.semantic.stackTrace.length,
                declSteps: r.semantic.declStackTrace.length,
                errors: r.semantic.errors.map(e => [e.code, e.line, e.column]) },
    poliz: r.poliz ? { items: r.poliz.items.length, labels: r.poliz.labels.length } : null,
    interpreter: r.interpreter
      ? { steps: r.interpreter.stepsExecuted, output: r.interpreter.output,
          errors: r.interpreter.errors.map(e => [e.code, e.line, e.column]) }
      : null,
    allErrors: r.allErrors.map(e => [e.code, e.line, e.column]),
  });
}
writeFileSync('scripts/reference-35.json', JSON.stringify(rows, null, 2), 'utf8');
console.log(`записано ${rows.length} строк в scripts/reference-35.json`);
console.log('');
console.log('=== краткая сводка ===');
for (const r of rows) {
  const e = r.allErrors.map(x => x[0]).join(',') || '—';
  const out = r.interpreter ? JSON.stringify(r.interpreter.output).slice(0, 44) : '—';
  console.log(`${r.id.padEnd(22)} ${r.category.padEnd(8)} err=[${e.padEnd(14)}] out=${out}`);
}
