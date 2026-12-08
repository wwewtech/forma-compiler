/**
 * 35 сквозных тестов — по одному на каждую программу каталога PROGRAM_PRESETS.
 *
 * ОТЛИЧИЕ ОТ compiler.test.ts: там тесты проверяют отдельные свойства
 * (бинарный поиск, 1-индексация, стек описаний). Здесь каждый тест берёт
 * конкретную программу из каталога и проверяет её ПОВЕДЕНИЕ: количество
 * лексем, ошибок, элементов ПОЛИЗ, шагов и точный вывод. Это регрессионный
 * набор: если после правки изменится результат любой программы, тест упадёт.
 *
 * Эталон собран скриптом scripts/dump-reference.mjs и хранится в
 * scripts/reference-35.json. При намеренном изменении поведения эталон
 * надо перегенерировать и объяснить в коммите, почему.
 *
 * Запуск: bun run test:presets
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { PROGRAM_PRESETS } from './presets';
import { compileAndRun } from './index';

const here = dirname(fileURLToPath(import.meta.url));
const REFERENCE = JSON.parse(
  readFileSync(join(here, '..', '..', 'scripts', 'reference-35.json'), 'utf8'),
) as Array<{
  id: string;
  category: string;
  code: string;
  inputs: string[];
  lexer: { tokens: number; tn: number; ti: number; errors: [string, number, number][] };
  parser: { derivation: number; errors: [string, number, number][]; hasTree: boolean; hasAst: boolean };
  semantic: { symbols: number; typeSteps: number; declSteps: number; errors: [string, number, number][] };
  poliz: { items: number; labels: number } | null;
  interpreter: { steps: number; output: string[]; errors: [string, number, number][] } | null;
  allErrors: [string, number, number][];
}>;

const byId = new Map(REFERENCE.map((r) => [r.id, r]));

// ── Общая проверка: каталог и эталон совпадают ──
test('PRESETS-META: каталог содержит 35 программ и эталон на каждую', () => {
  assert.equal(PROGRAM_PRESETS.length, 35, 'в каталоге должно быть 35 программ');
  assert.equal(REFERENCE.length, 35, 'эталон должен покрывать 35 программ');
  for (const preset of PROGRAM_PRESETS) {
    assert.ok(byId.has(preset.id), `нет эталона для ${preset.id}`);
  }
  // Код в каталоге не менялся с момента снятия эталона — иначе тест бессмыслен
  for (const preset of PROGRAM_PRESETS) {
    const ref = byId.get(preset.id)!;
    assert.equal(preset.code, ref.code, `код программы ${preset.id} изменился — обновите эталон`);
    assert.deepEqual(
      preset.defaultInputs ?? [],
      ref.inputs,
      `входы программы ${preset.id} изменились`,
    );
  }
});

/** Проверяет один пресет по эталону. */
function checkPreset(presetId: string): void {
  const preset = PROGRAM_PRESETS.find((p) => p.id === presetId);
  assert.ok(preset, `пресет ${presetId} отсутствует в каталоге`);
  const ref = byId.get(presetId);
  assert.ok(ref, `эталон для ${presetId} отсутствует`);

  const result = compileAndRun(preset!.code, preset!.defaultInputs ?? []);

  // ── Структура: что должно быть заполнено ──
  assert.equal(result.lexer.tokens.length, ref!.lexer.tokens, `${presetId}: число лексем`);
  assert.equal(result.lexer.tn.length, ref!.lexer.tn, `${presetId}: размер TN`);
  assert.equal(result.lexer.ti.length, ref!.lexer.ti, `${presetId}: размер TI`);

  assert.deepEqual(
    result.lexer.errors.map((e) => [e.code, e.line, e.column]),
    ref!.lexer.errors,
    `${presetId}: ошибки ЛА`,
  );
  assert.deepEqual(
    result.parser.errors.map((e) => [e.code, e.line, e.column]),
    ref!.parser.errors,
    `${presetId}: ошибки СиА`,
  );
  assert.deepEqual(
    result.semantic.errors.map((e) => [e.code, e.line, e.column]),
    ref!.semantic.errors,
    `${presetId}: ошибки СеА`,
  );
  assert.deepEqual(
    result.allErrors.map((e) => [e.code, e.line, e.column]),
    ref!.allErrors,
    `${presetId}: общий список ошибок`,
  );

  assert.equal(Boolean(result.parser.ast), ref!.parser.hasAst, `${presetId}: наличие AST`);
  assert.equal(Boolean(result.parser.parseTree), ref!.parser.hasTree, `${presetId}: наличие дерева разбора`);
  assert.equal(result.parser.derivation.length, ref!.parser.derivation, `${presetId}: число шагов вывода`);

  assert.equal(result.semantic.symbols.length, ref!.semantic.symbols, `${presetId}: число символов`);
  assert.equal(
    result.semantic.stackTrace.length,
    ref!.semantic.typeSteps,
    `${presetId}: шаги стека типов`,
  );
  // declStackTrace объявлен опциональным в SemanticResult — при ошибке
  // разбора СеА его может не быть. Считаем 0 в этом случае.
  assert.equal(
    result.semantic.declStackTrace?.length ?? 0,
    ref!.semantic.declSteps,
    `${presetId}: шаги стека описаний`,
  );

  if (ref!.poliz === null) {
    assert.equal(result.poliz, null, `${presetId}: ПОЛИЗ не должен генерироваться`);
  } else {
    assert.ok(result.poliz, `${presetId}: ПОЛИЗ должен быть сгенерирован`);
    assert.equal(result.poliz!.items.length, ref!.poliz.items, `${presetId}: число элементов ПОЛИЗ`);
    assert.equal(result.poliz!.labels.length, ref!.poliz.labels, `${presetId}: число меток`);
    // Инвариант: ПОЛИЗ всегда заканчивается точкой (2, 11)
    const last = result.poliz!.items[result.poliz!.items.length - 1];
    assert.deepEqual(
      [last.table, last.code],
      [2, 11],
      `${presetId}: последний элемент ПОЛИЗ — точка (2, 11)`,
    );
    // Индекс последнего элемента = длина массива (1-индексация)
    assert.equal(
      last.index,
      result.poliz!.items.length,
      `${presetId}: 1-индексация ПОЛИЗ`,
    );
  }

  if (ref!.interpreter === null) {
    assert.equal(result.interpreter, null, `${presetId}: интерпретатор не должен запускаться`);
  } else {
    assert.ok(result.interpreter, `${presetId}: интерпретатор должен быть запущен`);
    assert.deepEqual(result.interpreter!.output, ref!.interpreter.output, `${presetId}: вывод программы`);
    assert.equal(result.interpreter!.stepsExecuted, ref!.interpreter.steps, `${presetId}: шаги выполнения`);
    assert.deepEqual(
      result.interpreter!.errors.map((e) => [e.code, e.line, e.column]),
      ref!.interpreter.errors,
      `${presetId}: ошибки выполнения`,
    );
  }

  // ── Инвариант: ПОЛИЗ генерируется, если нет ошибок ПЕРВЫХ ТРЁХ этапов ──
  //
  // Важно: canGeneratePoliz в index.ts проверяет только lexer.errors,
  // parser.errors и semantic.errors. Ошибки интерпретатора (RUN) попадают
  // в allErrors уже ПОСЛЕ генерации ПОЛИЗ. Поэтому у err-run-div-zero
  // poliz НЕ null, хотя allErrors.length > 0.
  const earlyErrors =
    result.lexer.errors.length + result.parser.errors.length + result.semantic.errors.length;
  if (earlyErrors === 0) {
    assert.ok(result.poliz, `${presetId}: нет ошибок ЛА/СиА/СеА — ПОЛИЗ должен быть`);
    assert.ok(result.interpreter, `${presetId}: ПОЛИЗ есть — интерпретатор должен запуститься`);
  } else {
    assert.equal(result.poliz, null, `${presetId}: есть ошибки первых этапов — ПОЛИЗ не генерируется`);
    assert.equal(result.interpreter, null, `${presetId}: ПОЛИЗ не сгенерирован`);
  }
}

