import { DataType } from './types';

/**
 * TW — Таблица ключевых слов (Таблица 1, нумерация с 1).
 * Источник: приложенная спецификация пользователя для варианта 112315.
 */
export const TW_TABLE: readonly string[] = [
  'int',     // 1
  'float',   // 2
  'bool',    // 3
  'program', // 4
  'var',     // 5
  'begin',   // 6
  'end',     // 7
  'while',   // 8
  'do',      // 9
  'for',     // 10
  'read',    // 11
  'dim',     // 12
  'then',    // 13
  'if',      // 14
  'else',    // 15
  'write',   // 16
  'to',      // 17
  'true',    // 18
  'false',   // 19
] as const;

/**
 * TL — Таблица разделителей (Таблица 2, нумерация с 1).
 * Источник: приложенная спецификация пользователя для варианта 112315.
 * Индекс 20 соответствует символу перевода строки ('\n').
 */
export const TL_TABLE: readonly string[] = [
  '*',   // 1
  '/',   // 2
  '+',   // 3
  '-',   // 4
  '<',   // 5
  '>=',  // 6
  'or',  // 7
  'and', // 8
  'not', // 9
  ';',   // 10
  '.',   // 11
  'as',  // 12
  '(',   // 13
  ')',   // 14
  '>',   // 15
  '<>',  // 16
  '=',   // 17
  '<=',  // 18
  ':',   // 19
  '\n',  // 20 (Перенос строки)
  ',',   // 21
] as const;

export const TL_DISPLAY_LABELS: readonly string[] = TL_TABLE.map((item) =>
  item === '\n' ? 'Перенос строки' : item,
);

/**
 * Расширенные коды таблицы разделителей для генерации ПОЛИЗ (методические указания §2.6):
 * 22: '!'  — безусловный переход
 * 23: '!F' — условный переход по лжи
 * 24: 'R'  — оператор ввода read
 * 25: 'W'  — оператор вывода write
 */
export const POLIZ_EXTRA_OPS = {
  JMP: { code: 22, lexeme: '!' },
  JMP_FALSE: { code: 23, lexeme: '!F' },
  READ: { code: 24, lexeme: 'R' },
  WRITE: { code: 25, lexeme: 'W' },
} as const;

/**
 * Индексная запись для бинарного поиска.
 * key  — лексема из TW_TABLE / TL_TABLE;
 * code — её ИСХОДНЫЙ номер в таблице методички (нумерация с 1).
 *
 * Важно: сортируется только этот индекс, сами TW_TABLE и TL_TABLE
 * остаются в порядке из методички. Поэтому код, который получает
 * вызывающая сторона, всегда совпадает с номером в таблице.
 */
interface SortedLookupEntry {
  key: string;
  code: number; // 1-based code in TW_TABLE / TL_TABLE
}

/**
 * Строит вспомогательный индекс: копию таблицы, отсортированную
 * лексикографически, с сохранением исходного кода каждого элемента.
 *
 * Вызывается ОДИН раз при загрузке модуля (см. TW_SORTED_INDEX и
 * TL_SORTED_INDEX ниже), а не на каждый поиск — поэтому сортировка
 * не влияет на время лексического анализа.
 */
