"""Замена Приложения А в ready2_final.docx на реальный код компилятора.

Листинг — параграфы 582..680 (99 абзацев Courier New 12pt).
Заменяем их на код из локальных файлов:
  src/compiler/tables.ts  — binarySearchCode, lookTW, lookTL, lookupBinaryOpType
  src/compiler/index.ts   — compileAndRun
Все имена и сигнатуры взяты из реальных файлов, не переписаны вручную.
"""
import io
import re
import copy
from docx import Document
from docx.shared import Pt

SRC = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
DST = r"C:\Users\pasha\Desktop\program\ready2_final.docx"

doc = Document(SRC)
log = io.StringIO()

# ── Находим границы листинга ──
start = None
for i, p in enumerate(doc.paragraphs):
    if p.text.strip() == 'Приложение А':
        start = i
        break
if start is None:
    raise SystemExit("Приложение А не найдено")

code_idx = [i for i in range(start + 1, len(doc.paragraphs))
            if doc.paragraphs[i].runs and doc.paragraphs[i].runs[0].font.name == 'Courier New']
first, last = code_idx[0], code_idx[-1]
log.write(f"Листинг: параграфы {first}..{last} ({len(code_idx)} абзацев)\n")

# ── Опорный абзац для форматирования ──
proto = doc.paragraphs[first]
proto_pf = proto.paragraph_format
proto_run = proto.runs[0]
log.write(f"Формат: {proto_run.font.name} {proto_run.font.size.pt}pt, "
          f"отступ {proto_pf.left_indent}, интервал {proto_pf.line_spacing}\n")

