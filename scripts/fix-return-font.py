"""Возврат моноширинного шрифта строке return в Приложении А.

Причина дефекта: при сжатии return в одну строку скрипт compact-return.py
удалил все прогоны абзаца и добавил новый без форматирования
(rPr отсутствовал) — Word отрендерил строку шрифтом по умолчанию
(Times New Roman), тогда как весь листинг набран Courier New 12pt.

Исправление: копируем rPr с соседней строки листинга (]; сверху)
на абзац с return.
"""
import io
import copy
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
doc = Document(PATH)
log = io.StringIO()

# Находим строку return
target_idx = None
for i, p in enumerate(doc.paragraphs):
    if 'return { lexer, parser' in p.text:
        target_idx = i
        break

if target_idx is None:
    raise SystemExit("строка return не найдена")

target = doc.paragraphs[target_idx]
log.write(f"строка return: параграф {target_idx}\n")
log.write(f"  текст: {target.text!r}\n")
log.write(f"  прогонов сейчас: {len(target.runs)}\n")

# Донор — предыдущая непустая строка листинга с Courier New
donor_idx = None
for i in range(target_idx - 1, 0, -1):
    p = doc.paragraphs[i]
    if p.text.strip() and p.runs and p.runs[0].font.name == 'Courier New':
        donor_idx = i
        break

if donor_idx is None:
    raise SystemExit("донор не найден")

donor = doc.paragraphs[donor_idx]
log.write(f"\nдонор: параграф {donor_idx} {donor.text!r}\n")
log.write(f"  шрифт: {donor.runs[0].font.name} {donor.runs[0].font.size.pt}pt\n")

# ── Сохраняем текст и pPr, копируем rPr с донора ──
text = target.text
donor_rPr = donor.runs[0]._r.rPr
donor_pPr = donor._p.pPr

# Удаляем все прогоны целиком (не только текст)
for r in list(target.runs):
    r._element.getparent().remove(r._element)

# Копируем выравнивание/отступы абзаца с донора
if donor_pPr is not None:
    old_pPr = target._p.pPr
    if old_pPr is not None:
        target._p.remove(old_pPr)
    target._p.insert(0, copy.deepcopy(donor_pPr))

# Добавляем прогон с копией rPr донора
new_run = target.add_run(text)
if donor_rPr is not None:
    new_run._r.insert(0, copy.deepcopy(donor_rPr))

doc.save(PATH)
log.write("\nФорматирование скопировано\n")

# ── Проверка ──
doc2 = Document(PATH)
p = doc2.paragraphs[target_idx]
log.write(f"\n=== ПРОВЕРКА ===\n")
log.write(f"текст: {p.text!r}\n")
log.write(f"прогонов: {len(p.runs)}\n")
r = p.runs[0]
log.write(f"шрифт: {r.font.name}, размер: {r.font.size.pt if r.font.size else None}\n")
log.write(f"rPr присутствует: {r._r.rPr is not None}\n")

with open(r"C:\Users\pasha\Desktop\program\fix-return-font-log.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
print(log.getvalue())
