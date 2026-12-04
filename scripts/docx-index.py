"""Определяем содержимое каждой таблицы по заголовку первой строки."""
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

for i, t in enumerate(doc.tables):
    first = clean([c.text for c in t.rows[0].cells])
    print(f"#{i:2d} ({len(t.rows):3d}x{len(t.columns)})  {' | '.join(first)[:150]}", file=out)

with open(r"C:\Users\pasha\Desktop\program\docx-table-index.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
