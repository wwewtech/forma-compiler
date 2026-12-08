# Правка текста 5.1: убрано несуществующее меню.
#
# Проверено по src/components/AppHeader.tsx (L118-180):
#   - в шапке слева: кнопки возврата исходного примера,
#     сохранения (Ctrl+S) и запуска (Ctrl+Enter);
#   - кнопка выпадающего меню с 7 пунктами: Новая программа,
#     Открыть файл, Сохранить в файл, Отчёт о компиляции, Сохранить,
#     Вернуть исходный пример, Настройки;
#   - кнопки управления окном: Свернуть, Развернуть, Закрыть;
#   - индикатор несохранённых изменений (точка);
#   - логотип и заголовок.
#
# Строки меню Файл/Правка/Вид/Справка в интерфейсе нет.
import io
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
OUT = r"C:\Users\pasha\Desktop\program\menu-fix-log.txt"

OLD_FRAGMENT = 'строка меню («Файл», «Правка», «Вид», «Справка») и панель управления запуском компиляции и сбросом состояния'
NEW_FRAGMENT = ('панель управления с кнопками возврата исходного примера, '
                'сохранения (Ctrl+S) и запуска компиляции (Ctrl+Enter), '
                'а в правой части — меню с командами для работы с файлами, '
                'сохранения состояния и открытия настроек')

log = io.StringIO()
doc = Document(PATH)

target = None
for i, p in enumerate(doc.paragraphs):
    if OLD_FRAGMENT in p.text:
        target = i
        break

if target is None:
    log.write("Фрагмент не найден\n")
else:
    p = doc.paragraphs[target]
    log.write(f"Найден параграф {target}\n")
    old_text = p.text
    new_text = old_text.replace(OLD_FRAGMENT, NEW_FRAGMENT)
    log.write(f"Длина: {len(old_text)} -> {len(new_text)}\n")

    # Сохраняем форматирование первого прогона
    if p.runs:
        proto_rPr = p.runs[0]._r.rPr
        proto_pPr = p._p.pPr
        # Удаляем все прогоны
        for r in list(p.runs):
            r._element.getparent().remove(r._element)
        # Вставляем новый текст
        new_run = p.add_run(new_text)
        if proto_rPr is not None:
            import copy
            new_run._r.insert(0, copy.deepcopy(proto_rPr))
        log.write(f"Форматирование прогона скопировано: {proto_rPr is not None}\n")
        log.write(f"Форматирование абзаца сохранено: {proto_pPr is not None}\n")
    else:
        p.add_run(new_text)
        log.write("Нет прогонов — добавлен новый\n")

    log.write(f"\nДо: {old_text}\n\nПосле: {new_text}\n")

doc.save(PATH)
log.write(f"\nСохранено: {PATH}\n")
with open(OUT, 'w', encoding='utf-8') as f:
    f.write(log.getvalue())
print(log.getvalue())
