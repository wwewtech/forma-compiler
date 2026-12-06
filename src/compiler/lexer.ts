import {
  CompilerError,
  IdentifierEntry,
  LexerResult,
  LexerStep,
  NumberEntry,
  Token,
} from './types';
import { formatDelimiterDisplay, lookTL, lookTW } from './tables';

const isLetter = (ch: string): boolean => /^[A-Za-z]$/.test(ch);
const isDigit = (ch: string): boolean => /^[0-9]$/.test(ch);
const isBinDigit = (ch: string): boolean => ch === '0' || ch === '1';
const isOctDigit = (ch: string): boolean => ch >= '0' && ch <= '7';
const isHexLetter = (ch: string): boolean => /^[A-Fa-f]$/.test(ch);
const isAlnum = (ch: string): boolean => isLetter(ch) || isDigit(ch);

/**
 * Лексический анализатор прямого сканирования для модельного языка (Вариант 112315).
 *
 * ПРИНЦИП РАБОТЫ (важно для защиты).
 * Это ПРЯМОЙ КОНЕЧНЫЙ АВТОМАТ с переменной состояния `cs`, а не разбор
 * по регулярным выражениям. Исходный текст читается ПОСИМВОЛЬНО за ОДИН
 * проход, без промежуточных файлов: в памяти держится только накапливаемая
 * лексема `buf`. Такое построение разрешено на консультации.
 *
 * Реализует переходы диаграммы состояний (Рис. 3.1–3.8 записки):
 * H -> I (look(TW), look(TL), put(TI)),
 * H -> B/O/D/16сс/Вещ/E* /E' (put(TN)),
 * H -> < (<=, <>, <), H -> > (>=, >),
 * H -> C (# ... #, ошибка при '.' или EOF внутри комментария),
 * H -> односимвольные разделители из TL (включая '\n' -> (2, 20)).
 *
 * ВЫХОД: поток пар (n, k), где n — номер таблицы (1=TW, 2=TL, 3=TN, 4=TI),
 * k — код лексемы в этой таблице. Плюс заполненные таблицы TN и TI,
 * пошаговая трасса (для вкладки «Лексер») и список ошибок.
 *
 * ОСТАНОВКА: цикл завершается при переходе в состояние V (на точке «.»,
 * конец программы) или ER (первая ошибка) — дальше текст не читается.
 */
