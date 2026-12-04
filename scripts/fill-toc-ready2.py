"""Запись номеров страниц в TOC — точный паттерн без захвата лишнего.

Структура записи:
  <w:r><w:rPr><w:rStyle w:val="Style10"/></w:rPr><w:t>Введение</w:t><w:tab/></w:r>
  <w:r><w:fldChar fldCharType="end"/></w:r>

Номер вставляется отдельным прогоном МЕЖДУ ними.
Паттерн ищет прогон, внутри которого есть и <w:t>, и <w:tab/>, без
пересечения границ прогонов (предыдущая версия использовала [^<]*, который
перескакивал через теги).
"""
import io
import re
import json
from docx import Document
from lxml import etree
from docx.oxml import OxmlElement

SRC = r"C:\Users\pasha\Desktop\program\r2-out\ready2_filled.docx"
DST = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
PAGES_JSON = r"C:\Users\pasha\Desktop\program\r2-pages.json"
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'

with open(PAGES_JSON, encoding='utf-8') as f:
    PAGES = json.load(f)

doc = Document(SRC)
log = io.StringIO()

def norm(s):
    return re.sub(r'\s+', ' ', s).strip().lower()

xml = doc.element.body.xml
sdt_s = xml.find('<w:sdt>')
sdt_e = xml.find('</w:sdt>', sdt_s)
sdt = xml[sdt_s:sdt_e]
paras = re.findall(r'<w:p [^>]*>.*?</w:p>|<w:p>.*?</w:p>', sdt, re.S)
log.write(f"параграфов TOC: {len(paras)}\n\n")

# Точный паттерн: прогон, содержащий <w:t>...</w:t> и <w:tab/>, без вложенных прогонов
RUN_PATTERN = re.compile(
    r'<w:r>(?:(?!</w:r>).)*?<w:t[^>]*>[^<]*</w:t>(?:(?!</w:r>).)*?<w:tab/>(?:(?!</w:r>).)*?</w:r>',
    re.S)

filled = 0
new_sdt = sdt
for para in paras:
    texts = re.findall(r'<w:t[^>]*>([^<]*)</w:t>', para)
    title = ''.join(texts).strip()
    if not title:
        continue
    page = None
    for h, pg in PAGES.items():
        if norm(h) == norm(title) or norm(h).startswith(norm(title)) or norm(title).startswith(norm(h)):
            page = pg
            break
    if page is None:
        log.write(f"  ПРОПУСК (нет страницы): {title[:50]!r}\n")
        continue

    m = RUN_PATTERN.search(para)
    if not m:
        log.write(f"  ПРОПУСК (нет прогона с tab): {title[:50]!r}\n")
        continue

    run_xml = m.group(0)
    # Проверка: прогон не должен содержать вложенных <w:r>
    if run_xml.count('<w:r>') != 1:
        log.write(f"  ПРОПУСК (сложный прогон): {title[:50]!r}\n")
        continue

    new_run = f'<w:r><w:t>{page}</w:t></w:r>'
    new_para = para.replace(run_xml, run_xml + new_run, 1)

    # Проверка баланса перед применением
    if new_para.count('<w:r>') != new_para.count('</w:r>'):
        log.write(f"  ОШИБКА БАЛАНСА: {title[:40]!r}\n")
        continue

    new_sdt = new_sdt.replace(para, new_para, 1)
    filled += 1
    log.write(f"  {title[:52]:52s} -> {page}\n")

log.write(f"\nзаполнено: {filled} из {len(paras)}\n")

full_xml = xml[:sdt_s] + new_sdt + xml[sdt_e:]

# Проверяем парсимость ДО применения
try:
    test = etree.fromstring(full_xml.encode('utf-8'))
    log.write("XML валиден\n")
except etree.XMLSyntaxError as e:
    log.write(f"XML НЕВАЛИДЕН: {e}\n")
    raise

new_body = etree.fromstring(full_xml.encode('utf-8'))
doc.element.body.getparent().replace(doc.element.body, new_body)

settings = doc.settings.element
for el in settings.findall(W + 'updateFields'):
    settings.remove(el)
uf = OxmlElement('w:updateFields')
uf.set(W + 'val', 'true')
settings.insert(0, uf)

doc.save(DST)
log.write(f"Сохранено: {DST}\n")

with open(r"C:\Users\pasha\Desktop\program\r2-toc-log2.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
print("ok")
