"""Есть ли в документе оглавление (TOC field) и какие поля."""
import io
from docx import Document
import re

PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)
out = io.StringIO()

xml = doc.element.body.xml
# Ищем поля
flds = re.findall(r'<w:instrText[^>]*>([^<]*)</w:instrText>', xml)
print(f"Найдено instrText полей: {len(flds)}", file=out)
for f in flds:
    print(f"  {f.strip()[:120]!r}", file=out)

print(f"\nесть TOC: {'TOC' in xml}", file=out)
print(f"есть updateFields в settings: {'updateFields' in doc.settings.element.xml}", file=out)

# Проверяем секции и размеры страницы
for i, s in enumerate(doc.sections):
    print(f"\nСекция {i}: ширина {s.page_width/360000:.1f} см, высота {s.page_height/360000:.1f} см", file=out)
    print(f"  поля: лево {s.left_margin/360000:.1f}, право {s.right_margin/360000:.1f} см", file=out)
    print(f"  рабочая ширина: {(s.page_width - s.left_margin - s.right_margin)/360000:.2f} см", file=out)

with open(r"C:\Users\pasha\Desktop\program\docx-toc.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
