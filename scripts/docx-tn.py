"""Поиск и разбор Таблицы 3.3 (TN) в ready.docx."""
import io, sys
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)

out = io.StringIO()

def dump_table(idx, table):
    print(f"\n--- ТАБЛИЦА #{idx} ({len(table.rows)}x{len(table.columns)}) ---", file=out)
    for r_i, row in enumerate(table.rows):
        cells = [c.text.strip().replace("\n", " ") for c in row.cells]
        # Убираем дубли от объединённых ячеек
        dedup = []
        for c in cells:
            if not dedup or dedup[-1] != c:
                dedup.append(c)
        print(f"  [{r_i}] {dedup}", file=out)

# Находим подпись «Таблица 3.3» и берём следующую за ней таблицу
paras = doc.paragraphs
caption_idx = None
for i, p in enumerate(paras):
    t = p.text.strip()
    if t.startswith("Таблица 3.3"):
        caption_idx = i
        print(f"НАЙДЕНА ПОДПИСЬ на параграфе {i}: {t}", file=out)
        break

if caption_idx is None:
    print("Подпись «Таблица 3.3» не найдена. Все подписи:", file=out)
    for p in paras:
        t = p.text.strip()
        if t.startswith("Таблица"):
            print(f"  {t[:100]}", file=out)
else:
    # Считаем, какая по счёту таблица идёт после этой подписи
    # python-docx не даёт прямой привязки, поэтому ищем таблицу по порядку
    body = doc.element.body
    seen_tables = 0
    passed_caption = False
    for child in body.iterchildren():
        if child.tag.endswith('}p'):
            text = ''.join(child.itertext())
            if 'Таблица 3.3' in text:
                passed_caption = True
        elif child.tag.endswith('}tbl'):
            if passed_caption:
                dump_table(seen_tables, doc.tables[seen_tables])
                break
            seen_tables += 1

# Дополнительно: показать все таблицы, где есть 0x (машинный код)
print("\n\n=== ТАБЛИЦЫ, СОДЕРЖАЩИЕ 0x (машинный код) ===", file=out)
for i, t in enumerate(doc.tables):
    text = " ".join(c.text for row in t.rows for c in row.cells)
    if "0x" in text:
        print(f"\n>>> ТАБЛИЦА #{i} ({len(t.rows)}x{len(t.columns)})", file=out)
        for r_i, row in enumerate(t.rows):
            cells = [c.text.strip().replace("\n", " ") for c in row.cells]
            dedup = []
            for c in cells:
                if not dedup or dedup[-1] != c:
                    dedup.append(c)
            print(f"  [{r_i}] {dedup}", file=out)

with open(r"C:\Users\pasha\Desktop\program\docx-tn.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("готово")
