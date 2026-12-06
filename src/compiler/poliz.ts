import {
  CompilerError,
  DataType,
  ExprNode,
  IdentifierEntry,
  InterpreterResult,
  InterpreterTraceRow,
  NumberEntry,
  PolizItem,
  PolizResult,
  ProgramNode,
  StatementNode,
} from './types';
import { lookTL, POLIZ_EXTRA_OPS } from './tables';

/**
 * Генератор ПОЛИЗ (обратной польской записи) для модельного языка Варианта 112315.
 * Кодирование элементов соответствует методическим указаниям §2.6:
 *   (0, p) — метка перехода на позицию p в массиве ПОЛИЗ
 *   (1, k) — логическая константа true (18) / false (19) из TW
 *   (2, k) — операция или расширенный оператор (! = 22, !F = 23, R = 24, W = 25)
 *   (3, k) — числовая константа из TN
 *   (4, k) — значение переменной из TI
 *   (5, k) — адрес переменной из TI (для присваивания as и ввода R)
 */
/**
 * Генератор ПОЛИЗ (синтаксически управляемый перевод, методичка §2.6).
 *
 * ВХОД: AST после СиА, заполненная таблица идентификаторов TI и таблица
 * чисел TN из лексического анализа.
 *
 * ВЫХОД: массив элементов ПОЛИЗ и список меток переходов.
 *
 * ФОРМАТ ЭЛЕМЕНТА — пара (класс, код):
 *   0 — метка перехода (адрес внутри ПОЛИЗ, класс 0);
 *   1 — ключевое слово TW;
 *   2 — разделитель TL или служебная команда (! = 22, !F = 23, R = 24, W = 25);
 *   3 — запись таблицы чисел TN;
 *   4 — значение идентификатора из TI;
 *   5 — АДРЕС идентификатора в TI (для левой части «as» и для read).
 *
 * ИНДЕКСАЦИЯ: с 1 (free := 1), как требует методичка. Элемент с индексом 0
 * не существует — это сделано специально, чтобы 0 можно было использовать
 * как «пустая метка» при обратном заполнении переходов.
 *
 * ЗАВЕРШЕНИЕ: массив всегда заканчивается точкой «.» с кодом (2, 11).
 */
