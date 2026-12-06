"""Поиск Примера 2 и проверка реального кода."""
import io
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
doc = Document(PATH)
out = io.StringIO()

# Пример 2
for i, p in enumerate(doc.paragraphs):
    t = p.text
    if 'a + b' in t or '5 + flag' in t:
        print(f"[{i}] {t[:200]!r}", file=out)

# Настройки абзаца листинга — для сохранения форматирования
print("\n=== ФОРМАТ ЛИСТИНГА ===", file=out)
p = doc.paragraphs[582]
r = p.runs[0]
print(f"  шрифт: {r.font.name}, размер: {r.font.size.pt if r.font.size else None}", file=out)
print(f"  параграф: style={p.style.name}", file=out)
pf = p.paragraph_format
print(f"  отступ слева: {pf.left_indent}", file=out)
print(f"  первая строка: {pf.first_line_indent}", file=out)
print(f"  межстрочный: {pf.line_spacing}, правило: {pf.line_spacing_rule}", file=out)
print(f"  space_before: {pf.space_before}, space_after: {pf.space_after}", file=out)
print(f"  выравнивание: {p.alignment}", file=out)

with open(r"C:\Users\pasha\Desktop\program\inv-example2.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