export function tokenize(source: string): LexerResult {
  // Результаты анализа, которые вернутся вызывающей стороне
  const tokens: Token[] = [];        // поток лексем в порядке появления
  const tn: NumberEntry[] = [];      // таблица чисел TN (класс 3)
  const ti: IdentifierEntry[] = [];  // таблица идентификаторов TI (класс 4)
  const steps: LexerStep[] = [];     // пошаговая трасса для интерфейса
  const errors: CompilerError[] = []; // лексические ошибки (LEX-01..07)

  // Хеш-таблицы для дедупликации динамических таблиц.
  // Нужны, чтобы одинаковые числа и идентификаторы получали ОДИН индекс:
  // например, два вхождения «42» — это одна запись TN, а не две.
  // Поиск в TW и TL идёт через бинарный поиск (см. tables.ts), а здесь Map
  // используется только для проверки «уже добавляли?» при put(TN)/put(TI).
  const tnMap = new Map<string, number>();
  const tiMap = new Map<string, number>();

  // Позиция в исходном тексте: смещение в строке, номер строки и столбца.
  // Строка и столбец нужны для сообщений об ошибках и для подсветки.
  let pos = 0;
  let line = 1;
  let col = 1;

  const peek = (offset = 0): string => (pos + offset < source.length ? source[pos + offset] : '');
  const advance = (): string => {
    const ch = source[pos] ?? '';
    pos++;
    if (ch === '\n') {
      line++;
      col = 1;
    } else if (ch === '\r') {
      if (source[pos] !== '\n') {
        line++;
        col = 1;
      }
    } else if (ch === '\t') {
      // Стандартная табуляция (8 позиций — совпадает с POSIX и <textarea>)
      col += 8 - ((col - 1) % 8);
    } else {
      col++;
    }
    return ch;
  };

  const putTN = (
    lexeme: string,
    kind: NumberEntry['kind'],
    value: number,
  ): number => {
    const existing = tnMap.get(lexeme);
    if (existing !== undefined) return existing;
    const index = tn.length + 1;
    tn.push({
      index,
      lexeme,
      kind,
      dataType: kind === 'real' ? 'float' : 'int',
      value,
    });
    tnMap.set(lexeme, index);
    return index;
  };

  const putTI = (name: string, startLine: number): number => {
    const existing = tiMap.get(name);
    if (existing !== undefined) return existing;
    const index = ti.length + 1;
    ti.push({
      index,
      name,
      declared: false,
      dataType: null,
      redeclared: false,
      declarationCount: 0,
      redeclarationLines: [],
      redeclaredTypes: [],
      address: null,
      firstLine: startLine,
    });
    tiMap.set(name, index);
    return index;
  };

  const emitToken = (
    table: 1 | 2 | 3 | 4,
    index: number,
    lexeme: string,
    startLine: number,
    startCol: number,
    statePath: string,
    numberKind?: NumberEntry['kind'],
    numericValue?: number,
  ) => {
    const tableCode = table === 1 ? 'TW' : table === 2 ? 'TL' : table === 3 ? 'TN' : 'TI';
    tokens.push({
      table,
      index,
      lexeme,
      line: startLine,
      column: startCol,
      numberKind,
      numericValue,
    });
    steps.push({
      tokenIndex: tokens.length,
      lexeme: table === 2 ? formatDelimiterDisplay(lexeme) : lexeme,
      table,
      index,
      tableCode,
      statePath,
      line: startLine,
      column: startCol,
    });
  };

  type OuterState = 'H' | 'V' | 'ER';
  let cs: OuterState = 'H';

  const addError = (code: string, message: string, errLine: number, errCol: number, lexeme?: string) => {
    errors.push({
      phase: 'lexical',
      code,
      message,
      line: errLine,
      column: errCol,
      lexeme,
    });
    cs = 'ER';
  };

  const emitNumberToken = (
    buf: string,
    kind: NumberEntry['kind'],
    val: number,
    path: string[],
    startLine: number,
    startCol: number,
  ): void => {
    if (kind === 'real') {
      if (!Number.isFinite(val)) {
        addError(
          'LEX-06',
          `Переполнение вещественного числа «${buf}» (выход за диапазон IEEE-754)`,
          startLine,
          startCol,
          buf,
        );
        return;
      }
    } else if (!Number.isSafeInteger(val)) {
      addError(
        'LEX-04',
        `Переполнение целого числа «${buf}» (выход за диапазон безопасных целых)`,
        startLine,
        startCol,
        buf,
      );
      return;
    }
    const idx = putTN(buf, kind, val);
    emitToken(3, idx, buf, startLine, startCol, `${path.join(' → ')} → out(3,z)`, kind, val);
  };

  // Пропуск опциональной метки порядка байтов UTF-8 BOM в начале файла
  if (pos === 0 && source.charCodeAt(0) === 0xfeff) {
    pos = 1;
  }

  // ═══════════════════════════════════════════════════════════════════
  // ГЛАВНЫЙ ЦИКЛ СКАНЕРА (Алгоритм 2.1 методички)
  //
  // Условие `cs === 'H'` — это и есть остановка автомата:
  //   • cs = 'V' — встретили завершающую точку «.», конец программы;
  //   • cs = 'ER' — ошибка, дальше не читаем.
  // Условие `pos < source.length` — защита от выхода за конец файла.
  //
  // На каждой итерации обрабатывается ровно одна лексема (или один
  // пропущенный пробел), после чего цикл начинается заново.
  // ═══════════════════════════════════════════════════════════════════
  while (cs === 'H' && pos < source.length) {
    const ch = peek();

    // Состояние H: пропуск пробелов, табуляции и CR в составе CRLF.
    // Это не лексемы — просто разделители, в поток (n, k) не попадают.
    if (ch === ' ' || ch === '\t') {
      advance();
      continue;
    }
    if (ch === '\r') {
      // CRLF (Windows) считаем одним переводом строки: '\r' пропускаем,
      // '\n' обработается на следующей итерации.
      if (peek(1) === '\n') {
        advance();
        continue;
      }
      // Одиночный CR (старый Mac) — тоже перевод строки, код (2, 20).
      const crLine = line;
      const crCol = col;
      advance();
      emitToken(2, 20, '\n', crLine, crCol, 'H → look(TL) → out(2,z)');
      continue;
    }

    // Запоминаем начало лексемы — оно попадёт в трассу и в сообщения об ошибках
    const startLine = line;
    const startCol = col;

    // 1. Ветвь комментариев # ... # (Состояние C)
    if (ch === '#') {
      advance(); // поглотить открывающий '#'
      let closed = false;
      let commentError = false;
      while (pos < source.length) {
        const c = peek();
        if (c === '#') {
          advance();
          closed = true;
          break;
        }
        if (c === '.') {
          // Согласно ДС (узел n-st-ERcm-dot): точка запрещена внутри комментария -> немедленный переход в ER
          addError(
            'LEX-01',
            'Символ «.» недопустим внутри комментария # ... # (состояние C → ER)',
            line,
            col,
            '.',
          );
          commentError = true;
          break;
        }
        advance();
      }
      if (commentError) {
        break;
      }
      if (!closed) {
        addError(
          'LEX-02',
          'Незакрытый многострочный комментарий # ... # до конца файла (состояние C → ER)',
          startLine,
          startCol,
          '#',
        );
        break;
      }
      continue;
    }

    // 2. Ветвь идентификаторов / ключевых слов / буквенных разделителей (H -> I)
    if (isLetter(ch)) {
      let buf = '';
      while (pos < source.length && isAlnum(peek())) {
        buf += advance();
      }
      const twIdx = lookTW(buf);
      if (twIdx !== 0) {
        emitToken(1, twIdx, buf, startLine, startCol, 'H → I → look(TW) → out(1,z)');
      } else {
        const tlIdx = lookTL(buf);
        if (tlIdx !== 0) {
          emitToken(2, tlIdx, buf, startLine, startCol, 'H → I → look(TW) → look(TL) → out(2,z)');
        } else {
          const tiIdx = putTI(buf, startLine);
          emitToken(4, tiIdx, buf, startLine, startCol, 'H → I → put(TI) → out(4,z)');
        }
      }
      continue;
    }

    // ─────────────────────────────────────────────────────────────────
    // 3. Ветвь точки '.' (H -> Вещ). КЛЮЧЕВОЕ МЕСТО ПО ДИАГРАММЕ.
    //
    // Внимание: здесь НЕТ заглядывания вперёд через несколько символов.
    // Автомат переходит в состояние «Вещ» и смотрит только на следующий
    // символ:
    //   • если это цифра — начинается вещественное число без целой части
    //     (.5 читается как 0.5), идём в ветку Вещ';
    //   • иначе — точка считается КОНЦОМ ПРОГРАММЫ, выдаётся пара (2, 11),
    //     и автомат переходит в состояние V. После этого цикл
    //     `while (cs === 'H')` завершается и текст дальше НЕ ЧИТАЕТСЯ.
    //
    // Именно поэтому «end. write(999)» даёт 11 лексем: всё после точки
    // игнорируется (проверено скриптом scripts/verify-15-facts.mjs).
    // ─────────────────────────────────────────────────────────────────
    if (ch === '.') {
      advance(); // null, add('.'), gc() -> переход в состояние Вещ
      if (pos < source.length && isDigit(peek())) {
        // Точка с последующей цифрой — вещественное число
        scanFractionAndOptionalExp('.', ['H', 'Вещ'], startLine, startCol);
      } else {
        // Точка без цифры — завершение программы, остановка автомата
        emitToken(2, 11, '.', startLine, startCol, 'H → Вещ → out(2,11) → V');
        cs = 'V';
      }
      continue;
    }

    // 4. Ветвь чисел, начинающихся с цифры (H -> B / O / D / 16сс / Вещ / E* / E')
    if (isDigit(ch)) {
      scanNumber(startLine, startCol);
      continue;
    }

    // 5. Многосимвольные разделители '<', '<=', '<>'
    if (ch === '<') {
      advance();
      const next = peek();
      if (next === '=') {
        advance();
        emitToken(2, 18, '<=', startLine, startCol, 'H → < → = → out(2,18)');
      } else if (next === '>') {
        advance();
        emitToken(2, 16, '<>', startLine, startCol, 'H → < → > → out(2,16)');
      } else {
        emitToken(2, 5, '<', startLine, startCol, 'H → < → out(2,5)');
      }
      continue;
    }

    // 6. Многосимвольные разделители '>', '>='
    if (ch === '>') {
      advance();
      const next = peek();
      if (next === '=') {
        advance();
        emitToken(2, 6, '>=', startLine, startCol, 'H → > → = → out(2,6)');
      } else {
        emitToken(2, 15, '>', startLine, startCol, 'H → > → out(2,15)');
      }
      continue;
    }

    // 7. Односимвольные разделители из TL (включая '\n' -> (2, 20) и др.)
    const singleIdx = lookTL(ch);
    if (singleIdx !== 0) {
      advance();
      emitToken(2, singleIdx, ch, startLine, startCol, 'H → look(TL) → out(2,z)');
      continue;
    }

    // 8. Недопустимый символ -> немедленный переход в состояние ER
    // Суррогатные пары UTF-16 (эмодзи и 4-байтовый Unicode) читаются целиком как одна кодовая точка
    const cp = source.codePointAt(pos);
    let bad: string;
    if (cp !== undefined && cp > 0xffff) {
      bad = String.fromCodePoint(cp);
      pos += 2;
      col += 1;
    } else {
      bad = advance();
    }
    addError(
      'LEX-03',
      `Недопустимый символ «${bad}» во входном тексте (состояние ER)`,
      startLine,
      startCol,
      bad,
    );
    break;
  }

  function scanNumber(startLine: number, startCol: number): void {
    let buf = '';
    const path: string[] = ['H'];

    // Начинаем с цифр: отслеживаем минимально возможную систему счисления (B -> O -> D -> 16сс)
    let state: 'B' | 'O' | 'D' | 'HEX' = 'B';
    const first = peek();
    if (isBinDigit(first)) {
      state = 'B';
      path.push('B');
    } else if (isOctDigit(first)) {
      state = 'O';
      path.push('O');
    } else {
      state = 'D';
      path.push('D');
    }

    while (pos < source.length) {
      const c = peek();

      if (state === 'B') {
        if (isBinDigit(c)) {
          buf += advance();
          continue;
        }
        if (isOctDigit(c)) {
          state = 'O';
          path.push('O');
          buf += advance();
          continue;
        }
        if (isDigit(c)) {
          state = 'D';
          path.push('D');
          buf += advance();
          continue;
        }
        if (c === 'B' || c === 'b') {
          buf += advance();
          path.push('B*');
          // После B/b возможен переход в 16сс (A-F/0-9) или 16* (H/h), т.к. B — шестнадцатеричная цифра!
          const next = peek();
          if (next === 'H' || next === 'h') {
            buf += advance();
            path.push('16*');
            finishHex(buf, path, startLine, startCol);
            return;
          }
          if (isDigit(next) || isHexLetter(next)) {
            state = 'HEX';
            path.push('16сс');
            continue;
          }
          if (isLetter(next) || next === '.') {
            buf += consumeBadAlnum();
            addError('LEX-04', `Некорректная запись двоичного числа «${buf}»`, startLine, startCol, buf);
            return;
          }
          const val = parseInt(buf.slice(0, -1), 2);
          emitNumberToken(buf, 'bin', val, path, startLine, startCol);
          return;
        }
        if (c === 'O' || c === 'o') {
          buf += advance();
          path.push('8*');
          finishSuffixedInt(buf, 'oct', 8, path, startLine, startCol);
          return;
        }
        if (c === 'D' || c === 'd') {
          buf += advance();
          path.push('10*');
          const next = peek();
          if (next === 'H' || next === 'h') {
            buf += advance();
            path.push('16*');
            finishHex(buf, path, startLine, startCol);
            return;
          }
          if (isDigit(next) || isHexLetter(next)) {
            state = 'HEX';
            path.push('16сс');
            continue;
          }
          finishSuffixedInt(buf, 'dec', 10, path, startLine, startCol);
          return;
        }
        if (c === 'H' || c === 'h') {
          buf += advance();
          path.push('16*');
          finishHex(buf, path, startLine, startCol);
          return;
        }
        if (c === 'E' || c === 'e') {
          buf += advance();
          path.push('E*');
          scanExpFromInt(buf, path, startLine, startCol);
          return;
        }
        if (c === '.') {
          buf += advance();
          path.push('Вещ');
          scanFractionAndOptionalExp(buf, path, startLine, startCol);
          return;
        }
        if (isHexLetter(c)) {
          state = 'HEX';
          path.push('16сс');
          buf += advance();
          continue;
        }
        if (isLetter(c)) {
          buf += consumeBadAlnum();
          addError('LEX-04', `Недопустимый суффикс числа «${buf}»`, startLine, startCol, buf);
          return;
        }
        // Завершение десятичного числа без суффикса
        const val = parseInt(buf, 10);
        emitNumberToken(buf, 'dec', val, path, startLine, startCol);
        return;
      }

      if (state === 'O') {
        if (isOctDigit(c)) {
          buf += advance();
          continue;
        }
        if (isDigit(c)) {
          state = 'D';
          path.push('D');
          buf += advance();
          continue;
        }
        if (c === 'O' || c === 'o') {
          buf += advance();
          path.push('8*');
          finishSuffixedInt(buf, 'oct', 8, path, startLine, startCol);
          return;
        }
        if (c === 'D' || c === 'd') {
          buf += advance();
          path.push('10*');
          const next = peek();
          if (next === 'H' || next === 'h') {
            buf += advance();
            path.push('16*');
            finishHex(buf, path, startLine, startCol);
            return;
          }
          if (isDigit(next) || isHexLetter(next)) {
            state = 'HEX';
            path.push('16сс');
            continue;
          }
          finishSuffixedInt(buf, 'dec', 10, path, startLine, startCol);
          return;
        }
        if (c === 'H' || c === 'h') {
          buf += advance();
          path.push('16*');
          finishHex(buf, path, startLine, startCol);
          return;
        }
        if (c === 'E' || c === 'e') {
          buf += advance();
          path.push('E*');
          scanExpFromInt(buf, path, startLine, startCol);
          return;
        }
        if (c === '.') {
          buf += advance();
          path.push('Вещ');
          scanFractionAndOptionalExp(buf, path, startLine, startCol);
          return;
        }
        if (isHexLetter(c)) {
          state = 'HEX';
          path.push('16сс');
          buf += advance();
          continue;
        }
        if (isLetter(c)) {
          buf += consumeBadAlnum();
          addError('LEX-04', `Некорректное число «${buf}» (ожидался суффикс O/D/H или разделитель)`, startLine, startCol, buf);
          return;
        }
        const val = parseInt(buf, 10);
        emitNumberToken(buf, 'dec', val, path, startLine, startCol);
        return;
      }

      if (state === 'D') {
        if (isDigit(c)) {
          buf += advance();
          continue;
        }
        if (c === 'D' || c === 'd') {
          buf += advance();
          path.push('10*');
          const next = peek();
          if (next === 'H' || next === 'h') {
            buf += advance();
            path.push('16*');
            finishHex(buf, path, startLine, startCol);
            return;
          }
          if (isDigit(next) || isHexLetter(next)) {
            state = 'HEX';
            path.push('16сс');
            continue;
          }
          finishSuffixedInt(buf, 'dec', 10, path, startLine, startCol);
          return;
        }
        if (c === 'H' || c === 'h') {
          buf += advance();
          path.push('16*');
          finishHex(buf, path, startLine, startCol);
          return;
        }
        if (c === 'E' || c === 'e') {
          buf += advance();
          path.push('E*');
          scanExpFromInt(buf, path, startLine, startCol);
          return;
        }
        if (c === '.') {
          buf += advance();
          path.push('Вещ');
          scanFractionAndOptionalExp(buf, path, startLine, startCol);
          return;
        }
        if (isHexLetter(c)) {
          state = 'HEX';
          path.push('16сс');
          buf += advance();
          continue;
        }
        if (isLetter(c)) {
          buf += consumeBadAlnum();
          addError('LEX-04', `Некорректная запись десятичного числа «${buf}»`, startLine, startCol, buf);
          return;
        }
        const val = parseInt(buf, 10);
        emitNumberToken(buf, 'dec', val, path, startLine, startCol);
        return;
      }

      if (state === 'HEX') {
        if (isDigit(c) || isHexLetter(c)) {
          buf += advance();
          continue;
        }
        if (c === 'H' || c === 'h') {
          buf += advance();
          path.push('16*');
          finishHex(buf, path, startLine, startCol);
          return;
        }
        buf += consumeBadAlnum();
        addError(
          'LEX-05',
          `Шестнадцатеричное число «${buf}» должно оканчиваться суффиксом H/h (состояние 16сс → ER)`,
          startLine,
          startCol,
          buf,
        );
        return;
      }
    }

    // Достигнут конец файла внутри числа
    if (state === 'HEX') {
      addError(
        'LEX-05',
        `Шестнадцатеричное число «${buf}» должно оканчиваться суффиксом H/h (состояние 16сс → ER)`,
        startLine,
        startCol,
        buf,
      );
      return;
    }
    const val = parseInt(buf, 10);
    emitNumberToken(buf, 'dec', val, path, startLine, startCol);
  }

  function finishSuffixedInt(
    buf: string,
    kind: 'oct' | 'dec',
    radix: number,
    path: string[],
    startLine: number,
    startCol: number,
  ): void {
    if (isAlnum(peek()) || peek() === '.') {
      buf += consumeBadAlnum();
      addError(
        'LEX-04',
        `Некорректное продолжение после суффикса числа «${buf}»`,
        startLine,
        startCol,
        buf,
      );
      return;
    }
    const val = parseInt(buf.slice(0, -1), radix);
    emitNumberToken(buf, kind, val, path, startLine, startCol);
  }

  function finishHex(
    buf: string,
    path: string[],
    startLine: number,
    startCol: number,
  ): void {
    if (isAlnum(peek()) || peek() === '.') {
      buf += consumeBadAlnum();
      addError(
        'LEX-05',
        `Недопустимые символы после суффикса H/h в числе «${buf}»`,
        startLine,
        startCol,
        buf,
      );
      return;
    }
    const val = parseInt(buf.slice(0, -1), 16);
    emitNumberToken(buf, 'hex', val, path, startLine, startCol);
  }

  function scanFractionAndOptionalExp(
    buf: string,
    path: string[],
    startLine: number,
    startCol: number,
  ): void {
    if (!isDigit(peek())) {
      addError(
        'LEX-06',
        `После десятичной точки в числе «${buf}» ожидалась цифра 0..9 (состояние Вещ → ER)`,
        startLine,
        startCol,
        buf,
      );
      return;
    }
    path.push('Вещ′');
    while (pos < source.length && isDigit(peek())) {
      buf += advance();
    }
    if (peek() === 'E' || peek() === 'e') {
      buf += advance();
      path.push('E′');
      scanExpFromReal(buf, path, startLine, startCol);
      return;
    }
    if (isLetter(peek()) || peek() === '.') {
      buf += consumeBadAlnum();
      addError('LEX-06', `Некорректное вещественное число «${buf}»`, startLine, startCol, buf);
      return;
    }
    const val = Number(buf);
    emitNumberToken(buf, 'real', val, path, startLine, startCol);
  }

  // Состояние E* (порядок после целой части: может стать вещественным N или 16сс/16*!)
  function scanExpFromInt(
    buf: string,
    path: string[],
    startLine: number,
    startCol: number,
  ): void {
    const c = peek();
    if (c === '+' || c === '-') {
      buf += advance();
      if (!isDigit(peek())) {
        addError(
          'LEX-07',
          `После знака порядка в числе «${buf}» ожидалась цифра 0..9 (состояние E* → ER)`,
          startLine,
          startCol,
          buf,
        );
        return;
      }
      path.push('N');
      while (pos < source.length && isDigit(peek())) {
        buf += advance();
      }
      if (isLetter(peek()) || peek() === '.') {
        buf += consumeBadAlnum();
        addError('LEX-07', `Некорректная запись порядка в числе «${buf}»`, startLine, startCol, buf);
        return;
      }
      const val = Number(buf);
      emitNumberToken(buf, 'real', val, path, startLine, startCol);
      return;
    }

    if (isDigit(c)) {
      path.push('N');
      while (pos < source.length && isDigit(peek())) {
        buf += advance();
      }
      const next = peek();
      if (next === 'H' || next === 'h') {
        buf += advance();
        path.push('16*');
        finishHex(buf, path, startLine, startCol);
        return;
      }
      if (isHexLetter(next)) {
        path.push('16сс');
        while (pos < source.length && (isDigit(peek()) || isHexLetter(peek()))) {
          buf += advance();
        }
        if (peek() === 'H' || peek() === 'h') {
          buf += advance();
          path.push('16*');
          finishHex(buf, path, startLine, startCol);
          return;
        }
        buf += consumeBadAlnum();
        addError('LEX-05', `Ожидался суффикс H/h для шестнадцатеричного числа «${buf}»`, startLine, startCol, buf);
        return;
      }
      if (isLetter(next) || next === '.') {
        buf += consumeBadAlnum();
        addError('LEX-07', `Некорректное число с порядком «${buf}»`, startLine, startCol, buf);
        return;
      }
      const val = Number(buf);
      emitNumberToken(buf, 'real', val, path, startLine, startCol);
      return;
    }

    if (isHexLetter(c)) {
      path.push('16сс');
      while (pos < source.length && (isDigit(peek()) || isHexLetter(peek()))) {
        buf += advance();
      }
      if (peek() === 'H' || peek() === 'h') {
        buf += advance();
        path.push('16*');
        finishHex(buf, path, startLine, startCol);
        return;
      }
      buf += consumeBadAlnum();
      addError('LEX-05', `Шестнадцатеричное число «${buf}» должно оканчиваться на H/h`, startLine, startCol, buf);
      return;
    }

    if (c === 'H' || c === 'h') {
      buf += advance();
      path.push('16*');
      finishHex(buf, path, startLine, startCol);
      return;
    }

    buf += consumeBadAlnum();
    addError(
      'LEX-07',
      `После символа E/e в числе «${buf}» ожидался порядок (+|-|цифра) или шестнадцатеричное продолжение (состояние E* → ER)`,
      startLine,
      startCol,
      buf,
    );
  }

  // Состояние E′ (порядок после дробной части: только вещественное N(1))
  function scanExpFromReal(
    buf: string,
    path: string[],
    startLine: number,
    startCol: number,
  ): void {
    const c = peek();
    if (c === '+' || c === '-') {
      buf += advance();
    }
    if (!isDigit(peek())) {
      buf += consumeBadAlnum();
      addError(
        'LEX-07',
        `После E/e в вещественном числе «${buf}» ожидалась цифра порядка 0..9 (состояние E′ → ER)`,
        startLine,
        startCol,
        buf,
      );
      return;
    }
    path.push('N(1)');
    while (pos < source.length && isDigit(peek())) {
      buf += advance();
    }
    if (isLetter(peek()) || peek() === '.') {
      buf += consumeBadAlnum();
      addError('LEX-07', `Некорректное окончание порядка в числе «${buf}»`, startLine, startCol, buf);
      return;
    }
    const val = Number(buf);
    emitNumberToken(buf, 'real', val, path, startLine, startCol);
  }

  function consumeBadAlnum(): string {
    let extra = '';
    while (pos < source.length && (isAlnum(peek()) || peek() === '.')) {
      extra += advance();
    }
    return extra;
  }

  return { tokens, tn, ti, steps, errors };
}
