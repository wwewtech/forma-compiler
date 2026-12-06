"""Подстановка переснятых скриншотов в ready2_final.docx.

Документ уже содержит картинки в word/media/. Заменяем байты этих файлов
на новые PNG из shots/figures/, не пересобирая документ.

Соответствие таблиц и файлов:
  #13 fig_5_1_main.png            #18 fig_5_6_interpreter.png
  #14 fig_5_2_lexer.png           #19 fig_5_7_valid.png
  #15 fig_5_3_syntax.png          #20 fig_5_8_type_mismatch.png
  #16 fig_5_4b_semantic_stack.png #21 fig_5_9_comment_error.png
  #17 fig_5_5_poliz.png           #22 fig_5_10_redeclare.png
                                  #23 fig_5_11_syntax_error.png
"""
import io
import os
import re
import shutil
import zipfile
from docx import Document
from docx.oxml.ns import qn

DOCX = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
FIGDIR = r"C:\Users\pasha\Desktop\program\shots\figures"
TMP = DOCX + ".tmp"
log = io.StringIO()

MAPPING = {
    13: 'fig_5_1_main.png',
    14: 'fig_5_2_lexer.png',
    15: 'fig_5_3_syntax.png',
    16: 'fig_5_4b_semantic_stack.png',
    17: 'fig_5_5_poliz.png',
    18: 'fig_5_6_interpreter.png',
    19: 'fig_5_7_valid.png',
    20: 'fig_5_8_type_mismatch.png',
    21: 'fig_5_9_comment_error.png',
    22: 'fig_5_10_redeclare.png',
    23: 'fig_5_11_syntax_error.png',
}

# ── Шаг 1: находим rId каждой картинки в нужной таблице ──
doc = Document(DOCX)
rid_to_file = {}

for tidx, fname in MAPPING.items():
    table = doc.tables[tidx]
    cell = table.rows[0].cells[0]
    blips = cell._element.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/main}blip')
    if not blips:
        log.write(f"#{tidx}: картинки нет\n")
        continue
    rid = blips[0].get(qn('r:embed'))
    rid_to_file[rid] = fname
    log.write(f"#{tidx}: {rid} -> {fname}\n")

# ── Шаг 2: rId -> media внутри zip ──
with zipfile.ZipFile(DOCX) as z:
    rels = z.read('word/_rels/document.xml.rels').decode('utf-8')

rid_media = {}
for m in re.finditer(r'Id="(rId\d+)"[^>]*Target="media/([^"]+)"', rels):
    rid_media[m.group(1)] = m.group(2)

log.write(f"\nкартинок для замены: {len(rid_to_file)}\n")
replace_map = {}
for rid, fname in rid_to_file.items():
    media = rid_media.get(rid)
    if not media:
        log.write(f"  {rid}: media не найден\n")
        continue
    path = os.path.join(FIGDIR, fname)
    if not os.path.exists(path):
        log.write(f"  {fname}: файла нет\n")
        continue
    replace_map[f'word/media/{media}'] = path
    log.write(f"  word/media/{media} <- {fname} ({os.path.getsize(path)} байт)\n")

# ── Шаг 3: заменяем байты ──
with zipfile.ZipFile(DOCX, 'r') as zin:
    items = zin.infolist()
    with zipfile.ZipFile(TMP, 'w', zipfile.ZIP_DEFLATED) as zout:
        for item in items:
            data = zin.read(item.filename)
            if item.filename in replace_map:
                new_data = open(replace_map[item.filename], 'rb').read()
                log.write(f"  {item.filename}: {len(data)} -> {len(new_data)} байт\n")
                data = new_data
            zout.writestr(item, data)

shutil.move(TMP, DOCX)
log.write(f"\nСохранено: {DOCX} ({os.path.getsize(DOCX)/1024/1024:.2f} МБ)\n")

with open(r"C:\Users\pasha\Desktop\program\recapture-log.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
print(log.getvalue())