export function generatePoliz(
  ast: ProgramNode,
  symbols: IdentifierEntry[],
  tn: NumberEntry[],
): PolizResult {
  // Массив элементов ПОЛИЗ. Индекс элемента = items.length + 1 (см. nextFree).
  const items: PolizItem[] = [];
  // Список меток для контроля: какие адреса и куда были проставлены
  const labels: { index: number; targetPolizIndex: number; description: string }[] = [];

  // Быстрый доступ к TI по имени: нужен, чтобы получить адрес переменной
  // для команд класса 4 (значение) и 5 (адрес).
  const symByName = new Map<string, IdentifierEntry>();
  for (const s of symbols) symByName.set(s.name, s);

  /**
   * Поиск константы 1 в TN для шага цикла for.
   *
   * Зачем: в ПОЛИЗ шаг «for» раскладывается как i := i + 1, то есть
   * нужна константа 1 из TN. Если в программе уже есть литерал 1
   * (например, «i as 1»), он переиспользуется; иначе добавляется в TN.
   * Так TN не засоряется дублями.
   */
  const ensureOneTnIndex = (): number => {
    const existing = tn.find((n) => n.dataType === 'int' && n.value === 1);
    if (existing) return existing.index;
    const newIndex = tn.length + 1;
    tn.push({
      index: newIndex,
      lexeme: '1',
      kind: 'dec',
      dataType: 'int',
      value: 1,
    });
    return newIndex;
  };

  // Индексация элементов ПОЛИЗ с 1 (free := 1, методические указания §2.6).
  // nextFree() возвращает номер, который ПОЛУЧИТ следующий элемент.
  const nextFree = (): number => items.length + 1;

  const emit = (item: Omit<PolizItem, 'index'>): number => {
    const index = nextFree();
    items.push({ index, ...item });
    return index;
  };

  const emitPlaceholderLabel = (description: string): number => {
    const idx = emit({
      table: 0,
      code: -1,
      display: 'p?',
      kind: 'label',
      meta: description,
    });
    return idx;
  };

  const patchLabel = (placeholderIdx: number, targetPolizIndex: number, description: string) => {
    items[placeholderIdx - 1].code = targetPolizIndex;
    items[placeholderIdx - 1].display = `p${targetPolizIndex}`;
    items[placeholderIdx - 1].meta = description;
    labels.push({ index: placeholderIdx, targetPolizIndex, description });
  };

  function emitExpr(expr: ExprNode): void {
    switch (expr.kind) {
      case 'NumberExpr': {
        emit({
          table: 3,
          code: expr.tnIndex,
          display: expr.lexeme,
          kind: 'const',
          meta: `TN[${expr.tnIndex}] = ${expr.value}`,
        });
        break;
      }

      case 'BoolExpr': {
        emit({
          table: 1,
          code: expr.twIndex,
          display: expr.value ? 'true' : 'false',
          kind: 'const',
          meta: `TW[${expr.twIndex}]`,
        });
        break;
      }

      case 'IdentifierExpr': {
        const sym = symByName.get(expr.name);
        const tiIdx = sym?.index ?? expr.tiIndex;
        emit({
          table: 4,
          code: tiIdx,
          display: expr.name,
          kind: 'var',
          meta: `значение TI[${tiIdx}]`,
        });
        break;
      }

      case 'UnaryExpr': {
        emitExpr(expr.operand);
        emit({
          table: 2,
          code: lookTL('not'),
          display: 'not',
          kind: 'op',
          meta: 'унарное отрицание',
        });
        break;
      }

      case 'BinaryExpr': {
        emitExpr(expr.left);
        emitExpr(expr.right);
        emit({
          table: 2,
          code: lookTL(expr.operator),
          display: expr.operator,
          kind: 'op',
          meta: `операция «${expr.operator}»`,
        });
        break;
      }
    }
  }

  function emitStmt(stmt: StatementNode): void {
    switch (stmt.kind) {
      case 'CompoundStmt': {
        for (const s of stmt.statements) emitStmt(s);
        break;
      }

      case 'AssignStmt': {
        const sym = symByName.get(stmt.target.name);
        const tiIdx = sym?.index ?? stmt.target.tiIndex;
        emit({
          table: 5,
          code: tiIdx,
          display: `&${stmt.target.name}`,
          kind: 'addr',
          meta: `адрес TI[${tiIdx}]`,
        });
        emitExpr(stmt.expression);
        emit({
          table: 2,
          code: lookTL('as'),
          display: 'as',
          kind: 'op',
          meta: 'присваивание',
        });
        break;
      }

      case 'IfStmt': {
        emitExpr(stmt.condition);
        const falseLabelPos = emitPlaceholderLabel('переход по лжи if');
        emit({
          table: 2,
          code: POLIZ_EXTRA_OPS.JMP_FALSE.code,
          display: '!F',
          kind: 'jump',
          meta: 'условный переход по лжи',
        });
        emitStmt(stmt.thenBranch);

        if (stmt.elseBranch) {
          const endLabelPos = emitPlaceholderLabel('переход в конец if-else');
          emit({
            table: 2,
            code: POLIZ_EXTRA_OPS.JMP.code,
            display: '!',
            kind: 'jump',
            meta: 'безусловный переход',
          });
          patchLabel(falseLabelPos, nextFree(), 'начало ветви else');
          emitStmt(stmt.elseBranch);
          patchLabel(endLabelPos, nextFree(), 'выход из if-else');
        } else {
          patchLabel(falseLabelPos, nextFree(), 'выход из if');
        }
        break;
      }

      case 'WhileStmt': {
        const condStart = nextFree();
        emitExpr(stmt.condition);
        const exitLabelPos = emitPlaceholderLabel('выход из цикла while');
        emit({
          table: 2,
          code: POLIZ_EXTRA_OPS.JMP_FALSE.code,
          display: '!F',
          kind: 'jump',
          meta: 'условный переход по лжи',
        });
        emitStmt(stmt.body);
        emit({
          table: 0,
          code: condStart,
          display: `p${condStart}`,
          kind: 'label',
          meta: 'возврат к проверке while',
        });
        emit({
          table: 2,
          code: POLIZ_EXTRA_OPS.JMP.code,
          display: '!',
          kind: 'jump',
          meta: 'безусловный переход',
        });
        patchLabel(exitLabelPos, nextFree(), 'выход из while');
        break;
      }

      case 'ForStmt': {
        // 1. Инициализация счётчика: i as expr1
        emitStmt(stmt.init);
        const counterSym = symByName.get(stmt.init.target.name);
        const tiIdx = counterSym?.index ?? stmt.init.target.tiIndex;

        // 2. Проверка условия цикла: i <= expr2
        const checkStart = nextFree();
        emit({
          table: 4,
          code: tiIdx,
          display: stmt.init.target.name,
          kind: 'var',
          meta: `значение счётчика TI[${tiIdx}]`,
        });
        emitExpr(stmt.limit);
        emit({
          table: 2,
          code: lookTL('<='),
          display: '<=',
          kind: 'op',
          meta: 'проверка границы цикла for',
        });
        const exitLabelPos = emitPlaceholderLabel('выход из цикла for');
        emit({
          table: 2,
          code: POLIZ_EXTRA_OPS.JMP_FALSE.code,
          display: '!F',
          kind: 'jump',
          meta: 'выход по завершении for',
        });

        // 3. Тело цикла
        emitStmt(stmt.body);

        // 4. Инкремент счётчика: i as i + 1
        emit({
          table: 5,
          code: tiIdx,
          display: `&${stmt.init.target.name}`,
          kind: 'addr',
          meta: `адрес счётчика TI[${tiIdx}]`,
        });
        emit({
          table: 4,
          code: tiIdx,
          display: stmt.init.target.name,
          kind: 'var',
          meta: `значение счётчика TI[${tiIdx}]`,
        });
        const oneTnIdx = ensureOneTnIndex();
        emit({
          table: 3,
          code: oneTnIdx,
          display: '1',
          kind: 'const',
          meta: `шаг цикла for (+1, TN[${oneTnIdx}])`,
        });
        emit({
          table: 2,
          code: lookTL('+'),
          display: '+',
          kind: 'op',
          meta: 'инкремент счётчика',
        });
        emit({
          table: 2,
          code: lookTL('as'),
          display: 'as',
          kind: 'op',
          meta: 'запись нового значения счётчика',
        });

        // 5. Возврат к проверке условия
        emit({
          table: 0,
          code: checkStart,
          display: `p${checkStart}`,
          kind: 'label',
          meta: 'возврат к проверке for',
        });
        emit({
          table: 2,
          code: POLIZ_EXTRA_OPS.JMP.code,
          display: '!',
          kind: 'jump',
          meta: 'безусловный переход',
        });

        patchLabel(exitLabelPos, nextFree(), 'выход из for');
        break;
      }

      case 'ReadStmt': {
        for (const id of stmt.identifiers) {
          const sym = symByName.get(id.name);
          const tiIdx = sym?.index ?? id.tiIndex;
          emit({
            table: 5,
            code: tiIdx,
            display: `&${id.name}`,
            kind: 'addr',
            meta: `адрес для ввода TI[${tiIdx}]`,
          });
          emit({
            table: 2,
            code: POLIZ_EXTRA_OPS.READ.code,
            display: 'R',
            kind: 'io',
            meta: `ввод значения в ${id.name}`,
          });
        }
        break;
      }

      case 'WriteStmt': {
        for (const expr of stmt.expressions) {
          emitExpr(expr);
          emit({
            table: 2,
            code: POLIZ_EXTRA_OPS.WRITE.code,
            display: 'W',
            kind: 'io',
            meta: 'вывод значения',
          });
        }
        break;
      }
    }
  }

  for (const stmt of ast.statements) {
    emitStmt(stmt);
  }

  // Методические указания §2.6–2.7: в конец ПОЛИЗ записывается точка '.' (put_lex('.'), (2, 11))
  emit({
    table: 2,
    code: lookTL('.'),
    display: '.',
    kind: 'end',
    meta: 'завершение ПОЛИЗ (put_lex(\'.\'))',
  });

  return { items, labels };
}

