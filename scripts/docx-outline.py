"""Извлечение структуры ready.docx: разделы, таблицы, подписи, рисунки."""
import sys
from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph
from docx.oxml.ns import qn

PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)

print(f"Всего параграфов: {len(doc.paragraphs)}")
print(f"Всего таблиц: {len(doc.tables)}")
print(f"Всего inline-фигур: {len(doc.inline_shapes)}")
print()

# Собираем оглавление: заголовки
print("=" * 70)
print("ЗАГОЛОВКИ")
print("=" * 70)
for p in doc.paragraphs:
    t = p.text.strip()
    if not t:
        continue
    style = p.style.name if p.style else ""
    if style.startswith("Heading") or style.startswith("Заголовок") or style in ("Title",):
        print(f"[{style}] {t[:100]}")

print()
print("=" * 70)
print("ПОДПИСИ К ТАБЛИЦАМ И РИСУНКАМ")
print("=" * 70)
for p in doc.paragraphs:
    t = p.text.strip()
    if t.lower().startswith(("таблица", "табл.", "рисунок", "рис.")):
        print(f"  {t[:110]}")
