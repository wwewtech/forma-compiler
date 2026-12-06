"""Компактная запись финального return в Приложении А: -6 строк.

Было (8 строк + 2 пустые):
  (пустая)
    return {
      lexer,
      parser,
      semantic,
      poliz,
      interpreter,
      allErrors,
    };
  }

Станет (1 строка + 1 пустая):
  (пустая)
    return { lexer, parser, semantic, poliz, interpreter, allErrors };
  }

Это уберёт хвост из 4 строк на последней странице и уложит документ
в 78 страниц. Оглавление не сдвинется — Приложение А последний раздел.
"""
import io
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
doc = Document(PATH)
log = io.StringIO()

start = next(i for i, p in enumerate(doc.paragraphs) if p.text.strip() == 'Приложение А')
end = len(doc.paragraphs)
for i in range(start+1, len(doc.paragraphs)):
    if doc.paragraphs[i].style.name.startswith('Heading'):
        end = i
        break

# Ищем последовательность от "return {" до "}" в конце
idx_return = None
for i in range(start+1, end):
    if doc.paragraphs[i].text.strip() == 'return {':
        idx_return = i
        break

if idx_return is None:
    log.write("'return {' не найден\n")
else:
    log.write(f"'return {{' на параграфе {idx_return}\n")
    log.write("Удаляемые абзацы:\n")
    # Удаляем от "return {" до "};" включительно.
    # ВАЖНО: закрывающую "}" самой функции НЕ трогаем — она идёт
    # отдельным абзацем после "};" и должна остаться.
    to_delete = []
    for i in range(idx_return, end):
        t = doc.paragraphs[i].text
        to_delete.append(i)
        log.write(f"  [{i}] {t!r}\n")
        if t.strip() == '};':
            break

    # Текст новой строки
    new_text = '  return { lexer, parser, semantic, poliz, interpreter, allErrors };'

    # Меняем первый абзац на новую строку
    first_p = doc.paragraphs[to_delete[0]]
    for r in list(first_p.runs):
        r._element.getparent().remove(r._element)
    first_p.add_run(new_text)

    # Удаляем остальные абзацы С КОНЦА, чтобы индексы не сдвигались
    for i in reversed(to_delete[1:]):
        p = doc.paragraphs[i]
        p._element.getparent().remove(p._element)

    log.write(f"\nЗаменено {len(to_delete)} абзацев на 1 строку\n")
    log.write(f"Новая строка: {new_text!r}\n")

doc.save(PATH)
log.write(f"Сохранено: {PATH}\n")

with open(r"C:\Users\pasha\Desktop\program\compact-log.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
print(log.getvalue())
