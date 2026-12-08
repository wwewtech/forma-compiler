# Уточнение формулировки 5.1: убрано двойное «а в … части».
#
# После первой правки получилось:
#   «В верхней части … расположена панель управления …, а в правой части —
#    меню …, а в нижней части — строка состояния …»
# Три «а в» подряд читаются плохо. Переписываем абзац целиком, сохраняя
# форматирование и factual content.
import io
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
OUT = r"C:\Users\pasha\Desktop\program\menu-fix-log2.txt"

NEW_TEXT = (
    'Программное средство выполнено в виде настольного приложения '
    '(React + TypeScript + Tauri). Верхнюю часть главного окна занимает '
    'панель управления с кнопками возврата исходного примера, сохранения '
    '(Ctrl+S) и запуска компиляции (Ctrl+Enter), а также меню с командами '
    'для работы с файлами и открытия настроек. В нижней части окна '
    'расположена строка состояния с индикаторами пяти фаз трансляции, '
    'позицией курсора, числом строк и количеством распознанных лексем.'
)

log = io.StringIO()
doc = Document(PATH)

# Ищем абзац по началу
target = None
for i, p in enumerate(doc.paragraphs):
    if p.text.startswith('Программное средство выполнено в виде настольного приложения'):
        target = i
        break

if target is None:
    log.write("Абзац не найден\n")
else:
    p = doc.paragraphs[target]
    log.write(f"Параграф {target}\n")
    log.write(f"До: {p.text}\n\n")

    if p.runs:
        import copy
        proto_rPr = copy.deepcopy(p.runs[0]._r.rPr) if p.runs[0]._r.rPr is not None else None
        for r in list(p.runs):
            r._element.getparent().remove(r._element)
        new_run = p.add_run(NEW_TEXT)
        if proto_rPr is not None:
            new_run._r.insert(0, proto_rPr)
        log.write(f"rPr сохранён: {proto_rPr is not None}\n")
    else:
        p.add_run(NEW_TEXT)

    log.write(f"После: {p.text}\n")

doc.save(PATH)
log.write(f"\nСохранено: {PATH}\n")
with open(OUT, 'w', encoding='utf-8') as f:
    f.write(log.getvalue())
print(log.getvalue())
