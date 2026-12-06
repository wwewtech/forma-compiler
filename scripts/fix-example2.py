"""Замена текста Примера 2 в 5.3: «a + b» -> «5 + flag» с SEM-04 и SEM-06."""
import io
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
doc = Document(PATH)
log = io.StringIO()

OLD_FRAG = 'В выражении «a + b» складываются операнды типов int и bool'
NEW_TEXT = (
    'В выражении «5 + flag» складываются операнды типов int и bool, для которых '
    'отсутствует допустимая строка в таблице двуместных операций TOP, а в условие '
    '«if a then ...» передаётся переменная типа int вместо bool. Семантический '
    'анализатор при проверке checkop и eqbool фиксирует ошибки SEM-04 и SEM-06 '
    'с указанием строки и столбца (рис. 5.8).'
)

target = None
for i, p in enumerate(doc.paragraphs):
    if OLD_FRAG in p.text:
        target = i
        break

if target is None:
    log.write("ПРИМЕР 2 НЕ НАЙДЕН\n")
else:
    p = doc.paragraphs[target]
    log.write(f"Найден Пример 2: параграф {target}\n")
    log.write(f"Старый текст: {p.text[:150]!r}\n")
    log.write(f"Прогонов (runs): {len(p.runs)}\n")

    # Сохраняем форматирование первого прогона
    if p.runs:
        proto_rPr = p.runs[0]._r.rPr
        # Удаляем все прогоны
        for r in list(p.runs):
            r._element.getparent().remove(r._element)
        # Добавляем новый прогон с тем же форматированием
        new_run = p.add_run(NEW_TEXT)
        if proto_rPr is not None:
            import copy
            new_run._r.insert(0, copy.deepcopy(proto_rPr))
        log.write(f"Новый текст: {NEW_TEXT[:150]!r}\n")
    else:
        log.write("У параграфа нет прогонов — добавляю текстом\n")
        p.add_run(NEW_TEXT)

doc.save(PATH)
log.write("Сохранено\n")

with open(r"C:\Users\pasha\Desktop\program\step2-log.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
print("ok")
