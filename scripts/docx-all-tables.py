"""Полный дамп всех таблиц и подписей ready.docx для сверки."""
import io
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)
out = io.StringIO()

def clean(cells):
    dedup = []
    for c in cells:
        c = c.strip().replace("\n", " ")
        if not dedup or dedup[-1] != c:
            dedup.append(c)
    return dedup

# Проходим по body последовательно: параграфы и таблицы
body = doc.element.body
ti = 0
for child in body.iterchildren():
    tag = child.tag.split('}')[-1]
    if tag == 'p':
        text = ''.join(child.itertext()).strip()
        if text.startswith(('Таблица', 'Рис.')):
            print(f"\n[caption] {text[:120]}", file=out)
    elif tag == 'tbl':
        t = doc.tables[ti]
        print(f"\n===== ТАБЛИЦА #{ti} ({len(t.rows)} строк x {len(t.columns)} колонок) =====", file=out)
        for r_i, row in enumerate(t.rows):
            cells = clean([c.text for c in row.cells])
            line = " | ".join(cells)
            print(f"  [{r_i}] {line[:250]}", file=out)
        ti += 1

with open(r"C:\Users\pasha\Desktop\program\docx-all-tables.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print(f"таблиц выгружено: {ti}")
