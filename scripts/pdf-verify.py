"""Сверка: совпадают ли номера в TOC с реальными страницами PDF."""
import io, re
from pypdf import PdfReader

PDF = r"C:\Users\pasha\Desktop\program\pdf-final\ready_final.pdf"
reader = PdfReader(PDF)
out = io.StringIO()
print(f"страниц: {len(reader.pages)}", file=out)

pages_text = [(p.extract_text() or '') for p in reader.pages]
def norm(s): return re.sub(r'\s+', ' ', s).strip().lower()

EXPECTED = {
    'Введение': 4, '1 Постановка задачи': 5, '2 Формальная модель задачи': 7,
    '2.1 Расширенные формы Бэкуса–Наура': 7, '2.2 Диаграммы Вирта': 8,
    '2.3 Формальные грамматики': 18, '2.4 Примеры программ на модельном языке': 20,
    '3 Спецификация основных процедур и функций': 23, '3.1 Лексический анализатор': 23,
    '3.2 Диаграмма состояний с действиями': 26, '3.3 Синтаксический анализатор': 35,
    '3.4 Семантический анализатор': 40, '3.5 Генератор ПОЛИЗ и интерпретатор': 42,
    '4 Разработка алгоритма решения задач': 45, '4.1 Укрупнённая схема алгоритма программного средства': 45,
    '4.2 Детальная разработка алгоритмов отдельных подзадач': 46,
    '5 Работа с программным средством': 58, '5.1 Описание интерфейса': 58,
    '5.2 Перечень ошибок': 65, '5.3 Пример работы компилятора': 68,
    'Заключение': 73, 'Список использованных источников': 74, 'Приложение А': 76,
}

START = 4
print(f"\n{'заголовок':50s} {'TOC':>4s} {'PDF':>4s}  ok", file=out)
print("-" * 66, file=out)
match = 0
for h, toc_page in EXPECTED.items():
    found = None
    for i in range(START, len(pages_text)):
        if norm(h) in norm(pages_text[i]):
            found = i + 1
            break
    okm = '✓' if found == toc_page else ('~' if found and abs(found-toc_page) <= 1 else '✗')
    if okm == '✓': match += 1
    print(f"{h[:50]:50s} {toc_page:>4d} {str(found):>4s}  {okm}", file=out)

print(f"\nточных совпадений: {match} из {len(EXPECTED)}", file=out)

with open(r"C:\Users\pasha\Desktop\program\pdf-verify.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
