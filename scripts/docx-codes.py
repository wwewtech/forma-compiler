"""Что документ говорит о кодах SEM-03, SEM-04, SYN-09, SYN-15, LEX-01, SEM-01."""
import io, re
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)
out = io.StringIO()

CODES = ['SEM-03', 'SEM-04', 'SEM-06', 'SYN-09', 'SYN-15', 'LEX-01', 'SEM-01']
texts = [p.text for p in doc.paragraphs]
# добавляем текст таблиц
for t in doc.tables:
    for row in t.rows:
        for c in row.cells:
            texts.append(c.text)

for code in CODES:
    hits = [t.strip() for t in texts if code in t]
    print(f"\n=== {code}: {len(hits)} упоминаний ===", file=out)
    for h in hits[:4]:
        print(f"  {h[:230]}", file=out)

with open(r"C:\Users\pasha\Desktop\program\docx-codes.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
