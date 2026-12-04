"""Замена 11 рамок-заглушек в ready.docx на скриншоты.

Структура каждой заглушки — таблица 1x1 шириной 16.5 см с двумя абзацами:
  p[0] = '[ Место для вставки скриншота: Рис. 5.X ]'  (жирный, по центру)
  p[1] = описание кадра (обычный, по центру)

Заменяем p[0] на картинку, оставляя p[1] как подпись внутри рамки.
Подпись «Рис. 5.X – ...» идёт отдельным абзацем уже ПОСЛЕ таблицы — её не трогаем.
"""
import io
import os
from docx import Document
from docx.shared import Cm, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

SRC = r"C:\Users\pasha\Desktop\program\ready.docx"
DST = r"C:\Users\pasha\Desktop\program\ready_filled.docx"
FIGDIR = r"C:\Users\pasha\Desktop\program\shots\figures"

# Таблица #13 -> fig_5_1, #14 -> fig_5_2, ... #23 -> fig_5_11
MAPPING = {
    13: 'fig_5_1_main.png',
    14: 'fig_5_2_lexer.png',
    15: 'fig_5_3_syntax.png',
    16: 'fig_5_4_semantic.png',
    17: 'fig_5_5_poliz.png',
    18: 'fig_5_6_interpreter.png',
    19: 'fig_5_7_valid.png',
    20: 'fig_5_8_type_mismatch.png',
    21: 'fig_5_9_comment_error.png',
    22: 'fig_5_10_redeclare.png',
    23: 'fig_5_11_syntax_error.png',
}

log = io.StringIO()

def logline(s):
    print(s)
    print(s, file=log)

doc = Document(SRC)
logline(f"Открыт: {SRC}")
logline(f"Таблиц всего: {len(doc.tables)}")

# Рабочая ширина текста 16.5 см, но внутри ячейки есть отступы.
# Ставим картинку на 16.0 см, чтобы гарантированно влезла без выхода за рамку.
IMG_WIDTH = Cm(16.0)

for tidx, fname in MAPPING.items():
    if tidx >= len(doc.tables):
        logline(f"ОШИБКА: таблицы #{tidx} нет")
        continue
    table = doc.tables[tidx]
    cell = table.rows[0].cells[0]
    fpath = os.path.join(FIGDIR, fname)
    if not os.path.exists(fpath):
        logline(f"ОШИБКА: файла нет — {fpath}")
        continue

    paras = cell.paragraphs
    placeholder = paras[0]
    old_text = placeholder.text.strip()
    if not old_text.startswith('[ Место для вставки скриншота'):
        logline(f"ВНИМАНИЕ #{tidx}: первый абзац не заглушка: {old_text[:60]!r}")
        continue

    # Удаляем все runs в первом абзаце (это и есть текст-заглушка)
    for r in list(placeholder.runs):
        r._element.getparent().remove(r._element)

    # Вставляем картинку в первый абзац
    run = placeholder.add_run()
    run.add_picture(fpath, width=IMG_WIDTH)
    placeholder.alignment = WD_ALIGN_PARAGRAPH.CENTER
    # Убираем отступы абзаца, чтобы картинка прилегала к рамке
    pf = placeholder.paragraph_format
    pf.space_before = Cm(0)
    pf.space_after = Cm(0)

    # Проверяем, что подпись внутри рамки осталась
    caption = paras[1].text.strip()[:60] if len(paras) > 1 else '(нет)'
    logline(f"#{tidx}: {old_text[:45]!r} -> {fname} ({IMG_WIDTH.cm:.1f} см) | подпись: {caption!r}")

doc.save(DST)
logline(f"\nСохранено: {DST}")
logline(f"Размер: {os.path.getsize(DST)/1024/1024:.2f} МБ")

with open(r"C:\Users\pasha\Desktop\program\fill-log.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
