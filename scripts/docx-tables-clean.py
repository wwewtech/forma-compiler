"""Корректный дамп: подписи через p.text, таблицы по порядку."""
import io
from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph
from docx.oxml.ns import qn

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

body = doc.element.body
ti = 0
last_caption = None
for child in body.iterchildren():
    tag = child.tag.split('}')[-1]
    if tag == 'p':
        p = Paragraph(child, doc)
        text = p.text.strip()
        if text.startswith(('Таблица', 'Рис.')):
            last_caption = text
            print(f"\n[caption] {text}", file=out)
    elif tag == 'tbl':
        t = Table(child, doc)
        print(f"\n===== ТАБЛИЦА #{ti} ({len(t.rows)}x{len(t.columns)}) =====", file=out)
        for r_i, row in enumerate(t.rows):
            cells = clean([c.text for c in row.cells])
            print(f"  [{r_i}] " + " | ".join(cells)[:200], file=out)
        ti += 1

with open(r"C:\Users\pasha\Desktop\program\docx-tables-clean.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print(f"таблиц: {ti}")
