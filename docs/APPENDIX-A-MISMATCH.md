# Сверка Приложения А записки с кодом настольного приложения

Проверено на коммите `017c467` (версия 1.2.1). Источник имён — замечание 4 из отчёта о проверке `ready2_final_cdaa7d41.pdf`.

## Итог: 6 имён из Приложения А в этом репозитории НЕ существуют

| Имя в Приложении А | Есть в `src/compiler/*.ts`? | Что реально в коде |
|---|---|---|
| `binarySearchLexeme` | **НЕТ** | `binarySearchCode` (`tables.ts:118`) |
| `runDirectStateScanner` | **НЕТ** | `tokenize` (`lexer.ts`) |
| `parseTokens` | **НЕТ** | `parse` (`parser.ts:77`) |
| `CompilationResult` | **НЕТ** | `CompilationOutput` (`types.ts:265`) |
| `LexicalResult` | **НЕТ** | `LexerResult` (`types.ts:56`) |
| `NumericEntry` | **НЕТ** | `NumberEntry` (`types.ts:15`) |

Совпадают только четыре: `parse` (как часть `parseTokens`), `analyzeSemantics`, `compileAndRun`, `formatTnMachineRepresentation`.

## Точные сигнатуры в этом репозитории

```ts
// src/compiler/tables.ts:118
function binarySearchCode(sorted: readonly SortedLookupEntry[], target: string): number

// src/compiler/tables.ts:142
export function lookTW(word: string): number

// src/compiler/tables.ts:153
export function lookTL(delim: string): number

// src/compiler/parser.ts:77
export function parse(
  tokens: Token[],
  initialTI: IdentifierEntry[] = [],
): ParserResult

// src/compiler/semantic.ts:44
export function analyzeSemantics(
  ast: ProgramNode | null,
  tiFromSyntax: IdentifierEntry[],
): SemanticResult

// src/compiler/index.ts:22
export function compileAndRun(
  source: string,
  inputs: string[] = [],
): CompilationOutput

// src/compiler/types.ts
export interface NumberEntry    // L15
export interface LexerResult    // L56
export interface CompilationOutput // L265
```

## Два конкретных расхождения в вызовах

**1. Вызов `analyzeSemantics`**

| | Сигнатура вызова |
|---|---|
| Приложение А | `analyzeSemantics(parser.ast, parser.ti, lexer.tokens)` — **три** аргумента |
| Этот репозиторий | `analyzeSemantics(ast, tiFromSyntax)` — **два** аргумента |

В этом репозитории третьего параметра нет вообще. Проверить: `semantic.ts:44-47`.

**2. Поле `parser.ti`**

| | Имя поля |
|---|---|
| Приложение А | `parser.ti` |
| Этот репозиторий | `parser.tiAfterSyntax` |

В `ParserResult` поля `ti` нет — есть `tiAfterSyntax` (`parser.ts`, возвращаемый объект). Проверить: поиск `tiAfterSyntax` в `parser.ts`.

## Что это значит для защиты

Приложение А описывает **другую реализацию**, не ту, что в настольном приложении этого репозитория.

Вероятная причина: генератор `.docx` живёт в отдельном веб-проекте и содержит свой экземпляр кода компилятора. Имена в нём (`binarySearchLexeme`, `runDirectStateScanner`, `parseTokens`, `CompilationResult`, `LexicalResult`, `NumericEntry`) — из этого веб-проекта, а не из настольного.

## Что делать

**Вариант 1 (рекомендуемый): привести Приложение А к именам настольного приложения.** Тогда на защите открывается `src/compiler/*.ts` и показываются ровно те функции, что напечатаны. Правки в генераторе `.docx` (в веб-проекте):

| Заменить | На |
|---|---|
| `binarySearchLexeme` | `binarySearchCode` |
| `runDirectStateScanner` | `tokenize` |
| `parseTokens` | `parse` |
| `CompilationResult` | `CompilationOutput` |
| `LexicalResult` | `LexerResult` |
| `NumericEntry` | `NumberEntry` |
| `parser.ti` | `parser.tiAfterSyntax` |
| `analyzeSemantics(parser.ast, parser.ti, lexer.tokens)` | `analyzeSemantics(parser.ast, parser.tiAfterSyntax)` |

**Вариант 2: оставить как есть, но знать, что показывать.** На вопросы по Приложению А открывать файлы веб-проекта, а не настольного. Риск: если преподаватель попросит показать код в работающем приложении и сверить с запиской — имена не совпадут.

## Чего не подтверждено

- **Содержимое веб-проекта.** Доступа к `src/utils/docxGenerator.ts` и его экземпляру компилятора нет. Совпадают ли имена оттуда с Приложением А — не проверено.
- **Соответствие Приложения А самому PDF.** Имена брались из отчёта, а не из самого PDF. Если в отчёте они перечислены неточно, вывод сдвинется.

## Остальные три расхождения

Замечания 1–3 (текст Примера 2 «a + b» против «5 + flag» на скриншоте, обрезка таблицы TN на Рис. 5.2 и тост поверх строки состояния, `LEX-01..LEX-06` против `LEX-01..LEX-07` на Рис. 4.1) относятся к генератору `.docx` в веб-проекте. Их подтвердить или опровергнуть невозможно — этих файлов нет доступа к.

**Про `LEX-01..LEX-07` расхождение подтверждено.** В коде семь лексических кодов, и **все семь реально выдаются**. Проверено скриптом `scripts/check-lex-codes.mjs`, подобрав вход для каждого:

| Код | Вход | Результат |
|---|---|---|
| LEX-01 | точка внутри `# x. #` | LEX-01 |
| LEX-02 | незакрытый `# x` без точки | LEX-02 |
| LEX-03 | `@` в тексте | LEX-03 |
| LEX-04 | `19O` | LEX-04 |
| LEX-05 | `1AB` без H | LEX-05 |
| LEX-06 | `12.` без дробной части | LEX-06 |
| LEX-07 | `1.5E` без порядка | LEX-07 |

Итог: **7 из 7**. Значит на Рис. 4.1 диапазон `LEX-01..LEX-06` указан неполно — должно быть **`LEX-01..LEX-07`**.

Отдельно: LEX-02 срабатывает только если внутри незакрытого комментария НЕТ точки. Если точка есть — раньше срабатывает LEX-01, потому что проверка точки стоит внутри цикла чтения комментария. Это соответствует диаграмме состояний (узел `n-st-ERcm-dot`).
