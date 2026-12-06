import {
  CompilerError,
  DataType,
  ExprNode,
  IdentifierEntry,
  ProgramNode,
  SemanticResult,
  SemanticStackStep,
  StatementNode,
} from './types';
import { isAssignable, lookupBinaryOpType, lookupUnaryOpType } from './tables';

/**
 * Семантический анализатор для модельного языка (Вариант 112315).
 *
 * ЧТО ПРОВЕРЯЕТ (методические указания §2.5, все 6 групп правил):
 * 1. Отсутствие повторного объявления идентификаторов (SEM-01).
 * 2. Объявленность каждого используемого идентификатора (SEM-02).
 * 3. Типы выражений с использованием стека типов и таблицы операций TOP (SEM-03/04).
 * 4. Совместимость типов при присваивании «as» (SEM-05).
 * 5. Логический тип условий в операторах if и while (SEM-06/07).
 * 6. Целочисленный тип счётчика и верхней границы в цикле for ... to ... do (SEM-08).
 *
 * ДВА СТЕКА (как требует методичка, Рис. 3.14):
 *   • declStack — стек описаний. Работает так:
 *       inst(0)    — открыть блок (кладём маркер 0);
 *       instl(id)  — положить имя объявленного идентификатора;
 *       dec(t)     — закрыть блок, проверив повторные объявления.
 *     Используется в правиле 1 (повторное объявление) — ошибка SEM-01.
 *
 *   • typeStack — стек проверки типов выражений. Работает так:
 *       instl(op)   — положить знак операции;
 *       checkop     — проверить двуместную операцию по TOP;
 *       checknot    — проверить унарный «not» (только bool);
 *       eqtype      — сверить типы операндов;
 *       eqbool      — потребовать bool (для условий if/while).
 *     Результат виден на вкладке «Семантика → Стек» в интерфейсе.
 *
 * ПОВЕДЕНИЕ ПРИ ОШИБКАХ: в отличие от ЛА и СиА (они останавливаются на
 * первой ошибке), СеА ПРОДОЛЖАЕТ обход дерева и собирает ВСЕ контекстные
 * ошибки за один проход. Это проверено скриптом scripts/verify-15-facts.mjs:
 * программа с тремя необъявленными переменными даёт ровно 3 ошибки SEM-02.
 */
