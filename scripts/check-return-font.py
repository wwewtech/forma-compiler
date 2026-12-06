"""Проверяем форматирование строки return и соседних строк."""
from docx import Document
doc = Document(r"C:\Users\pasha\Desktop\program\ready2_final.docx")

# Ищем строку return
target = None
for i, p in enumerate(doc.paragraphs):
    if 'return { lexer, parser' in p.text:
        target = i
        break

print(f"строка return: параграф {target}")
print()
for i in range(target-4, min(target+4, len(doc.paragraphs))):
    p = doc.paragraphs[i]
    t = p.text[:60]
    print(f"[{i}] {t!r}")
    print(f"     runs: {len(p.runs)}")
    for j, r in enumerate(p.runs):
        f = r.font
        print(f"       run[{j}] font={f.name!r} size={f.size.pt if f.size else None} bold={f.bold}")
        # rPr XML
        rpr = r._r.rPr
        print(f"       rPr: {rpr.xml[:200] if rpr is not None else 'НЕТ'}")
