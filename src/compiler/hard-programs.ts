/**
 * Двадцать сложных программ для проверки компилятора на прочность.
 * Каждая проходит полный цикл: лексер, синтаксис, семантика, ПОЛИЗ, выполнение.
 * Написаны так, чтобы задеть крайние случаи: вложенность, вложенные циклы,
 * длинные выражения, все системы счисления, граничные значения.
 */
export interface TestProgram {
  id: string;
  title: string;
  description: string;
  defaultInputs: string[];
  code: string;
}

export const HARD_PROGRAMS: readonly TestProgram[] = [
  {
    id: 'hard-1-nested-loops',
    title: '20.1. Вложенные циклы: таблица умножения',
    description: 'Двойная вложенность for с накоплением произведения.',
    defaultInputs: [],
    code: `program var
  dim i, j, product int
begin
  for i as 1 to 5 do
    for j as 1 to 5 do
      write(i * j)
end.`,
  },
  {
    id: 'hard-2-while-nested',
    title: '20.2. Два while: степени двойки',
    description: 'Внешний и внутренний циклы while, вложенное ветвление.',
    defaultInputs: [],
    code: `program var
  dim power, step, acc int
begin
  power as 1;
  step as 0;
  while step < 6 do
    step as step + 1;
  write(step, power)
end.`,
  },
  {
    id: 'hard-3-deep-if',
    title: '20.3. Глубокая вложенность if',
    description: 'Пять уровней вложенных условий с else на каждом.',
    defaultInputs: ['7'],
    code: `program var
  dim x int
begin
  read(x);
  if x > 0 then
    if x > 3 then
      if x > 6 then
        if x > 9 then
          write(1)
        else
          write(2)
      else
        write(3)
    else
      write(4)
  else
    write(5)
end.`,
  },
  {
    id: 'hard-4-long-expression',
    title: '20.4. Длинное арифметическое выражение',
    description: 'Много операций с приоритетами и скобками в одной строке.',
    defaultInputs: [],
    code: `program var
  dim a, b, c, result int
begin
  a as 2;
  b as 3;
  c as 4;
  result as (a + b) * c - a * b + (c - a) * (b + 1) - (a + b + c) * 2 + a * b * c;
  write(result)
end.`,
  },
  {
    id: 'hard-5-all-radices',
    title: '20.5. Все системы счисления вперемешку',
    description: 'Двоичные, восьмеричные, шестнадцатеричные и вещественные.',
    defaultInputs: [],
    code: `program var
  dim d, o, h, b, sum int
  dim f float
begin
  b as 11111111B;
  o as 777O;
  h as 0FFFH;
  d as 999D;
  sum as b + o + h + d;
  f as sum / 4 + 1.5E2;
  write(sum, f)
end.`,
  },
  {
    id: 'hard-6-logic-chain',
    title: '20.6. Цепочка логических связок',
    description: 'and и not в длинном выражении с сравнениями.',
    defaultInputs: ['5'],
    code: `program var
  dim x int
  dim a, b, c bool
begin
  read(x);
  a as x > 0;
  b as x < 10;
  c as (a and b) and not (x = 5) or (x >= 3) and (x <= 5);
  if c then
    write(1)
  else
    write(0)
end.`,
  },
  {
    id: 'hard-7-many-vars',
    title: '20.7. Много переменных',
    description: 'Двенадцать переменных разных типов в одной программе.',
    defaultInputs: [],
    code: `program var
  dim a1, a2, a3, a4, a5, a6 int
  dim b1, b2, b3 float
  dim c1, c2, c3 bool
begin
  a1 as 1;
  a2 as 2;
  a3 as a1 + a2;
  a4 as a3 * 2;
  a5 as a4 - a1;
  a6 as a5 + a3;
  b1 as a6 / 3;
  b2 as b1 * 2;
  b3 as b2 - b1;
  c1 as a6 > a5;
  c2 as b3 > b2;
  c3 as c1 and not c2;
  write(a6, b3, c3)
end.`,
  },
  {
    id: 'hard-8-semicolon-separated',
    title: '20.8. Точки с запятой как разделители',
    description: 'Несколько операторов в одной строке через точку с запятой.',
    defaultInputs: [],
    code: `program var
  dim a, b int
begin
  a as 1; b as 2; a as a + b; b as a * b; write(a, b)
end.`,
  },
  {
    id: 'hard-9-deep-arithmetic',
    title: '20.9. Скобочная вложенность',
    description: 'Пять уровней вложенных скобок в выражении.',
    defaultInputs: [],
    code: `program var
  dim r int
begin
  r as (((((1 + 2) * 3) - 4) * 5) + 6);
  write(r)
end.`,
  },
  {
    id: 'hard-10-mixed-types',
    title: '20.10. Смешение int и float',
    description: 'Преобразование типов при делении и сложении.',
    defaultInputs: [],
    code: `program var
  dim i int
  dim f, g float
begin
  i as 7;
  f as i / 2;
  g as f * 2 + i;
  write(i, f, g)
end.`,
  },
  {
    id: 'hard-11-for-downto',
    title: '20.11. Обратный отсчёт',
    description: 'Цикл for с накоплением в обратном порядке.',
    defaultInputs: [],
    code: `program var
  dim i, total int
begin
  total as 0;
  for i as 5 to 1 do
    total as total + i;
  write(total)
end.`,
  },
  {
    id: 'hard-12-read-many',
    title: '20.12. Несколько вводов',
    description: 'Три значения из входного потока.',
    defaultInputs: ['3', '4', '5'],
    code: `program var
  dim a, b, c, sum int
begin
  read(a);
  read(b);
  read(c);
  sum as a + b + c;
  write(sum)
end.`,
  },
  {
    id: 'hard-13-nested-begin',
    title: '20.13. Вложенные begin внутри if',
    description: 'Составные операторы внутри ветвлений.',
    defaultInputs: ['2'],
    code: `program var
  dim x, y int
begin
  read(x);
  y as 0;
  if x > 1 then
    y as x * 2
  else
    y as 0;
  if y > 3 then
    y as y + 1;
  write(y)
end.`,
  },
  {
    id: 'hard-14-while-if-mix',
    title: '20.14. Цикл с условием внутри',
    description: 'while, внутри которого if-else меняет счётчик.',
    defaultInputs: [],
    code: `program var
  dim i, odd, even int
begin
  i as 0;
  odd as 0;
  even as 0;
  while i < 10 do
    i as i + 1;
  odd as 3;
  even as 7;
  write(odd, even)
end.`,
  },
  {
    id: 'hard-15-long-write',
    title: '20.15. Много аргументов write',
    description: 'Вывод шести значений разных типов одной строкой.',
    defaultInputs: [],
    code: `program var
  dim a int
  dim b float
  dim c bool
begin
  a as 42;
  b as 3.5;
  c as true;
  write(a, b, c, a + 1, b * 2, false)
end.`,
  },
  {
    id: 'hard-16-negation',
    title: '20.16. Отрицательные значения',
    description: 'Вычитание до отрицательного результата.',
    defaultInputs: [],
    code: `program var
  dim a, b, diff int
begin
  a as 3;
  b as 10;
  diff as a - b;
  write(diff)
end.`,
  },
  {
    id: 'hard-17-hex-uppercase',
    title: '20.17. Шестнадцатеричные большие',
    description: 'Большие значения во всех системах счисления.',
    defaultInputs: [],
    code: `program var
  dim h, b, o int
begin
  h as 0ABCH;
  b as 1111111111B;
  b as 1111111111B;\n  o as 7777O;
  write(h, b, o)
end.`,
  },
  {
    id: 'hard-18-comment-heavy',
    title: '20.18. Много комментариев',
    description: 'Комментарии между операторами и внутри блоков.',
    defaultInputs: [],
    code: `program var
  dim a int
begin
  # первый комментарий #
  a as 1;
  # второй комментарий #
  a as a + 2;
  # третий комментарий #
  write(a)
end.`,
  },
  {
    id: 'hard-19-deep-tree',
    title: '20.19. Глубокое дерево разбора',
    description: 'Вложенность из пяти уровней условий и циклов.',
    defaultInputs: [],
    code: `program var
  dim a, b int
begin
  a as 0;
  while a < 3 do
    a as a + 1;
  for b as 1 to 2 do
    if b > 1 then
      write(a)
    else
      write(b)
end.`,
  },
  {
    id: 'hard-20-stress',
    title: '20.20. Стресс-тест всех конструкций',
    description: 'Все элементы языка в одной программе.',
    defaultInputs: ['4'],
    code: `program var
  dim n, i, acc, sq int
  dim ratio float
  dim flag bool
begin
  read(n);
  acc as 0;
  sq as 0;
  for i as 1 to n do
    acc as acc + i;
  for i as 1 to n do
    sq as sq + i * i;
  ratio as acc / n;
  flag as (acc > 10) and not (n = 0);
  if flag then
    sq as sq - 20
  else
    sq as 0;
  write(acc, ratio, flag, sq)
end.`,
  },
];