type RuntimeValue =
  | { kind: 'int'; value: number }
  | { kind: 'float'; value: number }
  | { kind: 'bool'; value: boolean }
  | { kind: 'addr'; tiIndex: number; name: string }
  | { kind: 'label'; target: number };

function formatRuntimeValue(v: RuntimeValue): string {
  switch (v.kind) {
    case 'int': {
      const clean = Object.is(v.value, -0) ? 0 : Math.trunc(v.value);
      return String(Object.is(clean, -0) ? 0 : clean);
    }
    case 'float': {
      const clean = Object.is(v.value, -0) ? 0 : v.value;
      return Number.isInteger(clean) ? clean.toFixed(1) : String(Number(clean.toPrecision(10)));
    }
    case 'bool':
      return v.value ? 'true' : 'false';
    case 'addr':
      return `&${v.name}`;
    case 'label':
      return `p${v.target}`;
  }
}

/**
 * Стековый интерпретатор ПОЛИЗ (Проход 3).
 * Выполняет сгенерированный массив ПОЛИЗ с защитой от бесконечных циклов,
 * поддержкой интерактивного ввода read(...) и полной пошаговой трассировкой.
 */
export function executePoliz(
  poliz: PolizResult,
  symbols: IdentifierEntry[],
  tn: NumberEntry[],
  inputQueue: string[] = [],
  maxSteps = 10000,
): InterpreterResult {
  const output: string[] = [];
  const inputsUsed: { variable: string; value: string; line: number }[] = [];
  const trace: InterpreterTraceRow[] = [];
  const errors: CompilerError[] = [];

  const symByIndex = new Map<number, IdentifierEntry>();
  const memory = new Map<number, { name: string; type: DataType; value: number | boolean | null }>();

  for (const sym of symbols) {
    symByIndex.set(sym.index, sym);
    if (sym.declared && sym.dataType) {
      memory.set(sym.index, {
        name: sym.name,
        type: sym.dataType,
        value: null,
      });
    }
  }

  const tnByIndex = new Map<number, NumberEntry>();
  for (const n of tn) tnByIndex.set(n.index, n);

  const stack: RuntimeValue[] = [];
  let pc = 1; // 1-индексация элементов ПОЛИЗ (методические указания §2.7)
  let step = 0;
  let inputCursor = 0;

  const snapshotVars = (): Record<string, string> => {
    const snap: Record<string, string> = {};
    for (const [, entry] of memory.entries()) {
      if (entry.value === null) {
        snap[entry.name] = '—';
      } else if (entry.type === 'bool') {
        snap[entry.name] = entry.value ? 'true' : 'false';
      } else if (entry.type === 'float') {
        const num = entry.value as number;
        snap[entry.name] = Number.isInteger(num) ? num.toFixed(1) : String(Number(num.toPrecision(10)));
      } else {
        snap[entry.name] = String(Math.trunc(entry.value as number));
      }
    }
    return snap;
  };

  const recordTrace = (polizIdx: number, lexeme: string, operation: string) => {
    if (trace.length < 400) {
      trace.push({
        step,
        polizIndex: polizIdx,
        polizLexeme: lexeme,
        operation,
        stackAfter: stack.map(formatRuntimeValue),
        variablesSnapshot: snapshotVars(),
      });
    }
  };

  const fail = (code: string, message: string): InterpreterResult => {
    errors.push({ phase: 'runtime', code, message, line: 0, column: 0 });
    return finalize();
  };

  const finalize = (): InterpreterResult => {
    const finalVariables = symbols
      .filter((s) => s.declared && s.dataType && s.address !== null)
      .map((s) => {
        const mem = memory.get(s.index);
        let formatted = 'не задано';
        if (mem && mem.value !== null) {
          if (mem.type === 'bool') formatted = mem.value ? 'true' : 'false';
          else if (mem.type === 'float') {
            const num = mem.value as number;
            formatted = Number.isInteger(num) ? num.toFixed(1) : String(Number(num.toPrecision(10)));
          } else formatted = String(Math.trunc(mem.value as number));
        }
        return {
          name: s.name,
          type: s.dataType as DataType,
          address: s.address as number,
          value: formatted,
        };
      });

    return {
      output,
      inputsUsed,
      finalVariables,
      trace,
      errors,
      stepsExecuted: step,
    };
  };

  while (pc >= 1 && pc <= poliz.items.length) {
    step++;
    if (step > maxSteps) {
      return fail(
        'RUN-01',
        `Превышен лимит шагов интерпретации (${maxSteps}). Возможен бесконечный цикл.`,
      );
    }

    const item = poliz.items[pc - 1];
    const currentPc = pc;
    pc++;

    // Завершающая точка '.' (2, 11): остановка интерпретатора с контролем пустоты стека (§2.7)
    if (item.table === 2 && item.code === 11) {
      recordTrace(
        currentPc,
        '.',
        stack.length === 0
          ? 'Конец программы «.» (стек пуст — нормальное завершение)'
          : `Конец программы «.» (остаток в стеке: ${stack.length})`,
      );
      break;
    }

    // Метка (0, target)
    if (item.table === 0) {
      stack.push({ kind: 'label', target: item.code });
      recordTrace(currentPc, item.display, `Поместить метку p${item.code} в стек`);
      continue;
    }

    // Логическая константа (1, 18|19)
    if (item.table === 1) {
      const val = item.code === 18;
      stack.push({ kind: 'bool', value: val });
      recordTrace(currentPc, item.display, `Поместить константу ${val} в стек`);
      continue;
    }

    // Числовая константа (3, k)
    if (item.table === 3) {
      const num = tnByIndex.get(item.code);
      if (!num) return fail('RUN-02', `Константа TN[${item.code}] не найдена`);
      stack.push({ kind: num.dataType, value: num.value });
      recordTrace(currentPc, item.display, `Поместить число ${num.value} (${num.dataType}) в стек`);
      continue;
    }

    // Значение переменной (4, k)
    if (item.table === 4) {
      const mem = memory.get(item.code);
      if (!mem) return fail('RUN-03', `Переменная TI[${item.code}] не найдена в памяти`);
      if (mem.value === null) {
        return fail(
          'RUN-04',
          `Использование неинициализированной переменной «${mem.name}» во время выполнения`,
        );
      }
      if (mem.type === 'bool') {
        stack.push({ kind: 'bool', value: mem.value as boolean });
      } else {
        stack.push({ kind: mem.type, value: mem.value as number });
      }
      recordTrace(currentPc, item.display, `Чтение значения ${mem.name} = ${mem.value}`);
      continue;
    }

    // Адрес переменной (5, k)
    if (item.table === 5) {
      const sym = symByIndex.get(item.code);
      stack.push({ kind: 'addr', tiIndex: item.code, name: sym?.name ?? `TI[${item.code}]` });
      recordTrace(currentPc, item.display, `Поместить адрес &${sym?.name ?? item.code} в стек`);
      continue;
    }

    // Операции и команды управления (table === 2)
    const op = item.display;

    if (op === '!') {
      const lbl = stack.pop();
      if (!lbl || lbl.kind !== 'label') return fail('RUN-05', 'Ожидалась метка на вершине стека для «!»');
      if (!Number.isInteger(lbl.target) || lbl.target < 1 || lbl.target > poliz.items.length) {
        return fail(
          'RUN-05',
          `Некорректный адрес безусловного перехода «!»: позиция p${lbl.target} вне диапазона ПОЛИЗ [1..${poliz.items.length}]`,
        );
      }
      pc = lbl.target;
      recordTrace(currentPc, '!', `Безусловный переход на позицию ${lbl.target}`);
      continue;
    }

    if (op === '!F') {
      const lbl = stack.pop();
      const cond = stack.pop();
      if (!lbl || lbl.kind !== 'label' || !cond || cond.kind !== 'bool') {
        return fail('RUN-06', 'Некорректные аргументы для условного перехода «!F»');
      }
      if (!Number.isInteger(lbl.target) || lbl.target < 1 || lbl.target > poliz.items.length) {
        return fail(
          'RUN-06',
          `Некорректный адрес условного перехода «!F»: позиция p${lbl.target} вне диапазона ПОЛИЗ [1..${poliz.items.length}]`,
        );
      }
      if (!cond.value) {
        pc = lbl.target;
        recordTrace(currentPc, '!F', `Условие false → переход на позицию ${lbl.target}`);
      } else {
        recordTrace(currentPc, '!F', 'Условие true → продолжение последовательно');
      }
      continue;
    }

    if (op === 'R') {
      const addr = stack.pop();
      if (!addr || addr.kind !== 'addr') return fail('RUN-07', 'Ожидался адрес переменной для read');
      const mem = memory.get(addr.tiIndex);
      if (!mem) return fail('RUN-03', `Переменная «${addr.name}» не найдена`);

      const raw = inputCursor < inputQueue.length ? inputQueue[inputCursor].trim() : '';
      inputCursor++;
      if (raw === '') {
        return fail(
          'RUN-08',
          `Не задано входное значение для оператора read(${mem.name}). Укажите входные данные на панели ввода.`,
        );
      }

      if (mem.type === 'bool') {
        if (raw !== 'true' && raw !== 'false') {
          return fail('RUN-09', `Для переменной «${mem.name}» (bool) ожидалось true или false, получено «${raw}»`);
        }
        mem.value = raw === 'true';
      } else if (mem.type === 'int') {
        if (!/^[+-]?\d+$/.test(raw)) {
          return fail('RUN-09', `Для переменной «${mem.name}» (int) ожидалось целое число, получено «${raw}»`);
        }
        const parsed = Number(raw);
        if (!Number.isSafeInteger(parsed)) {
          return fail('RUN-09', `Переполнение целого числа при вводе для «${mem.name}»: «${raw}»`);
        }
        mem.value = Object.is(parsed, -0) ? 0 : parsed;
      } else {
        if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)) {
          return fail('RUN-09', `Для переменной «${mem.name}» (float) ожидалось вещественное число, получено «${raw}»`);
        }
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) {
          return fail('RUN-09', `Переполнение вещественного числа при вводе для «${mem.name}»: «${raw}»`);
        }
        mem.value = Object.is(parsed, -0) ? 0 : parsed;
      }

      inputsUsed.push({ variable: mem.name, value: raw, line: 0 });
      recordTrace(currentPc, 'R', `Ввод ${mem.name} ← ${raw}`);
      continue;
    }

    if (op === 'W') {
      const val = stack.pop();
      if (!val || val.kind === 'addr' || val.kind === 'label') {
        return fail('RUN-10', 'Некорректное значение на стеке для write');
      }
      const formatted = formatRuntimeValue(val);
      output.push(formatted);
      recordTrace(currentPc, 'W', `Вывод значения: ${formatted}`);
      continue;
    }

    if (op === 'as') {
      const val = stack.pop();
      const addr = stack.pop();
      if (!addr || addr.kind !== 'addr' || !val || val.kind === 'addr' || val.kind === 'label') {
        return fail('RUN-11', 'Некорректные аргументы для присваивания «as»');
      }
      const mem = memory.get(addr.tiIndex);
      if (!mem) return fail('RUN-03', `Переменная «${addr.name}» не найдена`);
      if (mem.type === 'int' && val.kind === 'int') {
        mem.value = Math.trunc(val.value);
      } else if (mem.type === 'float' && (val.kind === 'int' || val.kind === 'float')) {
        mem.value = val.value;
      } else if (mem.type === 'bool' && val.kind === 'bool') {
        mem.value = val.value;
      } else {
        return fail('RUN-11', `Несовместимость типов при присваивании ${mem.name} (${mem.type}) ← ${val.kind}`);
      }
      recordTrace(currentPc, 'as', `Присвоить ${mem.name} := ${formatRuntimeValue(val)}`);
      continue;
    }

    if (op === 'not') {
      const v = stack.pop();
      if (!v || v.kind !== 'bool') return fail('RUN-12', 'Операция «not» требует логический операнд');
      stack.push({ kind: 'bool', value: !v.value });
      recordTrace(currentPc, 'not', `not ${v.value} → ${!v.value}`);
      continue;
    }

    // Двуместные операции
    const right = stack.pop();
    const left = stack.pop();
    if (!left || !right || left.kind === 'addr' || left.kind === 'label' || right.kind === 'addr' || right.kind === 'label') {
      return fail('RUN-13', `Недостаточно операндов на стеке для операции «${op}»`);
    }

    if (op === 'and' || op === 'or') {
      if (left.kind !== 'bool' || right.kind !== 'bool') {
        return fail('RUN-14', `Логическая операция «${op}» требует операнды типа bool`);
      }
      const res = op === 'and' ? left.value && right.value : left.value || right.value;
      stack.push({ kind: 'bool', value: res });
      recordTrace(currentPc, op, `${left.value} ${op} ${right.value} → ${res}`);
      continue;
    }

    if (op === '=' || op === '<>') {
      if ((left.kind === 'bool') !== (right.kind === 'bool')) {
        return fail(
          'RUN-14',
          `Несовместимость типов в операции «${op}»: ${left.kind} и ${right.kind}`,
        );
      }
      const eq = left.value === right.value;
      const res = op === '=' ? eq : !eq;
      stack.push({ kind: 'bool', value: res });
      recordTrace(currentPc, op, `${formatRuntimeValue(left)} ${op} ${formatRuntimeValue(right)} → ${res}`);
      continue;
    }

    if (left.kind === 'bool' || right.kind === 'bool') {
      return fail('RUN-14', `Операция «${op}» неприменима к логическому типу`);
    }

    const a = left.value;
    const b = right.value;

    if (op === '<' || op === '<=' || op === '>' || op === '>=') {
      const res =
        op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : a >= b;
      stack.push({ kind: 'bool', value: res });
      recordTrace(currentPc, op, `${a} ${op} ${b} → ${res}`);
      continue;
    }

    if (op === '/') {
      if (b === 0) {
        return fail('RUN-15', 'Ошибка времени выполнения: деление на ноль (a / 0)');
      }
      const rawDiv = a / b;
      if (!Number.isFinite(rawDiv)) {
        return fail('RUN-16', 'Переполнение при вещественном делении (выход за диапазон IEEE-754)');
      }
      const res = Object.is(rawDiv, -0) ? 0 : rawDiv;
      stack.push({ kind: 'float', value: res });
      recordTrace(currentPc, '/', `${a} / ${b} → ${res}`);
      continue;
    }

    const resultKind: 'int' | 'float' =
      left.kind === 'float' || right.kind === 'float' ? 'float' : 'int';
    const rawRes = op === '+' ? a + b : op === '-' ? a - b : a * b;
    if (!Number.isFinite(rawRes)) {
      return fail(
        'RUN-16',
        `Переполнение при арифметической операции «${op}» (результат вне диапазона IEEE-754)`,
      );
    }
    const normRes = Object.is(rawRes, -0) ? 0 : rawRes;
    const finalRes = resultKind === 'int' ? Math.trunc(normRes) : normRes;
    if (resultKind === 'int' && !Number.isSafeInteger(finalRes)) {
      return fail(
        'RUN-16',
        `Переполнение целого типа при операции «${op}» (выход за диапазон безопасных целых)`,
      );
    }
    stack.push({ kind: resultKind, value: finalRes });
    recordTrace(currentPc, op, `${a} ${op} ${b} → ${finalRes} (${resultKind})`);
  }

  return finalize();
}
