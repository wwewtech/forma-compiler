"""Проверка оглавления: совпадают ли записанные номера с реальными."""
import io, re
from pypdf import PdfReader

PDF = r"C:\Users\pasha\Desktop\program\final-pdf\ready2_final.pdf"
reader = PdfReader(PDF)
pages = [(p.extract_text() or '') for p in reader.pages]
out = io.StringIO()
print(f"страниц: {len(pages)}", file=out)

# Текст оглавления (стр 3, индекс 2)
toc = pages[2]
print(f"\n=== ОГЛАВЛЕНИЕ (стр 3), первые 1200 символов ===", file=out)
print(toc[:1200], file=out)

# Записи вида "Заголовок.....NN"
entries = re.findall(r'([А-ЯA-Z0-9][^\n.]{2,70}?)\.{2,}\s*(\d+)', toc)
print(f"\n=== РАЗОБРАНО ЗАПИСЕЙ: {len(entries)} ===", file=out)
for title, num in entries:
    print(f"  {title.strip()[:60]:60s} -> {num}", file=out)

# Где реально Приложение А
print(f"\n=== РЕАЛЬНЫЕ СТРАНИЦЫ ===", file=out)
for i in range(len(pages)-4, len(pages)):
    t = pages[i].strip()[:80].replace('\n', ' | ')
    print(f"  стр {i+1}: {t}", file=out)

with open(r"C:\Users\pasha\Desktop\program\toc-deep.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
