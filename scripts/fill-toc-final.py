"""Запись ТОЧНЫХ номеров страниц в TOC из PDF-рендеринга.

Номера получены из PDF, собранного LibreOffice из того же документа —
это реальные страницы, а не оценка. Смещение не нужно: PDF уже
включает титул, рецензию и оглавление.
"""
import io
import re
from docx import Document
from lxml import etree
from docx.oxml import OxmlElement

SRC = r"C:\Users\pasha\Desktop\program\docx-out2\ready_filled.docx"
DST = r"C:\Users\pasha\Desktop\program\ready_final.docx"
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'

# Точные номера страниц из PDF-рендеринга
PAGES = {
    'Введение': 4,
    '1 Постановка задачи': 5,
    '2 Формальная модель задачи': 7,
    '2.1 Расширенные формы Бэкуса–Наура': 7,
    '2.2 Диаграммы Вирта': 8,
    '2.3 Формальные грамматики': 18,
    '2.4 Примеры программ на модельном языке': 20,
    '3 Спецификация основных процедур и функций': 23,
    '3.1 Лексический анализатор': 23,
    '3.2 Диаграмма состояний с действиями': 26,
    '3.3 Синтаксический анализатор': 35,
    '3.4 Семантический анализатор': 40,
    '3.5 Генератор ПОЛИЗ и интерпретатор': 42,
    '4 Разработка алгоритма решения задач': 45,
    '4.1 Укрупнённая схема алгоритма программного средства': 45,
    '4.2 Детальная разработка алгоритмов отдельных подзадач': 46,
    '5 Работа с программным средством': 58,
    '5.1 Описание интерфейса': 58,
    '5.2 Перечень ошибок': 65,
    '5.3 Пример работы компилятора': 68,
    'Заключение': 73,
    'Список использованных источников': 74,
    'Приложение А': 76,
}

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

filled = 0
new_sdt = sdt
for para in paras:
    texts = re.findall(r'<w:t[^>]*>([^<]*)</w:t>', para)
    title = ''.join(texts).strip()
    if not title:
        continue

    # Ищем номер по нормализованному совпадению
    page = None
    for h, pg in PAGES.items():
        if norm(h) == norm(title):
            page = pg
            break
    if page is None:
        # мягкое совпадение по началу
        for h, pg in PAGES.items():
            if norm(h).startswith(norm(title)) or norm(title).startswith(norm(h)):
                page = pg
                break
    if page is None:
        log.write(f"  ПРОПУСК: {title[:50]!r}\n")
        continue

    # Вставляем номер после <w:t>заголовок</w:t><w:tab/> в том же прогоне
    m = re.search(
        r'(<w:r>\s*(?:<w:rPr>.*?</w:rPr>)?\s*<w:t[^>]*>[^<]*</w:t>\s*<w:tab/>\s*</w:r>)',
        para, re.S)
    if not m:
        log.write(f"  ПРОПУСК (нет tab): {title[:50]!r}\n")
        continue

    run_xml = m.group(1)
    new_run = f'<w:r><w:t>{page}</w:t></w:r>'
    new_para = para.replace(run_xml, run_xml + new_run, 1)
    new_sdt = new_sdt.replace(para, new_para, 1)
    filled += 1
    log.write(f"  {title[:52]:52s} -> {page}\n")

log.write(f"\nзаполнено: {filled} из {len(paras)}\n")

new_body = etree.fromstring((xml[:sdt_s] + new_sdt + xml[sdt_e:]).encode('utf-8'))
doc.element.body.getparent().replace(doc.element.body, new_body)

settings = doc.settings.element
for el in settings.findall(W + 'updateFields'):
    settings.remove(el)
uf = OxmlElement('w:updateFields')
uf.set(W + 'val', 'true')
settings.insert(0, uf)

doc.save(DST)
log.write(f"Сохранено: {DST}\n")

with open(r"C:\Users\pasha\Desktop\program\toc-final-log.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
print("ok")
