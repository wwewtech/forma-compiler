/*
 * Точка входа ядра компилятора (вариант 112315):
 * lexer -> parser -> semantic -> poliz -> interpreter.
 */

import { tokenize } from './lexer';
import { parse } from './parser';
import { analyzeSemantics } from './semantic';
import { executePoliz, generatePoliz } from './poliz';
import { CompilationOutput } from './types';

export * from './types';
export * from './tables';
export { tokenize } from './lexer';
export { parse } from './parser';
export { analyzeSemantics } from './semantic';
export { generatePoliz, executePoliz } from './poliz';

/**
 * Полный трёхпроходный цикл компиляции и интерпретации программы
 * на модельном языке Варианта 112315:
 *   Проход 1: Лексический анализ (прямое сканирование по ДС из FINAL.txt)
 *   Проход 2: Синтаксический анализ (рекурсивный спуск) + Семантический анализ (TI, TOP, стек типов)
 *             + Генерация ПОЛИЗ
 *   Проход 3: Стековая интерпретация ПОЛИЗ с пошаговой трассировкой
 */
export function compileAndRun(
  source: string,
  inputs: string[] = [],
): CompilationOutput {
  const lexer = tokenize(source);

  const parser =
    lexer.errors.length === 0
      ? parse(lexer.tokens, lexer.ti)
      : { ast: null, tiAfterSyntax: lexer.ti, derivation: [], parseTree: null, errors: [] };

  const semantic =
    lexer.errors.length === 0 && parser.errors.length === 0 && parser.ast
      ? analyzeSemantics(parser.ast, parser.tiAfterSyntax)
      : { symbols: parser.tiAfterSyntax, stackTrace: [], declStackTrace: [], errors: [] };

  const canGeneratePoliz =
    lexer.errors.length === 0 &&
    parser.errors.length === 0 &&
    semantic.errors.length === 0 &&
    parser.ast !== null;

  // Клонируем TN перед генерацией ПОЛИЗ, чтобы добавление шага «1» для цикла for не мутировало результат ЛА
  const polizTn = lexer.tn.map((entry) => ({ ...entry }));

  const poliz = canGeneratePoliz
    ? generatePoliz(parser.ast!, semantic.symbols, polizTn)
    : null;

  const interpreter = poliz
    ? executePoliz(poliz, semantic.symbols, polizTn, inputs)
    : null;

  const allErrors = [
    ...lexer.errors,
    ...parser.errors,
    ...semantic.errors,
    ...(interpreter?.errors ?? []),
  ];

  return {
    lexer,
    parser,
    semantic,
    poliz,
    interpreter,
    allErrors,
  };
}
