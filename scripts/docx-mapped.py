"""Извлечение таблиц с привязкой к подписи (подпись идёт ПОСЛЕ таблицы)."""
import io
from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph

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

# Собираем последовательность: ('table', index) и ('para', text)
seq = []
body = doc.element.body
ti = 0
for child in body.iterchildren():
    tag = child.tag.split('}')[-1]
    if tag == 'p':
        seq.append(('para', Paragraph(child, doc).text.strip()))
    elif tag == 'tbl':
        seq.append(('table', ti))
        ti += 1

# Для каждой таблицы ищем ближайшую подпись «Таблица N» в пределах 3 параграфов после
print("ПРИВЯЗКА ТАБЛИЦ К ПОДПИСЯМ (подпись после таблицы)", file=out)
for pos, (kind, val) in enumerate(seq):
    if kind != 'table':
        continue
    caption = None
    for look in range(1, 5):
        if pos + look >= len(seq):
            break
        k, v = seq[pos + look]
        if k == 'para' and v.startswith('Таблица'):
            caption = v
            break
        if k == 'table':
            break
    print(f"  таблица #{val} -> {caption or 'без подписи'}", file=out)

# Выгружаем интересующие таблицы полностью
TARGETS = {}
for pos, (kind, val) in enumerate(seq):
    if kind != 'table':
        continue
    for look in range(1, 5):
        if pos + look >= len(seq):
            break
        k, v = seq[pos + look]
        if k == 'para' and v.startswith('Таблица'):
            TARGETS[val] = v
            break
        if k == 'table':
            break

for idx in sorted(TARGETS):
    cap = TARGETS[idx]
    t = doc.tables[idx]
    print(f"\n\n{'='*70}", file=out)
    print(f"ТАБЛИЦА #{idx} — {cap}", file=out)
    print(f"{'='*70}", file=out)
    for r_i, row in enumerate(t.rows):
        cells = clean([c.text for c in row.cells])
        print("  " + " | ".join(cells)[:300], file=out)

with open(r"C:\Users\pasha\Desktop\program\docx-mapped.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("готово")
