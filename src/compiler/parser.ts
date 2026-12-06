import {
  AssignStmtNode,
  CompilerError,
  DataType,
  DeclarationNode,
  DerivationStep,
  ExprNode,
  ForStmtNode,
  IdentifierEntry,
  IfStmtNode,
  ParserResult,
  ParseTreeNode,
  ProgramNode,
  ReadStmtNode,
  StatementNode,
  Token,
  WhileStmtNode,
  WriteStmtNode,
} from './types';
import { formatDelimiterDisplay } from './tables';

/** Операторы группы отношения — используются при разборе <выражение> */
const REL_OPS = new Set(['<>', '=', '<', '<=', '>', '>=']);
/** Операторы группы сложения — верхний уровень приоритета выражений */
const ADD_OPS = new Set(['+', '-', 'or']);
/** Операторы группы умножения — более высокий приоритет */
const MUL_OPS = new Set(['*', '/', 'and']);

/**
 * Синтаксический анализатор методом РЕКУРСИВНОГО СПУСКА для Варианта 112315.
 *
 * ПРИНЦИП РАБОТЫ.
 * На вход приходит поток пар (n, k) из лексического анализатора. Разбор идёт
 * слева направо за ОДИН проход, без возвратов: каждая функция разбирает свою
 * конструкцию и вызывает функции для вложенных. Это классический рекурсивный
 * спуск по право-рекурсивной грамматике.
 *
 * ЧТО СТРОИТСЯ ОДНОВРЕМЕННО:
 *   • AST (`ast`) — дерево для семантического анализа и генератора ПОЛИЗ;
 *   • дерево разбора (`parseTree`) — для вкладки «Синтаксис → Дерево»;
 *   • цепочка левостороннего вывода (`derivation`) — для вкладки «Вывод»;
 *   • обновлённая таблица идентификаторов (`tiAfterSyntax`).
 *
 * ЗАПОЛНЕНИЕ TI — ключевой момент по методичке (Раздел 3.3).
 * После лексического анализа в TI есть только имена: поля `declared`,
 * `dataType`, `address` пустые (false / null / null). Они заполняются
 * ИМЕННО ЗДЕСЬ, в функции parseSingleDim(), при разборе правила
 *   <описание> ::= dim <идентификатор> {, <идентификатор>} <тип>
 * Адрес выдаётся последовательно с 1 (nextAddress++). Если один и тот же
 * идентификатор объявлен повторно — ставится флаг `redeclared` и
 * запоминаются строки/типы повторных объявлений (для ошибки SEM-01).
 *
 * РБНФ (методические указания, табл. 5.1–5.15):
 *   <программа> ::= program var <описание> begin <оператор> {; <оператор>} end.
 *   <описание>  ::= dim <идентификатор> {, <идентификатор>} <тип>
 *                   (поддерживаются также последовательные разделы dim для объявления разных типов)
 *   <тип>       ::= int | float | bool
 *   <оператор>  ::= <составной> | <присваивания> | <условный> | <фиксированного_цикла>
 *                 | <условного_цикла> | <ввода> | <вывода>
 *   <составной> ::= <оператор> { (: | \n) <оператор> }
 *   <присваивания> ::= <идентификатор> as <выражение>
 *   <условный>  ::= if <выражение> then <оператор> [ else <оператор> ]
 *   <фиксированного_цикла> ::= for <присваивания> to <выражение> do <оператор>
 *   <условного_цикла> ::= while <выражение> do <оператор>
 *   <ввода>     ::= read ( <идентификатор> {, <идентификатор>} )
 *   <вывода>    ::= write ( <выражение> {, <выражение>} )
 *
 * РОЛЬ ПЕРЕВОДА СТРОКИ. Токен '\n' имеет код (2, 20) и служит РАЗДЕЛИТЕЛЕМ
 * операторов внутри begin...end наравне с «:». Функции skipNewlines() и
 * peekNonNewline() позволяют пропускать пустые переводы строк между
 * конструкциями, чтобы форматирование программы не влияло на разбор.
 *
 * ПОВЕДЕНИЕ ПРИ ОШИБКЕ: в отличие от СеА, СиА останавливается на ПЕРВОЙ
 * ошибке — makeSyntaxError бросает исключение, оно перехватывается снаружи.
 * Проверено: программа с двумя ошибками подряд даёт одну ошибку SYN-28.
 */