// ── 35 тестов: по одному на программу каталога ──
for (const preset of PROGRAM_PRESETS) {
  const ref = byId.get(preset.id)!;
  const firstError = ref.allErrors[0]?.[0];
  const expected = firstError ? `первая ошибка ${firstError}` : 'успешно';
  test(`PRESET ${preset.id}: ${expected}`, () => {
    checkPreset(preset.id);
  });
}

// ── Дополнительные инварианты каталога ──
test('PRESETS-META: все категории error дают ошибки, valid/minimal — нет', () => {
  for (const preset of PROGRAM_PRESETS) {
    const result = compileAndRun(preset.code, preset.defaultInputs ?? []);
    if (preset.category === 'error') {
      assert.ok(
        result.allErrors.length > 0,
        `${preset.id}: категория error обязана давать ошибку`,
      );
      // ПОЛИЗ отсутствует только если ошибка на ЛА, СиА или СеА.
      // Ошибка RUN-15 не мешает: ПОЛИЗ уже сгенерирован, а ошибка
      // возникает при выполнении (см. err-run-div-zero).
      const earlyErrors =
        result.lexer.errors.length + result.parser.errors.length + result.semantic.errors.length;
      if (earlyErrors > 0) {
        assert.equal(result.poliz, null, `${preset.id}: ПОЛИЗ не генерируется`);
      } else {
        assert.ok(result.poliz, `${preset.id}: ПОЛИЗ есть, ошибка только в RUN`);
        assert.ok(
          (result.interpreter?.errors.length ?? 0) > 0,
          `${preset.id}: ошибка выполнения должна быть`,
        );
      }
    } else {
      assert.equal(
        result.allErrors.length,
        0,
        `${preset.id}: программа без ошибок не должна их выдавать`,
      );
      assert.ok(result.interpreter, `${preset.id}: должна быть выполнена`);
    }
  }
});