export function analyzeSemantics(
  ast: ProgramNode | null,
  tiFromSyntax: IdentifierEntry[],
): SemanticResult {
  const symbols: IdentifierEntry[] = tiFromSyntax.map((entry) => ({
    ...entry,
    redeclarationLines: [...entry.redeclarationLines],
    redeclaredTypes: [...entry.redeclaredTypes],
  }));

  const byName = new Map<string, IdentifierEntry>();
  for (const sym of symbols) {
    byName.set(sym.name, sym);
  }

  const stackTrace: SemanticStackStep[] = [];
  const declStackTrace: SemanticStackStep[] = [];
  const errors: CompilerError[] = [];

  if (!ast) {
    return { symbols, stackTrace, declStackTrace, errors };
  }

  // Трасса стека обработки описаний (методические указания §2.5, рис. 2.7: inst(0), instl(id), dec(t))
  const declStack: string[] = [];
  for (const decl of ast.declarations) {
    const b0 = [...declStack];
    declStack.push('0');
    declStackTrace.push({
      step: declStackTrace.length + 1,
      context: `dim ... ${decl.dataType}`,
      action: 'inst(0) — маркер дна описания',
      stackBefore: b0,
      stackAfter: [...declStack],
      resultType: '—',
      line: decl.loc.line,
    });
    for (const id of decl.identifiers) {
      const bi = [...declStack];
      declStack.push(id.name);
      declStackTrace.push({
        step: declStackTrace.length + 1,
        context: `dim ${id.name}`,
        action: `instl(${id.name})`,
        stackBefore: bi,
        stackAfter: [...declStack],
        resultType: '—',
        line: id.loc.line,
      });
    }
    const bd = [...declStack];
    while (declStack.length > 0 && declStack[declStack.length - 1] !== '0') {
      declStack.pop();
    }
    if (declStack[declStack.length - 1] === '0') declStack.pop();
    declStackTrace.push({
      step: declStackTrace.length + 1,
      context: `dec(${decl.dataType})`,
      action: `dec(${decl.dataType}) — контроль флагов TI`,
      stackBefore: bd,
      stackAfter: [...declStack],
      resultType: decl.dataType,
      line: decl.loc.line,
    });
  }

  // 1. Проверка таблицы идентификаторов TI, заполненной на этапе синтаксического анализа:
  // резервное заполнение выполняется лишь при прямом вызове без предварительного СиА.
  const populatedBySyntax = symbols.some((s) => s.declared || s.declarationCount > 0);
  if (!populatedBySyntax && ast.declarations.length > 0) {
    let nextAddress = 1;
    for (const decl of ast.declarations) {
      for (const id of decl.identifiers) {
        let entry = byName.get(id.name);
        if (!entry) {
          entry = {
            index: symbols.length + 1,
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
          symbols.push(entry);
          byName.set(id.name, entry);
        }
        if (entry.declared) {
          entry.redeclared = true;
          entry.declarationCount += 1;
          entry.redeclarationLines.push(id.loc.line);
          entry.redeclaredTypes.push(decl.dataType);
        } else {
          entry.declared = true;
          entry.dataType = decl.dataType;
          entry.declarationCount = 1;
          entry.address = nextAddress++;
        }
      }
    }
  }

  // Однократное обращение к таблице TI для контроля повторного описания / смены типа
  for (const sym of symbols) {
    if (sym.redeclared) {
      sym.redeclarationLines.forEach((dupLine, idx) => {
        const dupType = sym.redeclaredTypes[idx] ?? sym.dataType;
        const changedNote =
          dupType && sym.dataType && dupType !== sym.dataType
            ? ` (попытка смены типа с ${sym.dataType} на ${dupType})`
            : ` (уже объявлен с типом ${sym.dataType})`;
        errors.push({
          phase: 'semantic',
          code: 'SEM-01',
          message: `Повторное объявление идентификатора «${sym.name}»${changedNote}`,
          line: dupLine,
          column: 1,
          lexeme: sym.name,
        });
      });
    }
  }

  // 2. Проверка выражений со стеком типов
  const typeStack: string[] = [];

  const pushTrace = (context: string, action: string, before: string[], after: string[], resultType: string, line: number) => {
    stackTrace.push({
      step: stackTrace.length + 1,
      context,
      action,
      stackBefore: [...before],
      stackAfter: [...after],
      resultType,
      line,
    });
  };

  function checkExpr(expr: ExprNode, context: string): DataType | null {
    switch (expr.kind) {
      case 'NumberExpr': {
        const before = [...typeStack];
        typeStack.push(expr.dataType);
        expr.inferredType = expr.dataType;
        pushTrace(
          context,
          `push(${expr.lexeme} : ${expr.dataType})`,
          before,
          typeStack,
          expr.dataType,
          expr.loc.line,
        );
        return expr.dataType;
      }

      case 'BoolExpr': {
        const before = [...typeStack];
        typeStack.push('bool');
        expr.inferredType = 'bool';
        pushTrace(
          context,
          `push(${expr.value ? 'true' : 'false'} : bool)`,
          before,
          typeStack,
          'bool',
          expr.loc.line,
        );
        return 'bool';
      }

      case 'IdentifierExpr': {
        const sym = byName.get(expr.name);
        if (!sym || !sym.declared || !sym.dataType) {
          errors.push({
            phase: 'semantic',
            code: 'SEM-02',
            message: `Идентификатор «${expr.name}» используется без предварительного объявления в секции var/dim`,
            line: expr.loc.line,
            column: expr.loc.column,
            lexeme: expr.name,
          });
          return null;
        }
        const before = [...typeStack];
        typeStack.push(sym.dataType);
        expr.inferredType = sym.dataType;
        pushTrace(
          context,
          `push(${expr.name} : ${sym.dataType})`,
          before,
          typeStack,
          sym.dataType,
          expr.loc.line,
        );
        return sym.dataType;
      }

      case 'UnaryExpr': {
        const stackBase = typeStack.length;
        const beforeOp = [...typeStack];
        typeStack.push(expr.operator);
        pushTrace(
          context,
          `instl(«${expr.operator}»)`,
          beforeOp,
          typeStack,
          'op',
          expr.loc.line,
        );
        const opType = checkExpr(expr.operand, context);
        if (!opType) {
          typeStack.length = stackBase;
          return null;
        }
        const before = [...typeStack];
        typeStack.pop(); // тип операнда
        typeStack.pop(); // знак операции 'not'
        const res = lookupUnaryOpType(expr.operator, opType);
        if (!res) {
          typeStack.length = stackBase;
          errors.push({
            phase: 'semantic',
            code: 'SEM-03',
            message: `Унарная операция «not» применима только к типу bool, получен тип ${opType}`,
            line: expr.loc.line,
            column: expr.loc.column,
            lexeme: expr.operator,
          });
          return null;
        }
        typeStack.push(res);
        expr.inferredType = res;
        pushTrace(
          context,
          `checknot(not, ${opType}) → ${res}`,
          before,
          typeStack,
          res,
          expr.loc.line,
        );
        return res;
      }

      case 'BinaryExpr': {
        const stackBase = typeStack.length;
        const leftType = checkExpr(expr.left, context);
        if (!leftType) {
          // Проверяем и правый операнд, чтобы не скрывать ошибки (например, u1 + u2)
          checkExpr(expr.right, context);
          typeStack.length = stackBase;
          return null;
        }

        // По методическим указаниям (§2.5, рис. 2.8) в стек заносится знак операции: instl(op)
        const beforeOp = [...typeStack];
        typeStack.push(expr.operator);
        pushTrace(
          context,
          `instl(«${expr.operator}»)`,
          beforeOp,
          typeStack,
          'op',
          expr.loc.line,
        );

        const rightType = checkExpr(expr.right, context);
        if (!rightType) {
          typeStack.length = stackBase;
          return null;
        }

        const before = [...typeStack];
        typeStack.pop(); // top2 (правый операнд)
        typeStack.pop(); // op (знак операции)
        typeStack.pop(); // top1 (левый операнд)
        const res = lookupBinaryOpType(expr.operator, leftType, rightType);
        if (!res) {
          typeStack.length = stackBase;
          errors.push({
            phase: 'semantic',
            code: 'SEM-04',
            message: `Несовместимые типы операндов для операции «${expr.operator}»: ${leftType} и ${rightType} (отсутствует в таблице TOP)`,
            line: expr.loc.line,
            column: expr.loc.column,
            lexeme: expr.operator,
          });
          return null;
        }
        typeStack.push(res);
        expr.inferredType = res;
        pushTrace(
          context,
          `checkop(${leftType}, «${expr.operator}», ${rightType}) → ${res}`,
          before,
          typeStack,
          res,
          expr.loc.line,
        );
        return res;
      }
    }
  }

  function checkStatement(stmt: StatementNode): void {
    switch (stmt.kind) {
      case 'CompoundStmt': {
        for (const inner of stmt.statements) {
          checkStatement(inner);
        }
        break;
      }

      case 'AssignStmt': {
        const sym = byName.get(stmt.target.name);
        if (!sym || !sym.declared || !sym.dataType) {
          errors.push({
            phase: 'semantic',
            code: 'SEM-02',
            message: `Переменная «${stmt.target.name}» в левой части присваивания не объявлена`,
            line: stmt.target.loc.line,
            column: stmt.target.loc.column,
            lexeme: stmt.target.name,
          });
          typeStack.length = 0;
          checkExpr(stmt.expression, `as ${stmt.target.name}`);
          return;
        }

        typeStack.length = 0;
        const exprType = checkExpr(stmt.expression, `${stmt.target.name} as ...`);
        if (exprType && !isAssignable(sym.dataType, exprType)) {
          typeStack.length = 0;
          errors.push({
            phase: 'semantic',
            code: 'SEM-05',
            message: `Несовместимость типов при присваивании: переменной «${stmt.target.name}» (${sym.dataType}) нельзя присвоить выражение типа ${exprType}`,
            line: stmt.loc.line,
            column: stmt.loc.column,
            lexeme: 'as',
          });
        } else if (exprType) {
          const before = [...typeStack];
          typeStack.pop();
          pushTrace(
            `${stmt.target.name} as ...`,
            `eq_type(${sym.dataType}, ${exprType}) → OK`,
            before,
            typeStack,
            sym.dataType,
            stmt.loc.line,
          );
        }
        break;
      }

      case 'IfStmt': {
        typeStack.length = 0;
        const condType = checkExpr(stmt.condition, 'if <условие>');
        if (condType && condType !== 'bool') {
          typeStack.length = 0;
          errors.push({
            phase: 'semantic',
            code: 'SEM-06',
            message: `Условие оператора «if» должно иметь тип bool, получено ${condType}`,
            line: stmt.loc.line,
            column: stmt.loc.column,
            lexeme: 'if',
          });
        } else if (condType) {
          const before = [...typeStack];
          typeStack.pop();
          pushTrace('if <условие>', 'check_bool(bool) → OK', before, typeStack, 'bool', stmt.loc.line);
        }
        checkStatement(stmt.thenBranch);
        if (stmt.elseBranch) {
          checkStatement(stmt.elseBranch);
        }
        break;
      }

      case 'WhileStmt': {
        typeStack.length = 0;
        const condType = checkExpr(stmt.condition, 'while <условие>');
        if (condType && condType !== 'bool') {
          typeStack.length = 0;
          errors.push({
            phase: 'semantic',
            code: 'SEM-07',
            message: `Условие цикла «while» должно иметь тип bool, получено ${condType}`,
            line: stmt.loc.line,
            column: stmt.loc.column,
            lexeme: 'while',
          });
        } else if (condType) {
          const before = [...typeStack];
          typeStack.pop();
          pushTrace('while <условие>', 'check_bool(bool) → OK', before, typeStack, 'bool', stmt.loc.line);
        }
        checkStatement(stmt.body);
        break;
      }

      case 'ForStmt': {
        checkStatement(stmt.init);
        const counterSym = byName.get(stmt.init.target.name);
        if (counterSym && counterSym.declared && counterSym.dataType !== 'int') {
          errors.push({
            phase: 'semantic',
            code: 'SEM-08',
            message: `Переменная-счётчик цикла «for» («${counterSym.name}») должна иметь целочисленный тип int, получено ${counterSym.dataType}`,
            line: stmt.loc.line,
            column: stmt.loc.column,
            lexeme: counterSym.name,
          });
        }
        typeStack.length = 0;
        const limitType = checkExpr(stmt.limit, 'for ... to <граница>');
        if (limitType && limitType !== 'int') {
          typeStack.length = 0;
          errors.push({
            phase: 'semantic',
            code: 'SEM-08',
            message: `Конечное выражение цикла «for ... to» должно иметь целочисленный тип int, получено ${limitType}`,
            line: stmt.loc.line,
            column: stmt.loc.column,
            lexeme: 'to',
          });
        } else if (limitType) {
          const before = [...typeStack];
          typeStack.pop();
          pushTrace('for ... to', `check_int(${limitType}) → OK`, before, typeStack, limitType, stmt.loc.line);
        }
        checkStatement(stmt.body);
        break;
      }

      case 'ReadStmt': {
        for (const id of stmt.identifiers) {
          const sym = byName.get(id.name);
          if (!sym || !sym.declared) {
            errors.push({
              phase: 'semantic',
              code: 'SEM-02',
              message: `Идентификатор «${id.name}» в операторе read(...) не объявлен`,
              line: id.loc.line,
              column: id.loc.column,
              lexeme: id.name,
            });
          }
        }
        break;
      }

      case 'WriteStmt': {
        for (const expr of stmt.expressions) {
          typeStack.length = 0;
          const t = checkExpr(expr, 'write(...)');
          if (t) {
            const before = [...typeStack];
            typeStack.pop();
            pushTrace('write(...)', `pop_write(${t})`, before, typeStack, t, expr.loc.line);
          }
        }
        break;
      }
    }
  }

  for (const stmt of ast.statements) {
    checkStatement(stmt);
  }

  return { symbols, stackTrace, declStackTrace, errors };
}
