"""Итоговая проверка ready_final.docx."""
import io, re, os
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready_final.docx"
doc = Document(PATH)
out = io.StringIO()

print(f"Размер: {os.path.getsize(PATH)/1024/1024:.2f} МБ", file=out)
print(f"Таблиц: {len(doc.tables)}, inline-фигур: {len(doc.inline_shapes)}", file=out)

# Картинки
ok_pic = 0
for idx in range(13, 24):
    cell = doc.tables[idx].rows[0].cells[0]
    pics = cell._element.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/main}blip')
    ph = cell.paragraphs[0].text.strip().startswith('[ Место')
    if pics and not ph:
        ok_pic += 1
print(f"\nрамок с картинками: {ok_pic}/11", file=out)

# TOC
xml = doc.element.body.xml
s = xml.find('<w:sdt>')
e = xml.find('</w:sdt>', s)
paras = re.findall(r'<w:p [^>]*>.*?</w:p>|<w:p>.*?</w:p>', xml[s:e+9], re.S)
print(f"\n{'заголовок':52s} {'стр':>4s}", file=out)
print("-" * 60, file=out)
good = 0
for p in paras:
    texts = re.findall(r'<w:t[^>]*>([^<]*)</w:t>', p)
    full = ''.join(texts)
    m = re.search(r'(\d+)$', full)
    page = m.group(1) if m else ''
    title = full[:len(full)-len(page)] if page else full
    if title.strip() and page:
        good += 1
    print(f"{title[:52]:52s} {page:>4s}", file=out)
print(f"\nс заголовком и номером: {good}/{len(paras)}", file=out)

all_text = "\n".join(p.text for p in doc.paragraphs)
for t in doc.tables:
    for row in t.rows:
        for c in row.cells:
            all_text += "\n" + c.text
print(f"осталось заглушек: {all_text.count('[ Место для вставки')}", file=out)
print(f"updateFields: {'updateFields' in doc.settings.element.xml}", file=out)

with open(r"C:\Users\pasha\Desktop\program\final-verify.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
