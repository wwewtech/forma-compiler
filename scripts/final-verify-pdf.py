"""Финальная проверка PDF: все 4 правки + оглавление."""
import io
import re
from pypdf import PdfReader

PDF = r"C:\Users\pasha\Desktop\program\final-pdf\ready2_final.pdf"
reader = PdfReader(PDF)
out = io.StringIO()

pages = [(p.extract_text() or '') for p in reader.pages]
full = "\n".join(pages)
print(f"страниц: {len(pages)}", file=out)

# ── 1. Приложение А ──
print("\n=== 1. ПРИЛОЖЕНИЕ А ===", file=out)
old_names = ['binarySearchLexeme', 'runDirectStateScanner', 'parseTokens',
             'CompilationResult', 'LexicalResult', 'NumericEntry']
new_names = ['binarySearchCode', 'TW_SORTED_INDEX', 'TL_SORTED_INDEX', 'lookTW',
             'lookTL', 'lookupBinaryOpType', 'parser.tiAfterSyntax', 'CompilationOutput',
             'generatePoliz', 'executePoliz']
bad = 0
for pat in old_names:
    c = full.count(pat)
    if c: bad += 1
    print(f"  старый {pat:26s} {c:2d}  {'OK' if c==0 else '!!! ЕСТЬ'}", file=out)
for pat in new_names:
    c = full.count(pat)
    print(f"  новый  {pat:26s} {c:2d}  {'OK' if c>0 else '!!! НЕТ'}", file=out)

# Трёхаргументный вызов
three_arg = re.findall(r'analyzeSemantics\([^)]*,[^)]*,[^)]*\)', full)
print(f"  analyzeSemantics с 3 аргументами: {len(three_arg)}  {'OK' if not three_arg else '!!! ЕСТЬ'}", file=out)
two_arg = full.count('analyzeSemantics(parser.ast, parser.tiAfterSyntax)')
print(f"  analyzeSemantics(parser.ast, parser.tiAfterSyntax): {two_arg}  {'OK' if two_arg>0 else '!!! НЕТ'}", file=out)

# ── 2. Пример 2 ──
print("\n=== 2. ПРИМЕР 2 (стр. 69) ===", file=out)
print(f"  «a + b»:   {full.count('«a + b»')}  {'OK' if full.count('«a + b»')==0 else '!!! ЕСТЬ'}", file=out)
print(f"  «5 + flag»: {full.count('«5 + flag»')}  {'OK' if full.count('«5 + flag»')>0 else '!!! НЕТ'}", file=out)
print(f"  SEM-04:    {full.count('SEM-04')}", file=out)
print(f"  SEM-06:    {full.count('SEM-06')}", file=out)
print(f"  checkop и eqbool: {full.count('checkop и eqbool')}", file=out)

# ── 3. LEX диапазоны (текст PDF — схемы картинками, но проверим упоминания) ──
print("\n=== 3. LEX-ДИАПАЗОНЫ В ТЕКСТЕ ===", file=out)
print(f"  LEX-01..LEX-06 в тексте: {full.count('LEX-01..LEX-06')}", file=out)
print(f"  LEX-01..LEX-07 в тексте: {full.count('LEX-01..LEX-07')}", file=out)
print(f"  LEX-06/07: {full.count('LEX-06/07')}", file=out)

# ── 4. Оглавление ──
print("\n=== 4. ОГЛАВЛЕНИЕ ===", file=out)
toc_page = pages[2] if len(pages) > 2 else ''
entries = re.findall(r'([А-ЯA-Z][^.]{3,60})\.{3,}(\d+)', toc_page)
print(f"  записей: {len(entries)}", file=out)

# Реальные страницы заголовков
HEADINGS = ['Введение','1 Постановка задачи','2 Формальная модель задачи',
            '2.1 Расширенные формы','2.2 Диаграммы Вирта','2.3 Формальные грамматики',
            '2.4 Примеры программ','3 Спецификация основных','3.1 Лексический анализатор',
            '3.2 Диаграмма состояний','3.3 Синтаксический анализатор',
            '3.4 Семантический анализатор','3.5 Генератор ПОЛИЗ',
            '4 Разработка алгоритма','4.1 Укрупнённая схема','4.2 Детальная разработка',
            '5 Работа с программным','5.1 Описание интерфейса','5.2 Перечень ошибок',
            '5.3 Пример работы','Заключение','Список использованных','Приложение А']

def norm(s): return re.sub(r'\s+', ' ', s).strip().lower()
print(f"\n  {'заголовок':42s} {'PDF':>4s}", file=out)
real = {}
for h in HEADINGS:
    t = norm(h)
    for i in range(3, len(pages)):
        if norm(pages[i]).startswith(t):
            real[h] = i+1
            break
    print(f"  {h[:42]:42s} {real.get(h,'?'):>4}", file=out)

with open(r"C:\Users\pasha\Desktop\program\final-verify.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
