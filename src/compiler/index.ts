/*
 * ═══════════════════════════════════════════════════════════════════════════
 * ЯДРО КОМПИЛЯТОРА МОДЕЛЬНОГО ЯЗЫКА (вариант 86, задание 112315)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * ЭТО ЕДИНСТВЕННАЯ ТОЧКА ВХОДА. Весь интерфейс (src/components/**) вызывает
 * только compileAndRun() и типы из этого файла. Внутренние модули можно менять,
 * не трогая UI.
 *
 * ── КАРТА МОДУЛЕЙ: кто что делает и в каком порядке вызывается ──────────────
 *
 *   ТЕКСТ ПРОГРАММЫ
 *        │
 *        ▼
 *   1. lexer.ts       tokenize(source)                    лексический анализ
 *                     Текст → поток пар (n, k). Прямой конечный автомат:
 *                     посимвольное чтение за один проход, состояния H, I, B,
 *                     O, D, 16сс, Вещ, E*, E', C, V, ER. Заполняет TW/TL
 *                     через tables.ts, создаёт TN и TI. Останавливается на
 *                     точке «.» (код 2,11) или на первой ошибке.
 *        │
 *        ▼
 *   2. parser.ts      parse(tokens, ti)                   синтаксический разбор
 *                     Пары (n, k) → AST + дерево разбора + левосторонний вывод.
 *                     Рекурсивный спуск по грамматике G. Здесь же заполняются
 *                     поля TI: declared, dataType, address (Раздел 3.3 записки).
 *        │
 *        ▼
 *   3. semantic.ts    analyzeSemantics(ast, tiAfterSyntax)  семантика
 *                     Проверка 6 групп правил: повторные объявления (SEM-01),
 *                     необъявленные имена (SEM-02), типы в TOP (SEM-03/04),
 *                     совместимость при «as» (SEM-05), bool в if/while
 *                     (SEM-06/07), int в for (SEM-08). Два стека:
 *                     стек описаний и стек типов.
 *        │
 *        ▼
 *   4. poliz.ts       generatePoliz(ast, symbols, tn)      генерация ПОЛИЗ
 *                     AST → массив с 1-индексацией (free := 1). Элемент —
 *                     пара (класс, код): 0 метка, 1 TW, 2 TL/команда,
 *                     3 TN, 4 значение TI, 5 адрес TI. Завершается точкой (2,11).
 *        │
 *        ▼
 *   5. poliz.ts       executePoliz(poliz, symbols, tn, inputs)  интерпретация
 *                     Стековая машина от pc := 1. Пошаговая трассировка,
 *                     память переменных, стек операндов, вывод write(...).
 *        │
 *        ▼
 *   РЕЗУЛЬТАТ: CompilationOutput (lexer, parser, semantic, poliz, interpreter,
 *                                  allErrors)
 *
 * ── ВСПОМОГАТЕЛЬНЫЕ МОДУЛИ ─────────────────────────────────────────────────
 *
 *   tables.ts   TW_TABLE (19 слов), TL_TABLE (21 разделитель), TOP_TABLE
 *               (44 правила). Поиск — БИНАРНЫЙ по отсортированным индексам
 *               (binarySearchCode, lookTW, lookTL, lookupBinaryOpType).
 *               Здесь же formatTnMachineRepresentation — машинное представление
 *               чисел для таблицы TN (int32 и IEEE 754 binary32).
 *
 *   types.ts    Все типы: Token, NumberEntry, IdentifierEntry, узлы AST,
 *               результаты этапов, CompilationOutput.
 *
 *   presets.ts       15 демонстрационных программ (5 корректных, 9 с ошибками,
 *                    минимальная для дерева разбора).
 *   hard-programs.ts 20 программ для проверки граничных случаев.
 *
 * ── ГДЕ ЧТО ИСКАТЬ ─────────────────────────────────────────────────────────
 *
 *   поменять список ключевых слов  → tables.ts, TW_TABLE
 *   поменять разделители           → tables.ts, TL_TABLE
 *   поменять правила типов операций→ tables.ts, TOP_TABLE
 *   изменить формат таблицы TN     → tables.ts, formatTnMachineRepresentation
 *   поправить разбор чисел         → lexer.ts, scanNumber
 *   добавить проверку в семантике  → semantic.ts, checkStatement / checkExpr
 *   изменить порядок ПОЛИЗ для for → poliz.ts, case 'ForStmt'
 *
 * ── ПРАВИЛА ЯЗЫКА ОПИСАНЫ В ОДНОМ МЕСТЕ ────────────────────────────────────
 *
 *   Источник истины для слов и операторов — tables.ts. Подсветка синтаксиса
 *   в редакторе (components/compiler/syntaxHighlight.ts) импортирует TW_TABLE
 *   и TL_TABLE оттуда же, а не держит свои копии списков.
 *
 * Подробное руководство по чтению кода: COMPILER-GUIDE.md в корне проекта.
 * ═══════════════════════════════════════════════════════════════════════════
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
