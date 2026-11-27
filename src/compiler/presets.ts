export interface ProgramPreset {
  id: string;
  title: string;
  category: 'valid' | 'minimal' | 'error';
  errorKind?: 'lexical' | 'syntax' | 'semantic' | 'runtime';
  description: string;
  defaultInputs: string[];
  code: string;
}

/**
 * Набор содержательных и тестовых программ на модельном языке Варианта 112315.
 * Включает 5 содержательных примеров для раздела 2.4 и контрольные тесты ошибок для раздела 5.
 * Примечание: внутри комментариев # ... # не используется символ точки «.»,
 * согласно ограничению диаграммы состояний FINAL_a64bd244.txt (узел n-st-ERcm-dot).
 */
import { HARD_PROGRAMS } from './hard-programs';

/**
 * Сложные программы для проверки компилятора на прочность:
 * вложенные циклы, глубокие условия, все системы счисления.
 */
const HARD_PRESETS: readonly ProgramPreset[] = HARD_PROGRAMS.map((program) => ({
  id: program.id,
  title: program.title,
  category: 'valid' as const,
  description: program.description,
  defaultInputs: program.defaultInputs,
  code: program.code,
}));

export const PROGRAM_PRESETS: readonly ProgramPreset[] = [
  {
    id: 'valid-1-radices-and-branch',
    title: '1. Системы счисления, вещественные и ветвление',
    category: 'valid',
    description:
      'Демонстрирует двоичные (101B), восьмеричные (17O), десятичные (10D), шестнадцатеричные (1AH) и вещественные числа с порядком (2.5E-1), комментарий #...#, ввод read, ветвление if-then-else и вывод write.',
    defaultInputs: ['12'],
    code: `program var
  dim x, binVal, octVal, hexVal, total int
  dim ratio float
  dim isLarge bool
begin
  # Проверка всех систем счисления и ветвления #
  read(x);
  binVal as 101B;
  octVal as 17O;
  hexVal as 1AH;
  total as x + binVal + octVal + hexVal - 10D;
  ratio as total / 4 + 2.5E-1;
  isLarge as (total >= 40) and not (x = 0);
  if isLarge then
    write(total, ratio, true)
  else
    write(total, ratio, false)
end.`,
  },
  {
    id: 'valid-2-for-factorial-sum',
    title: '2. Цикл for: факториал и сумма квадратов',
    category: 'valid',
    description:
      'Вычисляет факториал n! и сумму квадратов от 1 до n с помощью цикла for ... to ... do и составного оператора через «:».',
    defaultInputs: ['5'],
    code: `program var
  dim n, i, fact, sumSq int
begin
  # Вычисление факториала и суммы квадратов #
  read(n);
  fact as 1;
  sumSq as 0;
  for i as 1 to n do
    fact as fact * i : sumSq as sumSq + i * i;
  write(n, fact, sumSq)
end.`,
  },
  {
    id: 'valid-3-while-euclid',
    title: '3. Цикл while: алгоритм Евклида (НОД)',
    category: 'valid',
    description:
      'Находит наибольший общий делитель двух целых чисел с использованием цикла while ... do, логической операции <> и условного оператора if-then-else.',
    defaultInputs: ['48', '18'],
    code: `program var
  dim a, b int
begin
  # Поиск наибольшего общего делителя методом вычитания #
  read(a, b);
  while a <> b do
    if a > b then
      a as a - b
    else
      b as b - a;
  write(a)
end.`,
  },
  {
    id: 'valid-4-physics-trajectory',
    title: '4. Вещественная арифметика: расчёт траектории',
    category: 'valid',
    description:
      'Табулирует высоту тела h = v0 * t - 0.5 * g * t * t для t = 1..5 с использованием вещественных литералов (.5, 9.81, 1E0) и проверки условий.',
    defaultInputs: ['25.0'],
    code: `program var
  dim t int
  dim v0, g, h, half float
  dim aloft bool
begin
  # Расчёт высоты брошенного вверх тела #
  read(v0);
  g as 9.81;
  half as .5;
  for t as 1 to 5 do
    h as v0 * t - half * g * t * t : aloft as h >= 0 : write(t, h, aloft)
end.`,
  },
  {
    id: 'valid-5-logic-classifier',
    title: '5. Логические выражения и классификация интервала',
    category: 'valid',
    description:
      'Проверяет принадлежность введённого числа диапазону с использованием and, or, not, сравнений <=, >=, <> и составных операторов.',
    defaultInputs: ['15', '10', '20'],
    code: `program var
  dim val, low, high, code int
  dim inRange, onBorder bool
begin
  # Классификация попадания числа в отрезок #
  read(val, low, high);
  inRange as (val >= low) and (val <= high);
  onBorder as (val = low) or (val = high);
  if inRange and not onBorder then
    code as 1
  else
    if onBorder then
      code as 2
    else
      code as 0;
  write(inRange, onBorder, code)
end.`,
  },
  {
    id: 'minimal-derivation',
    title: 'Минимальная программа (для вывода и дерева разбора)',
    category: 'minimal',
    description:
      'Компактная программа из одного описания и двух операторов — используется в главе 3 для наглядной цепочки левостороннего вывода и дерева разбора.',
    defaultInputs: [],
    code: `program var
  dim a, b int
begin
  a as 10 + 2 * 3;
  b as a - 4;
  write(b)
end.`,
  },
  // Ошибочные тестовые программы (Глава 5)
  {
    id: 'err-lex-bad-char',
    title: 'Ошибка (ЛА): недопустимый символ @',
    category: 'error',
    errorKind: 'lexical',
    description: 'Символ @ не входит в алфавит модельного языка и переводит автомат в состояние ER.',
    defaultInputs: [],
    code: `program var
  dim a int
begin
  a as 10 @ 5;
  write(a)
end.`,
  },
  {
    id: 'err-lex-hex-no-h',
    title: 'Ошибка (ЛА): 16-ричное число без суффикса H',
    category: 'error',
    errorKind: 'lexical',
    description: 'Запись 1AF не имеет обязательного завершающего суффикса H/h (переход 16сс → ER).',
    defaultInputs: [],
    code: `program var
  dim x int
begin
  x as 1AF;
  write(x)
end.`,
  },
  {
    id: 'err-lex-comment-dot',
    title: 'Ошибка (ЛА): точка внутри комментария #...#',
    category: 'error',
    errorKind: 'lexical',
    description: 'В диаграмме состояний FINAL.txt символ «.» внутри комментария переводит состояние C в ER.',
    defaultInputs: [],
    code: `program var
  dim a int
begin
  # Комментарий с точкой. Ошибка #
  a as 5;
  write(a)
end.`,
  },
  {
    id: 'err-syn-no-dot',
    title: 'Ошибка (СиА): отсутствует точка после end',
    category: 'error',
    errorKind: 'syntax',
    description: 'Согласно РБНФ варианта 112315 программа должна завершаться последовательностью «end.».',
    defaultInputs: [],
    code: `program var
  dim a int
begin
  a as 7;
  write(a)
end`,
  },
  {
    id: 'err-syn-no-then',
    title: 'Ошибка (СиА): пропущено ключевое слово then',
    category: 'error',
    errorKind: 'syntax',
    description: 'Нарушение структуры условного оператора if <выражение> then <оператор>.',
    defaultInputs: [],
    code: `program var
  dim a int
begin
  a as 5;
  if a > 0
    write(a)
end.`,
  },
  {
    id: 'err-sem-undeclared',
    title: 'Ошибка (СеА): необъявленная переменная',
    category: 'error',
    errorKind: 'semantic',
    description: 'Идентификатор y используется в выражении, но не объявлен в разделе var / dim.',
    defaultInputs: [],
    code: `program var
  dim x int
begin
  x as y + 1;
  write(x)
end.`,
  },
  {
    id: 'err-sem-redeclared',
    title: 'Ошибка (СеА): повторное объявление переменной',
    category: 'error',
    errorKind: 'semantic',
    description: 'Переменная a объявлена дважды в секции описаний.',
    defaultInputs: [],
    code: `program var
  dim a, b int
  dim a float
begin
  a as 1;
  write(a)
end.`,
  },
  {
    id: 'err-sem-type-mismatch',
    title: 'Ошибка (СеА): несовместимость типов (int + bool / if int)',
    category: 'error',
    errorKind: 'semantic',
    description: 'Операция сложения int и bool отсутствует в таблице TOP, а условие if требует тип bool.',
    defaultInputs: [],
    code: `program var
  dim a int
  dim flag bool
begin
  flag as true;
  a as 5 + flag;
  if a then write(a)
end.`,
  },
  {
    id: 'err-run-div-zero',
    title: 'Ошибка (Инт.): деление на ноль во время выполнения',
    category: 'error',
    errorKind: 'runtime',
    description: 'Корректная по синтаксису и типам программа, вызывающая деление на 0 при интерпретации ПОЛИЗ.',
    defaultInputs: ['0'],
    code: `program var
  dim d int
  dim res float
begin
  read(d);
  res as 10 / d;
  write(res)
end.`,
  },
  ...HARD_PRESETS,
];
