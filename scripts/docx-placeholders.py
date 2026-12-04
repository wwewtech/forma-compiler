"""Структура заглушек: какие таблицы, какие абзацы, размеры."""
import io
from docx import Document
from docx.shared import Emu

PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)
out = io.StringIO()

for idx in range(13, 24):
    t = doc.tables[idx]
    cell = t.rows[0].cells[0]
    # Размер ячейки
    w = cell.width
    # Параграфы внутри ячейки
    paras = cell.paragraphs
    print(f"\n=== ТАБЛИЦА #{idx} ({len(t.rows)}x{len(t.columns)}) ===", file=out)
    print(f"  ширина ячейки: {w} EMU = {w/914400:.2f} дюйм = {w/360000:.1f} см" if w else "  ширина: не задана", file=out)
    print(f"  параграфов в ячейке: {len(paras)}", file=out)
    for i, p in enumerate(paras):
        txt = p.text.strip()
        print(f"    p[{i}]: {txt[:120]!r}", file=out)
        print(f"         runs={len(p.runs)}, style={p.style.name}, align={p.alignment}", file=out)
        if p.runs:
            r = p.runs[0]
            print(f"         font={r.font.name}, size={r.font.size}, bold={r.font.bold}", file=out)

with open(r"C:\Users\pasha\Desktop\program\docx-placeholders.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