# ── Код для вставки ──
LINES = [
    "// Основная часть реализации компилятора модельного языка",
    "// (вариант 86, задание 112315). Код приведён по файлам",
    "// src/compiler/tables.ts и src/compiler/index.ts",
    "",
    "// ─────────────── src/compiler/tables.ts ───────────────",
    "// Индексная запись для бинарного поиска по таблицам TW и TL",
    "interface SortedLookupEntry {",
    "  key: string;",
    "  code: number; // 1-based code in TW_TABLE / TL_TABLE",
    "}",
    "",
    "// Построение лексикографически отсортированного индекса",
    "function buildSortedIndex(table: readonly string[]): readonly SortedLookupEntry[] {",
    "  return table",
    "    .map((key, idx) => ({ key, code: idx + 1 }))",
    "    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));",
    "}",
    "",
    "// Бинарный поиск за O(log N): 4-5 сравнений вместо перебора",
    "function binarySearchCode(sorted: readonly SortedLookupEntry[], target: string): number {",
    "  let lo = 0;",
    "  let hi = sorted.length - 1;",
    "  while (lo <= hi) {",
    "    const mid = (lo + hi) >>> 1;",
    "    const midKey = sorted[mid].key;",
    "    if (midKey === target) return sorted[mid].code;",
    "    if (midKey < target) lo = mid + 1;",
    "    else hi = mid - 1;",
    "  }",
    "  return 0;",
    "}",
    "",
    "// Отсортированные индексы, строятся один раз при загрузке модуля",
    "export const TW_SORTED_INDEX: readonly SortedLookupEntry[] = buildSortedIndex(TW_TABLE);",
    "export const TL_SORTED_INDEX: readonly SortedLookupEntry[] = buildSortedIndex(TL_TABLE);",
    "",
    "// look(TW) из методички — поиск ключевого слова",
    "export function lookTW(word: string): number {",
    "  return binarySearchCode(TW_SORTED_INDEX, word);",
    "}",
    "",
    "// look(TL) из методички — поиск разделителя",
    "export function lookTL(delim: string): number {",
    "  return binarySearchCode(TL_SORTED_INDEX, delim);",
    "}",
    "",
    "// Проверка двуместной операции по таблице TOP (бинарный поиск)",
    "export function lookupBinaryOpType(",
    "  operator: string,",
    "  left: DataType,",
    "  right: DataType,",
    "): DataType | null {",
    "  const target = `${operator}\\0${left}\\0${right}`;",
    "  let lo = 0;",
    "  let hi = TOP_SORTED_INDEX.length - 1;",
    "  while (lo <= hi) {",
    "    const mid = (lo + hi) >>> 1;",
    "    const midKey = TOP_SORTED_INDEX[mid].key;",
    "    if (midKey === target) return TOP_SORTED_INDEX[mid].resultType;",
    "    if (midKey < target) lo = mid + 1;",
    "    else hi = mid - 1;",
    "  }",
    "  return null;",
    "}",
    "",
    "// ─────────────── src/compiler/index.ts ───────────────",
    "// Главный конвейер: ЛА -> СиА -> СеА -> ПОЛИЗ -> интерпретация",
    "export function compileAndRun(",
    "  source: string,",
    "  inputs: string[] = [],",
    "): CompilationOutput {",
    "  const lexer = tokenize(source);",
    "",
    "  // СиА выполняется, только если ЛА не дал ошибок",
    "  const parser =",
    "    lexer.errors.length === 0",
    "      ? parse(lexer.tokens, lexer.ti)",
    "      : { ast: null, tiAfterSyntax: lexer.ti, derivation: [], parseTree: null, errors: [] };",
    "",
    "  // СеА: TI после СиА передаётся как parser.tiAfterSyntax",
    "  const semantic =",
    "    lexer.errors.length === 0 && parser.errors.length === 0 && parser.ast",
    "      ? analyzeSemantics(parser.ast, parser.tiAfterSyntax)",
    "      : { symbols: parser.tiAfterSyntax, stackTrace: [], declStackTrace: [], errors: [] };",
    "",
    "  // ПОЛИЗ генерируется только при отсутствии ошибок на всех этапах",
    "  const canGeneratePoliz =",
    "    lexer.errors.length === 0 &&",
    "    parser.errors.length === 0 &&",
    "    semantic.errors.length === 0 &&",
    "    parser.ast !== null;",
    "",
    "  // Клон TN: шаг «1» для цикла for не должен менять результат ЛА",
    "  const polizTn = lexer.tn.map((entry) => ({ ...entry }));",
    "",
    "  const poliz = canGeneratePoliz",
    "    ? generatePoliz(parser.ast!, semantic.symbols, polizTn)",
    "    : null;",
    "",
    "  const interpreter = poliz",
    "    ? executePoliz(poliz, semantic.symbols, polizTn, inputs)",
    "    : null;",
    "",
    "  const allErrors = [",
    "    ...lexer.errors,",
    "    ...parser.errors,",
    "    ...semantic.errors,",
    "    ...(interpreter?.errors ?? []),",
    "  ];",
    "",
    "  return {",
    "    lexer,",
    "    parser,",
    "    semantic,",
    "    poliz,",
    "    interpreter,",
    "    allErrors,",
    "  };",
    "}",
]
log.write(f"Строк нового кода: {len(LINES)}\n")

# ── Удаляем старые абзацы листинга ──
old_paras = [doc.paragraphs[i] for i in code_idx]
anchor = doc.paragraphs[first]
for p in old_paras:
    p._element.getparent().remove(p._element)

# ── Вставляем новые абзацы перед бывшим первым ──
prev_el = doc.paragraphs[first - 1]._element if first > 0 else None

def make_para(text):
    """Создаёт абзац с форматированием как у прототипа."""
    from docx.oxml.ns import qn
    from docx.oxml import OxmlElement
    new_p = OxmlElement('w:p')
    # копируем pPr от прототипа
    if proto._p.pPr is not None:
        new_p.append(copy.deepcopy(proto._p.pPr))
    # создаём run
    new_r = OxmlElement('w:r')
    if proto_run._r.rPr is not None:
        new_r.append(copy.deepcopy(proto_run._r.rPr))
    new_t = OxmlElement('w:t')
    new_t.set(qn('xml:space'), 'preserve')
    new_t.text = text
    new_r.append(new_t)
    new_p.append(new_r)
    return new_p

insert_after = doc.paragraphs[first - 1]._element
for text in LINES:
    el = make_para(text)
    insert_after.addnext(el)
    insert_after = el

log.write(f"Вставлено абзацев: {len(LINES)}\n")

doc.save(DST)
log.write(f"Сохранено: {DST}\n")

with open(r"C:\Users\pasha\Desktop\program\step1-log.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
print("ok")
