"""Явно ставим границы none в ФИНАЛЬНОМ файле (после LibreOffice)."""
import io, os
from docx import Document
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

SRC = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
doc = Document(SRC)
out = io.StringIO()

def set_no_borders(table):
    tblPr = table._tbl.find(qn('w:tblPr'))
    if tblPr is None:
        tblPr = OxmlElement('w:tblPr')
        table._tbl.insert(0, tblPr)
    for old in tblPr.findall(qn('w:tblBorders')):
        tblPr.remove(old)
    borders = OxmlElement('w:tblBorders')
    for edge in ('top','left','bottom','right','insideH','insideV'):
        el = OxmlElement(f'w:{edge}')
        el.set(qn('w:val'), 'none')
        el.set(qn('w:sz'), '0')
        el.set(qn('w:space'), '0')
        borders.append(el)
    tblPr.append(borders)
    # Ячейки
    for cell in table._cells:
        tcPr = cell._tc.find(qn('w:tcPr'))
        if tcPr is None:
            tcPr = OxmlElement('w:tcPr')
            cell._tc.insert(0, tcPr)
        for old in tcPr.findall(qn('w:tcBorders')):
            tcPr.remove(old)
        tcb = OxmlElement('w:tcBorders')
        for edge in ('top','left','bottom','right'):
            el = OxmlElement(f'w:{edge}')
            el.set(qn('w:val'), 'none')
            el.set(qn('w:sz'), '0')
            el.set(qn('w:space'), '0')
            tcb.append(el)
        tcPr.append(tcb)

cnt = 0
for idx in range(13, 24):
    set_no_borders(doc.tables[idx])
    cnt += 1
    t = doc.tables[idx]
    tb = t._tbl.find(qn('w:tblPr')).find(qn('w:tblBorders'))
    vals = {ch.tag.split('}')[-1]: ch.get(qn('w:val')) for ch in tb}
    print(f"#{idx}: {vals}", file=out)

doc.save(SRC)
print(f"обработано таблиц: {cnt}", file=out)
print(f"размер: {os.path.getsize(SRC)/1024/1024:.2f} МБ", file=out)

with open(r"C:\Users\pasha\Desktop\program\r2-noborders.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