export function parse(
  tokens: Token[],
  initialTI: IdentifierEntry[] = [],
): ParserResult {
  const errors: CompilerError[] = [];
  let pos = 0;            // текущая позиция в потоке лексем
  let nodeCounter = 0;    // счётчик для уникальных id узлов дерева разбора

  // Копия таблицы идентификаторов TI из ЛА: дополняется типами и признаком повторного описания при разборе <описание>
  const tiTable: IdentifierEntry[] = initialTI.map((entry) => ({
    ...entry,
    declared: false,
    dataType: null,
    redeclared: false,
    declarationCount: 0,
    redeclarationLines: [],
    redeclaredTypes: [],
    address: null,
  }));
  const tiByName = new Map<string, IdentifierEntry>(tiTable.map((e) => [e.name, e]));
  let nextAddress = 1;

  interface PartialRuleEvent {
    nonTerminal: string;
    targetId: number;
    rhsItems: { id: number; sym: string }[];
    line: number;
  }

  let partialSymCounter = 1;
  const partialRootId = partialSymCounter;
  const partialEvents: PartialRuleEvent[] = [];
  const activeSentential: { id: number; sym: string }[] = [{ id: partialRootId, sym: 'Prog' }];

  const allocSym = (sym: string): { id: number; sym: string } => ({
    id: ++partialSymCounter,
    sym,
  });

  const recordPartialRule = (
    nonTerminal: string,
    rhsSyms: string[],
    line: number,
  ): PartialRuleEvent | null => {
    const idx = activeSentential.findIndex((s) => s.sym === nonTerminal);
    if (idx === -1) return null;
    const targetId = activeSentential[idx].id;
    const rhsItems = rhsSyms.map((s) => allocSym(s));
    activeSentential.splice(idx, 1, ...rhsItems);
    const ev: PartialRuleEvent = { nonTerminal, targetId, rhsItems, line };
    partialEvents.push(ev);
    return ev;
  };

  const extendPartialRule = (ev: PartialRuleEvent | null, extraSyms: string[]): void => {
    if (!ev || ev.rhsItems.length === 0) return;
    const added = extraSyms.map((s) => allocSym(s));
    const lastOrig = ev.rhsItems[ev.rhsItems.length - 1];
    const descendants = new Set<number>([lastOrig.id]);
    for (const e of partialEvents) {
      if (descendants.has(e.targetId)) {
        for (const item of e.rhsItems) descendants.add(item.id);
      }
    }
    let insertAfter = -1;
    for (let i = activeSentential.length - 1; i >= 0; i--) {
      if (descendants.has(activeSentential[i].id)) {
        insertAfter = i;
        break;
      }
    }
    ev.rhsItems.push(...added);
    if (insertAfter !== -1) {
      activeSentential.splice(insertAfter + 1, 0, ...added);
    }
  };

  const buildPartialDerivation = (): DerivationStep[] => {
    const sent: { id: number; sym: string }[] = [{ id: partialRootId, sym: 'Prog' }];
    const steps: DerivationStep[] = [];
    for (const ev of partialEvents) {
      const idx = sent.findIndex((s) => s.id === ev.targetId);
      if (idx === -1) continue;
      sent.splice(idx, 1, ...ev.rhsItems);
      steps.push({
        step: steps.length + 1,
        nonTerminal: ev.nonTerminal,
        rule: `${ev.nonTerminal} → ${ev.rhsItems.map((x) => x.sym).join(' ')}`,
        sententialForm: sent.map((x) => x.sym).join(' '),
        line: ev.line,
      });
    }
    return steps;
  };

  const nextId = () => `pt-${++nodeCounter}`;
  const termNode = (label: string, line?: number): ParseTreeNode => ({
    id: nextId(),
    label,
    isTerminal: true,
    children: [],
    line,
  });
  const nonTermNode = (label: string, children: ParseTreeNode[] = []): ParseTreeNode => ({
    id: nextId(),
    label,
    isTerminal: false,
    children,
    line: children.find((c) => c.line !== undefined)?.line,
  });

  const isAsciiDigit = (ch: string): boolean => ch >= '0' && ch <= '9';

  const buildNS = (digits: string, line: number): ParseTreeNode => {
    const chars = [...digits];
    let tree = nonTermNode('NS', [nonTermNode('Dig', [termNode(chars[chars.length - 1], line)])]);
    for (let i = chars.length - 2; i >= 0; i--) {
      tree = nonTermNode('NS', [nonTermNode('Dig', [termNode(chars[i], line)]), tree]);
    }
    return tree;
  };

  const buildIdTree = (name: string, line: number): ParseTreeNode => {
    const chars = [...name];
    const firstLet = nonTermNode('Let', [termNode(chars[0], line)]);
    if (chars.length === 1) {
      return nonTermNode('Id', [firstLet]);
    }
    const lastCh = chars[chars.length - 1];
    let tail = nonTermNode('IdT', [
      isAsciiDigit(lastCh)
        ? nonTermNode('Dig', [termNode(lastCh, line)])
        : nonTermNode('Let', [termNode(lastCh, line)]),
    ]);
    for (let i = chars.length - 2; i >= 1; i--) {
      const ch = chars[i];
      const sym = isAsciiDigit(ch)
        ? nonTermNode('Dig', [termNode(ch, line)])
        : nonTermNode('Let', [termNode(ch, line)]);
      tail = nonTermNode('IdT', [sym, tail]);
    }
    return nonTermNode('Id', [firstLet, tail]);
  };

  const buildNumberTree = (tok: Token): ParseTreeNode => {
    const lex = tok.lexeme;
    const line = tok.line;
    if (tok.numberKind === 'bin') {
      const digits = [...lex.slice(0, -1)];
      const suf = lex.slice(-1);
      let binD = nonTermNode('BinD', [termNode(digits[digits.length - 1], line)]);
      for (let i = digits.length - 2; i >= 0; i--) {
        binD = nonTermNode('BinD', [termNode(digits[i], line), binD]);
      }
      return nonTermNode('Num', [nonTermNode('Int', [nonTermNode('Bin', [binD, termNode(suf, line)])])]);
    }

    if (tok.numberKind === 'oct') {
      const digits = [...lex.slice(0, -1)];
      const suf = lex.slice(-1);
      let octD = nonTermNode('OctD', [nonTermNode('OctS', [termNode(digits[digits.length - 1], line)])]);
      for (let i = digits.length - 2; i >= 0; i--) {
        octD = nonTermNode('OctD', [nonTermNode('OctS', [termNode(digits[i], line)]), octD]);
      }
      return nonTermNode('Num', [nonTermNode('Int', [nonTermNode('Oct', [octD, termNode(suf, line)])])]);
    }

    if (tok.numberKind === 'hex') {
      const suf = lex.slice(-1);
      const body = [...lex.slice(0, -1)];
      const firstDig = nonTermNode('Dig', [termNode(body[0], line)]);
      if (body.length === 1) {
        return nonTermNode('Num', [
          nonTermNode('Int', [nonTermNode('Hex', [firstDig, termNode(suf, line)])]),
        ]);
      }
      const makeHexSym = (ch: string) =>
        nonTermNode('HexS', [isAsciiDigit(ch) ? nonTermNode('Dig', [termNode(ch, line)]) : termNode(ch, line)]);
      let hexT = nonTermNode('HexT', [makeHexSym(body[body.length - 1])]);
      for (let i = body.length - 2; i >= 1; i--) {
        hexT = nonTermNode('HexT', [makeHexSym(body[i]), hexT]);
      }
      return nonTermNode('Num', [
        nonTermNode('Int', [nonTermNode('Hex', [firstDig, hexT, termNode(suf, line)])]),
      ]);
    }

    if (tok.numberKind === 'real') {
      const expIdx = lex.search(/[Ee]/);
      const mantissa = expIdx === -1 ? lex : lex.slice(0, expIdx);
      let ordNode: ParseTreeNode | null = null;
      if (expIdx !== -1) {
        const expChar = lex[expIdx];
        const rest = lex.slice(expIdx + 1);
        if (rest.startsWith('+') || rest.startsWith('-')) {
          ordNode = nonTermNode('Ord', [
            termNode(expChar, line),
            termNode(rest[0], line),
            buildNS(rest.slice(1), line),
          ]);
        } else {
          ordNode = nonTermNode('Ord', [termNode(expChar, line), buildNS(rest, line)]);
        }
      }
      const dotIdx = mantissa.indexOf('.');
      const realChildren: ParseTreeNode[] = [];
      if (dotIdx === -1) {
        realChildren.push(buildNS(mantissa, line));
      } else if (dotIdx === 0) {
        realChildren.push(termNode('.', line), buildNS(mantissa.slice(1), line));
      } else {
        realChildren.push(
          buildNS(mantissa.slice(0, dotIdx), line),
          termNode('.', line),
          buildNS(mantissa.slice(dotIdx + 1), line),
        );
      }
      if (ordNode) realChildren.push(ordNode);
      return nonTermNode('Num', [nonTermNode('Real', realChildren)]);
    }

    // Десятичное целое (NS | NS D | NS d)
    const lastCh = lex[lex.length - 1];
    if (lastCh === 'D' || lastCh === 'd') {
      return nonTermNode('Num', [
        nonTermNode('Int', [nonTermNode('Dec', [buildNS(lex.slice(0, -1), line), termNode(lastCh, line)])]),
      ]);
    }
    return nonTermNode('Num', [nonTermNode('Int', [nonTermNode('Dec', [buildNS(lex, line)])])]);
  };

  const buildRightRecursiveSepList = (
    listNonTerm: string,
    items: ParseTreeNode[],
    separators: { label: string; line: number }[],
  ): ParseTreeNode => {
    let tree = nonTermNode(listNonTerm, [items[items.length - 1]]);
    for (let i = items.length - 2; i >= 0; i--) {
      tree = nonTermNode(listNonTerm, [
        items[i],
        termNode(separators[i].label, separators[i].line),
        tree,
      ]);
    }
    return tree;
  };

  const buildRightRecursiveBinOp = (
    levelNonTerm: string,
    opNonTerm: string,
    operandTrees: ParseTreeNode[],
    operators: { label: string; line: number }[],
  ): ParseTreeNode => {
    let tree = nonTermNode(levelNonTerm, [operandTrees[operandTrees.length - 1]]);
    for (let i = operandTrees.length - 2; i >= 0; i--) {
      tree = nonTermNode(levelNonTerm, [
        operandTrees[i],
        nonTermNode(opNonTerm, [termNode(operators[i].label, operators[i].line)]),
        tree,
      ]);
    }
    return tree;
  };

  const peek = (offset = 0): Token | null =>
    pos + offset < tokens.length ? tokens[pos + offset] : null;

  const isNewline = (t: Token | null): boolean =>
    t !== null && t.table === 2 && t.index === 20;

  const skipNewlines = (): void => {
    while (isNewline(peek())) {
      pos++;
    }
  };

  const peekNonNewline = (startOffset = 0): Token | null => {
    let i = startOffset;
    while (pos + i < tokens.length && isNewline(tokens[pos + i])) {
      i++;
    }
    return pos + i < tokens.length ? tokens[pos + i] : null;
  };

  const curLine = (): number => peek()?.line ?? tokens[tokens.length - 1]?.line ?? 1;
  const curCol = (): number => peek()?.column ?? tokens[tokens.length - 1]?.column ?? 1;

  const advance = (): Token => {
    const t = tokens[pos];
    pos++;
    return t;
  };

  const matchTW = (word: string): boolean => {
    const t = peek();
    return t !== null && t.table === 1 && t.lexeme === word;
  };

  const matchTL = (delim: string): boolean => {
    const t = peek();
    return t !== null && t.table === 2 && t.lexeme === delim;
  };

  const consumeOptionalNewlineTL = (delim: string): Token | null => {
    const t = peekNonNewline();
    if (t && t.table === 2 && t.lexeme === delim) {
      skipNewlines();
      return advance();
    }
    return null;
  };

  const expectTW = (word: string, code: string): Token => {
    skipNewlines();
    const t = peek();
    if (t && t.table === 1 && t.lexeme === word) {
      return advance();
    }
    throw makeSyntaxError(
      code,
      `Ожидалось ключевое слово «${word}», получено ${describeToken(t)}`,
      t,
    );
  };

  const expectTL = (delim: string, code: string, customMsg?: string): Token => {
    skipNewlines();
    const t = peek();
    if (t && t.table === 2 && t.lexeme === delim) {
      return advance();
    }
    throw makeSyntaxError(
      code,
      customMsg ?? `Ожидался разделитель «${formatDelimiterDisplay(delim)}», получено ${describeToken(t)}`,
      t,
    );
  };

  const expectIdentifier = (code: string): Token => {
    skipNewlines();
    const t = peek();
    if (t && t.table === 4) {
      return advance();
    }
    throw makeSyntaxError(
      code,
      `Ожидался идентификатор, получено ${describeToken(t)}`,
      t,
    );
  };

  const isSimpleStmtStart = (t: Token | null): boolean => {
    if (!t) return false;
    if (t.table === 4) return true; // идентификатор -> <присваивания>
    if (t.table === 1) {
      return (
        t.lexeme === 'if' ||
        t.lexeme === 'for' ||
        t.lexeme === 'while' ||
        t.lexeme === 'read' ||
        t.lexeme === 'write'
      );
    }
    return false;
  };

  function makeSyntaxError(code: string, message: string, tok: Token | null): CompilerError {
    return {
      phase: 'syntax',
      code,
      message,
      line: tok?.line ?? curLine(),
      column: tok?.column ?? curCol(),
      lexeme: tok ? formatDelimiterDisplay(tok.lexeme) : 'EOF',
    };
  }

  function describeToken(t: Token | null): string {
    if (!t) return 'конец файла (EOF)';
    return `«${formatDelimiterDisplay(t.lexeme)}»`;
  }

  function parseProgram(): { node: ProgramNode; tree: ParseTreeNode } {
    skipNewlines();
    const startTok = expectTW('program', 'SYN-01');
    const varTok = expectTW('var', 'SYN-02');

    recordPartialRule('Prog', ['program', 'var', 'DclL', 'begin', 'StL', 'end', '.'], startTok.line);

    const declResult = parseDeclarations();

    const beginTok = expectTW('begin', 'SYN-05');
    skipNewlines();

    const stmtTrees: ParseTreeNode[] = [];
    const stmtSeps: { label: string; line: number }[] = [];
    const statements: StatementNode[] = [];

    let lastStLEv = recordPartialRule('StL', ['Stm'], curLine());
    const first = parseOperator();
    statements.push(first.node);
    stmtTrees.push(first.tree);

    while (true) {
      skipNewlines();
      if (matchTL(';')) {
        const semiTok = advance();
        stmtSeps.push({ label: ';', line: semiTok.line });
        skipNewlines();
        // Если после ';' сразу стоит end — это ошибка (пустой оператор запрещён РБНФ)
        if (matchTW('end')) {
          throw makeSyntaxError(
            'SYN-06',
            'Лишняя точка с запятой «;» перед «end» (после «;» ожидается оператор)',
            peek(),
          );
        }
        extendPartialRule(lastStLEv, [';', 'StL']);
        lastStLEv = recordPartialRule('StL', ['Stm'], curLine());
        const nextStmt = parseOperator();
        statements.push(nextStmt.node);
        stmtTrees.push(nextStmt.tree);
      } else {
        break;
      }
    }

    const endTok = expectTW('end', 'SYN-07');
    const dotTok = expectTL(
      '.',
      'SYN-08',
      'Ожидалась точка «.» после ключевого слова «end» (согласно РБНФ варианта 112315: ... end.)',
    );

    skipNewlines();
    if (peek() !== null) {
      throw makeSyntaxError(
        'SYN-09',
        `Лишняя лексема ${describeToken(peek())} после окончания программы «end.»`,
        peek(),
      );
    }

    const slTree = buildRightRecursiveSepList('StL', stmtTrees, stmtSeps);
    const tree = nonTermNode('Prog', [
      termNode('program', startTok.line),
      termNode('var', varTok.line),
      declResult.tree,
      termNode('begin', beginTok.line),
      slTree,
      termNode('end', endTok.line),
      termNode('.', dotTok.line),
    ]);

    return {
      node: {
        kind: 'Program',
        declarations: declResult.nodes,
        statements,
        loc: { line: startTok.line, column: startTok.column },
      },
      tree,
    };
  }

  function parseDeclarations(): { nodes: DeclarationNode[]; tree: ParseTreeNode } {
    const nodes: DeclarationNode[] = [];
    const declTrees: ParseTreeNode[] = [];

    skipNewlines();
    let lastDclLEv = recordPartialRule('DclL', ['Dcl'], curLine());
    const first = parseSingleDim();
    nodes.push(first.node);
    declTrees.push(first.tree);

    while (true) {
      skipNewlines();
      if (matchTW('dim')) {
        extendPartialRule(lastDclLEv, ['DclL']);
        lastDclLEv = recordPartialRule('DclL', ['Dcl'], curLine());
        const nextDecl = parseSingleDim();
        nodes.push(nextDecl.node);
        declTrees.push(nextDecl.tree);
      } else {
        break;
      }
    }

    let dclLTree = nonTermNode('DclL', [declTrees[declTrees.length - 1]]);
    for (let i = declTrees.length - 2; i >= 0; i--) {
      dclLTree = nonTermNode('DclL', [declTrees[i], dclLTree]);
    }
    return { nodes, tree: dclLTree };
  }

  function parseSingleDim(): { node: DeclarationNode; tree: ParseTreeNode } {
    const dimTok = expectTW('dim', 'SYN-03');
    recordPartialRule('Dcl', ['dim', 'IdL', 'Typ'], dimTok.line);
    const identifiers: { name: string; tiIndex: number; loc: { line: number; column: number } }[] = [];
    const idTrees: ParseTreeNode[] = [];
    const idSeps: { label: string; line: number }[] = [];

    const firstId = expectIdentifier('SYN-04');
    identifiers.push({
      name: firstId.lexeme,
      tiIndex: firstId.index,
      loc: { line: firstId.line, column: firstId.column },
    });
    idTrees.push(buildIdTree(firstId.lexeme, firstId.line));

    let commaTok: Token | null;
    while ((commaTok = consumeOptionalNewlineTL(',')) !== null) {
      idSeps.push({ label: ',', line: commaTok.line });
      const nextId = expectIdentifier('SYN-04');
      identifiers.push({
        name: nextId.lexeme,
        tiIndex: nextId.index,
        loc: { line: nextId.line, column: nextId.column },
      });
      idTrees.push(buildIdTree(nextId.lexeme, nextId.line));
    }

    skipNewlines();
    const typeTok = peek();
    if (
      !typeTok ||
      typeTok.table !== 1 ||
      (typeTok.lexeme !== 'int' && typeTok.lexeme !== 'float' && typeTok.lexeme !== 'bool')
    ) {
      throw makeSyntaxError(
        'SYN-10',
        `Ожидался тип данных (int | float | bool), получено ${describeToken(typeTok)}`,
        typeTok,
      );
    }
    advance();
    const dataType = typeTok.lexeme as DataType;

    // Пополнение таблицы идентификаторов TI типами, адресами и признаком повторного описания (этап СиА)
    for (const id of identifiers) {
      let entry = tiByName.get(id.name);
      if (!entry) {
        entry = {
          index: tiTable.length + 1,
          name: id.name,
          declared: false,
          dataType: null,
          redeclared: false,
          declarationCount: 0,
          redeclarationLines: [],
          redeclaredTypes: [],
          address: null,
          firstLine: id.loc.line,
        };
        tiTable.push(entry);
        tiByName.set(id.name, entry);
      }

      if (entry.declared) {
        entry.redeclared = true;
        entry.declarationCount += 1;
        entry.redeclarationLines.push(id.loc.line);
        entry.redeclaredTypes.push(dataType);
      } else {
        entry.declared = true;
        entry.dataType = dataType;
        entry.declarationCount = 1;
        entry.address = nextAddress++;
      }
    }

    const idLTree = buildRightRecursiveSepList('IdL', idTrees, idSeps);
    const typTree = nonTermNode('Typ', [termNode(dataType, typeTok.line)]);

    return {
      node: {
        kind: 'Declaration',
        identifiers,
        dataType,
        loc: { line: dimTok.line, column: dimTok.column },
      },
      tree: nonTermNode('Dcl', [termNode('dim', dimTok.line), idLTree, typTree]),
    };
  }

  /**
   * Stm -> Smp | Smp : Stm | Smp \n Stm
   * Устраняет левую рекурсию при сохранении точной семантики табл. 5.8(1).
   * Параметры allowNewline и minBodyCol предотвращают жадный захват внешних
   * операторов вложенными однострочными или отступными телами if/while/for.
   */
  function parseOperator(
    allowNewline = true,
    minBodyCol = 0,
  ): { node: StatementNode; tree: ParseTreeNode } {
    skipNewlines();
    let lastStmEv = recordPartialRule('Stm', ['Smp'], curLine());
    const first = parseSimpleStatement();
    const items: StatementNode[] = [first.node];
    const simpleTrees: ParseTreeNode[] = [first.tree];
    const separators: { label: string; line: number }[] = [];

    while (true) {
      const colonTok = consumeOptionalNewlineTL(':');
      if (colonTok) {
        separators.push({ label: ':', line: colonTok.line });
        skipNewlines();
        extendPartialRule(lastStmEv, [':', 'Stm']);
        lastStmEv = recordPartialRule('Stm', ['Smp'], curLine());
        const next = parseSimpleStatement();
        items.push(next.node);
        simpleTrees.push(next.tree);
        continue;
      }

      if (allowNewline && isNewline(peek())) {
        const nlTok = peek()!;
        const lookAhead = peekNonNewline();
        if (isSimpleStmtStart(lookAhead) && lookAhead !== null && lookAhead.column >= minBodyCol) {
          // Внутри составного оператора перевод строки разделяет операторы
          skipNewlines();
          separators.push({ label: 'Перенос строки', line: nlTok.line });
          extendPartialRule(lastStmEv, ['Перенос строки', 'Stm']);
          lastStmEv = recordPartialRule('Stm', ['Smp'], curLine());
          const next = parseSimpleStatement();
          items.push(next.node);
          simpleTrees.push(next.tree);
          continue;
        }
      }

      break;
    }

    const stmTree = buildRightRecursiveSepList('Stm', simpleTrees, separators);
    if (items.length === 1) {
      return { node: items[0], tree: stmTree };
    }

    return {
      node: {
        kind: 'CompoundStmt',
        statements: items,
        separators: separators.map((s) => s.label),
        loc: first.node.loc,
      },
      tree: stmTree,
    };
  }

  /**
   * Разбирает тело управляющего оператора (then / else / do):
   * — если тело начинается на той же строке, что и ключевое слово, допускается
   *   только явная связка «:» (перенос строки завершает вложенное тело);
   * — если тело начинается с новой строки, допускается многострочный составной
   *   оператор на уровне отступа >= столбца первого оператора тела.
   */
  function parseControlBody(headerLine: number): { node: StatementNode; tree: ParseTreeNode } {
    const firstBodyTok = peekNonNewline();
    if (!firstBodyTok || firstBodyTok.line === headerLine) {
      return parseOperator(false, 0);
    }
    return parseOperator(true, firstBodyTok.column);
  }

  function parseSimpleStatement(): { node: StatementNode; tree: ParseTreeNode } {
    skipNewlines();
    const t = peek();
    if (!t) {
      throw makeSyntaxError('SYN-11', 'Ожидался оператор, но достигнут конец файла', null);
    }

    if (t.table === 4) {
      const assign = parseAssign(true);
      return { node: assign.node, tree: nonTermNode('Smp', assign.children) };
    }
    if (t.table === 1) {
      if (t.lexeme === 'if') return parseIf();
      if (t.lexeme === 'for') return parseFor();
      if (t.lexeme === 'while') return parseWhile();
      if (t.lexeme === 'read') return parseRead();
      if (t.lexeme === 'write') return parseWrite();
    }

    throw makeSyntaxError(
      'SYN-11',
      `Ожидалось начало оператора (идентификатор, if, for, while, read, write), получено ${describeToken(t)}`,
      t,
    );
  }

  function parseAssign(recordSmp = true): { node: AssignStmtNode; children: ParseTreeNode[] } {
    const idTok = expectIdentifier('SYN-12');
    const asTok = expectTL(
      'as',
      'SYN-13',
      `Ожидался оператор присваивания «as» после идентификатора «${idTok.lexeme}»`,
    );
    if (recordSmp) {
      recordPartialRule('Smp', ['Id', 'as', 'Expr'], idTok.line);
    }
    const expr = parseExpression();
    return {
      node: {
        kind: 'AssignStmt',
        target: {
          name: idTok.lexeme,
          tiIndex: idTok.index,
          loc: { line: idTok.line, column: idTok.column },
        },
        expression: expr.node,
        loc: { line: idTok.line, column: idTok.column },
      },
      children: [buildIdTree(idTok.lexeme, idTok.line), termNode('as', asTok.line), expr.tree],
    };
  }

  function parseIf(): { node: IfStmtNode; tree: ParseTreeNode } {
    const ifTok = expectTW('if', 'SYN-14');
    const ifEv = recordPartialRule('Smp', ['if', 'Expr', 'then', 'Stm'], ifTok.line);
    const cond = parseExpression();
    const thenTok = expectTW('then', 'SYN-15');
    const thenBranch = parseControlBody(thenTok.line);

    let elseTok: Token | null = null;
    let elseBranch: { node: StatementNode; tree: ParseTreeNode } | null = null;
    const nextAfterThen = peekNonNewline();
    if (nextAfterThen && nextAfterThen.table === 1 && nextAfterThen.lexeme === 'else') {
      skipNewlines();
      elseTok = advance(); // consume else
      extendPartialRule(ifEv, ['else', 'Stm']);
      elseBranch = parseControlBody(elseTok.line);
    }

    const children: ParseTreeNode[] = [
      termNode('if', ifTok.line),
      cond.tree,
      termNode('then', thenTok.line),
      thenBranch.tree,
    ];
    if (elseBranch && elseTok) {
      children.push(termNode('else', elseTok.line), elseBranch.tree);
    }

    return {
      node: {
        kind: 'IfStmt',
        condition: cond.node,
        thenBranch: thenBranch.node,
        elseBranch: elseBranch ? elseBranch.node : null,
        loc: { line: ifTok.line, column: ifTok.column },
      },
      tree: nonTermNode('Smp', children),
    };
  }

  function parseFor(): { node: ForStmtNode; tree: ParseTreeNode } {
    const forTok = expectTW('for', 'SYN-16');
    recordPartialRule('Smp', ['for', 'Id', 'as', 'Expr', 'to', 'Expr', 'do', 'Stm'], forTok.line);
    const init = parseAssign(false);
    const toTok = expectTW('to', 'SYN-17');
    const limit = parseExpression();
    const doTok = expectTW('do', 'SYN-18');
    const body = parseControlBody(doTok.line);

    return {
      node: {
        kind: 'ForStmt',
        init: init.node,
        limit: limit.node,
        body: body.node,
        loc: { line: forTok.line, column: forTok.column },
      },
      tree: nonTermNode('Smp', [
        termNode('for', forTok.line),
        ...init.children,
        termNode('to', toTok.line),
        limit.tree,
        termNode('do', doTok.line),
        body.tree,
      ]),
    };
  }

  function parseWhile(): { node: WhileStmtNode; tree: ParseTreeNode } {
    const whileTok = expectTW('while', 'SYN-19');
    recordPartialRule('Smp', ['while', 'Expr', 'do', 'Stm'], whileTok.line);
    const cond = parseExpression();
    const doTok = expectTW('do', 'SYN-20');
    const body = parseControlBody(doTok.line);

    return {
      node: {
        kind: 'WhileStmt',
        condition: cond.node,
        body: body.node,
        loc: { line: whileTok.line, column: whileTok.column },
      },
      tree: nonTermNode('Smp', [
        termNode('while', whileTok.line),
        cond.tree,
        termNode('do', doTok.line),
        body.tree,
      ]),
    };
  }

  function parseRead(): { node: ReadStmtNode; tree: ParseTreeNode } {
    const readTok = expectTW('read', 'SYN-21');
    recordPartialRule('Smp', ['read', '(', 'IdL', ')'], readTok.line);
    const lparenTok = expectTL('(', 'SYN-22');
    const ids: { name: string; tiIndex: number; loc: { line: number; column: number } }[] = [];
    const idTrees: ParseTreeNode[] = [];
    const idSeps: { label: string; line: number }[] = [];

    const first = expectIdentifier('SYN-23');
    ids.push({ name: first.lexeme, tiIndex: first.index, loc: { line: first.line, column: first.column } });
    idTrees.push(buildIdTree(first.lexeme, first.line));

    let commaTok: Token | null;
    while ((commaTok = consumeOptionalNewlineTL(',')) !== null) {
      idSeps.push({ label: ',', line: commaTok.line });
      const next = expectIdentifier('SYN-23');
      ids.push({ name: next.lexeme, tiIndex: next.index, loc: { line: next.line, column: next.column } });
      idTrees.push(buildIdTree(next.lexeme, next.line));
    }

    const rparenTok = expectTL(')', 'SYN-24');

    const idLTree = buildRightRecursiveSepList('IdL', idTrees, idSeps);
    return {
      node: {
        kind: 'ReadStmt',
        identifiers: ids,
        loc: { line: readTok.line, column: readTok.column },
      },
      tree: nonTermNode('Smp', [
        termNode('read', readTok.line),
        termNode('(', lparenTok.line),
        idLTree,
        termNode(')', rparenTok.line),
      ]),
    };
  }

  function parseWrite(): { node: WriteStmtNode; tree: ParseTreeNode } {
    const writeTok = expectTW('write', 'SYN-25');
    recordPartialRule('Smp', ['write', '(', 'ExL', ')'], writeTok.line);
    const lparenTok = expectTL('(', 'SYN-26');
    const exprs: ExprNode[] = [];
    const exprTrees: ParseTreeNode[] = [];
    const exprSeps: { label: string; line: number }[] = [];

    const first = parseExpression();
    exprs.push(first.node);
    exprTrees.push(first.tree);

    let commaTok: Token | null;
    while ((commaTok = consumeOptionalNewlineTL(',')) !== null) {
      exprSeps.push({ label: ',', line: commaTok.line });
      const next = parseExpression();
      exprs.push(next.node);
      exprTrees.push(next.tree);
    }

    const rparenTok = expectTL(')', 'SYN-27');

    const exLTree = buildRightRecursiveSepList('ExL', exprTrees, exprSeps);
    return {
      node: {
        kind: 'WriteStmt',
        expressions: exprs,
        loc: { line: writeTok.line, column: writeTok.column },
      },
      tree: nonTermNode('Smp', [
        termNode('write', writeTok.line),
        termNode('(', lparenTok.line),
        exLTree,
        termNode(')', rparenTok.line),
      ]),
    };
  }

  // Expr -> Opd | Opd RelOp Expr (AST остаётся левоассоциативным)
  function parseExpression(): { node: ExprNode; tree: ParseTreeNode } {
    const first = parseOperand();
    let astNode: ExprNode = first.node;
    const opdTrees: ParseTreeNode[] = [first.tree];
    const ops: { label: string; line: number }[] = [];

    while (true) {
      const t = peekNonNewline();
      if (t && t.table === 2 && REL_OPS.has(t.lexeme)) {
        skipNewlines();
        advance();
        const right = parseOperand();
        ops.push({ label: t.lexeme, line: t.line });
        opdTrees.push(right.tree);
        astNode = {
          kind: 'BinaryExpr',
          operator: t.lexeme,
          left: astNode,
          right: right.node,
          loc: { line: t.line, column: t.column },
        };
      } else {
        break;
      }
    }

    return {
      node: astNode,
      tree: buildRightRecursiveBinOp('Expr', 'RelOp', opdTrees, ops),
    };
  }

  // Opd -> Trm | Trm AddOp Opd (AST остаётся левоассоциативным)
  function parseOperand(): { node: ExprNode; tree: ParseTreeNode } {
    const first = parseTerm();
    let astNode: ExprNode = first.node;
    const trmTrees: ParseTreeNode[] = [first.tree];
    const ops: { label: string; line: number }[] = [];

    while (true) {
      const t = peekNonNewline();
      if (t && t.table === 2 && ADD_OPS.has(t.lexeme)) {
        skipNewlines();
        advance();
        const right = parseTerm();
        ops.push({ label: t.lexeme, line: t.line });
        trmTrees.push(right.tree);
        astNode = {
          kind: 'BinaryExpr',
          operator: t.lexeme,
          left: astNode,
          right: right.node,
          loc: { line: t.line, column: t.column },
        };
      } else {
        break;
      }
    }

    return {
      node: astNode,
      tree: buildRightRecursiveBinOp('Opd', 'AddOp', trmTrees, ops),
    };
  }

  // Trm -> Fct | Fct MulOp Trm (AST остаётся левоассоциативным)
  function parseTerm(): { node: ExprNode; tree: ParseTreeNode } {
    const first = parseFactor();
    let astNode: ExprNode = first.node;
    const fctTrees: ParseTreeNode[] = [first.tree];
    const ops: { label: string; line: number }[] = [];

    while (true) {
      const t = peekNonNewline();
      if (t && t.table === 2 && MUL_OPS.has(t.lexeme)) {
        skipNewlines();
        advance();
        const right = parseFactor();
        ops.push({ label: t.lexeme, line: t.line });
        fctTrees.push(right.tree);
        astNode = {
          kind: 'BinaryExpr',
          operator: t.lexeme,
          left: astNode,
          right: right.node,
          loc: { line: t.line, column: t.column },
        };
      } else {
        break;
      }
    }

    return {
      node: astNode,
      tree: buildRightRecursiveBinOp('Trm', 'MulOp', fctTrees, ops),
    };
  }

  // Fct -> Id | Num | Log | UnOp Fct | ( Expr )
  function parseFactor(): { node: ExprNode; tree: ParseTreeNode } {
    skipNewlines();
    const t = peek();
    if (!t) {
      throw makeSyntaxError('SYN-28', 'Ожидался множитель в выражении, но достигнут конец файла', null);
    }

    // Идентификатор
    if (t.table === 4) {
      advance();
      return {
        node: {
          kind: 'IdentifierExpr',
          name: t.lexeme,
          tiIndex: t.index,
          loc: { line: t.line, column: t.column },
        },
        tree: nonTermNode('Fct', [buildIdTree(t.lexeme, t.line)]),
      };
    }

    // Число
    if (t.table === 3) {
      advance();
      return {
        node: {
          kind: 'NumberExpr',
          lexeme: t.lexeme,
          tnIndex: t.index,
          dataType: t.numberKind === 'real' ? 'float' : 'int',
          value: t.numericValue ?? 0,
          loc: { line: t.line, column: t.column },
        },
        tree: nonTermNode('Fct', [buildNumberTree(t)]),
      };
    }

    // Логическая константа: true | false
    if (t.table === 1 && (t.lexeme === 'true' || t.lexeme === 'false')) {
      advance();
      return {
        node: {
          kind: 'BoolExpr',
          value: t.lexeme === 'true',
          twIndex: t.index,
          loc: { line: t.line, column: t.column },
        },
        tree: nonTermNode('Fct', [nonTermNode('Log', [termNode(t.lexeme, t.line)])]),
      };
    }

    // Унарная операция: UnOp Fct (not <множитель>)
    if (t.table === 2 && t.lexeme === 'not') {
      advance();
      const operand = parseFactor();
      return {
        node: {
          kind: 'UnaryExpr',
          operator: 'not',
          operand: operand.node,
          loc: { line: t.line, column: t.column },
        },
        tree: nonTermNode('Fct', [nonTermNode('UnOp', [termNode('not', t.line)]), operand.tree]),
      };
    }

    // Скобки: ( Expr )
    if (t.table === 2 && t.lexeme === '(') {
      advance();
      const inner = parseExpression();
      const rparenTok = expectTL(')', 'SYN-29', 'Ожидалась закрывающая скобка «)» в выражении');
      return {
        node: inner.node,
        tree: nonTermNode('Fct', [termNode('(', t.line), inner.tree, termNode(')', rparenTok.line)]),
      };
    }

    throw makeSyntaxError(
      'SYN-28',
      `Ожидался операнд выражения (идентификатор, число, true/false, not или «(»), получено ${describeToken(t)}`,
      t,
    );
  }

  /**
   * Построение точной цепочки левостороннего вывода из дерева синтаксического разбора
   * (прямой обход слева направо — методические указания ПГУТИ, стр. 5, 19, 27).
   * Сопоставление по уникальному node.id исключает коллизии между терминалами и нетерминалами,
   * а номер строки берётся непосредственно из токенов исходной программы.
   */
  function buildLeftmostDerivation(root: ParseTreeNode): DerivationStep[] {
    const steps: DerivationStep[] = [];
    const sentential: { id: string; label: string }[] = [{ id: root.id, label: root.label }];
    let lastLine = root.line ?? 1;

    function walk(node: ParseTreeNode): void {
      if (node.isTerminal || node.children.length === 0) return;

      if (node.line !== undefined) {
        lastLine = node.line;
      }

      const idx = sentential.findIndex((item) => item.id === node.id);
      const rhsItems = node.children.map((ch) => ({ id: ch.id, label: ch.label }));
      if (idx !== -1) {
        sentential.splice(idx, 1, ...rhsItems);
      }

      steps.push({
        step: steps.length + 1,
        nonTerminal: node.label,
        rule: `${node.label} → ${rhsItems.map((x) => x.label).join(' ')}`,
        sententialForm: sentential.map((x) => x.label).join(' '),
        line: node.line ?? lastLine,
      });

      for (const ch of node.children) {
        walk(ch);
      }
    }

    walk(root);
    return steps;
  }

  try {
    const result = parseProgram();
    const fullDerivation = buildLeftmostDerivation(result.tree);
    return {
      ast: result.node,
      tiAfterSyntax: tiTable,
      derivation: fullDerivation,
      parseTree: result.tree,
      errors,
    };
  } catch (err) {
    if (err && typeof err === 'object' && 'phase' in err) {
      errors.push(err as CompilerError);
    } else {
      errors.push({
        phase: 'syntax',
        code: 'SYN-99',
        message: String(err),
        line: curLine(),
        column: curCol(),
      });
    }
    return {
      ast: null,
      tiAfterSyntax: tiTable,
      derivation: buildPartialDerivation(),
      parseTree: null,
      errors,
    };
  }
}
