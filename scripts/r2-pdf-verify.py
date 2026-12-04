"""Сверка TOC с реальными страницами финального PDF."""
import io, re, json
from pypdf import PdfReader

PDF = r"C:\Users\pasha\Desktop\program\r2-final-pdf\ready2_final.pdf"
reader = PdfReader(PDF)
out = io.StringIO()
print(f"страниц: {len(reader.pages)}", file=out)

pages = [(p.extract_text() or '') for p in reader.pages]
def norm(s): return re.sub(r'\s+', ' ', s).strip().lower()

PAGES = json.load(open(r"C:\Users\pasha\Desktop\program\r2-pages.json", encoding='utf-8'))
print(f"\n{'заголовок':50s} {'TOC':>4s} {'PDF':>4s}  ok", file=out)
print("-" * 66, file=out)
match = 0
for h, toc_pg in PAGES.items():
    found = None
    t = norm(h)
    for i in range(3, len(pages)):
        if norm(pages[i]).startswith(t):
            found = i + 1
            break
    if found is None:
        for i in range(3, len(pages)):
            if t in norm(pages[i]):
                found = i + 1
                break
    okm = '✓' if found == toc_pg else '✗'
    if okm == '✓': match += 1
    print(f"{h[:50]:50s} {toc_pg:>4d} {str(found):>4s}  {okm}", file=out)
print(f"\nсовпадений: {match} из {len(PAGES)}", file=out)

with open(r"C:\Users\pasha\Desktop\program\r2-pdf-verify.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
