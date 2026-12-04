"""Выгрузка таблиц по точным номерам: TW=#4, TL=#5, TN=#6, TOP=#8, ПОЛИЗ=#10."""
import io
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)
out = io.StringIO()

def clean(cells):
    d = []
    for c in cells:
        c = c.strip().replace("\n", " ")
        if not d or d[-1] != c:
            d.append(c)
    return d

for idx, name in [(4, 'TW (Таблица 3.1)'), (5, 'TL (Таблица 3.2)'), (6, 'TN (Таблица 3.3)'),
                  (8, 'TOP (Таблица 3.5)'), (10, 'ПОЛИЗ (Таблица 3.7)')]:
    t = doc.tables[idx]
    print(f"\n{'='*70}\n{name} — таблица #{idx} ({len(t.rows)}x{len(t.columns)})\n{'='*70}", file=out)
    for r_i, row in enumerate(t.rows):
        cells = clean([c.text for c in row.cells])
        print("  " + " | ".join(cells)[:280], file=out)

with open(r"C:\Users\pasha\Desktop\program\docx-key-tables.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