test('PRESETS-META: err-sem-type-mismatch даёт ровно SEM-04 и SEM-06', () => {
  const preset = PROGRAM_PRESETS.find((p) => p.id === 'err-sem-type-mismatch')!;
  const result = compileAndRun(preset.code, []);
  assert.deepEqual(
    result.allErrors.map((e) => e.code),
    ['SEM-04', 'SEM-06'],
    'две диагностики: int+bool в выражении и int в условии if',
  );
  // СеА собрал обе, несмотря на то что первая уже была найдена
  assert.equal(result.semantic.errors.length, 2);
  assert.equal(result.parser.errors.length, 0);
  assert.equal(result.lexer.errors.length, 0);
});

test('PRESETS-META: err-run-div-zero пропускает ЛА/СиА/СеА и падает только в RUN-15', () => {
  const preset = PROGRAM_PRESETS.find((p) => p.id === 'err-run-div-zero')!;
  const result = compileAndRun(preset.code, preset.defaultInputs ?? []);
  assert.equal(result.lexer.errors.length, 0);
  assert.equal(result.parser.errors.length, 0);
  assert.equal(result.semantic.errors.length, 0);
  assert.equal(result.allErrors.length, 1);
  assert.equal(result.allErrors[0].code, 'RUN-15');
  assert.ok(result.poliz, 'ПОЛИЗ сгенерирован — ошибка только на выполнении');
  assert.equal(result.interpreter?.stepsExecuted, 6);
  assert.equal(result.interpreter?.output.length, 0, 'до деления на ноль write не дошёл');
});
