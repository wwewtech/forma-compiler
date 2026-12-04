"""Заполнение ready2.docx скриншотами — с двумя правками по замечаниям.

Отличия от первой версии:
1. Рис. 5.4 получает fig_5_4b (подвкладка «Стек типов»), а не fig_5_4_semantic
   (там открыта подвкладка «Символы», а подпись требует динамику стека).
2. У таблицы-обёртки убираются пунктирные границы (w:tblBorders -> none).

В ready2.docx заглушка содержит ОДИН абзац (дублирующая курсивная подпись
уже удалена в генераторе), поэтому заменяем этот абзац картинкой целиком.

Подпись «Рис. 5.X – ...» идёт отдельным абзацем ПОСЛЕ таблицы — её не трогаем.
"""
import io
import os
from docx import Document
from docx.shared import Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

SRC = r"C:\Users\pasha\Desktop\program\ready2.docx"
DST = r"C:\Users\pasha\Desktop\program\ready2_filled.docx"
FIGDIR = r"C:\Users\pasha\Desktop\program\shots\figures"

# Таблица -> файл. Рис. 5.4 = fig_5_4b (Стек типов), по замечанию.
MAPPING = {
    13: 'fig_5_1_main.png',
    14: 'fig_5_2_lexer.png',
    15: 'fig_5_3_syntax.png',
    16: 'fig_5_4b_semantic_stack.png',   # <- было fig_5_4_semantic.png
    17: 'fig_5_5_poliz.png',
    18: 'fig_5_6_interpreter.png',
    19: 'fig_5_7_valid.png',
    20: 'fig_5_8_type_mismatch.png',
    21: 'fig_5_9_comment_error.png',
    22: 'fig_5_10_redeclare.png',
    23: 'fig_5_11_syntax_error.png',
}

IMG_WIDTH = Cm(16.0)

log = io.StringIO()
def logline(s):
    print(s)
    print(s, file=log)

doc = Document(SRC)
logline(f"Открыт: {SRC}")
logline(f"Таблиц: {len(doc.tables)}, картинок было: {len(doc.inline_shapes)}")

def remove_table_borders(table):
    """Убирает пунктирные границы таблицы-обёртки."""
    tblPr = table._tbl.find(qn('w:tblPr'))
    if tblPr is None:
        tblPr = OxmlElement('w:tblPr')
        table._tbl.insert(0, tblPr)
    # Удаляем старые границы
    for old in tblPr.findall(qn('w:tblBorders')):
        tblPr.remove(old)
    borders = OxmlElement('w:tblBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        el = OxmlElement(f'w:{edge}')
        el.set(qn('w:val'), 'none')
        el.set(qn('w:sz'), '0')
        el.set(qn('w:space'), '0')
        borders.append(el)
    tblPr.append(borders)
    # И на уровне ячейки — на случай, если Word возьмёт оттуда
    for cell in table._cells:
        tcPr = cell._tc.find(qn('w:tcPr'))
        if tcPr is None:
            tcPr = OxmlElement('w:tcPr')
            cell._tc.insert(0, tcPr)
        for old in tcPr.findall(qn('w:tcBorders')):
            tcPr.remove(old)
        tcb = OxmlElement('w:tcBorders')
        for edge in ('top', 'left', 'bottom', 'right'):
            el = OxmlElement(f'w:{edge}')
            el.set(qn('w:val'), 'none')
            el.set(qn('w:sz'), '0')
            tcb.append(el)
        tcPr.append(tcb)

for tidx, fname in MAPPING.items():
    if tidx >= len(doc.tables):
        logline(f"ОШИБКА: таблицы #{tidx} нет")
        continue
    table = doc.tables[tidx]
    cell = table.rows[0].cells[0]
    fpath = os.path.join(FIGDIR, fname)
    if not os.path.exists(fpath):
        logline(f"ОШИБКА: нет файла {fpath}")
        continue

    paras = cell.paragraphs
    placeholder = paras[0]
    old = placeholder.text.strip()
    if not old.startswith('[ Место для вставки скриншота'):
        logline(f"ВНИМАНИЕ #{tidx}: не заглушка: {old[:50]!r}")
        continue

    # Убираем текст заглушки
    for r in list(placeholder.runs):
        r._element.getparent().remove(r._element)

    # Вставляем картинку
    run = placeholder.add_run()
    run.add_picture(fpath, width=IMG_WIDTH)
    placeholder.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pf = placeholder.paragraph_format
    pf.space_before = Cm(0)
    pf.space_after = Cm(0)

    # Убираем пунктирную рамку
    remove_table_borders(table)

    logline(f"#{tidx}: {fname} ({IMG_WIDTH.cm:.1f} см), рамка убрана")

doc.save(DST)
logline(f"\nСохранено: {DST}")
logline(f"Размер: {os.path.getsize(DST)/1024/1024:.2f} МБ")

with open(r"C:\Users\pasha\Desktop\program\r2-fill-log.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
