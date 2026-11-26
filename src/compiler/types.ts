export type DataType = 'int' | 'float' | 'bool';

export type TableId = 0 | 1 | 2 | 3 | 4 | 5;

export interface Token {
  table: 1 | 2 | 3 | 4; // 1=TW, 2=TL, 3=TN, 4=TI
  index: number; // 1-based index in table
  lexeme: string;
  line: number;
  column: number;
  numberKind?: 'bin' | 'oct' | 'dec' | 'hex' | 'real';
  numericValue?: number;
}

export interface NumberEntry {
  index: number; // 1-based
  lexeme: string;
  kind: 'bin' | 'oct' | 'dec' | 'hex' | 'real';
  dataType: 'int' | 'float';
  value: number;
}

export interface IdentifierEntry {
  index: number; // 1-based
  name: string;
  declared: boolean; // Поле «описан» (резервируется в ЛА, заполняется в СиА)
  dataType: DataType | null; // Поле «тип» (резервируется в ЛА, заполняется в СиА)
  redeclared: boolean; // Признак повторного описания / смены типа (заполняется в СиА, проверяется в СеА)
  declarationCount: number; // Счётчик описаний идентификатора
  redeclarationLines: number[]; // Строки повторных описаний
  redeclaredTypes: DataType[]; // Типы, указанные при повторных описаниях
  address: number | null; // 1-based address in memory table (Table 5)
  firstLine: number;
}

export interface CompilerError {
  phase: 'lexical' | 'syntax' | 'semantic' | 'runtime';
  code: string;
  message: string;
  line: number;
  column: number;
  lexeme?: string;
}

export interface LexerStep {
  tokenIndex: number;
  lexeme: string;
  table: 1 | 2 | 3 | 4;
  index: number;
  tableCode: 'TW' | 'TL' | 'TN' | 'TI';
  statePath: string;
  line: number;
  column: number;
}

export interface LexerResult {
  tokens: Token[];
  tn: NumberEntry[];
  ti: IdentifierEntry[];
  steps: LexerStep[];
  errors: CompilerError[];
}

// AST Nodes
export interface SourceLoc {
  line: number;
  column: number;
}

export interface ProgramNode {
  kind: 'Program';
  declarations: DeclarationNode[];
  statements: StatementNode[];
  loc: SourceLoc;
}

export interface DeclarationNode {
  kind: 'Declaration';
  identifiers: { name: string; tiIndex: number; loc: SourceLoc }[];
  dataType: DataType;
  loc: SourceLoc;
}

export type StatementNode =
  | CompoundStmtNode
  | AssignStmtNode
  | IfStmtNode
  | ForStmtNode
  | WhileStmtNode
  | ReadStmtNode
  | WriteStmtNode;

export interface CompoundStmtNode {
  kind: 'CompoundStmt';
  statements: StatementNode[];
  separators: string[];
  loc: SourceLoc;
}

export interface AssignStmtNode {
  kind: 'AssignStmt';
  target: { name: string; tiIndex: number; loc: SourceLoc };
  expression: ExprNode;
  loc: SourceLoc;
}

export interface IfStmtNode {
  kind: 'IfStmt';
  condition: ExprNode;
  thenBranch: StatementNode;
  elseBranch: StatementNode | null;
  loc: SourceLoc;
}

export interface ForStmtNode {
  kind: 'ForStmt';
  init: AssignStmtNode;
  limit: ExprNode;
  body: StatementNode;
  loc: SourceLoc;
}

export interface WhileStmtNode {
  kind: 'WhileStmt';
  condition: ExprNode;
  body: StatementNode;
  loc: SourceLoc;
}

export interface ReadStmtNode {
  kind: 'ReadStmt';
  identifiers: { name: string; tiIndex: number; loc: SourceLoc }[];
  loc: SourceLoc;
}

export interface WriteStmtNode {
  kind: 'WriteStmt';
  expressions: ExprNode[];
  loc: SourceLoc;
}

export type ExprNode =
  | BinaryExprNode
  | UnaryExprNode
  | IdentifierExprNode
  | NumberExprNode
  | BoolExprNode;

export interface BinaryExprNode {
  kind: 'BinaryExpr';
  operator: string;
  left: ExprNode;
  right: ExprNode;
  inferredType?: DataType;
  loc: SourceLoc;
}

export interface UnaryExprNode {
  kind: 'UnaryExpr';
  operator: 'not';
  operand: ExprNode;
  inferredType?: DataType;
  loc: SourceLoc;
}

export interface IdentifierExprNode {
  kind: 'IdentifierExpr';
  name: string;
  tiIndex: number;
  inferredType?: DataType;
  loc: SourceLoc;
}

export interface NumberExprNode {
  kind: 'NumberExpr';
  lexeme: string;
  tnIndex: number;
  dataType: 'int' | 'float';
  value: number;
  inferredType?: DataType;
  loc: SourceLoc;
}

export interface BoolExprNode {
  kind: 'BoolExpr';
  value: boolean;
  twIndex: number;
  inferredType?: DataType;
  loc: SourceLoc;
}

export interface DerivationStep {
  step: number;
  nonTerminal: string;
  rule: string;
  sententialForm: string;
  line: number;
}

export interface ParseTreeNode {
  id: string;
  label: string;
  isTerminal: boolean;
  children: ParseTreeNode[];
  line?: number;
}

export interface ParserResult {
  ast: ProgramNode | null;
  tiAfterSyntax: IdentifierEntry[];
  derivation: DerivationStep[];
  parseTree: ParseTreeNode | null;
  errors: CompilerError[];
}

export interface SemanticStackStep {
  step: number;
  context: string;
  action: string;
  stackBefore: string[];
  stackAfter: string[];
  resultType: string;
  line: number;
}

export interface SemanticResult {
  symbols: IdentifierEntry[];
  stackTrace: SemanticStackStep[];
  declStackTrace?: SemanticStackStep[];
  errors: CompilerError[];
}

export interface PolizItem {
  index: number; // 1-based position in POLIZ array (методические указания §2.6: free := 1)
  table: TableId; // 0=метка, 1=TW, 2=TL (вкл. !, !F, R, W и '.'=11), 3=TN, 4=TI (значение), 5=TI (адрес)
  code: number;
  display: string;
  kind: 'label' | 'addr' | 'var' | 'const' | 'op' | 'jump' | 'io' | 'end';
  meta?: string;
}

export interface PolizResult {
  items: PolizItem[];
  labels: { index: number; targetPolizIndex: number; description: string }[];
}

export interface InterpreterTraceRow {
  step: number;
  polizIndex: number;
  polizLexeme: string;
  operation: string;
  stackAfter: string[];
  variablesSnapshot: Record<string, string>;
}

export interface InterpreterResult {
  output: string[];
  inputsUsed: { variable: string; value: string; line: number }[];
  finalVariables: { name: string; type: DataType; address: number; value: string }[];
  trace: InterpreterTraceRow[];
  errors: CompilerError[];
  stepsExecuted: number;
}

export interface CompilationOutput {
  lexer: LexerResult;
  parser: ParserResult;
  semantic: SemanticResult;
  poliz: PolizResult | null;
  interpreter: InterpreterResult | null;
  allErrors: CompilerError[];
}
