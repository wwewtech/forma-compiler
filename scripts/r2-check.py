"""Проверка ready2_filled: границы, картинки, заглушки."""
import io, os
from docx import Document
from docx.oxml.ns import qn

PATH = r"C:\Users\pasha\Desktop\program\ready2_filled.docx"
doc = Document(PATH)
out = io.StringIO()

print(f"Размер: {os.path.getsize(PATH)/1024/1024:.2f} МБ", file=out)
print(f"Таблиц: {len(doc.tables)}, картинок: {len(doc.inline_shapes)}", file=out)

print("\n=== 11 РАМОК ===", file=out)
ok = 0
for idx in range(13, 24):
    t = doc.tables[idx]
    cell = t.rows[0].cells[0]
    pics = cell._element.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/main}blip')
    ph = cell.paragraphs[0].text.strip().startswith('[ Место')
    # Границы таблицы
    tblPr = t._tbl.find(qn('w:tblPr'))
    tb = tblPr.find(qn('w:tblBorders')) if tblPr is not None else None
    border_vals = {}
    if tb is not None:
        for ch in tb:
            border_vals[ch.tag.split('}')[-1]] = ch.get(qn('w:val'))
    no_borders = all(v == 'none' for v in border_vals.values()) if border_vals else False
    # Границы ячейки
    tcPr = cell._tc.find(qn('w:tcPr'))
    tcb = tcPr.find(qn('w:tcBorders')) if tcPr is not None else None
    cell_border_vals = {}
    if tcb is not None:
        for ch in tcb:
            cell_border_vals[ch.tag.split('}')[-1]] = ch.get(qn('w:val'))

    if pics and not ph and no_borders:
        ok += 1
    print(f"  #{idx}: картинок={len(pics)} заглушка={ph} рамка_таблицы={border_vals} ячейка={cell_border_vals}", file=out)

print(f"\nвсё корректно: {ok}/11", file=out)

all_text = "\n".join(p.text for p in doc.paragraphs)
for t in doc.tables:
    for row in t.rows:
        for c in row.cells:
            all_text += "\n" + c.text
print(f"осталось заглушек: {all_text.count('[ Место для вставки')}", file=out)

# Какая картинка в #16 — проверяем по размеру файла (5_4b больше 5_4)
print("\n=== КАРТИНКА РИС. 5.4 (таблица #16) ===", file=out)
cell16 = doc.tables[16].rows[0].cells[0]
inlines = cell16._element.findall('.//' + qn('wp:inline'))
ext = inlines[0].find(qn('wp:extent'))
print(f"  размер: {int(ext.get('cx'))/360000:.2f} x {int(ext.get('cy'))/360000:.2f} см", file=out)

with open(r"C:\Users\pasha\Desktop\program\r2-check.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
