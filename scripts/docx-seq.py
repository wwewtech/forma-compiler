"""Все подписи Таблица N по порядку + все таблицы по порядку."""
import io
from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph

PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)
out = io.StringIO()

captions = []
table_ids = []
seq = []
for child in doc.element.body.iterchildren():
    tag = child.tag.split('}')[-1]
    if tag == 'p':
        t = Paragraph(child, doc).text.strip()
        if t.startswith('Таблица'):
            seq.append(('cap', t))
    elif tag == 'tbl':
        seq.append(('tbl', len(table_ids)))
        table_ids.append(len(table_ids))

print("ПОСЛЕДОВАТЕЛЬНОСТЬ (подписи и таблицы в порядке документа):", file=out)
for kind, val in seq:
    if kind == 'cap':
        print(f"  CAPTION: {val}", file=out)
    else:
        print(f"  TABLE #{val}", file=out)

with open(r"C:\Users\pasha\Desktop\program\docx-seq.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
