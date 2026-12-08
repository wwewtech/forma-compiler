import re
from pypdf import PdfReader
import pymupdf

PDF = r"C:\Users\pasha\Desktop\program\ready2_final.pdf"
r = PdfReader(PDF)
pages = [(p.extract_text() or '') for p in r.pages]
full = "\n".join(pages)

print(f"СТРАНИЦ: {len(pages)}")
print()
print("=== ПУНКТ 1: шрифт return (стр. 78) ===")
doc = pymupdf.open(PDF)
d = doc[len(pages)-1].get_text('dict')
times_found = []
courier_found = []
for block in d['blocks']:
    if block.get('type') != 0: continue
    for line in block['lines']:
        for s in line['spans']:
            if not s['text'].strip(): continue
            if 'Продолжение' in s['text'] or s['text'].strip().isdigit(): continue
            if 'Times' in s['font']: times_found.append(s['text'][:40])
            if 'Courier' in s['font']: courier_found.append(s['text'][:40])
print(f"  Courier-фрагментов: {len(courier_found)}")
print(f"  Times-фрагментов: {len(times_found)} {times_found if times_found else '- OK'}")
# Строка return
for block in d['blocks']:
    if block.get('type') != 0: continue
    for line in block['lines']:
        t = ''.join(s['text'] for s in line['spans'])
        if 'return { lexer' in t:
            print(f"  строка return: шрифты={ {s['font'] for s in line['spans']} }")
doc.close()

print()
print("=== ПУНКТ 2: текст 5.1 ===")
print(f"  'Файл' в документе: {full.count('«Файл»')}")
print(f"  'Верхнюю часть главного окна занимает': {full.count('Верхнюю часть главного окна занимает')}")

print()
print("=== ОСТАЛЬНЫЕ ПРАВКИ ===")
print(f"  Приложение А, старые имена: {sum(full.count(x) for x in ['binarySearchLexeme','parseTokens','CompilationResult','LexicalResult','NumericEntry','runDirectStateScanner'])}")
print(f"  binarySearchCode: {full.count('binarySearchCode')}")
print(f"  'a + b': {full.count('«a + b»')}, '5 + flag': {full.count('«5 + flag»')}")
print(f"  SEM-04: {full.count('SEM-04')}, SEM-06: {full.count('SEM-06')}")
