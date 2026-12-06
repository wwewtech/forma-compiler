"""Полная сверка оглавления с реальными страницами."""
import io, re, json
from pypdf import PdfReader

PDF = r"C:\Users\pasha\Desktop\program\final-pdf\ready2_final.pdf"
r = PdfReader(PDF)
pages = [(p.extract_text() or '') for p in r.pages]
print(f"страниц: {len(pages)}")

# Оглавление: пары заголовок -> номер
toc = pages[2]
entries = re.findall(r'([А-ЯA-Z][^\n.]{2,70}?)\.{2,}\s*(\d+)', toc)
print(f"\n{'запись':52s} {'TOC':>4s} {'PDF':>4s}  ok")

def norm(s): return re.sub(r'\s+', ' ', s).strip().lower()

ok_count = 0
bad = []
for title, num in entries:
    t = title.strip()
    toc_page = int(num)
    # Реальная страница: ищем начало страницы с этим заголовком
    real = None
    for i in range(3, len(pages)):
        if norm(pages[i]).startswith(norm(t)):
            real = i + 1
            break
    if real is None:
        # мягкий поиск
        for i in range(3, len(pages)):
            if norm(t) in norm(pages[i])[:200]:
                real = i + 1
                break
    mark = 'OK' if real == toc_page else '!!!'
    if real == toc_page: ok_count += 1
    else: bad.append((t, toc_page, real))
    print(f"{t[:52]:52s} {toc_page:>4d} {str(real):>4s}  {mark}")

print(f"\nсовпало: {ok_count} из {len(entries)}")
if bad:
    print("расхождения:")
    for t, a, b in bad: print(f"  {t[:50]}: TOC={a}, PDF={b}")
