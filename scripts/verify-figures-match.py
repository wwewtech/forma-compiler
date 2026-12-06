"""Проверка: картинки в docx совпадают с новыми PNG из shots/figures."""
import io, hashlib, os, re, zipfile
from docx import Document
from docx.oxml.ns import qn

DOCX = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
FIGDIR = r"C:\Users\pasha\Desktop\program\shots\figures"
out = io.StringIO()

MAPPING = {
    13: 'fig_5_1_main.png', 14: 'fig_5_2_lexer.png', 15: 'fig_5_3_syntax.png',
    16: 'fig_5_4b_semantic_stack.png', 17: 'fig_5_5_poliz.png', 18: 'fig_5_6_interpreter.png',
    19: 'fig_5_7_valid.png', 20: 'fig_5_8_type_mismatch.png', 21: 'fig_5_9_comment_error.png',
    22: 'fig_5_10_redeclare.png', 23: 'fig_5_11_syntax_error.png',
}

doc = Document(DOCX)
ok = 0
print(f"{'таблица':8s} {'файл':32s} {'совпадение':10s}", file=out)
print("-" * 54, file=out)
for tidx, fname in MAPPING.items():
    cell = doc.tables[tidx].rows[0].cells[0]
    blip = cell._element.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/main}blip')[0]
    rid = blip.get(qn('r:embed'))
    blob = doc.part.related_parts[rid].blob
    h_embed = hashlib.sha256(blob).hexdigest()
    h_file = hashlib.sha256(open(os.path.join(FIGDIR, fname), 'rb').read()).hexdigest()
    match = h_embed == h_file
    if match: ok += 1
    print(f"#{tidx:<7d} {fname:32s} {'ДА' if match else 'НЕТ':10s}", file=out)

print(f"\nсовпадает: {ok} из 11", file=out)

with open(r"C:\Users\pasha\Desktop\program\figures-match.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
