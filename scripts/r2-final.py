"""Финальная проверка ready2_final.docx."""
import io, os, re, hashlib
from docx import Document
from docx.oxml.ns import qn

PATH = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
doc = Document(PATH)
out = io.StringIO()

print(f"Размер: {os.path.getsize(PATH)/1024/1024:.2f} МБ", file=out)
print(f"Таблиц: {len(doc.tables)}, картинок: {len(doc.inline_shapes)}", file=out)

# 1. Картинки + границы
ok = 0
print("\n=== 11 РАМОК ===", file=out)
for idx in range(13, 24):
    t = doc.tables[idx]
    cell = t.rows[0].cells[0]
    pics = cell._element.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/main}blip')
    ph = cell.paragraphs[0].text.strip().startswith('[ Место')
    tblPr = t._tbl.find(qn('w:tblPr'))
    tb = tblPr.find(qn('w:tblBorders')) if tblPr is not None else None
    vals = {ch.tag.split('}')[-1]: ch.get(qn('w:val')) for ch in tb} if tb is not None else {}
    no_b = all(v == 'none' for v in vals.values()) if vals else False
    if pics and not ph and no_b: ok += 1
    print(f"  #{idx}: pic={len(pics)} заглушка={ph} рамка_убрана={no_b}", file=out)
print(f"корректно: {ok}/11", file=out)

# 2. Рис. 5.4 = fig_5_4b?
cell16 = doc.tables[16].rows[0].cells[0]
blip = cell16._element.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/main}blip')[0]
rid = blip.get(qn('r:embed'))
blob = doc.part.related_parts[rid].blob
h = hashlib.sha256(blob).hexdigest()
import glob
match = None
for f in glob.glob(r"C:\Users\pasha\Desktop\program\shots\figures\fig_5_4*.png"):
    if hashlib.sha256(open(f,'rb').read()).hexdigest() == h:
        match = os.path.basename(f)
print(f"\nРис. 5.4 = {match}", file=out)

# 3. TOC
xml = doc.element.body.xml
s = xml.find('<w:sdt>'); e = xml.find('</w:sdt>', s)
paras = re.findall(r'<w:p [^>]*>.*?</w:p>|<w:p>.*?</w:p>', xml[s:e+9], re.S)
print(f"\n=== ОГЛАВЛЕНИЕ ({len(paras)} записей) ===", file=out)
good = 0
for p in paras:
    texts = re.findall(r'<w:t[^>]*>([^<]*)</w:t>', p)
    full = ''.join(texts)
    m = re.search(r'(\d+)$', full)
    page = m.group(1) if m else ''
    title = full[:len(full)-len(page)] if page else full
    if title.strip() and page: good += 1
    print(f"  {title[:48]:48s} {page:>4s}", file=out)
print(f"\nс заголовком и номером: {good}/{len(paras)}", file=out)

# 4. Заглушки
all_t = "\n".join(p.text for p in doc.paragraphs)
for t in doc.tables:
    for row in t.rows:
        for c in row.cells:
            all_t += "\n" + c.text
print(f"осталось заглушек: {all_t.count('[ Место для вставки')}", file=out)
print(f"updateFields: {'updateFields' in doc.settings.element.xml}", file=out)

with open(r"C:\Users\pasha\Desktop\program\r2-final.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