function buildSortedIndex(table: readonly string[]): readonly SortedLookupEntry[] {
  return table
    .map((key, idx) => ({ key, code: idx + 1 }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/**
 * Бинарный поиск по отсортированному индексу за O(log N).
 *
 * Это ключевое место по требованию к курсовой: линейный перебор
 * («тупо по порядку») не допускается. Здесь классический алгоритм
 * с двумя границами: на каждом шаге диапазон поиска сокращается вдвое.
 *
 * Для TW (19 записей) это 4-5 сравнений вместо 19 в среднем при переборе,
 * для TL (21 запись) — 4-5 вместо 21. Замерено скриптом
 * scripts/verify-tn-search.mjs.
 *
 * @returns исходный 1-индексированный код лексемы или 0, если не найдена
 *          (0 выбран как «не найдено», потому что реальные коды с 1).
 */
function binarySearchCode(sorted: readonly SortedLookupEntry[], target: string): number {
  let lo = 0;                      // нижняя граница диапазона поиска
  let hi = sorted.length - 1;      // верхняя граница диапазона поиска
  while (lo <= hi) {               // пока диапазон не сузился до пустого
    const mid = (lo + hi) >>> 1;   // середина (побитовый сдвиг = деление на 2)
    const midKey = sorted[mid].key;
    if (midKey === target) return sorted[mid].code;  // нашли — отдаём код
    if (midKey < target) lo = mid + 1;               // искомое правее
    else hi = mid - 1;                               // искомое левее
  }
  return 0;                        // не нашли
}

/**
 * Готовые отсортированные индексы для TW и TL.
 * Строятся один раз при импорте модуля.
 */
export const TW_SORTED_INDEX: readonly SortedLookupEntry[] = buildSortedIndex(TW_TABLE);
export const TL_SORTED_INDEX: readonly SortedLookupEntry[] = buildSortedIndex(TL_TABLE);

/**
 * look(TW) из методички: поиск лексемы в таблице ключевых слов.
 * Возвращает 1-индексированный код или 0, если это не ключевое слово.
 */
export function lookTW(word: string): number {
  return binarySearchCode(TW_SORTED_INDEX, word);
}

/**
 * look(TL) из методички: поиск лексемы в таблице разделителей.
 * Возвращает 1-индексированный код или 0, если это не разделитель.
 *
 * Через эту же функцию лексер находит многосимвольные разделители
 * (>=, <=, <>) и перевод строки ('\n' — код 20).
 */
export function lookTL(delim: string): number {
  return binarySearchCode(TL_SORTED_INDEX, delim);
}

/**
 * Отображаемое имя разделителя для интерфейса.
 * Перевод строки в таблице хранится как реальный '\n', но пользователю
 * показывается словами — иначе в таблице была бы пустая ячейка.
 */
export function formatDelimiterDisplay(lexeme: string): string {
  return lexeme === '\n' ? 'Перенос строки' : lexeme;
}

export interface TopRule {
  operator: string;
  leftType: DataType;
  rightType: DataType;
  resultType: DataType;
  category: 'арифметическая' | 'отношения' | 'логическая';
}

/**
 * TOP — Таблица допустимых двуместных операций (методические указания §2.5, вариант 112315).
 * Деление '/' всегда возвращает float; арифметика int и float расширяет результат до float.
 * Логические операции 'and', 'or' работают только с bool.
 * Операции отношения '<>', '=', '<', '<=', '>', '>=' сравнивают числовые типы (и '=' / '<>' также для bool) и возвращают bool.
 */
export const TOP_TABLE: readonly TopRule[] = [
  // Сложение, вычитание, умножение
  ...(['+', '-', '*'] as const).flatMap((op): TopRule[] => [
    { operator: op, leftType: 'int', rightType: 'int', resultType: 'int', category: 'арифметическая' },
    { operator: op, leftType: 'int', rightType: 'float', resultType: 'float', category: 'арифметическая' },
    { operator: op, leftType: 'float', rightType: 'int', resultType: 'float', category: 'арифметическая' },
    { operator: op, leftType: 'float', rightType: 'float', resultType: 'float', category: 'арифметическая' },
  ]),
  // Деление (всегда вещественное в модельных языках, см. методические указания §2.5)
  { operator: '/', leftType: 'int', rightType: 'int', resultType: 'float', category: 'арифметическая' },
  { operator: '/', leftType: 'int', rightType: 'float', resultType: 'float', category: 'арифметическая' },
  { operator: '/', leftType: 'float', rightType: 'int', resultType: 'float', category: 'арифметическая' },
  { operator: '/', leftType: 'float', rightType: 'float', resultType: 'float', category: 'арифметическая' },
  // Логические операции
  { operator: 'or', leftType: 'bool', rightType: 'bool', resultType: 'bool', category: 'логическая' },
  { operator: 'and', leftType: 'bool', rightType: 'bool', resultType: 'bool', category: 'логическая' },
  // Операции отношения (числовые)
  ...(['<', '<=', '>', '>=', '=', '<>'] as const).flatMap((op): TopRule[] => [
    { operator: op, leftType: 'int', rightType: 'int', resultType: 'bool', category: 'отношения' },
    { operator: op, leftType: 'int', rightType: 'float', resultType: 'bool', category: 'отношения' },
    { operator: op, leftType: 'float', rightType: 'int', resultType: 'bool', category: 'отношения' },
    { operator: op, leftType: 'float', rightType: 'float', resultType: 'bool', category: 'отношения' },
  ]),
  // Операции равенства для bool
  { operator: '=', leftType: 'bool', rightType: 'bool', resultType: 'bool', category: 'отношения' },
  { operator: '<>', leftType: 'bool', rightType: 'bool', resultType: 'bool', category: 'отношения' },
];

const TOP_SORTED_INDEX: readonly { key: string; resultType: DataType }[] = TOP_TABLE.map((r) => ({
  key: `${r.operator}\0${r.leftType}\0${r.rightType}`,
  resultType: r.resultType,
})).sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

export function lookupBinaryOpType(
  operator: string,
  left: DataType,
  right: DataType,
): DataType | null {
  const target = `${operator}\0${left}\0${right}`;
  let lo = 0;
  let hi = TOP_SORTED_INDEX.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const midKey = TOP_SORTED_INDEX[mid].key;
    if (midKey === target) return TOP_SORTED_INDEX[mid].resultType;
    if (midKey < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return null;
}

/**
 * Проверка унарной операции «not».
 * По правилам варианта 112315 допускается только not от bool → bool.
 * Если операнд не bool, возвращается null, и СеА выдаёт ошибку SEM-03.
 */
export function lookupUnaryOpType(operator: 'not', operand: DataType): DataType | null {
  if (operator === 'not' && operand === 'bool') {
    return 'bool';
  }
  return null;
}

/**
 * Правило совместимости типов при присваивании «as».
 *
 * Разрешено:
 *   - точное совпадение типа (int → int, float → float, bool → bool);
 *   - НЕЯВНОЕ РАСШИРЕНИЕ int → float (целое безопасно превращается
 *     в вещественное без потери точности).
 *
 * Запрещено:
 *   - float → int (потеря дробной части);
 *   - любое приведение с bool (bool не совместим с числами).
 *
 * При нарушении СеА выдаёт ошибку SEM-05.
 */
export function isAssignable(target: DataType, source: DataType): boolean {
  if (target === source) return true;
  // Неявное расширение int -> float допустимо при присваивании
  if (target === 'float' && source === 'int') return true;
  return false;
}

/**
 * Машинное представление числа для таблицы TN (Таблица 3.3 пояснительной записки).
 *
 * Методичка ПГУТИ требует в TN не только строковую лексему, но и машинный код:
 * - для int (bin/oct/dec/hex) — 32-битный дополнительный код: hex-запись и
 *   младшие 16 бит двоичного кода группами по 4 бита;
 * - для float — 32-битный формат одинарной точности IEEE 754: hex-запись,
 *   знак S (1 бит), смещённый порядок E (8 бит в 2сс и 10сс), старшие 12 бит
 *   мантиссы M.
 *
 * Строковая лексема возвращается отдельным полем, чтобы её можно было вывести
 * рядом в скобках.
 */
export function formatTnMachineRepresentation(entry: {
  lexeme: string;
  kind: 'bin' | 'oct' | 'dec' | 'hex' | 'real';
  dataType: 'int' | 'float';
  value: number;
}): { typeLabel: string; machineRepr: string; lexemeInParens: string } {
  if (entry.dataType === 'float') {
    const buf = new ArrayBuffer(4);
    const view = new DataView(buf);
    view.setFloat32(0, entry.value, false);
    const bits = view.getUint32(0, false);
    const hex = '0x' + bits.toString(16).toUpperCase().padStart(8, '0');
    const bin = bits.toString(2).padStart(32, '0');
    const sBit = bin[0];
    const eBits = bin.slice(1, 9);
    const mBits = bin.slice(9, 21);
    return {
      typeLabel: 'float (веществ.)',
      machineRepr: `${hex} (IEEE 754: S=${sBit}, E=${eBits}₂ [${parseInt(eBits, 2)}], M=${mBits}…₂; знач. ${entry.value})`,
      lexemeInParens: `(${entry.lexeme})`,
    };
  }
  const u32 = entry.value >>> 0;
  const hex = '0x' + u32.toString(16).toUpperCase().padStart(8, '0');
  const low16 = (u32 & 0xffff)
    .toString(2)
    .padStart(16, '0')
    .replace(/(.{4})(?=.)/g, '$1 ');
  const sysLabel =
    entry.kind === 'bin' ? '2сс' : entry.kind === 'oct' ? '8сс' : entry.kind === 'hex' ? '16сс' : '10сс';
  return {
    typeLabel: `int (${sysLabel})`,
    machineRepr: `${hex} (машинный код: …${low16}₂; знач. ${entry.value})`,
    lexemeInParens: `(${entry.lexeme})`,
  };
}